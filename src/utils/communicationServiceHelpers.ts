import {
  CommBroadcastRecord,
  CommCallRecord,
  CommThreadRecord,
} from '../types/communication';

export const SCHOOL_ADMIN_KEY = 'school_admin';
export const MASTER_ADMIN_KEY = 'master_admin';
export const PLATFORM_SCHOOL_ID = 'PLATFORM';

export function sanitizeFirestoreId(raw: string, maxLen = 128): string {
  const cleaned = String(raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, maxLen);
  return cleaned || `id_${Date.now()}`;
}

export function buildCommStudentKey(studentId: string): string {
  return `student_${sanitizeFirestoreId(studentId, 96)}`;
}

export function buildCommStaffKey(staffId: string): string {
  return `staff_${sanitizeFirestoreId(staffId, 96)}`;
}

export function buildCommUidKey(uid: string): string {
  return `uid_${sanitizeFirestoreId(uid, 96)}`;
}

/**
 * Deterministic ID for a 2-party thread so duplicate threads are never created.
 */
export function buildCommThreadId(schoolId: string, keyA: string, keyB: string): string {
  const safeSchool = sanitizeFirestoreId(schoolId || PLATFORM_SCHOOL_ID, 32);
  const pair = [sanitizeFirestoreId(keyA, 42), sanitizeFirestoreId(keyB, 42)].sort();
  return sanitizeFirestoreId(`thr_${safeSchool}_${pair[0]}_${pair[1]}`, 128);
}

export function buildCommCallId(): string {
  return sanitizeFirestoreId(
    `call_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    128
  );
}

export function buildCommBroadcastId(): string {
  return sanitizeFirestoreId(
    `bcast_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    128
  );
}

