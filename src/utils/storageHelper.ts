/**
 * Quota-safe storage manager, IndexedDB mirror, and client-side image compression.
 * Prevents QuotaExceededError and silent data loss in localStorage (5MB browser limit).
 */

const IDB_DB_NAME = 'smartschool_erp_idb_v1';
const IDB_STORE_NAME = 'kv';
const IDB_STUDENT_MEDIA_KEY = '__student_media_map__';
const IDB_OWNER_SCHOOL_KEY = '__cache_owner_school_id__';
const IDB_MIRROR_KEYS = new Set<string>([
  'school_erp_students',
  'school_erp_enquiries',
  'school_erp_attendance',
  'school_erp_marks',
  'school_erp_invoices',
  'school_erp_payments',
  'school_erp_homework_submissions',
]);

export interface StudentMediaRecord {
  photoUrl?: string;
  birthCertificateUrl?: string;
  fatherNidUrl?: string;
  motherNidUrl?: string;
  guardianNidUrl?: string;
  transferCertificateUrl?: string;
  documents?: any[];
  mediaSig?: string;
}

const studentMediaMemoryCache = new Map<string, StudentMediaRecord>();
let idbWriteChain: Promise<any> = Promise.resolve();
let activeHydrationPromise: Promise<string[]> | null = null;
let lastStorageQuotaWarning: { key: string; mode: 'session_fallback' | 'idb_only' | 'failed'; at: number } | null = null;

export function getLastStorageQuotaWarning() {
  return lastStorageQuotaWarning;
}

function emitStorageQuotaWarning(key: string, mode: 'session_fallback' | 'idb_only' | 'failed') {
  lastStorageQuotaWarning = { key, mode, at: Date.now() };
  if (typeof window !== 'undefined') {
    try {
      window.dispatchEvent(new CustomEvent('local_storage_quota_warning', { detail: lastStorageQuotaWarning }));
    } catch {}
  }
}

function openMirrorDb(): Promise<IDBDatabase | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return new Promise((resolve) => {
    try {
      const req = indexedDB.open(IDB_DB_NAME, 1);
      req.onupgradeneeded = () => {
        try {
          const db = req.result;
          if (!db.objectStoreNames.contains(IDB_STORE_NAME)) {
            db.createObjectStore(IDB_STORE_NAME);
          }
        } catch {}
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => resolve(null);
    } catch {
      resolve(null);
    }
  });
}

function idbSetMirror(key: string, value: string): Promise<boolean> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(false);
  const task = idbWriteChain.then(() =>
    openMirrorDb().then(
      (db) =>
        new Promise<boolean>((resolve) => {
          if (!db) {
            resolve(false);
            return;
          }
          try {
            const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
            tx.objectStore(IDB_STORE_NAME).put(value, key);
            tx.oncomplete = () => {
              try {
                db.close();
              } catch {}
              resolve(true);
            };
            tx.onerror = () => {
              try {
                db.close();
              } catch {}
              resolve(false);
            };
          } catch {
            try {
              db.close();
            } catch {}
            resolve(false);
          }
        })
    )
  );
  idbWriteChain = task.catch(() => false);
  return task;
}

function idbGetMirror(key: string): Promise<string | null> {
  if (typeof indexedDB === 'undefined') return Promise.resolve(null);
  return openMirrorDb().then(
    (db) =>
      new Promise((resolve) => {
        if (!db) {
          resolve(null);
          return;
        }
        try {
          const tx = db.transaction(IDB_STORE_NAME, 'readonly');
          const req = tx.objectStore(IDB_STORE_NAME).get(key);
          req.onsuccess = () => {
            const val = typeof req.result === 'string' ? req.result : null;
            try {
              db.close();
            } catch {}
            resolve(val);
          };
          req.onerror = () => {
            try {
              db.close();
            } catch {}
            resolve(null);
          };
        } catch {
          try {
            db.close();
          } catch {}
          resolve(null);
        }
      })
  );
}

function idbRemoveMirror(key: string): Promise<void> {
  if (typeof indexedDB === 'undefined') return Promise.resolve();
  const task = idbWriteChain.then(() =>
    openMirrorDb().then(
      (db) =>
        new Promise<void>((resolve) => {
          if (!db) {
            resolve();
            return;
          }
          try {
            const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
            tx.objectStore(IDB_STORE_NAME).delete(key);
            tx.oncomplete = () => {
              try {
                db.close();
              } catch {}
              resolve();
            };
            tx.onerror = () => {
              try {
                db.close();
              } catch {}
              resolve();
            };
          } catch {
            try {
              db.close();
            } catch {}
            resolve();
          }
        })
    )
  );
  idbWriteChain = task.catch(() => {});
  return task;
}

