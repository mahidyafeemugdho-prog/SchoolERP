import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  Unsubscribe,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, OperationType } from './firebase';
import {
  CommBroadcastAudience,
  CommBroadcastChannel,
  CommBroadcastRecord,
  CommCallRecord,
  CommCallStatus,
  CommCallType,
  CommIceCandidateRecord,
  CommMessageRecord,
  CommParticipantMeta,
  CommThreadRecord,
  CommThreadType,
  CommVoiceBroadcastAudioRecord,
} from '../types/communication';
import {
  CommViewerIdentity,
  MAX_VOICE_AUDIO_BYTES,
  PLATFORM_SCHOOL_ID,
  SCHOOL_INCOMING_CALL_TITLE_BN,
  buildAttendanceAlertBroadcastId,
  buildCommBroadcastId,
  buildCommCallId,
  buildCommMessageId,
  buildCommStudentKey,
  buildCommThreadId,
  buildVoiceBroadcastDocId,
  buildVoiceBroadcastId,
  extractVoiceIdFromBroadcastId,
  isBroadcastVisibleToViewer,
  isCallForViewer,
  isSchoolAdminRole,
  isThreadVisibleToViewer,
  sanitizeFirestoreId,
} from '../utils/communicationServiceHelpers';

export const COMM_BADGE_UPDATED_EVENT = 'comm_badge_updated';

export const WEBRTC_ICE_CONFIG: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
  ],
};

function clamp(val: string | undefined | null, maxLen: number): string {
  return String(val ?? '').trim().slice(0, maxLen);
}

function nowIso(): string {
  return new Date().toISOString();
}

export function sortByCreatedDesc<T extends { createdAt?: string; updatedAt?: string }>(
  list: T[]
): T[] {
  return [...list].sort((a, b) =>
    String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || ''))
  );
}

export function sortByCreatedAsc<T extends { createdAt?: string }>(list: T[]): T[] {
  return [...list].sort((a, b) =>
    String(a.createdAt || '').localeCompare(String(b.createdAt || ''))
  );
}

export function emitCommBadgeUpdated(count: number): void {
  try {
    window.dispatchEvent(new CustomEvent(COMM_BADGE_UPDATED_EVENT, { detail: { count } }));
  } catch {
    // ignore outside browser
  }
}

// ---------------------------------------------------------------------------
// Broadcasts (1-to-Many SMS / In-App Notification)
// ---------------------------------------------------------------------------

export function subscribeCommBroadcasts(params: {
  viewer: CommViewerIdentity;
  onUpdate: (broadcasts: CommBroadcastRecord[]) => void;
  onError?: (err: unknown) => void;
}): Unsubscribe {
  const { viewer, onUpdate, onError } = params;
  if (!auth.currentUser || !viewer.uid) {
    onUpdate([]);
    return () => {};
  }

  let schoolRows: CommBroadcastRecord[] = [];
  let platformRows: CommBroadcastRecord[] = [];

  const emitMerged = () => {
    const byId = new Map<string, CommBroadcastRecord>();
    for (const r of [...schoolRows, ...platformRows]) {
      byId.set(r.id, r);
    }
    const visible = Array.from(byId.values()).filter((b) => isBroadcastVisibleToViewer(b, viewer));
    onUpdate(sortByCreatedDesc(visible));
  };

  const unsubs: Unsubscribe[] = [];

  if (viewer.isMasterAdmin || viewer.role === 'master_admin') {
    const q = query(
      collection(db, 'comm_broadcasts'),
      orderBy('createdAt', 'desc'),
      limit(60)
    );
    unsubs.push(
      onSnapshot(
        q,
        (snap) => {
          schoolRows = snap.docs.map((d) => d.data() as CommBroadcastRecord);
          emitMerged();
        },
        (err) => {
          try {
            handleFirestoreError(err, OperationType.LIST, 'comm_broadcasts');
          } catch {}
          onError?.(err);
        }
      )
    );
  } else {
    if (viewer.schoolId) {
      let fallbackUnsub: Unsubscribe | null = null;
      const attachFallback = () => {
        if (fallbackUnsub) return;
        const qFallback = query(
          collection(db, 'comm_broadcasts'),
          where('schoolId', '==', viewer.schoolId),
          limit(200)
        );
        fallbackUnsub = onSnapshot(
          qFallback,
          (snap) => {
            schoolRows = snap.docs.map((d) => d.data() as CommBroadcastRecord);
            emitMerged();
          },
          (err) => {
            try {
              handleFirestoreError(err, OperationType.LIST, `comm_broadcasts?schoolId=${viewer.schoolId}`);
            } catch {}
            onError?.(err);
          }
        );
      };

      const qSchool = query(
        collection(db, 'comm_broadcasts'),
        where('schoolId', '==', viewer.schoolId),
        orderBy('createdAt', 'desc'),
        limit(80)
      );
      const primaryUnsub = onSnapshot(
        qSchool,
        (snap) => {
          schoolRows = snap.docs.map((d) => d.data() as CommBroadcastRecord);
          emitMerged();
        },
        (err: any) => {
          if (String(err?.code || '').toLowerCase() === 'failed-precondition') {
            attachFallback();
            return;
          }
          try {
            handleFirestoreError(err, OperationType.LIST, `comm_broadcasts?schoolId=${viewer.schoolId}`);
          } catch {}
          onError?.(err);
        }
      );
      unsubs.push(() => {
        primaryUnsub();
        fallbackUnsub?.();
      });
    }
    const qPlatform = query(
      collection(db, 'comm_broadcasts'),
      where('schoolId', '==', PLATFORM_SCHOOL_ID),
      limit(20)
    );
    unsubs.push(
      onSnapshot(
        qPlatform,
        (snap) => {
          platformRows = snap.docs.map((d) => d.data() as CommBroadcastRecord);
          emitMerged();
        },
        () => {
          // Non-fatal if platform query denied or empty
        }
      )
    );
  }

  return () => {
    for (const u of unsubs) u();
  };
}

