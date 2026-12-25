import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  Phone,
  PhoneIncoming,
  PhoneOff,
  Video,
  VideoOff,
  Mic,
  MicOff,
  X,
  Minimize2,
  Maximize2,
  AlertCircle,
  Volume2,
  BellRing,
  CheckCircle2,
  Clock,
  LogOut,
} from 'lucide-react';
import { useAuth } from './AuthContext';
import { useSchool } from './SchoolContext';
import { StorageService } from '../services/storage';
import { resolveSchoolDisplayName } from '../utils/schoolNameResolver';
import {
  WEBRTC_ICE_CONFIG,
  addCallIceCandidate,
  createAttendanceAlertBroadcast,
  createCallSignalDoc,
  emitCommBadgeUpdated,
  fetchCommVoiceAudio,
  subscribeCallIceCandidates,
  subscribeCommBroadcasts,
  subscribeCommThreads,
  subscribeIncomingRingingCalls,
  subscribeSingleCall,
  updateCallSignalDoc,
} from '../services/communicationService';
import {
  CommBroadcastRecord,
  CommCallRecord,
  CommCallType,
  CommContactItem,
} from '../types/communication';
import { AttendanceRecord } from '../types';
import { buildAttendanceMessage, toAsciiDigits } from '../utils/communicationHelper';
import { buildSpeechPayload, pickBestVoice } from '../utils/qrVoiceAnnouncement';
import {
  ATTENDANCE_SAVED_EVENT,
  CommViewerIdentity,
  PLATFORM_SCHOOL_ID,
  SCHOOL_INCOMING_CALL_PROMPT_BN,
  SCHOOL_INCOMING_CALL_TITLE_BN,
  buildAttendanceAlertKind,
  buildAttendanceAlertTitle,
  chunkArray,
  extractVoiceIdFromBroadcastId,
  formatCallDuration,
  getAttendanceAlertDedupKey,
  getPrimarySenderKey,
  getViewerKeys,
  isSchoolAdminRole,
  isStaffRole,
  isTodayAttendanceDate,
  shouldAutoPlayAttendanceAlert,
  shouldAutoPlayVoiceBroadcast,
} from '../utils/communicationServiceHelpers';
import {
  CallNotificationPermission,
  closeLocalCallNotification,
  enableCallPushNotifications,
  getNotificationPermissionState,
  registerCallServiceWorker,
  sendCallCancelPush,
  sendCallPushAlert,
  showLocalCallNotification,
  syncPushSubscriptionIfGranted,
} from '../services/pushNotificationService';

type CallPhase = 'idle' | 'calling' | 'ringing_in' | 'connecting' | 'connected' | 'ended';

interface CallContextValue {
  viewer: CommViewerIdentity;
  senderKey: string;
  activeCall: CommCallRecord | null;
  callPhase: CallPhase;
  callError: string | null;
  unreadCommCount: number;
  startCall: (target: CommContactItem, callType: CommCallType) => Promise<void>;
  acceptIncomingCall: () => Promise<void>;
  rejectIncomingCall: () => Promise<void>;
  endActiveCall: () => Promise<void>;
  clearCallError: () => void;
  notificationPermission: CallNotificationPermission;
  pushSubscriptionActive: boolean;
  pushServerConfigured: boolean;
  requestCallNotifications: () => Promise<{
    permission: CallNotificationPermission;
    subscribed: boolean;
    configured: boolean;
  }>;
}

const CallContext = createContext<CallContextValue | undefined>(undefined);

function getRoleDisplayBn(role?: string | null): string {
  switch (role) {
    case 'master_admin':
      return 'মাস্টার অ্যাডমিন';
    case 'super_admin':
      return 'সুপার অ্যাডমিন / প্রধান শিক্ষক';
    case 'admin':
      return 'স্কুল অ্যাডমিন';
    case 'teacher':
      return 'শিক্ষক';
    case 'accountant':
      return 'হিসাবরক্ষক';
    case 'guardian':
      return 'অভিভাবক';
    case 'student':
      return 'শিক্ষার্থী';
    case 'librarian':
      return 'গ্রন্থাগারিক';
    case 'receptionist':
      return 'ভর্তি কর্মকর্তা';
    default:
      return role || 'ব্যবহারকারী';
  }
}

export function useCommViewerIdentity(): CommViewerIdentity {
  const { activeRole, currentUser, saasSession, firebaseUser } = useAuth();
  const [syncTick, setSyncTick] = useState(0);

  useEffect(() => {
    const bump = () => setSyncTick((n) => n + 1);
    window.addEventListener('school_cloud_data_synced', bump);
    return () => window.removeEventListener('school_cloud_data_synced', bump);
  }, []);

  return useMemo<CommViewerIdentity>(() => {
    const uid = firebaseUser?.uid || '';
    const isMasterAdmin =
      activeRole === 'master_admin' || Boolean(saasSession?.principal?.isMasterAdmin);
    const schoolId = isMasterAdmin
      ? null
      : saasSession?.school?.schoolId || currentUser?.schoolId || null;

    const linkedStudentIds: string[] = [];
    const classNames: string[] = [];

    if (currentUser?.linkedStudentId) {
      linkedStudentIds.push(currentUser.linkedStudentId);
    }

    if (activeRole === 'guardian' || activeRole === 'student') {
      const students = StorageService.getStudents();
      const normPhone = (p?: string) => toAsciiDigits(p || '').replace(/\D/g, '').slice(-10);
      const myPhone = normPhone(currentUser?.phone);
      const myEmail = (currentUser?.email || firebaseUser?.email || '').toLowerCase();

      for (const st of students) {
        const matchId =
          Boolean(currentUser?.linkedStudentId) &&
          (st.id === currentUser.linkedStudentId || st.studentId === currentUser.linkedStudentId);
        const matchUid = Boolean(uid) && st.authUid === uid;
        const matchEmail = Boolean(myEmail) && Boolean(st.email) && st.email?.toLowerCase() === myEmail;
        const matchPhone =
          activeRole === 'guardian' &&
          myPhone.length >= 10 &&
          myPhone !== '1700000000' &&
          (normPhone(st.guardianPhone) === myPhone ||
            normPhone(st.fatherPhone) === myPhone ||
            normPhone(st.motherPhone) === myPhone);

        if (matchId || matchUid || matchEmail || matchPhone) {
          if (!linkedStudentIds.includes(st.id)) linkedStudentIds.push(st.id);
          if (st.className && !classNames.includes(st.className)) classNames.push(st.className);
        }
      }
    }

    return {
      uid,
      role: activeRole,
      isMasterAdmin,
      schoolId,
      linkedStudentIds,
      linkedStaffId: currentUser?.linkedStaffId || null,
      classNames,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    firebaseUser?.uid,
    firebaseUser?.email,
    activeRole,
    currentUser?.schoolId,
    currentUser?.linkedStudentId,
    currentUser?.linkedStaffId,
    currentUser?.phone,
    currentUser?.email,
    saasSession?.principal?.isMasterAdmin,
    saasSession?.school?.schoolId,
    syncTick,
  ]);
}

// Gentle synthesized Web Audio API ringtone (zero external audio file dependencies)
function createRingtoneController() {
  let ctx: AudioContext | null = null;
  let timer: ReturnType<typeof setInterval> | null = null;

  const playBurst = () => {
    try {
      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      if (!AudioCtx) return;
      if (!ctx) ctx = new AudioCtx();
      if (ctx.state === 'suspended') {
        void ctx.resume().catch(() => {});
      }
      const now = ctx.currentTime;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(523.25, now); // C5
      osc.frequency.setValueAtTime(659.25, now + 0.18); // E5
      gain.gain.setValueAtTime(0.001, now);
      gain.gain.exponentialRampToValueAtTime(0.12, now + 0.04);
      gain.gain.exponentialRampToValueAtTime(0.001, now + 0.55);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now);
      osc.stop(now + 0.6);
    } catch {
      // Autoplay policies may block audio until user interacts
    }
  };

  return {
    start() {
      if (timer) return;
      playBurst();
      timer = setInterval(playBurst, 2000);
    },
    stop() {
      if (timer) {
        clearInterval(timer);
        timer = null;
      }
      if (ctx) {
        ctx.close().catch(() => {});
        ctx = null;
      }
    },
  };
}

const SENT_ATT_ALERTS_KEY = 'school_erp_sent_att_alerts_v1';
const PLAYED_ATT_ALERTS_KEY = 'school_erp_played_att_alerts_v1';
const PLAYED_VOICE_BCASTS_KEY = 'school_erp_played_voice_bcasts_v1';

function readBoundedIdList(key: string): string[] {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : [];
  } catch {
    return [];
  }
}

function writeBoundedIdList(key: string, items: string[], maxSize: number): void {
  try {
    const unique = Array.from(new Set(items));
    localStorage.setItem(key, JSON.stringify(unique.slice(-maxSize)));
  } catch {
    // ignore storage quota errors
  }
}