export async function getIndexedDbOwnerSchool(): Promise<string | null> {
  if (typeof indexedDB === 'undefined') return null;
  try {
    await idbWriteChain.catch(() => {});
    const val = await idbGetMirror(IDB_OWNER_SCHOOL_KEY);
    return val && val.trim() ? val.trim() : null;
  } catch {
    return null;
  }
}

export async function setIndexedDbOwnerSchool(schoolId: string | null): Promise<void> {
  if (typeof indexedDB === 'undefined') return;
  const clean = schoolId && schoolId.trim() ? schoolId.trim() : null;
  if (clean) {
    await idbSetMirror(IDB_OWNER_SCHOOL_KEY, clean);
  } else {
    await idbRemoveMirror(IDB_OWNER_SCHOOL_KEY);
  }
}

export async function hasAnyIndexedDbTenantMirror(): Promise<boolean> {
  if (typeof indexedDB === 'undefined') return false;
  try {
    await idbWriteChain.catch(() => {});
    for (const key of IDB_MIRROR_KEYS) {
      const val = await idbGetMirror(key);
      if (val && val !== '[]' && val !== '{}') return true;
    }
    const media = await idbGetMirror(IDB_STUDENT_MEDIA_KEY);
    if (media && media !== '{}') return true;
    return false;
  } catch {
    return false;
  }
}

export async function clearTenantIndexedDbMirrors(): Promise<void> {
  studentMediaMemoryCache.clear();
  memoryFallbackMap.clear();
  if (typeof indexedDB === 'undefined') return;
  const keysToClear = [...Array.from(IDB_MIRROR_KEYS), IDB_STUDENT_MEDIA_KEY, IDB_OWNER_SCHOOL_KEY];
  await Promise.all(keysToClear.map((k) => idbRemoveMirror(k)));
}

export function resetStorageMemoryFallback(): void {
  memoryFallbackMap.clear();
}

const ADMISSION_DOC_KEYS = [
  'birthCertificateUrl',
  'fatherNidUrl',
  'motherNidUrl',
  'guardianNidUrl',
  'transferCertificateUrl',
] as const;

function fingerprintStr(val: unknown): string {
  if (typeof val !== 'string' || !val) return '';
  const len = val.length;
  if (len <= 32) return `${len}:${val}`;
  return `${len}:${val.slice(0, 16)}:${val.slice(-16)}`;
}

export function computeStudentMediaSignature(student: any): string {
  if (!student || typeof student !== 'object') return '';
  const parts: string[] = [];
  if (typeof student.photoUrl === 'string' && student.photoUrl.startsWith('data:')) {
    parts.push(`p=${fingerprintStr(student.photoUrl)}`);
  }
  for (const docField of ADMISSION_DOC_KEYS) {
    const val = student[docField];
    if (typeof val === 'string' && val.startsWith('data:')) {
      parts.push(`${docField}=${fingerprintStr(val)}`);
    }
  }
  if (Array.isArray(student.documents)) {
    const docSigs = student.documents
      .map((d: any, idx: number) =>
        d && typeof d.fileUrl === 'string' && d.fileUrl.startsWith('data:')
          ? `${idx}:${fingerprintStr(d.fileUrl)}`
          : ''
      )
      .filter(Boolean);
    if (docSigs.length > 0) {
      parts.push(`docs=${docSigs.join(',')}`);
    }
  }
  return parts.join('|');
}

export function extractStudentMediaRecord(student: any): StudentMediaRecord | null {
  if (!student || typeof student !== 'object') return null;
  const sig = computeStudentMediaSignature(student);
  if (!sig) return null;

  const rec: StudentMediaRecord = { mediaSig: sig };
  if (typeof student.photoUrl === 'string' && student.photoUrl.startsWith('data:')) {
    rec.photoUrl = student.photoUrl;
  }
  for (const docField of ADMISSION_DOC_KEYS) {
    const val = student[docField];
    if (typeof val === 'string' && val.startsWith('data:')) {
      (rec as any)[docField] = val;
    }
  }
  if (Array.isArray(student.documents)) {
    const mediaDocs = student.documents.map((d: any) =>
      d && typeof d.fileUrl === 'string' && d.fileUrl.startsWith('data:')
        ? { id: d.id, name: d.name, type: d.type, fileUrl: d.fileUrl }
        : d
    );
    if (mediaDocs.some((d: any) => d && typeof d.fileUrl === 'string' && d.fileUrl.startsWith('data:'))) {
      rec.documents = mediaDocs;
    }
  }
  return rec;
}