export async function createCommBroadcast(params: {
  schoolId: string;
  schoolName: string;
  senderUid: string;
  senderName: string;
  senderRole: string;
  audience: CommBroadcastAudience;
  targetClasses?: string[];
  targetRecipientKeys?: string[];
  title?: string;
  message: string;
  channel: CommBroadcastChannel;
  recipientCount: number;
}): Promise<CommBroadcastRecord> {
  const id = buildCommBroadcastId();
  const ts = nowIso();
  const cleanMsg = clamp(params.message, 2000);
  if (!cleanMsg) {
    throw new Error('মেসেজ খালি রাখা যাবে না।');
  }
  const safeSchoolId =
    params.audience === 'all_schools'
      ? PLATFORM_SCHOOL_ID
      : sanitizeFirestoreId(params.schoolId || PLATFORM_SCHOOL_ID, 128);

  const record: CommBroadcastRecord = {
    id,
    schoolId: safeSchoolId,
    schoolName: clamp(params.schoolName || 'Smart School BD ERP', 200) || 'Smart School BD ERP',
    senderUid: clamp(params.senderUid, 128),
    senderName: clamp(params.senderName || 'Admin', 150) || 'Admin',
    senderRole: clamp(params.senderRole || 'admin', 40) || 'admin',
    audience: params.audience,
    targetClasses: Array.from(new Set((params.targetClasses || []).map((c) => clamp(c, 64)).filter(Boolean))).slice(0, 40),
    targetRecipientKeys: Array.from(
      new Set((params.targetRecipientKeys || []).map((k) => clamp(k, 128)).filter(Boolean))
    ).slice(0, 300),
    title: clamp(params.title || '', 200),
    message: cleanMsg,
    channel: params.channel,
    recipientCount: Math.max(0, Math.min(100000, Math.round(params.recipientCount || 0))),
    createdAt: ts,
    updatedAt: ts,
  };

  try {
    await setDoc(doc(db, 'comm_broadcasts', id), record);
    return record;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `comm_broadcasts/${id}`);
    throw err;
  }
}

/**
 * Creates a deterministic in-app attendance alert broadcast targeting one student/guardian.
 * Silently ignores duplicate creation conflicts because comm_broadcasts is immutable (update: false).
 */
