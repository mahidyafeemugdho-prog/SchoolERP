import { Notice, UserRole } from '../types';

const READ_STORAGE_PREFIX = 'school_erp_read_notices_v1_';
const SESSION_DISMISSED_PREFIX = 'school_erp_session_dismissed_notices_v1_';

export function getTodayDateISO(): string {
  const now = new Date();
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function getNoticeVersionKey(notice: Pick<Notice, 'id' | 'publishedAt' | 'date'>): string {
  return `${notice.id}:${notice.publishedAt || notice.date || 'v1'}`;
}

export function isNoticeExpired(notice: Pick<Notice, 'expiresAt'>, todayDate = getTodayDateISO()): boolean {
  const exp = (notice.expiresAt || '').trim();
  if (!exp) return false;
  return todayDate > exp;
}

export function doesNoticeMatchViewer(
  notice: Pick<Notice, 'targetAudience' | 'targetClass'>,
  viewer: { role: UserRole; studentClassName?: string | null; studentClassNames?: string[] }
): boolean {
  const role = viewer.role;
  if (role === 'gatekeeper' || role === 'master_admin') {
    return false;
  }

  const audience = notice.targetAudience || 'All';
  if (audience === 'All') {
    return true;
  }

  if (audience === 'Teachers') {
    return (
      role === 'teacher' ||
      role === 'admin' ||
      role === 'super_admin' ||
      role === 'accountant' ||
      role === 'librarian' ||
      role === 'receptionist'
    );
  }

  if (audience === 'Guardians') {
    return role === 'student' || role === 'guardian' || role === 'admin' || role === 'super_admin';
  }

  if (audience === 'Class') {
    if (role === 'admin' || role === 'super_admin' || role === 'teacher') {
      return true;
    }
    if (role === 'student' || role === 'guardian') {
      const targetClass = (notice.targetClass || '').trim().toLowerCase();
      if (!targetClass) return true;
      const viewerClasses = new Set<string>();
      if (viewer.studentClassName && viewer.studentClassName.trim()) {
        viewerClasses.add(viewer.studentClassName.trim().toLowerCase());
      }
      if (Array.isArray(viewer.studentClassNames)) {
        viewer.studentClassNames.forEach((c) => {
          if (c && c.trim()) viewerClasses.add(c.trim().toLowerCase());
        });
      }
      return viewerClasses.has(targetClass);
    }
    return false;
  }

  return true;
}

export function sortNoticesWithPinnedFirst(notices: Notice[]): Notice[] {
  return [...notices].sort((a, b) => {
    const pinDiff = Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned));
    if (pinDiff !== 0) return pinDiff;

    const impDiff = Number(Boolean(b.isImportant)) - Number(Boolean(a.isImportant));
    if (impDiff !== 0) return impDiff;

    const timeA = a.publishedAt || a.date || '';
    const timeB = b.publishedAt || b.date || '';
    return timeB.localeCompare(timeA);
  });
}

export function getPendingPopupNotices({
  notices,
  role,
  studentClassName,
  studentClassNames,
  readKeys,
  sessionDismissedKeys,
  todayDate = getTodayDateISO(),
}: {
  notices: Notice[];
  role: UserRole;
  studentClassName?: string | null;
  studentClassNames?: string[];
  readKeys: Set<string>;
  sessionDismissedKeys: Set<string>;
  todayDate?: string;
}): Notice[] {
  if (!Array.isArray(notices) || notices.length === 0) return [];
  if (role === 'gatekeeper' || role === 'master_admin') return [];

  const eligible = notices.filter((notice) => {
    if (!notice || !notice.id) return false;
    if (!notice.isPinned) return false;
    if (isNoticeExpired(notice, todayDate)) return false;
    if (!doesNoticeMatchViewer(notice, { role, studentClassName, studentClassNames })) return false;

    const versionKey = getNoticeVersionKey(notice);
    // Pinned notices behave like login pop-up ads: appear on every login session until read/dismissed for that session
    return !sessionDismissedKeys.has(versionKey);
  });

  return sortNoticesWithPinnedFirst(eligible);
}

export function getReadNoticeKeys(userScope: string): Set<string> {
  try {
    if (typeof localStorage === 'undefined') return new Set();
    const raw = localStorage.getItem(`${READ_STORAGE_PREFIX}${userScope || 'guest'}`);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return new Set(Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

export function markNoticeAsRead(userScope: string, notice: Pick<Notice, 'id' | 'publishedAt' | 'date'>): Set<string> {
  const next = getReadNoticeKeys(userScope);
  next.add(getNoticeVersionKey(notice));
  try {
    if (typeof localStorage !== 'undefined') {
      const trimmed = Array.from(next).slice(-150);
      localStorage.setItem(`${READ_STORAGE_PREFIX}${userScope || 'guest'}`, JSON.stringify(trimmed));
    }
  } catch {}
  return next;
}

export function getSessionDismissedNoticeKeys(userScope: string): Set<string> {
  try {
    if (typeof sessionStorage === 'undefined') return new Set();
    const raw = sessionStorage.getItem(`${SESSION_DISMISSED_PREFIX}${userScope || 'guest'}`);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return new Set(Array.isArray(parsed) ? parsed.filter((x) => typeof x === 'string') : []);
  } catch {
    return new Set();
  }
}

export function dismissNoticeForSession(
  userScope: string,
  notice: Pick<Notice, 'id' | 'publishedAt' | 'date'>
): Set<string> {
  const next = getSessionDismissedNoticeKeys(userScope);
  next.add(getNoticeVersionKey(notice));
  try {
    if (typeof sessionStorage !== 'undefined') {
      sessionStorage.setItem(`${SESSION_DISMISSED_PREFIX}${userScope || 'guest'}`, JSON.stringify(Array.from(next)));
    }
  } catch {}
  return next;
}

export function clearSessionDismissedNotices(userScope?: string): void {
  try {
    if (typeof sessionStorage === 'undefined') return;
    if (userScope) {
      sessionStorage.removeItem(`${SESSION_DISMISSED_PREFIX}${userScope}`);
      return;
    }
    const keysToRemove: string[] = [];
    for (let i = 0; i < sessionStorage.length; i++) {
      const key = sessionStorage.key(i);
      if (key && key.startsWith(SESSION_DISMISSED_PREFIX)) {
        keysToRemove.push(key);
      }
    }
    keysToRemove.forEach((k) => sessionStorage.removeItem(k));
  } catch {}
}