function persistStudentMediaCacheToIdb(): void {
  if (typeof indexedDB === 'undefined') return;
  try {
    const serializedObj: Record<string, StudentMediaRecord> = {};
    studentMediaMemoryCache.forEach((val, key) => {
      serializedObj[key] = val;
    });
    void idbSetMirror(IDB_STUDENT_MEDIA_KEY, JSON.stringify(serializedObj));
  } catch {}
}

export function getCachedStudentMediaEntry(studentId: string): StudentMediaRecord | undefined {
  return studentMediaMemoryCache.get(String(studentId || ''));
}

export function setStudentMediaEntry(studentId: string, record: StudentMediaRecord | null): void {
  const id = String(studentId || '');
  if (!id) return;
  if (!record) {
    if (studentMediaMemoryCache.delete(id)) {
      persistStudentMediaCacheToIdb();
    }
    return;
  }
  const prev = studentMediaMemoryCache.get(id);
  if (prev?.mediaSig && record.mediaSig && prev.mediaSig === record.mediaSig) {
    return;
  }
  studentMediaMemoryCache.set(id, record);
  persistStudentMediaCacheToIdb();
}

export function removeStudentMediaEntry(studentId: string): void {
  const id = String(studentId || '');
  if (!id) return;
  if (studentMediaMemoryCache.delete(id)) {
    persistStudentMediaCacheToIdb();
  }
}

export function clearStudentMediaCache(): void {
  studentMediaMemoryCache.clear();
  idbRemoveMirror(IDB_STUDENT_MEDIA_KEY);
}

export function cacheStudentMediaEntries(students: any[]): void {
  if (!Array.isArray(students) || students.length === 0) return;
  let dirty = false;
  for (const s of students) {
    if (!s || typeof s !== 'object' || !s.id) continue;
    const rec = extractStudentMediaRecord(s);
    if (!rec) continue;
    const id = String(s.id);
    const prev = studentMediaMemoryCache.get(id);
    if (!prev || prev.mediaSig !== rec.mediaSig) {
      studentMediaMemoryCache.set(id, rec);
      dirty = true;
    }
  }
  if (dirty) {
    persistStudentMediaCacheToIdb();
  }
}

export function hydrateStudentsWithCachedMedia<T extends Record<string, any>>(students: T[]): T[] {
  if (!Array.isArray(students) || students.length === 0) return students;
  let anyChanged = false;
  const hydrated = students.map((s) => {
    if (!s || typeof s !== 'object' || !s.id) return s;
    const cached = studentMediaMemoryCache.get(String(s.id));
    if (!cached) {
      if ((s as any).__mediaOffloaded) {
        anyChanged = true;
        const copy: any = { ...s };
        delete copy.__mediaOffloaded;
        return copy;
      }
      return s;
    }

    const shouldRestore =
      Boolean((s as any).__mediaOffloaded) ||
      Boolean((s as any).__hasCloudMedia) ||
      (!s.photoUrl && Boolean(cached.photoUrl));

    if (!shouldRestore) return s;

    anyChanged = true;
    const copy: any = { ...s };
    delete copy.__mediaOffloaded;
    if (!copy.photoUrl && cached.photoUrl) {
      copy.photoUrl = cached.photoUrl;
    }
    for (const docField of ADMISSION_DOC_KEYS) {
      if (!copy[docField] && (cached as any)[docField]) {
        copy[docField] = (cached as any)[docField];
      }
    }
    if (Array.isArray(cached.documents) && cached.documents.length > 0) {
      if (!Array.isArray(copy.documents) || copy.documents.length === 0) {
        copy.documents = cached.documents;
      } else {
        copy.documents = copy.documents.map((d: any, idx: number) => {
          const cachedDoc = cached.documents?.[idx];
          if (d && !d.fileUrl && cachedDoc?.fileUrl) {
            return { ...d, fileUrl: cachedDoc.fileUrl };
          }
          return d;
        });
      }
    }
    if (!copy.mediaSig && cached.mediaSig) {
      copy.mediaSig = cached.mediaSig;
    }
    return copy as T;
  });

  return anyChanged ? hydrated : students;
}