function playAttendanceAlertChime(): void {
  try {
    const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    if (ctx.state === 'suspended') {
      void ctx.resume().catch(() => {});
    }
    const now = ctx.currentTime;
    const tones = [
      { freq: 587.33, start: 0, dur: 0.22 }, // D5
      { freq: 880.0, start: 0.2, dur: 0.35 }, // A5
    ];
    for (const t of tones) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(t.freq, now + t.start);
      gain.gain.setValueAtTime(0.001, now + t.start);
      gain.gain.exponentialRampToValueAtTime(0.14, now + t.start + 0.03);
      gain.gain.exponentialRampToValueAtTime(0.001, now + t.start + t.dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + t.start);
      osc.stop(now + t.start + t.dur + 0.02);
    }
    setTimeout(() => {
      ctx.close().catch(() => {});
    }, 900);
  } catch {
    // Autoplay policies may block audio until user interacts
  }
}

function speakAttendanceAlertBn(
  message: string,
  cachedVoices: SpeechSynthesisVoice[],
  onBlocked?: () => void
): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    const payload = buildSpeechPayload(message);
    if (!payload.cleanText) return;
    window.speechSynthesis.cancel();
    const utterance = new SpeechSynthesisUtterance(payload.cleanText);
    const liveVoices = window.speechSynthesis.getVoices();
    const pool = liveVoices.length > 0 ? liveVoices : cachedVoices;
    const bestVoice = pickBestVoice(pool, payload.prefersBengali);
    if (bestVoice) {
      utterance.voice = bestVoice;
      utterance.lang = bestVoice.lang || payload.lang;
    } else {
      utterance.lang = payload.lang;
    }
    utterance.rate = payload.prefersBengali ? 0.96 : 1.0;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;
    utterance.onerror = (evt) => {
      if (evt.error === 'not-allowed' || evt.error === 'audio-busy') {
        onBlocked?.();
      }
    };
    window.speechSynthesis.speak(utterance);
  } catch {
    onBlocked?.();
  }
}

function stopAttendanceVoice(): void {
  if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
  try {
    window.speechSynthesis.cancel();
  } catch {}
}

function getAttendanceAlertTheme(kind: ReturnType<typeof buildAttendanceAlertKind>) {
  switch (kind) {
    case 'absent':
      return {
        border: 'border-rose-500/40',
        bg: 'from-slate-900 via-slate-900 to-rose-950',
        badge: 'bg-rose-500/20 text-rose-200',
        iconBg: 'from-rose-500 to-red-600',
        ring: 'bg-rose-500/30',
        btn: 'bg-rose-600 hover:bg-rose-500',
        label: 'অনুপস্থিতির অ্যালার্ট',
      };
    case 'late':
      return {
        border: 'border-amber-500/40',
        bg: 'from-slate-900 via-slate-900 to-amber-950',
        badge: 'bg-amber-500/20 text-amber-200',
        iconBg: 'from-amber-500 to-orange-600',
        ring: 'bg-amber-500/30',
        btn: 'bg-amber-600 hover:bg-amber-500',
        label: 'দেরিতে উপস্থিতি',
      };
    case 'excused':
      return {
        border: 'border-sky-500/40',
        bg: 'from-slate-900 via-slate-900 to-sky-950',
        badge: 'bg-sky-500/20 text-sky-200',
        iconBg: 'from-sky-500 to-blue-600',
        ring: 'bg-sky-500/30',
        btn: 'bg-sky-600 hover:bg-sky-500',
        label: 'অনুমোদিত ছুটি',
      };
    case 'checkout':
      return {
        border: 'border-indigo-500/40',
        bg: 'from-slate-900 via-slate-900 to-indigo-950',
        badge: 'bg-indigo-500/20 text-indigo-200',
        iconBg: 'from-indigo-500 to-violet-600',
        ring: 'bg-indigo-500/30',
        btn: 'bg-indigo-600 hover:bg-indigo-500',
        label: 'স্কুল ছুটির প্রস্থান',
      };
    default:
      return {
        border: 'border-emerald-500/40',
        bg: 'from-slate-900 via-slate-900 to-emerald-950',
        badge: 'bg-emerald-500/20 text-emerald-200',
        iconBg: 'from-emerald-500 to-teal-600',
        ring: 'bg-emerald-500/30',
        btn: 'bg-emerald-600 hover:bg-emerald-500',
        label: 'স্কুলে উপস্থিত হয়েছে',
      };
  }
}

