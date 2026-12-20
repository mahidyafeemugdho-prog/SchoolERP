import React, { useMemo, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { StorageService } from '../../services/storage';
import { ClassFeeConfig, FeeConcessionType, Student } from '../../types';
import { resolveStudentMonthlyTuition } from '../../utils/classFeePresets';
import { getManagedClassList, formatClassOptionLabel } from '../../utils/academicClasses';
import { DigitInput } from '../common/DigitInput';
import {
  Award,
  Search,
  Edit2,
  RotateCcw,
  CheckCircle2,
  X,
  Check,
  Sparkles,
  Users,
  Percent,
  Wallet,
} from 'lucide-react';

interface FeeConcessionsTabProps {
  students: Student[];
  classFeeConfigs: ClassFeeConfig[];
  canEdit?: boolean;
  onStudentUpdated?: (updated: Student) => void;
}

const CONCESSION_REASON_CHIPS_BN = [
  'উপবৃত্তি',
  'মেধা বৃত্তি',
  'হাফ ফ্রি',
  'সম্পূর্ণ ফ্রি',
  'ভাই-বোন ছাড়',
  'দরিদ্র তহবিল',
  'এতিম / অসহায়',
  'শিক্ষকের সন্তান',
  'বিশেষ নির্ধারিত বেতন',
];

const BADGE_CLASSES: Record<string, string> = {
  slate: 'bg-slate-100 text-slate-700 border-slate-200',
  emerald: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  amber: 'bg-amber-50 text-amber-800 border-amber-200',
  sky: 'bg-sky-50 text-sky-700 border-sky-200',
  purple: 'bg-purple-50 text-purple-700 border-purple-200',
  indigo: 'bg-indigo-50 text-indigo-700 border-indigo-200',
};

export const FeeConcessionsTab: React.FC<FeeConcessionsTabProps> = ({
  students,
  classFeeConfigs,
  canEdit = true,
  onStudentUpdated,
}) => {
  const { language, formatTaka, toBnNumber } = useLanguage();
  const academicClasses = useMemo(() => StorageService.getClasses(), []);
  const managedClassList = useMemo(() => getManagedClassList(academicClasses), [academicClasses]);

  const [searchTerm, setSearchTerm] = useState('');
  const [classFilter, setClassFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState<'all' | 'concession_only' | FeeConcessionType>('all');
  const [toastMsg, setToastMsg] = useState('');

  // Modal state
  const [editingStudent, setEditingStudent] = useState<Student | null>(null);
  const [formType, setFormType] = useState<FeeConcessionType>('regular');
  const [formValue, setFormValue] = useState<number>(0);
  const [formLabel, setFormLabel] = useState<string>('');
  const [formNote, setFormNote] = useState<string>('');

  const getBaseTuition = (className: string): number => {
    const matched = classFeeConfigs.find((c) => c.className === className);
    if (matched) return Number(matched.tuitionFee) || 0;
    return Number(StorageService.getClassFee(className)?.tuitionFee) || 0;
  };

  const activeStudents = useMemo(
    () => students.filter((s) => (s.status || 'active') === 'active'),
    [students]
  );

  // Summary KPIs
  const summary = useMemo(() => {
    let totalSpecial = 0;
    let fullFreeCount = 0;
    let halfOrScholarshipCount = 0;
    let customRateCount = 0;
    let totalMonthlyDiscount = 0;

    activeStudents.forEach((s) => {
      const base = getBaseTuition(s.className);
      const r = resolveStudentMonthlyTuition(s, base);
      if (!r.isModified && r.type === 'regular') return;
      totalSpecial++;
      if (r.isFree) {
        fullFreeCount++;
      } else if (r.type === 'fixed_amount') {
        customRateCount++;
      } else {
        halfOrScholarshipCount++;
      }
      totalMonthlyDiscount += r.discountAmount;
    });

    return {
      totalSpecial,
      fullFreeCount,
      halfOrScholarshipCount,
      customRateCount,
      totalMonthlyDiscount,
    };
  }, [activeStudents, classFeeConfigs]);

  const filteredStudents = useMemo(() => {
    const q = searchTerm.toLowerCase().trim();
    return activeStudents.filter((s) => {
      if (classFilter !== 'all' && s.className !== classFilter) return false;
      const base = getBaseTuition(s.className);
      const r = resolveStudentMonthlyTuition(s, base);

      if (typeFilter === 'concession_only') {
        if (r.type === 'regular' && !r.isModified) return false;
      } else if (typeFilter !== 'all') {
        if (r.type !== typeFilter) return false;
      }

      if (!q) return true;
      return (
        s.nameEn.toLowerCase().includes(q) ||
        s.nameBn.includes(q) ||
        (s.studentId || s.admissionNo || '').toLowerCase().includes(q) ||
        String(s.roll || '').toLowerCase().includes(q) ||
        String(s.guardianPhone || '').includes(q) ||
        r.labelBn.toLowerCase().includes(q) ||
        r.labelEn.toLowerCase().includes(q)
      );
    });
  }, [activeStudents, classFilter, typeFilter, searchTerm, classFeeConfigs]);

  const openEditModal = (st: Student) => {
    const base = getBaseTuition(st.className);
    const c = st.feeConcession;
    setEditingStudent(st);
    setFormType(c?.type || 'regular');
    if (c?.type === 'percentage') {
      setFormValue(Number(c.value ?? 25));
    } else if (c?.type === 'fixed_discount') {
      setFormValue(Number(c.value ?? Math.round(base * 0.25)));
    } else if (c?.type === 'fixed_amount') {
      setFormValue(Number(c.value ?? base));
    } else {
      setFormValue(0);
    }
    setFormLabel(c?.categoryLabel || '');
    setFormNote(c?.note || '');
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingStudent) return;

    const updated: Student = {
      ...editingStudent,
      feeConcession:
        formType === 'regular'
          ? undefined
          : {
              type: formType,
              value:
                formType === 'percentage' || formType === 'fixed_amount' || formType === 'fixed_discount'
                  ? Math.max(0, Number(formValue) || 0)
                  : undefined,
              categoryLabel: formLabel.trim() || undefined,
              note: formNote.trim() || undefined,
              updatedAt: new Date().toISOString(),
            },
    };

    StorageService.updateStudent(updated);
    onStudentUpdated?.(updated);
    const name = updated.nameBn || updated.nameEn;
    setToastMsg(
      language === 'bn'
        ? `${name}-এর মাসিক বেতন/বৃত্তি হিসাব সফলভাবে সংরক্ষিত হয়েছে!`
        : `Updated tuition concession for ${updated.nameEn}!`
    );
    setTimeout(() => setToastMsg(''), 3500);
    setEditingStudent(null);
  };

  const handleQuickReset = (st: Student) => {
    const updated: Student = { ...st, feeConcession: undefined };
    StorageService.updateStudent(updated);
    onStudentUpdated?.(updated);
    const name = updated.nameBn || updated.nameEn;
    setToastMsg(
      language === 'bn'
        ? `${name}-কে পুনরায় সাধারণ পূর্ণ বেতনে সেট করা হয়েছে।`
        : `${updated.nameEn} reset to regular class tuition.`
    );
    setTimeout(() => setToastMsg(''), 3500);
  };

  const previewResolution = useMemo(() => {
    if (!editingStudent) return null;
    const base = getBaseTuition(editingStudent.className);
    const tempStudent: Student = {
      ...editingStudent,
      feeConcession:
        formType === 'regular'
          ? undefined
          : {
              type: formType,
              value: Number(formValue) || 0,
              categoryLabel: formLabel.trim() || undefined,
            },
    };
    return resolveStudentMonthlyTuition(tempStudent, base);
  }, [editingStudent, formType, formValue, formLabel, classFeeConfigs]);

  return (
    <div className="space-y-5">
      {/* Header Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex items-start space-x-3">
          <div className="p-2.5 rounded-xl bg-amber-100 text-amber-700 shrink-0">
            <Award className="w-5 h-5" />
          </div>
          <div>
            <h3 className="text-base font-extrabold text-slate-900">
              {language === 'bn'
                ? 'উপবৃত্তি, বৃত্তি, হাফ-ফ্রি, ফ্রি ও বিশেষ বেতন সেটআপ'
                : 'Scholarships, Stipends, Half-Fee, Free & Custom Tuition'}
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 leading-relaxed">
              {language === 'bn'
                ? 'যেকোনো শিক্ষার্থীর জন্য ফ্রি (০৳), হাফ বেতন (৫০%), শতকরা (%) ছাড়, নির্দিষ্ট টাকা ছাড় অথবা কম-বেশি নির্ধারিত মাসিক বেতন সেট করুন। এখানে সেট করলেই ফি কাউন্টার ও বকেয়া তালিকা স্বয়ংক্রিয়ভাবে আপডেট হবে।'
                : 'Assign Full Free, Half Fee (50%), Percentage Waiver, Fixed Discount, or Custom Monthly Rate per student. Smart Fee Desk and Due Lists automatically reflect the updated tuition.'}
            </p>
          </div>
        </div>
      </div>

      {toastMsg && (
        <div className="p-3 bg-emerald-50 border border-emerald-300 rounded-xl text-xs font-bold text-emerald-900 flex items-center space-x-2">
          <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
          <span>{toastMsg}</span>
        </div>
      )}

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="bg-white p-3.5 rounded-2xl border border-slate-200 shadow-2xs">
          <div className="text-[11px] font-semibold text-slate-500 flex items-center space-x-1">
            <Users className="w-3.5 h-3.5 text-blue-600" />
            <span>{language === 'bn' ? 'মোট বিশেষ বেতন/ছাড়' : 'Total Special Rates'}</span>
          </div>
          <div className="text-xl font-black text-slate-900 mt-1 tabular-nums">
            {language === 'bn' ? toBnNumber(summary.totalSpecial) : summary.totalSpecial}
          </div>
        </div>

        <div className="bg-emerald-50/70 p-3.5 rounded-2xl border border-emerald-200 shadow-2xs">
          <div className="text-[11px] font-semibold text-emerald-800 flex items-center space-x-1">
            <Sparkles className="w-3.5 h-3.5 text-emerald-600" />
            <span>{language === 'bn' ? 'সম্পূর্ণ ফ্রি (০৳)' : 'Full Free (0৳)'}</span>
          </div>
          <div className="text-xl font-black text-emerald-800 mt-1 tabular-nums">
            {language === 'bn' ? toBnNumber(summary.fullFreeCount) : summary.fullFreeCount}
          </div>
        </div>

        <div className="bg-amber-50/70 p-3.5 rounded-2xl border border-amber-200 shadow-2xs">
          <div className="text-[11px] font-semibold text-amber-800 flex items-center space-x-1">
            <Percent className="w-3.5 h-3.5 text-amber-600" />
            <span>{language === 'bn' ? 'হাফ / বৃত্তি / ছাড়' : 'Half / Scholarship'}</span>
          </div>
          <div className="text-xl font-black text-amber-900 mt-1 tabular-nums">
            {language === 'bn' ? toBnNumber(summary.halfOrScholarshipCount) : summary.halfOrScholarshipCount}
          </div>
        </div>

        <div className="bg-indigo-50/70 p-3.5 rounded-2xl border border-indigo-200 shadow-2xs">
          <div className="text-[11px] font-semibold text-indigo-800 flex items-center space-x-1">
            <Wallet className="w-3.5 h-3.5 text-indigo-600" />
            <span>{language === 'bn' ? 'নির্ধারিত বিশেষ বেতন' : 'Custom Fixed Rate'}</span>
          </div>
          <div className="text-xl font-black text-indigo-900 mt-1 tabular-nums">
            {language === 'bn' ? toBnNumber(summary.customRateCount) : summary.customRateCount}
          </div>
        </div>

        <div className="bg-rose-50/70 p-3.5 rounded-2xl border border-rose-200 shadow-2xs col-span-2 lg:col-span-1">
          <div className="text-[11px] font-semibold text-rose-800">
            {language === 'bn' ? 'মাসিক মোট ছাড়ের পরিমাণ' : 'Monthly Waiver Total'}
          </div>
          <div className="text-xl font-black text-rose-700 mt-1 tabular-nums">
            {formatTaka(summary.totalMonthlyDiscount)}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs p-4 grid grid-cols-1 sm:grid-cols-4 gap-3">
        <div className="relative sm:col-span-2">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            placeholder={
              language === 'bn'
                ? 'শিক্ষার্থীর নাম, রোল, আইডি বা বৃত্তির ধরন দিয়ে খুঁজুন...'
                : 'Search by student name, roll, ID, or category...'
            }
            className="w-full pl-9 pr-3 py-2 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
          />
        </div>
        <select
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white font-medium"
        >
          <option value="all">{language === 'bn' ? 'সকল শ্রেণি (All Classes)' : 'All Classes'}</option>
          {managedClassList.map((cls) => (
            <option key={cls.id} value={cls.name}>
              {formatClassOptionLabel(cls, language)}
            </option>
          ))}
        </select>
        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value as any)}
          className="px-3 py-2 text-xs border border-slate-200 rounded-lg bg-white font-semibold text-slate-800"
        >
          <option value="all">{language === 'bn' ? 'সকল শিক্ষার্থী' : 'All Active Students'}</option>
          <option value="concession_only">{language === 'bn' ? 'শুধু বৃত্তি/ছাড়/বিশেষ বেতন' : 'Special Rates Only'}</option>
          <option value="free">{language === 'bn' ? 'সম্পূর্ণ ফ্রি (০৳)' : 'Full Free (0৳)'}</option>
          <option value="half">{language === 'bn' ? 'হাফ বেতন (৫০%)' : 'Half Fee (50%)'}</option>
          <option value="percentage">{language === 'bn' ? 'শতকরা (%) ছাড়' : 'Percentage Waiver'}</option>
          <option value="fixed_discount">{language === 'bn' ? 'নির্দিষ্ট টাকা ছাড়' : 'Fixed Amount Discount'}</option>
          <option value="fixed_amount">{language === 'bn' ? 'নির্দিষ্ট মাসিক বেতন' : 'Custom Fixed Rate'}</option>
          <option value="regular">{language === 'bn' ? 'সাধারণ পূর্ণ বেতন' : 'Regular Fee'}</option>
        </select>
      </div>

      {/* Students Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold">
                <th className="py-3 px-4">{language === 'bn' ? 'শিক্ষার্থী ও রোল' : 'Student & Roll'}</th>
                <th className="py-3 px-3">{language === 'bn' ? 'শ্রেণি' : 'Class'}</th>
                <th className="py-3 px-3 text-right">{language === 'bn' ? 'শ্রেণির মূল বেতন' : 'Class Rate'}</th>
                <th className="py-3 px-3">{language === 'bn' ? 'বৃত্তি / ছাড়ের ধরন' : 'Scholarship / Waiver'}</th>
                <th className="py-3 px-3 text-right">{language === 'bn' ? 'প্রদেয় মাসিক বেতন' : 'Payable Monthly'}</th>
                <th className="py-3 px-4 text-right">{language === 'bn' ? 'অ্যাকশন' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredStudents.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-slate-400">
                    {language === 'bn' ? 'কোনো শিক্ষার্থী পাওয়া যায়নি' : 'No matching students found'}
                  </td>
                </tr>
              ) : (
                filteredStudents.map((st) => {
                  const base = getBaseTuition(st.className);
                  const r = resolveStudentMonthlyTuition(st, base);
                  const badgeStyle = BADGE_CLASSES[r.badgeTone] || BADGE_CLASSES.slate;
                  return (
                    <tr key={st.id} className="hover:bg-slate-50/80 transition-colors">
                      <td className="py-2.5 px-4">
                        <div className="font-bold text-slate-900">{language === 'bn' ? st.nameBn || st.nameEn : st.nameEn}</div>
                        <div className="text-[10px] text-slate-500">
                          {language === 'bn' ? `রোল: ${toBnNumber(st.roll)}` : `Roll: ${st.roll}`} • {st.studentId}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 font-medium text-slate-700">
                        {st.className} ({st.section})
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-500">
                        {formatTaka(base)}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-bold border ${badgeStyle}`}>
                          {language === 'bn' ? r.labelBn : r.labelEn}
                        </span>
                        {st.feeConcession?.note && (
                          <div className="text-[10px] text-slate-400 mt-0.5 truncate max-w-[180px]">
                            {st.feeConcession.note}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-right font-black tabular-nums">
                        <span className={r.isFree ? 'text-emerald-700' : r.extraAmount > 0 ? 'text-indigo-700' : r.discountAmount > 0 ? 'text-amber-700' : 'text-slate-900'}>
                          {formatTaka(r.effectiveRate)}
                        </span>
                        {r.discountAmount > 0 && (
                          <div className="text-[9px] text-emerald-600 font-semibold">
                            -{formatTaka(r.discountAmount)}
                          </div>
                        )}
                        {r.extraAmount > 0 && (
                          <div className="text-[9px] text-indigo-600 font-semibold">
                            +{formatTaka(r.extraAmount)}
                          </div>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right">
                        {canEdit && (
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => openEditModal(st)}
                              className="inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-blue-600 hover:bg-blue-700 text-white font-bold text-[11px] transition-colors cursor-pointer"
                            >
                              <Edit2 className="w-3 h-3" />
                              <span>{language === 'bn' ? 'সেট/পরিবর্তন' : 'Edit'}</span>
                            </button>
                            {r.type !== 'regular' && (
                              <button
                                type="button"
                                onClick={() => handleQuickReset(st)}
                                title={language === 'bn' ? 'সাধারণ বেতনে ফিরিয়ে নিন' : 'Reset to regular tuition'}
                                className="p-1.5 rounded-lg border border-slate-200 text-slate-500 hover:text-rose-600 hover:bg-rose-50 transition-colors cursor-pointer"
                              >
                                <RotateCcw className="w-3.5 h-3.5" />
                              </button>
                            )}
                          </div>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Concession Modal */}
      {editingStudent && previewResolution && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-lg w-full p-5 space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div>
                <h4 className="text-sm font-extrabold text-slate-900">
                  {language === 'bn' ? 'বেতন ছাড় / বৃত্তি / বিশেষ বেতন সেট করুন' : 'Configure Tuition Concession'}
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  {editingStudent.nameBn || editingStudent.nameEn} • {editingStudent.className} ({editingStudent.section}) •{' '}
                  {language === 'bn' ? `মূল বেতন: ${formatTaka(previewResolution.baseRate)}` : `Base Rate: ${formatTaka(previewResolution.baseRate)}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditingStudent(null)}
                className="p-1 rounded-lg text-slate-400 hover:text-slate-600 hover:bg-slate-100"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4 text-xs">
              {/* Type Grid */}
              <div className="space-y-1.5">
                <label className="block font-bold text-slate-700">
                  {language === 'bn' ? 'বেতন হিসাবের ধরন বেছে নিন:' : 'Select Calculation Type:'}
                </label>
                <div className="grid grid-cols-2 gap-2">
                  {(
                    [
                      { id: 'regular', bn: 'সাধারণ পূর্ণ বেতন', en: 'Regular Full Rate', descBn: 'শ্রেণির নির্ধারিত পুরো বেতন' },
                      { id: 'free', bn: 'সম্পূর্ণ ফ্রি (০৳)', en: 'Full Free (0৳)', descBn: 'কোনো মাসিক বেতন বকেয়া হবে না' },
                      { id: 'half', bn: 'হাফ বেতন (৫০%)', en: 'Half Fee (50%)', descBn: 'মূল বেতনের অর্ধেক নেওয়া হবে' },
                      { id: 'percentage', bn: 'শতকরা (%) ছাড়', en: 'Percentage (%) Off', descBn: 'যেমন: ২৫%, ৩০%, ৭৫% বৃত্তি' },
                      { id: 'fixed_discount', bn: 'নির্দিষ্ট টাকা ছাড়', en: 'Fixed Taka Discount', descBn: 'মূল বেতন থেকে নির্দিষ্ট টাকা কম' },
                      { id: 'fixed_amount', bn: 'নির্দিষ্ট মাসিক বেতন', en: 'Custom Monthly Rate', descBn: 'কম বা বেশি যেকোনো নির্ধারিত টাকা' },
                    ] as Array<{ id: FeeConcessionType; bn: string; en: string; descBn: string }>
                  ).map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      onClick={() => {
                        setFormType(opt.id);
                        if (opt.id === 'percentage' && formValue <= 0) setFormValue(25);
                        if (opt.id === 'fixed_discount' && formValue <= 0) setFormValue(200);
                        if (opt.id === 'fixed_amount' && formValue <= 0) setFormValue(previewResolution.baseRate);
                      }}
                      className={`p-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                        formType === opt.id
                          ? 'bg-blue-600 text-white border-blue-700 shadow-xs'
                          : 'bg-white text-slate-800 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <div className="font-bold text-[11px]">{language === 'bn' ? opt.bn : opt.en}</div>
                      <div className={`text-[9px] mt-0.5 ${formType === opt.id ? 'text-blue-100' : 'text-slate-500'}`}>
                        {opt.descBn}
                      </div>
                    </button>
                  ))}
                </div>
              </div>

              {/* Numeric Value Input for percentage / fixed_discount / fixed_amount */}
              {(formType === 'percentage' || formType === 'fixed_discount' || formType === 'fixed_amount') && (
                <div className="p-3 bg-slate-50 border border-slate-200 rounded-xl space-y-1.5">
                  <label className="block font-bold text-slate-800">
                    {formType === 'percentage'
                      ? language === 'bn' ? 'ছাড়ের শতকরা হার (%)' : 'Discount Percentage (%)'
                      : formType === 'fixed_discount'
                      ? language === 'bn' ? 'প্রতি মাসে ছাড়ের পরিমাণ (৳)' : 'Monthly Discount Amount (৳)'
                      : language === 'bn' ? 'নির্ধারিত মাসিক বেতন (কম বা বেশি ৳)' : 'Custom Monthly Tuition (৳)'}
                  </label>
                  <DigitInput
                    min={0}
                    max={formType === 'percentage' ? 100 : undefined}
                    value={formValue}
                    onValueChange={(val) => setFormValue(val)}
                    className="w-full px-3 py-2 text-sm font-black border border-slate-300 rounded-lg bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                  />
                </div>
              )}

              {/* Reason / Category Label */}
              <div className="space-y-1.5">
                <label className="block font-bold text-slate-700">
                  {language === 'bn' ? 'বৃত্তি / ছাড়ের কারণ বা ক্যাটাগরি (ঐচ্ছিক)' : 'Category / Reason (Optional)'}
                </label>
                <div className="flex flex-wrap gap-1.5">
                  {CONCESSION_REASON_CHIPS_BN.map((chip) => (
                    <button
                      key={chip}
                      type="button"
                      onClick={() => setFormLabel(chip)}
                      className={`px-2 py-0.5 rounded-md text-[10px] font-semibold border transition-colors cursor-pointer ${
                        formLabel === chip
                          ? 'bg-amber-600 text-white border-amber-700'
                          : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {chip}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  value={formLabel}
                  onChange={(e) => setFormLabel(e.target.value)}
                  placeholder={language === 'bn' ? 'যেমন: উপবৃত্তি, মেধা বৃত্তি, ভাই-বোন ছাড়...' : 'e.g. Stipend, Merit Scholarship...'}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              {/* Optional Note */}
              <div>
                <label className="block font-bold text-slate-700 mb-1">
                  {language === 'bn' ? 'মন্তব্য / রেফারেন্স (ঐচ্ছিক)' : 'Note / Reference (Optional)'}
                </label>
                <input
                  type="text"
                  value={formNote}
                  onChange={(e) => setFormNote(e.target.value)}
                  placeholder={language === 'bn' ? 'যেমন: প্রধান শিক্ষকের অনুমোদনক্রমে...' : 'Approved by Principal...'}
                  className="w-full px-3 py-1.5 border border-slate-200 rounded-lg bg-white focus:ring-2 focus:ring-blue-500 focus:outline-none"
                />
              </div>

              {/* Live Calculation Preview */}
              <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl flex items-center justify-between text-xs">
                <div>
                  <div className="text-[10px] text-emerald-700 font-semibold">
                    {language === 'bn'
                      ? `মূল বেতন: ${formatTaka(previewResolution.baseRate)} ${
                          previewResolution.discountAmount > 0
                            ? `• ছাড়: -${formatTaka(previewResolution.discountAmount)}`
                            : previewResolution.extraAmount > 0
                            ? `• অতিরিক্ত: +${formatTaka(previewResolution.extraAmount)}`
                            : ''
                        }`
                      : `Base: ${formatTaka(previewResolution.baseRate)}`}
                  </div>
                  <div className="font-extrabold text-emerald-950 mt-0.5">
                    {language === 'bn' ? 'মাসিক প্রদেয় বেতন:' : 'Final Monthly Tuition:'}
                  </div>
                </div>
                <div className="text-xl font-black text-emerald-700 tabular-nums">
                  {formatTaka(previewResolution.effectiveRate)}
                  <span className="text-[10px] font-semibold text-emerald-600 ml-0.5">
                    {language === 'bn' ? '/মাস' : '/mo'}
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-100">
                <button
                  type="button"
                  onClick={() => setEditingStudent(null)}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-slate-700 font-bold hover:bg-slate-50 cursor-pointer"
                >
                  {language === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center space-x-1.5 px-4 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold shadow-xs cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  <span>{language === 'bn' ? 'সংরক্ষণ করুন' : 'Save Rate'}</span>
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