const SLIM_STUDENTS_THRESHOLD_CHARS = 450_000;

export function stripMediaFieldsFromStudentObject(
  s: any,
  options?: { markCloudMedia?: boolean; markLocalOffloaded?: boolean; mediaSig?: string }
): any {
  if (!s || typeof s !== 'object') return s;
  const copy: any = { ...s };
  let strippedAny = false;

  if (typeof copy.photoUrl === 'string' && copy.photoUrl.startsWith('data:')) {
    copy.photoUrl = '';
    strippedAny = true;
  }
  for (const docField of ADMISSION_DOC_KEYS) {
    if (typeof copy[docField] === 'string' && copy[docField].startsWith('data:')) {
      copy[docField] = '';
      strippedAny = true;
    }
  }
  if (Array.isArray(copy.documents)) {
    copy.documents = copy.documents.map((d: any) => {
      if (d && typeof d.fileUrl === 'string' && d.fileUrl.startsWith('data:')) {
        strippedAny = true;
        return { ...d, fileUrl: '' };
      }
      return d;
    });
  }

  if (strippedAny || options?.markCloudMedia || options?.markLocalOffloaded) {
    if (options?.markLocalOffloaded) {
      copy.__mediaOffloaded = true;
    }
    if (options?.markCloudMedia) {
      copy.__hasCloudMedia = true;
      delete copy.__mediaOffloaded;
    }
    if (options?.mediaSig) {
      copy.mediaSig = options.mediaSig;
    }
  }
  return copy;
}

export function slimStudentsForLocalStorage(students: any[], forceOffload: boolean = false): string {
  if (!Array.isArray(students)) return JSON.stringify(students);
  cacheStudentMediaEntries(students);
  const raw = JSON.stringify(students);
  if (!forceOffload && raw.length <= SLIM_STUDENTS_THRESHOLD_CHARS) {
    return raw;
  }
  const slimmed = students.map((s) => {
    const sig = computeStudentMediaSignature(s) || s?.mediaSig || '';
    const hasMedia = Boolean(sig) || Boolean(s?.__hasCloudMedia) || Boolean(s?.__mediaOffloaded);
    if (!hasMedia) return s;
    return stripMediaFieldsFromStudentObject(s, {
      markLocalOffloaded: true,
      mediaSig: sig || undefined,
    });
  });
  return JSON.stringify(slimmed);
}

/**
 * Restores large mirrored datasets (such as 100+ students) and cached photos from IndexedDB
 * if browser localStorage/sessionStorage overflowed or lagged across tab reloads.
 */