export const CallProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const { isAuthenticated, currentUser, saasSession, firebaseUser } = useAuth();
  const { schoolProfile } = useSchool();
  const viewer = useCommViewerIdentity();
  const senderKey = useMemo(() => getPrimarySenderKey(viewer), [viewer]);

  const [incomingCall, setIncomingCall] = useState<CommCallRecord | null>(null);
  const [activeCall, setActiveCall] = useState<CommCallRecord | null>(null);
  const [callPhase, setCallPhase] = useState<CallPhase>('idle');
  const [callError, setCallError] = useState<string | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [isMinimized, setIsMinimized] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [unreadCommCount, setUnreadCommCount] = useState(0);
  const [attendanceAlertQueue, setAttendanceAlertQueue] = useState<CommBroadcastRecord[]>([]);
  const [activeAttendanceAlert, setActiveAttendanceAlert] = useState<CommBroadcastRecord | null>(null);
  const [alertAudioBlocked, setAlertAudioBlocked] = useState(false);

  // Incoming School Voice Broadcast Call state
  const [voiceCallQueue, setVoiceCallQueue] = useState<CommBroadcastRecord[]>([]);
  const [activeVoiceCall, setActiveVoiceCall] = useState<CommBroadcastRecord | null>(null);
  const [voiceCallPhase, setVoiceCallPhase] = useState<'idle' | 'ringing' | 'loading' | 'playing' | 'error'>('idle');
  const [voiceAudioUrl, setVoiceAudioUrl] = useState<string | null>(null);
  const [voiceDurationSec, setVoiceDurationSec] = useState<number>(0);
  const [voiceCallError, setVoiceCallError] = useState<string | null>(null);
  const [notificationPermission, setNotificationPermission] = useState<CallNotificationPermission>(
    () => getNotificationPermissionState()
  );
  const [pushSubscriptionActive, setPushSubscriptionActive] = useState<boolean>(false);
  const [pushServerConfigured, setPushServerConfigured] = useState<boolean>(false);

  const pcRef = useRef<RTCPeerConnection | null>(null);
  const localStreamRef = useRef<MediaStream | null>(null);
  const remoteStreamRef = useRef<MediaStream | null>(null);
  const localVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteVideoRef = useRef<HTMLVideoElement | null>(null);
  const remoteAudioRef = useRef<HTMLAudioElement | null>(null);
  const voiceAudioElRef = useRef<HTMLAudioElement | null>(null);
  const callUnsubRef = useRef<(() => void) | null>(null);
  const iceUnsubRef = useRef<(() => void) | null>(null);
  const ringTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const bgNotifIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const activeNotifCallIdRef = useRef<string | null>(null);
  const callPhaseRef = useRef<CallPhase>('idle');
  const pendingDeepLinkActionRef = useRef<{ callId: string; action: string } | null>(null);
  const callStartMsRef = useRef<number | null>(null);
  const pendingIceRef = useRef<RTCIceCandidateInit[]>([]);
  const ringtoneRef = useRef(createRingtoneController());
  const dismissedCallIdsRef = useRef<Set<string>>(new Set());
  const speechVoicesRef = useRef<SpeechSynthesisVoice[]>([]);
  const speechTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const schoolPromptIntervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const schoolPromptDelayTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const playedAttAlertsRef = useRef<Set<string>>(new Set(readBoundedIdList(PLAYED_ATT_ALERTS_KEY)));
  const playedVoiceBcastsRef = useRef<Set<string>>(new Set(readBoundedIdList(PLAYED_VOICE_BCASTS_KEY)));
  const sentAttAlertsRef = useRef<Set<string>>(new Set(readBoundedIdList(SENT_ATT_ALERTS_KEY)));
  const activeAttendanceAlertRef = useRef<CommBroadcastRecord | null>(null);
  const attendanceAlertQueueRef = useRef<CommBroadcastRecord[]>([]);
  const activeVoiceCallRef = useRef<CommBroadcastRecord | null>(null);
  const voiceCallQueueRef = useRef<CommBroadcastRecord[]>([]);

  useEffect(() => {
    callPhaseRef.current = callPhase;
  }, [callPhase]);

  useEffect(() => {
    activeAttendanceAlertRef.current = activeAttendanceAlert;
  }, [activeAttendanceAlert]);

  useEffect(() => {
    attendanceAlertQueueRef.current = attendanceAlertQueue;
  }, [attendanceAlertQueue]);

  useEffect(() => {
    activeVoiceCallRef.current = activeVoiceCall;
  }, [activeVoiceCall]);

  useEffect(() => {
    voiceCallQueueRef.current = voiceCallQueue;
  }, [voiceCallQueue]);

  const attachStreamsToMedia = useCallback(() => {
    if (localVideoRef.current && localStreamRef.current) {
      localVideoRef.current.srcObject = localStreamRef.current;
    }
    if (remoteVideoRef.current && remoteStreamRef.current) {
      remoteVideoRef.current.srcObject = remoteStreamRef.current;
    }
    if (remoteAudioRef.current && remoteStreamRef.current) {
      remoteAudioRef.current.srcObject = remoteStreamRef.current;
      void remoteAudioRef.current.play().catch(() => {});
    }
  }, []);

  const stopSchoolCallRingPrompt = useCallback(() => {
    if (schoolPromptIntervalRef.current) {
      clearInterval(schoolPromptIntervalRef.current);
      schoolPromptIntervalRef.current = null;
    }
    if (schoolPromptDelayTimerRef.current) {
      clearTimeout(schoolPromptDelayTimerRef.current);
      schoolPromptDelayTimerRef.current = null;
    }
    ringtoneRef.current.stop();
    stopAttendanceVoice();
    if (bgNotifIntervalRef.current) {
      clearInterval(bgNotifIntervalRef.current);
      bgNotifIntervalRef.current = null;
    }
    if (activeNotifCallIdRef.current) {
      void closeLocalCallNotification(activeNotifCallIdRef.current);
      activeNotifCallIdRef.current = null;
    }
  }, []);

  const startSchoolCallRingPrompt = useCallback(() => {
    stopSchoolCallRingPrompt();
    const playOneCycle = () => {
      playAttendanceAlertChime();
      if (schoolPromptDelayTimerRef.current) {
        clearTimeout(schoolPromptDelayTimerRef.current);
      }
      schoolPromptDelayTimerRef.current = setTimeout(() => {
        schoolPromptDelayTimerRef.current = null;
        speakAttendanceAlertBn(SCHOOL_INCOMING_CALL_PROMPT_BN, speechVoicesRef.current);
      }, 450);
    };
    playOneCycle();
    schoolPromptIntervalRef.current = setInterval(playOneCycle, 6500);
  }, [stopSchoolCallRingPrompt]);

  const cleanupMediaAndSignaling = useCallback(() => {
    stopSchoolCallRingPrompt();
    if (ringTimeoutRef.current) {
      clearTimeout(ringTimeoutRef.current);
      ringTimeoutRef.current = null;
    }
    if (callUnsubRef.current) {
      callUnsubRef.current();
      callUnsubRef.current = null;
    }
    if (iceUnsubRef.current) {
      iceUnsubRef.current();
      iceUnsubRef.current = null;
    }
    if (pcRef.current) {
      try {
        pcRef.current.onicecandidate = null;
        pcRef.current.ontrack = null;
        pcRef.current.onconnectionstatechange = null;
        pcRef.current.close();
      } catch {}
      pcRef.current = null;
    }
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    remoteStreamRef.current = null;
    pendingIceRef.current = [];
    callStartMsRef.current = null;
    setIsMuted(false);
    setIsCameraOff(false);
    setIsMinimized(false);
  }, [stopSchoolCallRingPrompt]);

  // Cleanup on unmount
  useEffect(() => {
    return () => {
      cleanupMediaAndSignaling();
      if (speechTimerRef.current) clearTimeout(speechTimerRef.current);
    };
  }, [cleanupMediaAndSignaling]);

  // Warm up browser speech synthesis voices for instant Bengali voice alerts
  useEffect(() => {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) return;
    const syncVoices = () => {
      try {
        const list = window.speechSynthesis.getVoices();
        if (Array.isArray(list) && list.length > 0) {
          speechVoicesRef.current = list;
        }
      } catch {}
    };
    syncVoices();
    try {
      window.speechSynthesis.addEventListener?.('voiceschanged', syncVoices);
    } catch {
      window.speechSynthesis.onvoiceschanged = syncVoices;
    }
    return () => {
      try {
        window.speechSynthesis.removeEventListener?.('voiceschanged', syncVoices);
      } catch {}
    };
  }, []);

  const triggerAttendanceVoicePlayback = useCallback((alert: CommBroadcastRecord) => {
    setAlertAudioBlocked(false);
    playAttendanceAlertChime();
    if (speechTimerRef.current) clearTimeout(speechTimerRef.current);
    speechTimerRef.current = setTimeout(() => {
      speakAttendanceAlertBn(alert.message, speechVoicesRef.current, () => {
        setAlertAudioBlocked(true);
      });
    }, 450);
  }, []);

  const replayActiveAttendanceAlert = useCallback(() => {
    if (!activeAttendanceAlert) return;
    triggerAttendanceVoicePlayback(activeAttendanceAlert);
  }, [activeAttendanceAlert, triggerAttendanceVoicePlayback]);

  const dismissActiveAttendanceAlert = useCallback(() => {
    if (speechTimerRef.current) {
      clearTimeout(speechTimerRef.current);
      speechTimerRef.current = null;
    }
    stopAttendanceVoice();
    setAlertAudioBlocked(false);
    const nextQueue = [...attendanceAlertQueueRef.current];
    if (nextQueue.length === 0) {
      activeAttendanceAlertRef.current = null;
      setActiveAttendanceAlert(null);
      return;
    }
    const [next, ...rest] = nextQueue;
    attendanceAlertQueueRef.current = rest;
    activeAttendanceAlertRef.current = next;
    setAttendanceAlertQueue(rest);
    setActiveAttendanceAlert(next);
    triggerAttendanceVoicePlayback(next);
  }, [triggerAttendanceVoicePlayback]);

  // Sender side: automatically dispatch in-app attendance alert whenever staff/QR/Face scan saves today's attendance
  useEffect(() => {
    if (!isAuthenticated || !firebaseUser?.uid) return;
    if (!isStaffRole(viewer.role) && !viewer.isMasterAdmin) return;

    const handleAttendanceSaved = (event: Event) => {
      const custom = event as CustomEvent<{ records?: AttendanceRecord[] }>;
      const records = custom.detail?.records;
      if (!Array.isArray(records) || records.length === 0) return;

      const resolvedSchoolId = saasSession?.school?.schoolId || currentUser?.schoolId || '';
      if (!resolvedSchoolId) return;

      const resolvedSchoolName =
        resolveSchoolDisplayName(schoolProfile, saasSession?.school, 'bn') ||
        schoolProfile?.nameBn ||
        schoolProfile?.nameEn ||
        'Smart School BD';
      const senderName =
        currentUser?.nameBn || currentUser?.name || firebaseUser.displayName || 'School Attendance';

      const studentsById = new Map(StorageService.getStudents().map((s) => [s.id, s]));
      const allowedStatuses = new Set(['Present', 'Late', 'Absent', 'Excused']);

      const tasks: Array<() => Promise<void>> = [];

      for (const rec of records) {
        if (!rec || (rec.targetType || 'student') !== 'student') continue;
        if (!rec.targetId || !allowedStatuses.has(rec.status)) continue;
        if (!isTodayAttendanceDate(rec.date)) continue;

        const isCheckOut = Boolean(rec.outTime && rec.outTime !== '—');
        const dedupKey = getAttendanceAlertDedupKey(
          resolvedSchoolId,
          rec.date,
          rec.targetId,
          rec.status,
          isCheckOut
        );
        if (sentAttAlertsRef.current.has(dedupKey)) continue;

        sentAttAlertsRef.current.add(dedupKey);
        writeBoundedIdList(SENT_ATT_ALERTS_KEY, Array.from(sentAttAlertsRef.current), 500);

        const st = studentsById.get(rec.targetId);
        const studentName = st?.nameBn || st?.nameEn || rec.targetName || 'শিক্ষার্থী';
        const className = st?.className || rec.className || '';
        const section = st?.section || rec.section || '';
        const roll = st?.roll || rec.rollOrEmpId || '';
        const clsInfo = `${className}${section ? ` (${section})` : ''}${roll ? `, রোল ${roll}` : ''}`;

        const title = buildAttendanceAlertTitle(rec.status, isCheckOut);
        const message = isCheckOut
          ? `প্রিয় অভিভাবক, আপনার সন্তান ${studentName}${clsInfo ? ` (${clsInfo})` : ''} আজ (${rec.date}) বিদ্যালয় থেকে ছুটি হয়েছে${rec.outTime && rec.outTime !== '—' ? ` (প্রস্থান: ${rec.outTime})` : ''}${rec.inTime && rec.inTime !== '—' ? `, প্রবেশ: ${rec.inTime}` : ''}। — ${resolvedSchoolName}`
          : buildAttendanceMessage({
              studentName,
              roll,
              className,
              section,
              date: rec.date,
              status: rec.status,
              inTime: rec.inTime && rec.inTime !== '—' ? rec.inTime : undefined,
              outTime: rec.outTime && rec.outTime !== '—' ? rec.outTime : undefined,
              schoolName: resolvedSchoolName,
              lang: 'bn',
            });

        tasks.push(async () => {
          await createAttendanceAlertBroadcast({
            schoolId: resolvedSchoolId,
            schoolName: resolvedSchoolName,
            senderUid: firebaseUser.uid,
            senderName,
            senderRole: viewer.role,
            studentId: rec.targetId,
            date: rec.date,
            status: rec.status,
            isCheckOut,
            title,
            message,
          });
        });
      }

      if (tasks.length === 0) return;

      // Send in small chunks so "Mark All Present" stays gentle on Firestore
      void (async () => {
        for (const group of chunkArray(tasks, 5)) {
          await Promise.allSettled(group.map((fn) => fn()));
        }
      })();
    };

    window.addEventListener(ATTENDANCE_SAVED_EVENT, handleAttendanceSaved);
    return () => {
      window.removeEventListener(ATTENDANCE_SAVED_EVENT, handleAttendanceSaved);
    };
  }, [isAuthenticated, firebaseUser, viewer.role, viewer.isMasterAdmin, saasSession?.school, currentUser, schoolProfile]);

  const acceptVoiceBroadcastCall = useCallback(async () => {
    const call = activeVoiceCallRef.current;
    if (!call) return;
    stopSchoolCallRingPrompt();
    setVoiceCallError(null);
    setVoiceCallPhase('loading');

    const voiceId = extractVoiceIdFromBroadcastId(call.id);
    if (!voiceId) {
      setVoiceCallError('ভয়েস অডিও পাওয়া যায়নি।');
      setVoiceCallPhase('error');
      return;
    }

    const audioDoc = await fetchCommVoiceAudio(call.schoolId, voiceId);
    if (!audioDoc?.audioDataUrl) {
      setVoiceCallError('ভয়েস অডিওটি লোড করা যায়নি বা মুছে ফেলা হয়েছে।');
      setVoiceCallPhase('error');
      return;
    }

    setVoiceAudioUrl(audioDoc.audioDataUrl);
    setVoiceDurationSec(audioDoc.durationSeconds || 0);
    setVoiceCallPhase('playing');
    setTimeout(() => {
      void voiceAudioElRef.current?.play().catch(() => {});
    }, 80);
  }, [stopSchoolCallRingPrompt]);

  const dismissVoiceBroadcastCall = useCallback(() => {
    stopSchoolCallRingPrompt();
    if (voiceAudioElRef.current) {
      try {
        voiceAudioElRef.current.pause();
        voiceAudioElRef.current.currentTime = 0;
      } catch {}
    }
    setVoiceAudioUrl(null);
    setVoiceDurationSec(0);
    setVoiceCallError(null);

    const nextQueue = [...voiceCallQueueRef.current];
    if (nextQueue.length === 0) {
      activeVoiceCallRef.current = null;
      setActiveVoiceCall(null);
      setVoiceCallPhase('idle');
      return;
    }
    const [next, ...rest] = nextQueue;
    voiceCallQueueRef.current = rest;
    activeVoiceCallRef.current = next;
    setVoiceCallQueue(rest);
    setActiveVoiceCall(next);
    setVoiceCallPhase('ringing');
    startSchoolCallRingPrompt();
  }, [stopSchoolCallRingPrompt, startSchoolCallRingPrompt]);

  // Receiver side: single shared listener for fresh attendance alerts (guardian/student) AND school voice broadcast calls (all school users)
  useEffect(() => {
    if (!isAuthenticated || !firebaseUser?.uid) return;
    if (viewer.isMasterAdmin && !viewer.schoolId) return;

    const isGuardianOrStudent = viewer.role === 'guardian' || viewer.role === 'student';

    const unsub = subscribeCommBroadcasts({
      viewer,
      onUpdate: (broadcasts) => {
        // 1. Fresh School Voice Broadcast Calls (for guardians, students, teachers, staff, etc.)
        const freshVoices = broadcasts
          .filter((b) =>
            shouldAutoPlayVoiceBroadcast(b, firebaseUser.uid, playedVoiceBcastsRef.current)
          )
          .reverse();

        if (freshVoices.length > 0) {
          for (const b of freshVoices) {
            playedVoiceBcastsRef.current.add(b.id);
          }
          writeBoundedIdList(
            PLAYED_VOICE_BCASTS_KEY,
            Array.from(playedVoiceBcastsRef.current),
            100
          );

          if (!activeVoiceCallRef.current) {
            const [first, ...rest] = freshVoices;
            activeVoiceCallRef.current = first;
            setActiveVoiceCall(first);
            setVoiceCallPhase('ringing');
            setVoiceAudioUrl(null);
            setVoiceCallError(null);
            if (rest.length > 0) {
              const nextQueue = [...voiceCallQueueRef.current, ...rest];
              voiceCallQueueRef.current = nextQueue;
              setVoiceCallQueue(nextQueue);
            }
            startSchoolCallRingPrompt();
          } else {
            const nextQueue = [...voiceCallQueueRef.current, ...freshVoices];
            voiceCallQueueRef.current = nextQueue;
            setVoiceCallQueue(nextQueue);
          }
        }

        // 2. Fresh Automatic Attendance Alerts (guardians & students only)
        if (!isGuardianOrStudent) return;

        const fresh = broadcasts
          .filter((b) => shouldAutoPlayAttendanceAlert(b, playedAttAlertsRef.current))
          .reverse();

        if (fresh.length === 0) return;

        for (const b of fresh) {
          playedAttAlertsRef.current.add(b.id);
        }
        writeBoundedIdList(PLAYED_ATT_ALERTS_KEY, Array.from(playedAttAlertsRef.current), 100);

        if (!activeAttendanceAlertRef.current) {
          const [first, ...rest] = fresh;
          activeAttendanceAlertRef.current = first;
          setActiveAttendanceAlert(first);
          if (rest.length > 0) {
            const nextQueue = [...attendanceAlertQueueRef.current, ...rest];
            attendanceAlertQueueRef.current = nextQueue;
            setAttendanceAlertQueue(nextQueue);
          }
          if (!activeVoiceCallRef.current) {
            triggerAttendanceVoicePlayback(first);
          }
        } else {
          const nextQueue = [...attendanceAlertQueueRef.current, ...fresh];
          attendanceAlertQueueRef.current = nextQueue;
          setAttendanceAlertQueue(nextQueue);
        }
      },
    });

    return () => unsub();
  }, [
    isAuthenticated,
    firebaseUser?.uid,
    viewer,
    triggerAttendanceVoicePlayback,
    startSchoolCallRingPrompt,
  ]);

  // Live call duration timer
  useEffect(() => {
    if (callPhase !== 'connected') {
      setElapsedSeconds(0);
      return;
    }
    if (!callStartMsRef.current) callStartMsRef.current = Date.now();
    const timer = setInterval(() => {
      const start = callStartMsRef.current || Date.now();
      setElapsedSeconds(Math.floor((Date.now() - start) / 1000));
    }, 1000);
    return () => clearInterval(timer);
  }, [callPhase]);

  // Keep media elements bound when view toggles minimized/video
  useEffect(() => {
    attachStreamsToMedia();
  }, [attachStreamsToMedia, callPhase, isMinimized, activeCall?.id]);

  // Subscribe to unread threads globally for Sidebar & Portal badge
  useEffect(() => {
    if (!isAuthenticated || !firebaseUser?.uid) {
      setUnreadCommCount(0);
      emitCommBadgeUpdated(0);
      return;
    }
    const isMaster = viewer.isMasterAdmin || viewer.role === 'master_admin';
    const isAdmin = isSchoolAdminRole(viewer.role);

    const unsub = subscribeCommThreads({
      viewer,
      onUpdate: (threads) => {
        const count = threads.filter((t) => {
          if (isMaster) return t.unreadByMaster;
          if (isAdmin) return t.unreadByAdmin;
          return t.unreadByCounterpart;
        }).length;
        setUnreadCommCount(count);
        emitCommBadgeUpdated(count);
      },
    });
    return () => unsub();
  }, [isAuthenticated, firebaseUser?.uid, viewer]);

  // Register Call Service Worker globally and auto-sync Web Push subscription on login
  useEffect(() => {
    void registerCallServiceWorker();
    setNotificationPermission(getNotificationPermissionState());
    if (!isAuthenticated || !firebaseUser?.uid) {
      setPushSubscriptionActive(false);
      return;
    }
    const keys = getViewerKeys(viewer);
    void syncPushSubscriptionIfGranted({
      schoolId: viewer.schoolId || PLATFORM_SCHOOL_ID,
      role: viewer.role,
      senderKeys: keys,
    }).then((res) => {
      setPushSubscriptionActive(res.subscribed);
      setPushServerConfigured(res.configured);
      setNotificationPermission(getNotificationPermissionState());
    });
  }, [isAuthenticated, firebaseUser?.uid, viewer]);

  // Capture ?incomingCall=...&callAction=... deep link when opened from an OS notification tap
  useEffect(() => {
    if (typeof window === 'undefined') return;
    try {
      const params = new URLSearchParams(window.location.search);
      const callId = params.get('incomingCall');
      const action = params.get('callAction') || 'open';
      if (callId) {
        pendingDeepLinkActionRef.current = { callId, action };
        params.delete('incomingCall');
        params.delete('callAction');
        const nextQuery = params.toString();
        const nextUrl = `${window.location.pathname}${nextQuery ? `?${nextQuery}` : ''}${window.location.hash}`;
        window.history.replaceState({}, '', nextUrl);
      }
    } catch {
      // ignore URL parsing errors
    }
  }, []);

  const requestCallNotifications = useCallback(async () => {
    const res = await enableCallPushNotifications({
      schoolId: viewer.schoolId || PLATFORM_SCHOOL_ID,
      role: viewer.role,
      senderKeys: getViewerKeys(viewer),
    });
    setNotificationPermission(res.permission);
    setPushSubscriptionActive(res.subscribed);
    setPushServerConfigured(res.configured);
    return res;
  }, [viewer]);

  // Helper to show repeating OS notifications while incoming call is ringing (for YouTube/Facebook/background tabs)
  const triggerBackgroundCallNotification = useCallback(
    (call: CommCallRecord, isSchoolCallingGuardian: boolean) => {
      if (getNotificationPermissionState() !== 'granted') return;
      const callerTitle = isSchoolCallingGuardian
        ? SCHOOL_INCOMING_CALL_TITLE_BN
        : call.callerName || 'স্কুল';
      const payload = {
        callId: call.id,
        callType: call.callType,
        callerName: callerTitle,
        schoolName: call.schoolName,
        title:
          call.callType === 'video'
            ? `ইনকামিং ভিডিও কল — ${callerTitle}`
            : `ইনকামিং ভয়েস কল — ${callerTitle}`,
        body: `${call.schoolName || 'SmartSchoolBD'} থেকে কল আসছে। রিসিভ করতে ট্যাপ করুন।`,
      };

      activeNotifCallIdRef.current = call.id;
      void showLocalCallNotification(payload);
      if (bgNotifIntervalRef.current) {
        clearInterval(bgNotifIntervalRef.current);
      }
      bgNotifIntervalRef.current = setInterval(() => {
        if (callPhaseRef.current !== 'ringing_in' || activeNotifCallIdRef.current !== call.id) {
          if (bgNotifIntervalRef.current) {
            clearInterval(bgNotifIntervalRef.current);
            bgNotifIntervalRef.current = null;
          }
          return;
        }
        if (typeof document !== 'undefined' && (document.hidden || !document.hasFocus())) {
          void showLocalCallNotification(payload);
        }
      }, 10000);
    },
    []
  );

  // Subscribe globally to incoming ringing calls (stable subscription — never tears down mid-ring)
  useEffect(() => {
    if (!isAuthenticated || !firebaseUser?.uid) {
      setIncomingCall(null);
      stopSchoolCallRingPrompt();
      return;
    }

    const unsub = subscribeIncomingRingingCalls({
      viewer,
      onCalls: (calls) => {
        // Don't interrupt an active connected/outgoing call with a second ring overlay
        if (callPhaseRef.current !== 'idle' && callPhaseRef.current !== 'ringing_in') {
          return;
        }
        const next = calls.find((c) => !dismissedCallIdsRef.current.has(c.id)) || null;
        if (next) {
          const isNewRing = activeNotifCallIdRef.current !== next.id;
          const isSchoolCallingGuardian =
            (viewer.role === 'guardian' || viewer.role === 'student') &&
            isStaffRole(next.callerRole);
          setIncomingCall(next);
          setActiveCall(next);
          setCallPhase('ringing_in');
          callPhaseRef.current = 'ringing_in';
          if (isSchoolCallingGuardian) {
            startSchoolCallRingPrompt();
          } else {
            ringtoneRef.current.start();
          }
          if (
            isNewRing &&
            (typeof document === 'undefined' || document.hidden || !document.hasFocus())
          ) {
            triggerBackgroundCallNotification(next, isSchoolCallingGuardian);
          } else if (isNewRing) {
            // Track ID even in foreground so switching away mid-ring still notifies immediately
            activeNotifCallIdRef.current = next.id;
          }
        } else if (callPhaseRef.current === 'ringing_in') {
          stopSchoolCallRingPrompt();
          setIncomingCall(null);
          setActiveCall(null);
          setCallPhase('idle');
          callPhaseRef.current = 'idle';
        }
      },
    });

    return () => {
      unsub();
    };
  }, [
    isAuthenticated,
    firebaseUser?.uid,
    viewer,
    startSchoolCallRingPrompt,
    stopSchoolCallRingPrompt,
    triggerBackgroundCallNotification,
  ]);

  // If the user switches to Facebook/YouTube/another app while a call is already ringing, pop an OS notification
  useEffect(() => {
    const handleVisibility = () => {
      if (callPhaseRef.current !== 'ringing_in' || !incomingCall) return;
      if (document.hidden || !document.hasFocus()) {
        const isSchoolCallingGuardian =
          (viewer.role === 'guardian' || viewer.role === 'student') &&
          isStaffRole(incomingCall.callerRole);
        triggerBackgroundCallNotification(incomingCall, isSchoolCallingGuardian);
      } else {
        void closeLocalCallNotification(incomingCall.id);
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('blur', handleVisibility);
    window.addEventListener('focus', handleVisibility);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('blur', handleVisibility);
      window.removeEventListener('focus', handleVisibility);
    };
  }, [incomingCall, viewer.role, triggerBackgroundCallNotification]);

  const flushPendingIce = useCallback(async (pc: RTCPeerConnection) => {
    const queue = [...pendingIceRef.current];
    pendingIceRef.current = [];
    for (const c of queue) {
      try {
        await pc.addIceCandidate(new RTCIceCandidate(c));
      } catch {}
    }
  }, []);

  const acquireLocalMedia = useCallback(async (callType: CommCallType): Promise<MediaStream> => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      throw new Error('এই ব্রাউজারে মাইক্রোফোন/ক্যামেরা কল সাপোর্ট করে না। অনুগ্রহ করে আধুনিক Chrome/Edge ব্যবহার করুন।');
    }
    try {
      return await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: callType === 'video' ? { facingMode: 'user' } : false,
      });
    } catch (err: any) {
      if (callType === 'video' && (err?.name === 'NotFoundError' || err?.name === 'NotReadableError')) {
        // Fallback to audio-only if webcam missing
        return await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
      }
      if (err?.name === 'NotAllowedError' || err?.name === 'PermissionDeniedError') {
        throw new Error('কল করার জন্য ব্রাউজারে মাইক্রোফোন/ক্যামেরা পারমিশন Allow করুন।');
      }
      throw new Error('মাইক্রোফোন বা ক্যামেরা চালু করা যায়নি। ডিভাইস সেটিংস চেক করুন।');
    }
  }, []);

  const buildPeerConnection = useCallback(
    (localStream: MediaStream, onIce: (cand: RTCIceCandidateInit) => void): RTCPeerConnection => {
      const pc = new RTCPeerConnection(WEBRTC_ICE_CONFIG);
      const remoteStream = new MediaStream();
      remoteStreamRef.current = remoteStream;

      localStream.getTracks().forEach((track) => {
        pc.addTrack(track, localStream);
      });

      pc.ontrack = (event) => {
        event.streams[0]?.getTracks().forEach((track) => {
          remoteStream.addTrack(track);
        });
        attachStreamsToMedia();
      };

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          onIce(event.candidate.toJSON());
        }
      };

      pc.onconnectionstatechange = () => {
        if (pc.connectionState === 'connected') {
          stopSchoolCallRingPrompt();
          if (!callStartMsRef.current) callStartMsRef.current = Date.now();
          setCallPhase('connected');
        }
      };

      return pc;
    },
    [attachStreamsToMedia, stopSchoolCallRingPrompt]
  );

  const startCall = useCallback(
    async (target: CommContactItem, callType: CommCallType) => {
      if (!firebaseUser?.uid) {
        setCallError('কল করতে অনুগ্রহ করে লগইন করুন।');
        return;
      }
      if (callPhase !== 'idle') {
        setCallError('ইতিমধ্যে একটি কল চালু আছে।');
        return;
      }

      setCallError(null);
      try {
        const localStream = await acquireLocalMedia(callType);
        localStreamRef.current = localStream;

        const bufferedCallerIce: RTCIceCandidateInit[] = [];
        let createdCallId: string | null = null;

        const pc = buildPeerConnection(localStream, (cand) => {
          if (createdCallId) {
            void addCallIceCandidate(createdCallId, 'caller', cand, firebaseUser.uid);
          } else {
            bufferedCallerIce.push(cand);
          }
        });
        pcRef.current = pc;

        const offer = await pc.createOffer({
          offerToReceiveAudio: true,
          offerToReceiveVideo: callType === 'video',
        });
        await pc.setLocalDescription(offer);

        const resolvedSchoolId =
          target.schoolId || saasSession?.school?.schoolId || currentUser?.schoolId || PLATFORM_SCHOOL_ID;
        const resolvedSchoolName =
          target.schoolName ||
          resolveSchoolDisplayName(schoolProfile, saasSession?.school, 'bn') ||
          'Smart School BD ERP';

        const callDoc = await createCallSignalDoc({
          schoolId: resolvedSchoolId,
          schoolName: resolvedSchoolName,
          callType,
          callerUid: firebaseUser.uid,
          callerName: currentUser?.nameBn || currentUser?.name || firebaseUser.displayName || 'User',
          callerRole: viewer.role,
          callerKey: senderKey,
          calleeKey: target.key,
          calleeUid: target.uid,
          calleeName: target.name,
          calleeRole: target.role,
          calleePhone: target.phone,
          offer,
        });
        createdCallId = callDoc.id;

        // Fire high-urgency Web Push so callee gets alerted even inside YouTube/Facebook or background
        void sendCallPushAlert({
          callId: callDoc.id,
          schoolId: resolvedSchoolId,
          calleeUid: target.uid,
          calleeKey: target.key,
          callType,
          callerName: callDoc.callerName,
          schoolName: resolvedSchoolName,
        });

        for (const c of bufferedCallerIce) {
          void addCallIceCandidate(callDoc.id, 'caller', c, firebaseUser.uid);
        }

        setActiveCall(callDoc);
        setCallPhase('calling');
        callPhaseRef.current = 'calling';
        attachStreamsToMedia();

        // Listen for answer / reject / end
        callUnsubRef.current = subscribeSingleCall(callDoc.id, async (updated) => {
          if (!updated) return;
          setActiveCall(updated);
          if (updated.answer && pcRef.current && !pcRef.current.currentRemoteDescription) {
            setCallPhase('connecting');
            try {
              await pcRef.current.setRemoteDescription(new RTCSessionDescription(updated.answer));
              await flushPendingIce(pcRef.current);
            } catch {}
          }
          if (updated.status === 'rejected') {
            setCallError(`${target.name} কলটি কেটে দিয়েছেন।`);
            cleanupMediaAndSignaling();
            setCallPhase('idle');
            setActiveCall(null);
          } else if (updated.status === 'ended' || updated.status === 'missed') {
            cleanupMediaAndSignaling();
            setCallPhase('idle');
            setActiveCall(null);
          }
        });

        iceUnsubRef.current = subscribeCallIceCandidates(callDoc.id, 'callee', async (cand) => {
          if (!pcRef.current) return;
          if (pcRef.current.currentRemoteDescription) {
            try {
              await pcRef.current.addIceCandidate(new RTCIceCandidate(cand));
            } catch {}
          } else {
            pendingIceRef.current.push(cand);
          }
        });

        // Auto mark missed after 45 seconds if unanswered
        ringTimeoutRef.current = setTimeout(() => {
          void updateCallSignalDoc(callDoc.id, {
            status: 'missed',
            endedAt: new Date().toISOString(),
          });
          void sendCallCancelPush({
            callId: callDoc.id,
            schoolId: resolvedSchoolId,
            calleeUid: target.uid,
            calleeKey: target.key,
          });
          setCallError(`${target.name} কল রিসিভ করেননি। অফলাইনে থাকলে "সিম কল" দিয়ে চেষ্টা করুন।`);
          cleanupMediaAndSignaling();
          setCallPhase('idle');
          callPhaseRef.current = 'idle';
          setActiveCall(null);
        }, 45000);
      } catch (err: any) {
        cleanupMediaAndSignaling();
        setCallPhase('idle');
        setActiveCall(null);
        setCallError(err?.message || 'কল শুরু করা যায়নি।');
      }
    },
    [
      firebaseUser,
      callPhase,
      acquireLocalMedia,
      buildPeerConnection,
      saasSession?.school,
      currentUser,
      schoolProfile,
      viewer.role,
      senderKey,
      attachStreamsToMedia,
      flushPendingIce,
      cleanupMediaAndSignaling,
    ]
  );

  const acceptIncomingCall = useCallback(async () => {
    const call = incomingCall || activeCall;
    if (!call || !firebaseUser?.uid) return;
    stopSchoolCallRingPrompt();
    setCallError(null);

    try {
      const localStream = await acquireLocalMedia(call.callType);
      localStreamRef.current = localStream;

      const pc = buildPeerConnection(localStream, (cand) => {
        void addCallIceCandidate(call.id, 'callee', cand, firebaseUser.uid);
      });
      pcRef.current = pc;

      iceUnsubRef.current = subscribeCallIceCandidates(call.id, 'caller', async (cand) => {
        if (!pcRef.current) return;
        if (pcRef.current.currentRemoteDescription) {
          try {
            await pcRef.current.addIceCandidate(new RTCIceCandidate(cand));
          } catch {}
        } else {
          pendingIceRef.current.push(cand);
        }
      });

      if (call.offer) {
        await pc.setRemoteDescription(new RTCSessionDescription(call.offer));
        await flushPendingIce(pc);
      }

      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);

      setIncomingCall(null);
      setActiveCall(call);
      setCallPhase('connecting');
      attachStreamsToMedia();

      await updateCallSignalDoc(call.id, {
        status: 'accepted',
        answer,
        answeredByUid: firebaseUser.uid,
        answeredByName: currentUser?.nameBn || currentUser?.name || firebaseUser.displayName || 'User',
      });

      callUnsubRef.current = subscribeSingleCall(call.id, (updated) => {
        if (!updated) return;
        if (updated.status === 'ended' || updated.status === 'rejected' || updated.status === 'missed') {
          cleanupMediaAndSignaling();
          setCallPhase('idle');
          setActiveCall(null);
        }
      });
    } catch (err: any) {
      cleanupMediaAndSignaling();
      setIncomingCall(null);
      setActiveCall(null);
      setCallPhase('idle');
      setCallError(err?.message || 'কল রিসিভ করা যায়নি।');
    }
  }, [
    incomingCall,
    activeCall,
    firebaseUser,
    acquireLocalMedia,
    buildPeerConnection,
    flushPendingIce,
    attachStreamsToMedia,
    currentUser,
    cleanupMediaAndSignaling,
    stopSchoolCallRingPrompt,
  ]);

  const rejectIncomingCall = useCallback(async () => {
    const call = incomingCall || activeCall;
    stopSchoolCallRingPrompt();
    if (call) {
      dismissedCallIdsRef.current.add(call.id);
      await updateCallSignalDoc(call.id, {
        status: 'rejected',
        endedAt: new Date().toISOString(),
      });
    }
    cleanupMediaAndSignaling();
    setIncomingCall(null);
    setActiveCall(null);
    setCallPhase('idle');
  }, [incomingCall, activeCall, cleanupMediaAndSignaling, stopSchoolCallRingPrompt]);

  const endActiveCall = useCallback(async () => {
    const call = activeCall;
    const durationSeconds = callStartMsRef.current
      ? Math.max(0, Math.floor((Date.now() - callStartMsRef.current) / 1000))
      : 0;
    const isUnansweredCaller = callPhase === 'calling';
    cleanupMediaAndSignaling();
    setIncomingCall(null);
    setActiveCall(null);
    setCallPhase('idle');
    if (call) {
      dismissedCallIdsRef.current.add(call.id);
      if (isUnansweredCaller) {
        void sendCallCancelPush({
          callId: call.id,
          schoolId: call.schoolId,
          calleeUid: call.calleeUid,
          calleeKey: call.calleeKey,
        });
      }
      await updateCallSignalDoc(call.id, {
        status: isUnansweredCaller ? 'missed' : 'ended',
        durationSeconds,
        endedAt: new Date().toISOString(),
      });
    }
  }, [activeCall, callPhase, cleanupMediaAndSignaling]);

  // Listen to Accept / Decline / Open actions from Service Worker OS call notifications
  useEffect(() => {
    if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return;
    const onSwMessage = (event: MessageEvent) => {
      const data = event.data || {};
      if (data.type !== 'INCOMING_CALL_ACTION') return;
      const action = String(data.action || 'open');
      const targetCallId = String(data.callId || '');
      if (action === 'accept') {
        if (incomingCall && (!targetCallId || incomingCall.id === targetCallId)) {
          void acceptIncomingCall();
        } else if (targetCallId) {
          pendingDeepLinkActionRef.current = { callId: targetCallId, action: 'accept' };
        }
      } else if (action === 'decline') {
        if (incomingCall && (!targetCallId || incomingCall.id === targetCallId)) {
          void rejectIncomingCall();
        } else if (targetCallId) {
          dismissedCallIdsRef.current.add(targetCallId);
          void closeLocalCallNotification(targetCallId);
          void updateCallSignalDoc(targetCallId, {
            status: 'rejected',
            endedAt: new Date().toISOString(),
          });
        }
      }
    };
    navigator.serviceWorker.addEventListener('message', onSwMessage);
    return () => {
      navigator.serviceWorker.removeEventListener('message', onSwMessage);
    };
  }, [incomingCall, acceptIncomingCall, rejectIncomingCall]);

  // Auto-execute queued deep link action once the ringing call doc arrives
  useEffect(() => {
    const pending = pendingDeepLinkActionRef.current;
    if (!pending || !incomingCall || incomingCall.id !== pending.callId) return;
    pendingDeepLinkActionRef.current = null;
    if (pending.action === 'accept') {
      void acceptIncomingCall();
    } else if (pending.action === 'decline') {
      void rejectIncomingCall();
    }
  }, [incomingCall, acceptIncomingCall, rejectIncomingCall]);

  const toggleMute = () => {
    const next = !isMuted;
    localStreamRef.current?.getAudioTracks().forEach((t) => {
      t.enabled = !next;
    });
    setIsMuted(next);
  };

  const toggleCamera = () => {
    const next = !isCameraOff;
    localStreamRef.current?.getVideoTracks().forEach((t) => {
      t.enabled = !next;
    });
    setIsCameraOff(next);
  };

  const value = useMemo<CallContextValue>(
    () => ({
      viewer,
      senderKey,
      activeCall,
      callPhase,
      callError,
      unreadCommCount,
      startCall,
      acceptIncomingCall,
      rejectIncomingCall,
      endActiveCall,
      clearCallError: () => setCallError(null),
      notificationPermission,
      pushSubscriptionActive,
      pushServerConfigured,
      requestCallNotifications,
    }),
    [
      viewer,
      senderKey,
      activeCall,
      callPhase,
      callError,
      unreadCommCount,
      startCall,
      acceptIncomingCall,
      rejectIncomingCall,
      endActiveCall,
      notificationPermission,
      pushSubscriptionActive,
      pushServerConfigured,
      requestCallNotifications,
    ]
  );

  const isVideo = activeCall?.callType === 'video';
  const counterpartName =
    activeCall && firebaseUser?.uid === activeCall.callerUid
      ? activeCall.calleeName
      : activeCall?.callerName || '';
  const counterpartRole =
    activeCall && firebaseUser?.uid === activeCall.callerUid
      ? activeCall.calleeRole
      : activeCall?.callerRole || '';

  return (
    <CallContext.Provider value={value}>
      {children}

      {/* Hidden audio element ensures audio plays reliably on voice & video calls */}
      <audio ref={remoteAudioRef} autoPlay playsInline className="hidden" />

      {/* Error Toast */}
      {callError && (
        <div className="fixed top-4 right-4 z-[260] max-w-sm bg-rose-600 text-white rounded-2xl shadow-2xl px-4 py-3 flex items-start gap-2.5 text-xs print:hidden">
          <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
          <p className="flex-1 leading-relaxed font-medium">{callError}</p>
          <button
            type="button"
            onClick={() => setCallError(null)}
            className="p-0.5 rounded hover:bg-white/20"
            aria-label="Close"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Global Incoming Call Overlay (WhatsApp/Imo style) */}
      {callPhase === 'ringing_in' && incomingCall && (
        <div className="fixed inset-0 z-[250] bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 print:hidden">
          <div className="w-full max-w-xs rounded-3xl bg-gradient-to-b from-slate-900 via-slate-900 to-emerald-950 border border-emerald-500/30 shadow-2xl p-6 text-center text-white">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-[11px] font-bold mb-5">
              {incomingCall.callType === 'video' ? (
                <>
                  <Video className="w-3.5 h-3.5 animate-pulse" />
                  <span>ইনকামিং ভিডিও কল</span>
                </>
              ) : (
                <>
                  <PhoneIncoming className="w-3.5 h-3.5 animate-pulse" />
                  <span>ইনকামিং ভয়েস কল</span>
                </>
              )}
            </div>

            <div className="relative w-24 h-24 mx-auto mb-4">
              <span className="absolute inset-0 rounded-full bg-emerald-500/30 animate-ping" />
              <div className="relative w-24 h-24 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center text-3xl font-black shadow-xl">
                {(viewer.role === 'guardian' || viewer.role === 'student') &&
                isStaffRole(incomingCall.callerRole) ? (
                  <Phone className="w-10 h-10 text-white" />
                ) : (
                  (incomingCall.callerName || '?').slice(0, 1).toUpperCase()
                )}
              </div>
            </div>

            <h3 className="text-xl font-black tracking-tight">
              {(viewer.role === 'guardian' || viewer.role === 'student') &&
              isStaffRole(incomingCall.callerRole)
                ? SCHOOL_INCOMING_CALL_TITLE_BN
                : incomingCall.callerName}
            </h3>
            <p className="text-xs text-emerald-200/90 mt-1 font-medium">
              {(viewer.role === 'guardian' || viewer.role === 'student') &&
              isStaffRole(incomingCall.callerRole)
                ? incomingCall.schoolName
                : getRoleDisplayBn(incomingCall.callerRole)}
            </p>
            {!((viewer.role === 'guardian' || viewer.role === 'student') &&
              isStaffRole(incomingCall.callerRole)) && (
              <p className="text-[11px] text-slate-400 mt-0.5 truncate">{incomingCall.schoolName}</p>
            )}

            <div className="flex items-center justify-center gap-10 mt-8">
              <div className="flex flex-col items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void rejectIncomingCall()}
                  className="w-14 h-14 rounded-full bg-rose-600 hover:bg-rose-500 flex items-center justify-center shadow-lg transition-transform active:scale-95 cursor-pointer"
                  aria-label="Decline call"
                >
                  <PhoneOff className="w-6 h-6" />
                </button>
                <span className="text-[11px] text-slate-300 font-semibold">কেটে দিন</span>
              </div>
              <div className="flex flex-col items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => void acceptIncomingCall()}
                  className="w-14 h-14 rounded-full bg-emerald-500 hover:bg-emerald-400 flex items-center justify-center shadow-lg animate-bounce transition-transform active:scale-95 cursor-pointer"
                  aria-label="Accept call"
                >
                  {incomingCall.callType === 'video' ? (
                    <Video className="w-6 h-6" />
                  ) : (
                    <Phone className="w-6 h-6" />
                  )}
                </button>
                <span className="text-[11px] text-emerald-300 font-bold">রিসিভ করুন</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Active / Outgoing Call Window */}
      {(callPhase === 'calling' || callPhase === 'connecting' || callPhase === 'connected') &&
        activeCall && (
          <div
            className={`fixed z-[245] print:hidden transition-all ${
              isMinimized
                ? 'bottom-5 right-5 w-72 rounded-2xl bg-slate-900 border border-slate-700 shadow-2xl p-3 text-white'
                : 'inset-0 bg-slate-950/90 backdrop-blur-md flex items-center justify-center p-4'
            }`}
          >
            {isMinimized ? (
              <div className="flex items-center justify-between gap-2">
                <div className="min-w-0">
                  <div className="text-xs font-bold truncate">{counterpartName}</div>
                  <div className="text-[11px] text-emerald-400 font-mono">
                    {callPhase === 'connected'
                      ? formatCallDuration(elapsedSeconds)
                      : callPhase === 'calling'
                      ? 'রিং হচ্ছে...'
                      : 'সংযোগ হচ্ছে...'}
                  </div>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setIsMinimized(false)}
                    className="p-2 rounded-full bg-slate-800 hover:bg-slate-700"
                    title="Expand"
                  >
                    <Maximize2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void endActiveCall()}
                    className="p-2 rounded-full bg-rose-600 hover:bg-rose-500"
                    title="End call"
                  >
                    <PhoneOff className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            ) : (
              <div className="relative w-full max-w-md rounded-3xl overflow-hidden bg-gradient-to-b from-slate-900 to-slate-950 border border-slate-700 shadow-2xl text-white">
                <button
                  type="button"
                  onClick={() => setIsMinimized(true)}
                  className="absolute top-3 right-3 z-20 p-2 rounded-full bg-black/40 hover:bg-black/60 text-white"
                  title="Minimize"
                >
                  <Minimize2 className="w-4 h-4" />
                </button>

                {isVideo ? (
                  <div className="relative h-96 bg-slate-950">
                    <video
                      ref={remoteVideoRef}
                      autoPlay
                      playsInline
                      className="w-full h-full object-cover"
                    />
                    <video
                      ref={localVideoRef}
                      autoPlay
                      muted
                      playsInline
                      className="absolute bottom-3 right-3 w-28 h-36 rounded-xl object-cover border-2 border-white/40 shadow-lg bg-slate-900"
                    />
                    <div className="absolute top-3 left-3 bg-black/50 backdrop-blur-xs rounded-xl px-3 py-1.5">
                      <div className="text-sm font-bold">{counterpartName}</div>
                      <div className="text-[11px] text-emerald-300 font-mono">
                        {callPhase === 'connected'
                          ? formatCallDuration(elapsedSeconds)
                          : callPhase === 'calling'
                          ? 'রিং হচ্ছে...'
                          : 'সংযোগ হচ্ছে...'}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="pt-12 pb-8 px-6 text-center">
                    <div className="w-24 h-24 mx-auto rounded-full bg-gradient-to-br from-indigo-500 to-emerald-500 flex items-center justify-center text-3xl font-black shadow-xl mb-4">
                      {(counterpartName || '?').slice(0, 1).toUpperCase()}
                    </div>
                    <h3 className="text-xl font-black">{counterpartName}</h3>
                    <p className="text-xs text-slate-300 mt-1">{getRoleDisplayBn(counterpartRole)}</p>
                    <p className="text-sm font-mono text-emerald-400 mt-3">
                      {callPhase === 'connected'
                        ? formatCallDuration(elapsedSeconds)
                        : callPhase === 'calling'
                        ? 'রিং হচ্ছে... অপেক্ষা করুন'
                        : 'সংযোগ স্থাপন হচ্ছে...'}
                    </p>
                  </div>
                )}

                <div className="flex items-center justify-center gap-5 py-5 bg-slate-900/90 border-t border-slate-800">
                  <button
                    type="button"
                    onClick={toggleMute}
                    className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${
                      isMuted ? 'bg-amber-500 text-slate-950' : 'bg-slate-800 hover:bg-slate-700 text-white'
                    }`}
                    title={isMuted ? 'Unmute' : 'Mute'}
                  >
                    {isMuted ? <MicOff className="w-5 h-5" /> : <Mic className="w-5 h-5" />}
                  </button>

                  {isVideo && (
                    <button
                      type="button"
                      onClick={toggleCamera}
                      className={`w-12 h-12 rounded-full flex items-center justify-center transition-colors ${
                        isCameraOff
                          ? 'bg-amber-500 text-slate-950'
                          : 'bg-slate-800 hover:bg-slate-700 text-white'
                      }`}
                      title={isCameraOff ? 'Turn camera on' : 'Turn camera off'}
                    >
                      {isCameraOff ? <VideoOff className="w-5 h-5" /> : <Video className="w-5 h-5" />}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => void endActiveCall()}
                    className="w-14 h-12 rounded-full bg-rose-600 hover:bg-rose-500 flex items-center justify-center shadow-lg cursor-pointer"
                    title="End Call"
                  >
                    <PhoneOff className="w-5 h-5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      {/* Automatic In-App Attendance Voice Call / Alert Popup for Guardians & Students */}
      {activeAttendanceAlert && callPhase === 'idle' && (() => {
        const alertKind = buildAttendanceAlertKind(activeAttendanceAlert);
        const theme = getAttendanceAlertTheme(alertKind);
        const alertTime = (() => {
          const ms = Date.parse(activeAttendanceAlert.createdAt || '');
          if (!Number.isFinite(ms)) return '';
          try {
            return new Date(ms).toLocaleTimeString('bn-BD', {
              hour: '2-digit',
              minute: '2-digit',
            });
          } catch {
            return '';
          }
        })();
        const AlertIcon =
          alertKind === 'late'
            ? Clock
            : alertKind === 'absent'
            ? AlertCircle
            : alertKind === 'checkout'
            ? LogOut
            : alertKind === 'excused'
            ? BellRing
            : CheckCircle2;

        return (
          <div className="fixed inset-0 z-[240] bg-slate-950/75 backdrop-blur-sm flex items-center justify-center p-4 print:hidden">
            <div
              className={`w-full max-w-sm rounded-3xl bg-gradient-to-b ${theme.bg} border ${theme.border} shadow-2xl p-6 text-center text-white`}
            >
              <div
                className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full ${theme.badge} text-[11px] font-bold mb-4`}
              >
                <PhoneIncoming className="w-3.5 h-3.5 animate-pulse" />
                <span>স্বয়ংক্রিয় হাজিরা অ্যালার্ট • {theme.label}</span>
              </div>

              <div className="relative w-20 h-20 mx-auto mb-4">
                <span className={`absolute inset-0 rounded-full ${theme.ring} animate-ping`} />
                <div
                  className={`relative w-20 h-20 rounded-full bg-gradient-to-br ${theme.iconBg} flex items-center justify-center shadow-xl`}
                >
                  <AlertIcon className="w-9 h-9 text-white" />
                </div>
              </div>

              <h3 className="text-lg font-black tracking-tight">
                {activeAttendanceAlert.title || theme.label}
              </h3>
              <p className="text-[11px] text-slate-300 mt-1">
                {activeAttendanceAlert.schoolName}
                {alertTime ? ` • ${alertTime}` : ''}
              </p>

              <div className="mt-4 rounded-2xl bg-white/10 border border-white/15 px-4 py-3 text-sm leading-relaxed text-slate-50 font-medium text-left">
                {activeAttendanceAlert.message}
              </div>

              {alertAudioBlocked && (
                <p className="text-[11px] text-amber-300 mt-2.5">
                  শব্দ না শোনা গেলে নিচের &ldquo;আবার শুনুন&rdquo; বাটনে ট্যাপ করুন।
                </p>
              )}

              {attendanceAlertQueue.length > 0 && (
                <p className="text-[11px] text-slate-300 mt-2">
                  আরও {attendanceAlertQueue.length}টি নতুন হাজিরা অ্যালার্ট অপেক্ষমান
                </p>
              )}

              <div className="flex items-center justify-center gap-3 mt-5">
                <button
                  type="button"
                  onClick={replayActiveAttendanceAlert}
                  className="flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-white/15 hover:bg-white/25 text-white text-xs font-bold transition-colors cursor-pointer"
                >
                  <Volume2 className="w-4 h-4" />
                  <span>আবার শুনুন</span>
                </button>
                <button
                  type="button"
                  onClick={dismissActiveAttendanceAlert}
                  className={`flex-1 inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl ${theme.btn} text-white text-xs font-bold shadow-lg transition-colors cursor-pointer`}
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>
                    {attendanceAlertQueue.length > 0 ? 'পরবর্তীটি দেখুন' : 'ঠিক আছে'}
                  </span>
                </button>
              </div>
            </div>
          </div>
        );
      })()}
      {/* Incoming School Voice Broadcast Call Overlay ("স্কুল থেকে আপনাকে কল করা হয়েছে") */}
      {activeVoiceCall && voiceCallPhase !== 'idle' && callPhase === 'idle' && (
        <div className="fixed inset-0 z-[248] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 print:hidden">
          <div className="w-full max-w-sm rounded-3xl bg-gradient-to-b from-slate-900 via-slate-900 to-emerald-950 border border-emerald-500/40 shadow-2xl p-6 text-center text-white">
            <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 text-emerald-200 text-[11px] font-bold mb-4">
              <PhoneIncoming className="w-3.5 h-3.5 animate-pulse" />
              <span>
                {voiceCallPhase === 'ringing'
                  ? 'স্কুল থেকে কল'
                  : voiceCallPhase === 'playing'
                  ? 'ভয়েস মেসেজ চলছে'
                  : 'স্কুল ভয়েস কল'}
              </span>
            </div>

            <div className="relative w-20 h-20 mx-auto mb-4">
              {voiceCallPhase === 'ringing' && (
                <span className="absolute inset-0 rounded-full bg-emerald-500/35 animate-ping" />
              )}
              <div className="relative w-20 h-20 rounded-full bg-gradient-to-br from-emerald-500 to-teal-600 flex items-center justify-center shadow-xl">
                {voiceCallPhase === 'playing' ? (
                  <Volume2 className="w-9 h-9 text-white animate-pulse" />
                ) : (
                  <Phone className="w-9 h-9 text-white" />
                )}
              </div>
            </div>

            <h3 className="text-lg font-black tracking-tight leading-snug">
              {SCHOOL_INCOMING_CALL_TITLE_BN}
            </h3>
            <p className="text-xs text-emerald-200/90 mt-1 font-semibold truncate">
              {activeVoiceCall.schoolName}
            </p>
            {activeVoiceCall.title && activeVoiceCall.title !== SCHOOL_INCOMING_CALL_TITLE_BN && (
              <p className="text-[11px] text-slate-300 mt-1">{activeVoiceCall.title}</p>
            )}

            {voiceCallPhase === 'ringing' && (
              <>
                <p className="text-xs text-slate-300 mt-3 leading-relaxed">
                  শুনতে নিচের <strong className="text-emerald-300">রিসিভ করুন</strong> বাটনে চাপ দিন।
                </p>
                <div className="flex items-center justify-center gap-10 mt-7">
                  <div className="flex flex-col items-center gap-1.5">
                    <button
                      type="button"
                      onClick={dismissVoiceBroadcastCall}
                      className="w-14 h-14 rounded-full bg-rose-600 hover:bg-rose-500 flex items-center justify-center shadow-lg transition-transform active:scale-95 cursor-pointer"
                      aria-label="Decline school call"
                    >
                      <PhoneOff className="w-6 h-6" />
                    </button>
                    <span className="text-[11px] text-slate-300 font-semibold">কেটে দিন</span>
                  </div>
                  <div className="flex flex-col items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void acceptVoiceBroadcastCall()}
                      className="w-14 h-14 rounded-full bg-emerald-500 hover:bg-emerald-400 flex items-center justify-center shadow-lg animate-bounce transition-transform active:scale-95 cursor-pointer"
                      aria-label="Receive school call"
                    >
                      <Phone className="w-6 h-6" />
                    </button>
                    <span className="text-[11px] text-emerald-300 font-bold">রিসিভ করুন</span>
                  </div>
                </div>
              </>
            )}

            {voiceCallPhase === 'loading' && (
              <p className="text-xs text-emerald-300 mt-5 font-semibold animate-pulse">
                ভয়েস মেসেজ চালু হচ্ছে...
              </p>
            )}

            {voiceCallPhase === 'error' && (
              <div className="mt-4 space-y-3">
                <p className="text-xs text-rose-300 bg-rose-950/60 border border-rose-500/30 rounded-xl p-3">
                  {voiceCallError || 'ভয়েস মেসেজ লোড করা যায়নি।'}
                </p>
                <button
                  type="button"
                  onClick={dismissVoiceBroadcastCall}
                  className="w-full py-2.5 rounded-xl bg-slate-700 hover:bg-slate-600 text-xs font-bold cursor-pointer"
                >
                  বন্ধ করুন
                </button>
              </div>
            )}

            {voiceCallPhase === 'playing' && voiceAudioUrl && (
              <div className="mt-4 space-y-3">
                {activeVoiceCall.message && (
                  <p className="text-xs text-slate-200 bg-white/10 border border-white/15 rounded-xl px-3 py-2 text-left leading-relaxed">
                    {activeVoiceCall.message}
                  </p>
                )}
                <div className="rounded-xl bg-white/10 p-2.5">
                  <audio
                    ref={voiceAudioElRef}
                    src={voiceAudioUrl}
                    controls
                    autoPlay
                    className="w-full h-10"
                  />
                  {voiceDurationSec > 0 && (
                    <div className="text-[10px] text-emerald-200/80 mt-1 text-right font-mono">
                      দৈর্ঘ্য: {formatCallDuration(voiceDurationSec)}
                    </div>
                  )}
                </div>
                {voiceCallQueue.length > 0 && (
                  <p className="text-[11px] text-slate-300">
                    আরও {voiceCallQueue.length}টি স্কুলের ভয়েস কল অপেক্ষমান
                  </p>
                )}
                <button
                  type="button"
                  onClick={dismissVoiceBroadcastCall}
                  className="w-full py-2.5 rounded-xl bg-rose-600 hover:bg-rose-500 text-white text-xs font-black flex items-center justify-center gap-2 cursor-pointer"
                >
                  <PhoneOff className="w-4 h-4" />
                  <span>{voiceCallQueue.length > 0 ? 'পরবর্তী কল শুনুন' : 'বন্ধ করুন'}</span>
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </CallContext.Provider>
  );
};

export function useCall() {
  const ctx = useContext(CallContext);
  if (!ctx) throw new Error('useCall must be used within CallProvider');
  return ctx;
}