export async function createAttendanceAlertBroadcast(params: {
  schoolId: string;
  schoolName: string;
  senderUid: string;
  senderName: string;
  senderRole: string;
  studentId: string;
  date: string;
  status: string;
  isCheckOut?: boolean;
  title: string;
  message: string;
}): Promise<CommBroadcastRecord | null> {
  const cleanMsg = clamp(params.message, 2000);
  if (!cleanMsg || !params.schoolId || !params.studentId || !params.senderUid) {
    return null;
  }

  const safeSchoolId = sanitizeFirestoreId(params.schoolId, 128);
  const id = buildAttendanceAlertBroadcastId(
    safeSchoolId,
    params.date,
    params.studentId,
    params.status,
    Boolean(params.isCheckOut)
  );
  const ts = nowIso();

  const record: CommBroadcastRecord = {
    id,
    schoolId: safeSchoolId,
    schoolName: clamp(params.schoolName || 'Smart School BD ERP', 200) || 'Smart School BD ERP',
    senderUid: clamp(params.senderUid, 128),
    senderName: clamp(params.senderName || 'School Attendance', 150) || 'School Attendance',
    senderRole: clamp(params.senderRole || 'teacher', 40) || 'teacher',
    audience: 'selected',
    targetClasses: [],
    targetRecipientKeys: [buildCommStudentKey(params.studentId)],
    title: clamp(params.title || 'হাজিরা অ্যালার্ট', 200),
    message: cleanMsg,
    channel: 'in_app',
    recipientCount: 1,
    createdAt: ts,
    updatedAt: ts,
  };

  try {
    await setDoc(doc(db, 'comm_broadcasts', id), record);
    return record;
  } catch (err: any) {
    const code = String(err?.code || '').toLowerCase();
    // comm_broadcasts forbids update; duplicate deterministic IDs surface as already-exists or permission-denied
    if (code === 'already-exists' || code === 'permission-denied') {
      return null;
    }
    console.warn('Attendance alert broadcast failed:', err);
    return null;
  }
}

const voiceAudioCache = new Map<string, CommVoiceBroadcastAudioRecord>();

export async function createCommVoiceBroadcast(params: {
  schoolId: string;
  schoolName: string;
  senderUid: string;
  senderName: string;
  senderRole: string;
  audience: CommBroadcastAudience;
  targetClasses?: string[];
  targetRecipientKeys?: string[];
  title?: string;
  caption?: string;
  audioDataUrl: string;
  mimeType: string;
  durationSeconds: number;
  sizeBytes: number;
  recipientCount: number;
}): Promise<CommBroadcastRecord> {
  const safeSchoolId = sanitizeFirestoreId(params.schoolId || '', 128);
  if (!safeSchoolId || safeSchoolId === PLATFORM_SCHOOL_ID || params.audience === 'all_schools') {
    throw new Error('ভয়েস ব্রডকাস্ট পাঠানোর জন্য একটি নির্দিষ্ট স্কুল নির্বাচন করুন।');
  }
  if (!params.audioDataUrl || !params.audioDataUrl.startsWith('data:audio/')) {
    throw new Error('সঠিক অডিও রেকর্ডিং পাওয়া যায়নি। অনুগ্রহ করে আবার রেকর্ড করুন।');
  }
  if (params.sizeBytes > MAX_VOICE_AUDIO_BYTES) {
    throw new Error('ভয়েস ফাইলটি অনেক বড় (সর্বোচ্চ ৪৫০ KB / ৬০ সেকেন্ড রেকর্ড করুন)।');
  }

  const voiceId = buildVoiceBroadcastId();
  const broadcastId = buildVoiceBroadcastDocId(voiceId);
  const ts = nowIso();

  const audioRecord: CommVoiceBroadcastAudioRecord = {
    id: voiceId,
    schoolId: safeSchoolId,
    mimeType: clamp(params.mimeType || 'audio/webm', 80) || 'audio/webm',
    audioDataUrl: params.audioDataUrl,
    durationSeconds: Math.max(1, Math.min(180, Math.round(params.durationSeconds || 1))),
    sizeBytes: Math.max(1, Math.round(params.sizeBytes || 1)),
    createdByUid: clamp(params.senderUid, 128),
    createdAt: ts,
  };

  const audioRef = doc(db, 'schools', safeSchoolId, 'voiceBroadcasts', voiceId);
  const signalRef = doc(db, 'comm_broadcasts', broadcastId);

  const signalRecord: CommBroadcastRecord = {
    id: broadcastId,
    schoolId: safeSchoolId,
    schoolName: clamp(params.schoolName || 'Smart School BD ERP', 200) || 'Smart School BD ERP',
    senderUid: clamp(params.senderUid, 128),
    senderName: clamp(params.senderName || 'School', 150) || 'School',
    senderRole: clamp(params.senderRole || 'admin', 40) || 'admin',
    audience: params.audience,
    targetClasses: Array.from(
      new Set((params.targetClasses || []).map((c) => clamp(c, 64)).filter(Boolean))
    ).slice(0, 40),
    targetRecipientKeys: Array.from(
      new Set((params.targetRecipientKeys || []).map((k) => clamp(k, 128)).filter(Boolean))
    ).slice(0, 300),
    title: clamp(params.title || SCHOOL_INCOMING_CALL_TITLE_BN, 200) || SCHOOL_INCOMING_CALL_TITLE_BN,
    message:
      clamp(params.caption || '', 1900) ||
      'স্কুল থেকে আপনাকে একটি ভয়েস কল পাঠানো হয়েছে। রিসিভ করে শুনুন।',
    channel: 'in_app',
    recipientCount: Math.max(0, Math.min(100000, Math.round(params.recipientCount || 0))),
    createdAt: ts,
    updatedAt: ts,
  };

  try {
    await setDoc(audioRef, audioRecord);
  } catch (err: any) {
    handleFirestoreError(err, OperationType.CREATE, `schools/${safeSchoolId}/voiceBroadcasts/${voiceId}`);
    if (String(err?.code || '').toLowerCase() === 'permission-denied') {
      throw new Error(
        'ভয়েস অডিও সেভ করার পারমিশন পাওয়া যায়নি। আপনার অ্যাকাউন্টের ইমেইল ভেরিফাইড ও স্কুল সাবস্ক্রিপশন সক্রিয় আছে কি না যাচাই করুন।'
      );
    }
    throw new Error('ভয়েস অডিও আপলোড করা যায়নি। আবার চেষ্টা করুন।');
  }

  try {
    await setDoc(signalRef, signalRecord);
    voiceAudioCache.set(`${safeSchoolId}::${voiceId}`, audioRecord);
    return signalRecord;
  } catch (err: any) {
    // Clean up orphaned audio doc if broadcast signal failed
    try {
      await deleteDoc(audioRef);
    } catch {}
    handleFirestoreError(err, OperationType.CREATE, `comm_broadcasts/${broadcastId}`);
    throw new Error('ভয়েস কল নোটিফিকেশন পাঠানো যায়নি। আবার চেষ্টা করুন।');
  }
}

