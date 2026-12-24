import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  BarChart3,
  BookOpen,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Clock,
  Eye,
  FileSpreadsheet,
  Filter,
  Layers,
  Printer,
  RotateCcw,
  Search,
  TrendingUp,
  Users,
  X,
  XCircle,
} from 'lucide-react';
import { ClassInfo, Exam, MarksEntry, SchoolProfile, Student, Subject } from '../../types';
import { DEFAULT_SCHOOL_LOGO } from '../../data/schoolLogo';
import { useLanguage } from '../../context/LanguageContext';
import { formatClassOptionLabel } from '../../utils/academicClasses';
import { formatGroupName } from '../../utils/i18n';
import {
  SubjectAnalyticsMode,
  SubjectResultStatus,
  SubjectStudentOutcome,
  SubjectWiseRow,
  buildSubjectWiseCsv,
  buildSubjectWisePrintHtml,
  computeSubjectWiseAnalytics,
} from '../../utils/subjectWiseAnalytics';
import { QuickCommButtons } from '../common/CommunicationDispatchModal';

interface SubjectWiseResultsViewProps {
  exam?: Exam | null;
  school: SchoolProfile;
  students: Student[];
  subjects: Subject[];
  marks: MarksEntry[];
  academicClasses: ClassInfo[];
  activeClassInfos: ClassInfo[];
  getSubjectsForStudent: (student: Student, classSubjects: Subject[]) => Subject[];
  onOpenMarksheet: (student: Student) => void;
}

type StatusQuickFilter = 'all' | 'graded' | 'has_fail' | 'all_pass' | 'pending';
type SortOption = 'fail_desc' | 'pass_asc' | 'pass_desc' | 'avg_desc' | 'name_asc';
type DrillFilterTab = 'all' | 'passed' | 'failed' | 'aplus' | 'pending';

interface DrillDownTarget {
  titleBn: string;
  titleEn: string;
  subtitle: string;
  outcomes: SubjectStudentOutcome[];
  isGrouped: boolean;
  fullMarksLabel: string;
}