export function buildCommMessageId(): string {
  return sanitizeFirestoreId(
    `msg_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    128
  );
}

export interface CommViewerIdentity {
  uid: string;
  role: string;
  isMasterAdmin: boolean;
  schoolId: string | null;
  linkedStudentIds?: string[];
  linkedStaffId?: string | null;
  classNames?: string[];
}

export function isSchoolAdminRole(role?: string | null): boolean {
  return role === 'super_admin' || role === 'admin';
}

export function isStaffRole(role?: string | null): boolean {
  return (
    role === 'super_admin' ||
    role === 'admin' ||
    role === 'teacher' ||
    role === 'accountant' ||
    role === 'librarian' ||
    role === 'receptionist' ||
    role === 'gatekeeper' ||
    role === 'staff'
  );
}

export function getViewerKeys(viewer: CommViewerIdentity): string[] {
  const keys = new Set<string>();
  if (viewer.uid) keys.add(buildCommUidKey(viewer.uid));
  if (viewer.isMasterAdmin || viewer.role === 'master_admin') {
    keys.add(MASTER_ADMIN_KEY);
  }
  if (isSchoolAdminRole(viewer.role)) {
    keys.add(SCHOOL_ADMIN_KEY);
  }
  if (viewer.linkedStaffId) {
    keys.add(buildCommStaffKey(viewer.linkedStaffId));
  }
  for (const stId of viewer.linkedStudentIds || []) {
    if (stId) keys.add(buildCommStudentKey(stId));
  }
  return Array.from(keys);
}

export function getPrimarySenderKey(viewer: CommViewerIdentity): string {
  if (viewer.isMasterAdmin || viewer.role === 'master_admin') return MASTER_ADMIN_KEY;
  if (isSchoolAdminRole(viewer.role)) return SCHOOL_ADMIN_KEY;
  if (viewer.linkedStaffId) return buildCommStaffKey(viewer.linkedStaffId);
  if (viewer.linkedStudentIds && viewer.linkedStudentIds.length > 0) {
    return buildCommStudentKey(viewer.linkedStudentIds[0]);
  }
  return buildCommUidKey(viewer.uid);
}

export function isCallForViewer(call: CommCallRecord, viewer: CommViewerIdentity): boolean {
  if (!call || !viewer.uid) return false;
  if (call.callerUid === viewer.uid) return false;
  if (call.calleeUid && call.calleeUid === viewer.uid) return true;

  if (call.calleeKey === MASTER_ADMIN_KEY) {
    return viewer.isMasterAdmin || viewer.role === 'master_admin';
  }

  if (call.schoolId && viewer.schoolId && call.schoolId !== viewer.schoolId) {
    return false;
  }

  if (call.calleeKey === SCHOOL_ADMIN_KEY) {
    return isSchoolAdminRole(viewer.role);
  }

  const viewerKeys = getViewerKeys(viewer);
  return viewerKeys.includes(call.calleeKey);
}

export function isThreadVisibleToViewer(
  thread: CommThreadRecord,
  viewer: CommViewerIdentity
): boolean {
  if (!thread || !viewer.uid) return false;
  if (viewer.isMasterAdmin || viewer.role === 'master_admin') return true;
  if (thread.ownerUid === viewer.uid || thread.targetUid === viewer.uid) return true;

  if (thread.schoolId && viewer.schoolId && thread.schoolId !== viewer.schoolId) {
    return false;
  }
  if (isSchoolAdminRole(viewer.role)) {
    return (
      thread.participantKeys.includes(SCHOOL_ADMIN_KEY) ||
      thread.threadType === 'school_admin' ||
      thread.threadType === 'master_support'
    );
  }

  const viewerKeys = getViewerKeys(viewer);
  return thread.participantKeys.some((k) => viewerKeys.includes(k));
}

export function isBroadcastVisibleToViewer(
  broadcast: CommBroadcastRecord,
  viewer: CommViewerIdentity
): boolean {
  if (!broadcast || !viewer.uid) return false;
  if (viewer.isMasterAdmin || viewer.role === 'master_admin') return true;
  if (broadcast.senderUid === viewer.uid) return true;

  if (broadcast.audience === 'all_schools' || broadcast.schoolId === PLATFORM_SCHOOL_ID) {
    return true;
  }

  if (!viewer.schoolId || broadcast.schoolId !== viewer.schoolId) return false;

  if (isSchoolAdminRole(viewer.role)) return true;
  if (broadcast.audience === 'all_school') return true;

  const isGuardianOrStudent = viewer.role === 'guardian' || viewer.role === 'student';
  if (broadcast.audience === 'all_guardians') {
    return isGuardianOrStudent;
  }
  if (broadcast.audience === 'all_staff') {
    return isStaffRole(viewer.role);
  }
  if (broadcast.audience === 'class') {
    if (!isGuardianOrStudent) return isStaffRole(viewer.role);
    const targetLower = new Set(
      (broadcast.targetClasses || []).map((c) => c.trim().toLowerCase()).filter(Boolean)
    );
    return (viewer.classNames || []).some((c) => targetLower.has(c.trim().toLowerCase()));
  }
  if (broadcast.audience === 'selected') {
    const viewerKeys = new Set(getViewerKeys(viewer));
    return (broadcast.targetRecipientKeys || []).some((k) => viewerKeys.has(k));
  }

  return false;
}

export interface SmsSegmentEstimate {
  charCount: number;
  isUnicode: boolean;
  segments: number;
  charsPerSegment: number;
}

/**
 * Estimates SMS length/segments using standard GSM-7 (160/153) vs UCS-2 Unicode/Bengali (70/67).
 */
export function estimateSmsSegments(text: string): SmsSegmentEstimate {
  const str = String(text || '');
  const charCount = str.length;
  // Detect any non-ASCII character (including Bengali Unicode block)
  const isUnicode = /[^\x00-\x7F]/.test(str);
  if (charCount === 0) {
    return { charCount: 0, isUnicode, segments: 0, charsPerSegment: isUnicode ? 70 : 160 };
  }
  if (isUnicode) {
    const single = 70;
    const multi = 67;
    return {
      charCount,
      isUnicode: true,
      segments: charCount <= single ? 1 : Math.ceil(charCount / multi),
      charsPerSegment: charCount <= single ? single : multi,
    };
  }
  const single = 160;
  const multi = 153;
  return {
    charCount,
    isUnicode: false,
    segments: charCount <= single ? 1 : Math.ceil(charCount / multi),
    charsPerSegment: charCount <= single ? single : multi,
  };
}

export function chunkArray<T>(items: T[], chunkSize: number): T[][] {
  if (chunkSize <= 0) return [items];
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += chunkSize) {
    chunks.push(items.slice(i, i + chunkSize));
  }
  return chunks;
}

export function formatCallDuration(seconds: number): string {
  const safe = Math.max(0, Math.floor(Number(seconds) || 0));
  const hrs = Math.floor(safe / 3600);
  const mins = Math.floor((safe % 3600) / 60);
  const secs = safe % 60;
  const pad = (n: number) => String(n).padStart(2, '0');
  if (hrs > 0) {
    return `${pad(hrs)}:${pad(mins)}:${pad(secs)}`;
  }
  return `${pad(mins)}:${pad(secs)}`;
}

// ---------------------------------------------------------------------------
// Automatic Attendance Alert Helpers (Free In-App Notification + Voice Alert)
// ---------------------------------------------------------------------------

export const ATTENDANCE_ALERT_BROADCAST_PREFIX = 'bcast_att_';
export const ATTENDANCE_ALERT_MAX_AGE_MS = 5 * 60 * 1000;
export const ATTENDANCE_SAVED_EVENT = 'school_attendance_saved_for_alert';

export function getLocalIsoToday(now: Date = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function isTodayAttendanceDate(dateStr: string, now: Date = new Date()): boolean {
  const normalized = String(dateStr || '').trim();
  if (!normalized) return false;
  const localToday = getLocalIsoToday(now);
  const utcToday = now.toISOString().slice(0, 10);
  return normalized === localToday || normalized === utcToday;
}

export function getAttendanceAlertDedupKey(
  schoolId: string,
  date: string,
  studentId: string,
  status: string,
  isCheckOut = false
): string {
  const safeSchool = sanitizeFirestoreId(schoolId || PLATFORM_SCHOOL_ID, 24);
  const safeDate = sanitizeFirestoreId(date || getLocalIsoToday(), 12);
  const safeStudent = sanitizeFirestoreId(studentId, 48);
  const safeStatus = sanitizeFirestoreId(status || 'Present', 16).toLowerCase();
  return `${safeSchool}:${safeDate}:${safeStudent}:${safeStatus}${isCheckOut ? ':out' : ''}`;
}

/**
 * Deterministic ID prefixed with `bcast_att_` strictly under 128 chars to satisfy Firestore rules.
 */
export function buildAttendanceAlertBroadcastId(
  schoolId: string,
  date: string,
  studentId: string,
  status: string,
  isCheckOut = false
): string {
  const safeSchool = sanitizeFirestoreId(schoolId || PLATFORM_SCHOOL_ID, 20);
  const safeDate = sanitizeFirestoreId((date || getLocalIsoToday()).replace(/-/g, ''), 10);
  const safeStudent = sanitizeFirestoreId(studentId, 44);
  const safeStatus = sanitizeFirestoreId(status || 'Present', 12).toLowerCase();
  const suffix = isCheckOut ? '_out' : '';
  return sanitizeFirestoreId(
    `${ATTENDANCE_ALERT_BROADCAST_PREFIX}${safeSchool}_${safeDate}_${safeStudent}_${safeStatus}${suffix}`,
    128
  );
}

export function isAttendanceAlertBroadcast(
  broadcast: Pick<CommBroadcastRecord, 'id'> | null | undefined
): boolean {
  return Boolean(broadcast?.id && broadcast.id.startsWith(ATTENDANCE_ALERT_BROADCAST_PREFIX));
}

export function shouldAutoPlayAttendanceAlert(
  broadcast: Pick<CommBroadcastRecord, 'id' | 'createdAt'> | null | undefined,
  playedIds: Set<string>,
  nowMs: number = Date.now(),
  maxAgeMs: number = ATTENDANCE_ALERT_MAX_AGE_MS
): boolean {
  if (!broadcast || !isAttendanceAlertBroadcast(broadcast)) return false;
  if (playedIds.has(broadcast.id)) return false;
  const createdMs = Date.parse(broadcast.createdAt || '');
  if (!Number.isFinite(createdMs)) return false;
  const ageMs = nowMs - createdMs;
  // Allow up to 60s forward clock skew while ignoring alerts older than maxAgeMs
  return ageMs >= -60_000 && ageMs <= maxAgeMs;
}

export function buildAttendanceAlertTitle(status: string, isCheckOut = false): string {
  if (isCheckOut) return 'স্কুল ছুটি ও প্রস্থান অ্যালার্ট';
  switch (status) {
    case 'Present':
      return 'স্কুলে উপস্থিতির অ্যালার্ট';
    case 'Late':
      return 'দেরিতে উপস্থিতির অ্যালার্ট';
    case 'Absent':
      return 'অনুপস্থিতির অ্যালার্ট';
    case 'Excused':
      return 'অনুমোদিত ছুটির অ্যালার্ট';
    default:
      return 'হাজিরা অ্যালার্ট';
  }
}

export function buildAttendanceAlertKind(
  broadcast: Pick<CommBroadcastRecord, 'id' | 'title'> | null | undefined
): 'present' | 'late' | 'absent' | 'excused' | 'checkout' {
  const id = (broadcast?.id || '').toLowerCase();
  if (id.endsWith('_out')) return 'checkout';
  if (id.includes('_late')) return 'late';
  if (id.includes('_absent')) return 'absent';
  if (id.includes('_excused')) return 'excused';
  const title = broadcast?.title || '';
  if (title.includes('প্রস্থান') || title.includes('ছুটি ও প্রস্থান')) return 'checkout';
  if (title.includes('দেরি')) return 'late';
  if (title.includes('অনুপস্থিত')) return 'absent';
  if (title.includes('অনুমোদিত ছুটি')) return 'excused';
  return 'present';
}

// ---------------------------------------------------------------------------
// Voice Broadcast Call Helpers (Record Once -> School Call to All Recipients)
// ---------------------------------------------------------------------------

export const VOICE_BROADCAST_PREFIX = 'bcast_voice_';
export const VOICE_BROADCAST_MAX_AGE_MS = 10 * 60 * 1000;
export const MAX_VOICE_AUDIO_BYTES = 450 * 1024; // 450 KB raw (~600 KB base64, safely under Firestore 1MB limit)
export const MAX_VOICE_RECORD_SECONDS = 60;

export const SCHOOL_INCOMING_CALL_TITLE_BN = 'স্কুল থেকে আপনাকে কল করা হয়েছে';
export const SCHOOL_INCOMING_CALL_PROMPT_BN =
  'স্কুল থেকে আপনাকে কল করা হয়েছে। অনুগ্রহ করে রিসিভ করুন।';

export function buildVoiceBroadcastId(): string {
  return sanitizeFirestoreId(
    `vc_${Date.now()}_${Math.random().toString(36).slice(2, 8)}`,
    64
  );
}

export function buildVoiceBroadcastDocId(voiceId: string): string {
  return sanitizeFirestoreId(
    `${VOICE_BROADCAST_PREFIX}${sanitizeFirestoreId(voiceId, 96)}`,
    128
  );
}

export function extractVoiceIdFromBroadcastId(broadcastId?: string | null): string | null {
  if (!broadcastId || !broadcastId.startsWith(VOICE_BROADCAST_PREFIX)) return null;
  const raw = broadcastId.slice(VOICE_BROADCAST_PREFIX.length).trim();
  return raw || null;
}

export function isVoiceBroadcast(
  broadcast: Pick<CommBroadcastRecord, 'id'> | null | undefined
): boolean {
  return Boolean(broadcast?.id && broadcast.id.startsWith(VOICE_BROADCAST_PREFIX));
}

export function shouldAutoPlayVoiceBroadcast(
  broadcast: Pick<CommBroadcastRecord, 'id' | 'senderUid' | 'createdAt'> | null | undefined,
  viewerUid: string,
  playedIds: Set<string>,
  nowMs: number = Date.now(),
  maxAgeMs: number = VOICE_BROADCAST_MAX_AGE_MS
): boolean {
  if (!broadcast || !isVoiceBroadcast(broadcast)) return false;
  if (viewerUid && broadcast.senderUid === viewerUid) return false;
  if (playedIds.has(broadcast.id)) return false;
  const createdMs = Date.parse(broadcast.createdAt || '');
  if (!Number.isFinite(createdMs)) return false;
  const ageMs = nowMs - createdMs;
  return ageMs >= -60_000 && ageMs <= maxAgeMs;
}