export async function fetchCommVoiceAudio(
  schoolId: string,
  voiceId: string
): Promise<CommVoiceBroadcastAudioRecord | null> {
  const safeSchoolId = sanitizeFirestoreId(schoolId || '', 128);
  const safeVoiceId = sanitizeFirestoreId(voiceId || '', 128);
  if (!safeSchoolId || !safeVoiceId) return null;

  const cacheKey = `${safeSchoolId}::${safeVoiceId}`;
  const cached = voiceAudioCache.get(cacheKey);
  if (cached) return cached;

  try {
    const snap = await getDoc(doc(db, 'schools', safeSchoolId, 'voiceBroadcasts', safeVoiceId));
    if (!snap.exists()) return null;
    const data = snap.data() as CommVoiceBroadcastAudioRecord;
    if (data?.audioDataUrl) {
      voiceAudioCache.set(cacheKey, data);
    }
    return data;
  } catch (err) {
    handleFirestoreError(
      err,
      OperationType.GET,
      `schools/${safeSchoolId}/voiceBroadcasts/${safeVoiceId}`
    );
    return null;
  }
}

export async function deleteCommBroadcast(broadcastId: string, schoolId?: string): Promise<void> {
  try {
    await deleteDoc(doc(db, 'comm_broadcasts', broadcastId));
    const voiceId = extractVoiceIdFromBroadcastId(broadcastId);
    if (voiceId && schoolId) {
      const safeSchoolId = sanitizeFirestoreId(schoolId, 128);
      voiceAudioCache.delete(`${safeSchoolId}::${voiceId}`);
      await deleteDoc(doc(db, 'schools', safeSchoolId, 'voiceBroadcasts', voiceId)).catch(() => {});
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `comm_broadcasts/${broadcastId}`);
    throw err;
  }
}

// ---------------------------------------------------------------------------
// Two-Way Real-Time Chat Threads & Messages
// ---------------------------------------------------------------------------

export function subscribeCommThreads(params: {
  viewer: CommViewerIdentity;
  onUpdate: (threads: CommThreadRecord[]) => void;
  onError?: (err: unknown) => void;
}): Unsubscribe {
  const { viewer, onUpdate, onError } = params;
  if (!auth.currentUser || !viewer.uid) {
    onUpdate([]);
    return () => {};
  }

  const q =
    viewer.isMasterAdmin || viewer.role === 'master_admin'
      ? query(collection(db, 'comm_threads'), orderBy('updatedAt', 'desc'), limit(80))
      : viewer.schoolId
      ? query(collection(db, 'comm_threads'), where('schoolId', '==', viewer.schoolId), limit(80))
      : query(collection(db, 'comm_threads'), where('ownerUid', '==', viewer.uid), limit(50));

  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => d.data() as CommThreadRecord);
      const visible = rows.filter((t) => isThreadVisibleToViewer(t, viewer));
      onUpdate(sortByCreatedDesc(visible));
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, 'comm_threads');
      } catch {}
      onError?.(err);
    }
  );
}