export const SubjectWiseResultsView: React.FC<SubjectWiseResultsViewProps> = ({
  exam,
  school,
  students,
  subjects,
  marks,
  academicClasses,
  activeClassInfos,
  getSubjectsForStudent,
  onOpenMarksheet,
}) => {
  const { language, toBnNumber } = useLanguage();
  const isBn = language === 'bn';
  const fmt = (val: string | number) => (isBn ? toBnNumber(val) : String(val));

  const [classScope, setClassScope] = useState<string>('all');
  const [sectionFilter, setSectionFilter] = useState<string>('all');
  const [shiftFilter, setShiftFilter] = useState<string>('all');
  const [groupFilter, setGroupFilter] = useState<string>('all');
  const [calcMode, setCalcMode] = useState<SubjectAnalyticsMode>('combined');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<StatusQuickFilter>('all');
  const [sortBy, setSortBy] = useState<SortOption>('name_asc');
  const [expandedKeys, setExpandedKeys] = useState<Record<string, boolean>>({});
  const [drillTarget, setDrillTarget] = useState<DrillDownTarget | null>(null);
  const [drillTab, setDrillTab] = useState<DrillFilterTab>('all');
  const [drillSearch, setDrillSearch] = useState<string>('');
  const [exportNotice, setExportNotice] = useState<string | null>(null);

  const analytics = useMemo(
    () =>
      computeSubjectWiseAnalytics({
        students,
        subjects,
        marks,
        academicClasses,
        examId: exam?.id,
        classFilter: classScope,
        sectionFilter,
        shiftFilter,
        groupFilter,
        mode: calcMode,
        getSubjectsForStudent,
      }),
    [
      students,
      subjects,
      marks,
      academicClasses,
      exam?.id,
      classScope,
      sectionFilter,
      shiftFilter,
      groupFilter,
      calcMode,
      getSubjectsForStudent,
    ]
  );

  const visibleRows = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const filtered = analytics.rows.filter((r) => {
      if (q) {
        const hay = `${r.displayNameEn} ${r.displayNameBn} ${r.codes.join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (statusFilter === 'graded' && r.gradedCount === 0) return false;
      if (statusFilter === 'has_fail' && r.failedCount === 0) return false;
      if (statusFilter === 'all_pass' && !(r.gradedCount > 0 && r.failedCount === 0)) return false;
      if (statusFilter === 'pending' && r.gradedCount > 0) return false;
      return true;
    });

    const sorted = [...filtered];
    sorted.sort((a, b) => {
      if (sortBy === 'fail_desc') {
        if (b.failedCount !== a.failedCount) return b.failedCount - a.failedCount;
        return a.passRate - b.passRate;
      }
      if (sortBy === 'pass_asc') {
        if ((a.gradedCount > 0) !== (b.gradedCount > 0)) return a.gradedCount > 0 ? -1 : 1;
        if (a.passRate !== b.passRate) return a.passRate - b.passRate;
        return b.failedCount - a.failedCount;
      }
      if (sortBy === 'pass_desc') {
        if ((a.gradedCount > 0) !== (b.gradedCount > 0)) return a.gradedCount > 0 ? -1 : 1;
        return b.passRate - a.passRate;
      }
      if (sortBy === 'avg_desc') {
        if ((a.gradedCount > 0) !== (b.gradedCount > 0)) return a.gradedCount > 0 ? -1 : 1;
        return b.averagePct - a.averagePct;
      }
      if ((a.gradedCount > 0) !== (b.gradedCount > 0)) return a.gradedCount > 0 ? -1 : 1;
      return (isBn ? a.displayNameBn : a.displayNameEn).localeCompare(
        isBn ? b.displayNameBn : b.displayNameEn
      );
    });
    return sorted;
  }, [analytics.rows, searchQuery, statusFilter, sortBy, isBn]);

  const gradedSubjectsForHighlight = useMemo(
    () => analytics.rows.filter((r) => r.gradedCount > 0),
    [analytics.rows]
  );

  const weakestSubject = useMemo(() => {
    if (gradedSubjectsForHighlight.length === 0) return null;
    const withFail = gradedSubjectsForHighlight.filter((r) => r.failedCount > 0);
    if (withFail.length === 0) return null;
    return [...withFail].sort((a, b) => {
      if (a.passRate !== b.passRate) return a.passRate - b.passRate;
      return b.failedCount - a.failedCount;
    })[0];
  }, [gradedSubjectsForHighlight]);

  const topSubject = useMemo(() => {
    if (gradedSubjectsForHighlight.length === 0) return null;
    return [...gradedSubjectsForHighlight].sort((a, b) => {
      if (b.passRate !== a.passRate) return b.passRate - a.passRate;
      return b.averagePct - a.averagePct;
    })[0];
  }, [gradedSubjectsForHighlight]);

  const toggleExpand = (key: string) => {
    setExpandedKeys((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const resetFilters = () => {
    setClassScope('all');
    setSectionFilter('all');
    setShiftFilter('all');
    setGroupFilter('all');
    setSearchQuery('');
    setStatusFilter('all');
    setSortBy('name_asc');
  };

  const hasActiveFilters =
    classScope !== 'all' ||
    sectionFilter !== 'all' ||
    shiftFilter !== 'all' ||
    groupFilter !== 'all' ||
    searchQuery.trim() !== '' ||
    statusFilter !== 'all';

  const openSubjectDrillDown = (row: SubjectWiseRow, initialTab: DrillFilterTab = 'all') => {
    const scopeText =
      classScope === 'all'
        ? isBn
          ? `পুরো স্কুল (${fmt(row.classBreakdown.length)} শ্রেণি)`
          : `Whole School (${row.classBreakdown.length} classes)`
        : row.classNames[0] || classScope;
    setDrillTab(initialTab);
    setDrillSearch('');
    setDrillTarget({
      titleBn: row.displayNameBn,
      titleEn: row.displayNameEn,
      subtitle: `${scopeText} • ${isBn ? 'পূর্ণমান' : 'Full Marks'}: ${fmt(row.fullMarksLabel)}`,
      outcomes: row.students,
      isGrouped: row.isGrouped,
      fullMarksLabel: row.fullMarksLabel,
    });
  };

  const openClassBreakdownDrillDown = (
    row: SubjectWiseRow,
    clsName: string,
    outcomes: SubjectStudentOutcome[],
    fullMarksLabel: string,
    initialTab: DrillFilterTab = 'all'
  ) => {
    setDrillTab(initialTab);
    setDrillSearch('');
    setDrillTarget({
      titleBn: `${row.displayNameBn} — ${clsName}`,
      titleEn: `${row.displayNameEn} — ${clsName}`,
      subtitle: `${isBn ? 'নির্দিষ্ট শ্রেণি' : 'Class'} • ${isBn ? 'পূর্ণমান' : 'Full Marks'}: ${fmt(fullMarksLabel)}`,
      outcomes,
      isGrouped: row.isGrouped,
      fullMarksLabel,
    });
  };

  const buildFilterSummaryText = () => {
    const parts: string[] = [];
    if (sectionFilter !== 'all') parts.push(`${isBn ? 'শাখা' : 'Section'}: ${sectionFilter}`);
    if (shiftFilter !== 'all') parts.push(`${isBn ? 'শিফট' : 'Shift'}: ${shiftFilter}`);
    if (groupFilter !== 'all') parts.push(`${isBn ? 'বিভাগ' : 'Group'}: ${groupFilter}`);
    return parts.join(' | ');
  };

  const triggerNotice = (msg: string) => {
    setExportNotice(msg);
    setTimeout(() => setExportNotice(null), 4500);
  };

  const handleDownloadPrintHtml = () => {
    const html = buildSubjectWisePrintHtml({
      school,
      defaultLogoUrl: DEFAULT_SCHOOL_LOGO,
      exam,
      analytics,
      rows: visibleRows,
      language: isBn ? 'bn' : 'en',
      mode: calcMode,
      filtersSummary: buildFilterSummaryText(),
      includeClassBreakdown: classScope === 'all',
    });
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const scopeSlug = classScope === 'all' ? 'Whole_School' : classScope.replace(/\s+/g, '_');
    a.href = url;
    a.download = `Subject_Wise_Result_${scopeSlug}_${new Date().toISOString().split('T')[0]}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    triggerNotice(
      isBn
        ? 'প্রিন্টযোগ্য A4 রিপোর্ট ফাইল ডাউনলোড হয়েছে! ওপেন করে Print / Save as PDF করুন।'
        : 'Printable A4 report downloaded! Open it to Print or Save as PDF.'
    );
  };

  const handleExportCsv = () => {
    const csv = buildSubjectWiseCsv(visibleRows, isBn ? 'bn' : 'en', classScope === 'all');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const scopeSlug = classScope === 'all' ? 'Whole_School' : classScope.replace(/\s+/g, '_');
    a.href = url;
    a.download = `Subject_Wise_Result_${scopeSlug}_${new Date().toISOString().split('T')[0]}.csv`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    triggerNotice(
      isBn
        ? 'Excel (CSV) ফাইল সফলভাবে ডাউনলোড হয়েছে।'
        : 'Excel (CSV) report downloaded successfully.'
    );
  };

  const filteredDrillOutcomes = useMemo(() => {
    if (!drillTarget) return [];
    const q = drillSearch.trim().toLowerCase();
    return drillTarget.outcomes.filter((o) => {
      if (drillTab === 'passed' && o.status !== 'passed') return false;
      if (drillTab === 'failed' && o.status !== 'failed') return false;
      if (drillTab === 'aplus' && o.grade !== 'A+') return false;
      if (drillTab === 'pending' && o.status !== 'pending') return false;
      if (q) {
        const hay = `${o.student.nameEn} ${o.student.nameBn} ${o.student.studentId} ${o.student.roll} ${o.className} ${o.section}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [drillTarget, drillTab, drillSearch]);

  const drillCounts = useMemo(() => {
    if (!drillTarget) return { all: 0, passed: 0, failed: 0, aplus: 0, pending: 0 };
    let passed = 0;
    let failed = 0;
    let aplus = 0;
    let pending = 0;
    for (const o of drillTarget.outcomes) {
      if (o.status === 'passed') passed++;
      else if (o.status === 'failed') failed++;
      else pending++;
      if (o.grade === 'A+') aplus++;
    }
    return { all: drillTarget.outcomes.length, passed, failed, aplus, pending };
  }, [drillTarget]);

  const statusBadge = (status: SubjectResultStatus, grade: string) => {
    if (status === 'pending') {
      return (
        <span className="px-2 py-0.5 rounded-md bg-slate-100 text-slate-600 text-[10px] font-bold">
          {isBn ? 'বাকি' : 'Pending'}
        </span>
      );
    }
    if (status === 'failed') {
      return (
        <span className="px-2 py-0.5 rounded-md bg-rose-100 text-rose-700 text-[10px] font-bold">
          {isBn ? 'ফেল' : 'Fail'} ({grade})
        </span>
      );
    }
    return (
      <span className="px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-700 text-[10px] font-bold">
        {grade}
      </span>
    );
  };

  const s = analytics.summary;

  return (
    <div className="space-y-4">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-11 h-11 rounded-xl bg-indigo-50 border border-indigo-100 flex items-center justify-center shrink-0">
            <BarChart3 className="w-5 h-5 text-indigo-600" />
          </div>
          <div>
            <h3 className="text-sm sm:text-base font-bold text-slate-900">
              {isBn
                ? 'বিষয় ভিত্তিক ফলাফল ও পাসের হার বিশ্লেষণ'
                : 'Subject-wise Results & Pass/Fail Analytics'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              {exam
                ? `${isBn ? exam.nameBn || exam.nameEn : exam.nameEn || exam.nameBn} • `
                : ''}
              {isBn ? s.scopeLabelBn : s.scopeLabelEn} —{' '}
              {isBn
                ? 'প্রতিটি বিষয়ে পাস-ফেলের সংখ্যা, শতকরা হার, গ্রেড বিভাজন ও শ্রেণিভিত্তিক তুলনা'
                : 'Pass/fail counts, percentages, grade distribution & class-level breakdown'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleExportCsv}
            disabled={visibleRows.length === 0}
            className="flex items-center gap-1.5 px-3 py-2 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 text-emerald-800 rounded-xl text-xs font-bold disabled:opacity-50"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            <span>{isBn ? 'Excel / CSV' : 'Export CSV'}</span>
          </button>
          <button
            onClick={handleDownloadPrintHtml}
            disabled={visibleRows.length === 0}
            className="flex items-center gap-1.5 px-3.5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold shadow-xs disabled:opacity-50"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>{isBn ? 'প্রিন্ট / PDF (A4)' : 'Print / PDF (A4)'}</span>
          </button>
        </div>
      </div>

      {exportNotice && (
        <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-between gap-2">
          <span className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-600" />
            {exportNotice}
          </span>
          <button onClick={() => setExportNotice(null)} className="text-emerald-700 hover:text-emerald-950">
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {/* Filter & Controls Card */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs p-3.5 sm:p-4 space-y-3 text-xs">
        <div className="flex flex-wrap items-center gap-2.5">
          {/* Scope Selector: Whole School vs Specific Class */}
          <div className="flex items-center gap-1.5 bg-indigo-50/70 border border-indigo-200 rounded-xl px-2.5 py-1.5">
            <Layers className="w-3.5 h-3.5 text-indigo-600 shrink-0" />
            <span className="font-bold text-indigo-900">{isBn ? 'পরিসর:' : 'Scope:'}</span>
            <select
              value={classScope}
              onChange={(e) => {
                setClassScope(e.target.value);
                setSectionFilter('all');
                setShiftFilter('all');
                setGroupFilter('all');
                setExpandedKeys({});
              }}
              className="bg-transparent font-bold text-indigo-800 focus:outline-none cursor-pointer"
            >
              <option value="all">
                {isBn ? 'পুরো স্কুল (সকল শ্রেণি)' : 'Whole School (All Classes)'}
              </option>
              {activeClassInfos.map((cls) => (
                <option key={cls.id} value={cls.name}>
                  {formatClassOptionLabel(cls, language)}
                </option>
              ))}
            </select>
          </div>

          {/* Section Filter */}
          <select
            value={sectionFilter}
            onChange={(e) => setSectionFilter(e.target.value)}
            className="px-2.5 py-1.5 border border-slate-200 rounded-xl bg-white font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">{isBn ? 'সকল শাখা (Section)' : 'All Sections'}</option>
            {analytics.availableSections.map((sec) => (
              <option key={sec} value={sec}>
                {isBn ? `শাখা: ${sec}` : `Section: ${sec}`}
              </option>
            ))}
          </select>

          {/* Shift Filter */}
          <select
            value={shiftFilter}
            onChange={(e) => setShiftFilter(e.target.value)}
            className="px-2.5 py-1.5 border border-slate-200 rounded-xl bg-white font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          >
            <option value="all">{isBn ? 'সকল শিফট (Shift)' : 'All Shifts'}</option>
            {analytics.availableShifts.map((sh) => (
              <option key={sh} value={sh}>
                {sh}
              </option>
            ))}
          </select>

          {/* Group Filter */}
          {analytics.availableGroups.length > 1 && (
            <select
              value={groupFilter}
              onChange={(e) => setGroupFilter(e.target.value)}
              className="px-2.5 py-1.5 border border-slate-200 rounded-xl bg-white font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="all">{isBn ? 'সকল বিভাগ (Group)' : 'All Groups'}</option>
              {analytics.availableGroups.map((g) => (
                <option key={g} value={g}>
                  {formatGroupName(g, language)}
                </option>
              ))}
            </select>
          )}

          {/* Calculation Mode Toggle */}
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-0.5 ml-auto">
            <button
              type="button"
              onClick={() => setCalcMode('combined')}
              className={`px-2.5 py-1 rounded-lg font-bold transition-colors ${
                calcMode === 'combined'
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {isBn ? 'যৌথ বিষয় (১ম+২য়)' : 'Combined (1st+2nd)'}
            </button>
            <button
              type="button"
              onClick={() => setCalcMode('individual')}
              className={`px-2.5 py-1 rounded-lg font-bold transition-colors ${
                calcMode === 'individual'
                  ? 'bg-indigo-600 text-white shadow-2xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {isBn ? 'আলাদা পত্র' : 'Separate Papers'}
            </button>
          </div>
        </div>

        {/* Search + Quick Status Filters + Sort */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
          <div className="relative flex-1 min-w-[180px] max-w-xs">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isBn ? 'বিষয় বা কোড খুঁজুন...' : 'Search subject or code...'}
              className="w-full pl-8 pr-3 py-1.5 border border-slate-200 rounded-xl bg-slate-50/70 focus:bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500"
            />
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {(
              [
                { id: 'all', bn: 'সব বিষয়', en: 'All' },
                { id: 'graded', bn: 'মূল্যায়িত', en: 'Graded' },
                { id: 'has_fail', bn: 'ফেল আছে', en: 'Has Fails' },
                { id: 'all_pass', bn: '১০০% পাস', en: '100% Pass' },
                { id: 'pending', bn: 'এন্ট্রি বাকি', en: 'Pending' },
              ] as const
            ).map((chip) => (
              <button
                key={chip.id}
                type="button"
                onClick={() => setStatusFilter(chip.id)}
                className={`px-2.5 py-1 rounded-lg font-semibold border transition-colors ${
                  statusFilter === chip.id
                    ? 'bg-slate-900 text-white border-slate-900'
                    : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-50'
                }`}
              >
                {isBn ? chip.bn : chip.en}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1.5 ml-auto">
            <Filter className="w-3.5 h-3.5 text-slate-400" />
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortOption)}
              className="px-2.5 py-1.5 border border-slate-200 rounded-xl bg-white font-medium text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
            >
              <option value="name_asc">{isBn ? 'নাম অনুযায়ী (A–Z)' : 'Name (A–Z)'}</option>
              <option value="pass_asc">{isBn ? 'কম পাসের হার আগে' : 'Lowest Pass % First'}</option>
              <option value="fail_desc">{isBn ? 'বেশি ফেল আগে' : 'Most Fails First'}</option>
              <option value="pass_desc">{isBn ? 'বেশি পাসের হার আগে' : 'Highest Pass % First'}</option>
              <option value="avg_desc">{isBn ? 'বেশি গড় নম্বর আগে' : 'Highest Avg % First'}</option>
            </select>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={resetFilters}
                title={isBn ? 'ফিল্টার রিসেট' : 'Reset filters'}
                className="p-1.5 rounded-xl border border-slate-200 text-slate-500 hover:text-slate-900 hover:bg-slate-50"
              >
                <RotateCcw className="w-3.5 h-3.5" />
              </button>
            )}
          </div>
        </div>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3">
        <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-[11px] font-semibold">
            <span>{isBn ? 'মোট বিষয়' : 'Subjects'}</span>
            <BookOpen className="w-4 h-4 text-blue-500" />
          </div>
          <div className="mt-1.5 text-xl font-black text-slate-900 tabular-nums">
            {fmt(s.totalSubjects)}
          </div>
          <div className="text-[10.5px] text-slate-500 mt-0.5 tabular-nums">
            {isBn ? `${fmt(s.totalUniqueStudents)} জন শিক্ষার্থী` : `${s.totalUniqueStudents} active students`}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-2xs">
          <div className="flex items-center justify-between text-slate-500 text-[11px] font-semibold">
            <span>{isBn ? 'মূল্যায়িত পরীক্ষা' : 'Graded Entries'}</span>
            <Users className="w-4 h-4 text-indigo-500" />
          </div>
          <div className="mt-1.5 text-xl font-black text-slate-900 tabular-nums">
            {fmt(s.totalEvaluatedEntries)}
          </div>
          <div className="text-[10.5px] text-slate-500 mt-0.5 tabular-nums">
            {isBn ? `শিক্ষার্থী পাস: ${fmt(s.studentOverallPassRate)}%` : `All-subj pass: ${s.studentOverallPassRate}%`}
          </div>
        </div>

        <div className="bg-emerald-50/60 rounded-2xl border border-emerald-200/80 p-3.5 shadow-2xs">
          <div className="flex items-center justify-between text-emerald-800 text-[11px] font-bold">
            <span>{isBn ? 'মোট পাস' : 'Total Passed'}</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-1.5 text-xl font-black text-emerald-800 tabular-nums">
            {fmt(s.totalPassedEntries)}{' '}
            <span className="text-xs font-bold text-emerald-700">({fmt(s.overallPassRate)}%)</span>
          </div>
          <div className="text-[10.5px] text-emerald-700/90 mt-0.5 tabular-nums">
            {isBn ? `সব বিষয়ে পাস: ${fmt(s.studentsAllPassed)} জন` : `Students passed: ${s.studentsAllPassed}`}
          </div>
        </div>

        <div className="bg-rose-50/60 rounded-2xl border border-rose-200/80 p-3.5 shadow-2xs">
          <div className="flex items-center justify-between text-rose-800 text-[11px] font-bold">
            <span>{isBn ? 'মোট ফেল' : 'Total Failed'}</span>
            <XCircle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="mt-1.5 text-xl font-black text-rose-800 tabular-nums">
            {fmt(s.totalFailedEntries)}{' '}
            <span className="text-xs font-bold text-rose-700">({fmt(s.overallFailRate)}%)</span>
          </div>
          <div className="text-[10.5px] text-rose-700/90 mt-0.5 tabular-nums">
            {isBn ? `ফেল শিক্ষার্থী: ${fmt(s.studentsWithFail)} জন` : `Students w/ fail: ${s.studentsWithFail}`}
          </div>
        </div>

        <div className="bg-indigo-50/60 rounded-2xl border border-indigo-200/80 p-3.5 shadow-2xs">
          <div className="flex items-center justify-between text-indigo-800 text-[11px] font-bold">
            <span>{isBn ? 'A+ প্রাপ্ত' : 'A+ Achieved'}</span>
            <TrendingUp className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="mt-1.5 text-xl font-black text-indigo-800 tabular-nums">
            {fmt(s.totalAPlusEntries)}{' '}
            <span className="text-xs font-bold text-indigo-700">({fmt(s.overallAPlusRate)}%)</span>
          </div>
          <div className="text-[10.5px] text-indigo-700/90 mt-0.5">
            {isBn ? 'সকল বিষয়ে ৮০%+' : '80%+ across entries'}
          </div>
        </div>

        <div className="bg-amber-50/50 rounded-2xl border border-amber-200/80 p-3.5 shadow-2xs">
          <div className="flex items-center justify-between text-amber-800 text-[11px] font-bold">
            <span>{isBn ? 'এন্ট্রি বাকি / অনু.' : 'Pending Entries'}</span>
            <Clock className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-1.5 text-xl font-black text-amber-800 tabular-nums">
            {fmt(s.totalPendingEntries)}
          </div>
          <div className="text-[10.5px] text-amber-700/90 mt-0.5 tabular-nums">
            {isBn ? `নম্বর ছাড়া: ${fmt(s.studentsPending)} জন` : `Unmarked: ${s.studentsPending} stds`}
          </div>
        </div>
      </div>

      {/* Quick Spotlight Insights (Top Subject & Needs Attention Subject) */}
      {(topSubject || weakestSubject) && (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {topSubject && (
            <button
              type="button"
              onClick={() => openSubjectDrillDown(topSubject, 'all')}
              className="text-left bg-white hover:bg-emerald-50/40 rounded-2xl border border-emerald-200/80 p-3.5 flex items-center justify-between gap-3 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-emerald-100 text-emerald-700 flex items-center justify-center shrink-0">
                  <TrendingUp className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10.5px] font-bold text-emerald-700 uppercase tracking-wide">
                    {isBn ? 'সর্বোচ্চ পাসের হার' : 'Top Performing Subject'}
                  </div>
                  <div className="text-sm font-bold text-slate-900 truncate">
                    {isBn ? topSubject.displayNameBn : topSubject.displayNameEn}
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0 tabular-nums">
                <div className="text-base font-black text-emerald-700">{fmt(topSubject.passRate)}%</div>
                <div className="text-[10.5px] text-slate-500">
                  {isBn
                    ? `${fmt(topSubject.passedCount)}/${fmt(topSubject.gradedCount)} জন পাস`
                    : `${topSubject.passedCount}/${topSubject.gradedCount} passed`}
                </div>
              </div>
            </button>
          )}
          {weakestSubject && (
            <button
              type="button"
              onClick={() => openSubjectDrillDown(weakestSubject, 'failed')}
              className="text-left bg-white hover:bg-rose-50/40 rounded-2xl border border-rose-200/80 p-3.5 flex items-center justify-between gap-3 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-9 h-9 rounded-xl bg-rose-100 text-rose-700 flex items-center justify-center shrink-0">
                  <AlertTriangle className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                  <div className="text-[10.5px] font-bold text-rose-700 uppercase tracking-wide">
                    {isBn ? 'সর্বোচ্চ নজর প্রয়োজন (দুর্বল বিষয়)' : 'Needs Attention'}
                  </div>
                  <div className="text-sm font-bold text-slate-900 truncate">
                    {isBn ? weakestSubject.displayNameBn : weakestSubject.displayNameEn}
                  </div>
                </div>
              </div>
              <div className="text-right shrink-0 tabular-nums">
                <div className="text-base font-black text-rose-700">{fmt(weakestSubject.failRate)}% {isBn ? 'ফেল' : 'Fail'}</div>
                <div className="text-[10.5px] text-slate-500">
                  {isBn
                    ? `${fmt(weakestSubject.failedCount)} জন ফেল • ${fmt(weakestSubject.passRate)}% পাস`
                    : `${weakestSubject.failedCount} failed • ${weakestSubject.passRate}% pass`}
                </div>
              </div>
            </button>
          )}
        </div>
      )}

      {/* Main Results Table (Desktop) */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-xs overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold text-slate-800">
            {isBn
              ? `বিষয় ভিত্তিক বিস্তারিত তালিকা (${fmt(visibleRows.length)} টি বিষয়)`
              : `Subject-wise Breakdown (${visibleRows.length} subjects)`}
          </div>
          <div className="flex items-center gap-3 text-[10.5px] text-slate-500 font-medium">
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-emerald-500 inline-block" />
              {isBn ? 'পাস' : 'Pass'}
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-rose-500 inline-block" />
              {isBn ? 'ফেল' : 'Fail'}
            </span>
            <span className="flex items-center gap-1">
              <span className="w-2.5 h-2.5 rounded-xs bg-slate-200 inline-block" />
              {isBn ? 'বাকি' : 'Pending'}
            </span>
          </div>
        </div>

        {visibleRows.length === 0 ? (
          <div className="p-10 text-center text-slate-500 text-xs">
            <BarChart3 className="w-8 h-8 text-slate-300 mx-auto mb-2" />
            <div className="font-bold text-slate-700">
              {isBn ? 'এই ফিল্টারে কোনো বিষয়ের তথ্য পাওয়া যায়নি' : 'No subjects match the current filters'}
            </div>
            <p className="mt-1 text-[11px]">
              {isBn
                ? 'অন্য শ্রেণি বা ফিল্টার নির্বাচন করে আবার চেষ্টা করুন।'
                : 'Try selecting another class, exam, or clearing your filters.'}
            </p>
          </div>
        ) : (
          <>
            {/* Desktop Table */}
            <div className="hidden lg:block overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-slate-50 text-slate-600 border-b border-slate-200 text-[10.5px] uppercase tracking-wider font-bold">
                    <th className="py-2.5 px-3 w-10 text-center">#</th>
                    <th className="py-2.5 px-3 min-w-[190px]">{isBn ? 'বিষয়' : 'Subject'}</th>
                    <th className="py-2.5 px-2 text-center">{isBn ? 'মোট' : 'Total'}</th>
                    <th className="py-2.5 px-2 text-center">{isBn ? 'পরীক্ষার্থী' : 'Graded'}</th>
                    <th className="py-2.5 px-2.5 text-center text-emerald-700">
                      {isBn ? 'পাস (সংখ্যা ও %)' : 'Passed (# & %)'}
                    </th>
                    <th className="py-2.5 px-2.5 text-center text-rose-700">
                      {isBn ? 'ফেল (সংখ্যা ও %)' : 'Failed (# & %)'}
                    </th>
                    <th className="py-2.5 px-2 text-center text-slate-500">
                      {isBn ? 'বাকি' : 'Pending'}
                    </th>
                    <th className="py-2.5 px-3 min-w-[130px] text-center">
                      {isBn ? 'পাস/ফেল অনুপাত' : 'Pass / Fail Bar'}
                    </th>
                    <th className="py-2.5 px-2 text-center">{isBn ? 'গড় / সর্বোচ্চ' : 'Avg / High'}</th>
                    <th className="py-2.5 px-2 text-center">{isBn ? 'গ্রেড বিভাজন' : 'Grades (A+→F)'}</th>
                    <th className="py-2.5 px-3 text-right">{isBn ? 'বিস্তারিত' : 'Action'}</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {visibleRows.map((row, idx) => {
                    const total = row.totalStudents || 1;
                    const passW = (row.passedCount / total) * 100;
                    const failW = (row.failedCount / total) * 100;
                    const isExpanded = Boolean(expandedKeys[row.key]);
                    const canExpandClasses = classScope === 'all' && row.classBreakdown.length > 0;

                    return (
                      <React.Fragment key={row.key}>
                        <tr className="hover:bg-slate-50/70 transition-colors">
                          <td className="py-3 px-3 text-center text-slate-400 font-bold tabular-nums">
                            {fmt(idx + 1)}
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex items-start gap-1.5">
                              {canExpandClasses && (
                                <button
                                  type="button"
                                  onClick={() => toggleExpand(row.key)}
                                  className="mt-0.5 p-0.5 rounded-md hover:bg-slate-200 text-slate-500"
                                  title={isBn ? 'শ্রেণি অনুযায়ী দেখুন' : 'Show class-wise breakdown'}
                                >
                                  {isExpanded ? (
                                    <ChevronUp className="w-3.5 h-3.5" />
                                  ) : (
                                    <ChevronDown className="w-3.5 h-3.5" />
                                  )}
                                </button>
                              )}
                              <div className="min-w-0">
                                <div className="font-bold text-slate-900 flex flex-wrap items-center gap-1.5">
                                  <span>{isBn ? row.displayNameBn : row.displayNameEn}</span>
                                  {row.hasMultiplePapers && (
                                    <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[9.5px] font-bold">
                                      {isBn ? '১ম+২য়' : '1st+2nd'}
                                    </span>
                                  )}
                                </div>
                                <div className="text-[10.5px] text-slate-500">
                                  {isBn && row.displayNameEn && row.displayNameEn !== row.displayNameBn
                                    ? `${row.displayNameEn} • `
                                    : ''}
                                  {classScope === 'all'
                                    ? `${fmt(row.classBreakdown.length)} ${isBn ? 'শ্রেণি' : 'classes'}`
                                    : `${isBn ? 'কোড' : 'Code'}: ${row.codes.join(', ') || '—'} • ${isBn ? 'পূর্ণমান' : 'Full'}: ${fmt(row.fullMarksLabel)}`}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="py-3 px-2 text-center font-bold text-slate-700 tabular-nums">
                            {fmt(row.totalStudents)}
                          </td>
                          <td className="py-3 px-2 text-center font-bold text-slate-900 tabular-nums">
                            {fmt(row.gradedCount)}
                          </td>
                          <td className="py-3 px-2.5 text-center tabular-nums">
                            <button
                              type="button"
                              onClick={() => openSubjectDrillDown(row, 'passed')}
                              className="inline-flex flex-col items-center px-2 py-1 rounded-lg hover:bg-emerald-50 transition-colors"
                            >
                              <span className="font-black text-emerald-700 text-xs">
                                {fmt(row.passedCount)}{' '}
                                <span className="font-semibold text-[10.5px]">{isBn ? 'জন' : ''}</span>
                              </span>
                              <span className="text-[10.5px] font-bold text-emerald-600">
                                {row.gradedCount > 0 ? `${fmt(row.passRate)}%` : '—'}
                              </span>
                            </button>
                          </td>
                          <td className="py-3 px-2.5 text-center tabular-nums">
                            <button
                              type="button"
                              onClick={() => openSubjectDrillDown(row, 'failed')}
                              className="inline-flex flex-col items-center px-2 py-1 rounded-lg hover:bg-rose-50 transition-colors"
                            >
                              <span className="font-black text-rose-700 text-xs">
                                {fmt(row.failedCount)}{' '}
                                <span className="font-semibold text-[10.5px]">{isBn ? 'জন' : ''}</span>
                              </span>
                              <span className="text-[10.5px] font-bold text-rose-600">
                                {row.gradedCount > 0 ? `${fmt(row.failRate)}%` : '—'}
                              </span>
                            </button>
                          </td>
                          <td className="py-3 px-2 text-center tabular-nums">
                            <button
                              type="button"
                              onClick={() => openSubjectDrillDown(row, 'pending')}
                              className="px-2 py-1 rounded-lg hover:bg-slate-100 text-slate-500 font-semibold"
                            >
                              {fmt(row.pendingCount)}
                            </button>
                          </td>
                          <td className="py-3 px-3">
                            <div className="w-full h-2.5 rounded-full bg-slate-200 overflow-hidden flex">
                              {passW > 0 && (
                                <div
                                  className="bg-emerald-500 h-full transition-all"
                                  style={{ width: `${passW}%` }}
                                  title={`${isBn ? 'পাস' : 'Pass'}: ${row.passedCount} (${row.passRate}%)`}
                                />
                              )}
                              {failW > 0 && (
                                <div
                                  className="bg-rose-500 h-full transition-all"
                                  style={{ width: `${failW}%` }}
                                  title={`${isBn ? 'ফেল' : 'Fail'}: ${row.failedCount} (${row.failRate}%)`}
                                />
                              )}
                            </div>
                            <div className="flex justify-between text-[9.5px] text-slate-500 mt-1 tabular-nums">
                              <span>{row.gradedCount > 0 ? `${fmt(row.passRate)}%` : '—'}</span>
                              <span>{row.gradedCount > 0 ? `${fmt(row.failRate)}%` : '—'}</span>
                            </div>
                          </td>
                          <td className="py-3 px-2 text-center tabular-nums">
                            {row.gradedCount > 0 ? (
                              <div>
                                <div className="font-bold text-slate-800">{fmt(row.averagePct)}%</div>
                                <div className="text-[10px] text-slate-500">
                                  {isBn ? 'সর্বোচ্চ' : 'Max'}: {fmt(row.highestPct)}%
                                </div>
                              </div>
                            ) : (
                              <span className="text-slate-400">—</span>
                            )}
                          </td>
                          <td className="py-3 px-2 text-center">
                            <div className="flex flex-wrap items-center justify-center gap-1 text-[9.5px] font-bold tabular-nums">
                              <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700" title="A+">
                                A+:{fmt(row.grades['A+'])}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-emerald-50 text-emerald-700" title="A">
                                A:{fmt(row.grades.A)}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-teal-50 text-teal-700" title="A-">
                                A-:{fmt(row.grades['A-'])}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-sky-50 text-sky-700" title="B">
                                B:{fmt(row.grades.B)}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-amber-50 text-amber-700" title="C/D">
                                C/D:{fmt(row.grades.C + row.grades.D)}
                              </span>
                              <span className="px-1.5 py-0.5 rounded bg-rose-50 text-rose-700" title="F">
                                F:{fmt(row.grades.F)}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-3 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {canExpandClasses && (
                                <button
                                  type="button"
                                  onClick={() => toggleExpand(row.key)}
                                  className="px-2 py-1.5 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-700 text-[10.5px] font-bold whitespace-nowrap"
                                >
                                  {isExpanded
                                    ? isBn
                                      ? 'লুকান'
                                      : 'Hide'
                                    : isBn
                                    ? 'শ্রেণি'
                                    : 'Classes'}
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() => openSubjectDrillDown(row, 'all')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-[10.5px] font-bold whitespace-nowrap"
                              >
                                <Eye className="w-3 h-3" />
                                <span>{isBn ? 'তালিকা' : 'Students'}</span>
                              </button>
                            </div>
                          </td>
                        </tr>

                        {/* Expandable Class-by-Class Breakdown inside Whole-School mode */}
                        {canExpandClasses && isExpanded && (
                          <tr className="bg-indigo-50/30">
                            <td colSpan={11} className="p-3 pl-10">
                              <div className="rounded-xl border border-indigo-200/80 bg-white overflow-hidden">
                                <div className="px-3 py-1.5 bg-indigo-50/70 border-b border-indigo-100 text-[11px] font-bold text-indigo-900">
                                  {isBn
                                    ? `${row.displayNameBn} — শ্রেণি ভিত্তিক পাস ও ফেলের হিসাব`
                                    : `${row.displayNameEn} — Class-wise Pass / Fail Breakdown`}
                                </div>
                                <table className="w-full text-xs border-collapse">
                                  <thead>
                                    <tr className="text-[10px] text-slate-500 border-b border-slate-100 bg-slate-50/60 font-bold">
                                      <th className="py-1.5 px-3 text-left">{isBn ? 'শ্রেণি' : 'Class'}</th>
                                      <th className="py-1.5 px-2 text-center">{isBn ? 'পূর্ণমান' : 'Full'}</th>
                                      <th className="py-1.5 px-2 text-center">{isBn ? 'মোট' : 'Total'}</th>
                                      <th className="py-1.5 px-2 text-center">{isBn ? 'পরীক্ষার্থী' : 'Graded'}</th>
                                      <th className="py-1.5 px-2 text-center text-emerald-700">{isBn ? 'পাস (%)' : 'Passed (%)'}</th>
                                      <th className="py-1.5 px-2 text-center text-rose-700">{isBn ? 'ফেল (%)' : 'Failed (%)'}</th>
                                      <th className="py-1.5 px-2 text-center">{isBn ? 'বাকি' : 'Pending'}</th>
                                      <th className="py-1.5 px-2 text-center">{isBn ? 'গড়' : 'Avg'}</th>
                                      <th className="py-1.5 px-2 text-center">{isBn ? 'সর্বোচ্চ' : 'Highest'}</th>
                                      <th className="py-1.5 px-3 text-right">{isBn ? 'দেখুন' : 'List'}</th>
                                    </tr>
                                  </thead>
                                  <tbody className="divide-y divide-slate-100 tabular-nums">
                                    {row.classBreakdown.map((cb) => (
                                      <tr key={cb.className} className="hover:bg-slate-50">
                                        <td className="py-1.5 px-3 font-bold text-slate-800">{cb.className}</td>
                                        <td className="py-1.5 px-2 text-center text-slate-500">{fmt(cb.fullMarksLabel)}</td>
                                        <td className="py-1.5 px-2 text-center font-semibold">{fmt(cb.totalStudents)}</td>
                                        <td className="py-1.5 px-2 text-center font-semibold">{fmt(cb.gradedCount)}</td>
                                        <td className="py-1.5 px-2 text-center font-bold text-emerald-700">
                                          {fmt(cb.passedCount)}{' '}
                                          <span className="font-semibold text-[10.5px]">
                                            ({cb.gradedCount > 0 ? `${fmt(cb.passRate)}%` : '—'})
                                          </span>
                                        </td>
                                        <td className="py-1.5 px-2 text-center font-bold text-rose-700">
                                          {fmt(cb.failedCount)}{' '}
                                          <span className="font-semibold text-[10.5px]">
                                            ({cb.gradedCount > 0 ? `${fmt(cb.failRate)}%` : '—'})
                                          </span>
                                        </td>
                                        <td className="py-1.5 px-2 text-center text-slate-500">{fmt(cb.pendingCount)}</td>
                                        <td className="py-1.5 px-2 text-center text-slate-700">
                                          {cb.gradedCount > 0 ? `${fmt(cb.averageMarks)} (${fmt(cb.averagePct)}%)` : '—'}
                                        </td>
                                        <td className="py-1.5 px-2 text-center text-slate-700">
                                          {cb.gradedCount > 0 ? `${fmt(cb.highestMarks)} (${fmt(cb.highestPct)}%)` : '—'}
                                        </td>
                                        <td className="py-1.5 px-3 text-right">
                                          <button
                                            type="button"
                                            onClick={() =>
                                              openClassBreakdownDrillDown(
                                                row,
                                                cb.className,
                                                cb.students,
                                                cb.fullMarksLabel,
                                                'all'
                                              )
                                            }
                                            className="px-2 py-1 rounded-md bg-indigo-50 hover:bg-indigo-100 text-indigo-700 font-bold text-[10px]"
                                          >
                                            {isBn ? 'শিক্ষার্থী' : 'View'}
                                          </button>
                                        </td>
                                      </tr>
                                    ))}
                                  </tbody>
                                </table>
                              </div>
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Mobile & Tablet Card List */}
            <div className="lg:hidden divide-y divide-slate-100">
              {visibleRows.map((row) => {
                const total = row.totalStudents || 1;
                const passW = (row.passedCount / total) * 100;
                const failW = (row.failedCount / total) * 100;
                const isExpanded = Boolean(expandedKeys[row.key]);
                const canExpandClasses = classScope === 'all' && row.classBreakdown.length > 0;

                return (
                  <div key={row.key} className="p-3.5 space-y-2.5">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <div className="text-sm font-bold text-slate-900 flex flex-wrap items-center gap-1.5">
                          <span>{isBn ? row.displayNameBn : row.displayNameEn}</span>
                          {row.hasMultiplePapers && (
                            <span className="px-1.5 py-0.5 rounded bg-indigo-50 text-indigo-700 border border-indigo-200 text-[9.5px] font-bold">
                              {isBn ? '১ম+২য়' : '1st+2nd'}
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {isBn ? `মোট: ${fmt(row.totalStudents)} জন` : `Total: ${row.totalStudents}`} •{' '}
                          {isBn ? `পরীক্ষার্থী: ${fmt(row.gradedCount)}` : `Graded: ${row.gradedCount}`} •{' '}
                          {isBn ? `বাকি: ${fmt(row.pendingCount)}` : `Pending: ${row.pendingCount}`}
                        </div>
                      </div>
                      <button
                        type="button"
                        onClick={() => openSubjectDrillDown(row, 'all')}
                        className="shrink-0 inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-blue-600 text-white text-[10.5px] font-bold"
                      >
                        <Eye className="w-3 h-3" />
                        <span>{isBn ? 'তালিকা' : 'List'}</span>
                      </button>
                    </div>

                    <div className="grid grid-cols-3 gap-2 text-center tabular-nums">
                      <button
                        type="button"
                        onClick={() => openSubjectDrillDown(row, 'passed')}
                        className="p-2 rounded-xl bg-emerald-50 border border-emerald-100"
                      >
                        <div className="text-[10px] font-bold text-emerald-700">{isBn ? 'পাস' : 'Pass'}</div>
                        <div className="text-sm font-black text-emerald-800">{fmt(row.passedCount)}</div>
                        <div className="text-[10px] font-bold text-emerald-600">
                          {row.gradedCount > 0 ? `${fmt(row.passRate)}%` : '—'}
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => openSubjectDrillDown(row, 'failed')}
                        className="p-2 rounded-xl bg-rose-50 border border-rose-100"
                      >
                        <div className="text-[10px] font-bold text-rose-700">{isBn ? 'ফেল' : 'Fail'}</div>
                        <div className="text-sm font-black text-rose-800">{fmt(row.failedCount)}</div>
                        <div className="text-[10px] font-bold text-rose-600">
                          {row.gradedCount > 0 ? `${fmt(row.failRate)}%` : '—'}
                        </div>
                      </button>
                      <div className="p-2 rounded-xl bg-slate-50 border border-slate-100">
                        <div className="text-[10px] font-bold text-slate-600">{isBn ? 'গড় / A+' : 'Avg / A+'}</div>
                        <div className="text-sm font-black text-slate-800">
                          {row.gradedCount > 0 ? `${fmt(row.averagePct)}%` : '—'}
                        </div>
                        <div className="text-[10px] font-bold text-indigo-600">
                          A+: {fmt(row.grades['A+'])}
                        </div>
                      </div>
                    </div>

                    <div className="w-full h-2 rounded-full bg-slate-200 overflow-hidden flex">
                      {passW > 0 && <div className="bg-emerald-500 h-full" style={{ width: `${passW}%` }} />}
                      {failW > 0 && <div className="bg-rose-500 h-full" style={{ width: `${failW}%` }} />}
                    </div>

                    {canExpandClasses && (
                      <div>
                        <button
                          type="button"
                          onClick={() => toggleExpand(row.key)}
                          className="w-full py-1.5 px-2.5 rounded-lg bg-slate-50 hover:bg-slate-100 border border-slate-200 text-[11px] font-bold text-slate-700 flex items-center justify-center gap-1"
                        >
                          <span>
                            {isExpanded
                              ? isBn
                                ? 'শ্রেণিভিত্তিক হিসাব লুকান'
                                : 'Hide Class Breakdown'
                              : isBn
                              ? `শ্রেণিভিত্তিক দেখুন (${fmt(row.classBreakdown.length)} শ্রেণি)`
                              : `View by Class (${row.classBreakdown.length})`}
                          </span>
                          {isExpanded ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
                        </button>
                        {isExpanded && (
                          <div className="mt-2 space-y-1.5">
                            {row.classBreakdown.map((cb) => (
                              <button
                                key={cb.className}
                                type="button"
                                onClick={() =>
                                  openClassBreakdownDrillDown(
                                    row,
                                    cb.className,
                                    cb.students,
                                    cb.fullMarksLabel,
                                    'all'
                                  )
                                }
                                className="w-full text-left p-2.5 rounded-xl border border-indigo-100 bg-indigo-50/40 flex items-center justify-between gap-2 text-[11px] tabular-nums"
                              >
                                <div className="font-bold text-slate-800">
                                  {cb.className}
                                  <span className="ml-1.5 text-[10px] font-normal text-slate-500">
                                    ({fmt(cb.gradedCount)}/{fmt(cb.totalStudents)})
                                  </span>
                                </div>
                                <div className="flex items-center gap-2 font-bold">
                                  <span className="text-emerald-700">
                                    {isBn ? 'পাস' : 'P'}: {fmt(cb.passedCount)} ({fmt(cb.passRate)}%)
                                  </span>
                                  <span className="text-rose-700">
                                    {isBn ? 'ফেল' : 'F'}: {fmt(cb.failedCount)} ({fmt(cb.failRate)}%)
                                  </span>
                                </div>
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </>
        )}
      </div>

      {/* Student Drill-Down Modal */}
      {drillTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-3xl w-full max-h-[90vh] flex flex-col overflow-hidden">
            <div className="px-4 sm:px-5 py-3.5 border-b border-slate-200 flex items-start justify-between gap-3 bg-slate-50/70">
              <div>
                <h4 className="text-sm sm:text-base font-bold text-slate-900">
                  {isBn ? drillTarget.titleBn : drillTarget.titleEn}
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">{drillTarget.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setDrillTarget(null)}
                className="p-1.5 rounded-lg hover:bg-slate-200 text-slate-500"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="px-4 py-2.5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-2 text-xs">
              <div className="flex flex-wrap items-center gap-1">
                {(
                  [
                    { id: 'all', bn: `সকল (${fmt(drillCounts.all)})`, en: `All (${drillCounts.all})` },
                    { id: 'passed', bn: `পাস (${fmt(drillCounts.passed)})`, en: `Passed (${drillCounts.passed})` },
                    { id: 'failed', bn: `ফেল (${fmt(drillCounts.failed)})`, en: `Failed (${drillCounts.failed})` },
                    { id: 'aplus', bn: `A+ (${fmt(drillCounts.aplus)})`, en: `A+ (${drillCounts.aplus})` },
                    { id: 'pending', bn: `বাকি (${fmt(drillCounts.pending)})`, en: `Pending (${drillCounts.pending})` },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => setDrillTab(t.id)}
                    className={`px-2.5 py-1 rounded-lg font-bold transition-colors ${
                      drillTab === t.id
                        ? t.id === 'failed'
                          ? 'bg-rose-600 text-white'
                          : t.id === 'passed'
                          ? 'bg-emerald-600 text-white'
                          : 'bg-slate-900 text-white'
                        : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                    }`}
                  >
                    {isBn ? t.bn : t.en}
                  </button>
                ))}
              </div>
              <div className="relative min-w-[160px] flex-1 sm:flex-none">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={drillSearch}
                  onChange={(e) => setDrillSearch(e.target.value)}
                  placeholder={isBn ? 'নাম / রোল / আইডি...' : 'Name / Roll / ID...'}
                  className="w-full pl-8 pr-2.5 py-1 border border-slate-200 rounded-lg bg-white text-xs focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y divide-slate-100">
              {filteredDrillOutcomes.length === 0 ? (
                <div className="p-8 text-center text-xs text-slate-500">
                  {isBn ? 'এই তালিকায় কোনো শিক্ষার্থী নেই।' : 'No students in this category.'}
                </div>
              ) : (
                filteredDrillOutcomes.map((o) => {
                  const guardianPhone = o.student.guardianPhone || o.student.fatherPhone || o.student.phone || '';
                  const paperSplit =
                    o.isGrouped && o.papers.length === 2
                      ? o.papers
                          .map((p) =>
                            `${isBn ? p.labelBn : p.labelEn}: ${p.hasMark ? `${p.obtained}/${p.fullMarks}` : '—'}`
                          )
                          .join(' • ')
                      : '';
                  return (
                    <div
                      key={`${o.student.id}-${o.className}`}
                      className="px-4 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 hover:bg-slate-50 text-xs"
                    >
                      <div className="flex items-start gap-2.5 min-w-0">
                        <div className="w-8 h-8 rounded-lg bg-slate-100 text-slate-700 font-black flex items-center justify-center shrink-0 tabular-nums text-[11px]">
                          {o.student.roll || '—'}
                        </div>
                        <div className="min-w-0">
                          <div className="font-bold text-slate-900 truncate">
                            {isBn
                              ? `${o.student.nameBn || o.student.nameEn}${o.student.nameEn && o.student.nameBn && o.student.nameBn !== o.student.nameEn ? ` (${o.student.nameEn})` : ''}`
                              : o.student.nameEn || o.student.nameBn}
                          </div>
                          <div className="text-[10.5px] text-slate-500 truncate">
                            {o.className} • {isBn ? `শাখা ${o.section}` : `Sec ${o.section}`} • {o.shift} • ID: {o.student.studentId}
                          </div>
                          {paperSplit && (
                            <div className="text-[10px] text-indigo-700 font-medium mt-0.5 tabular-nums">
                              {paperSplit}
                            </div>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0 pl-10 sm:pl-0">
                        <div className="text-right tabular-nums">
                          <div className="font-bold text-slate-900">
                            {o.status === 'pending'
                              ? '—'
                              : `${fmt(o.obtained)} / ${fmt(o.fullMarks)} (${fmt(o.percentage)}%)`}
                          </div>
                          <div className="mt-0.5 flex items-center justify-end gap-1.5">
                            {statusBadge(o.status, o.grade)}
                            {o.status !== 'pending' && (
                              <span className="text-[10px] text-slate-500 font-semibold">
                                GP {fmt(o.gpa.toFixed(2))}
                              </span>
                            )}
                          </div>
                        </div>
                        {guardianPhone && (
                          <QuickCommButtons
                            phone={guardianPhone}
                            recipientName={o.student.nameEn || o.student.nameBn}
                            message={`${isBn ? drillTarget.titleBn : drillTarget.titleEn}: ${
                              o.status === 'pending' ? 'Pending' : `${o.obtained}/${o.fullMarks} (${o.grade})`
                            }`}
                            compact
                          />
                        )}
                        <button
                          type="button"
                          onClick={() => {
                            setDrillTarget(null);
                            onOpenMarksheet(o.student);
                          }}
                          className="p-1.5 rounded-lg bg-blue-50 hover:bg-blue-100 text-blue-700 border border-blue-200"
                          title={isBn ? 'মার্কশিট দেখুন' : 'View Marksheet'}
                        >
                          <Eye className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
