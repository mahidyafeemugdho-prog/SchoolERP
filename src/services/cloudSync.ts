import { doc, getDoc, setDoc, onSnapshot, collection, getDocs, query, limit } from 'firebase/firestore';
import { db, auth } from './firebase';
import firebaseConfig from '../../firebase-applet-config.json';
import {
  safeGetLocalStorage,
  safeSetLocalStorage,
  safeRemoveLocalStorage,
  cacheStudentMediaEntries,
  hydrateStudentsWithCachedMedia,
  computeStudentMediaSignature,
  extractStudentMediaRecord,
  stripMediaFieldsFromStudentObject,
  slimStudentsForLocalStorage,
  getCachedStudentMediaEntry,
  setStudentMediaEntry,
  clearStudentMediaCache,
  getIndexedDbOwnerSchool,
  setIndexedDbOwnerSchool,
  hasAnyIndexedDbTenantMirror,
  clearTenantIndexedDbMirrors,
  resetStorageMemoryFallback,
} from '../utils/storageHelper';
import {
  PURGEABLE_DATA_KEYS,
  sanitizeDemoArray,
  purgeAllDemoDataFromLocalStorage,
} from '../utils/demoPurge';

export function isFirestoreQuotaError(err: any): boolean {
  const code = String(err?.code || '').toLowerCase();
  const msg = String(err?.message || '').toLowerCase();
  return (
    code === 'resource-exhausted' ||
    msg.includes('resource-exhausted') ||
    msg.includes('quota limit exceeded') ||
    msg.includes('quota exceeded')
  );
}

export function getFirestoreUpgradeUrl(): string {
  const projectId = (firebaseConfig as any).projectId || '';
  const dbId = (firebaseConfig as any).firestoreDatabaseId || '(default)';
  return `https://console.firebase.google.com/project/${projectId}/firestore/databases/${dbId}/data?openUpgradeDialog=true`;
}

export const CLOUD_SYNC_COLLECTION = 'school_sync';
export const LAST_SYNC_KEY = 'school_erp_last_cloud_sync_time';
export const WORKSPACE_ID_KEY = 'school_erp_workspace_id';
export const SAAS_ACTIVE_SCHOOL_KEY = 'school_erp_active_saas_school_id';
export const UNSYNCED_SLICES_KEY = 'school_erp_unsynced_slices';
export const LOCAL_STUDENTS_META_KEY = 'school_erp_students_local_meta';

// Firestore enforces a 1 MiB (1,048,576 byte) UTF-8 limit per document.
// Bengali text uses 3 UTF-8 bytes per char, so chunk strictly by UTF-8 bytes rather than JS .length.
const MAX_SINGLE_DOC_BYTES = 280_000;
const CHUNK_BYTE_SIZE = 240_000;
const FALLBACK_SMALL_CHUNK_BYTE_SIZE = 110_000;

export function getUtf8ByteLength(str: string): number {
  if (!str) return 0;
  if (typeof TextEncoder !== 'undefined') {
    return new TextEncoder().encode(str).length;
  }
  let bytes = 0;
  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    if (code < 0x80) bytes += 1;
    else if (code < 0x800) bytes += 2;
    else if (code >= 0xd800 && code <= 0xdbff) {
      bytes += 4;
      i++;
    } else bytes += 3;
  }
  return bytes;
}

export function splitStringByUtf8Bytes(str: string, maxBytesPerChunk: number = CHUNK_BYTE_SIZE): string[] {
  if (!str) return [''];
  const limit = Math.max(32_000, maxBytesPerChunk);
  const chunks: string[] = [];
  let start = 0;
  let byteCount = 0;

  for (let i = 0; i < str.length; i++) {
    const code = str.charCodeAt(i);
    let charBytes = 1;
    let step = 1;
    if (code < 0x80) {
      charBytes = 1;
    } else if (code < 0x800) {
      charBytes = 2;
    } else if (code >= 0xd800 && code <= 0xdbff && i + 1 < str.length) {
      charBytes = 4;
      step = 2;
    } else {
      charBytes = 3;
    }

    if (byteCount + charBytes > limit && i > start) {
      chunks.push(str.slice(start, i));
      start = i;
      byteCount = 0;
    }

    byteCount += charBytes;
    if (step === 2) {
      i++;
    }
  }

  if (start < str.length) {
    chunks.push(str.slice(start));
  }
  return chunks.length > 0 ? chunks : [''];
}

function isFirestoreDocTooLargeError(err: any): boolean {
  const code = String(err?.code || '').toLowerCase();
  const msg = String(err?.message || '').toLowerCase();
  return (
    (code === 'invalid-argument' && (msg.includes('size') || msg.includes('exceeds') || msg.includes('maximum'))) ||
    msg.includes('exceeds the maximum allowed size') ||
    msg.includes('1,048,576 bytes') ||
    msg.includes('document is too large')
  );
}

let activeSaaSSchoolId: string | null =
  typeof window !== 'undefined' ? safeGetLocalStorage(SAAS_ACTIVE_SCHOOL_KEY) : null;
let saasAccessAllowed = false;

/**
 * Resolves the active tenant ID. In Multi-Tenant SaaS mode, this strictly returns
 * the server-verified schoolId from Firebase Auth custom claims.
 */
export function getDomainTenantId(): string {
  if (activeSaaSSchoolId) {
    return activeSaaSSchoolId;
  }
  if (typeof window === 'undefined') return 'domain_default';

  const customWorkspace = safeGetLocalStorage(WORKSPACE_ID_KEY);
  if (customWorkspace && customWorkspace.trim()) {
    return `workspace_${customWorkspace.trim().toLowerCase().replace(/[^a-z0-9_-]/g, '_')}`;
  }

  const rawHost = window.location.hostname || 'localhost';
  let normalizedHost = rawHost.toLowerCase().trim();
  normalizedHost = normalizedHost.replace(/^www\./, '');
  normalizedHost = normalizedHost.replace(/^(ais-dev-|ais-pre-)/, 'ais-');
  normalizedHost = normalizedHost.replace(/^[a-z0-9_-]+--([a-z0-9-]+\.netlify\.app)$/, '$1');
  normalizedHost = normalizedHost.split(':')[0];

  const cleanHost = normalizedHost.replace(/[^a-z0-9_-]/g, '_');
  return `domain_${cleanHost}`;
}

export function getCustomWorkspaceId(): string {
  if (typeof window === 'undefined') return '';
  return safeGetLocalStorage(WORKSPACE_ID_KEY) || '';
}

export const getDeviceId = (): string => {
  if (typeof window === 'undefined') return 'server';
  let id = safeGetLocalStorage('school_erp_device_id');
  if (!id) {
    id = `dev_${Date.now()}_${Math.random().toString(36).substring(2, 9)}`;
    safeSetLocalStorage('school_erp_device_id', id);
  }
  return id;
};

export const DATA_SLICES = {
  profile: [
    'school_erp_profile',
    'school_erp_access_control',
    'school_erp_super_admin_creds',
    'school_erp_mfs_settings',
    'school_erp_website_messages',
    'school_erp_blog_posts',
    'school_erp_holidays',
    'school_erp_saturday_off',
  ],
  students: ['school_erp_students', 'school_erp_enquiries'],
  staff: ['school_erp_staff'],
  academics: [
    'school_erp_classes',
    'school_erp_subjects',
    'school_erp_routines',
    'school_erp_exams',
    'school_erp_exam_routines',
    'school_erp_exam_seat_plans',
    'school_routine_tiffin_time',
    'school_routine_tiffin_after',
  ],
  attendance: [
    'school_erp_attendance',
    'school_erp_attendance_rules',
    'school_erp_attendance_audit',
    'school_erp_marks',
  ],
  finance: [
    'school_erp_fee_heads',
    'school_erp_class_fees',
    'school_erp_scheduled_fees',
    'school_erp_student_transports',
    'school_erp_student_coachings',
    'school_erp_invoices',
    'school_erp_payments',
    'school_erp_expenses',
    'school_erp_income_vouchers',
    'school_erp_sale_items',
    'school_erp_staff_salaries',
    'school_erp_custom_class_fee_columns',
    'school_erp_hidden_class_fee_columns',
    'school_erp_class_fee_deadlines',
    'school_erp_transaction_security',
    'school_erp_homework',
    'school_erp_books',
    'school_erp_book_issues',
    'school_erp_routes',
    'school_erp_inventory',
  ],
  notices: ['school_erp_notices'],
  homework_submissions: ['school_erp_homework_submissions'],
  online_payments: ['school_erp_online_payment_requests'],
};

export type SliceType = keyof typeof DATA_SLICES;
export const SYNCED_STORAGE_KEYS = Object.values(DATA_SLICES).flat();

const KEY_TO_SLICE: Record<string, SliceType> = Object.entries(DATA_SLICES).reduce(
  (acc, [sliceName, keys]) => {
    keys.forEach((k) => {
      acc[k] = sliceName as SliceType;
    });
    return acc;
  },
  {} as Record<string, SliceType>
);

export interface SyncStatus {
  isOnline: boolean;
  isSyncing: boolean;
  lastSyncedAt: string | null;
  hasCloudData: boolean;
  tenantId: string;
  domain: string;
  error?: string | null;
  quotaExceeded?: boolean;
  unsyncedSlices?: SliceType[];
  unsyncedStudentCount?: number;
}

type SyncListener = (status: SyncStatus) => void;
const statusListeners = new Set<SyncListener>();

interface UnsyncedTrackerRecord {
  schoolId: string;
  slices: Partial<Record<SliceType, { at: string; reason?: string; count?: number }>>;
}