export function subscribeCommMessages(params: {
  threadId: string;
  onUpdate: (messages: CommMessageRecord[]) => void;
  onError?: (err: unknown) => void;
}): Unsubscribe {
  const { threadId, onUpdate, onError } = params;
  if (!auth.currentUser || !threadId) {
    onUpdate([]);
    return () => {};
  }
  const q = query(
    collection(db, 'comm_threads', threadId, 'messages'),
    orderBy('createdAt', 'asc'),
    limit(200)
  );
  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => d.data() as CommMessageRecord);
      onUpdate(sortByCreatedAsc(rows));
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, `comm_threads/${threadId}/messages`);
      } catch {}
      onError?.(err);
    }
  );
}

export async function ensureAndSendCommMessage(params: {
  schoolId: string;
  threadType: CommThreadType;
  senderKey: string;
  senderUid: string;
  senderName: string;
  senderRole: string;
  counterpartKey: string;
  counterpartName: string;
  counterpartRole: string;
  counterpartSubLabel?: string;
  counterpartPhone?: string;
  counterpartUid?: string;
  studentId?: string;
  staffId?: string;
  text: string;
  existingThread?: CommThreadRecord | null;
}): Promise<{ thread: CommThreadRecord; message: CommMessageRecord }> {
  const cleanText = clamp(params.text, 2000);
  if (!cleanText) {
    throw new Error('মেসেজ খালি রাখা যাবে না।');
  }
  const safeSchoolId = sanitizeFirestoreId(params.schoolId || PLATFORM_SCHOOL_ID, 128);
  const threadId = buildCommThreadId(safeSchoolId, params.senderKey, params.counterpartKey);
  const threadRef = doc(db, 'comm_threads', threadId);
  const ts = nowIso();
  const messageId = buildCommMessageId();
  const messageRef = doc(db, 'comm_threads', threadId, 'messages', messageId);

  const isSenderMaster = params.senderRole === 'master_admin';
  const isSenderAdmin = isSchoolAdminRole(params.senderRole);

  const senderMeta: CommParticipantMeta = {
    key: clamp(params.senderKey, 128),
    name: clamp(params.senderName || 'User', 150) || 'User',
    role: clamp(params.senderRole || 'user', 40) || 'user',
    uid: clamp(params.senderUid, 128),
  };

  const counterpartMeta: CommParticipantMeta = {
    key: clamp(params.counterpartKey, 128),
    name: clamp(params.counterpartName || 'Recipient', 150) || 'Recipient',
    role: clamp(params.counterpartRole || 'guardian', 40) || 'guardian',
    ...(params.counterpartSubLabel ? { subLabel: clamp(params.counterpartSubLabel, 120) } : {}),
    ...(params.counterpartPhone ? { phone: clamp(params.counterpartPhone, 40) } : {}),
    ...(params.counterpartUid ? { uid: clamp(params.counterpartUid, 128) } : {}),
  };

  try {
    // Prefer already-subscribed thread state; fall back to getDoc without failing on non-existent docs
    let prev: CommThreadRecord | null = params.existingThread ?? null;
    if (prev === null && params.existingThread === undefined) {
      try {
        const existingSnap = await getDoc(threadRef);
        if (existingSnap.exists()) {
          prev = existingSnap.data() as CommThreadRecord;
        }
      } catch (readErr: any) {
        const code = String(readErr?.code || '').toLowerCase();
        // Existing rules may reject getDoc on non-existent docs where resource == null
        if (code !== 'permission-denied' && code !== 'not-found') {
          throw readErr;
        }
      }
    }

    let nextThread: CommThreadRecord;

    if (prev) {
      const mergedMeta: Record<string, CommParticipantMeta> = {
        ...prev.participantMeta,
        [senderMeta.key]: senderMeta,
        [counterpartMeta.key]: {
          ...(prev.participantMeta?.[counterpartMeta.key] || {}),
          ...counterpartMeta,
        },
      };
      // Enforce max 6 keys
      const metaEntries = Object.entries(mergedMeta).slice(0, 6);
      const boundedMeta = Object.fromEntries(metaEntries);

      nextThread = {
        id: prev.id,
        schoolId: prev.schoolId,
        threadType: prev.threadType,
        participantKeys: prev.participantKeys,
        participantMeta: boundedMeta,
        ...(prev.studentId || params.studentId
          ? { studentId: clamp(prev.studentId || params.studentId, 128) }
          : {}),
        ...(prev.staffId || params.staffId
          ? { staffId: clamp(prev.staffId || params.staffId, 128) }
          : {}),
        ownerUid: prev.ownerUid,
        ...(prev.targetUid || params.counterpartUid
          ? { targetUid: clamp(prev.targetUid || params.counterpartUid, 128) }
          : {}),
        lastMessageText: clamp(cleanText, 500),
        lastSenderUid: clamp(params.senderUid, 128),
        lastSenderName: clamp(params.senderName, 150),
        lastSenderRole: clamp(params.senderRole, 40),
        unreadByAdmin: !isSenderAdmin && params.threadType !== 'master_support' ? true : prev.threadType === 'master_support' ? isSenderMaster : prev.unreadByAdmin,
        unreadByCounterpart: isSenderAdmin || isSenderMaster ? true : prev.unreadByCounterpart,
        unreadByMaster: params.threadType === 'master_support' && !isSenderMaster ? true : prev.unreadByMaster,
        messageCount: Math.min(100000, (prev.messageCount || 0) + 1),
        createdAt: prev.createdAt,
        updatedAt: ts,
      };
    } else {
      const participantKeys = Array.from(new Set([senderMeta.key, counterpartMeta.key])).slice(0, 6);
      const participantMeta: Record<string, CommParticipantMeta> = {
        [senderMeta.key]: senderMeta,
        [counterpartMeta.key]: counterpartMeta,
      };
      nextThread = {
        id: threadId,
        schoolId: safeSchoolId,
        threadType: params.threadType,
        participantKeys,
        participantMeta,
        ...(params.studentId ? { studentId: clamp(params.studentId, 128) } : {}),
        ...(params.staffId ? { staffId: clamp(params.staffId, 128) } : {}),
        ownerUid: clamp(params.senderUid, 128),
        ...(params.counterpartUid ? { targetUid: clamp(params.counterpartUid, 128) } : {}),
        lastMessageText: clamp(cleanText, 500),
        lastSenderUid: clamp(params.senderUid, 128),
        lastSenderName: clamp(params.senderName, 150),
        lastSenderRole: clamp(params.senderRole, 40),
        unreadByAdmin: !isSenderAdmin && (params.threadType === 'school_admin' || isSenderMaster),
        unreadByCounterpart: isSenderAdmin || isSenderMaster,
        unreadByMaster: params.threadType === 'master_support' && !isSenderMaster,
        messageCount: 1,
        createdAt: ts,
        updatedAt: ts,
      };
    }

    const message: CommMessageRecord = {
      id: messageId,
      threadId,
      schoolId: nextThread.schoolId,
      senderUid: clamp(params.senderUid, 128),
      senderName: clamp(params.senderName || 'User', 150) || 'User',
      senderRole: clamp(params.senderRole || 'user', 40) || 'user',
      text: cleanText,
      createdAt: ts,
    };

    // Write parent thread FIRST so subcollection create rules calling get(parent) see it immediately
    const writeThread = async () => {
      await setDoc(threadRef, nextThread);
    };
    try {
      await writeThread();
    } catch (writeErr: any) {
      const code = String(writeErr?.code || '').toLowerCase();
      if (code === 'permission-denied' && auth.currentUser) {
        await auth.currentUser.getIdToken(true);
        await writeThread();
      } else {
        throw writeErr;
      }
    }

    await setDoc(messageRef, message);

    return { thread: nextThread, message };
  } catch (err: any) {
    handleFirestoreError(err, OperationType.WRITE, `comm_threads/${threadId}`);
    if (String(err?.code || '').toLowerCase() === 'permission-denied') {
      throw new Error(
        'মেসেজ পাঠানোর পারমিশন পাওয়া যায়নি। অনুগ্রহ করে পেজটি রিলোড অথবা একবার লগআউট করে আবার লগইন করুন।'
      );
    }
    throw err;
  }
}