export async function hydrateLargeStorageKeysFromIndexedDB(
  expectedSchoolId?: string | null
): Promise<string[]> {
  if (typeof indexedDB === 'undefined') return [];
  const normalizedExpected = expectedSchoolId ? expectedSchoolId.trim() : null;
  if (!normalizedExpected) {
    // Never hydrate unowned/cross-school IndexedDB mirrors before authentication verifies the schoolId
    return [];
  }
  if (activeHydrationPromise) return activeHydrationPromise;

  activeHydrationPromise = (async () => {
    const restored: string[] = [];

    // Strict tenant isolation guard: verify IndexedDB owner AND localStorage owner match expectedSchoolId
    const [idbOwner, hasMirrors] = await Promise.all([
      getIndexedDbOwnerSchool(),
      hasAnyIndexedDbTenantMirror(),
    ]);
    const localOwner = safeGetLocalStorage('school_erp_active_saas_school_id');
    const idbMismatch = idbOwner !== null && idbOwner !== normalizedExpected;
    const localMismatch = localOwner !== null && localOwner !== normalizedExpected;
    const unownedLegacyMirrors = idbOwner === null && hasMirrors && localOwner !== normalizedExpected;

    if (idbMismatch || localMismatch || unownedLegacyMirrors) {
      await clearTenantIndexedDbMirrors();
      return [];
    }

    // 1. Hydrate student media cache into memory first
    try {
      const rawMediaMap = await idbGetMirror(IDB_STUDENT_MEDIA_KEY);
      if (rawMediaMap) {
        const parsedMap = JSON.parse(rawMediaMap) as Record<string, StudentMediaRecord>;
        if (parsedMap && typeof parsedMap === 'object') {
          Object.entries(parsedMap).forEach(([studentId, rec]) => {
            if (rec && typeof rec === 'object' && !studentMediaMemoryCache.has(studentId)) {
              studentMediaMemoryCache.set(studentId, rec);
            }
          });
          restored.push(IDB_STUDENT_MEDIA_KEY);
        }
      }
    } catch {}

    let hasUnsyncedStudents = false;
    try {
      const unsyncedRaw = safeGetLocalStorage('school_erp_unsynced_slices');
      if (unsyncedRaw && unsyncedRaw.includes('"students"') && unsyncedRaw.includes(normalizedExpected)) {
        hasUnsyncedStudents = true;
      }
    } catch {}

    // 2. Hydrate large JSON keys if empty OR if unsynced IndexedDB mirror has more student records
    for (const key of IDB_MIRROR_KEYS) {
      try {
        const existing = safeGetLocalStorage(key);
        const existingEmpty =
          existing === null || existing === '' || existing === '[]' || existing === '{}';
        const mirrored = await idbGetMirror(key);
        if (!mirrored || mirrored === '[]' || mirrored === '{}') continue;

        let shouldRestore = existingEmpty;
        if (!shouldRestore && key === 'school_erp_students' && hasUnsyncedStudents && existing) {
          try {
            const existingArr = JSON.parse(existing);
            const mirroredArr = JSON.parse(mirrored);
            if (
              Array.isArray(existingArr) &&
              Array.isArray(mirroredArr) &&
              mirroredArr.length > existingArr.length
            ) {
              shouldRestore = true;
            }
          } catch {}
        }

        if (shouldRestore) {
          let payloadToWrite = mirrored;
          if (key === 'school_erp_students') {
            try {
              const parsed = JSON.parse(mirrored);
              if (Array.isArray(parsed)) {
                payloadToWrite = slimStudentsForLocalStorage(parsed, false);
              }
            } catch {}
          }
          const wrote = safeSetLocalStorage(key, payloadToWrite);
          if (wrote) {
            restored.push(key);
          }
        }
      } catch {}
    }

    return restored;
  })();

  try {
    return await activeHydrationPromise;
  } finally {
    activeHydrationPromise = null;
  }
}

function stripOversizedStudentMedia(students: any[], thresholdChars: number, includePhotos: boolean): { cleaned: any[]; modified: boolean } {
  let modified = false;
  const cleaned = students.map((s: any) => {
    if (!s || typeof s !== 'object') return s;
    let copy: any = null;
    const ensureCopy = () => {
      if (!copy) copy = { ...s };
      return copy;
    };

    if (
      includePhotos &&
      typeof s.photoUrl === 'string' &&
      s.photoUrl.startsWith('data:') &&
      s.photoUrl.length > thresholdChars
    ) {
      modified = true;
      ensureCopy().photoUrl = '';
    }

    for (const docField of ADMISSION_DOC_KEYS) {
      const val = s[docField];
      if (typeof val === 'string' && val.startsWith('data:') && val.length > thresholdChars) {
        modified = true;
        ensureCopy()[docField] = '';
      }
    }

    if (Array.isArray(s.documents)) {
      const nextDocs = s.documents.map((d: any) => {
        if (d && typeof d.fileUrl === 'string' && d.fileUrl.startsWith('data:') && d.fileUrl.length > thresholdChars) {
          modified = true;
          return { ...d, fileUrl: '' };
        }
        return d;
      });
      if (copy || modified) {
        ensureCopy().documents = nextDocs;
      }
    }

    return copy || s;
  });
  return { cleaned, modified };
}

