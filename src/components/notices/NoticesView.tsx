import React, { useState, useEffect, useMemo } from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { StorageService } from '../../services/storage';
import { ClassLevel, Notice } from '../../types';
import { canManageNotices } from '../../utils/permissions';
import { getManagedClassNames } from '../../utils/academicClasses';
import { compressImageToPassportSize } from '../../utils/storageHelper';
import { sanitizeSafeMediaUrl } from '../../utils/htmlSanitizer';
import { getTodayDateISO, isNoticeExpired, sortNoticesWithPinnedFirst } from '../../utils/noticePopupHelper';
import { subscribeToSyncStatus, SyncStatus } from '../../services/cloudSync';
import { NoticePopupModal } from './NoticePopupModal';
import { CommunicationDispatchModal } from '../common/CommunicationDispatchModal';
import {
  buildNoticeShareMessage,
  resolveNoticeRecipients,
} from '../../utils/communicationHelper';
import { LauncherIconGrid, LauncherTileItem } from '../common/LauncherIconGrid';
import {
  Bell,
  BookOpen,
  Layers,
  Search,
  Plus,
  Calendar,
  AlertCircle,
  Tag,
  Printer,
  Edit2,
  Trash2,
  Pin,
  PinOff,
  Eye,
  Image as ImageIcon,
  Send,
  X,
} from 'lucide-react';