export async function markCommThreadRead(
  thread: CommThreadRecord,
  viewer: CommViewerIdentity
): Promise<void> {
  const isMaster = viewer.isMasterAdmin || viewer.role === 'master_admin';
  const isAdmin = isSchoolAdminRole(viewer.role);

  const updates: Partial<CommThreadRecord> = {};
  if (isMaster && thread.unreadByMaster) {
    updates.unreadByMaster = false;
  } else if (isAdmin && thread.unreadByAdmin) {
    updates.unreadByAdmin = false;
  } else if (!isMaster && !isAdmin && thread.unreadByCounterpart) {
    updates.unreadByCounterpart = false;
  } else {
    return;
  }

  try {
    await updateDoc(doc(db, 'comm_threads', thread.id), {
      ...updates,
      updatedAt: thread.updatedAt,
    });
  } catch {
    // Non-critical unread update
  }
}

// ---------------------------------------------------------------------------
// Real-Time WebRTC Call Signaling & Call Logs
// ---------------------------------------------------------------------------

export function subscribeIncomingRingingCalls(params: {
  viewer: CommViewerIdentity;
  onCalls: (calls: CommCallRecord[]) => void;
}): Unsubscribe {
  const { viewer, onCalls } = params;
  if (!auth.currentUser || !viewer.uid) {
    onCalls([]);
    return () => {};
  }

  const isMaster = viewer.isMasterAdmin || viewer.role === 'master_admin';
  const q = isMaster
    ? query(collection(db, 'comm_calls'), where('status', '==', 'ringing'), limit(20))
    : viewer.schoolId
    ? query(
        collection(db, 'comm_calls'),
        where('schoolId', '==', viewer.schoolId),
        where('status', '==', 'ringing'),
        limit(20)
      )
    : query(
        collection(db, 'comm_calls'),
        where('calleeUid', '==', viewer.uid),
        where('status', '==', 'ringing'),
        limit(10)
      );

  return onSnapshot(
    q,
    (snap) => {
      const now = Date.now();
      const rows = snap.docs
        .map((d) => d.data() as CommCallRecord)
        .filter((call) => {
          // Ignore stale rings older than 2 minutes
          const createdMs = Date.parse(call.createdAt || '');
          if (Number.isFinite(createdMs) && now - createdMs > 120000) return false;
          return isCallForViewer(call, viewer);
        });
      onCalls(sortByCreatedDesc(rows));
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, 'comm_calls?status=ringing');
      } catch {}
    }
  );
}

