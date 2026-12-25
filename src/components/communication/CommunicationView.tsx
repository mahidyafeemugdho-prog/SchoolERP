import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Phone,
  PhoneCall,
  PhoneIncoming,
  PhoneMissed,
  PhoneOutgoing,
  Video,
  MessageSquare,
  Send,
  Users,
  Search,
  Copy,
  Check,
  ArrowLeft,
  Megaphone,
  History,
  Trash2,
  ShieldCheck,
  ExternalLink,
  Smartphone,
  Info,
  X,
  AlertCircle,
  Mic,
  BellRing,
  BellOff,
} from 'lucide-react';
import {
  InlineVoiceBroadcastPlayer,
  RecordedVoicePayload,
  VoiceBroadcastRecorder,
} from './VoiceBroadcastRecorder';
import { useAuth } from '../../context/AuthContext';
import { useSchool } from '../../context/SchoolContext';
import { useCall } from '../../context/CallContext';
import { StorageService } from '../../services/storage';
import { SaaSApi, SaaSSchoolRecord } from '../../services/saasApi';
import {
  createCommBroadcast,
  createCommVoiceBroadcast,
  deleteCommBroadcast,
  ensureAndSendCommMessage,
  markCommThreadRead,
  subscribeCommBroadcasts,
  subscribeCommCallHistory,
  subscribeCommMessages,
  subscribeCommThreads,
} from '../../services/communicationService';
import {
  CommBroadcastAudience,
  CommBroadcastRecord,
  CommCallRecord,
  CommContactItem,
  CommMessageRecord,
  CommThreadRecord,
  CommThreadType,
} from '../../types/communication';
import {
  MASTER_ADMIN_KEY,
  PLATFORM_SCHOOL_ID,
  SCHOOL_ADMIN_KEY,
  buildCommStaffKey,
  buildCommStudentKey,
  buildCommThreadId,
  chunkArray,
  estimateSmsSegments,
  extractVoiceIdFromBroadcastId,
  formatCallDuration,
  isSchoolAdminRole,
  isStaffRole,
} from '../../utils/communicationServiceHelpers';
import {
  normalizePhoneNumber,
  recordCommDispatch,
  toBulkSmsHref,
  toSmsHref,
  toTelHref,
  toWhatsAppHref,
} from '../../utils/communicationHelper';
import { resolveSchoolDisplayName } from '../../utils/schoolNameResolver';
import { getManagedClassList } from '../../utils/academicClasses';

type CommSubTab = 'chat' | 'broadcast' | 'calls';

interface CommunicationViewProps {
  compactMode?: boolean;
}

const QUICK_TEMPLATES: { label: string; title: string; body: string }[] = [
  {
    label: 'জরুরি ছুটি',
    title: 'জরুরি ছুটি ঘোষণা',
    body: 'সম্মানিত অভিভাবক, অনিবার্য কারণবশত আগামীকাল বিদ্যালয়ের সকল শ্রেণির পাঠদান বন্ধ থাকবে। পরবর্তী নির্দেশনা জানিয়ে দেওয়া হবে।',
  },
  {
    label: 'বকেয়া ফি',
    title: 'ফি পরিশোধের অনুরোধ',
    body: 'সম্মানিত অভিভাবক, অনুগ্রহ করে আপনার সন্তানের চলতি মাসের/বকেয়া বেতন ও ফি দ্রুত পরিশোধ করার জন্য বিনীত অনুরোধ করা যাচ্ছে।',
  },
  {
    label: 'অভিভাবক সমাবেশ',
    title: 'অভিভাবক সমাবেশের আমন্ত্রণ',
    body: 'সম্মানিত অভিভাবক, আগামী শনিবার সকাল ১০:০০ ঘটিকায় বিদ্যালয় মিলনায়তনে অভিভাবক সমাবেশ অনুষ্ঠিত হবে। আপনার উপস্থিতি একান্ত কাম্য।',
  },
  {
    label: 'পরীক্ষার রুটিন',
    title: 'পরীক্ষার সময়সূচি',
    body: 'সম্মানিত অভিভাবক, আসন্ন পরীক্ষার রুটিন পোর্টালে প্রকাশ করা হয়েছে। অনুগ্রহ করে শিক্ষার্থীর প্রস্তুতি নিশ্চিত করুন।',
  },
  {
    label: 'অনুপস্থিতি',
    title: 'উপস্থিতি সতর্কতা',
    body: 'সম্মানিত অভিভাবক, আপনার সন্তান আজ বিদ্যালয়ে অনুপস্থিত রয়েছে। অনুগ্রহ করে কারণ জানিয়ে শ্রেণি শিক্ষকের সাথে যোগাযোগ করুন।',
  },
];

function formatShortTime(iso?: string): string {
  if (!iso) return '';
  try {
    const d = new Date(iso);
    const now = new Date();
    const sameDay =
      d.getDate() === now.getDate() &&
      d.getMonth() === now.getMonth() &&
      d.getFullYear() === now.getFullYear();
    if (sameDay) {
      return d.toLocaleTimeString('bn-BD', { hour: '2-digit', minute: '2-digit' });
    }
    return d.toLocaleDateString('bn-BD', { day: 'numeric', month: 'short' });
  } catch {
    return '';
  }
}

function getAudienceLabelBn(audience: CommBroadcastAudience, targetClasses?: string[]): string {
  switch (audience) {
    case 'all_guardians':
      return 'সকল সক্রিয় অভিভাবক';
    case 'class':
      return targetClasses?.length ? `শ্রেণি: ${targetClasses.join(', ')}` : 'নির্দিষ্ট শ্রেণি';
    case 'all_staff':
      return 'সকল শিক্ষক ও কর্মচারী';
    case 'all_school':
      return 'পুরো বিদ্যালয় (অভিভাবক + শিক্ষক)';
    case 'selected':
      return 'নির্দিষ্ট ব্যক্তিগণ';
    case 'all_schools':
      return 'সকল স্কুল (প্ল্যাটফর্ম)';
    default:
      return audience;
  }
}