function readUnsyncedTracker(targetSchoolId?: string | null): UnsyncedTrackerRecord | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = safeGetLocalStorage(UNSYNCED_SLICES_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as UnsyncedTrackerRecord;
    if (!parsed || typeof parsed !== 'object' || !parsed.schoolId || !parsed.slices) return null;
    if (targetSchoolId && parsed.schoolId !== targetSchoolId) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeUnsyncedTracker(record: UnsyncedTrackerRecord | null): void {
  if (typeof localStorage === 'undefined') return;
  if (!record || !record.slices || Object.keys(record.slices).length === 0) {
    safeRemoveLocalStorage(UNSYNCED_SLICES_KEY);
    return;
  }
  safeSetLocalStorage(UNSYNCED_SLICES_KEY, JSON.stringify(record));
}

function getLocalStudentsCount(): number {
  if (typeof localStorage === 'undefined') return 0;
  try {
    const raw = safeGetLocalStorage('school_erp_students');
    if (!raw) return 0;
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.length : 0;
  } catch {
    return 0;
  }
}

interface LocalStudentsMeta {
  schoolId: string;
  modifiedAt?: string;
  syncedAt?: string;
  count?: number;
}

function readLocalStudentsMeta(targetSchoolId?: string | null): LocalStudentsMeta | null {
  if (typeof localStorage === 'undefined') return null;
  try {
    const raw = safeGetLocalStorage(LOCAL_STUDENTS_META_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as LocalStudentsMeta;
    if (!parsed || typeof parsed !== 'object' || !parsed.schoolId) return null;
    if (targetSchoolId && parsed.schoolId !== targetSchoolId) return null;
    return parsed;
  } catch {
    return null;
  }
}

function writeLocalStudentsMeta(meta: LocalStudentsMeta | null): void {
  if (typeof localStorage === 'undefined') return;
  if (!meta) {
    safeRemoveLocalStorage(LOCAL_STUDENTS_META_KEY);
    return;
  }
  safeSetLocalStorage(LOCAL_STUDENTS_META_KEY, JSON.stringify(meta));
}

function recordLocalStudentsMutation(count: number, schoolId?: string | null): void {
  const effectiveId = schoolId ?? activeSaaSSchoolId ?? safeGetLocalStorage(SAAS_ACTIVE_SCHOOL_KEY);
  if (!effectiveId) return;
  const existing = readLocalStudentsMeta(effectiveId);
  writeLocalStudentsMeta({
    schoolId: effectiveId,
    modifiedAt: new Date().toISOString(),
    syncedAt: existing?.syncedAt,
    count,
  });
}

function recordLocalStudentsSynced(schoolId: string | null | undefined, syncedAt: string, count: number): void {
  if (!schoolId) return;
  writeLocalStudentsMeta({
    schoolId,
    modifiedAt: syncedAt,
    syncedAt,
    count,
  });
}

function hasUnpushedStudentMeta(schoolId?: string | null): boolean {
  const effectiveId = schoolId ?? activeSaaSSchoolId ?? safeGetLocalStorage(SAAS_ACTIVE_SCHOOL_KEY);
  if (!effectiveId) return false;
  const meta = readLocalStudentsMeta(effectiveId);
  if (!meta?.modifiedAt) return false;
  if (!meta.syncedAt) return true;
  return meta.modifiedAt > meta.syncedAt;
}

function getUnsyncedStatusFields(schoolId?: string | null): { unsyncedSlices: SliceType[]; unsyncedStudentCount: number } {
  const effectiveId = schoolId ?? activeSaaSSchoolId ?? safeGetLocalStorage(SAAS_ACTIVE_SCHOOL_KEY);
  const tracker = readUnsyncedTracker(effectiveId);
  const slices = tracker ? (Object.keys(tracker.slices) as SliceType[]) : [];
  const unsyncedStudentCount = slices.includes('students') ? getLocalStudentsCount() : 0;
  return { unsyncedSlices: slices, unsyncedStudentCount };
}

function markSliceUnsynced(schoolId: string | null | undefined, sliceName: SliceType, reason?: string): void {
  if (!schoolId) return;
  const existing = readUnsyncedTracker(schoolId) || { schoolId, slices: {} };
  existing.slices[sliceName] = {
    at: new Date().toISOString(),
    reason,
    ...(sliceName === 'students' ? { count: getLocalStudentsCount() } : {}),
  };
  writeUnsyncedTracker(existing);
}

function clearSliceUnsynced(schoolId: string | null | undefined, sliceName: SliceType): void {
  if (!schoolId) return;
  const existing = readUnsyncedTracker(schoolId);
  if (!existing || !existing.slices[sliceName]) return;
  delete existing.slices[sliceName];
  writeUnsyncedTracker(existing);
}

function isSliceMarkedUnsynced(sliceName: SliceType, schoolId?: string | null): boolean {
  const effectiveId = schoolId ?? activeSaaSSchoolId;
  if (!effectiveId) return false;
  const tracker = readUnsyncedTracker(effectiveId);
  return Boolean(tracker?.slices?.[sliceName]);
}

let currentStatus: SyncStatus = {
  isOnline: typeof navigator !== 'undefined' ? navigator.onLine : true,
  isSyncing: false,
  lastSyncedAt: typeof window !== 'undefined' ? safeGetLocalStorage(LAST_SYNC_KEY) : null,
  hasCloudData: false,
  tenantId: typeof window !== 'undefined' ? getDomainTenantId() : 'domain_default',
  domain: typeof window !== 'undefined' ? window.location.hostname : 'localhost',
  error: null,
  quotaExceeded: false,
  unsyncedSlices: [],
  unsyncedStudentCount: 0,
};

function notifyStatus(update: Partial<SyncStatus>) {
  const unsyncedFields = getUnsyncedStatusFields(update.tenantId ?? activeSaaSSchoolId);
  currentStatus = { ...currentStatus, ...unsyncedFields, ...update };
  statusListeners.forEach((listener) => {
    try {
      listener(currentStatus);
    } catch {}
  });
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('cloud_sync_status_changed', { detail: currentStatus }));
  }
}

export function subscribeToSyncStatus(listener: SyncListener): () => void {
  statusListeners.add(listener);
  listener({ ...currentStatus, ...getUnsyncedStatusFields() });
  return () => {
    statusListeners.delete(listener);
  };
}

export function getSyncStatus(): SyncStatus {
  return { ...currentStatus, ...getUnsyncedStatusFields() };
}

let applyingDepth = 0;
let syncTimeout: any = null;
let hasCompletedInitialPull = false;
let lastPullSucceeded = false;
let activePullPromise: Promise<boolean> | null = null;
let lastFocusPullTime = 0;
let activeCleanup: (() => void) | null = null;
const ALL_SLICES = Object.keys(DATA_SLICES) as SliceType[];
const pulledSlices = new Set<SliceType>();
const dirtySlices = new Set<SliceType>();
const inFlightPushSlices = new Set<SliceType>();
const inFlightPushPromises = new Set<Promise<boolean>>();
const slicePushQueues = new Map<SliceType, Promise<boolean>>();
const syncedSliceSignatures = new Map<SliceType, string>();
let quotaCooldownUntil = 0;
let pendingDemoCleanupPush = false;

function computeSliceSignature(sliceData: Record<string, any>): string {
  const sanitized = sanitizeSliceForCloudStorage(sliceData);
  const ordered: Record<string, any> = {};
  Object.keys(sanitized)
    .sort()
    .forEach((k) => {
      ordered[k] = sanitized[k];
    });
  return JSON.stringify(ordered);
}

function recordPulledSliceSignature(sliceName: SliceType, resolvedData: Record<string, any>): void {
  const keys = DATA_SLICES[sliceName];
  const subset: Record<string, any> = {};
  for (const k of keys) {
    if (resolvedData[k] !== undefined) {
      subset[k] = resolvedData[k];
    }
  }
  if (Object.keys(subset).length > 0) {
    syncedSliceSignatures.set(sliceName, computeSliceSignature(subset));
  }
}

function sanitizeSliceForCloudStorage(sliceData: Record<string, any>): Record<string, any> {
  const sanitized = { ...sliceData };

  // Never store plaintext staff passwords in Firestore
  if (Array.isArray(sanitized.school_erp_staff)) {
    sanitized.school_erp_staff = sanitized.school_erp_staff.map((st: any) => {
      if (st && typeof st === 'object') {
        const copy = { ...st };
        delete copy.password;
        return copy;
      }
      return st;
    });
  }

  // Never store plaintext super admin password in Firestore
  if (
    sanitized.school_erp_super_admin_creds &&
    typeof sanitized.school_erp_super_admin_creds === 'object'
  ) {
    const credsCopy = { ...sanitized.school_erp_super_admin_creds };
    delete credsCopy.password;
    sanitized.school_erp_super_admin_creds = credsCopy;
  }

  return sanitized;
}

function getSliceDocRef(schoolId: string, sliceName: string) {
  return doc(db, 'schools', schoolId, 'slices', sliceName);
}

function getSliceChunkDocRef(schoolId: string, sliceName: string, chunkIdx: number) {
  return doc(db, 'schools', schoolId, 'slices', `${sliceName}__c${chunkIdx}`);
}