export function cleanupOversizedLocalStorage(aggressive: boolean = false): void {
  try {
    const threshold = aggressive ? 10000 : 30000;

    // 1. Offload student base64 photos/documents into IndexedDB media cache (never drops student text records!)
    const rawStudents = localStorage.getItem('school_erp_students');
    if (rawStudents && rawStudents.length > (aggressive ? 120000 : 250000)) {
      try {
        const students = JSON.parse(rawStudents);
        if (Array.isArray(students)) {
          cacheStudentMediaEntries(students);
          if (rawStudents.length > 50000) {
            void idbSetMirror('school_erp_students', rawStudents);
          }
          const slimmedJson = slimStudentsForLocalStorage(students, true);
          if (slimmedJson.length < rawStudents.length) {
            localStorage.setItem('school_erp_students', slimmedJson);
          } else {
            const { cleaned, modified } = stripOversizedStudentMedia(students, threshold, true);
            if (modified) {
              localStorage.setItem('school_erp_students', JSON.stringify(cleaned));
            }
          }
        }
      } catch {}
    }

    // 2. Check enquiries with oversized photos
    const rawEnq = localStorage.getItem('school_erp_enquiries');
    if (rawEnq && rawEnq.length > 250000) {
      try {
        const enqs = JSON.parse(rawEnq);
        if (Array.isArray(enqs)) {
          let mod = false;
          const cleaned = enqs.map((e: any) => {
            if (e && e.photoUrl && typeof e.photoUrl === 'string' && e.photoUrl.startsWith('data:') && e.photoUrl.length > threshold) {
              mod = true;
              return { ...e, photoUrl: '' };
            }
            return e;
          });
          if (mod) {
            localStorage.setItem('school_erp_enquiries', JSON.stringify(cleaned));
          }
        }
      } catch {}
    }

    // 3. Trim homework submissions with giant images
    const rawSubs = localStorage.getItem('school_erp_homework_submissions');
    if (rawSubs && rawSubs.length > (aggressive ? 200000 : 400000)) {
      try {
        const subs = JSON.parse(rawSubs);
        if (Array.isArray(subs)) {
          const cleaned = subs.map((sub: any) => {
            if (Array.isArray(sub.imageUrls)) {
              return {
                ...sub,
                imageUrls: sub.imageUrls.filter((img: string) => typeof img === 'string' && img.length < (aggressive ? 25000 : 50000)),
              };
            }
            return sub;
          });
          localStorage.setItem('school_erp_homework_submissions', JSON.stringify(cleaned));
        }
      } catch {}
    }

    // 4. Trim audit logs to last 20
    const rawAudit = localStorage.getItem('school_erp_attendance_audit');
    if (rawAudit && rawAudit.length > 150000) {
      try {
        const logs = JSON.parse(rawAudit);
        if (Array.isArray(logs) && logs.length > 20) {
          localStorage.setItem('school_erp_attendance_audit', JSON.stringify(logs.slice(0, 20)));
        }
      } catch {}
    }

    // 5. Trim old messages
    const rawMsgs = localStorage.getItem('school_erp_website_messages');
    if (rawMsgs && rawMsgs.length > 150000) {
      try {
        const msgs = JSON.parse(rawMsgs);
        if (Array.isArray(msgs) && msgs.length > 20) {
          localStorage.setItem('school_erp_website_messages', JSON.stringify(msgs.slice(0, 20)));
        }
      } catch {}
    }
  } catch (err) {
    console.warn('cleanupOversizedLocalStorage warning:', err);
  }
}

const memoryFallbackMap = new Map<string, string>();

export function safeSetLocalStorage(key: string, value: string): boolean {
  if (IDB_MIRROR_KEYS.has(key) || value.length > 50000) {
    void idbSetMirror(key, value);
  }

  try {
    localStorage.setItem(key, value);
    memoryFallbackMap.delete(key);
    try {
      sessionStorage.removeItem(key);
    } catch {}
    return true;
  } catch (e: any) {
    console.warn(`localStorage.setItem failed for key "${key}", running quota cleanup:`, e);
    try {
      cleanupOversizedLocalStorage(false);
      localStorage.setItem(key, value);
      memoryFallbackMap.delete(key);
      try {
        sessionStorage.removeItem(key);
      } catch {}
      return true;
    } catch {
      try {
        cleanupOversizedLocalStorage(true);
        localStorage.setItem(key, value);
        memoryFallbackMap.delete(key);
        try {
          sessionStorage.removeItem(key);
        } catch {}
        return true;
      } catch (e2) {
        console.warn(`localStorage quota still exceeded for "${key}", trying sessionStorage:`, e2);
        try {
          sessionStorage.setItem(key, value);
          memoryFallbackMap.delete(key);
          try {
            localStorage.removeItem(key);
          } catch {}
          emitStorageQuotaWarning(key, 'session_fallback');
          return true;
        } catch {
          if (typeof indexedDB !== 'undefined' && (IDB_MIRROR_KEYS.has(key) || value.length > 50000)) {
            memoryFallbackMap.set(key, value);
            emitStorageQuotaWarning(key, 'idb_only');
            return true;
          }
          emitStorageQuotaWarning(key, 'failed');
        }
        return false;
      }
    }
  }
}

