import { describe, it, expect, beforeEach, vi } from 'vitest';

const mockLocalMap: Record<string, string> = {};
const mockSessionMap: Record<string, string> = {};

Object.defineProperty(globalThis, 'localStorage', {
  value: {
    getItem: (k: string) => (k in mockLocalMap ? mockLocalMap[k] : null),
    setItem: (k: string, v: string) => {
      mockLocalMap[k] = String(v);
    },
    removeItem: (k: string) => {
      delete mockLocalMap[k];
    },
    clear: () => {
      Object.keys(mockLocalMap).forEach((k) => delete mockLocalMap[k]);
    },
    key: (i: number) => Object.keys(mockLocalMap)[i] ?? null,
    get length() {
      return Object.keys(mockLocalMap).length;
    },
  },
  configurable: true,
});

Object.defineProperty(globalThis, 'sessionStorage', {
  value: {
    getItem: (k: string) => (k in mockSessionMap ? mockSessionMap[k] : null),
    setItem: (k: string, v: string) => {
      mockSessionMap[k] = String(v);
    },
    removeItem: (k: string) => {
      delete mockSessionMap[k];
    },
    clear: () => {
      Object.keys(mockSessionMap).forEach((k) => delete mockSessionMap[k]);
    },
    key: (i: number) => Object.keys(mockSessionMap)[i] ?? null,
    get length() {
      return Object.keys(mockSessionMap).length;
    },
  },
  configurable: true,
});

const mockState = vi.hoisted(() => {
  const docs = new Map<string, any>();
  const state = {
    firestoreDocs: docs,
    simulatedGetDocError: null as Error | null,
    setDocSpy: vi.fn(async (ref: { path: string }, data: any) => {
      docs.set(ref.path, data);
    }),
  };
  return state;
});

vi.mock('../../services/firebase', () => ({
  db: {},
  auth: {
    currentUser: { uid: 'admin_uid_1', email: 'admin@dmc.com' },
  },
}));

vi.mock('firebase/firestore', () => ({
  doc: vi.fn((_db: any, ...segments: string[]) => ({ path: segments.join('/') })),
  collection: vi.fn((_db: any, ...segments: string[]) => ({ path: segments.join('/') })),
  query: vi.fn((colRef: any) => colRef),
  limit: vi.fn(() => ({})),
  getDoc: vi.fn(async (ref: { path: string }) => {
    if (mockState.simulatedGetDocError) {
      throw mockState.simulatedGetDocError;
    }
    const data = mockState.firestoreDocs.get(ref.path);
    return {
      exists: () => data !== undefined,
      data: () => data,
    };
  }),
  getDocs: vi.fn(async (colRef: { path: string }) => {
    if (mockState.simulatedGetDocError) {
      throw mockState.simulatedGetDocError;
    }
    const prefix = `${colRef.path}/`;
    const matched: any[] = [];
    mockState.firestoreDocs.forEach((val, key) => {
      if (key.startsWith(prefix)) {
        matched.push({ id: key.slice(prefix.length), data: () => val });
      }
    });
    return {
      forEach: (cb: (d: any) => void) => matched.forEach(cb),
    };
  }),
  setDoc: mockState.setDocSpy,
  onSnapshot: vi.fn(() => () => {}),
}));

import {
  CloudSyncService,
  getSyncStatus,
  getUtf8ByteLength,
  salvageTruncatedJsonObject,
} from '../../services/cloudSync';