function toSafeMediaDocId(studentId: string): string {
  const clean = String(studentId || '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .slice(0, 128);
  return clean || 'unknown';
}

function getSyncedMediaSigsKey(schoolId: string): string {
  return `school_erp_synced_media_sigs_${schoolId}`;
}

function readSyncedMediaSigs(schoolId: string): Record<string, string> {
  if (typeof localStorage === 'undefined' || !schoolId) return {};
  try {
    const raw = safeGetLocalStorage(getSyncedMediaSigsKey(schoolId));
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

function writeSyncedMediaSigs(schoolId: string, map: Record<string, string>): void {
  if (typeof localStorage === 'undefined' || !schoolId) return;
  try {
    safeSetLocalStorage(getSyncedMediaSigsKey(schoolId), JSON.stringify(map));
  } catch {}
}

async function syncAndStripStudentMediaForCloud(
  schoolId: string,
  rawSliceData: Record<string, any>,
  meta: { updatedAt: string }
): Promise<Record<string, any>> {
  const rawStudents = rawSliceData?.school_erp_students;
  if (!Array.isArray(rawStudents) || rawStudents.length === 0) {
    return rawSliceData;
  }

  const hydratedStudents = hydrateStudentsWithCachedMedia(rawStudents);
  cacheStudentMediaEntries(hydratedStudents);

  const syncedMap = readSyncedMediaSigs(schoolId);
  const toUpload: Array<{ id: string; docId: string; sig: string; payload: Record<string, any> }> = [];

  for (const s of hydratedStudents) {
    if (!s || typeof s !== 'object' || !s.id) continue;
    const id = String(s.id);
    const sig = computeStudentMediaSignature(s);
    if (!sig) continue;
    if (syncedMap[id] === sig) continue;
    const mediaRec = extractStudentMediaRecord(s);
    if (!mediaRec) continue;

    const payload: Record<string, any> = {
      schoolId,
      tenantId: schoolId,
      studentId: id,
      mediaSig: sig,
      updatedAt: meta.updatedAt,
      ...mediaRec,
    };
    if (getUtf8ByteLength(JSON.stringify(payload)) > 880_000) {
      continue;
    }
    toUpload.push({ id, docId: toSafeMediaDocId(id), sig, payload });
  }

  if (toUpload.length > 0) {
    const BATCH_SIZE = 5;
    for (let i = 0; i < toUpload.length; i += BATCH_SIZE) {
      const batch = toUpload.slice(i, i + BATCH_SIZE);
      await Promise.all(
        batch.map(async (item) => {
          try {
            await setDoc(doc(db, 'schools', schoolId, 'student_media', item.docId), item.payload);
            syncedMap[item.id] = item.sig;
          } catch (err: any) {
            if (isFirestoreQuotaError(err)) {
              throw err;
            }
            console.warn(`[CloudSync] Could not offload media for student ${item.id}:`, err);
          }
        })
      );
      writeSyncedMediaSigs(schoolId, syncedMap);
    }
  }

  const compactStudents = hydratedStudents.map((s) => {
    if (!s || typeof s !== 'object' || !s.id) return s;
    const id = String(s.id);
    const sig = computeStudentMediaSignature(s);
    if (sig && syncedMap[id] === sig) {
      return stripMediaFieldsFromStudentObject(s, {
        markCloudMedia: true,
        mediaSig: sig,
      });
    }
    if (!sig && s.__hasCloudMedia && s.mediaSig) {
      return stripMediaFieldsFromStudentObject(s, {
        markCloudMedia: true,
        mediaSig: String(s.mediaSig),
      });
    }
    if (s.__mediaOffloaded) {
      const copy = { ...s };
      delete copy.__mediaOffloaded;
      return copy;
    }
    return s;
  });

  return {
    ...rawSliceData,
    school_erp_students: compactStudents,
  };
}

async function hydrateMissingStudentMediaFromCloud(
  schoolId: string,
  students: any[]
): Promise<void> {
  if (!schoolId || !Array.isArray(students) || students.length === 0) return;
  if (!auth.currentUser || activeSaaSSchoolId !== schoolId || !saasAccessAllowed) return;
  if (Date.now() < quotaCooldownUntil) return;

  const missing = students.filter((s) => {
    if (!s || typeof s !== 'object' || !s.id || !s.__hasCloudMedia) return false;
    if (typeof s.photoUrl === 'string' && s.photoUrl.startsWith('data:')) return false;
    const cached = getCachedStudentMediaEntry(String(s.id));
    if (!cached) return true;
    if (s.mediaSig && cached.mediaSig && cached.mediaSig !== s.mediaSig) return true;
    return false;
  });

  if (missing.length === 0) return;

  const syncedMap = readSyncedMediaSigs(schoolId);
  let hydratedAny = false;

  const applyMediaDoc = (docData: any) => {
    if (!docData || !docData.studentId) return;
    const sid = String(docData.studentId);
    const rec = extractStudentMediaRecord(docData);
    if (rec) {
      if (docData.mediaSig) rec.mediaSig = String(docData.mediaSig);
      setStudentMediaEntry(sid, rec);
      if (rec.mediaSig) syncedMap[sid] = rec.mediaSig;
      hydratedAny = true;
    }
  };

  try {
    if (missing.length <= 10) {
      const snaps = await Promise.all(
        missing.map((s) => getDoc(doc(db, 'schools', schoolId, 'student_media', toSafeMediaDocId(String(s.id)))))
      );
      snaps.forEach((snap) => {
        if (snap.exists()) applyMediaDoc(snap.data());
      });
    } else if (typeof collection === 'function' && typeof getDocs === 'function') {
      const mediaQuery =
        typeof query === 'function' && typeof limit === 'function'
          ? query(collection(db, 'schools', schoolId, 'student_media'), limit(1000))
          : collection(db, 'schools', schoolId, 'student_media');
      const snap = await getDocs(mediaQuery as any);
      snap.forEach((d: any) => applyMediaDoc(d.data()));
    }
  } catch (err: any) {
    if (isFirestoreQuotaError(err)) {
      quotaCooldownUntil = Date.now() + 10 * 60 * 1000;
    } else {
      console.warn(`[CloudSync] Failed hydrating student_media for ${schoolId}:`, err);
    }
  }

  if (hydratedAny) {
    writeSyncedMediaSigs(schoolId, syncedMap);
    if (typeof window !== 'undefined') {
      window.dispatchEvent(
        new CustomEvent('school_cloud_data_synced', { detail: { syncTime: new Date().toISOString() } })
      );
    }
  }
}

function getCachedProfileSchoolId(): string | null {
  try {
    const raw = safeGetLocalStorage('school_erp_profile');
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    const id = typeof parsed?.id === 'string' ? parsed.id.trim() : '';
    if (!id || id === 'school_main') return null;
    return id;
  } catch {
    return null;
  }
}

function hasAnyCachedTenantData(): boolean {
  return SYNCED_STORAGE_KEYS.some((k) => {
    const val = safeGetLocalStorage(k);
    return val !== null && val !== '' && val !== '[]' && val !== '{}';
  });
}

function isForeignSchoolProfile(profile: any, expectedSchoolId: string | null): boolean {
  if (!expectedSchoolId || !profile || typeof profile !== 'object') return false;
  const id = typeof profile.id === 'string' ? profile.id.trim() : '';
  return Boolean(id && id !== expectedSchoolId);
}

function hasCrossTabTenantMismatch(expectedSchoolId: string): boolean {
  const localOwner = safeGetLocalStorage(SAAS_ACTIVE_SCHOOL_KEY);
  return Boolean(localOwner && localOwner !== expectedSchoolId);
}

function emitTenantSwitched(schoolId: string | null): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('school_tenant_switched', { detail: { schoolId } }));
  }
}

function clearLocalTenantCache() {
  const prevSchoolId = safeGetLocalStorage(SAAS_ACTIVE_SCHOOL_KEY);
  if (prevSchoolId) {
    safeRemoveLocalStorage(getSyncedMediaSigsKey(prevSchoolId));
  }
  SYNCED_STORAGE_KEYS.forEach((k) => safeRemoveLocalStorage(k));
  (Object.keys(DATA_SLICES) as SliceType[]).forEach((s) => {
    safeRemoveLocalStorage(`school_erp_sync_${s}`);
  });
  safeRemoveLocalStorage(LAST_SYNC_KEY);
  safeRemoveLocalStorage(UNSYNCED_SLICES_KEY);
  safeRemoveLocalStorage(LOCAL_STUDENTS_META_KEY);
  resetStorageMemoryFallback();
  clearStudentMediaCache();
}

async function clearLocalTenantCacheAsync() {
  clearLocalTenantCache();
  await clearTenantIndexedDbMirrors().catch(() => {});
}

async function writeSliceDocWithChunking(
  schoolId: string,
  sliceName: string,
  rawSliceData: Record<string, any>,
  meta: { domain: string; deviceId: string; updatedAt: string; clientTimestamp: number },
  chunkByteBudget: number = CHUNK_BYTE_SIZE
): Promise<void> {
  const sliceData = sanitizeSliceForCloudStorage(rawSliceData);
  const mainDocRef = getSliceDocRef(schoolId, sliceName);
  const serialized = JSON.stringify(sliceData);
  const byteSize = getUtf8ByteLength(serialized);

  if (byteSize <= MAX_SINGLE_DOC_BYTES && chunkByteBudget >= CHUNK_BYTE_SIZE) {
    try {
      await setDoc(
        mainDocRef,
        {
          ...sliceData,
          __chunked: false,
          chunkCount: 0,
          slice: sliceName,
          schoolId,
          tenantId: schoolId,
          ...meta,
        },
        { merge: true }
      );
      return;
    } catch (err: any) {
      if (!isFirestoreDocTooLargeError(err)) {
        throw err;
      }
      // Fall through to UTF-8 chunked write when Firestore structural overhead pushes near 1 MiB
    }
  }

  const chunks = splitStringByUtf8Bytes(serialized, chunkByteBudget);

  try {
    // Write chunks in controlled batches of 3 to avoid burst write spikes on large student lists
    const BATCH_SIZE = 3;
    for (let i = 0; i < chunks.length; i += BATCH_SIZE) {
      const batch = chunks.slice(i, i + BATCH_SIZE);
      await Promise.all(
        batch.map((chunkStr, offset) => {
          const idx = i + offset;
          return setDoc(getSliceChunkDocRef(schoolId, sliceName, idx), {
            slice: sliceName,
            schoolId,
            tenantId: schoolId,
            chunkIndex: idx,
            chunkCount: chunks.length,
            data: chunkStr,
            updatedAt: meta.updatedAt,
          });
        })
      );
    }

    await setDoc(mainDocRef, {
      __chunked: true,
      chunkCount: chunks.length,
      slice: sliceName,
      schoolId,
      tenantId: schoolId,
      ...meta,
    });
  } catch (err: any) {
    if (isFirestoreDocTooLargeError(err) && chunkByteBudget > FALLBACK_SMALL_CHUNK_BYTE_SIZE) {
      await writeSliceDocWithChunking(
        schoolId,
        sliceName,
        rawSliceData,
        meta,
        FALLBACK_SMALL_CHUNK_BYTE_SIZE
      );
      return;
    }
    throw err;
  }
}

function skipJsonWhitespace(str: string, idx: number): number {
  let i = idx;
  while (i < str.length) {
    const c = str.charCodeAt(i);
    if (c === 32 || c === 9 || c === 10 || c === 13) {
      i++;
    } else {
      break;
    }
  }
  return i;
}

function scanJsonValueEnd(str: string, startIdx: number): number | null {
  if (startIdx >= str.length) return null;
  const first = str[startIdx];

  if (first === '{' || first === '[') {
    let depth = 0;
    let inString = false;
    let escapeNext = false;
    for (let i = startIdx; i < str.length; i++) {
      const ch = str[i];
      if (inString) {
        if (escapeNext) {
          escapeNext = false;
        } else if (ch === '\\') {
          escapeNext = true;
        } else if (ch === '"') {
          inString = false;
        }
        continue;
      }
      if (ch === '"') {
        inString = true;
      } else if (ch === '{' || ch === '[') {
        depth++;
      } else if (ch === '}' || ch === ']') {
        depth--;
        if (depth === 0) return i + 1;
      }
    }
    return null;
  }

  if (first === '"') {
    let escapeNext = false;
    for (let i = startIdx + 1; i < str.length; i++) {
      const ch = str[i];
      if (escapeNext) {
        escapeNext = false;
      } else if (ch === '\\') {
        escapeNext = true;
      } else if (ch === '"') {
        return i + 1;
      }
    }
    return null;
  }

  for (let i = startIdx; i < str.length; i++) {
    const ch = str[i];
    if (ch === ',' || ch === ']' || ch === '}' || ch === ' ' || ch === '\t' || ch === '\n' || ch === '\r') {
      return i;
    }
  }
  return null;
}