export function subscribeCommCallHistory(params: {
  viewer: CommViewerIdentity;
  onUpdate: (calls: CommCallRecord[]) => void;
  onError?: (err: unknown) => void;
}): Unsubscribe {
  const { viewer, onUpdate, onError } = params;
  if (!auth.currentUser || !viewer.uid) {
    onUpdate([]);
    return () => {};
  }

  const isMaster = viewer.isMasterAdmin || viewer.role === 'master_admin';
  const q = isMaster
    ? query(collection(db, 'comm_calls'), orderBy('createdAt', 'desc'), limit(80))
    : viewer.schoolId
    ? query(collection(db, 'comm_calls'), where('schoolId', '==', viewer.schoolId), limit(80))
    : query(collection(db, 'comm_calls'), where('callerUid', '==', viewer.uid), limit(50));

  return onSnapshot(
    q,
    (snap) => {
      const rows = snap.docs.map((d) => d.data() as CommCallRecord);
      const filtered = rows.filter((c) => {
        if (isMaster) return true;
        if (c.callerUid === viewer.uid) return true;
        if (c.calleeUid === viewer.uid) return true;
        if (isSchoolAdminRole(viewer.role) && c.schoolId === viewer.schoolId) return true;
        return isCallForViewer(c, viewer);
      });
      onUpdate(sortByCreatedDesc(filtered));
    },
    (err) => {
      try {
        handleFirestoreError(err, OperationType.LIST, 'comm_calls');
      } catch {}
      onError?.(err);
    }
  );
}

export function subscribeSingleCall(
  callId: string,
  onUpdate: (call: CommCallRecord | null) => void
): Unsubscribe {
  if (!auth.currentUser || !callId) return () => {};
  return onSnapshot(
    doc(db, 'comm_calls', callId),
    (snap) => {
      if (!snap.exists()) {
        onUpdate(null);
        return;
      }
      onUpdate(snap.data() as CommCallRecord);
    },
    () => {}
  );
}

