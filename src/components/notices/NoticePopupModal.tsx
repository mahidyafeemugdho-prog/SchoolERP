import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  Bell,
  Calendar,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Megaphone,
  Pin,
  X,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { StorageService } from '../../services/storage';
import { Notice } from '../../types';
import { sanitizeSafeMediaUrl } from '../../utils/htmlSanitizer';
import {
  dismissNoticeForSession,
  getPendingPopupNotices,
  getReadNoticeKeys,
  getSessionDismissedNoticeKeys,
  markNoticeAsRead,
} from '../../utils/noticePopupHelper';

export interface NoticePopupModalProps {
  isOpen: boolean;
  notices: Notice[];
  isPreview?: boolean;
  onAcknowledge: (notice: Notice) => void;
  onDismissSession: (notice: Notice) => void;
  onCloseAll: () => void;
  onOpenNoticeBoard?: () => void;
}

export const NoticePopupModal: React.FC<NoticePopupModalProps> = ({
  isOpen,
  notices,
  isPreview = false,
  onAcknowledge,
  onDismissSession,
  onCloseAll,
  onOpenNoticeBoard,
}) => {
  const { language, toBnNumber } = useLanguage();
  const [currentIndex, setCurrentIndex] = useState(0);
  const [bannerFailed, setBannerFailed] = useState(false);

  useEffect(() => {
    setCurrentIndex(0);
    setBannerFailed(false);
  }, [notices]);

  useEffect(() => {
    setBannerFailed(false);
  }, [currentIndex]);

  if (!isOpen || notices.length === 0) return null;

  const safeIdx = Math.min(currentIndex, notices.length - 1);
  const notice = notices[safeIdx];
  const isPinnedAd = Boolean(notice.isPinned);
  const isEmergency = notice.category === 'Emergency' || Boolean(notice.isImportant);
  const safeBannerSrc = sanitizeSafeMediaUrl(notice.bannerImageUrl);

  const headerTone = isPinnedAd
    ? 'bg-gradient-to-r from-indigo-700 via-blue-700 to-indigo-800 text-white'
    : isEmergency
    ? 'bg-gradient-to-r from-rose-700 to-orange-600 text-white'
    : 'bg-gradient-to-r from-slate-900 to-blue-900 text-white';

  const audienceLabel =
    notice.targetAudience === 'Class' && notice.targetClass
      ? `${notice.targetClass}`
      : notice.targetAudience === 'Teachers'
      ? language === 'bn'
        ? 'শিক্ষক ও স্টাফ'
        : 'Teachers & Staff'
      : notice.targetAudience === 'Guardians'
      ? language === 'bn'
        ? 'অভিভাবক ও শিক্ষার্থী'
        : 'Guardians & Students'
      : language === 'bn'
      ? 'সকল শ্রেণি ও বিভাগ'
      : 'All School';

  const handlePrimaryAction = () => {
    if (isPreview) {
      onCloseAll();
      return;
    }
    if (isPinnedAd) {
      onDismissSession(notice);
    } else {
      onAcknowledge(notice);
    }
  };

  const handleCloseCurrent = () => {
    if (isPreview) {
      onCloseAll();
      return;
    }
    if (isPinnedAd) {
      onDismissSession(notice);
    } else {
      onAcknowledge(notice);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[210] flex items-center justify-center p-3 sm:p-5 bg-slate-950/80 backdrop-blur-sm overflow-y-auto print:hidden"
      role="dialog"
      aria-modal="true"
      aria-label={notice.title}
    >
      <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-xl w-full overflow-hidden my-auto">
        {/* Pop-Ad / Priority Notice Header */}
        <div className={`px-5 py-3.5 flex items-center justify-between gap-3 ${headerTone}`}>
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="w-9 h-9 rounded-xl bg-white/15 flex items-center justify-center shrink-0">
              {isPinnedAd ? (
                <Pin className="w-4.5 h-4.5 text-amber-300" />
              ) : isEmergency ? (
                <AlertCircle className="w-4.5 h-4.5 text-amber-200" />
              ) : (
                <Megaphone className="w-4.5 h-4.5 text-blue-200" />
              )}
            </div>
            <div className="min-w-0">
              <div className="text-[11px] font-bold uppercase tracking-wider text-white/90 flex items-center gap-1.5">
                <span>
                  {isPreview
                    ? language === 'bn'
                      ? 'পপ-আপ নোটিশ প্রিভিউ'
                      : 'Pop-Up Notice Preview'
                    : isPinnedAd
                    ? language === 'bn'
                      ? 'পিন করা ঘোষণা · আগে পড়ুন'
                      : 'Pinned Pop-Up Ad · Read First'
                    : language === 'bn'
                    ? 'নতুন নোটিশ · আগে পড়ুন'
                    : 'New Notice · Read First'}
                </span>
                {notices.length > 1 && (
                  <span className="text-white/75 tabular-nums">
                    · {language === 'bn' ? `${toBnNumber(safeIdx + 1)}/${toBnNumber(notices.length)}` : `${safeIdx + 1}/${notices.length}`}
                  </span>
                )}
              </div>
              <p className="text-xs text-white/80 truncate">
                {notice.category} · {audienceLabel}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleCloseCurrent}
            className="w-8 h-8 rounded-lg bg-white/15 hover:bg-white/25 text-white flex items-center justify-center transition-colors shrink-0"
            aria-label="Close notice popup"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 space-y-4 max-h-[70vh] overflow-y-auto">
          {safeBannerSrc && !bannerFailed && (
            <div className="rounded-xl overflow-hidden border border-slate-200 bg-slate-50">
              <img
                src={safeBannerSrc}
                alt={notice.title}
                referrerPolicy="no-referrer"
                onError={() => setBannerFailed(true)}
                className="w-full max-h-64 object-contain mx-auto bg-slate-900/5"
              />
            </div>
          )}

          <div>
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500">
              <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                <Calendar className="w-3.5 h-3.5 text-slate-400" />
                <span className="tabular-nums">{notice.date}</span>
              </span>
              <span aria-hidden="true">·</span>
              <span>
                {language === 'bn' ? 'প্রকাশক:' : 'Published by:'}{' '}
                <strong className="text-slate-800">{notice.author}</strong>
              </span>
              {notice.isImportant && (
                <>
                  <span aria-hidden="true">·</span>
                  <span className="font-bold text-rose-600">
                    {language === 'bn' ? 'জরুরি বিজ্ঞপ্তি' : 'Urgent / Important'}
                  </span>
                </>
              )}
            </div>

            <h3 className="text-base sm:text-lg font-extrabold text-slate-900 mt-2 leading-snug">
              {notice.title}
            </h3>

            <div className="mt-3 p-4 rounded-xl bg-slate-50 border border-slate-200/80 text-xs sm:text-[13px] text-slate-800 leading-relaxed whitespace-pre-line">
              {notice.content}
            </div>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-1.5">
            {notices.length > 1 && (
              <>
                <button
                  type="button"
                  disabled={safeIdx === 0}
                  onClick={() => setCurrentIndex((i) => Math.max(0, i - 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 transition-colors"
                >
                  <ChevronLeft className="w-3.5 h-3.5" />
                  <span>{language === 'bn' ? 'আগের' : 'Prev'}</span>
                </button>
                <button
                  type="button"
                  disabled={safeIdx >= notices.length - 1}
                  onClick={() => setCurrentIndex((i) => Math.min(notices.length - 1, i + 1))}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-slate-700 hover:bg-slate-100 disabled:opacity-40 transition-colors"
                >
                  <span>{language === 'bn' ? 'পরের' : 'Next'}</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </>
            )}

            {onOpenNoticeBoard && !isPreview && (
              <button
                type="button"
                onClick={() => {
                  if (isPinnedAd) {
                    onDismissSession(notice);
                  } else {
                    onAcknowledge(notice);
                  }
                  onCloseAll();
                  onOpenNoticeBoard();
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white text-xs font-semibold text-blue-700 hover:bg-blue-50 transition-colors"
              >
                <Bell className="w-3.5 h-3.5" />
                <span>{language === 'bn' ? 'সব নোটিশ' : 'Notice Board'}</span>
                <ExternalLink className="w-3 h-3" />
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={handlePrimaryAction}
            className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-bold text-white shadow-xs transition-colors cursor-pointer ${
              isPinnedAd
                ? 'bg-indigo-600 hover:bg-indigo-700'
                : 'bg-emerald-600 hover:bg-emerald-700'
            }`}
          >
            <CheckCircle2 className="w-4 h-4" />
            <span>
              {isPreview
                ? language === 'bn'
                  ? 'প্রিভিউ বন্ধ করুন'
                  : 'Close Preview'
                : notices.length > 1
                ? language === 'bn'
                  ? 'পড়েছি · পরবর্তী নোটিশ'
                  : 'Read · Next Notice'
                : isPinnedAd
                ? language === 'bn'
                  ? 'পড়েছি · কাজে প্রবেশ করুন'
                  : 'Got It · Enter Workspace'
                : language === 'bn'
                ? 'পড়েছি ও কাজে প্রবেশ করুন'
                : 'I Have Read · Continue'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};

interface NoticePopupOverlayProps {
  activeTab?: string;
  onNavigateToNotices?: () => void;
}

export const NoticePopupOverlay: React.FC<NoticePopupOverlayProps> = ({
  activeTab,
  onNavigateToNotices,
}) => {
  const { isAuthenticated, activeRole, currentUser, saasSession, loginSessionNonce } = useAuth();
  const [notices, setNotices] = useState<Notice[]>(() => StorageService.getNotices());
  const [syncTick, setSyncTick] = useState(0);
  const [manuallyClosed, setManuallyClosed] = useState(false);

  const userScope = `${saasSession?.school?.schoolId || 'local'}:${
    currentUser?.id || currentUser?.username || activeRole
  }`;

  const [readKeys, setReadKeys] = useState<Set<string>>(() => getReadNoticeKeys(userScope));
  const [sessionDismissedKeys, setSessionDismissedKeys] = useState<Set<string>>(() =>
    getSessionDismissedNoticeKeys(userScope)
  );

  useEffect(() => {
    setNotices(StorageService.getNotices());
    setReadKeys(getReadNoticeKeys(userScope));
    setSessionDismissedKeys(getSessionDismissedNoticeKeys(userScope));
    setManuallyClosed(false);
  }, [userScope, loginSessionNonce]);

  useEffect(() => {
    const handleSync = () => {
      const latest = StorageService.getNotices();
      setNotices(latest);
      setManuallyClosed(false);
      setSyncTick((t) => t + 1);
    };
    window.addEventListener('school_cloud_data_synced', handleSync);
    window.addEventListener('storage', handleSync);
    return () => {
      window.removeEventListener('school_cloud_data_synced', handleSync);
      window.removeEventListener('storage', handleSync);
    };
  }, []);

  const studentClassNames = useMemo(() => {
    if (activeRole !== 'student' && activeRole !== 'guardian') return [];
    const students = StorageService.getStudents();
    const normalizePhone = (p?: string) => (p || '').replace(/\D/g, '').slice(-10);
    const userPhoneNorm = normalizePhone(currentUser?.phone);
    const isValidUserPhone = userPhoneNorm.length >= 10 && userPhoneNorm !== '1700000000';
    const userEmail = (currentUser?.email || '').trim().toLowerCase();
    const userUsername = (currentUser?.username || '').trim().toLowerCase();
    const userName = (currentUser?.name || '').trim().toLowerCase();

    const matched: typeof students = [];
    const pushUnique = (s: (typeof students)[number]) => {
      if (s && !matched.some((x) => x.id === s.id)) {
        matched.push(s);
      }
    };

    students.forEach((s) => {
      if (!s) return;
      if (
        currentUser?.linkedStudentId &&
        (s.id === currentUser.linkedStudentId || s.studentId === currentUser.linkedStudentId)
      ) {
        pushUnique(s);
        return;
      }
      if (currentUser?.authUid && s.authUid && s.authUid === currentUser.authUid) {
        pushUnique(s);
        return;
      }
      if (
        userUsername &&
        ((s.studentId && s.studentId.trim().toLowerCase() === userUsername) ||
          (s.id && s.id.toLowerCase() === userUsername))
      ) {
        pushUnique(s);
        return;
      }
      if (userEmail && s.email && s.email.trim().toLowerCase() === userEmail) {
        pushUnique(s);
      }
    });

    if (activeRole === 'guardian') {
      const primaryGuardianPhone = normalizePhone(matched[0]?.guardianPhone || matched[0]?.fatherPhone);
      const matchPhones = new Set<string>();
      if (isValidUserPhone) matchPhones.add(userPhoneNorm);
      if (primaryGuardianPhone.length >= 10 && primaryGuardianPhone !== '1700000000') {
        matchPhones.add(primaryGuardianPhone);
      }
      if (matchPhones.size > 0) {
        students.forEach((s) => {
          if (!s) return;
          if (
            matchPhones.has(normalizePhone(s.guardianPhone)) ||
            matchPhones.has(normalizePhone(s.fatherPhone)) ||
            matchPhones.has(normalizePhone(s.motherPhone))
          ) {
            pushUnique(s);
          }
        });
      }
      if (matched.length === 0 && userName && userName !== 'guardian' && userName !== 'guardian portal') {
        students.forEach((s) => {
          if (s?.guardianName && s.guardianName.trim().toLowerCase() === userName) {
            pushUnique(s);
          }
        });
      }
    } else if (matched.length === 0 && userName && userName !== 'student' && userName !== 'student portal') {
      const byName = students.find((s) => s?.nameEn && s.nameEn.trim().toLowerCase() === userName);
      if (byName) pushUnique(byName);
    }

    return Array.from(new Set(matched.map((s) => s.className).filter(Boolean)));
  }, [activeRole, currentUser, syncTick]);

  const pendingNotices = useMemo(() => {
    if (!isAuthenticated || activeTab === 'notices') return [];
    return getPendingPopupNotices({
      notices,
      role: activeRole,
      studentClassName: studentClassNames[0] || null,
      studentClassNames,
      readKeys,
      sessionDismissedKeys,
    });
  }, [isAuthenticated, activeTab, notices, activeRole, studentClassNames, readKeys, sessionDismissedKeys]);

  if (!isAuthenticated || manuallyClosed || pendingNotices.length === 0) {
    return null;
  }

  return (
    <NoticePopupModal
      isOpen={pendingNotices.length > 0}
      notices={pendingNotices}
      onAcknowledge={(notice) => {
        const nextRead = markNoticeAsRead(userScope, notice);
        const nextSess = dismissNoticeForSession(userScope, notice);
        setReadKeys(new Set(nextRead));
        setSessionDismissedKeys(new Set(nextSess));
      }}
      onDismissSession={(notice) => {
        const nextSess = dismissNoticeForSession(userScope, notice);
        setSessionDismissedKeys(new Set(nextSess));
      }}
      onCloseAll={() => {
        pendingNotices.forEach((n) => dismissNoticeForSession(userScope, n));
        setSessionDismissedKeys(getSessionDismissedNoticeKeys(userScope));
        setManuallyClosed(true);
      }}
      onOpenNoticeBoard={onNavigateToNotices}
    />
  );
};