export const CommunicationView: React.FC<CommunicationViewProps> = ({ compactMode = false }) => {
  const { activeRole, currentUser, saasSession, firebaseUser } = useAuth();
  const { schoolProfile } = useSchool();
  const {
    viewer,
    senderKey,
    startCall,
    callPhase,
    notificationPermission,
    pushSubscriptionActive,
    pushServerConfigured,
    requestCallNotifications,
  } = useCall();

  const isMasterAdmin = viewer.isMasterAdmin || activeRole === 'master_admin';
  const isAdmin = isSchoolAdminRole(activeRole);
  const isGuardianOrStudent = activeRole === 'guardian' || activeRole === 'student';
  const canBroadcast = isMasterAdmin || isStaffRole(activeRole);

  const [subTab, setSubTab] = useState<CommSubTab>('chat');
  const [searchTerm, setSearchTerm] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'guardian' | 'staff' | 'admin'>('all');
  const [syncTick, setSyncTick] = useState(0);

  // Real-time Firestore state
  const [threads, setThreads] = useState<CommThreadRecord[]>([]);
  const [broadcasts, setBroadcasts] = useState<CommBroadcastRecord[]>([]);
  const [callHistory, setCallHistory] = useState<CommCallRecord[]>([]);
  const [masterSchools, setMasterSchools] = useState<SaaSSchoolRecord[]>([]);

  // Active chat state
  const [selectedContact, setSelectedContact] = useState<CommContactItem | null>(null);
  const [messages, setMessages] = useState<CommMessageRecord[]>([]);
  const [draftText, setDraftText] = useState('');
  const [isSendingMsg, setIsSendingMsg] = useState(false);
  const [toastMsg, setToastMsg] = useState<string | null>(null);
  const [toastVariant, setToastVariant] = useState<'success' | 'error'>('success');
  const [showGuide, setShowGuide] = useState(false);

  // Broadcast composer state
  const [bAudience, setBAudience] = useState<CommBroadcastAudience>(
    isMasterAdmin ? 'all_schools' : 'all_guardians'
  );
  const [bSelectedClasses, setBSelectedClasses] = useState<string[]>([]);
  const [bSelectedKeys, setBSelectedKeys] = useState<string[]>([]);
  const [bRecipientSearch, setBRecipientSearch] = useState('');
  const [bTitle, setBTitle] = useState('');
  const [bMessage, setBMessage] = useState('');
  const [broadcastMode, setBroadcastMode] = useState<'text' | 'voice'>('text');
  const [recordedVoice, setRecordedVoice] = useState<RecordedVoicePayload | null>(null);
  const [isSendingBroadcast, setIsSendingBroadcast] = useState(false);
  const [copiedNumbers, setCopiedNumbers] = useState(false);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);

  const activeSchoolId = isMasterAdmin
    ? selectedContact?.schoolId || saasSession?.school?.schoolId || PLATFORM_SCHOOL_ID
    : saasSession?.school?.schoolId || currentUser?.schoolId || PLATFORM_SCHOOL_ID;

  const activeSchoolName = isMasterAdmin
    ? selectedContact?.schoolName || 'Smart School BD Platform'
    : resolveSchoolDisplayName(schoolProfile, saasSession?.school, 'bn') || 'Smart School BD ERP';

  const showToast = (msg: string, variant: 'success' | 'error' = 'success') => {
    setToastVariant(variant);
    setToastMsg(msg);
    setTimeout(() => setToastMsg((prev) => (prev === msg ? null : prev)), 4500);
  };

  useEffect(() => {
    const bump = () => setSyncTick((n) => n + 1);
    window.addEventListener('school_cloud_data_synced', bump);
    return () => window.removeEventListener('school_cloud_data_synced', bump);
  }, []);

  // Load registered schools for Master Admin so Master can call/chat any School Admin
  useEffect(() => {
    if (!isMasterAdmin || !firebaseUser?.uid) return;
    let cancelled = false;
    SaaSApi.masterListSchools()
      .then((res) => {
        if (!cancelled && Array.isArray(res.schools)) {
          setMasterSchools(res.schools);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [isMasterAdmin, firebaseUser?.uid]);

  // Subscribe to real-time threads, broadcasts, and call history
  useEffect(() => {
    if (!firebaseUser?.uid) return;
    const u1 = subscribeCommThreads({ viewer, onUpdate: setThreads });
    const u2 = subscribeCommBroadcasts({ viewer, onUpdate: setBroadcasts });
    const u3 = subscribeCommCallHistory({ viewer, onUpdate: setCallHistory });
    return () => {
      u1();
      u2();
      u3();
    };
  }, [firebaseUser?.uid, viewer]);

  // School local data (active students, staff, classes)
  const students = useMemo(() => {
    return StorageService.getStudents().filter(
      (s) => s.status !== 'inactive' && s.status !== 'transferred' && s.status !== 'graduated'
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncTick]);

  const staffList = useMemo(() => {
    return StorageService.getStaff().filter((s) => s.status === 'active');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncTick]);

  const classList = useMemo(() => {
    const managed = getManagedClassList(StorageService.getClasses()).map((c) => c.name);
    const fromStudents = students.map((s) => s.className).filter(Boolean);
    return Array.from(new Set([...managed, ...fromStudents]));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [syncTick, students]);

  // Build contact directory tailored to role
  const contacts = useMemo<CommContactItem[]>(() => {
    const list: CommContactItem[] = [];
    const seen = new Set<string>();
    const push = (item: CommContactItem) => {
      const unique = `${item.schoolId}::${item.key}`;
      if (seen.has(unique)) return;
      seen.add(unique);
      list.push(item);
    };

    if (isMasterAdmin) {
      for (const sc of masterSchools) {
        push({
          key: SCHOOL_ADMIN_KEY,
          schoolId: sc.schoolId,
          schoolName: sc.schoolName,
          name: `${sc.schoolName} (অ্যাডমিন)`,
          subLabel: `${sc.schoolCode} • ${sc.principalName || sc.adminName || 'Admin'}`,
          role: 'super_admin',
          category: 'school_admin',
          phone: sc.contactNumber || '',
          uid: sc.adminUid || undefined,
        });
      }
    } else {
      const mySchoolId = saasSession?.school?.schoolId || currentUser?.schoolId || PLATFORM_SCHOOL_ID;
      const mySchoolName = resolveSchoolDisplayName(schoolProfile, saasSession?.school, 'bn');

      if (isGuardianOrStudent) {
        // Guardians/students can call & chat with School Admin / Head Teacher
        push({
          key: SCHOOL_ADMIN_KEY,
          schoolId: mySchoolId,
          schoolName: mySchoolName,
          name: 'প্রধান শিক্ষক / স্কুল অ্যাডমিন',
          subLabel: mySchoolName,
          role: 'super_admin',
          category: 'school_admin',
          phone: schoolProfile.phone || saasSession?.school?.contactNumber || '',
        });
      } else {
        // School Admin / Super Admin can call & chat with Master Admin!
        if (isAdmin) {
          push({
            key: MASTER_ADMIN_KEY,
            schoolId: mySchoolId,
            schoolName: mySchoolName,
            name: 'মাস্টার অ্যাডমিন (সাপোর্ট ও মালিক)',
            subLabel: 'সরাসরি প্ল্যাটফর্ম সাপোর্ট কল ও চ্যাট',
            role: 'master_admin',
            category: 'master_admin',
            phone: saasSession?.platformSupportContact?.phone || '',
          });
        }

        // All active guardians/students
        for (const st of students) {
          const phone = st.guardianPhone || st.fatherPhone || st.motherPhone || st.phone || '';
          push({
            key: buildCommStudentKey(st.id),
            schoolId: mySchoolId,
            schoolName: mySchoolName,
            name: `${st.nameBn || st.nameEn}${st.guardianName ? ` (${st.guardianName})` : ''}`,
            subLabel: `${st.className}${st.section ? `-${st.section}` : ''} • রোল ${st.roll}`,
            role: 'guardian',
            category: 'guardian',
            phone,
            guardianName: st.guardianName,
            studentId: st.id,
            className: st.className,
            photoUrl: st.photoUrl,
            uid: st.authUid || undefined,
          });
        }

        // All active staff
        for (const sf of staffList) {
          if (currentUser?.linkedStaffId && sf.id === currentUser.linkedStaffId) continue;
          push({
            key: buildCommStaffKey(sf.id),
            schoolId: mySchoolId,
            schoolName: mySchoolName,
            name: sf.nameBn || sf.nameEn,
            subLabel: sf.designation || 'Teacher',
            role: 'teacher',
            category: 'teacher',
            phone: sf.phone || sf.emergencyContact || '',
            staffId: sf.id,
            photoUrl: sf.photoUrl,
            uid: sf.authUid || undefined,
          });
        }
      }
    }

    // Also include any active thread counterparts not already in directory
    for (const thr of threads) {
      const otherKey = thr.participantKeys.find((k) => k !== senderKey) || thr.participantKeys[0];
      if (!otherKey) continue;
      const meta = thr.participantMeta?.[otherKey];
      push({
        key: otherKey,
        schoolId: thr.schoolId,
        schoolName: activeSchoolName,
        name: meta?.name || otherKey,
        subLabel: meta?.subLabel || meta?.role || '',
        role: meta?.role || 'guardian',
        category:
          meta?.role === 'master_admin'
            ? 'master_admin'
            : isSchoolAdminRole(meta?.role)
            ? 'school_admin'
            : meta?.role === 'teacher'
            ? 'teacher'
            : 'guardian',
        phone: meta?.phone,
        uid: meta?.uid || (thr.ownerUid !== viewer.uid ? thr.ownerUid : thr.targetUid),
        studentId: thr.studentId,
        staffId: thr.staffId,
      });
    }

    return list;
  }, [
    isMasterAdmin,
    masterSchools,
    saasSession?.school,
    saasSession?.platformSupportContact?.phone,
    currentUser?.schoolId,
    currentUser?.linkedStaffId,
    schoolProfile,
    isGuardianOrStudent,
    isAdmin,
    students,
    staffList,
    threads,
    senderKey,
    viewer.uid,
    activeSchoolName,
  ]);

  // Auto-select School Admin for guardians on desktop
  useEffect(() => {
    if (!selectedContact && isGuardianOrStudent && contacts.length > 0 && window.innerWidth >= 768) {
      setSelectedContact(contacts[0]);
    }
  }, [selectedContact, isGuardianOrStudent, contacts]);

  // Resolve thread matching selected contact
  const activeThreadId = useMemo(() => {
    if (!selectedContact) return '';
    return buildCommThreadId(selectedContact.schoolId, senderKey, selectedContact.key);
  }, [selectedContact, senderKey]);

  const activeThread = useMemo(() => {
    return threads.find((t) => t.id === activeThreadId) || null;
  }, [threads, activeThreadId]);

  const hasActiveThread = Boolean(activeThread);

  useEffect(() => {
    if (!activeThreadId || !selectedContact || !hasActiveThread) {
      setMessages([]);
      return;
    }
    const unsub = subscribeCommMessages({
      threadId: activeThreadId,
      onUpdate: setMessages,
    });
    return () => unsub();
  }, [activeThreadId, selectedContact, hasActiveThread]);

  useEffect(() => {
    if (activeThread) {
      void markCommThreadRead(activeThread, viewer);
    }
  }, [activeThread, viewer]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages.length, selectedContact?.key]);

  const filteredContacts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    return contacts
      .filter((c) => {
        if (categoryFilter === 'guardian' && c.category !== 'guardian' && c.category !== 'student') return false;
        if (categoryFilter === 'staff' && c.category !== 'teacher' && c.category !== 'staff') return false;
        if (categoryFilter === 'admin' && c.category !== 'school_admin' && c.category !== 'master_admin') return false;
        if (!q) return true;
        return (
          c.name.toLowerCase().includes(q) ||
          (c.subLabel || '').toLowerCase().includes(q) ||
          (c.phone || '').toLowerCase().includes(q)
        );
      })
      .sort((a, b) => {
        // Put contacts with active threads (latest first), then pinned admins
        const ta = threads.find((t) => t.id === buildCommThreadId(a.schoolId, senderKey, a.key));
        const tb = threads.find((t) => t.id === buildCommThreadId(b.schoolId, senderKey, b.key));
        if (ta && tb) return String(tb.updatedAt).localeCompare(String(ta.updatedAt));
        if (ta) return -1;
        if (tb) return 1;
        if (a.category === 'master_admin' || a.category === 'school_admin') return -1;
        if (b.category === 'master_admin' || b.category === 'school_admin') return 1;
        return 0;
      });
  }, [contacts, searchTerm, categoryFilter, threads, senderKey]);

  const handleSendMessage = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedContact || !firebaseUser?.uid) return;
    const text = draftText.trim();
    if (!text) return;

    setIsSendingMsg(true);
    try {
      const threadType: CommThreadType =
        selectedContact.key === MASTER_ADMIN_KEY || isMasterAdmin
          ? 'master_support'
          : selectedContact.key === SCHOOL_ADMIN_KEY
          ? 'school_admin'
          : 'direct';

      await ensureAndSendCommMessage({
        schoolId: selectedContact.schoolId || activeSchoolId,
        threadType,
        senderKey,
        senderUid: firebaseUser.uid,
        senderName: currentUser?.nameBn || currentUser?.name || firebaseUser.displayName || 'User',
        senderRole: viewer.role,
        counterpartKey: selectedContact.key,
        counterpartName: selectedContact.name,
        counterpartRole: selectedContact.role,
        counterpartSubLabel: selectedContact.subLabel,
        counterpartPhone: selectedContact.phone,
        counterpartUid: selectedContact.uid,
        studentId: selectedContact.studentId,
        staffId: selectedContact.staffId,
        text,
        existingThread: activeThread,
      });
      setDraftText('');
    } catch (err: any) {
      showToast(err?.message || 'মেসেজ পাঠানো যায়নি।', 'error');
    } finally {
      setIsSendingMsg(false);
    }
  };

  // Broadcast recipients computation
  const broadcastTargets = useMemo(() => {
    if (isMasterAdmin && bAudience === 'all_schools') {
      return masterSchools.map((sc) => ({
        key: SCHOOL_ADMIN_KEY,
        name: sc.schoolName,
        phone: sc.contactNumber || '',
      }));
    }
    const items: { key: string; name: string; phone: string }[] = [];
    if (bAudience === 'all_guardians' || bAudience === 'all_school') {
      for (const st of students) {
        items.push({
          key: buildCommStudentKey(st.id),
          name: st.nameBn || st.nameEn,
          phone: st.guardianPhone || st.fatherPhone || st.motherPhone || st.phone || '',
        });
      }
    }
    if (bAudience === 'class') {
      const setCls = new Set(bSelectedClasses.map((c) => c.toLowerCase()));
      for (const st of students) {
        if (setCls.has((st.className || '').toLowerCase())) {
          items.push({
            key: buildCommStudentKey(st.id),
            name: st.nameBn || st.nameEn,
            phone: st.guardianPhone || st.fatherPhone || st.motherPhone || st.phone || '',
          });
        }
      }
    }
    if (bAudience === 'all_staff' || bAudience === 'all_school') {
      for (const sf of staffList) {
        items.push({
          key: buildCommStaffKey(sf.id),
          name: sf.nameBn || sf.nameEn,
          phone: sf.phone || sf.emergencyContact || '',
        });
      }
    }
    if (bAudience === 'selected') {
      const selectedSet = new Set(bSelectedKeys);
      for (const c of contacts) {
        if (selectedSet.has(c.key)) {
          items.push({ key: c.key, name: c.name, phone: c.phone || '' });
        }
      }
    }
    return items;
  }, [isMasterAdmin, bAudience, masterSchools, students, staffList, bSelectedClasses, bSelectedKeys, contacts]);

  const uniqueBroadcastPhones = useMemo(() => {
    return Array.from(
      new Set(broadcastTargets.map((t) => normalizePhoneNumber(t.phone)).filter(Boolean))
    );
  }, [broadcastTargets]);

  const smsBatches = useMemo(() => chunkArray(uniqueBroadcastPhones, 50), [uniqueBroadcastPhones]);
  const smsEstimate = useMemo(
    () => estimateSmsSegments(`${bTitle.trim() ? `${bTitle.trim()}\n` : ''}${bMessage}`),
    [bTitle, bMessage]
  );

  const handleSendInAppBroadcast = async () => {
    if (!firebaseUser?.uid) return;
    const cleanMsg = bMessage.trim();
    if (!cleanMsg) {
      showToast('অনুগ্রহ করে মেসেজ লিখুন।', 'error');
      return;
    }
    if (bAudience === 'class' && bSelectedClasses.length === 0) {
      showToast('অন্তত একটি শ্রেণি নির্বাচন করুন।', 'error');
      return;
    }
    if (bAudience === 'selected' && bSelectedKeys.length === 0) {
      showToast('অন্তত একজন প্রাপক নির্বাচন করুন।', 'error');
      return;
    }

    setIsSendingBroadcast(true);
    try {
      await createCommBroadcast({
        schoolId:
          bAudience === 'all_schools'
            ? PLATFORM_SCHOOL_ID
            : saasSession?.school?.schoolId || currentUser?.schoolId || PLATFORM_SCHOOL_ID,
        schoolName: activeSchoolName,
        senderUid: firebaseUser.uid,
        senderName: currentUser?.nameBn || currentUser?.name || firebaseUser.displayName || 'Admin',
        senderRole: viewer.role,
        audience: bAudience,
        targetClasses: bAudience === 'class' ? bSelectedClasses : [],
        targetRecipientKeys: bAudience === 'selected' ? bSelectedKeys : [],
        title: bTitle.trim(),
        message: cleanMsg,
        channel: 'in_app',
        recipientCount: broadcastTargets.length,
      });
      setBTitle('');
      setBMessage('');
      setBSelectedKeys([]);
      showToast(
        `${broadcastTargets.length} জনের কাছে অ্যাপ নোটিফিকেশন ও মেসেজ সফলভাবে পাঠানো হয়েছে!`
      );
    } catch (err: any) {
      showToast(err?.message || 'মেসেজ পাঠানো যায়নি।', 'error');
    } finally {
      setIsSendingBroadcast(false);
    }
  };

  const handleSendVoiceBroadcast = async () => {
    if (!firebaseUser?.uid) return;
    if (!recordedVoice) {
      showToast('প্রথমে একটি ভয়েস মেসেজ রেকর্ড করুন অথবা অডিও ফাইল দিন।', 'error');
      return;
    }
    if (bAudience === 'class' && bSelectedClasses.length === 0) {
      showToast('অন্তত একটি শ্রেণি নির্বাচন করুন।', 'error');
      return;
    }
    if (bAudience === 'selected' && bSelectedKeys.length === 0) {
      showToast('অন্তত একজন প্রাপক নির্বাচন করুন।', 'error');
      return;
    }
    const targetSchoolId = isMasterAdmin
      ? contacts.find((c) => bSelectedKeys.includes(c.key))?.schoolId || ''
      : saasSession?.school?.schoolId || currentUser?.schoolId || '';

    if (!targetSchoolId || targetSchoolId === PLATFORM_SCHOOL_ID || bAudience === 'all_schools') {
      showToast('ভয়েস কল পাঠানোর জন্য একটি নির্দিষ্ট স্কুল নির্বাচন করুন।', 'error');
      return;
    }

    setIsSendingBroadcast(true);
    try {
      await createCommVoiceBroadcast({
        schoolId: targetSchoolId,
        schoolName: activeSchoolName,
        senderUid: firebaseUser.uid,
        senderName: currentUser?.nameBn || currentUser?.name || firebaseUser.displayName || 'School',
        senderRole: viewer.role,
        audience: bAudience,
        targetClasses: bAudience === 'class' ? bSelectedClasses : [],
        targetRecipientKeys: bAudience === 'selected' ? bSelectedKeys : [],
        title: bTitle.trim(),
        caption: bMessage.trim(),
        audioDataUrl: recordedVoice.audioDataUrl,
        mimeType: recordedVoice.mimeType,
        durationSeconds: recordedVoice.durationSeconds,
        sizeBytes: recordedVoice.sizeBytes,
        recipientCount: broadcastTargets.length,
      });
      setBTitle('');
      setBMessage('');
      setBSelectedKeys([]);
      setRecordedVoice(null);
      showToast(
        `${broadcastTargets.length} জনের কাছে "স্কুল থেকে আপনাকে কল করা হয়েছে" ভয়েস কল পাঠানো হয়েছে!`
      );
    } catch (err: any) {
      showToast(err?.message || 'ভয়েস কল পাঠানো যায়নি।', 'error');
    } finally {
      setIsSendingBroadcast(false);
    }
  };

  const handleCopyNumbers = async () => {
    if (uniqueBroadcastPhones.length === 0) return;
    try {
      await navigator.clipboard.writeText(uniqueBroadcastPhones.join(', '));
      setCopiedNumbers(true);
      setTimeout(() => setCopiedNumbers(false), 2500);
      showToast(`${uniqueBroadcastPhones.length}টি মোবাইল নম্বর কপি করা হয়েছে।`);
    } catch {
      showToast('কপি করা যায়নি।', 'error');
    }
  };

  const toggleClassChip = (cls: string) => {
    setBSelectedClasses((prev) =>
      prev.includes(cls) ? prev.filter((c) => c !== cls) : [...prev, cls]
    );
  };

  const toggleRecipientKey = (key: string) => {
    setBSelectedKeys((prev) =>
      prev.includes(key) ? prev.filter((k) => k !== key) : [...prev, key]
    );
  };

  const filteredRecipientPicker = useMemo(() => {
    const q = bRecipientSearch.trim().toLowerCase();
    return contacts.filter((c) => {
      if (c.category === 'master_admin') return false;
      if (!q) return true;
      return (
        c.name.toLowerCase().includes(q) ||
        (c.subLabel || '').toLowerCase().includes(q) ||
        (c.phone || '').toLowerCase().includes(q)
      );
    });
  }, [contacts, bRecipientSearch]);

  const unreadThreadCount = useMemo(() => {
    return threads.filter((t) =>
      isMasterAdmin ? t.unreadByMaster : isAdmin ? t.unreadByAdmin : t.unreadByCounterpart
    ).length;
  }, [threads, isMasterAdmin, isAdmin]);

  return (
    <div className="space-y-4">
      {/* Toast — positioned above hosting badges on mobile & color-coded for errors */}
      {toastMsg && (
        <div
          className={`fixed bottom-20 right-4 z-[200] max-w-sm text-white px-4 py-3 rounded-2xl shadow-xl text-xs font-bold flex items-center gap-2 ${
            toastVariant === 'error' ? 'bg-rose-600' : 'bg-emerald-600'
          }`}
        >
          {toastVariant === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <Check className="w-4 h-4 shrink-0" />
          )}
          <span className="flex-1">{toastMsg}</span>
          <button type="button" onClick={() => setToastMsg(null)}>
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Header */}
      {!compactMode && (
        <div className="bg-gradient-to-r from-emerald-600 via-teal-600 to-cyan-700 rounded-2xl p-4 sm:p-5 text-white shadow-lg flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center">
                <PhoneCall className="w-5 h-5" />
              </div>
              <div>
                <h1 className="text-lg sm:text-xl font-black tracking-tight">কল ও এসএমএস (Call & SMS)</h1>
                <p className="text-xs text-emerald-100">
                  {isMasterAdmin
                    ? 'সকল স্কুলের অ্যাডমিনের সাথে সরাসরি কল, চ্যাট ও গ্লোবাল নোটিফিকেশন'
                    : isGuardianOrStudent
                    ? 'স্কুলের সাথে সরাসরি ভয়েস/ভিডিও কল, চ্যাট ও জরুরি মেসেজ'
                    : 'অভিভাবক ও শিক্ষকদের একসাথে এসএমএস, নোটিফিকেশন, চ্যাট এবং ভয়েস/ভিডিও কল'}
                </p>
              </div>
            </div>
          </div>
          <button
            type="button"
            onClick={() => setShowGuide((v) => !v)}
            className="self-start sm:self-center inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/15 hover:bg-white/25 text-xs font-bold transition-colors cursor-pointer"
          >
            <Info className="w-3.5 h-3.5" />
            <span>ব্যবহারের নিয়ম</span>
          </button>
        </div>
      )}

      {/* Background Call Notification Permission Bar */}
      {notificationPermission !== 'unsupported' && (
        <div
          className={`rounded-2xl border px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2.5 text-xs ${
            notificationPermission === 'granted'
              ? 'bg-emerald-50 border-emerald-200 text-emerald-900'
              : notificationPermission === 'denied'
              ? 'bg-rose-50 border-rose-200 text-rose-900'
              : 'bg-amber-50 border-amber-200 text-amber-900'
          }`}
        >
          <div className="flex items-center gap-2 min-w-0">
            {notificationPermission === 'granted' ? (
              <BellRing className="w-4 h-4 text-emerald-600 shrink-0" />
            ) : (
              <BellOff className="w-4 h-4 text-amber-600 shrink-0" />
            )}
            <span className="font-semibold leading-snug">
              {notificationPermission === 'granted'
                ? pushSubscriptionActive
                  ? 'ব্যাকগ্রাউন্ড কল নোটিফিকেশন ও পুশ চালু আছে — আপনি YouTube/Facebook-এ থাকলেও কল এলে নোটিফিকেশন পাবেন।'
                  : pushServerConfigured
                  ? 'কল নোটিফিকেশন চালু আছে। ডিভাইস পুশ সিঙ্ক হচ্ছে...'
                  : 'ব্রাউজার কল নোটিফিকেশন চালু আছে — ট্যাব ব্যাকগ্রাউন্ডে থাকলেও কল এলে রিং নোটিফিকেশন আসবে।'
                : notificationPermission === 'denied'
                ? 'ব্রাউজারে নোটিফিকেশন ব্লক করা আছে। অন্য অ্যাপে থাকা অবস্থায় কল পেতে ব্রাউজার সেটিংস থেকে Notification Allow করুন।'
                : 'YouTube, Facebook বা অন্য অ্যাপে থাকা অবস্থায় কল অ্যালার্ট পেতে নোটিফিকেশন চালু করুন।'}
            </span>
          </div>
          {notificationPermission === 'default' && (
            <button
              type="button"
              onClick={() => {
                void requestCallNotifications().then((res) => {
                  if (res.permission === 'granted') {
                    showToast('✓ কল নোটিফিকেশন সফলভাবে চালু হয়েছে!', 'success');
                  } else if (res.permission === 'denied') {
                    showToast('নোটিফিকেশন পারমিশন ব্লক করা হয়েছে।', 'error');
                  }
                });
              }}
              className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-700 text-white font-bold shadow-2xs transition-colors cursor-pointer"
            >
              <BellRing className="w-3.5 h-3.5" />
              <span>কল নোটিফিকেশন চালু করুন</span>
            </button>
          )}
        </div>
      )}

      {/* Quick Usage Guide */}
      {showGuide && (
        <div className="bg-sky-50 border border-sky-200 rounded-2xl p-4 text-xs text-slate-700 space-y-2">
          <div className="flex items-center justify-between font-bold text-sky-900">
            <span>কিভাবে কল ও এসএমএস কাজ করে?</span>
            <button type="button" onClick={() => setShowGuide(false)}>
              <X className="w-4 h-4 text-sky-700" />
            </button>
          </div>
          <ul className="list-disc pl-5 space-y-1 leading-relaxed">
            <li>
              <strong>ইন-অ্যাপ ভয়েস/ভিডিও কল (সম্পূর্ণ ফ্রি):</strong> WhatsApp/Imo-এর মতো ইন্টারনেটে সরাসরি কল। দুই পক্ষ অ্যাপে লগইন থাকলে সাথে সাথে রিং বাজবে ও রিসিভ করা যাবে।
            </li>
            <li>
              <strong>সিম কল (অফলাইনের জন্য):</strong> অভিভাবক অনলাইনে না থাকলে পাশে থাকা <strong>সিম কল</strong> বাটনে চাপ দিয়ে সরাসরি মোবাইল থেকে কল দিতে পারবেন।
            </li>
            <li>
              <strong>একসাথে সবার কাছে এসএমএস/নোটিফিকেশন:</strong> “একসাথে এসএমএস” ট্যাবে গিয়ে একটি মেসেজ লিখলেই সকল অভিভাবকের পোর্টালে চলে যাবে। পাশাপাশি <strong>মোবাইল SMS অ্যাপে পাঠান</strong> বাটন দিয়ে ৫০ জন করে সিম SMS-ও পাঠাতে পারবেন।
            </li>
            <li>
              <strong>মাস্টার অ্যাডমিন কল:</strong> স্কুল অ্যাডমিন/সুপার অ্যাডমিন চ্যাট লিস্টের ওপরে থাকা <strong>মাস্টার অ্যাডমিন</strong>-এ ক্লিক করে সরাসরি কল বা মেসেজ দিতে পারবেন।
            </li>
          </ul>
        </div>
      )}

      {/* Sub-navigation Tabs */}
      <div className="flex flex-wrap items-center gap-2 bg-white p-1.5 rounded-2xl border border-slate-200 shadow-xs">
        <button
          type="button"
          onClick={() => setSubTab('chat')}
          className={`flex-1 min-w-[110px] flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            subTab === 'chat'
              ? 'bg-emerald-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <MessageSquare className="w-4 h-4" />
          <span>কল ও চ্যাট</span>
          {unreadThreadCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-rose-500 text-white">
              {unreadThreadCount}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setSubTab('broadcast')}
          className={`flex-1 min-w-[110px] flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            subTab === 'broadcast'
              ? 'bg-indigo-600 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <Megaphone className="w-4 h-4" />
          <span>{canBroadcast ? 'একসাথে এসএমএস' : 'স্কুলের মেসেজ'}</span>
          {broadcasts.length > 0 && !canBroadcast && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-indigo-100 text-indigo-700">
              {broadcasts.length}
            </span>
          )}
        </button>

        <button
          type="button"
          onClick={() => setSubTab('calls')}
          className={`flex-1 min-w-[110px] flex items-center justify-center gap-2 px-3 py-2.5 rounded-xl text-xs font-bold transition-all cursor-pointer ${
            subTab === 'calls'
              ? 'bg-slate-900 text-white shadow-sm'
              : 'text-slate-600 hover:bg-slate-100'
          }`}
        >
          <History className="w-4 h-4" />
          <span>কল হিস্ট্রি</span>
        </button>
      </div>

      {/* TAB 1: Two-Way Chat & Direct Calls (WhatsApp/Imo style) */}
      {subTab === 'chat' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm overflow-hidden grid grid-cols-1 md:grid-cols-12 min-h-[540px]">
          {/* Contact List */}
          <div
            className={`md:col-span-4 border-r border-slate-200 flex flex-col max-h-[600px] ${
              selectedContact ? 'hidden md:flex' : 'flex'
            }`}
          >
            <div className="p-3 border-b border-slate-100 space-y-2">
              <div className="relative">
                <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                  placeholder="নাম, রোল বা মোবাইল নম্বর খুঁজুন..."
                  className="w-full pl-9 pr-3 py-2 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-emerald-500"
                />
              </div>

              {!isGuardianOrStudent && !isMasterAdmin && (
                <div className="flex items-center gap-1 overflow-x-auto pb-0.5">
                  {[
                    { id: 'all', label: 'সবাই' },
                    { id: 'guardian', label: 'গার্ডিয়ান' },
                    { id: 'staff', label: 'শিক্ষক' },
                    { id: 'admin', label: 'মাস্টার' },
                  ].map((f) => (
                    <button
                      key={f.id}
                      type="button"
                      onClick={() => setCategoryFilter(f.id as any)}
                      className={`px-2.5 py-1 rounded-lg text-[11px] font-bold whitespace-nowrap cursor-pointer ${
                        categoryFilter === f.id
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {f.label}
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
              {filteredContacts.length === 0 ? (
                <div className="p-6 text-center text-xs text-slate-500">
                  কোনো যোগাযোগ পাওয়া যায়নি।
                </div>
              ) : (
                filteredContacts.map((c) => {
                  const thr = threads.find(
                    (t) => t.id === buildCommThreadId(c.schoolId, senderKey, c.key)
                  );
                  const isUnread = thr
                    ? isMasterAdmin
                      ? thr.unreadByMaster
                      : isAdmin
                      ? thr.unreadByAdmin
                      : thr.unreadByCounterpart
                    : false;
                  const isSelected =
                    selectedContact?.key === c.key && selectedContact?.schoolId === c.schoolId;

                  return (
                    <div
                      key={`${c.schoolId}::${c.key}`}
                      onClick={() => setSelectedContact(c)}
                      className={`p-3 flex items-center gap-3 cursor-pointer transition-colors ${
                        isSelected ? 'bg-emerald-50 border-l-4 border-emerald-600' : 'hover:bg-slate-50'
                      }`}
                    >
                      <div
                        className={`w-10 h-10 rounded-full shrink-0 flex items-center justify-center font-black text-sm text-white ${
                          c.category === 'master_admin'
                            ? 'bg-gradient-to-br from-violet-600 to-indigo-700'
                            : c.category === 'school_admin'
                            ? 'bg-gradient-to-br from-emerald-600 to-teal-700'
                            : c.category === 'teacher'
                            ? 'bg-gradient-to-br from-sky-500 to-blue-600'
                            : 'bg-gradient-to-br from-slate-600 to-slate-800'
                        }`}
                      >
                        {c.category === 'master_admin' || c.category === 'school_admin' ? (
                          <ShieldCheck className="w-5 h-5" />
                        ) : (
                          (c.name || '?').slice(0, 1).toUpperCase()
                        )}
                      </div>

                      <div className="flex-1 min-w-0">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold text-slate-900 truncate">{c.name}</span>
                          {thr && (
                            <span className="text-[10px] text-slate-400 shrink-0">
                              {formatShortTime(thr.updatedAt)}
                            </span>
                          )}
                        </div>
                        <div className="flex items-center justify-between gap-2 mt-0.5">
                          <span className="text-[11px] text-slate-500 truncate">
                            {thr?.lastMessageText || c.subLabel || c.phone || 'চ্যাট বা কল শুরু করুন'}
                          </span>
                          {isUnread && (
                            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 shrink-0" />
                          )}
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>

          {/* Active Chat & Call Pane */}
          <div
            className={`md:col-span-8 flex flex-col max-h-[600px] bg-slate-50 ${
              selectedContact ? 'flex' : 'hidden md:flex'
            }`}
          >
            {!selectedContact ? (
              <div className="flex-1 flex flex-col items-center justify-center p-8 text-center text-slate-500">
                <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mb-3">
                  <PhoneCall className="w-8 h-8" />
                </div>
                <h3 className="text-sm font-bold text-slate-800">কল বা চ্যাট শুরু করতে কাউকে নির্বাচন করুন</h3>
                <p className="text-xs mt-1 max-w-xs">
                  বাম পাশের তালিকা থেকে যেকোনো অভিভাবক, শিক্ষক, স্কুল অ্যাডমিন বা মাস্টার অ্যাডমিনকে সিলেক্ট করে সরাসরি ভয়েস/ভিডিও কল বা মেসেজ দিতে পারবেন।
                </p>
              </div>
            ) : (
              <>
                {/* Conversation Top Bar */}
                <div className="p-3 bg-white border-b border-slate-200 flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <button
                      type="button"
                      onClick={() => setSelectedContact(null)}
                      className="md:hidden p-1.5 rounded-lg hover:bg-slate-100 text-slate-600"
                    >
                      <ArrowLeft className="w-4 h-4" />
                    </button>
                    <div className="min-w-0">
                      <h3 className="text-sm font-black text-slate-900 truncate">
                        {selectedContact.name}
                      </h3>
                      <p className="text-[11px] text-slate-500 truncate">
                        {selectedContact.subLabel}
                        {selectedContact.phone ? ` • ${selectedContact.phone}` : ''}
                      </p>
                    </div>
                  </div>

                  {/* Call / SMS / WhatsApp Quick Actions */}
                  <div className="flex items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      disabled={callPhase !== 'idle'}
                      onClick={() => void startCall(selectedContact, 'audio')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-[11px] font-bold cursor-pointer"
                      title="ইন-অ্যাপ ভয়েস কল (ফ্রি)"
                    >
                      <Phone className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">কল</span>
                    </button>
                    <button
                      type="button"
                      disabled={callPhase !== 'idle'}
                      onClick={() => void startCall(selectedContact, 'video')}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-teal-600 hover:bg-teal-700 disabled:opacity-50 text-white text-[11px] font-bold cursor-pointer"
                      title="ইন-অ্যাপ ভিডিও কল (ফ্রি)"
                    >
                      <Video className="w-3.5 h-3.5" />
                      <span className="hidden sm:inline">ভিডিও</span>
                    </button>
                    {selectedContact.phone && (
                      <>
                        <a
                          href={toTelHref(selectedContact.phone)}
                          onClick={() =>
                            recordCommDispatch({
                              recipientName: selectedContact.name,
                              phone: selectedContact.phone || '',
                              channel: 'call',
                              context: 'SIM Call',
                            })
                          }
                          className="p-1.5 rounded-xl bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200"
                          title="মোবাইল সিম কল"
                        >
                          <Smartphone className="w-3.5 h-3.5" />
                        </a>
                        <a
                          href={toSmsHref(selectedContact.phone, draftText)}
                          className="p-1.5 rounded-xl bg-amber-50 hover:bg-amber-100 text-amber-700 border border-amber-200"
                          title="মোবাইল SMS পাঠান"
                        >
                          <MessageSquare className="w-3.5 h-3.5" />
                        </a>
                        <a
                          href={toWhatsAppHref(selectedContact.phone, draftText)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="p-1.5 rounded-xl bg-green-50 hover:bg-green-100 text-green-700 border border-green-200"
                          title="WhatsApp-এ ওপেন করুন"
                        >
                          <ExternalLink className="w-3.5 h-3.5" />
                        </a>
                      </>
                    )}
                  </div>
                </div>

                {/* Messages Area */}
                <div className="flex-1 overflow-y-auto p-4 space-y-2.5">
                  {messages.length === 0 ? (
                    <div className="text-center py-12 text-xs text-slate-400">
                      এখনো কোনো মেসেজ নেই। নিচে লিখে পাঠান অথবা ওপরে কল বাটনে চাপ দিন।
                    </div>
                  ) : (
                    messages.map((m) => {
                      const isMine = m.senderUid === firebaseUser?.uid;
                      return (
                        <div
                          key={m.id}
                          className={`flex ${isMine ? 'justify-end' : 'justify-start'}`}
                        >
                          <div
                            className={`max-w-[82%] rounded-2xl px-3.5 py-2 shadow-xs text-xs leading-relaxed ${
                              isMine
                                ? 'bg-emerald-600 text-white rounded-br-sm'
                                : 'bg-white text-slate-800 border border-slate-200 rounded-bl-sm'
                            }`}
                          >
                            {!isMine && (
                              <div className="text-[10px] font-bold text-emerald-700 mb-0.5">
                                {m.senderName}
                              </div>
                            )}
                            <p className="whitespace-pre-wrap break-words">{m.text}</p>
                            <div
                              className={`text-[10px] mt-1 text-right ${
                                isMine ? 'text-emerald-100' : 'text-slate-400'
                              }`}
                            >
                              {formatShortTime(m.createdAt)}
                            </div>
                          </div>
                        </div>
                      );
                    })
                  )}
                  <div ref={messagesEndRef} />
                </div>

                {/* Message Composer */}
                <form
                  onSubmit={handleSendMessage}
                  className="p-3 bg-white border-t border-slate-200 flex items-end gap-2"
                >
                  <textarea
                    rows={1}
                    value={draftText}
                    onChange={(e) => setDraftText(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter' && !e.shiftKey) {
                        e.preventDefault();
                        void handleSendMessage();
                      }
                    }}
                    placeholder="মেসেজ লিখুন..."
                    className="flex-1 px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-emerald-500 resize-none max-h-28"
                  />
                  <button
                    type="submit"
                    disabled={isSendingMsg || !draftText.trim()}
                    className="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer shrink-0"
                  >
                    <Send className="w-4 h-4" />
                    <span className="hidden sm:inline">পাঠান</span>
                  </button>
                </form>
              </>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Broadcast SMS & In-App Push Notifications (All / Class / Staff / Selected) */}
      {subTab === 'broadcast' && (
        <div className="space-y-4">
          {canBroadcast && (
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-4">
              <div className="flex items-center justify-between gap-2">
                <div>
                  <h2 className="text-sm sm:text-base font-black text-slate-900">
                    একসাথে সবাইকে এসএমএস / নোটিফিকেশন পাঠান
                  </h2>
                  <p className="text-xs text-slate-500">
                    একটি মেসেজ লিখে সব অভিভাবক, নির্দিষ্ট শ্রেণি বা শিক্ষকদের কাছে একসাথে পাঠান।
                  </p>
                </div>
                <span className="px-3 py-1 rounded-full bg-indigo-50 text-indigo-700 text-xs font-black shrink-0">
                  {broadcastTargets.length} জন • {uniqueBroadcastPhones.length} নম্বর
                </span>
              </div>

              {/* Audience Buttons */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                {(isMasterAdmin
                  ? [
                      { id: 'all_schools', label: 'সকল স্কুল (Global)' },
                      { id: 'selected', label: 'নির্দিষ্ট স্কুল' },
                    ]
                  : [
                      { id: 'all_guardians', label: 'সকল গার্ডিয়ান' },
                      { id: 'class', label: 'নির্দিষ্ট শ্রেণি' },
                      { id: 'all_staff', label: 'সকল শিক্ষক/স্টাফ' },
                      { id: 'selected', label: 'নির্দিষ্ট ব্যক্তি' },
                    ]
                ).map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setBAudience(opt.id as CommBroadcastAudience)}
                    className={`px-3 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer ${
                      bAudience === opt.id
                        ? 'bg-indigo-600 text-white border-indigo-600 shadow-sm'
                        : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {/* Class Multi-Select */}
              {bAudience === 'class' && (
                <div className="flex flex-wrap gap-2 p-3 rounded-xl bg-slate-50 border border-slate-200">
                  {classList.length === 0 ? (
                    <span className="text-xs text-slate-500">কোনো শ্রেণি পাওয়া যায়নি।</span>
                  ) : (
                    classList.map((cls) => {
                      const active = bSelectedClasses.includes(cls);
                      return (
                        <button
                          key={cls}
                          type="button"
                          onClick={() => toggleClassChip(cls)}
                          className={`px-3 py-1 rounded-full text-xs font-bold border cursor-pointer ${
                            active
                              ? 'bg-indigo-600 text-white border-indigo-600'
                              : 'bg-white text-slate-700 border-slate-300'
                          }`}
                        >
                          {cls}
                        </button>
                      );
                    })
                  )}
                </div>
              )}

              {/* Specific Recipients Multi-Select */}
              {bAudience === 'selected' && (
                <div className="border border-slate-200 rounded-xl overflow-hidden">
                  <div className="p-2 bg-slate-50 border-b border-slate-200 flex items-center gap-2">
                    <Search className="w-3.5 h-3.5 text-slate-400" />
                    <input
                      type="text"
                      value={bRecipientSearch}
                      onChange={(e) => setBRecipientSearch(e.target.value)}
                      placeholder="নির্দিষ্ট প্রাপক খুঁজুন..."
                      className="flex-1 bg-transparent text-xs focus:outline-none"
                    />
                    <span className="text-[11px] font-bold text-indigo-600">
                      {bSelectedKeys.length} নির্বাচিত
                    </span>
                  </div>
                  <div className="max-h-44 overflow-y-auto divide-y divide-slate-100">
                    {filteredRecipientPicker.map((c) => {
                      const checked = bSelectedKeys.includes(c.key);
                      return (
                        <label
                          key={`${c.schoolId}::${c.key}`}
                          className="flex items-center gap-2.5 px-3 py-2 text-xs hover:bg-slate-50 cursor-pointer"
                        >
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleRecipientKey(c.key)}
                            className="rounded border-slate-300 text-indigo-600"
                          />
                          <span className="font-semibold text-slate-800 truncate flex-1">
                            {c.name}
                          </span>
                          <span className="text-[11px] text-slate-500 shrink-0">{c.phone}</span>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Mode Switch: Written SMS vs Voice Broadcast Call */}
              <div className="grid grid-cols-2 gap-2 bg-slate-100 p-1 rounded-xl">
                <button
                  type="button"
                  onClick={() => setBroadcastMode('text')}
                  className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    broadcastMode === 'text'
                      ? 'bg-white text-indigo-700 shadow-xs'
                      : 'text-slate-600 hover:text-slate-800'
                  }`}
                >
                  <Megaphone className="w-3.5 h-3.5" />
                  <span>লিখিত এসএমএস / মেসেজ</span>
                </button>
                <button
                  type="button"
                  onClick={() => setBroadcastMode('voice')}
                  className={`py-2 px-3 rounded-lg text-xs font-bold flex items-center justify-center gap-1.5 transition-all cursor-pointer ${
                    broadcastMode === 'voice'
                      ? 'bg-emerald-600 text-white shadow-xs'
                      : 'text-slate-600 hover:text-slate-800'
                  }`}
                >
                  <Mic className="w-3.5 h-3.5" />
                  <span>ভয়েস কল ব্রডকাস্ট</span>
                </button>
              </div>

              {broadcastMode === 'voice' ? (
                <div className="space-y-3">
                  <VoiceBroadcastRecorder
                    value={recordedVoice}
                    onChange={setRecordedVoice}
                    disabled={isSendingBroadcast}
                  />
                  <input
                    type="text"
                    value={bTitle}
                    onChange={(e) => setBTitle(e.target.value)}
                    maxLength={200}
                    placeholder="কলের বিষয় / শিরোনাম (ঐচ্ছিক, যেমন: জরুরি ছুটি ঘোষণা)"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold focus:outline-none focus:border-emerald-500"
                  />
                  <input
                    type="text"
                    value={bMessage}
                    onChange={(e) => setBMessage(e.target.value)}
                    maxLength={500}
                    placeholder="সংক্ষিপ্ত লিখিত নোট (ঐচ্ছিক)"
                    className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs focus:outline-none focus:border-emerald-500"
                  />
                  <button
                    type="button"
                    disabled={isSendingBroadcast || !recordedVoice}
                    onClick={() => void handleSendVoiceBroadcast()}
                    className="w-full py-3 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-xs font-black flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                  >
                    <PhoneCall className="w-4 h-4" />
                    <span>
                      {isSendingBroadcast
                        ? 'ভয়েস কল পাঠানো হচ্ছে...'
                        : `সবার কাছে স্কুলের ভয়েস কল পাঠান (${broadcastTargets.length})`}
                    </span>
                  </button>
                </div>
              ) : (
                <>
                  {/* Quick Templates */}
                  <div className="flex flex-wrap gap-1.5">
                    {QUICK_TEMPLATES.map((tpl) => (
                      <button
                        key={tpl.label}
                        type="button"
                        onClick={() => {
                          setBTitle(tpl.title);
                          setBMessage(tpl.body);
                        }}
                        className="px-2.5 py-1 rounded-lg bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-[11px] font-bold cursor-pointer"
                      >
                        + {tpl.label}
                      </button>
                    ))}
                  </div>

                  <div className="space-y-2.5">
                    <input
                      type="text"
                      value={bTitle}
                      onChange={(e) => setBTitle(e.target.value)}
                      maxLength={200}
                      placeholder="শিরোনাম / বিষয় (ঐচ্ছিক)"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold focus:outline-none focus:border-indigo-500"
                    />
                    <textarea
                      rows={4}
                      value={bMessage}
                      onChange={(e) => setBMessage(e.target.value)}
                      maxLength={2000}
                      placeholder="আপনার এসএমএস বা নোটিফিকেশন লিখুন..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-slate-50 border border-slate-200 text-xs leading-relaxed focus:outline-none focus:border-indigo-500"
                    />
                    <div className="flex items-center justify-between text-[11px] text-slate-500">
                      <span>
                        অক্ষর: <strong>{smsEstimate.charCount}</strong> ({smsEstimate.isUnicode ? 'বাংলা/Unicode' : 'English/GSM'})
                      </span>
                      <span>
                        আনুমানিক SMS অংশ: <strong>{smsEstimate.segments}</strong> টি
                      </span>
                    </div>
                  </div>

                  {/* Send Buttons */}
                  <div className="flex flex-wrap gap-2 pt-1">
                    <button
                      type="button"
                      disabled={isSendingBroadcast || !bMessage.trim()}
                      onClick={() => void handleSendInAppBroadcast()}
                      className="flex-1 min-w-[200px] py-2.5 px-4 rounded-xl bg-indigo-600 hover:bg-indigo-700 disabled:opacity-50 text-white text-xs font-black flex items-center justify-center gap-2 shadow-sm cursor-pointer"
                    >
                      <Megaphone className="w-4 h-4" />
                      <span>
                        {isSendingBroadcast
                          ? 'পাঠানো হচ্ছে...'
                          : `অ্যাপে সবার কাছে পাঠান (${broadcastTargets.length})`}
                      </span>
                    </button>

                    {uniqueBroadcastPhones.length > 0 && (
                      <>
                        <button
                          type="button"
                          onClick={() => void handleCopyNumbers()}
                          className="py-2.5 px-3.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                        >
                          {copiedNumbers ? <Check className="w-4 h-4 text-emerald-600" /> : <Copy className="w-4 h-4" />}
                          <span>{copiedNumbers ? 'কপি হয়েছে' : 'নম্বর কপি'}</span>
                        </button>

                        {smsBatches.map((batch, idx) => (
                          <a
                            key={idx}
                            href={toBulkSmsHref(
                              batch,
                              `${bTitle.trim() ? `${bTitle.trim()}\n` : ''}${bMessage.trim()}`
                            )}
                            className="py-2.5 px-3.5 rounded-xl bg-amber-500 hover:bg-amber-600 text-white text-xs font-bold flex items-center gap-1.5"
                          >
                            <Smartphone className="w-4 h-4" />
                            <span>
                              {smsBatches.length > 1
                                ? `সিম SMS (ব্যাচ ${idx + 1}: ${batch.length})`
                                : `মোবাইল SMS অ্যাপে পাঠান (${batch.length})`}
                            </span>
                          </a>
                        ))}
                      </>
                    )}
                  </div>
                </>
              )}
            </div>
          )}

          {/* Broadcast History / Guardian Inbox */}
          <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-3">
            <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
              <Users className="w-4 h-4 text-indigo-600" />
              <span>{canBroadcast ? 'পাঠানো ব্রডকাস্ট তালিকা' : 'স্কুল থেকে প্রাপ্ত মেসেজ ও নোটিফিকেশন'}</span>
            </h3>

            {broadcasts.length === 0 ? (
              <p className="text-xs text-slate-400 py-6 text-center">
                এখনো কোনো ব্রডকাস্ট মেসেজ নেই।
              </p>
            ) : (
              <div className="space-y-2.5">
                {broadcasts.map((b) => {
                  const voiceId = extractVoiceIdFromBroadcastId(b.id);
                  return (
                    <div
                      key={b.id}
                      className={`p-3.5 rounded-xl border space-y-1.5 ${
                        voiceId
                          ? 'bg-emerald-50/70 border-emerald-200'
                          : 'bg-slate-50 border-slate-200'
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          {b.title && (
                            <div className="text-xs font-black text-slate-900 flex items-center gap-1.5">
                              {voiceId && <Mic className="w-3.5 h-3.5 text-emerald-600" />}
                              <span>{b.title}</span>
                            </div>
                          )}
                          <div className="text-[11px] text-indigo-700 font-semibold">
                            {getAudienceLabelBn(b.audience, b.targetClasses)} • প্রেরক:{' '}
                            {voiceId ? b.schoolName : b.senderName} • {formatShortTime(b.createdAt)}
                          </div>
                        </div>
                        {(isMasterAdmin || isAdmin || b.senderUid === firebaseUser?.uid) && (
                          <button
                            type="button"
                            onClick={() => void deleteCommBroadcast(b.id, b.schoolId)}
                            className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 hover:bg-rose-50"
                            title="Delete"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                      <p className="text-xs text-slate-700 whitespace-pre-wrap leading-relaxed">
                        {b.message}
                      </p>
                      {voiceId && (
                        <InlineVoiceBroadcastPlayer schoolId={b.schoolId} voiceId={voiceId} />
                      )}
                      <div className="text-[10px] text-slate-400">
                        মোট প্রাপক: {b.recipientCount} জন
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: Call History */}
      {subTab === 'calls' && (
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-4 sm:p-5 space-y-3">
          <h3 className="text-sm font-black text-slate-900 flex items-center gap-2">
            <History className="w-4 h-4 text-slate-700" />
            <span>সাম্প্রতিক কল হিস্ট্রি</span>
          </h3>
          {callHistory.length === 0 ? (
            <p className="text-xs text-slate-400 py-8 text-center">
              এখনো কোনো ইন-অ্যাপ কল হয়নি।
            </p>
          ) : (
            <div className="divide-y divide-slate-100">
              {callHistory.map((call) => {
                const isOutgoing = call.callerUid === firebaseUser?.uid;
                const otherName = isOutgoing ? call.calleeName : call.callerName;
                const otherKey = isOutgoing ? call.calleeKey : call.callerKey;
                const otherRole = isOutgoing ? call.calleeRole : call.callerRole;
                const otherUid = isOutgoing ? call.calleeUid : call.callerUid;
                const isMissed = call.status === 'missed' || call.status === 'rejected';

                const callbackContact: CommContactItem = {
                  key: otherKey,
                  schoolId: call.schoolId,
                  schoolName: call.schoolName,
                  name: otherName,
                  role: otherRole,
                  category:
                    otherRole === 'master_admin'
                      ? 'master_admin'
                      : isSchoolAdminRole(otherRole)
                      ? 'school_admin'
                      : otherRole === 'teacher'
                      ? 'teacher'
                      : 'guardian',
                  phone: call.calleePhone,
                  uid: otherUid,
                };

                return (
                  <div key={call.id} className="py-3 flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <div
                        className={`w-9 h-9 rounded-full flex items-center justify-center shrink-0 ${
                          isMissed
                            ? 'bg-rose-100 text-rose-600'
                            : isOutgoing
                            ? 'bg-emerald-100 text-emerald-700'
                            : 'bg-sky-100 text-sky-700'
                        }`}
                      >
                        {isMissed ? (
                          <PhoneMissed className="w-4 h-4" />
                        ) : isOutgoing ? (
                          <PhoneOutgoing className="w-4 h-4" />
                        ) : (
                          <PhoneIncoming className="w-4 h-4" />
                        )}
                      </div>
                      <div className="min-w-0">
                        <div className="text-xs font-bold text-slate-900 truncate">{otherName}</div>
                        <div className="text-[11px] text-slate-500">
                          {call.callType === 'video' ? 'ভিডিও কল' : 'ভয়েস কল'} •{' '}
                          {call.status === 'missed'
                            ? 'মিসড কল'
                            : call.status === 'rejected'
                            ? 'কেটে দেওয়া হয়েছে'
                            : call.status === 'ringing'
                            ? 'রিং হচ্ছে'
                            : formatCallDuration(call.durationSeconds || 0)}{' '}
                          • {formatShortTime(call.createdAt)}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        disabled={callPhase !== 'idle'}
                        onClick={() => void startCall(callbackContact, call.callType)}
                        className="p-2 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-700 cursor-pointer disabled:opacity-50"
                        title="আবার কল করুন"
                      >
                        {call.callType === 'video' ? (
                          <Video className="w-4 h-4" />
                        ) : (
                          <Phone className="w-4 h-4" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setSelectedContact(callbackContact);
                          setSubTab('chat');
                        }}
                        className="p-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 cursor-pointer"
                        title="মেসেজ দিন"
                      >
                        <MessageSquare className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
};