export async function createCallSignalDoc(params: {
  schoolId: string;
  schoolName: string;
  callType: CommCallType;
  callerUid: string;
  callerName: string;
  callerRole: string;
  callerKey: string;
  calleeKey: string;
  calleeUid?: string;
  calleeName: string;
  calleeRole: string;
  calleePhone?: string;
  offer: RTCSessionDescriptionInit;
}): Promise<CommCallRecord> {
  const id = buildCommCallId();
  const ts = nowIso();
  const record: CommCallRecord = {
    id,
    schoolId: sanitizeFirestoreId(params.schoolId || PLATFORM_SCHOOL_ID, 128),
    schoolName: clamp(params.schoolName || 'Smart School BD ERP', 200) || 'Smart School BD ERP',
    callType: params.callType,
    status: 'ringing',
    callerUid: clamp(params.callerUid, 128),
    callerName: clamp(params.callerName || 'Caller', 150) || 'Caller',
    callerRole: clamp(params.callerRole || 'user', 40) || 'user',
    callerKey: clamp(params.callerKey, 128),
    calleeKey: clamp(params.calleeKey, 128),
    ...(params.calleeUid ? { calleeUid: clamp(params.calleeUid, 128) } : {}),
    calleeName: clamp(params.calleeName || 'Recipient', 150) || 'Recipient',
    calleeRole: clamp(params.calleeRole || 'guardian', 40) || 'guardian',
    ...(params.calleePhone ? { calleePhone: clamp(params.calleePhone, 40) } : {}),
    offer: {
      type: 'offer',
      sdp: String(params.offer.sdp || '').slice(0, 32768),
    },
    createdAt: ts,
    updatedAt: ts,
  };

  try {
    await setDoc(doc(db, 'comm_calls', id), record);
    return record;
  } catch (err) {
    handleFirestoreError(err, OperationType.CREATE, `comm_calls/${id}`);
    throw err;
  }
}

export async function updateCallSignalDoc(
  callId: string,
  updates: {
    status?: CommCallStatus;
    answer?: RTCSessionDescriptionInit;
    answeredByUid?: string;
    answeredByName?: string;
    durationSeconds?: number;
    endedAt?: string;
  }
): Promise<void> {
  const payload: Record<string, any> = {
    updatedAt: nowIso(),
  };
  if (updates.status) payload.status = updates.status;
  if (updates.answer) {
    payload.answer = {
      type: 'answer',
      sdp: String(updates.answer.sdp || '').slice(0, 32768),
    };
  }
  if (updates.answeredByUid) payload.answeredByUid = clamp(updates.answeredByUid, 128);
  if (updates.answeredByName) payload.answeredByName = clamp(updates.answeredByName, 150);
  if (typeof updates.durationSeconds === 'number') {
    payload.durationSeconds = Math.max(0, Math.min(86400, Math.round(updates.durationSeconds)));
  }
  if (updates.endedAt) payload.endedAt = updates.endedAt;

  try {
    await updateDoc(doc(db, 'comm_calls', callId), payload);
  } catch (err) {
    handleFirestoreError(err, OperationType.UPDATE, `comm_calls/${callId}`);
  }
}

export async function addCallIceCandidate(
  callId: string,
  role: 'caller' | 'callee',
  candidate: RTCIceCandidateInit,
  senderUid: string
): Promise<void> {
  if (!candidate?.candidate) return;
  const subCol = role === 'caller' ? 'callerCandidates' : 'calleeCandidates';
  const candId = sanitizeFirestoreId(
    `ice_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    128
  );
  const record: CommIceCandidateRecord = {
    candidate: String(candidate.candidate).slice(0, 4096),
    sdpMid: candidate.sdpMid ? String(candidate.sdpMid).slice(0, 64) : null,
    sdpMLineIndex:
      typeof candidate.sdpMLineIndex === 'number' && candidate.sdpMLineIndex >= 0
        ? Math.min(32, Math.floor(candidate.sdpMLineIndex))
        : null,
    senderUid: clamp(senderUid, 128),
    createdAt: nowIso(),
  };
  try {
    await setDoc(doc(db, 'comm_calls', callId, subCol, candId), record);
  } catch {
    // Non-fatal ICE trickle error
  }
}

export function subscribeCallIceCandidates(
  callId: string,
  remoteRole: 'caller' | 'callee',
  onCandidate: (candidate: RTCIceCandidateInit) => void
): Unsubscribe {
  const subCol = remoteRole === 'caller' ? 'callerCandidates' : 'calleeCandidates';
  return onSnapshot(
    collection(db, 'comm_calls', callId, subCol),
    (snap) => {
      snap.docChanges().forEach((change) => {
        if (change.type === 'added') {
          const data = change.doc.data() as CommIceCandidateRecord;
          if (data?.candidate) {
            onCandidate({
              candidate: data.candidate,
              sdpMid: data.sdpMid ?? undefined,
              sdpMLineIndex: data.sdpMLineIndex ?? undefined,
            });
          }
        }
      });
    },
    () => {}
  );
}
