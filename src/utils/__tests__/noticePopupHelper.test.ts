import { describe, it, expect } from 'vitest';
import {
  doesNoticeMatchViewer,
  getNoticeVersionKey,
  getPendingPopupNotices,
  isNoticeExpired,
  sortNoticesWithPinnedFirst,
} from '../noticePopupHelper';
import { Notice } from '../../types';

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
  it('checks expiry accurately based on YYYY-MM-DD', () => {
    expect(isNoticeExpired({ expiresAt: '2026-12-09' }, '2026-12-10')).toBe(true);
    expect(isNoticeExpired({ expiresAt: '2026-12-10' }, '2026-12-10')).toBe(false);
    expect(isNoticeExpired({ expiresAt: '' }, '2026-12-10')).toBe(false);
  });

  it('filters target audiences and student class accurately', () => {
    const teacherOnly = makeNotice({ targetAudience: 'Teachers' });
    const classTenOnly = makeNotice({ targetAudience: 'Class', targetClass: 'Class 10' });
    const guardiansNotice = makeNotice({ targetAudience: 'Guardians' });

    expect(doesNoticeMatchViewer(teacherOnly, { role: 'teacher' })).toBe(true);
    expect(doesNoticeMatchViewer(teacherOnly, { role: 'student', studentClassName: 'Class 10' })).toBe(false);

    expect(doesNoticeMatchViewer(classTenOnly, { role: 'student', studentClassName: 'Class 10' })).toBe(true);
    expect(doesNoticeMatchViewer(classTenOnly, { role: 'student', studentClassName: 'Class 9' })).toBe(false);
    expect(doesNoticeMatchViewer(classTenOnly, { role: 'teacher' })).toBe(true);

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

  it('shows published notices once until read, while pinned notices re-appear across fresh sessions until dismissed in session', () => {
    const readOnceNotice = makeNotice({ id: 'pub-1', isPinned: false, showAsPopup: true });
    const pinnedAdNotice = makeNotice({ id: 'pin-1', isPinned: true, showAsPopup: true });
    const silentNotice = makeNotice({ id: 'silent-1', isPinned: false, showAsPopup: false });
    const expiredPinned = makeNotice({ id: 'exp-1', isPinned: true, expiresAt: '2026-12-08' });

    const readKeys = new Set<string>();
    const sessionDismissedKeys = new Set<string>();

    // Fresh visit: both pinned & new published notice pop up, pinned first
    const firstVisit = getPendingPopupNotices({
      notices: [readOnceNotice, pinnedAdNotice, silentNotice, expiredPinned],
      role: 'student',
      studentClassName: 'Class 10',
      readKeys,
      sessionDismissedKeys,
      todayDate: '2026-12-10',
    });
    expect(firstVisit.map((n) => n.id)).toEqual(['pin-1', 'pub-1']);

    // Same session after acknowledging pub-1 and closing pin-1
    readKeys.add(getNoticeVersionKey(readOnceNotice));
    sessionDismissedKeys.add(getNoticeVersionKey(readOnceNotice));
    sessionDismissedKeys.add(getNoticeVersionKey(pinnedAdNotice));

    const sameSession = getPendingPopupNotices({
      notices: [readOnceNotice, pinnedAdNotice, silentNotice, expiredPinned],
      role: 'student',
      studentClassName: 'Class 10',
      readKeys,
      sessionDismissedKeys,
      todayDate: '2026-12-10',
    });
    expect(sameSession).toEqual([]);

    // Next login / new session (sessionDismissedKeys cleared, readKeys preserved):
    // pub-1 stays read, pin-1 pops up again like a pinned pop-ad
    const nextSession = getPendingPopupNotices({
      notices: [readOnceNotice, pinnedAdNotice, silentNotice, expiredPinned],
      role: 'student',
      studentClassName: 'Class 10',
      readKeys,
      sessionDismissedKeys: new Set<string>(),
      todayDate: '2026-12-10',
    });
    expect(nextSession.map((n) => n.id)).toEqual(['pin-1']);
  });
});