export const NoticesView: React.FC = () => {
  const { activeRole, currentUser } = useAuth();
  const { language, toBnNumber } = useLanguage();
  const [notices, setNotices] = useState<Notice[]>(() => StorageService.getNotices());
  const [academicClasses, setAcademicClasses] = useState(() => StorageService.getClasses());
  const [syncStatus, setSyncStatus] = useState<SyncStatus | null>(null);

  useEffect(() => {
    const handleSync = () => {
      setNotices(StorageService.getNotices());
      setAcademicClasses(StorageService.getClasses());
    };
    const handleClassesUpdated = () => setAcademicClasses(StorageService.getClasses());
    const unsubStatus = subscribeToSyncStatus((status) => setSyncStatus(status));
    window.addEventListener('school_cloud_data_synced', handleSync);
    window.addEventListener('school_classes_updated', handleClassesUpdated);
    return () => {
      unsubStatus();
      window.removeEventListener('school_cloud_data_synced', handleSync);
      window.removeEventListener('school_classes_updated', handleClassesUpdated);
    };
  }, []);

  const managedClassNames = useMemo(() => getManagedClassNames(academicClasses), [academicClasses]);

  const [searchTerm, setSearchTerm] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [editingNotice, setEditingNotice] = useState<Notice | null>(null);
  const [previewNotices, setPreviewNotices] = useState<Notice[]>([]);
  const [dispatchNotice, setDispatchNotice] = useState<Notice | null>(null);

  const schoolProfile = StorageService.getSchoolProfile();
  const schoolDisplayName =
    language === 'bn'
      ? schoolProfile.nameBn || schoolProfile.nameEn || 'School'
      : schoolProfile.nameEn || schoolProfile.nameBn || 'School';

  // Form State
  const [title, setTitle] = useState<string>('');
  const [content, setContent] = useState<string>('');
  const [category, setCategory] = useState<Notice['category']>('General');
  const [targetAudience, setTargetAudience] = useState<Notice['targetAudience']>('All');
  const [targetClass, setTargetClass] = useState<string>('');
  const [isImportant, setIsImportant] = useState<boolean>(false);
  const [isPinned, setIsPinned] = useState<boolean>(false);
  const [bannerImageUrl, setBannerImageUrl] = useState<string>('');
  const [expiresAt, setExpiresAt] = useState<string>('');

  const canPost = canManageNotices(activeRole);

  const handleOpenAdd = () => {
    if (!canPost) return;
    setEditingNotice(null);
    setTitle('');
    setContent('');
    setCategory('General');
    setTargetAudience('All');
    setTargetClass(managedClassNames[0] || '');
    setIsImportant(false);
    setIsPinned(false);
    setBannerImageUrl('');
    setExpiresAt('');
    setShowAddModal(true);
  };

  const handleOpenEdit = (notice: Notice) => {
    if (!canPost) return;
    setEditingNotice(notice);
    setTitle(notice.title);
    setContent(notice.content);
    setCategory(notice.category);
    setTargetAudience(notice.targetAudience);
    setTargetClass(notice.targetClass || managedClassNames[0] || '');
    setIsImportant(!!notice.isImportant);
    setIsPinned(!!notice.isPinned);
    setBannerImageUrl(notice.bannerImageUrl || '');
    setExpiresAt(notice.expiresAt || '');
    setShowAddModal(true);
  };

  const handleBannerUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const compressed = await compressImageToPassportSize(file, 900, 600, 0.78);
      if (compressed) {
        setBannerImageUrl(compressed);
        return;
      }
    } catch {}
    const reader = new FileReader();
    reader.onload = () => setBannerImageUrl(String(reader.result || ''));
    reader.readAsDataURL(file);
  };

  const handleTogglePinNotice = (notice: Notice) => {
    if (!canPost) return;
    const nextPinned = !notice.isPinned;
    const updated: Notice = {
      ...notice,
      isPinned: nextPinned,
      showAsPopup: nextPinned,
      expiresAt: nextPinned && isNoticeExpired(notice) ? undefined : notice.expiresAt,
      publishedAt: nextPinned ? new Date().toISOString() : notice.publishedAt,
    };
    StorageService.updateNotice(updated);
    setNotices(StorageService.getNotices());
  };

  const handleDeleteNotice = (id: string) => {
    if (!canPost) return;
    const confirmMsg =
      language === 'bn'
        ? 'আপনি কি নিশ্চিত যে এই নোটিশটি মুছে ফেলতে চান?'
        : 'Are you sure you want to delete this notice?';
    if (window.confirm(confirmMsg)) {
      StorageService.deleteNotice(id);
      setNotices(StorageService.getNotices());
    }
  };

  const handlePostNotice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!canPost) return;
    if (!title.trim() || !content.trim()) return;

    const nowIso = new Date().toISOString();
    const todayDate = getTodayDateISO();
    const trimmedExpiresAt = expiresAt.trim() || undefined;
    const resolvedTargetClass =
      targetAudience === 'Class' && targetClass ? (targetClass as ClassLevel) : undefined;

    if (editingNotice) {
      const updated: Notice = {
        ...editingNotice,
        title: title.trim(),
        content: content.trim(),
        category,
        targetAudience,
        targetClass: resolvedTargetClass,
        isImportant,
        isPinned,
        showAsPopup: isPinned,
        bannerImageUrl: bannerImageUrl || undefined,
        expiresAt: trimmedExpiresAt,
        publishedAt: nowIso,
      };
      StorageService.updateNotice(updated);
    } else {
      const newNotice: Notice = {
        id: `not_${Date.now()}`,
        title: title.trim(),
        content: content.trim(),
        date: todayDate,
        publishedAt: nowIso,
        category,
        targetAudience,
        targetClass: resolvedTargetClass,
        author: currentUser.name,
        isImportant,
        isPinned,
        showAsPopup: isPinned,
        bannerImageUrl: bannerImageUrl || undefined,
        expiresAt: trimmedExpiresAt,
      };
      StorageService.addNotice(newNotice);
    }

    setNotices(StorageService.getNotices());
    setShowAddModal(false);
    setEditingNotice(null);
    setTitle('');
    setContent('');
    setBannerImageUrl('');
  };

  const sortedNotices = useMemo(() => sortNoticesWithPinnedFirst(notices), [notices]);
  const pinnedNotices = useMemo(() => sortedNotices.filter((n) => n.isPinned), [sortedNotices]);

  const filteredNotices = sortedNotices.filter((n) => {
    if (categoryFilter === 'pinned' && !n.isPinned) return false;
    if (categoryFilter !== 'all' && categoryFilter !== 'pinned' && n.category !== categoryFilter) return false;
    if (searchTerm.trim() !== '') {
      const q = searchTerm.toLowerCase();
      return n.title.toLowerCase().includes(q) || n.content.toLowerCase().includes(q);
    }
    return true;
  });

  const noticeLauncherItems: LauncherTileItem[] = [
    {
      id: 'all',
      label: language === 'bn' ? 'সকল নোটিশ' : 'All Notices',
      icon: Layers,
      color: 'blue',
      active: categoryFilter === 'all',
      badge: notices.length,
      onClick: () => setCategoryFilter('all'),
    },
    {
      id: 'pinned',
      label: language === 'bn' ? 'পিন ও পপ-আপ' : 'Pinned Pop-Ups',
      icon: Pin,
      color: 'indigo',
      active: categoryFilter === 'pinned',
      badge: pinnedNotices.length > 0 ? pinnedNotices.length : undefined,
      onClick: () => setCategoryFilter('pinned'),
    },
    {
      id: 'General',
      label: language === 'bn' ? 'সাধারণ' : 'General',
      icon: Bell,
      color: 'teal',
      active: categoryFilter === 'General',
      onClick: () => setCategoryFilter('General'),
    },
    {
      id: 'Academic',
      label: language === 'bn' ? 'একাডেমিক' : 'Academic',
      icon: BookOpen,
      color: 'purple',
      active: categoryFilter === 'Academic',
      onClick: () => setCategoryFilter('Academic'),
    },
    {
      id: 'Exam',
      label: language === 'bn' ? 'পরীক্ষা' : 'Exam',
      icon: Calendar,
      color: 'amber',
      active: categoryFilter === 'Exam',
      onClick: () => setCategoryFilter('Exam'),
    },
    {
      id: 'Emergency',
      label: language === 'bn' ? 'জরুরি' : 'Emergency',
      icon: AlertCircle,
      color: 'red',
      active: categoryFilter === 'Emergency',
      onClick: () => setCategoryFilter('Emergency'),
    },
    ...(canPost
      ? [
          {
            id: 'publish',
            label: language === 'bn' ? 'নতুন নোটিশ' : 'Publish',
            icon: Plus,
            color: 'green' as const,
            onClick: handleOpenAdd,
          },
        ]
      : []),
  ];

  const popupEligibleNotices = useMemo(
    () => sortedNotices.filter((n) => Boolean(n.isPinned) && !isNoticeExpired(n)),
    [sortedNotices]
  );

  return (
    <div className="space-y-5">
      {/* App-Launcher Icon Tile Grid */}
      <LauncherIconGrid items={noticeLauncherItems} columns={6} compact />

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-extrabold text-slate-900">
            {language === 'bn' ? 'বিদ্যালয়ের নোটিশ বোর্ড ও পপ-আপ ঘোষণা' : 'School Notice Board & Pop-Up Bulletins'}
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            {language === 'bn'
              ? 'শুধুমাত্র পিন করা নোটিশ প্রতিবার লগইনে সবার আগে পপ-আপ হিসেবে দেখাবে; পিন না থাকলে সরাসরি লগইন করা যাবে'
              : 'Only pinned notices appear as login pop-ups to read first; unpinned notices allow direct login'}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {popupEligibleNotices.length > 0 && (
            <button
              type="button"
              onClick={() => setPreviewNotices(popupEligibleNotices)}
              className="flex items-center space-x-1.5 px-3 py-2 bg-indigo-50 hover:bg-indigo-100 text-indigo-800 border border-indigo-200 rounded-xl text-xs font-bold transition-colors"
            >
              <Eye className="w-4 h-4" />
              <span>
                {language === 'bn'
                  ? `পপ-আপ প্রিভিউ (${toBnNumber(popupEligibleNotices.length)})`
                  : `Preview Pop-Ups (${popupEligibleNotices.length})`}
              </span>
            </button>
          )}
          {canPost && (
            <button
              onClick={handleOpenAdd}
              className="flex items-center space-x-1.5 px-3.5 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-xs font-bold shadow-xs"
            >
              <Plus className="w-4 h-4" />
              <span>{language === 'bn' ? 'নতুন নোটিশ জারি করুন' : 'Publish Notice'}</span>
            </button>
          )}
        </div>
      </div>

      {canPost && syncStatus?.error && (
        <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 flex items-start gap-2">
          <AlertCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" />
          <div>
            <strong className="font-bold">
              {language === 'bn' ? 'ক্লাউড সিঙ্ক সতর্কতা:' : 'Cloud Sync Alert:'}
            </strong>{' '}
            <span>{syncStatus.error}</span>
          </div>
        </div>
      )}

      {/* Filter and Search */}
      <div className="p-4 bg-white rounded-2xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row gap-3 text-xs">
        <div className="relative flex-1">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder={language === 'bn' ? 'শিরোনাম বা বিবরণ দিয়ে খুঁজুন...' : 'Search notices by keyword...'}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-lg focus:ring-2 focus:ring-blue-500 bg-slate-50 focus:bg-white"
          />
        </div>
        <div className="sm:w-56">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
          >
            <option value="all">{language === 'bn' ? 'সকল ক্যাটাগরি' : 'All Categories'}</option>
            <option value="pinned">{language === 'bn' ? 'পিন করা পপ-আপ' : 'Pinned Pop-Ups'}</option>
            <option value="General">General (সাধারণ)</option>
            <option value="Academic">Academic (একাডেমিক)</option>
            <option value="Exam">Exam Schedule (পরীক্ষা)</option>
            <option value="Holiday">Holiday (ছুটি)</option>
            <option value="Emergency">Emergency (জরুরি)</option>
          </select>
        </div>
      </div>

      {/* Notices List */}
      <div className="space-y-4">
        {filteredNotices.length === 0 ? (
          <div className="p-8 bg-white rounded-xl border border-slate-200 text-center text-xs text-slate-500">
            {language === 'bn' ? 'কোনো নোটিশ পাওয়া যায়নি।' : 'No notices found.'}
          </div>
        ) : (
          filteredNotices.map((notice) => {
            const safeBannerSrc = sanitizeSafeMediaUrl(notice.bannerImageUrl);
            return (
              <div
                key={notice.id}
                className={`p-5 bg-white rounded-xl border transition-all ${
                  notice.isPinned
                    ? 'border-indigo-300 bg-indigo-50/15 shadow-xs'
                    : notice.isImportant
                    ? 'border-amber-300 bg-amber-50/20 shadow-xs'
                    : 'border-slate-200 shadow-xs'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[11px] text-slate-500">
                    <span className="font-bold uppercase tracking-wide text-blue-700">{notice.category}</span>
                    {notice.isPinned && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span
                          className={`inline-flex items-center gap-1 font-bold ${
                            isNoticeExpired(notice) ? 'text-rose-600' : 'text-indigo-700'
                          }`}
                        >
                          <Pin className="w-3 h-3" />
                          <span>
                            {isNoticeExpired(notice)
                              ? language === 'bn'
                                ? 'পিন করা (মেয়াদ শেষ · পপ-আপ বন্ধ)'
                                : 'Pinned (Expired · Pop-Up Off)'
                              : language === 'bn'
                              ? 'পিন করা পপ-আপ'
                              : 'Pinned Pop-Up Ad'}
                          </span>
                        </span>
                      </>
                    )}
                    {notice.isImportant && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="inline-flex items-center gap-1 font-bold text-amber-700">
                          <AlertCircle className="w-3 h-3" />
                          <span>{language === 'bn' ? 'জরুরি / গুরুত্বপূর্ণ' : 'Urgent / Important'}</span>
                        </span>
                      </>
                    )}
                    <span aria-hidden="true">·</span>
                    <span>
                      Target:{' '}
                      <strong className="text-slate-700">
                        {notice.targetAudience}
                        {notice.targetAudience === 'Class' && notice.targetClass ? ` (${notice.targetClass})` : ''}
                      </strong>
                    </span>
                  </div>
                  <div className="flex items-center space-x-2 text-[11px] text-slate-400 tabular-nums">
                    <Calendar className="w-3.5 h-3.5" />
                    <span>{notice.date}</span>
                    {notice.expiresAt && (
                      <span className={isNoticeExpired(notice) ? 'text-rose-600 font-bold' : 'text-slate-500'}>
                        ({language === 'bn' ? (isNoticeExpired(notice) ? 'মেয়াদ শেষ:' : 'মেয়াদ:') : isNoticeExpired(notice) ? 'Expired:' : 'Exp:'}{' '}
                        {notice.expiresAt})
                      </span>
                    )}
                  </div>
                </div>

                {safeBannerSrc && (
                  <div className="mt-3 rounded-lg overflow-hidden border border-slate-200 bg-slate-50">
                    <img
                      src={safeBannerSrc}
                      alt={notice.title}
                      referrerPolicy="no-referrer"
                      className="w-full max-h-56 object-contain mx-auto"
                    />
                  </div>
                )}

                <h3 className="text-sm font-bold text-slate-900 mt-3">{notice.title}</h3>
                <p className="text-xs text-slate-700 mt-2 leading-relaxed whitespace-pre-line bg-slate-50 p-4 rounded-lg border border-slate-100">
                  {notice.content}
                </p>

                <div className="mt-4 pt-3 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500">
                  <span>
                    Published by: <strong className="text-slate-800">{notice.author}</strong>
                  </span>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setPreviewNotices([notice])}
                      className="inline-flex items-center space-x-1 px-2 py-1 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 font-semibold transition-colors whitespace-nowrap shrink-0"
                      title={language === 'bn' ? 'পপ-আপ হিসেবে দেখুন' : 'Preview as Pop-Up'}
                    >
                      <Eye className="w-3.5 h-3.5" />
                      <span>{language === 'bn' ? 'পপ-আপ দেখুন' : 'Preview'}</span>
                    </button>
                    {activeRole !== 'student' && activeRole !== 'guardian' && (
                      <button
                        type="button"
                        onClick={() => setDispatchNotice(notice)}
                        className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-700 border border-emerald-200 font-semibold transition-colors whitespace-nowrap shrink-0"
                        title={
                          language === 'bn'
                            ? 'অভিভাবক ও শিক্ষকদের Call / SMS / WhatsApp পাঠান'
                            : 'Call / SMS / WhatsApp this notice'
                        }
                      >
                        <Send className="w-3.5 h-3.5" />
                        <span>{language === 'bn' ? 'কল / SMS / WhatsApp' : 'Call / SMS / WA'}</span>
                      </button>
                    )}
                    {canPost && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleTogglePinNotice(notice)}
                          className={`inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg font-semibold transition-colors ${
                            notice.isPinned
                              ? 'bg-indigo-600 text-white hover:bg-indigo-700'
                              : 'bg-indigo-50 text-indigo-700 hover:bg-indigo-100 border border-indigo-200'
                          }`}
                          title={
                            notice.isPinned
                              ? language === 'bn'
                                ? 'পিন সরান'
                                : 'Unpin Notice'
                              : language === 'bn'
                              ? 'পিন করুন (পপ-আপ বিজ্ঞাপন হিসেবে দেখাবে)'
                              : 'Pin as Pop-Up Ad'
                          }
                        >
                          {notice.isPinned ? <PinOff className="w-3.5 h-3.5" /> : <Pin className="w-3.5 h-3.5" />}
                          <span>
                            {notice.isPinned
                              ? language === 'bn'
                                ? 'পিন করা'
                                : 'Pinned'
                              : language === 'bn'
                              ? 'পিন করুন'
                              : 'Pin Pop-Up'}
                          </span>
                        </button>
                        <button
                          onClick={() => handleOpenEdit(notice)}
                          className="p-1.5 text-slate-400 hover:text-blue-600 hover:bg-blue-50 rounded-lg transition-colors"
                          title={language === 'bn' ? 'নোটিশ এডিট করুন' : 'Edit Notice'}
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        {(activeRole === 'super_admin' || activeRole === 'admin' || activeRole === 'master_admin') && (
                          <button
                            onClick={() => handleDeleteNotice(notice.id)}
                            className="p-1.5 text-slate-400 hover:text-rose-600 hover:bg-rose-50 rounded-lg transition-colors"
                            title={language === 'bn' ? 'নোটিশ মুছে ফেলুন' : 'Delete Notice'}
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </>
                    )}
                    <button
                      onClick={() => window.print()}
                      className="flex items-center space-x-1 px-2 py-1 text-blue-600 hover:text-blue-800 font-semibold"
                    >
                      <Printer className="w-3.5 h-3.5" />
                      <span>Print Notice</span>
                    </button>
                  </div>
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Add / Edit Notice Modal */}
      {canPost && showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-lg w-full p-6 text-xs max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-bold text-slate-900 text-sm">
                {editingNotice
                  ? language === 'bn'
                    ? 'নোটিশ সংশোধন (Edit Notice)'
                    : 'Edit Notice'
                  : language === 'bn'
                  ? 'নতুন নোটিশ জারি করুন (Post Notice)'
                  : 'Post New Notice'}
              </h3>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-4 h-4" />
              </button>
            </div>
            <form onSubmit={handlePostNotice} className="mt-4 space-y-3">
              <div>
                <label className="block font-semibold mb-1">Notice Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Schedule of Annual Sports Day 2026"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg font-bold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1">Category</label>
                  <select
                    value={category}
                    onChange={(e) => setCategory(e.target.value as Notice['category'])}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  >
                    <option value="General">General</option>
                    <option value="Academic">Academic</option>
                    <option value="Exam">Exam Schedule</option>
                    <option value="Holiday">Holiday</option>
                    <option value="Emergency">Emergency</option>
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1">Target Audience</label>
                  <select
                    value={targetAudience}
                    onChange={(e) => setTargetAudience(e.target.value as Notice['targetAudience'])}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  >
                    <option value="All">All School (সবার জন্য)</option>
                    <option value="Teachers">Teachers & Staff Only</option>
                    <option value="Guardians">Guardians & Parents</option>
                    <option value="Class">Class Specific</option>
                  </select>
                </div>
              </div>

              {targetAudience === 'Class' && (
                <div>
                  <label className="block font-semibold mb-1">
                    {language === 'bn' ? 'নির্দিষ্ট শ্রেণি নির্বাচন করুন' : 'Select Target Class'}
                  </label>
                  <select
                    value={targetClass}
                    onChange={(e) => setTargetClass(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-semibold"
                  >
                    {managedClassNames.map((cls) => (
                      <option key={cls} value={cls}>
                        {cls}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block font-semibold mb-1">Notice Content / Body *</label>
                <textarea
                  rows={4}
                  required
                  placeholder="Write notice details in Bengali or English..."
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg leading-relaxed"
                />
              </div>

              {/* Optional Banner / Poster Image for Pop-Up Ads */}
              <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-2">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-800 flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-indigo-600" />
                    <span>
                      {language === 'bn'
                        ? 'ব্যানার / পোস্টার ছবি (ঐচ্ছিক — পপ-আপ অ্যাডের জন্য)'
                        : 'Banner / Poster Image (Optional — for Pop-Up Ad)'}
                    </span>
                  </span>
                  <div className="flex items-center gap-1.5">
                    <label className="px-2.5 py-1 bg-white hover:bg-indigo-50 border border-indigo-200 text-indigo-700 rounded-lg font-semibold cursor-pointer">
                      {bannerImageUrl
                        ? language === 'bn'
                          ? 'পরিবর্তন'
                          : 'Change'
                        : language === 'bn'
                        ? 'ছবি যোগ করুন'
                        : 'Upload Banner'}
                      <input type="file" accept="image/*" onChange={handleBannerUpload} className="hidden" />
                    </label>
                    {bannerImageUrl && (
                      <button
                        type="button"
                        onClick={() => setBannerImageUrl('')}
                        className="px-2 py-1 bg-white hover:bg-rose-50 border border-rose-200 text-rose-600 rounded-lg font-semibold"
                      >
                        {language === 'bn' ? 'মুছুন' : 'Remove'}
                      </button>
                    )}
                  </div>
                </div>
                {bannerImageUrl && (
                  <img
                    src={bannerImageUrl}
                    alt="Notice Banner Preview"
                    className="w-full max-h-36 object-contain rounded-lg border border-slate-200 bg-white"
                  />
                )}
              </div>

              {/* Pop-Up & Pin Options */}
              <div className="p-3 bg-indigo-50/50 border border-indigo-200 rounded-xl space-y-2.5">
                <label className="flex items-start space-x-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={isPinned}
                    onChange={(e) => {
                      const checked = e.target.checked;
                      setIsPinned(checked);
                      if (checked && expiresAt && isNoticeExpired({ expiresAt })) {
                        setExpiresAt('');
                      }
                    }}
                    className="w-4 h-4 mt-0.5 text-indigo-600 rounded"
                  />
                  <div>
                    <span className="font-bold text-indigo-950 block">
                      {language === 'bn'
                        ? 'নোটিশটি পিন করুন (লগইনে Pop-Up Ad হিসেবে ভাসবে)'
                        : 'Pin Notice (Displays as Pop-Up Ad on Every Login)'}
                    </span>
                    <span className="text-[11px] text-indigo-700 block">
                      {language === 'bn'
                        ? 'পিন করা থাকলে মেয়াদ শেষ না হওয়া পর্যন্ত যতবার লগইন করবে ততবার সবাইকে আগে পড়তে হবে। পিন না করলে সরাসরি লগইন করে কাজ করা যাবে।'
                        : 'Appears first on every login until unpinned or the end date passes. Unpinned notices allow direct login.'}
                    </span>
                  </div>
                </label>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-indigo-200/70">
                  <label className="flex items-center space-x-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={isImportant}
                      onChange={(e) => setIsImportant(e.target.checked)}
                      className="w-4 h-4 text-amber-600 rounded"
                    />
                    <span className="font-semibold text-slate-700">
                      {language === 'bn' ? 'জরুরি / গুরুত্বপূর্ণ চিহ্ন' : 'Urgent / Important'}
                    </span>
                  </label>
                  <div className="flex items-center space-x-1.5">
                    <span className="text-[11px] text-slate-600 font-medium">
                      {language === 'bn' ? 'পপ-আপ শেষ তারিখ (ঐচ্ছিক):' : 'Auto-Stop After Date:'}
                    </span>
                    <input
                      type="date"
                      value={expiresAt}
                      onChange={(e) => setExpiresAt(e.target.value)}
                      className="px-2 py-1 border border-slate-200 bg-white rounded-md text-[11px]"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-3 py-1.5 border border-slate-200 rounded-lg text-slate-700"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded-lg font-semibold"
                >
                  {editingNotice
                    ? language === 'bn'
                      ? 'পরিবর্তন সংরক্ষণ করুন'
                      : 'Save Changes'
                    : language === 'bn'
                    ? 'নোটিশ জারি করুন'
                    : 'Publish Notice'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Manual Pop-Up Preview Modal */}
      <NoticePopupModal
        isOpen={previewNotices.length > 0}
        notices={previewNotices}
        isPreview={true}
        onAcknowledge={() => setPreviewNotices([])}
        onDismissSession={() => setPreviewNotices([])}
        onCloseAll={() => setPreviewNotices([])}
      />

      {/* Call / SMS / WhatsApp Dispatch Modal for Notice */}
      {dispatchNotice && (
        <CommunicationDispatchModal
          isOpen={Boolean(dispatchNotice)}
          onClose={() => setDispatchNotice(null)}
          title={
            language === 'bn'
              ? `নোটিশ পাঠান: ${dispatchNotice.title}`
              : `Send Notice: ${dispatchNotice.title}`
          }
          subtitle={
            language === 'bn'
              ? `লক্ষ্য: ${dispatchNotice.targetAudience}${
                  dispatchNotice.targetAudience === 'Class' && dispatchNotice.targetClass
                    ? ` (${dispatchNotice.targetClass})`
                    : ''
                } · সরাসরি Call, SMS বা WhatsApp করুন`
              : `Audience: ${dispatchNotice.targetAudience}${
                  dispatchNotice.targetAudience === 'Class' && dispatchNotice.targetClass
                    ? ` (${dispatchNotice.targetClass})`
                    : ''
                } · Call, SMS or WhatsApp directly`
          }
          recipients={resolveNoticeRecipients({
            notice: dispatchNotice,
            students: StorageService.getStudents(),
            staff: StorageService.getStaff(),
            schoolName: schoolDisplayName,
            lang: language === 'bn' ? 'bn' : 'en',
          })}
          defaultMessage={buildNoticeShareMessage(
            dispatchNotice,
            schoolDisplayName,
            language === 'bn' ? 'bn' : 'en'
          )}
          contextLabel={`Notice: ${dispatchNotice.title}`}
          filterTabs={
            dispatchNotice.targetAudience === 'All' || !dispatchNotice.targetAudience
              ? [
                  { id: 'all', label: language === 'bn' ? 'সকল' : 'All' },
                  { id: 'guardian', label: language === 'bn' ? 'অভিভাবক' : 'Guardians' },
                  { id: 'teacher', label: language === 'bn' ? 'শিক্ষক ও স্টাফ' : 'Teachers & Staff' },
                ]
              : undefined
          }
        />
      )}
    </div>
  );
};