describe('CloudSyncService safety against empty-cache overwrites', () => {
  beforeEach(() => {
    mockState.firestoreDocs.clear();
    mockState.simulatedGetDocError = null;
    Object.keys(mockLocalMap).forEach((k) => delete mockLocalMap[k]);
    Object.keys(mockSessionMap).forEach((k) => delete mockSessionMap[k]);
    mockState.setDocSpy.mockClear();
    CloudSyncService.clearTenantSession();
  });

  it('aborts syncBidirectional and refuses to overwrite Firestore when pullFromCloud fails', async () => {
    // Firestore holds existing admitted students
    mockState.firestoreDocs.set('schools/SCH001/slices/students', {
      school_erp_students: [{ id: 'std_1', nameEn: 'Mahid Yafee', roll: '01' }],
      school_erp_enquiries: [],
      updatedAt: '2026-11-16T10:00:00.000Z',
    });

    // Simulate network failure on first tenant activation pull
    mockState.simulatedGetDocError = new Error('Simulated offline Firestore error');
    await CloudSyncService.setActiveSaaSTenant('SCH001', true);
    expect(mockState.setDocSpy).not.toHaveBeenCalled();

    // Calling syncBidirectional while pull still fails must return false and NEVER push
    const syncResult = await CloudSyncService.syncBidirectional();
    expect(syncResult).toBe(false);
    expect(mockState.setDocSpy).not.toHaveBeenCalled();
    expect(mockState.firestoreDocs.get('schools/SCH001/slices/students').school_erp_students).toHaveLength(1);
  });

  it('marks pullFromCloud as failed if a chunked slice is missing a chunk, preventing destructive overwrites', async () => {
    mockState.firestoreDocs.set('schools/SCH001/slices/students', {
      __chunked: true,
      chunkCount: 2,
      updatedAt: '2026-11-16T10:00:00.000Z',
    });
    // Missing chunk 1!
    mockState.firestoreDocs.set('schools/SCH001/slices/students__c0', { data: '{"school_erp_students":' });

    await CloudSyncService.setActiveSaaSTenant('SCH001', true);
    expect(mockState.setDocSpy).not.toHaveBeenCalled();
    expect(mockLocalMap['school_erp_students']).toBeUndefined();
  });

  it('pulls existing students intact and skips pushing unpopulated slices during pushLocalToCloud', async () => {
    mockState.firestoreDocs.set('schools/SCH001/slices/students', {
      school_erp_students: [
        { id: 'std_1', studentId: 'SCH001-S-2026-1001', nameEn: 'Mahid Yafee', roll: '01', className: 'Class 10' },
        { id: 'std_2', studentId: 'SCH001-S-2026-1002', nameEn: 'Hiya Akhter', roll: '02', className: 'Class 10' },
      ],
      school_erp_enquiries: [],
      updatedAt: '2026-11-16T10:00:00.000Z',
    });

    await CloudSyncService.setActiveSaaSTenant('SCH001', true);
    const pulledStudents = JSON.parse(mockLocalMap['school_erp_students'] || '[]');
    expect(pulledStudents).toHaveLength(2);
    expect(pulledStudents.map((s: any) => s.nameEn)).toEqual(['Mahid Yafee', 'Hiya Akhter']);

    // Even if syncBidirectional runs when other slices aren't in localStorage, students remain intact
    // and unpopulated slices are NOT written as empty {} docs.
    const ok = await CloudSyncService.syncBidirectional();
    expect(ok).toBe(true);
    expect(mockState.firestoreDocs.get('schools/SCH001/slices/students').school_erp_students).toHaveLength(2);
    expect(mockState.firestoreDocs.get('schools/SCH001/slices/online_payments')).toBeUndefined();
  });

  it('hydrates prioritySlices immediately and pulls remaining slices in background', async () => {
    mockState.firestoreDocs.set('schools/SCH001/slices/profile', {
      school_erp_profile: { id: 'SCH001', nameEn: 'Dhakas School' },
      updatedAt: '2026-11-16T10:00:00.000Z',
    });
    mockState.firestoreDocs.set('schools/SCH001/slices/staff', {
      school_erp_staff: [{ id: 'st_100', nameEn: 'Amzad Hossain' }],
      updatedAt: '2026-11-16T10:00:00.000Z',
    });
    mockState.firestoreDocs.set('schools/SCH001/slices/students', {
      school_erp_students: [{ id: 'std_1', nameEn: 'Mahid Yafee', roll: '01' }],
      updatedAt: '2026-11-16T10:00:00.000Z',
    });

    await CloudSyncService.setActiveSaaSTenant('SCH001', true, {
      prioritySlices: ['profile', 'staff'],
      backgroundRemainingPull: true,
    });

    // Priority slices are already in localStorage right when setActiveSaaSTenant resolves
    expect(JSON.parse(mockLocalMap['school_erp_profile'] || '{}').nameEn).toBe('Dhakas School');
    expect(JSON.parse(mockLocalMap['school_erp_staff'] || '[]')).toHaveLength(1);

    // Background pull completes remaining slices
    await new Promise((r) => setTimeout(r, 30));
    expect(JSON.parse(mockLocalMap['school_erp_students'] || '[]')).toHaveLength(1);
  });

  it('skips redundant Firestore writes when slice payload signature is unchanged', async () => {
    mockState.firestoreDocs.set('schools/SCH001/slices/students', {
      school_erp_students: [{ id: 'std_1', nameEn: 'Mahid Yafee', roll: '01' }],
      updatedAt: '2026-11-16T10:00:00.000Z',
    });

    await CloudSyncService.setActiveSaaSTenant('SCH001', true);
    mockState.setDocSpy.mockClear();

    // Pushing unchanged students slice should be a no-op (0 Firestore writes)
    const ok = await CloudSyncService.pushSliceToCloud('students', true);
    expect(ok).toBe(true);
    expect(mockState.setDocSpy).not.toHaveBeenCalled();

    // Mutating students in localStorage triggers exactly 1 slice write, and a second call skips again
    mockLocalMap['school_erp_students'] = JSON.stringify([
      { id: 'std_1', nameEn: 'Mahid Yafee', roll: '01' },
      { id: 'std_2', nameEn: 'Old Alumni Student', roll: '02', session: '2022', status: 'graduated' },
    ]);
    const pushedChanged = await CloudSyncService.pushSliceToCloud('students', true);
    expect(pushedChanged).toBe(true);
    expect(mockState.setDocSpy).toHaveBeenCalledTimes(1);
    expect(mockState.setDocSpy.mock.calls[0][0].path).toBe('schools/SCH001/slices/students');

    mockState.setDocSpy.mockClear();
    const pushedAgain = await CloudSyncService.pushSliceToCloud('students', true);
    expect(pushedAgain).toBe(true);
    expect(mockState.setDocSpy).not.toHaveBeenCalled();
  });

  it('only pushes the targeted dirty slice when scheduleCloudSync is called with a storage key', async () => {
    vi.useFakeTimers();
    try {
      mockState.firestoreDocs.set('schools/SCH001/slices/profile', {
        school_erp_profile: { id: 'SCH001', nameEn: 'Dhakas School' },
        updatedAt: '2026-11-16T10:00:00.000Z',
      });
      await CloudSyncService.setActiveSaaSTenant('SCH001', true);
      mockState.setDocSpy.mockClear();

      mockLocalMap['school_erp_subjects'] = JSON.stringify([{ id: 'sub_1', nameEn: 'Bangla' }]);
      mockLocalMap['school_erp_students'] = JSON.stringify([{ id: 'std_1', nameEn: 'Student 1' }]);

      CloudSyncService.scheduleCloudSync(1500, 'school_erp_subjects');
      await vi.advanceTimersByTimeAsync(1600);

      expect(mockState.setDocSpy).toHaveBeenCalledTimes(1);
      expect(mockState.setDocSpy.mock.calls[0][0].path).toBe('schools/SCH001/slices/academics');
    } finally {
      vi.useRealTimers();
    }
  });

  it('activates quota cooldown circuit breaker when Firestore throws resource-exhausted', async () => {
    mockState.firestoreDocs.set('schools/SCH001/slices/profile', {
      school_erp_profile: { id: 'SCH001', nameEn: 'Dhakas School' },
      updatedAt: '2026-11-16T10:00:00.000Z',
    });
    await CloudSyncService.setActiveSaaSTenant('SCH001', true);
    mockState.setDocSpy.mockClear();

    const quotaErr: any = new Error('Quota limit exceeded.');
    quotaErr.code = 'resource-exhausted';
    mockState.setDocSpy.mockRejectedValueOnce(quotaErr);

    mockLocalMap['school_erp_students'] = JSON.stringify([{ id: 'std_1', nameEn: 'Test Student' }]);
    const firstAttempt = await CloudSyncService.pushSliceToCloud('students', true);
    expect(firstAttempt).toBe(false);
    expect(getSyncStatus().quotaExceeded).toBe(true);
    expect(mockState.setDocSpy).toHaveBeenCalledTimes(1);

    // Subsequent automatic pushes must short-circuit without calling setDoc during cooldown
    mockState.setDocSpy.mockClear();
    mockLocalMap['school_erp_students'] = JSON.stringify([{ id: 'std_1', nameEn: 'Changed Again' }]);
    const secondAttempt = await CloudSyncService.pushSliceToCloud('students', true);
    expect(secondAttempt).toBe(false);
    expect(mockState.setDocSpy).not.toHaveBeenCalled();
  });

  it('hydrates notices immediately on login via dedicated notices slice or legacy finance fallback', async () => {
    mockState.firestoreDocs.set('schools/SCH001/slices/profile', {
      school_erp_profile: { id: 'SCH001', nameEn: 'Dhakas School' },
      updatedAt: '2026-12-10T08:00:00.000Z',
    });
    mockState.firestoreDocs.set('schools/SCH001/slices/finance', {
      slice: 'finance',
      school_erp_notices: [{ id: 'not_legacy', title: 'Pinned Legacy Notice', isPinned: true }],
      updatedAt: '2026-12-10T08:00:00.000Z',
    });

    await CloudSyncService.setActiveSaaSTenant('SCH001', true, {
      prioritySlices: ['profile', 'notices', 'staff'],
      backgroundRemainingPull: true,
    });

    // Legacy notice from finance slice is immediately available right after priority pull
    expect(JSON.parse(mockLocalMap['school_erp_notices'] || '[]')).toEqual([
      { id: 'not_legacy', title: 'Pinned Legacy Notice', isPinned: true },
    ]);

    // When dedicated notices slice is written, older finance snapshot does not overwrite it
    CloudSyncService.clearTenantSession();
    mockState.firestoreDocs.set('schools/SCH001/slices/notices', {
      slice: 'notices',
      school_erp_notices: [{ id: 'not_new', title: 'New Pinned Notice', isPinned: true }],
      updatedAt: '2026-12-10T09:00:00.000Z',
    });

    await CloudSyncService.setActiveSaaSTenant('SCH001', true, {
      prioritySlices: ['profile', 'notices', 'staff'],
      backgroundRemainingPull: true,
    });
    await new Promise((r) => setTimeout(r, 30));

    expect(JSON.parse(mockLocalMap['school_erp_notices'] || '[]')).toEqual([
      { id: 'not_new', title: 'New Pinned Notice', isPinned: true },
    ]);
  });

  it('preserves local pinned notice edits across pre-push pulls and flushes in-flight pushes before logout', async () => {
    // Cloud currently has an unpinned notice in Firestore and legacy finance snapshot
    mockState.firestoreDocs.set('schools/SCH003/slices/notices', {
      slice: 'notices',
      school_erp_notices: [{ id: 'pop_1', title: 'Pop up', isPinned: false, showAsPopup: true }],
      updatedAt: '2026-12-10T10:00:00.000Z',
    });
    mockState.firestoreDocs.set('schools/SCH003/slices/finance', {
      slice: 'finance',
      school_erp_notices: [{ id: 'pop_1', title: 'Pop up', isPinned: false, showAsPopup: true }],
      updatedAt: '2026-12-10T09:00:00.000Z',
    });

    // Activate tenant with only profile/staff pulled initially (notices not pulled yet)
    await CloudSyncService.setActiveSaaSTenant('SCH003', true, {
      prioritySlices: ['profile', 'staff'],
      backgroundRemainingPull: false,
    });
    mockState.setDocSpy.mockClear();

    // Admin pins the notice locally and pushes before notices was in pulledSlices, then logs out immediately
    const pinnedNotice = [{ id: 'pop_1', title: 'Pop up', isPinned: true, showAsPopup: true }];
    mockLocalMap['school_erp_notices'] = JSON.stringify(pinnedNotice);

    void CloudSyncService.pushSliceToCloud('notices', true);
    await CloudSyncService.flushPendingPushes(2000);
    CloudSyncService.clearTenantSession();

    // Firestore must hold the pinned version (not overwritten by pre-push pull)
    const saved = mockState.firestoreDocs.get('schools/SCH003/slices/notices');
    expect(saved?.school_erp_notices).toEqual(pinnedNotice);

    // Subsequent Guardian login pulls the pinned notice intact even after finance background pull runs
    await CloudSyncService.setActiveSaaSTenant('SCH003', true, {
      prioritySlices: ['profile', 'notices', 'students'],
      backgroundRemainingPull: true,
    });
    await new Promise((r) => setTimeout(r, 30));
    expect(JSON.parse(mockLocalMap['school_erp_notices'] || '[]')).toEqual(pinnedNotice);
  });

  it('chunks 120 Bengali student records safely under UTF-8 byte limits and restores all 120 intact', async () => {
    mockState.firestoreDocs.set('schools/SCH010/slices/profile', {
      school_erp_profile: { id: 'SCH010', nameBn: 'রাজু ক্যাডেট একাডেমি' },
      updatedAt: '2026-12-12T10:00:00.000Z',
    });
    await CloudSyncService.setActiveSaaSTenant('SCH010', true);
    mockState.setDocSpy.mockClear();

    const paddingText = 'বাংলাদেশ শিক্ষা বোর্ড ঠিকানা '.repeat(120); // ~9,700 UTF-8 bytes per student
    const largeStudents = Array.from({ length: 120 }, (_, i) => ({
      id: `std_${i + 1}`,
      studentId: `SCH010-S-2027-${1001 + i}`,
      roll: String(i + 1).padStart(2, '0'),
      nameEn: `Student ${i + 1}`,
      nameBn: `শিক্ষার্থী ${i + 1}`,
      presentAddress: paddingText,
      permanentAddress: paddingText,
      className: i % 2 === 0 ? 'Play' : 'Nursery',
      section: i % 3 === 0 ? 'A' : 'B',
      session: '2027',
    }));

    mockLocalMap['school_erp_students'] = JSON.stringify(largeStudents);
    const pushed = await CloudSyncService.pushSliceToCloud('students', true);
    expect(pushed).toBe(true);

    const mainDoc = mockState.firestoreDocs.get('schools/SCH010/slices/students');
    expect(mainDoc.__chunked).toBe(true);
    expect(mainDoc.chunkCount).toBeGreaterThan(1);

    // Every individual chunk document payload must stay strictly well under Firestore's 1 MiB UTF-8 limit
    for (let idx = 0; idx < mainDoc.chunkCount; idx++) {
      const chunkDoc = mockState.firestoreDocs.get(`schools/SCH010/slices/students__c${idx}`);
      expect(chunkDoc).toBeDefined();
      expect(getUtf8ByteLength(chunkDoc.data)).toBeLessThanOrEqual(250_000);
    }

    // Clear local cache and pull back from Firestore: all 120 students must restore intact
    CloudSyncService.clearTenantSession();
    expect(mockLocalMap['school_erp_students']).toBeUndefined();

    await CloudSyncService.setActiveSaaSTenant('SCH010', true);
    const restored = JSON.parse(mockLocalMap['school_erp_students'] || '[]');
    expect(restored).toHaveLength(120);
    expect(restored[0].nameBn).toBe('শিক্ষার্থী 1');
    expect(restored[119].studentId).toBe('SCH010-S-2027-1120');
  });

  it('still hydrates healthy students slice when an unrelated slice (finance) fails during pullFromCloud', async () => {
    mockState.firestoreDocs.set('schools/SCH010/slices/students', {
      school_erp_students: [
        { id: 'std_1', studentId: 'SCH010-S-2027-1001', nameEn: 'Srija Das', roll: '01' },
        { id: 'std_2', studentId: 'SCH010-S-2027-1002', nameEn: 'Arif Khan', roll: '02' },
      ],
      updatedAt: '2026-12-12T10:00:00.000Z',
    });
    // Corrupt/missing chunk in finance slice
    mockState.firestoreDocs.set('schools/SCH010/slices/finance', {
      __chunked: true,
      chunkCount: 2,
      updatedAt: '2026-12-12T10:00:00.000Z',
    });
    mockState.firestoreDocs.set('schools/SCH010/slices/finance__c0', { data: '{"school_erp_invoices":' });

    const pulledOk = await (async () => {
      await CloudSyncService.setActiveSaaSTenant('SCH010', true);
      return getSyncStatus();
    })();

    // Students MUST be hydrated even though finance failed
    const localStudents = JSON.parse(mockLocalMap['school_erp_students'] || '[]');
    expect(localStudents).toHaveLength(2);
    expect(pulledOk.error).toContain('finance');
    expect(mockState.setDocSpy).not.toHaveBeenCalled();
  });

  it('preserves unsynced local students across suspendTenantSession reloads and merges with cloud on same-school login', async () => {
    mockState.firestoreDocs.set('schools/SCH010/slices/students', {
      school_erp_students: [{ id: 'std_cloud_1', studentId: 'SCH010-S-2027-1001', nameEn: 'Cloud Student 1', roll: '01' }],
      updatedAt: '2026-12-12T10:00:00.000Z',
    });
    await CloudSyncService.setActiveSaaSTenant('SCH010', true);
    mockState.setDocSpy.mockClear();

    // Simulate admitting a second student while Firestore hits quota exceeded
    const quotaErr: any = new Error('Quota limit exceeded.');
    quotaErr.code = 'resource-exhausted';
    mockState.setDocSpy.mockRejectedValueOnce(quotaErr);

    mockLocalMap['school_erp_students'] = JSON.stringify([
      { id: 'std_cloud_1', studentId: 'SCH010-S-2027-1001', nameEn: 'Cloud Student 1', roll: '01' },
      { id: 'std_local_2', studentId: 'SCH010-S-2027-1002', nameEn: 'Unsynced Local Student', roll: '02' },
    ]);
    const pushOk = await CloudSyncService.pushSliceToCloud('students', true);
    expect(pushOk).toBe(false);
    expect(CloudSyncService.hasUnsyncedLocalData()).toBe(true);

    // Simulate page refresh (AuthContext calls suspendTenantSession instead of wiping cache)
    CloudSyncService.suspendTenantSession();
    expect(JSON.parse(mockLocalMap['school_erp_students'] || '[]')).toHaveLength(2);

    // Same school logs back in: cloud only has 1 student, but unsynced local student #2 must be preserved & merged
    await CloudSyncService.setActiveSaaSTenant('SCH010', true);
    const afterRelogin = JSON.parse(mockLocalMap['school_erp_students'] || '[]');
    expect(afterRelogin).toHaveLength(2);
    expect(afterRelogin.map((s: any) => s.id)).toEqual(['std_cloud_1', 'std_local_2']);

    // Different school logs in: previous school's unsynced cache MUST be wiped for tenant isolation
    await CloudSyncService.setActiveSaaSTenant('SCH099', true);
    expect(mockLocalMap['school_erp_students']).toBeUndefined();
  });

  it('recovers 100% of students when mainDoc.chunkCount is stale (2) while matching chunk c2 exists in Firestore', async () => {
    const allStudents = Array.from({ length: 100 }, (_, i) => ({
      id: `std_${i + 1}`,
      studentId: `SCH010-S-2027-${1001 + i}`,
      nameBn: `শিক্ষার্থী ${i + 1}`,
      address: 'মিরপুর \\ "ঢাকা" ব্লক-এ '.repeat(250),
    }));
    const fullPayload = JSON.stringify({ school_erp_students: allStudents, school_erp_enquiries: [] });
    const c0 = fullPayload.slice(0, 480_000);
    const c1 = fullPayload.slice(480_000, 960_000);
    const c2 = fullPayload.slice(960_000);

    const chunkTimestamp = '2026-12-12T11:30:00.000Z';
    mockState.firestoreDocs.set('schools/SCH010/slices/students', {
      __chunked: true,
      chunkCount: 2,
      updatedAt: '2026-12-12T11:20:00.000Z',
    });
    mockState.firestoreDocs.set('schools/SCH010/slices/students__c0', {
      chunkIndex: 0,
      chunkCount: 3,
      updatedAt: chunkTimestamp,
      data: c0,
    });
    mockState.firestoreDocs.set('schools/SCH010/slices/students__c1', {
      chunkIndex: 1,
      chunkCount: 3,
      updatedAt: chunkTimestamp,
      data: c1,
    });
    mockState.firestoreDocs.set('schools/SCH010/slices/students__c2', {
      chunkIndex: 2,
      chunkCount: 3,
      updatedAt: chunkTimestamp,
      data: c2,
    });

    await CloudSyncService.setActiveSaaSTenant('SCH010', true);
    const restored = JSON.parse(mockLocalMap['school_erp_students'] || '[]');
    expect(restored).toHaveLength(100);
    expect(restored[99].studentId).toBe('SCH010-S-2027-1100');
    expect(getSyncStatus().error).toBeNull();
  });

  it('salvages all intact student records when JSON is truncated at 960000 chars and repairs cloud on syncBidirectional', async () => {
    const allStudents = Array.from({ length: 100 }, (_, i) => ({
      id: `std_${i + 1}`,
      studentId: `SCH010-S-2027-${1001 + i}`,
      nameBn: `শিক্ষার্থী ${i + 1}`,
      note: 'ঢাকা বাংলা '.repeat(920),
    }));
    const fullPayload = JSON.stringify({ school_erp_students: allStudents });
    expect(fullPayload.length).toBeGreaterThan(960_000);

    // Cut strictly at 960,000 chars (simulating c0 + c1 written while c2 failed!)
    const truncated = fullPayload.slice(0, 960_000);
    expect(() => JSON.parse(truncated)).toThrow();
    const directSalvage = salvageTruncatedJsonObject(truncated);
    expect(directSalvage?.school_erp_students?.length).toBeGreaterThanOrEqual(80);
    expect(directSalvage?.school_erp_students?.length).toBeLessThan(100);

    mockState.firestoreDocs.set('schools/SCH010/slices/students', {
      __chunked: true,
      chunkCount: 2,
      updatedAt: '2026-12-12T11:30:00.000Z',
    });
    mockState.firestoreDocs.set('schools/SCH010/slices/students__c0', {
      chunkIndex: 0,
      chunkCount: 3,
      updatedAt: '2026-12-12T11:40:00.000Z',
      data: truncated.slice(0, 480_000),
    });
    mockState.firestoreDocs.set('schools/SCH010/slices/students__c1', {
      chunkIndex: 1,
      chunkCount: 3,
      updatedAt: '2026-12-12T11:40:00.000Z',
      data: truncated.slice(480_000, 960_000),
    });

    await CloudSyncService.setActiveSaaSTenant('SCH010', true);
    const salvagedList = JSON.parse(mockLocalMap['school_erp_students'] || '[]');
    expect(salvagedList.length).toBe(directSalvage!.school_erp_students.length);
    expect(salvagedList[0].studentId).toBe('SCH010-S-2027-1001');
    expect(getSyncStatus().unsyncedSlices).toContain('students');
    expect(getSyncStatus().error).toBeNull();

    // Clicking "Retry Sync" (syncBidirectional) must cleanly re-chunk and repair Firestore
    const repaired = await CloudSyncService.syncBidirectional();
    expect(repaired).toBe(true);
    expect(getSyncStatus().unsyncedSlices).not.toContain('students');

    // Subsequent fresh login loads all salvaged students with zero salvage needed
    CloudSyncService.clearTenantSession();
    await CloudSyncService.setActiveSaaSTenant('SCH010', true);
    const reloaded = JSON.parse(mockLocalMap['school_erp_students'] || '[]');
    expect(reloaded).toHaveLength(salvagedList.length);
  });

  it('offloads 135 student photos to student_media docs, writes only 1 new photo doc on #136, and hydrates on fresh login', async () => {
    mockState.firestoreDocs.set('schools/SCH010/slices/profile', {
      school_erp_profile: { id: 'SCH010', nameBn: 'রাজু ক্যাডেট একাডেমি' },
      updatedAt: '2026-12-12T12:00:00.000Z',
    });
    await CloudSyncService.setActiveSaaSTenant('SCH010', true);
    mockState.setDocSpy.mockClear();

    const photoData = `data:image/jpeg;base64,${'A'.repeat(20_000)}`;
    const students135 = Array.from({ length: 135 }, (_, i) => ({
      id: `std_${i + 1}`,
      studentId: `SCH010-S-2027-${1001 + i}`,
      roll: String((i % 40) + 1).padStart(2, '0'),
      nameBn: `শিক্ষার্থী ${i + 1}`,
      className: i < 28 ? 'Nursery' : i < 68 ? 'Class 1' : i < 94 ? 'Class 2' : i < 123 ? 'Class 3' : 'Class 5',
      photoUrl: photoData,
    }));

    mockLocalMap['school_erp_students'] = JSON.stringify(students135);
    const ok1 = await CloudSyncService.pushSliceToCloud('students', true);
    expect(ok1).toBe(true);

    // slices/students must be a single compact non-chunked doc (< 280KB) without inline base64 blobs
    const mainStudentsDoc = mockState.firestoreDocs.get('schools/SCH010/slices/students');
    expect(mainStudentsDoc.__chunked).toBe(false);
    expect(mainStudentsDoc.school_erp_students).toHaveLength(135);
    expect(mainStudentsDoc.school_erp_students[0].photoUrl).toBe('');
    expect(mainStudentsDoc.school_erp_students[0].__hasCloudMedia).toBe(true);

    // Individual media docs exist in student_media
    expect(mockState.firestoreDocs.get('schools/SCH010/student_media/std_1')?.photoUrl).toBe(photoData);
    expect(mockState.firestoreDocs.get('schools/SCH010/student_media/std_135')?.photoUrl).toBe(photoData);

    // Now add student #136: ONLY 1 student_media write (std_136) + 1 slices/students write (NOT 136 photo re-uploads!)
    mockState.setDocSpy.mockClear();
    const students136 = [
      ...students135,
      {
        id: 'std_136',
        studentId: 'SCH010-S-2027-1136',
        roll: '08',
        nameBn: 'নতুন শিক্ষার্থী ১৩৬',
        className: 'Class 5',
        photoUrl: photoData,
      },
    ];
    mockLocalMap['school_erp_students'] = JSON.stringify(students136);
    const ok2 = await CloudSyncService.pushSliceToCloud('students', true);
    expect(ok2).toBe(true);
    expect(mockState.setDocSpy).toHaveBeenCalledTimes(2);
    const writtenPaths = mockState.setDocSpy.mock.calls.map((c: any) => c[0].path).sort();
    expect(writtenPaths).toEqual([
      'schools/SCH010/slices/students',
      'schools/SCH010/student_media/std_136',
    ]);

    // Fresh device login restores all 136 students and hydrates their photos from student_media
    CloudSyncService.clearTenantSession();
    expect(mockLocalMap['school_erp_students']).toBeUndefined();
    await CloudSyncService.setActiveSaaSTenant('SCH010', true);
    await new Promise((r) => setTimeout(r, 40));

    const restoredRaw = JSON.parse(mockLocalMap['school_erp_students'] || '[]');
    expect(restoredRaw).toHaveLength(136);
    const { hydrateStudentsWithCachedMedia } = await import('../../utils/storageHelper');
    const restoredHydrated = hydrateStudentsWithCachedMedia(restoredRaw);
    expect(restoredHydrated[0].photoUrl).toBe(photoData);
    expect(restoredHydrated[135].photoUrl).toBe(photoData);
  });

  it('never clobbers rapid consecutive student admissions during queued pushSliceToCloud calls', async () => {
    mockState.firestoreDocs.set('schools/SCH010/slices/students', {
      school_erp_students: [{ id: 'std_1', studentId: '20270001', nameBn: '১' }],
      updatedAt: '2026-12-12T12:00:00.000Z',
    });
    await CloudSyncService.setActiveSaaSTenant('SCH010', true);
    mockState.setDocSpy.mockClear();

    // Make the first setDoc slow so #2 and #3 queue behind it
    let releaseFirst!: () => void;
    mockState.setDocSpy.mockImplementationOnce(
      (ref: { path: string }, data: any) =>
        new Promise<void>((resolve) => {
          releaseFirst = () => {
            mockState.firestoreDocs.set(ref.path, data);
            resolve();
          };
        })
    );

    // Admission #2 starts slow upload
    mockLocalMap['school_erp_students'] = JSON.stringify([
      { id: 'std_1', studentId: '20270001', nameBn: '১' },
      { id: 'std_2', studentId: '20270002', nameBn: '২' },
    ]);
    const p2 = CloudSyncService.pushSliceToCloud('students', true);
    await new Promise((r) => setTimeout(r, 10));

    // Admission #3 and #4 saved rapidly while #2 is still uploading
    mockLocalMap['school_erp_students'] = JSON.stringify([
      { id: 'std_1', studentId: '20270001', nameBn: '১' },
      { id: 'std_2', studentId: '20270002', nameBn: '২' },
      { id: 'std_3', studentId: '20270003', nameBn: '৩' },
    ]);
    const p3 = CloudSyncService.pushSliceToCloud('students', true);

    mockLocalMap['school_erp_students'] = JSON.stringify([
      { id: 'std_1', studentId: '20270001', nameBn: '১' },
      { id: 'std_2', studentId: '20270002', nameBn: '২' },
      { id: 'std_3', studentId: '20270003', nameBn: '৩' },
      { id: 'std_4', studentId: '20270004', nameBn: '৪' },
    ]);
    const p4 = CloudSyncService.pushSliceToCloud('students', true);

    // Release slow first push
    releaseFirst();
    await Promise.all([p2, p3, p4]);

    // Both localStorage and Firestore MUST have all 4 students intact!
    const localAfter = JSON.parse(mockLocalMap['school_erp_students'] || '[]');
    expect(localAfter).toHaveLength(4);
    const cloudAfter = mockState.firestoreDocs.get('schools/SCH010/slices/students').school_erp_students;
    expect(cloudAfter).toHaveLength(4);
  });

  it('never drops 124 local students back to 103 across interrupted push, logout, syncBidirectional, or same-school re-login', async () => {
    const cloud103 = Array.from({ length: 103 }, (_, i) => ({
      id: `std_${i + 1}`,
      studentId: `2027${String(i + 1).padStart(4, '0')}`,
      nameBn: `শিক্ষার্থী ${i + 1}`,
      className: i < 28 ? 'Nursery' : i < 68 ? 'Class 1' : i < 94 ? 'Class 2' : 'Class 3',
    }));
    mockState.firestoreDocs.set('schools/SCH010/slices/students', {
      school_erp_students: cloud103,
      updatedAt: '2026-12-12T17:52:00.000Z',
    });

    await CloudSyncService.setActiveSaaSTenant('SCH010', true, {
      prioritySlices: ['profile', 'notices', 'students', 'staff'],
      backgroundRemainingPull: true,
    });
    await new Promise((r) => setTimeout(r, 20));
    expect(JSON.parse(mockLocalMap['school_erp_students'] || '[]')).toHaveLength(103);

    // Admit 21 more students locally (103 -> 124) while push is blocked/interrupted
    const local124 = [
      ...cloud103,
      ...Array.from({ length: 21 }, (_, j) => ({
        id: `std_${104 + j}`,
        studentId: `2027${String(104 + j).padStart(4, '0')}`,
        nameBn: `নতুন শিক্ষার্থী ${104 + j}`,
        className: 'Class 3',
      })),
    ];
    mockLocalMap['school_erp_students'] = JSON.stringify(local124);
    CloudSyncService.markKeyModifiedLocally('school_erp_students');

    // Simulate logout before push finished: must preserve local cache instead of wiping
    expect(CloudSyncService.shouldPreserveLocalCacheOnLogout()).toBe(true);
    CloudSyncService.suspendTenantSession();
    expect(JSON.parse(mockLocalMap['school_erp_students'] || '[]')).toHaveLength(124);

    // Re-login to same school: cloud still has 103, but must merge -> keep 124 -> push 124 to Firestore
    await CloudSyncService.setActiveSaaSTenant('SCH010', true, {
      prioritySlices: ['profile', 'notices', 'students', 'staff'],
      backgroundRemainingPull: true,
    });
    await new Promise((r) => setTimeout(r, 40));

    expect(JSON.parse(mockLocalMap['school_erp_students'] || '[]')).toHaveLength(124);
    expect(mockState.firestoreDocs.get('schools/SCH010/slices/students').school_erp_students).toHaveLength(124);
  });

  it('wipes leftover Raju Cadet Academy cache when Demo school logs in even without prevSchoolId marker', async () => {
    // Simulate stale legacy browser cache with no active tenant key
    mockLocalMap['school_erp_profile'] = JSON.stringify({ id: 'SCH_RAJU', nameBn: 'রাজু ক্যাডেট একাডেমি', nameEn: 'Raju Cadet Academy' });
    mockLocalMap['school_erp_students'] = JSON.stringify([{ id: 'raju_1', nameBn: 'রাজু শিক্ষার্থী' }]);
    mockLocalMap['school_erp_invoices'] = JSON.stringify([{ id: 'inv_raju_1', amount: 1500 }]);

    mockState.firestoreDocs.set('schools/SCH_DEMO/slices/profile', {
      schoolId: 'SCH_DEMO',
      school_erp_profile: { id: 'SCH_DEMO', nameBn: 'ডেমো স্কুল', nameEn: 'Demo School' },
      updatedAt: '2026-12-25T10:00:00.000Z',
    });

    await CloudSyncService.setActiveSaaSTenant('SCH_DEMO', true);

    expect(JSON.parse(mockLocalMap['school_erp_profile'] || '{}').id).toBe('SCH_DEMO');
    expect(JSON.parse(mockLocalMap['school_erp_profile'] || '{}').nameEn).toBe('Demo School');
    expect(mockLocalMap['school_erp_students']).toBeUndefined();
    expect(mockLocalMap['school_erp_invoices']).toBeUndefined();
  });

  it('blocks foreign school profile pushes and aborts writes when another tab switches the shared active tenant key', async () => {
    mockState.firestoreDocs.set('schools/SCH_DEMO/slices/profile', {
      schoolId: 'SCH_DEMO',
      school_erp_profile: { id: 'SCH_DEMO', nameEn: 'Demo School' },
      updatedAt: '2026-12-25T10:00:00.000Z',
    });
    await CloudSyncService.setActiveSaaSTenant('SCH_DEMO', true);
    mockState.setDocSpy.mockClear();

    // Case 1: Foreign profile object written locally must NOT be pushed into Demo School's Firestore
    mockLocalMap['school_erp_profile'] = JSON.stringify({
      id: 'SCH_RAJU',
      nameEn: 'Raju Cadet Academy',
    });
    const pushedForeign = await CloudSyncService.pushSliceToCloud('profile', true);
    expect(pushedForeign).toBe(false);
    expect(mockState.setDocSpy).not.toHaveBeenCalled();

    // Case 2: Another tab overwrites school_erp_active_saas_school_id -> current tab must abort pushes
    mockLocalMap['school_erp_profile'] = JSON.stringify({
      id: 'SCH_DEMO',
      nameEn: 'Updated Demo School',
    });
    mockLocalMap['school_erp_active_saas_school_id'] = 'SCH_RAJU';
    const pushedCrossTab = await CloudSyncService.pushSliceToCloud('profile', true);
    expect(pushedCrossTab).toBe(false);
    expect(mockState.setDocSpy).not.toHaveBeenCalled();
  });
});