export function salvageTruncatedJsonObject(raw: string): Record<string, any> | null {
  if (!raw || typeof raw !== 'string') return null;
  let i = skipJsonWhitespace(raw, 0);
  if (raw[i] !== '{') return null;
  i++;

  const result: Record<string, any> = {};
  let recoveredCount = 0;

  while (i < raw.length) {
    i = skipJsonWhitespace(raw, i);
    if (i >= raw.length || raw[i] === '}') break;
    if (raw[i] === ',') {
      i++;
      continue;
    }
    if (raw[i] !== '"') break;

    const keyEnd = scanJsonValueEnd(raw, i);
    if (keyEnd === null) break;
    let key: string;
    try {
      key = JSON.parse(raw.slice(i, keyEnd));
    } catch {
      break;
    }

    i = skipJsonWhitespace(raw, keyEnd);
    if (raw[i] !== ':') break;
    i = skipJsonWhitespace(raw, i + 1);
    if (i >= raw.length) break;

    if (raw[i] === '[') {
      i++;
      const items: any[] = [];
      let arrayClosed = false;
      while (i < raw.length) {
        i = skipJsonWhitespace(raw, i);
        if (i >= raw.length) break;
        if (raw[i] === ']') {
          arrayClosed = true;
          i++;
          break;
        }
        if (raw[i] === ',') {
          i++;
          continue;
        }
        const itemEnd = scanJsonValueEnd(raw, i);
        if (itemEnd === null) break;
        try {
          items.push(JSON.parse(raw.slice(i, itemEnd)));
          i = itemEnd;
        } catch {
          break;
        }
      }
      if (arrayClosed || items.length > 0) {
        result[key] = items;
        recoveredCount += items.length;
      }
      if (!arrayClosed) break;
    } else {
      const valEnd = scanJsonValueEnd(raw, i);
      if (valEnd === null) break;
      try {
        result[key] = JSON.parse(raw.slice(i, valEnd));
        recoveredCount += 1;
        i = valEnd;
      } catch {
        break;
      }
    }
  }

  return recoveredCount > 0 && Object.keys(result).length > 0 ? result : null;
}

async function resolveSliceDocData(
  schoolId: string,
  sliceName: string,
  docData: Record<string, any>
): Promise<Record<string, any>> {
  if (docData && docData.__chunked === true && Number(docData.chunkCount) > 0) {
    const count = Number(docData.chunkCount);
    const chunkSnaps = await Promise.all(
      Array.from({ length: count }, (_, idx) => getDoc(getSliceChunkDocRef(schoolId, sliceName, idx)))
    );
    let combined = '';
    for (let idx = 0; idx < chunkSnaps.length; idx++) {
      const snap = chunkSnaps[idx];
      if (!snap.exists()) {
        if (idx > 0 && combined) {
          const salvagedFromPrefix = salvageTruncatedJsonObject(combined);
          if (salvagedFromPrefix) {
            return {
              ...salvagedFromPrefix,
              updatedAt: docData.updatedAt,
              deviceId: docData.deviceId,
              __salvagedTruncated: true,
            };
          }
        }
        throw new Error(`Missing chunk ${idx + 1}/${count} for slice ${sliceName}`);
      }
      combined += snap.data()?.data || '';
    }
    if (!combined) {
      throw new Error(`Empty chunk payload for slice ${sliceName}`);
    }

    const firstChunkMeta = chunkSnaps[0]?.data();
    const firstChunkUpdatedAt = firstChunkMeta?.updatedAt;
    const expectedFromFirstChunk = Number(firstChunkMeta?.chunkCount || 0);
    let bestCandidate = combined;

    try {
      // If chunk 0 declares more chunks than mainDoc (e.g. an interrupted write left mainDoc stale),
      // fetch matching trailing chunks first to reconstruct 100% of the payload.
      if (expectedFromFirstChunk > count && expectedFromFirstChunk <= count + 25) {
        const extraSnaps = await Promise.all(
          Array.from({ length: expectedFromFirstChunk - count }, (_, offset) =>
            getDoc(getSliceChunkDocRef(schoolId, sliceName, count + offset))
          )
        );
        let extended = combined;
        let allMatched = true;
        for (const extraSnap of extraSnaps) {
          if (!extraSnap.exists()) {
            allMatched = false;
            break;
          }
          const extraData = extraSnap.data();
          if (firstChunkUpdatedAt && extraData?.updatedAt && extraData.updatedAt !== firstChunkUpdatedAt) {
            allMatched = false;
            break;
          }
          extended += extraData?.data || '';
        }
        if (allMatched) {
          bestCandidate = extended;
          const parsedExtended = JSON.parse(extended);
          return {
            ...parsedExtended,
            updatedAt: docData.updatedAt,
            deviceId: docData.deviceId,
          };
        }
      }

      const parsed = JSON.parse(combined);
      return {
        ...parsed,
        updatedAt: docData.updatedAt,
        deviceId: docData.deviceId,
      };
    } catch (parseErr) {
      // Stage 1: Probe sequential trailing chunks in case mainDoc.chunkCount fell behind actual written chunks
      let probeCombined = combined;
      for (let extraIdx = count; extraIdx < count + 10; extraIdx++) {
        try {
          const extraSnap = await getDoc(getSliceChunkDocRef(schoolId, sliceName, extraIdx));
          if (!extraSnap.exists()) break;
          const extraData = extraSnap.data();
          if (firstChunkUpdatedAt && extraData?.updatedAt && extraData.updatedAt !== firstChunkUpdatedAt) {
            break;
          }
          probeCombined += extraData?.data || '';
          bestCandidate = probeCombined;
          try {
            const parsedFull = JSON.parse(probeCombined);
            return {
              ...parsedFull,
              updatedAt: docData.updatedAt,
              deviceId: docData.deviceId,
            };
          } catch {
            // Continue probing remaining chunks
          }
        } catch {
          break;
        }
      }

      // Stage 2: Salvage all complete student/record objects from the truncated JSON prefix
      const salvaged = salvageTruncatedJsonObject(bestCandidate);
      if (salvaged) {
        console.warn(
          `[CloudSync] Salvaged truncated slice "${sliceName}" for ${schoolId} (${bestCandidate.length} chars)`
        );
        return {
          ...salvaged,
          updatedAt: docData.updatedAt,
          deviceId: docData.deviceId,
          __salvagedTruncated: true,
        };
      }
      throw parseErr;
    }
  }
  return docData;
}

