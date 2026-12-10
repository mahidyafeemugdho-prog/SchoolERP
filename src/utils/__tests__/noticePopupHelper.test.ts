import { describe, it, expect, beforeEach } from 'vitest';
import {
  clearSessionDismissedNotices,
  dismissNoticeForSession,
  doesNoticeMatchViewer,
  getNoticeVersionKey,
  getPendingPopupNotices,
  getSessionDismissedNoticeKeys,
  isNoticeExpired,
  sortNoticesWithPinnedFirst,
} from '../noticePopupHelper';
import { Notice, UserRole } from '../../types';

const makeNotice = (overrides: Partial<Notice> = {}): Notice => ({
  id: 'n1',
  title: 'Annual Sports Day',
  content: 'School sports day will be held next week.',
  category: 'General',
  targetAudience: 'All',
  date: '2026-12-10',
  publishedAt: '2026-12-10T09:00:00.000Z',
  author: 'Principal',
  showAsPopup: true,
  ...overrides,
});

describe('noticePopupHelper', () => {
  beforeEach(() => {
    const store: Record<string, string> = {};
    Object.defineProperty(globalThis, 'sessionStorage', {
      value: {
        getItem: (k: string) => (k in store ? store[k] : null),
        setItem: (k: string, v: string) => {
          store[k] = String(v);
        },
        removeItem: (k: string) => {
          delete store[k];
        },
        key: (i: number) => Object.keys(store)[i] ?? null,
        get length() {
          return Object.keys(store).length;
        },
      },
      configurable: true,
    });
  });

  it('checks expiry accurately based on YYYY-MM-DD', () => {
    expect(isNoticeExpired({ expiresAt: '2026-12-09' }, '2026-12-10')).toBe(true);
    expect(isNoticeExpired({ expiresAt: '2026-12-10' }, '2026-12-10')).toBe(false);
    expect(isNoticeExpired({ expiresAt: '' }, '2026-12-10')).toBe(false);
  });

  it('filters target audiences and student/guardian classes accurately across all roles', () => {
    const teacherOnly = makeNotice({ targetAudience: 'Teachers' });
    const classTenOnly = makeNotice({ targetAudience: 'Class', targetClass: 'Class 10' });
    const guardiansNotice = makeNotice({ targetAudience: 'Guardians' });

    expect(doesNoticeMatchViewer(teacherOnly, { role: 'teacher' })).toBe(true);
    expect(doesNoticeMatchViewer(teacherOnly, { role: 'super_admin' })).toBe(true);
    expect(doesNoticeMatchViewer(teacherOnly, { role: 'student', studentClassName: 'Class 10' })).toBe(false);

    expect(doesNoticeMatchViewer(classTenOnly, { role: 'student', studentClassName: 'Class 10' })).toBe(true);
    expect(doesNoticeMatchViewer(classTenOnly, { role: 'student', studentClassName: 'Class 9' })).toBe(false);
    expect(
      doesNoticeMatchViewer(classTenOnly, { role: 'guardian', studentClassNames: ['Class 6', 'Class 10'] })
    ).toBe(true);
    expect(doesNoticeMatchViewer(classTenOnly, { role: 'teacher' })).toBe(true);
    expect(doesNoticeMatchViewer(classTenOnly, { role: 'super_admin' })).toBe(true);

    expect(doesNoticeMatchViewer(guardiansNotice, { role: 'guardian', studentClassName: 'Class 8' })).toBe(true);
    expect(doesNoticeMatchViewer(guardiansNotice, { role: 'student', studentClassName: 'Class 8' })).toBe(true);

    // Gatekeeper & Master Admin do not get school popup ads
    expect(doesNoticeMatchViewer(makeNotice(), { role: 'gatekeeper' })).toBe(false);
    expect(doesNoticeMatchViewer(makeNotice(), { role: 'master_admin' })).toBe(false);
  });

  it('sorts pinned notices before important and latest notices', () => {
    const oldPinned = makeNotice({ id: 'pinned', isPinned: true, date: '2026-12-01', publishedAt: '2026-12-01T08:00:00Z' });
    const newerNormal = makeNotice({ id: 'normal', isPinned: false, date: '2026-12-10', publishedAt: '2026-12-10T10:00:00Z' });
    const urgent = makeNotice({ id: 'urgent', isPinned: false, isImportant: true, date: '2026-12-05', publishedAt: '2026-12-05T10:00:00Z' });

    const sorted = sortNoticesWithPinnedFirst([newerNormal, urgent, oldPinned]);
    expect(sorted.map((n) => n.id)).toEqual(['pinned', 'urgent', 'normal']);
  });

  it('shows pinned notices on login for everyone from super_admin to students and guardians, even if showAsPopup is false', () => {
    const pinnedNotice = makeNotice({ id: 'pin-all', isPinned: true, showAsPopup: false });
    const roles: UserRole[] = [
      'super_admin',
      'admin',
      'teacher',
      'accountant',
      'librarian',
      'receptionist',
      'student',
      'guardian',
    ];

    roles.forEach((role) => {
      const pending = getPendingPopupNotices({
        notices: [pinnedNotice],
        role,
        studentClassName: 'Class 10',
        readKeys: new Set([getNoticeVersionKey(pinnedNotice)]),
        sessionDismissedKeys: new Set(),
        todayDate: '2026-12-10',
      });
      expect(pending.map((n) => n.id)).toEqual(['pin-all']);
    });
  });

  it('clears session dismissals on logout/fresh login so pinned notices re-appear on next login', () => {
    const pinnedNotice = makeNotice({ id: 'pin-relogin', isPinned: true, showAsPopup: true });
    const scope = 'SCH001:super_admin';

    dismissNoticeForSession(scope, pinnedNotice);
    expect(getSessionDismissedNoticeKeys(scope).has(getNoticeVersionKey(pinnedNotice))).toBe(true);

    clearSessionDismissedNotices();
    expect(getSessionDismissedNoticeKeys(scope).size).toBe(0);

    const pendingAfterRelogin = getPendingPopupNotices({
      notices: [pinnedNotice],
      role: 'super_admin',
      readKeys: new Set(),
      sessionDismissedKeys: getSessionDismissedNoticeKeys(scope),
      todayDate: '2026-12-10',
    });
    expect(pendingAfterRelogin.map((n) => n.id)).toEqual(['pin-relogin']);
  });

  it('never shows unpinned notices on login, shows active pinned notices every login, shows newly pinned notices, and auto-stops after expiry date', () => {
    const unpinnedNotice = makeNotice({ id: 'unpinned-1', isPinned: false, showAsPopup: true });
    const pinnedNotice1 = makeNotice({ id: 'pin-1', isPinned: true, showAsPopup: true, expiresAt: '2026-12-10' });
    const expiredPinned = makeNotice({ id: 'exp-1', isPinned: true, expiresAt: '2026-12-09' });

    const readKeys = new Set<string>();
    const sessionDismissedKeys = new Set<string>();

    // On 2026-12-10: unpinned and expired notices are excluded; only active pinned notice pops up
    const firstVisit = getPendingPopupNotices({
      notices: [unpinnedNotice, pinnedNotice1, expiredPinned],
      role: 'student',
      studentClassName: 'Class 10',
      readKeys,
      sessionDismissedKeys,
      todayDate: '2026-12-10',
    });
    expect(firstVisit.map((n) => n.id)).toEqual(['pin-1']);

    // User reads/closes pin-1 in this session
    sessionDismissedKeys.add(getNoticeVersionKey(pinnedNotice1));
    expect(
      getPendingPopupNotices({
        notices: [unpinnedNotice, pinnedNotice1, expiredPinned],
        role: 'student',
        studentClassName: 'Class 10',
        readKeys,
        sessionDismissedKeys,
        todayDate: '2026-12-10',
      })
    ).toEqual([]);

    // A brand-new pinned notice added later in the same session still pops up immediately
    const newlyAddedPinned = makeNotice({
      id: 'pin-2',
      isPinned: true,
      publishedAt: '2026-12-10T11:00:00.000Z',
    });
    expect(
      getPendingPopupNotices({
        notices: [unpinnedNotice, pinnedNotice1, newlyAddedPinned, expiredPinned],
        role: 'student',
        studentClassName: 'Class 10',
        readKeys,
        sessionDismissedKeys,
        todayDate: '2026-12-10',
      }).map((n) => n.id)
    ).toEqual(['pin-2']);

    // Next login (sessionDismissedKeys cleared): both active pinned notices appear again
    expect(
      getPendingPopupNotices({
        notices: [unpinnedNotice, pinnedNotice1, newlyAddedPinned, expiredPinned],
        role: 'guardian',
        studentClassName: 'Class 10',
        readKeys,
        sessionDismissedKeys: new Set<string>(),
        todayDate: '2026-12-10',
      }).map((n) => n.id)
    ).toEqual(['pin-2', 'pin-1']);

    // Once expiresAt ('2026-12-10') has passed on 2026-12-11, pin-1 auto-stops while pin-2 (no expiry) continues
    expect(
      getPendingPopupNotices({
        notices: [unpinnedNotice, pinnedNotice1, newlyAddedPinned, expiredPinned],
        role: 'guardian',
        studentClassName: 'Class 10',
        readKeys,
        sessionDismissedKeys: new Set<string>(),
        todayDate: '2026-12-11',
      }).map((n) => n.id)
    ).toEqual(['pin-2']);

    // When only unpinned notices remain, user logs in directly with zero popups
    expect(
      getPendingPopupNotices({
        notices: [unpinnedNotice, expiredPinned],
        role: 'guardian',
        studentClassName: 'Class 10',
        readKeys,
        sessionDismissedKeys: new Set<string>(),
        todayDate: '2026-12-11',
      })
    ).toEqual([]);
  });
});