export function safeGetLocalStorage(key: string): string | null {
  if (memoryFallbackMap.has(key)) {
    return memoryFallbackMap.get(key) ?? null;
  }
  try {
    const val = localStorage.getItem(key);
    if (val !== null) return val;
    return sessionStorage.getItem(key);
  } catch {
    try {
      return sessionStorage.getItem(key);
    } catch {
      return null;
    }
  }
}

export function safeRemoveLocalStorage(key: string): void {
  memoryFallbackMap.delete(key);
  try {
    localStorage.removeItem(key);
  } catch {}
  try {
    sessionStorage.removeItem(key);
  } catch {}
  idbRemoveMirror(key);
}

/**
 * Compresses an image file or data URL to compact JPEG (default <= 24KB for student passport photos)
 */
export async function compressImageToPassportSize(
  imageSource: string | File,
  maxWidth = 240,
  maxHeight = 300,
  quality = 0.72,
  maxLength?: number
): Promise<string> {
  const targetMaxLength = maxLength ?? (maxWidth > 400 ? 48000 : 24000);
  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        let width = img.width;
        let height = img.height;

        if (width > height) {
          if (width > maxWidth) {
            height = Math.round((height * maxWidth) / width);
            width = maxWidth;
          }
        } else {
          if (height > maxHeight) {
            width = Math.round((width * maxHeight) / height);
            height = maxHeight;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(typeof imageSource === 'string' ? imageSource : '');
          return;
        }

        ctx.drawImage(img, 0, 0, width, height);
        let q = quality;
        let compressed = canvas.toDataURL('image/jpeg', q);
        while (compressed.length > targetMaxLength && q > 0.34) {
          q = Math.max(0.32, q - 0.12);
          compressed = canvas.toDataURL('image/jpeg', q);
        }
        if (compressed.length > targetMaxLength) {
          const smallCanvas = document.createElement('canvas');
          smallCanvas.width = Math.max(120, Math.round(width * 0.72));
          smallCanvas.height = Math.max(140, Math.round(height * 0.72));
          const sCtx = smallCanvas.getContext('2d');
          if (sCtx) {
            sCtx.drawImage(canvas, 0, 0, smallCanvas.width, smallCanvas.height);
            compressed = smallCanvas.toDataURL('image/jpeg', 0.52);
          }
        }
        resolve(compressed);
      };

      img.onerror = () => {
        resolve(typeof imageSource === 'string' ? imageSource : '');
      };

      if (typeof imageSource === 'string') {
        img.src = imageSource;
      } else {
        const reader = new FileReader();
        reader.onload = (e) => {
          img.src = e.target?.result as string;
        };
        reader.readAsDataURL(imageSource);
      }
    } catch {
      resolve(typeof imageSource === 'string' ? imageSource : '');
    }
  });
}

/**
 * Converts near-white paper backgrounds into clean transparency for scanned/photographed
 * signatures while leaving already-transparent PNGs and dark ink strokes crisp.
 */
export function removeLightBackgroundFromRgba(
  data: Uint8ClampedArray,
  width: number,
  height: number
): boolean {
  if (!data || data.length < 4 || width <= 0 || height <= 0) return false;

  const samplePoints = [
    0,
    (width - 1) * 4,
    ((height - 1) * width) * 4,
    ((height - 1) * width + (width - 1)) * 4,
  ];

  // If any corner already has transparency, respect the existing transparent PNG alpha
  const hasTransparentCorner = samplePoints.some((idx) => (data[idx + 3] ?? 255) < 230);
  if (hasTransparentCorner) return false;

  // Only strip background if corners look opaque & near-white (e.g. photo/scan on paper)
  const hasLightOpaqueCorner = samplePoints.some((idx) => {
    const r = data[idx] ?? 0;
    const g = data[idx + 1] ?? 0;
    const b = data[idx + 2] ?? 0;
    const a = data[idx + 3] ?? 0;
    return a >= 230 && r >= 200 && g >= 200 && b >= 200;
  });

  if (!hasLightOpaqueCorner) return false;

  for (let i = 0; i < data.length; i += 4) {
    const a = data[i + 3];
    if (a === 0) continue;
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];
    const minChannel = Math.min(r, g, b);
    const maxChannel = Math.max(r, g, b);
    const spread = maxChannel - minChannel;

    // Low-saturation bright pixels belong to paper background
    if (minChannel >= 218 && spread <= 42) {
      data[i + 3] = 0;
    } else if (minChannel >= 180 && spread <= 45) {
      // Smooth anti-aliased edge feathering between ink and paper
      const ratio = (218 - minChannel) / (218 - 180);
      data[i + 3] = Math.round(a * Math.max(0, Math.min(1, ratio)));
    }
  }
  return true;
}