export const CloudSyncService = {
  getActiveSaaSSchoolId(): string | null {
    return activeSaaSSchoolId;
  },

  async clearLocalTenantCacheAsync(): Promise<void> {
    await clearLocalTenantCacheAsync();
    emitTenantSwitched(null);
  },

  /**
   * Configures the active SaaS school tenant from server-verified token claims.
   * Automatically clears previous school's cached data from localStorage AND IndexedDB
   * whenever switching tenants or detecting any mismatched/unowned cache.
   */
  async setActiveSaaSTenant(
    schoolId: string | null,
    accessAllowed: boolean,
    options?: {
      prioritySlices?: SliceType[];
      backgroundRemainingPull?: boolean;
      priorityTimeoutMs?: number;
    }
  ): Promise<void> {
    if (syncTimeout) {
      clearTimeout(syncTimeout);
      syncTimeout = null;
    }
    if (activeCleanup) {
      activeCleanup();
      activeCleanup = null;
    }

    const prevSchoolId = safeGetLocalStorage(SAAS_ACTIVE_SCHOOL_KEY);
    const normalizedNew = schoolId ? schoolId.trim() : null;
    const cachedProfileSchoolId = getCachedProfileSchoolId();
    const idbOwner =
      typeof indexedDB !== 'undefined' ? await getIndexedDbOwnerSchool().catch(() => null) : null;
    const hasIdbMirrors =
      typeof indexedDB !== 'undefined' ? await hasAnyIndexedDbTenantMirror().catch(() => false) : false;

    const shouldWipeCache =
      !normalizedNew ||
      (prevSchoolId && prevSchoolId !== normalizedNew) ||
      (cachedProfileSchoolId && cachedProfileSchoolId !== normalizedNew) ||
      (idbOwner !== null && idbOwner !== normalizedNew) ||
      (!prevSchoolId && (hasAnyCachedTenantData() || hasIdbMirrors));

    if (shouldWipeCache) {
      await clearLocalTenantCacheAsync();
    }

    activeSaaSSchoolId = normalizedNew;
    saasAccessAllowed = Boolean(normalizedNew && accessAllowed);

    if (normalizedNew) {
      safeSetLocalStorage(SAAS_ACTIVE_SCHOOL_KEY, normalizedNew);
      if (typeof indexedDB !== 'undefined') {
        void setIndexedDbOwnerSchool(normalizedNew).catch(() => {});
      }
    } else {
      safeRemoveLocalStorage(SAAS_ACTIVE_SCHOOL_KEY);
      if (typeof indexedDB !== 'undefined') {
        void setIndexedDbOwnerSchool(null).catch(() => {});
      }
    }

    if (shouldWipeCache) {
      emitTenantSwitched(normalizedNew);
    }

    hasCompletedInitialPull = false;
    lastPullSucceeded = false;
    pulledSlices.clear();
    dirtySlices.clear();
    syncedSliceSignatures.clear();
    pendingDemoCleanupPush = false;
    notifyStatus({
      tenantId: normalizedNew || getDomainTenantId(),
      error: null,
      quotaExceeded: false,
    });

    if (saasAccessAllowed) {
      const priority = options?.prioritySlices;
      if (priority && priority.length > 0) {
        const priorityUnique = Array.from(new Set(priority));
        const remaining = ALL_SLICES.filter((s) => !priorityUnique.includes(s));
        const timeoutMs = options?.priorityTimeoutMs ?? 4000;
        const priorityPull = (async () => {
          const ok = await this.pullFromCloud(priorityUnique);
          if (
            priorityUnique.includes('notices') &&
            !safeGetLocalStorage('school_erp_sync_notices') &&
            remaining.includes('finance') &&
            !pulledSlices.has('finance')
          ) {
            await this.pullFromCloud(['finance']).catch(() => false);
          }
          return ok;
        })();

        await Promise.race([
          priorityPull.catch(() => false),
          new Promise<boolean>((resolve) => setTimeout(() => resolve(false), timeoutMs)),
        ]);

        if (activeSaaSSchoolId !== normalizedNew || !saasAccessAllowed) {
          return;
        }

        this.reinitialize({ skipInitialPull: true });

        if (options?.backgroundRemainingPull !== false && remaining.length > 0) {
          void (async () => {
            await priorityPull.catch(() => false);
            if (activeSaaSSchoolId !== normalizedNew || !saasAccessAllowed) return;
            const pendingRemaining = remaining.filter((s) => !pulledSlices.has(s));
            if (pendingRemaining.length > 0) {
              await this.pullFromCloud(pendingRemaining).catch(() => false);
            }
          })();
        }
      } else {
        await this.pullFromCloud();
        this.reinitialize({ skipInitialPull: true });
      }
    }
  },

  /**
   * Stops live sync listeners and clears in-memory auth tenant state WITHOUT wiping
   * localStorage/IndexedDB cache, so unsynced students survive page reloads until
   * either the same school re-authenticates or a different school logs in.
   */
  suspendTenantSession(): void {
    if (syncTimeout) {
      clearTimeout(syncTimeout);
      syncTimeout = null;
    }
    activeSaaSSchoolId = null;
    saasAccessAllowed = false;
    hasCompletedInitialPull = false;
    lastPullSucceeded = false;
    pulledSlices.clear();
    dirtySlices.clear();
    inFlightPushSlices.clear();
    slicePushQueues.clear();
    syncedSliceSignatures.clear();
    pendingDemoCleanupPush = false;
    if (activeCleanup) {
      activeCleanup();
      activeCleanup = null;
    }
    notifyStatus({
      isSyncing: false,
    });
  },

  hasUnsyncedLocalData(): boolean {
    const { unsyncedSlices } = getUnsyncedStatusFields();
    return unsyncedSlices.length > 0 || hasUnpushedStudentMeta();
  },

  shouldPreserveLocalCacheOnLogout(): boolean {
    if (this.hasUnsyncedLocalData()) return true;
    if (inFlightPushSlices.size > 0 || dirtySlices.size > 0) return true;
    if (activeSaaSSchoolId && getLocalStudentsCount() > 0 && !syncedSliceSignatures.has('students')) {
      return true;
    }
    return false;
  },

  markKeyModifiedLocally(key: string): void {
    if (applyingDepth > 0) return;
    const effectiveId = activeSaaSSchoolId ?? safeGetLocalStorage(SAAS_ACTIVE_SCHOOL_KEY);
    if (!effectiveId) return;
    const sliceName = KEY_TO_SLICE[key];
    if (key === 'school_erp_students') {
      recordLocalStudentsMutation(getLocalStudentsCount(), effectiveId);
      markSliceUnsynced(effectiveId, 'students', 'Pending cloud sync');
      notifyStatus({});
    } else if (sliceName) {
      dirtySlices.add(sliceName);
    }
  },

  clearTenantSession(): void {
    if (syncTimeout) {
      clearTimeout(syncTimeout);
      syncTimeout = null;
    }
    activeSaaSSchoolId = null;
    saasAccessAllowed = false;
    hasCompletedInitialPull = false;
    lastPullSucceeded = false;
    pulledSlices.clear();
    dirtySlices.clear();
    inFlightPushSlices.clear();
    slicePushQueues.clear();
    syncedSliceSignatures.clear();
    quotaCooldownUntil = 0;
    pendingDemoCleanupPush = false;
    safeRemoveLocalStorage(SAAS_ACTIVE_SCHOOL_KEY);
    clearLocalTenantCache();
    void clearTenantIndexedDbMirrors().catch(() => {});
    emitTenantSwitched(null);
    notifyStatus({
      isSyncing: false,
      error: null,
      quotaExceeded: false,
      unsyncedSlices: [],
      unsyncedStudentCount: 0,
    });
    if (activeCleanup) {
      activeCleanup();
      activeCleanup = null;
    }
  },

  getSlicePayload(keys: string[]): Record<string, any> {
    const payload: Record<string, any> = {};
    for (const key of keys) {
      const raw = safeGetLocalStorage(key);
      if (raw !== null) {
        try {
          payload[key] = JSON.parse(raw);
        } catch {
          payload[key] = raw;
        }
      }
    }
    return payload;
  },

  applySnapshotToLocal(
    data: Record<string, any>,
    serverTimestamp?: string,
    onDemoStripped?: () => void
  ): boolean {
    applyingDepth++;
    try {
      // Strict tenant isolation: never apply cloud data tagged for a different school
      const incomingSchoolId = typeof data?.schoolId === 'string' ? data.schoolId.trim() : '';
      if (incomingSchoolId && activeSaaSSchoolId && incomingSchoolId !== activeSaaSSchoolId) {
        console.warn(
          `[CloudSync] Blocked cross-tenant snapshot (${incomingSchoolId} !== ${activeSaaSSchoolId})`
        );
        return false;
      }
      let changed = false;
      let profileUpdated = false;
      let credsUpdated = false;
      let saturdayUpdated = false;
      let homeworkSubmissionsUpdated = false;
      let onlinePaymentsUpdated = false;
      let newlyArrivedPendingPayments: any[] = [];
      let strippedAnyDemo = false;

      let validExamIds = new Set<string>();
      const rawExamsCandidate = data['school_erp_exams'];
      if (Array.isArray(rawExamsCandidate)) {
        const examSanitized = sanitizeDemoArray('school_erp_exams', rawExamsCandidate);
        validExamIds = new Set(
          examSanitized.cleaned.map((e: any) => String(e?.id || '')).filter(Boolean)
        );
      } else {
        try {
          const localExamsRaw = safeGetLocalStorage('school_erp_exams');
          if (localExamsRaw) {
            const parsedLocalExams = JSON.parse(localExamsRaw);
            if (Array.isArray(parsedLocalExams)) {
              validExamIds = new Set(
                parsedLocalExams.map((e: any) => String(e?.id || '')).filter(Boolean)
              );
            }
          }
        } catch {}
      }

      for (const [key, value] of Object.entries(data)) {
        if (
          key === 'updatedAt' ||
          key === 'clientTimestamp' ||
          key === 'deviceId' ||
          key === 'tenantId' ||
          key === 'schoolId' ||
          key === 'domain' ||
          key === 'slice' ||
          key === '__chunked' ||
          key === '__salvagedTruncated' ||
          key === 'chunkCount' ||
          key === 'migratedFrom' ||
          key === 'migratedAt'
        ) {
          continue;
        }
        if (SYNCED_STORAGE_KEYS.includes(key) && value !== undefined) {
          const targetSlice = KEY_TO_SLICE[key];
          if (targetSlice && (inFlightPushSlices.has(targetSlice) || dirtySlices.has(targetSlice))) {
            continue;
          }
          // Do not overwrite dedicated online_payments slice with legacy finance copy once synced
          if (
            key === 'school_erp_online_payment_requests' &&
            data.slice === 'finance' &&
            safeGetLocalStorage('school_erp_sync_online_payments')
          ) {
            continue;
          }
          // Do not overwrite dedicated homework_submissions slice with legacy finance copy once synced
          if (
            key === 'school_erp_homework_submissions' &&
            data.slice === 'finance' &&
            safeGetLocalStorage('school_erp_sync_homework_submissions')
          ) {
            continue;
          }
          // Do not overwrite dedicated notices slice with legacy finance copy once synced or already populated
          if (
            key === 'school_erp_notices' &&
            data.slice === 'finance' &&
            (safeGetLocalStorage('school_erp_sync_notices') || safeGetLocalStorage('school_erp_notices') !== null)
          ) {
            continue;
          }

          let finalValue = value;
          if (Array.isArray(value) && PURGEABLE_DATA_KEYS.includes(key)) {
            const sanitized = sanitizeDemoArray(
              key,
              value,
              key === 'school_erp_exam_routines' ? validExamIds : undefined
            );
            finalValue = sanitized.cleaned;
            if (sanitized.changed) {
              strippedAnyDemo = true;
            }
          }
          if (key === 'school_erp_profile' && finalValue && typeof finalValue === 'object') {
            const incomingProfileId = typeof finalValue.id === 'string' ? finalValue.id.trim() : '';
            if (activeSaaSSchoolId && incomingProfileId === 'school_main') {
              // Document was fetched from this school's own isolated Firestore tenant path; normalize legacy id
              finalValue = { ...finalValue, id: activeSaaSSchoolId };
            } else if (isForeignSchoolProfile(finalValue, activeSaaSSchoolId)) {
              console.warn(
                `[CloudSync] Blocked foreign school_erp_profile write (${finalValue?.id} !== ${activeSaaSSchoolId})`
              );
              continue;
            }
          }
          const stringified = typeof finalValue === 'string' ? finalValue : JSON.stringify(finalValue);
          const current = safeGetLocalStorage(key);

          // If this slice has locally unsynced student records from an earlier failed cloud push
          // for the SAME school, merge cloud + local students instead of clobbering local admissions!
          let effectiveFinalValue = finalValue;
          let effectiveStringified = stringified;
          if (key === 'school_erp_students' && Array.isArray(finalValue)) {
            cacheStudentMediaEntries(finalValue);
            const activeMeta = readLocalStudentsMeta(activeSaaSSchoolId);
            const cloudTimeStr = serverTimestamp || (typeof data.updatedAt === 'string' ? data.updatedAt : '');
            if (current) {
              try {
                const rawLocalParsed = JSON.parse(current);
                if (Array.isArray(rawLocalParsed) && rawLocalParsed.length > 0) {
                  const hasExplicitUnsynced =
                    isSliceMarkedUnsynced('students') || hasUnpushedStudentMeta(activeSaaSSchoolId);
                  const localHasMoreThanStaleCloud =
                    rawLocalParsed.length > finalValue.length &&
                    (!activeMeta?.syncedAt || !cloudTimeStr || cloudTimeStr <= activeMeta.syncedAt);

                  if (hasExplicitUnsynced || localHasMoreThanStaleCloud) {
                    const localParsed = hydrateStudentsWithCachedMedia(rawLocalParsed);
                    const merged: any[] = [...localParsed];
                    const seenIds = new Set(
                      localParsed.map((st: any) => String(st?.id || '')).filter(Boolean)
                    );
                    const seenStudentIds = new Set(
                      localParsed.map((st: any) => String(st?.studentId || '')).filter(Boolean)
                    );
                    for (const cloudSt of finalValue) {
                      if (!cloudSt || typeof cloudSt !== 'object') continue;
                      const cId = String(cloudSt.id || '');
                      const cSid = String(cloudSt.studentId || '');
                      if ((cId && seenIds.has(cId)) || (cSid && seenStudentIds.has(cSid))) {
                        continue;
                      }
                      merged.push(cloudSt);
                      if (cId) seenIds.add(cId);
                      if (cSid) seenStudentIds.add(cSid);
                    }
                    effectiveFinalValue = merged;
                    dirtySlices.add('students');
                    markSliceUnsynced(activeSaaSSchoolId, 'students', 'Pending cloud sync');
                  } else if (activeSaaSSchoolId) {
                    recordLocalStudentsSynced(
                      activeSaaSSchoolId,
                      cloudTimeStr || new Date().toISOString(),
                      finalValue.length
                    );
                  }
                }
              } catch {}
            } else if (activeSaaSSchoolId) {
              recordLocalStudentsSynced(
                activeSaaSSchoolId,
                cloudTimeStr || new Date().toISOString(),
                finalValue.length
              );
            }
            effectiveStringified = slimStudentsForLocalStorage(effectiveFinalValue);
          }

          if (current !== effectiveStringified) {
            if (key === 'school_erp_online_payment_requests' && Array.isArray(effectiveFinalValue)) {
              let prevIds = new Set<string>();
              try {
                const prevParsed = current ? JSON.parse(current) : [];
                if (Array.isArray(prevParsed)) {
                  prevIds = new Set(prevParsed.map((r: any) => String(r?.id || '')).filter(Boolean));
                }
              } catch {}
              newlyArrivedPendingPayments = effectiveFinalValue.filter(
                (r: any) => r && r.status === 'pending' && r.id && !prevIds.has(String(r.id))
              );
              onlinePaymentsUpdated = true;
            }
            if (key === 'school_erp_homework_submissions') {
              homeworkSubmissionsUpdated = true;
            }
            safeSetLocalStorage(key, effectiveStringified);
            changed = true;
            if (key === 'school_erp_profile') profileUpdated = true;
            if (key === 'school_erp_super_admin_creds') credsUpdated = true;
            if (key === 'school_erp_saturday_off') saturdayUpdated = true;
          }
        }
      }

      if (strippedAnyDemo && onDemoStripped) {
        onDemoStripped();
      }

      const syncTime = serverTimestamp || new Date().toISOString();
      safeSetLocalStorage(LAST_SYNC_KEY, syncTime);
      notifyStatus({
        isSyncing: false,
        lastSyncedAt: syncTime,
        hasCloudData: true,
        tenantId: getDomainTenantId(),
        domain: typeof window !== 'undefined' ? window.location.hostname : 'localhost',
        error: null,
      });

      if (changed && typeof window !== 'undefined') {
        window.dispatchEvent(new CustomEvent('school_cloud_data_synced', { detail: { syncTime } }));
        if (homeworkSubmissionsUpdated) {
          try {
            const rawSubs = safeGetLocalStorage('school_erp_homework_submissions');
            const parsedSubs = rawSubs ? JSON.parse(rawSubs) : [];
            window.dispatchEvent(new CustomEvent('homework_submissions_updated', { detail: parsedSubs }));
          } catch {}
        }
        if (onlinePaymentsUpdated) {
          try {
            const rawOnline = safeGetLocalStorage('school_erp_online_payment_requests');
            const parsedOnline = rawOnline ? JSON.parse(rawOnline) : [];
            window.dispatchEvent(new CustomEvent('online_payments_updated', { detail: parsedOnline }));
            if (
              newlyArrivedPendingPayments.length > 0 &&
              (hasCompletedInitialPull || data.deviceId === 'server_online_payment')
            ) {
              const totalPending = Array.isArray(parsedOnline)
                ? parsedOnline.filter((r: any) => r?.status === 'pending').length
                : newlyArrivedPendingPayments.length;
              window.dispatchEvent(
                new CustomEvent('new_online_payment_notification', {
                  detail: {
                    newRequests: newlyArrivedPendingPayments,
                    totalPending,
                  },
                })
              );
            }
          } catch {}
        }
        if (profileUpdated) {
          try {
            const rawProfile = safeGetLocalStorage('school_erp_profile');
            const parsed = rawProfile ? JSON.parse(rawProfile) : null;
            if (parsed && (parsed.nameEn || parsed.nameBn)) {
              window.dispatchEvent(new CustomEvent('school_profile_updated', { detail: parsed }));
            }
          } catch {}
        }
        if (credsUpdated) {
          try {
            const rawCreds = safeGetLocalStorage('school_erp_super_admin_creds');
            const parsed = rawCreds ? JSON.parse(rawCreds) : null;
            window.dispatchEvent(new CustomEvent('super_admin_creds_updated', { detail: parsed }));
          } catch {}
        }
        if (saturdayUpdated) {
          try {
            const rawSat = safeGetLocalStorage('school_erp_saturday_off');
            window.dispatchEvent(
              new CustomEvent('saturday_off_toggled', { detail: { isSaturdayOff: rawSat === 'true' } })
            );
          } catch {}
        }
      }

      return changed;
    } finally {
      applyingDepth = Math.max(0, applyingDepth - 1);
    }
  },

  async pushSliceToCloud(sliceName: SliceType, force: boolean = true): Promise<boolean> {
    dirtySlices.delete(sliceName);
    if (dirtySlices.size === 0 && syncTimeout) {
      clearTimeout(syncTimeout);
      syncTimeout = null;
    }
    if (applyingDepth > 0) return false;

    const keys = DATA_SLICES[sliceName];
    const initialCheckPayload = this.getSlicePayload(keys);
    if (Object.keys(initialCheckPayload).length === 0) {
      return false;
    }

    const fallbackSchoolId = activeSaaSSchoolId ?? safeGetLocalStorage(SAAS_ACTIVE_SCHOOL_KEY);

    if (!auth.currentUser || !activeSaaSSchoolId || !saasAccessAllowed) {
      if (fallbackSchoolId) {
        markSliceUnsynced(fallbackSchoolId, sliceName, 'Cloud session inactive');
        notifyStatus({});
      }
      return false;
    }
    if (Date.now() < quotaCooldownUntil) {
      markSliceUnsynced(activeSaaSSchoolId, sliceName, 'Firestore daily write quota exceeded');
      notifyStatus({});
      return false;
    }

    const previousQueued = slicePushQueues.get(sliceName);
    let resolveTracked!: (val: boolean) => void;
    const trackedPromise = new Promise<boolean>((resolve) => {
      resolveTracked = resolve;
    });
    slicePushQueues.set(sliceName, trackedPromise);
    inFlightPushSlices.add(sliceName);
    inFlightPushPromises.add(trackedPromise);
    notifyStatus({ isSyncing: true });

    try {
      // Wait for any in-flight push of the SAME slice so chunk writes never interleave/corrupt
      if (previousQueued) {
        await previousQueued.catch(() => false);
      }
      if (!auth.currentUser || !activeSaaSSchoolId || !saasAccessAllowed) {
        markSliceUnsynced(fallbackSchoolId, sliceName, 'Cloud session interrupted before upload finished');
        notifyStatus({ isSyncing: false });
        return false;
      }
      if (Date.now() < quotaCooldownUntil) {
        markSliceUnsynced(activeSaaSSchoolId, sliceName, 'Firestore daily write quota exceeded');
        notifyStatus({ isSyncing: false });
        return false;
      }

      if (activePullPromise && !pulledSlices.has(sliceName)) {
        await activePullPromise.catch(() => false);
      }
      if ((!hasCompletedInitialPull || !lastPullSucceeded) && !pulledSlices.has(sliceName)) {
        if (!force) {
          markSliceUnsynced(activeSaaSSchoolId, sliceName, 'Awaiting initial cloud sync');
          notifyStatus({ isSyncing: false });
          return false;
        }
        // Capture latest local payload right before pre-push pull (never before previousQueued!)
        const localSnapshotBeforePrePushPull = this.getSlicePayload(keys);
        const pulled = await this.pullFromCloud([sliceName]);
        if (!pulled) {
          markSliceUnsynced(activeSaaSSchoolId, sliceName, currentStatus.error || 'Pre-push pull failed');
          notifyStatus({ isSyncing: false });
          return false;
        }
        for (const [k, v] of Object.entries(localSnapshotBeforePrePushPull)) {
          const serialized =
            k === 'school_erp_students' && Array.isArray(v)
              ? slimStudentsForLocalStorage(v)
              : typeof v === 'string'
              ? v
              : JSON.stringify(v);
          if (safeGetLocalStorage(k) !== serialized) {
            safeSetLocalStorage(k, serialized);
          }
        }
      }

      if (!activeSaaSSchoolId || !saasAccessAllowed) {
        markSliceUnsynced(fallbackSchoolId, sliceName, 'Cloud session interrupted before upload finished');
        notifyStatus({ isSyncing: false });
        return false;
      }

      const schoolId = activeSaaSSchoolId;
      if (hasCrossTabTenantMismatch(schoolId)) {
        const msg = 'Another school was opened in a different browser tab. Sync paused to protect data isolation.';
        console.warn(`[CloudSync] ${msg}`);
        notifyStatus({ isSyncing: false, error: msg });
        resolveTracked(false);
        return false;
      }
      let sliceData = this.getSlicePayload(keys);
      if (Object.keys(sliceData).length === 0) {
        return false;
      }
      if (
        sliceName === 'profile' &&
        isForeignSchoolProfile(sliceData.school_erp_profile, schoolId)
      ) {
        console.warn(
          `[CloudSync] Blocked cross-tenant profile push (${sliceData.school_erp_profile?.id} !== ${schoolId})`
        );
        notifyStatus({ isSyncing: false, error: 'Blocked cross-school profile upload.' });
        resolveTracked(false);
        return false;
      }

      const rawSig = computeSliceSignature(sliceData);
      if (syncedSliceSignatures.get(sliceName) === rawSig) {
        clearSliceUnsynced(schoolId, sliceName);
        if (sliceName === 'students') {
          recordLocalStudentsSynced(
            schoolId,
            currentStatus.lastSyncedAt || new Date().toISOString(),
            Array.isArray(sliceData.school_erp_students) ? sliceData.school_erp_students.length : 0
          );
        }
        notifyStatus({ isSyncing: false });
        resolveTracked(true);
        return true;
      }

      const timestamp = new Date().toISOString();
      const myDeviceId = getDeviceId();
      const domain = typeof window !== 'undefined' ? window.location.hostname : 'localhost';

      if (sliceName === 'students') {
        sliceData = await syncAndStripStudentMediaForCloud(schoolId, sliceData, { updatedAt: timestamp });
        const compactSig = computeSliceSignature(sliceData);
        if (syncedSliceSignatures.get(sliceName) === compactSig) {
          clearSliceUnsynced(schoolId, sliceName);
          recordLocalStudentsSynced(
            schoolId,
            timestamp,
            Array.isArray(sliceData.school_erp_students) ? sliceData.school_erp_students.length : 0
          );
          notifyStatus({ isSyncing: false });
          resolveTracked(true);
          return true;
        }
      }

      if (
        activeSaaSSchoolId !== schoolId ||
        !saasAccessAllowed ||
        hasCrossTabTenantMismatch(schoolId)
      ) {
        const msg = 'Active school changed before upload finished. Sync cancelled to protect data isolation.';
        console.warn(`[CloudSync] ${msg}`);
        notifyStatus({ isSyncing: false, error: msg });
        resolveTracked(false);
        return false;
      }

      const finalSignature = computeSliceSignature(sliceData);
      await writeSliceDocWithChunking(schoolId, sliceName, sliceData, {
        domain,
        deviceId: myDeviceId,
        updatedAt: timestamp,
        clientTimestamp: Date.now(),
      });

      syncedSliceSignatures.set(sliceName, finalSignature);
      clearSliceUnsynced(schoolId, sliceName);
      if (sliceName === 'students') {
        recordLocalStudentsSynced(
          schoolId,
          timestamp,
          Array.isArray(sliceData.school_erp_students) ? sliceData.school_erp_students.length : 0
        );
      }
      quotaCooldownUntil = 0;
      safeSetLocalStorage(`school_erp_sync_${sliceName}`, timestamp);
      safeSetLocalStorage(LAST_SYNC_KEY, timestamp);
      notifyStatus({
        isSyncing: false,
        lastSyncedAt: timestamp,
        hasCloudData: true,
        tenantId: schoolId,
        error: null,
        quotaExceeded: false,
      });
      resolveTracked(true);
      return true;
    } catch (err: any) {
      if (isFirestoreQuotaError(err)) {
        quotaCooldownUntil = Date.now() + 10 * 60 * 1000;
        if (syncTimeout) {
          clearTimeout(syncTimeout);
          syncTimeout = null;
        }
        dirtySlices.clear();
        const quotaMsg =
          'Firestore daily write quota exceeded. Sync paused until midnight Pacific or plan upgrade.';
        markSliceUnsynced(activeSaaSSchoolId ?? fallbackSchoolId, sliceName, quotaMsg);
        console.warn(`[CloudSync] ${quotaMsg} Upgrade URL: ${getFirestoreUpgradeUrl()}`);
        notifyStatus({
          isSyncing: false,
          quotaExceeded: true,
          error: quotaMsg,
        });
        resolveTracked(false);
        return false;
      }
      const errMsg = err?.message || `Cloud sync failed for ${sliceName}`;
      markSliceUnsynced(activeSaaSSchoolId ?? fallbackSchoolId, sliceName, errMsg);
      console.warn(`[CloudSync] pushSliceToCloud failed for ${activeSaaSSchoolId}/${sliceName}:`, err);
      notifyStatus({
        isSyncing: false,
        error: errMsg,
      });
      resolveTracked(false);
      return false;
    } finally {
      if (slicePushQueues.get(sliceName) === trackedPromise) {
        slicePushQueues.delete(sliceName);
      }
      inFlightPushSlices.delete(sliceName);
      inFlightPushPromises.delete(trackedPromise);
      resolveTracked(false);
      notifyStatus({ isSyncing: inFlightPushSlices.size > 0 || Boolean(activePullPromise) });
    }
  },

  async flushPendingPushes(timeoutMs: number = 10000): Promise<void> {
    if (syncTimeout) {
      clearTimeout(syncTimeout);
      syncTimeout = null;
    }
    const pendingDirty = new Set<SliceType>(dirtySlices);
    dirtySlices.clear();

    // Ensure unsynced/unpushed student edits are also flushed before logout
    if (
      auth.currentUser &&
      activeSaaSSchoolId &&
      saasAccessAllowed &&
      Date.now() >= quotaCooldownUntil &&
      (isSliceMarkedUnsynced('students', activeSaaSSchoolId) || hasUnpushedStudentMeta(activeSaaSSchoolId)) &&
      !inFlightPushSlices.has('students')
    ) {
      pendingDirty.add('students');
    }

    const newlyTriggered = Array.from(pendingDirty).map((sliceName) =>
      this.pushSliceToCloud(sliceName, true).catch(() => false)
    );
    const allPending = [...Array.from(inFlightPushPromises), ...newlyTriggered];
    if (allPending.length === 0) return;

    await Promise.race([
      Promise.allSettled(allPending),
      new Promise<void>((resolve) => setTimeout(resolve, timeoutMs)),
    ]);
  },

  async pushLocalToCloud(force: boolean = false): Promise<boolean> {
    if (applyingDepth > 0 && !force) return false;
    if (!auth.currentUser || !activeSaaSSchoolId || !saasAccessAllowed) {
      return false;
    }
    if (Date.now() < quotaCooldownUntil) {
      return false;
    }
    if (activePullPromise) {
      await activePullPromise.catch(() => false);
    }
    if (!hasCompletedInitialPull || !lastPullSucceeded) {
      if (!force) {
        return false;
      }
      const pulled = await this.pullFromCloud();
      if (!pulled) {
        return false;
      }
    }

    const schoolId = activeSaaSSchoolId;
    if (hasCrossTabTenantMismatch(schoolId)) {
      const msg = 'Another school was opened in a different browser tab. Sync paused to protect data isolation.';
      console.warn(`[CloudSync] ${msg}`);
      notifyStatus({ isSyncing: false, error: msg });
      return false;
    }
    notifyStatus({ isSyncing: true, error: null, tenantId: schoolId });
    try {
      const timestamp = new Date().toISOString();
      const myDeviceId = getDeviceId();
      const domain = typeof window !== 'undefined' ? window.location.hostname : 'localhost';

      const sliceEntries = Object.entries(DATA_SLICES) as [SliceType, string[]][];
      await Promise.all(
        sliceEntries.map(async ([sliceName, keys]) => {
          let sliceData = this.getSlicePayload(keys);
          if (Object.keys(sliceData).length === 0) {
            return;
          }
          if (
            sliceName === 'profile' &&
            isForeignSchoolProfile(sliceData.school_erp_profile, schoolId)
          ) {
            console.warn(
              `[CloudSync] Blocked cross-tenant profile push in pushLocalToCloud (${sliceData.school_erp_profile?.id} !== ${schoolId})`
            );
            return;
          }
          const rawSignature = computeSliceSignature(sliceData);
          if (syncedSliceSignatures.get(sliceName) === rawSignature) {
            clearSliceUnsynced(schoolId, sliceName);
            return;
          }
          if (sliceName === 'students') {
            sliceData = await syncAndStripStudentMediaForCloud(schoolId, sliceData, {
              updatedAt: timestamp,
            });
          }
          const signature = computeSliceSignature(sliceData);
          if (syncedSliceSignatures.get(sliceName) === signature) {
            clearSliceUnsynced(schoolId, sliceName);
            return;
          }
          if (
            activeSaaSSchoolId !== schoolId ||
            !saasAccessAllowed ||
            hasCrossTabTenantMismatch(schoolId)
          ) {
            console.warn(
              `[CloudSync] Active school changed during pushLocalToCloud for ${sliceName}; write blocked.`
            );
            return;
          }
          await writeSliceDocWithChunking(schoolId, sliceName, sliceData, {
            domain,
            deviceId: myDeviceId,
            updatedAt: timestamp,
            clientTimestamp: Date.now(),
          });
          syncedSliceSignatures.set(sliceName, signature);
          clearSliceUnsynced(schoolId, sliceName);
          if (sliceName === 'students') {
            recordLocalStudentsSynced(
              schoolId,
              timestamp,
              Array.isArray(sliceData.school_erp_students) ? sliceData.school_erp_students.length : 0
            );
          }
          dirtySlices.delete(sliceName);
          safeSetLocalStorage(`school_erp_sync_${sliceName}`, timestamp);
        })
      );

      quotaCooldownUntil = 0;
      safeSetLocalStorage(LAST_SYNC_KEY, timestamp);
      notifyStatus({
        isSyncing: false,
        lastSyncedAt: timestamp,
        hasCloudData: true,
        tenantId: schoolId,
        error: null,
        quotaExceeded: false,
      });
      return true;
    } catch (err: any) {
      if (isFirestoreQuotaError(err)) {
        quotaCooldownUntil = Date.now() + 10 * 60 * 1000;
        if (syncTimeout) {
          clearTimeout(syncTimeout);
          syncTimeout = null;
        }
        dirtySlices.clear();
        const quotaMsg =
          'Firestore daily write quota exceeded. Sync paused until midnight Pacific or plan upgrade.';
        console.warn(`[CloudSync] ${quotaMsg} Upgrade URL: ${getFirestoreUpgradeUrl()}`);
        notifyStatus({
          isSyncing: false,
          quotaExceeded: true,
          error: quotaMsg,
        });
        return false;
      }
      console.warn(`[CloudSync] Push to Firestore failed for ${schoolId}:`, err);
      notifyStatus({
        isSyncing: false,
        error: err?.message || 'Cloud sync upload failed',
      });
      return false;
    }
  },

  async pullFromCloud(targetSlices?: SliceType[]): Promise<boolean> {
    if (!auth.currentUser || !activeSaaSSchoolId || !saasAccessAllowed) {
      return false;
    }
    if (activePullPromise && !targetSlices) return activePullPromise;
    if (activePullPromise && targetSlices) {
      await activePullPromise.catch(() => false);
    }

    let runPull!: Promise<boolean>;
    runPull = (async () => {
      const schoolId = activeSaaSSchoolId!;
      notifyStatus({ isSyncing: true, error: null, tenantId: schoolId });
      try {
        let hasAnyCloudData = false;
        const sliceNames = (
          targetSlices && targetSlices.length > 0 ? targetSlices : ALL_SLICES
        ) as SliceType[];

        // Pull and resolve each slice independently via allSettled so an error in one slice
        // (e.g., finance) never prevents healthy slices (like students) from loading.
        const settledResults = await Promise.allSettled(
          sliceNames.map(async (sliceName) => {
            const docRef = getSliceDocRef(schoolId, sliceName);
            const snap = await getDoc(docRef);
            if (!snap.exists()) {
              return { sliceName, exists: false as const, rawCloudData: null, resolvedData: null };
            }
            const rawCloudData = snap.data();
            const resolvedData = await resolveSliceDocData(schoolId, sliceName, rawCloudData);
            return { sliceName, exists: true as const, rawCloudData, resolvedData };
          })
        );

        const failedSlices: { sliceName: SliceType; err: any }[] = [];

        settledResults.forEach((result, idx) => {
          const sliceName = sliceNames[idx];
          if (result.status === 'rejected') {
            failedSlices.push({ sliceName, err: result.reason });
            return;
          }

          const entry = result.value;
          pulledSlices.add(entry.sliceName);
          if (entry.exists && entry.resolvedData) {
            hasAnyCloudData = true;
            const wasSalvaged = Boolean(entry.resolvedData.__salvagedTruncated);
            this.applySnapshotToLocal(entry.resolvedData, entry.rawCloudData.updatedAt, () => {
              pendingDemoCleanupPush = true;
            });
            if (wasSalvaged) {
              markSliceUnsynced(
                schoolId,
                entry.sliceName,
                'Recovered from incomplete cloud snapshot; click Retry Sync to repair cloud backup'
              );
            } else if (!pendingDemoCleanupPush && !isSliceMarkedUnsynced(entry.sliceName, schoolId)) {
              recordPulledSliceSignature(entry.sliceName, entry.resolvedData);
            }
            if (entry.sliceName === 'students' && Array.isArray(entry.resolvedData.school_erp_students)) {
              void hydrateMissingStudentMediaFromCloud(
                schoolId,
                entry.resolvedData.school_erp_students
              ).catch(() => {});
            }
            safeSetLocalStorage(
              `school_erp_sync_${entry.sliceName}`,
              entry.rawCloudData.updatedAt || new Date().toISOString()
            );
          }
        });

        if (failedSlices.length > 0) {
          lastPullSucceeded = false;
          const anyQuota = failedSlices.some((f) => isFirestoreQuotaError(f.err));
          if (anyQuota) {
            quotaCooldownUntil = Date.now() + 10 * 60 * 1000;
          }
          const summaryMsg = anyQuota
            ? 'Firestore daily quota exceeded while loading data. Sync paused until midnight Pacific or plan upgrade.'
            : failedSlices
                .map((f) => `${f.sliceName}: ${f.err?.message || 'Could not load slice'}`)
                .join(' | ');
          console.warn(`[CloudSync] Partial/failed pull for ${schoolId}:`, summaryMsg);
          notifyStatus({
            isSyncing: false,
            hasCloudData: hasAnyCloudData || currentStatus.hasCloudData,
            tenantId: schoolId,
            quotaExceeded: anyQuota || currentStatus.quotaExceeded,
            error: summaryMsg,
          });
          return false;
        }

        const allSlicesCovered = ALL_SLICES.every((s) => pulledSlices.has(s));

        if (!hasAnyCloudData && allSlicesCovered) {
          purgeAllDemoDataFromLocalStorage();
          hasCompletedInitialPull = true;
          lastPullSucceeded = true;
          notifyStatus({ isSyncing: false, hasCloudData: false, tenantId: schoolId, error: null });
          return true;
        }

        if (allSlicesCovered) {
          const localPurgeRes = purgeAllDemoDataFromLocalStorage();
          hasCompletedInitialPull = true;
          lastPullSucceeded = true;

          if (pendingDemoCleanupPush || localPurgeRes.changed) {
            pendingDemoCleanupPush = false;
            void this.pushLocalToCloud(true).catch(() => {});
            if (typeof window !== 'undefined') {
              window.dispatchEvent(
                new CustomEvent('school_cloud_data_synced', { detail: { syncTime: new Date().toISOString() } })
              );
            }
          } else if (dirtySlices.has('students') && isSliceMarkedUnsynced('students', schoolId)) {
            dirtySlices.delete('students');
            void this.pushSliceToCloud('students', false).catch(() => {});
          }
        } else {
          if (
            (dirtySlices.has('students') || isSliceMarkedUnsynced('students', schoolId)) &&
            pulledSlices.has('students')
          ) {
            dirtySlices.delete('students');
            void this.pushSliceToCloud('students', false).catch(() => {});
          }
          notifyStatus({
            isSyncing: false,
            hasCloudData: hasAnyCloudData || currentStatus.hasCloudData,
            tenantId: schoolId,
            error: null,
          });
        }

        return true;
      } catch (err: any) {
        const isQuota = isFirestoreQuotaError(err);
        if (isQuota) {
          quotaCooldownUntil = Date.now() + 10 * 60 * 1000;
        }
        console.warn(`[CloudSync] Pull from Firestore failed for ${schoolId}:`, err);
        lastPullSucceeded = false;
        notifyStatus({
          isSyncing: false,
          quotaExceeded: isQuota || currentStatus.quotaExceeded,
          error: isQuota
            ? 'Firestore daily quota exceeded while loading data. Sync paused until midnight Pacific or plan upgrade.'
            : err?.message || 'Could not fetch from cloud database',
        });
        return false;
      } finally {
        if (activePullPromise === runPull) {
          activePullPromise = null;
        }
      }
    })();

    activePullPromise = runPull;
    return runPull;
  },

  async syncBidirectional(): Promise<boolean> {
    if (!auth.currentUser || !activeSaaSSchoolId || !saasAccessAllowed) {
      return false;
    }
    // Allow explicit user-triggered sync to test whether quota reset
    quotaCooldownUntil = 0;
    const pulled = await this.pullFromCloud();
    if (!pulled) {
      return false;
    }
    const pushed = await this.pushLocalToCloud(true);
    return pulled && pushed;
  },

  async setCustomWorkspaceId(workspaceId: string): Promise<void> {
    const trimmed = workspaceId.trim();
    if (trimmed) {
      safeSetLocalStorage(WORKSPACE_ID_KEY, trimmed);
    } else {
      safeRemoveLocalStorage(WORKSPACE_ID_KEY);
    }
    notifyStatus({ tenantId: getDomainTenantId() });
  },

  scheduleCloudSync(delayMs: number = 1500, changedKey?: string): void {
    if (applyingDepth > 0) return;
    if (!auth.currentUser || !activeSaaSSchoolId || !saasAccessAllowed) return;
    if (Date.now() < quotaCooldownUntil) return;

    const targetSlice = changedKey ? KEY_TO_SLICE[changedKey] : undefined;
    const isReadyForSync =
      (hasCompletedInitialPull && lastPullSucceeded) ||
      (targetSlice !== undefined && pulledSlices.has(targetSlice));
    if (!isReadyForSync) return;

    if (targetSlice) {
      dirtySlices.add(targetSlice);
    }
    if (dirtySlices.size === 0) {
      return;
    }

    if (syncTimeout) clearTimeout(syncTimeout);
    const effectiveDelay = Math.max(delayMs, 1500);
    syncTimeout = setTimeout(() => {
      syncTimeout = null;
      const toPush = Array.from(dirtySlices);
      dirtySlices.clear();
      toPush.forEach((sliceName) => {
        void this.pushSliceToCloud(sliceName, false).catch(() => {});
      });
    }, effectiveDelay);
  },

  reinitialize(options?: { skipInitialPull?: boolean }): () => void {
    if (activeCleanup) {
      activeCleanup();
      activeCleanup = null;
    }
    return this.initialize(options);
  },

  initialize(options?: { skipInitialPull?: boolean }): () => void {
    if (activeCleanup) {
      return activeCleanup;
    }

    if (!auth.currentUser || !activeSaaSSchoolId || !saasAccessAllowed) {
      return () => {};
    }

    const schoolId = activeSaaSSchoolId;
    const myDeviceId = getDeviceId();
    const unsubscribers: (() => void)[] = [];

    if (!options?.skipInitialPull) {
      this.pullFromCloud().catch(() => {});
    }

    const sliceNames = Object.keys(DATA_SLICES) as SliceType[];
    sliceNames.forEach((sliceName) => {
      try {
        const docRef = getSliceDocRef(schoolId, sliceName);
        const unsub = onSnapshot(
          docRef,
          async (snap: any) => {
            if (!snap.exists()) return;
            const data = snap.data();
            const cloudTime = data.updatedAt || '';
            const sliceSyncKey = `school_erp_sync_${sliceName}`;
            const lastSliceTime = safeGetLocalStorage(sliceSyncKey) || '';
            const incomingDeviceId = data.deviceId || '';

              if (incomingDeviceId !== myDeviceId && cloudTime && cloudTime !== lastSliceTime) {
                try {
                  const resolvedData = await resolveSliceDocData(schoolId, sliceName, data);
                  const wasSalvaged = Boolean(resolvedData.__salvagedTruncated);
                  this.applySnapshotToLocal(resolvedData, cloudTime);
                  if (wasSalvaged) {
                    markSliceUnsynced(
                      schoolId,
                      sliceName,
                      'Recovered from incomplete cloud snapshot; click Retry Sync to repair cloud backup'
                    );
                  } else {
                    recordPulledSliceSignature(sliceName, resolvedData);
                  }
                  if (sliceName === 'students' && Array.isArray(resolvedData.school_erp_students)) {
                    void hydrateMissingStudentMediaFromCloud(
                      schoolId,
                      resolvedData.school_erp_students
                    ).catch(() => {});
                  }
                  safeSetLocalStorage(sliceSyncKey, cloudTime);
                  hasCompletedInitialPull = true;
                  lastPullSucceeded = true;
                } catch (resolveErr) {
                  console.warn(`[CloudSync] Failed resolving snapshot for ${schoolId}/${sliceName}:`, resolveErr);
                }
              }
            },
            (err: any) => {
              console.warn(`[CloudSync] Real-time listener error for ${schoolId}/${sliceName}:`, err);
            }
          );
          unsubscribers.push(unsub);
        } catch (e) {
          console.warn(`[CloudSync] Could not set up onSnapshot listener for ${sliceName}:`, e);
        }
      });

    const throttledPull = () => {
      const now = Date.now();
      if (now - lastFocusPullTime > 120000) {
        lastFocusPullTime = now;
        this.pullFromCloud().catch(() => {});
      }
    };

    const handleOnline = () => {
      notifyStatus({ isOnline: true });
      this.pullFromCloud().catch(() => {});
    };
    const handleOffline = () => {
      notifyStatus({ isOnline: false });
    };
    const handleVisibilityChange = () => {
      if (typeof document !== 'undefined' && document.visibilityState === 'visible') {
        throttledPull();
      }
    };

    if (typeof window !== 'undefined') {
      window.addEventListener('online', handleOnline);
      window.addEventListener('offline', handleOffline);
      window.addEventListener('focus', throttledPull);
    }
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', handleVisibilityChange);
    }

    const cleanup = () => {
      unsubscribers.forEach((u) => u());
      if (typeof window !== 'undefined') {
        window.removeEventListener('online', handleOnline);
        window.removeEventListener('offline', handleOffline);
        window.removeEventListener('focus', throttledPull);
      }
      if (typeof document !== 'undefined') {
        document.removeEventListener('visibilitychange', handleVisibilityChange);
      }
      activeCleanup = null;
    };

    activeCleanup = cleanup;
    return cleanup;
  },
};