/**
 * Compresses a signature image into a compact transparent PNG data URL (< 40KB typical).
 */
export async function compressSignatureImage(
  imageSource: string | File,
  options?: { maxWidth?: number; maxHeight?: number; autoTransparentBg?: boolean }
): Promise<string> {
  const maxWidth = options?.maxWidth ?? 420;
  const maxHeight = options?.maxHeight ?? 140;
  const autoTransparentBg = options?.autoTransparentBg ?? true;

  return new Promise((resolve) => {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        let width = img.width || maxWidth;
        let height = img.height || maxHeight;

        const scale = Math.min(1, maxWidth / width, maxHeight / height);
        width = Math.max(1, Math.round(width * scale));
        height = Math.max(1, Math.round(height * scale));

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(typeof imageSource === 'string' ? imageSource : '');
          return;
        }

        ctx.clearRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        if (autoTransparentBg) {
          try {
            const imgData = ctx.getImageData(0, 0, width, height);
            if (removeLightBackgroundFromRgba(imgData.data, width, height)) {
              ctx.putImageData(imgData, 0, 0);
            }
          } catch {
            // Ignore CORS tainted canvas errors and return drawn canvas
          }
        }

        resolve(canvas.toDataURL('image/png'));
      };

      img.onerror = () => {
        resolve(typeof imageSource === 'string' ? imageSource : '');
      };

      if (typeof imageSource === 'string') {
        img.src = imageSource;
      } else {
        const reader = new FileReader();
        reader.onload = (e) => {
          img.src = e.target?.result as string;
        };
        reader.readAsDataURL(imageSource);
      }
    } catch {
      resolve(typeof imageSource === 'string' ? imageSource : '');
    }
  });
}

/**
 * Compresses an uploaded screenshot or problem photo for Support Team chat.
 * Targets max 1080px dimension and ~60-180KB JPEG so up to 3 images fit safely in Firestore.
 */
export async function compressSupportScreenshot(
  imageSource: string | File,
  maxDimension = 1080
): Promise<string> {
  return new Promise((resolve, reject) => {
    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => {
        let width = img.width || maxDimension;
        let height = img.height || maxDimension;

        if (width > maxDimension || height > maxDimension) {
          if (width >= height) {
            height = Math.max(1, Math.round((height * maxDimension) / width));
            width = maxDimension;
          } else {
            width = Math.max(1, Math.round((width * maxDimension) / height));
            height = maxDimension;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('Canvas context unavailable'));
          return;
        }
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, width, height);
        ctx.drawImage(img, 0, 0, width, height);

        let compressed = canvas.toDataURL('image/jpeg', 0.74);
        if (compressed.length > 260_000) {
          compressed = canvas.toDataURL('image/jpeg', 0.56);
        }
        if (compressed.length > 420_000) {
          const smallCanvas = document.createElement('canvas');
          smallCanvas.width = Math.max(1, Math.round(width * 0.7));
          smallCanvas.height = Math.max(1, Math.round(height * 0.7));
          const sCtx = smallCanvas.getContext('2d');
          if (sCtx) {
            sCtx.fillStyle = '#ffffff';
            sCtx.fillRect(0, 0, smallCanvas.width, smallCanvas.height);
            sCtx.drawImage(canvas, 0, 0, smallCanvas.width, smallCanvas.height);
            compressed = smallCanvas.toDataURL('image/jpeg', 0.55);
          }
        }
        resolve(compressed);
      };

      img.onerror = () => {
        reject(new Error('Could not read selected image file.'));
      };

      if (typeof imageSource === 'string') {
        img.src = imageSource;
      } else {
        const reader = new FileReader();
        reader.onload = (e) => {
          img.src = (e.target?.result as string) || '';
        };
        reader.onerror = () => reject(new Error('Failed to read image file.'));
        reader.readAsDataURL(imageSource);
      }
    } catch (err) {
      reject(err);
    }
  });
}
