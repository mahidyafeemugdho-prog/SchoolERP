import React, { useMemo, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useSchool } from '../../context/SchoolContext';
import { StorageService } from '../../services/storage';
import { ClassInfo, FeePayment, Staff, StaffSalaryPayment, Student } from '../../types';
import {
  StaffMonthPayrollStatus,
  formatMonthLabel,
  getCurrentYearMonth,
} from '../../utils/payrollCalculator';
import {
  StatementSortOption,
  StatementStatusFilter,
  StudentFeeStatementEntry,
  filterAndSortFeeStatements,
  summarizeFeeStatements,
} from '../../utils/feeStatementHelper';
import {
  buildClassTeacherFeeSummary,
  buildTeacherYearlySalaryReport,
} from '../../utils/teacherFinanceHelper';
import { getManagedClassNames, getSectionsForClass } from '../../utils/academicClasses';
import {
  AlertCircle,
  Banknote,
  Calendar,
  CheckCircle2,
  CreditCard,
  DollarSign,
  Download,
  Eye,
  Lock,
  Printer,
  Receipt,
  Search,
  TrendingDown,
  TrendingUp,
  Users,
  Wallet,
  X,
} from 'lucide-react';
import { DEFAULT_SCHOOL_LOGO } from '../../data/schoolLogo';

interface TeacherMySalarySectionProps {
  teacherStaff: Staff | null;
  salaryPayments: StaffSalaryPayment[];
}

const getSalaryStatusBadge = (status: StaffMonthPayrollStatus, language: 'bn' | 'en') => {
  switch (status) {
    case 'Paid':
      return {
        label: language === 'bn' ? 'পরিশোধিত' : 'Paid',
        cls: 'bg-emerald-50 text-emerald-700 border-emerald-200',
      };
    case 'Partial':
      return {
        label: language === 'bn' ? 'আংশিক' : 'Partial',
        cls: 'bg-amber-50 text-amber-800 border-amber-200',
      };
    case 'Due':
      return {
        label: language === 'bn' ? 'বকেয়া' : 'Due',
        cls: 'bg-rose-50 text-rose-700 border-rose-200',
      };
    case 'Upcoming':
      return {
        label: language === 'bn' ? 'আসন্ন' : 'Upcoming',
        cls: 'bg-slate-50 text-slate-600 border-slate-200',
      };
    case 'BeforeJoining':
      return {
        label: language === 'bn' ? 'যোগদানের আগে' : 'Before Joining',
        cls: 'bg-slate-50 text-slate-400 border-slate-200',
      };
    case 'Resigned':
      return {
        label: language === 'bn' ? 'অব্যাহতি' : 'Resigned',
        cls: 'bg-slate-100 text-slate-500 border-slate-200',
      };
    default:
      return {
        label: language === 'bn' ? 'অনির্ধারিত' : 'Unconfigured',
        cls: 'bg-slate-50 text-slate-500 border-slate-200',
      };
  }
};

export const TeacherMySalarySection: React.FC<TeacherMySalarySectionProps> = ({
  teacherStaff,
  salaryPayments,
}) => {
  const { language, formatTaka, toBnNumber, formatDate } = useLanguage();
  const { schoolProfile } = useSchool();
  const currentYm = getCurrentYearMonth();
  const currentYearNum = Number(currentYm.slice(0, 4)) || new Date().getFullYear();

  const [selectedYear, setSelectedYear] = useState<string>(String(currentYearNum));
  const [selectedPaySlip, setSelectedPaySlip] = useState<StaffSalaryPayment | null>(null);

  const yearOptions = useMemo(() => {
    const years = new Set<string>([
      String(currentYearNum - 1),
      String(currentYearNum),
      String(currentYearNum + 1),
    ]);
    if (teacherStaff) {
      salaryPayments.forEach((p) => {
        if (
          (p.staffId === teacherStaff.id ||
            (teacherStaff.employeeId && p.employeeId === teacherStaff.employeeId)) &&
          /^\d{4}-\d{2}$/.test(p.month)
        ) {
          years.add(p.month.slice(0, 4));
        }
      });
    }
    return Array.from(years).sort((a, b) => b.localeCompare(a));
  }, [currentYearNum, salaryPayments, teacherStaff]);

  const report = useMemo(
    () => buildTeacherYearlySalaryReport(teacherStaff, selectedYear, salaryPayments, currentYm),
    [teacherStaff, selectedYear, salaryPayments, currentYm]
  );

  if (!teacherStaff || !report) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold">
              {language === 'bn'
                ? 'আপনার বেতনের হিসাব দেখতে স্টাফ প্রোফাইল লিংক প্রয়োজন'
                : 'Staff Profile Link Required to View Salary'}
            </div>
            <p className="mt-1 text-amber-800">
              {language === 'bn'
                ? 'আপনার লগইন অ্যাকাউন্টের সাথে এখনো কোনো শিক্ষক/স্টাফ প্রোফাইল সংযুক্ত করা হয়নি। নিরাপত্তার জন্য অন্য কোনো স্টাফের বেতন বা পে-রোল তথ্য দেখানো হচ্ছে না।'
                : 'No staff record is linked to your teacher account yet. Other staff salary records remain strictly private and hidden.'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  const curStatusBadge = getSalaryStatusBadge(report.currentMonthSummary.status, language);

  return (
    <div className="space-y-5">
      {/* Privacy Scope Banner */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-teal-50 text-teal-700 shrink-0">
            <Wallet className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-slate-900">
                {language === 'bn' ? 'আমার নিজস্ব বেতনের হিসাব' : 'My Personal Salary & Payroll'}
              </h2>
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                <Lock className="w-3 h-3" />
                {language === 'bn' ? 'ব্যক্তিগত প্রাইভেট ভিউ' : 'Private Self View'}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {language === 'bn'
                ? `${teacherStaff.nameBn || teacherStaff.nameEn} (ID: ${teacherStaff.employeeId}) • শুধুমাত্র আপনার নিজের বেতন, ভাতা, পরিশোধ ও বকেয়ার হিসাব`
                : `${teacherStaff.nameEn} (ID: ${teacherStaff.employeeId}) • Strictly your own salary structure, payments, and dues`}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <label className="text-xs font-semibold text-slate-600">
            {language === 'bn' ? 'বছর:' : 'Year:'}
          </label>
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(e.target.value)}
            className="px-3 py-1.5 rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-slate-800 focus:outline-none focus:border-blue-500"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {language === 'bn' ? toBnNumber(y) : y}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* 4 Salary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>{language === 'bn' ? 'মাসিক নিট বেতন' : 'Monthly Net Salary'}</span>
            <Banknote className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-2 text-xl font-bold text-slate-900 font-mono tabular-nums">
            {formatTaka(report.salaryStructure.netMonthlyPayable)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {language === 'bn'
              ? `মোট গ্রস: ${formatTaka(report.salaryStructure.grossSalary)}`
              : `Gross: ${formatTaka(report.salaryStructure.grossSalary)}`}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>
              {language === 'bn'
                ? `চলতি মাস (${formatMonthLabel(currentYm, 'bn')})`
                : `This Month (${formatMonthLabel(currentYm, 'en')})`}
            </span>
            <Calendar className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="mt-2 flex items-center gap-2">
            <span className={`px-2.5 py-1 rounded-lg border text-xs font-bold ${curStatusBadge.cls}`}>
              {curStatusBadge.label}
            </span>
          </div>
          <div className="mt-1.5 text-[11px] text-slate-600 tabular-nums">
            {language === 'bn'
              ? `পরিশোধ: ${formatTaka(report.currentMonthSummary.paidAmount)} · বকেয়া: ${formatTaka(report.currentMonthSummary.dueAmount)}`
              : `Paid: ${formatTaka(report.currentMonthSummary.paidAmount)} · Due: ${formatTaka(report.currentMonthSummary.dueAmount)}`}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>
              {language === 'bn'
                ? `মোট পরিশোধ (${toBnNumber(selectedYear)})`
                : `Total Paid (${selectedYear})`}
            </span>
            <TrendingUp className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-xl font-bold text-emerald-700 font-mono tabular-nums">
            {formatTaka(report.yearPaid)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {language === 'bn'
              ? `${toBnNumber(report.paidMonthsCount)} মাস পূর্ণ পরিশোধিত`
              : `${report.paidMonthsCount} month(s) fully paid`}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>
              {language === 'bn'
                ? `মোট বকেয়া (${toBnNumber(selectedYear)})`
                : `Total Due (${selectedYear})`}
            </span>
            <TrendingDown className="w-4 h-4 text-rose-600" />
          </div>
          <div
            className={`mt-2 text-xl font-bold font-mono tabular-nums ${
              report.yearDue > 0 ? 'text-rose-600' : 'text-slate-900'
            }`}
          >
            {formatTaka(report.yearDue)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {report.dueMonthsCount > 0
              ? language === 'bn'
                ? `${toBnNumber(report.dueMonthsCount)} মাসে বকেয়া রয়েছে`
                : `${report.dueMonthsCount} month(s) pending`
              : language === 'bn'
              ? 'কোনো বকেয়া নেই'
              : 'All cleared to date'}
          </div>
        </div>
      </div>

      {/* Salary Structure Card */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4">
        <h3 className="text-sm font-bold text-slate-900 mb-3">
          {language === 'bn' ? 'নির্ধারিত বেতন কাঠামো (Salary Structure)' : 'Configured Salary Structure'}
        </h3>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5 text-xs">
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-slate-500 text-[11px]">
              {language === 'bn' ? 'মূল বেতন (Basic)' : 'Basic Salary'}
            </div>
            <div className="font-bold text-slate-900 mt-1 font-mono tabular-nums">
              {formatTaka(report.salaryStructure.basicSalary)}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-slate-500 text-[11px]">
              {language === 'bn' ? 'বাড়ি ভাড়া ভাতা' : 'House Rent'}
            </div>
            <div className="font-bold text-slate-900 mt-1 font-mono tabular-nums">
              {formatTaka(report.salaryStructure.houseRentAllowance)}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-slate-500 text-[11px]">
              {language === 'bn' ? 'চিকিৎসা ভাতা' : 'Medical Allowance'}
            </div>
            <div className="font-bold text-slate-900 mt-1 font-mono tabular-nums">
              {formatTaka(report.salaryStructure.medicalAllowance)}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
            <div className="text-slate-500 text-[11px]">
              {language === 'bn' ? 'অন্যান্য ভাতা' : 'Other Allowance'}
            </div>
            <div className="font-bold text-slate-900 mt-1 font-mono tabular-nums">
              {formatTaka(report.salaryStructure.otherAllowance)}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-rose-50/70 border border-rose-200">
            <div className="text-rose-700 text-[11px]">
              {language === 'bn' ? 'পিএফ কর্তন (PF)' : 'PF Deduction'}
            </div>
            <div className="font-bold text-rose-700 mt-1 font-mono tabular-nums">
              -{formatTaka(report.salaryStructure.providentFundDeduction)}
            </div>
          </div>
          <div className="p-3 rounded-xl bg-emerald-50/80 border border-emerald-200">
            <div className="text-emerald-800 text-[11px] font-semibold">
              {language === 'bn' ? 'নিট প্রাপ্য (Net)' : 'Net Payable'}
            </div>
            <div className="font-black text-emerald-700 mt-1 font-mono tabular-nums">
              {formatTaka(report.salaryStructure.netMonthlyPayable)}
            </div>
          </div>
        </div>
      </div>

      {/* 12-Month Breakdown Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">
            {language === 'bn'
              ? `মাসভিত্তিক বেতন বিবরণী (${toBnNumber(selectedYear)})`
              : `Monthly Salary Register (${selectedYear})`}
          </h3>
          <span className="text-[11px] font-semibold text-slate-500 tabular-nums">
            {language === 'bn'
              ? `বার্ষিক প্রাপ্য: ${formatTaka(report.yearNetPayable)}`
              : `Yearly Payable: ${formatTaka(report.yearNetPayable)}`}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase font-bold text-[10px] border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3">{language === 'bn' ? 'মাস' : 'Month'}</th>
                <th className="py-2.5 px-3 text-right">{language === 'bn' ? 'গ্রস + বোনাস' : 'Gross + Bonus'}</th>
                <th className="py-2.5 px-3 text-right">{language === 'bn' ? 'কর্তন' : 'Deduction'}</th>
                <th className="py-2.5 px-3 text-right">{language === 'bn' ? 'নিট প্রাপ্য' : 'Net Payable'}</th>
                <th className="py-2.5 px-3 text-right">{language === 'bn' ? 'পরিশোধিত' : 'Paid'}</th>
                <th className="py-2.5 px-3 text-right">{language === 'bn' ? 'বকেয়া' : 'Due'}</th>
                <th className="py-2.5 px-3 text-center">{language === 'bn' ? 'অবস্থা' : 'Status'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {report.months.map((ms) => {
                const badge = getSalaryStatusBadge(ms.status, language);
                const totalDeduction = ms.providentFundDeduction + ms.otherDeduction;
                const isCurrent = ms.month === currentYm;
                return (
                  <tr
                    key={ms.month}
                    className={isCurrent ? 'bg-blue-50/40 font-medium' : 'hover:bg-slate-50'}
                  >
                    <td className="py-2.5 px-3 font-semibold text-slate-900">
                      <span>{formatMonthLabel(ms.month, language)}</span>
                      {isCurrent && (
                        <span className="ml-1.5 px-1.5 py-0.5 rounded bg-blue-100 text-blue-800 text-[9px] font-bold">
                          {language === 'bn' ? 'চলতি' : 'Current'}
                        </span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-700">
                      {formatTaka(ms.grossSalary)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums text-rose-600">
                      {totalDeduction > 0 ? `-${formatTaka(totalDeduction)}` : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-slate-900">
                      {formatTaka(ms.netPayable)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono tabular-nums font-bold text-emerald-700">
                      {ms.paidAmount > 0 ? formatTaka(ms.paidAmount) : '—'}
                    </td>
                    <td
                      className={`py-2.5 px-3 text-right font-mono tabular-nums font-bold ${
                        ms.dueAmount > 0 ? 'text-rose-600' : 'text-slate-400'
                      }`}
                    >
                      {ms.dueAmount > 0 ? formatTaka(ms.dueAmount) : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <span className={`px-2 py-0.5 rounded-md border text-[10px] font-bold ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot className="bg-slate-50 border-t-2 border-slate-200 font-bold text-xs">
              <tr>
                <td className="py-2.5 px-3 text-slate-900">
                  {language === 'bn' ? `মোট (${toBnNumber(selectedYear)})` : `Total (${selectedYear})`}
                </td>
                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-800">
                  {formatTaka(report.yearGross)}
                </td>
                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-600">—</td>
                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900">
                  {formatTaka(report.yearNetPayable)}
                </td>
                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700">
                  {formatTaka(report.yearPaid)}
                </td>
                <td className="py-2.5 px-3 text-right font-mono tabular-nums text-rose-600">
                  {formatTaka(report.yearDue)}
                </td>
                <td />
              </tr>
            </tfoot>
          </table>
        </div>
      </div>

      {/* Payment Receipts History */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
          <h3 className="text-sm font-bold text-slate-900">
            {language === 'bn'
              ? `বেতন পরিশোধের লেনদেন ইতিহাস (${toBnNumber(report.paymentHistory.length)})`
              : `Salary Payment History (${report.paymentHistory.length})`}
          </h3>
        </div>

        {report.paymentHistory.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-400">
            {language === 'bn'
              ? 'এখনো কোনো বেতন পরিশোধের ভাউচার রেকর্ড হয়নি।'
              : 'No salary payment vouchers recorded yet.'}
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-xs">
              <thead className="bg-slate-50 text-slate-600 uppercase font-bold text-[10px] border-b border-slate-200">
                <tr>
                  <th className="py-2.5 px-3">{language === 'bn' ? 'তারিখ' : 'Date'}</th>
                  <th className="py-2.5 px-3">{language === 'bn' ? 'ভাউচার নং' : 'Voucher'}</th>
                  <th className="py-2.5 px-3">{language === 'bn' ? 'মাস' : 'Month'}</th>
                  <th className="py-2.5 px-3">{language === 'bn' ? 'মাধ্যম' : 'Method'}</th>
                  <th className="py-2.5 px-3 text-right">{language === 'bn' ? 'পরিশোধিত' : 'Paid'}</th>
                  <th className="py-2.5 px-3 text-right">{language === 'bn' ? 'বকেয়া' : 'Due'}</th>
                  <th className="py-2.5 px-3 text-center">{language === 'bn' ? 'পে-স্লিপ' : 'Payslip'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {report.paymentHistory.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50">
                    <td className="py-2.5 px-3 font-mono text-slate-700 tabular-nums">
                      {formatDate(p.paymentDate)}
                    </td>
                    <td className="py-2.5 px-3 font-mono font-bold text-blue-700">{p.voucherNo}</td>
                    <td className="py-2.5 px-3 font-semibold text-slate-900">
                      {formatMonthLabel(p.month, language)}
                    </td>
                    <td className="py-2.5 px-3 text-slate-700">
                      {p.paymentMethod}
                      {p.referenceNo ? (
                        <span className="ml-1 text-[10px] text-slate-400 font-mono">({p.referenceNo})</span>
                      ) : null}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700 tabular-nums">
                      {formatTaka(p.paidAmount)}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono font-bold text-rose-600 tabular-nums">
                      {p.dueAmount > 0 ? formatTaka(p.dueAmount) : '—'}
                    </td>
                    <td className="py-2.5 px-3 text-center">
                      <button
                        type="button"
                        onClick={() => setSelectedPaySlip(p)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 text-[11px] font-semibold transition-colors"
                      >
                        <Receipt className="w-3.5 h-3.5" />
                        <span>{language === 'bn' ? 'দেখুন' : 'View'}</span>
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Payslip Preview Modal */}
      {selectedPaySlip && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-md w-full overflow-hidden text-xs">
            <div className="px-4 py-3 bg-slate-900 text-white flex items-center justify-between print:hidden">
              <div className="flex items-center gap-2 font-bold">
                <Receipt className="w-4 h-4 text-emerald-400" />
                <span>{language === 'bn' ? 'বেতন পে-স্লিপ (Pay Slip)' : 'Salary Pay Slip'}</span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPaySlip(null)}
                className="p-1 rounded hover:bg-white/15"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4">
              <div className="text-center border-b border-slate-200 pb-3">
                <img
                  src={schoolProfile.logoUrl || DEFAULT_SCHOOL_LOGO}
                  alt="School Logo"
                  className="w-10 h-10 object-contain mx-auto mb-1"
                />
                <h4 className="font-bold text-sm text-slate-900">
                  {language === 'bn'
                    ? schoolProfile.nameBn || schoolProfile.nameEn
                    : schoolProfile.nameEn}
                </h4>
                <p className="text-[11px] text-slate-500">
                  {language === 'bn' ? 'বেতন রসিদ / Pay Slip' : 'Official Salary Pay Slip'}
                </p>
              </div>

              <div className="grid grid-cols-2 gap-2 bg-slate-50 p-3 rounded-xl border border-slate-200">
                <div>
                  <span className="text-slate-500 block text-[10px]">
                    {language === 'bn' ? 'শিক্ষকের নাম' : 'Teacher Name'}
                  </span>
                  <strong className="text-slate-900">
                    {selectedPaySlip.staffNameBn || selectedPaySlip.staffNameEn}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px]">
                    {language === 'bn' ? 'আইডি / পদবি' : 'ID / Designation'}
                  </span>
                  <strong className="text-slate-900">
                    {selectedPaySlip.employeeId} · {selectedPaySlip.designation}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px]">
                    {language === 'bn' ? 'মাস' : 'Salary Month'}
                  </span>
                  <strong className="text-slate-900">
                    {formatMonthLabel(selectedPaySlip.month, language)}
                  </strong>
                </div>
                <div>
                  <span className="text-slate-500 block text-[10px]">
                    {language === 'bn' ? 'ভাউচার ও তারিখ' : 'Voucher & Date'}
                  </span>
                  <strong className="font-mono text-blue-700">
                    {selectedPaySlip.voucherNo} · {formatDate(selectedPaySlip.paymentDate)}
                  </strong>
                </div>
              </div>

              <div className="space-y-1.5 border border-slate-200 rounded-xl p-3">
                <div className="flex justify-between">
                  <span className="text-slate-600">{language === 'bn' ? 'মূল বেতন' : 'Basic Salary'}</span>
                  <span className="font-mono">{formatTaka(selectedPaySlip.basicSalary)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">{language === 'bn' ? 'বাড়ি ভাড়া ভাতা' : 'House Rent'}</span>
                  <span className="font-mono">{formatTaka(selectedPaySlip.houseRentAllowance)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">{language === 'bn' ? 'চিকিৎসা ও অন্যান্য ভাতা' : 'Medical & Other'}</span>
                  <span className="font-mono">
                    {formatTaka((selectedPaySlip.medicalAllowance || 0) + (selectedPaySlip.otherAllowance || 0))}
                  </span>
                </div>
                {(selectedPaySlip.bonus || 0) > 0 && (
                  <div className="flex justify-between text-emerald-700">
                    <span>{language === 'bn' ? 'বোনাস' : 'Bonus'}</span>
                    <span className="font-mono">+{formatTaka(selectedPaySlip.bonus)}</span>
                  </div>
                )}
                {((selectedPaySlip.providentFundDeduction || 0) + (selectedPaySlip.otherDeduction || 0)) > 0 && (
                  <div className="flex justify-between text-rose-600">
                    <span>{language === 'bn' ? 'মোট কর্তন' : 'Total Deductions'}</span>
                    <span className="font-mono">
                      -{formatTaka((selectedPaySlip.providentFundDeduction || 0) + (selectedPaySlip.otherDeduction || 0))}
                    </span>
                  </div>
                )}
                <div className="pt-2 border-t border-slate-200 flex justify-between font-bold text-slate-900">
                  <span>{language === 'bn' ? 'নিট প্রাপ্য' : 'Net Payable'}</span>
                  <span className="font-mono">{formatTaka(selectedPaySlip.netPayable)}</span>
                </div>
                <div className="flex justify-between font-bold text-emerald-700">
                  <span>{language === 'bn' ? 'পরিশোধিত' : 'Paid Amount'}</span>
                  <span className="font-mono">{formatTaka(selectedPaySlip.paidAmount)}</span>
                </div>
                <div className="flex justify-between font-bold text-rose-600">
                  <span>{language === 'bn' ? 'অবশিষ্ট বকেয়া' : 'Due Balance'}</span>
                  <span className="font-mono">{formatTaka(selectedPaySlip.dueAmount)}</span>
                </div>
              </div>

              <div className="flex justify-end gap-2 print:hidden">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold"
                >
                  <Printer className="w-3.5 h-3.5" />
                  <span>{language === 'bn' ? 'প্রিন্ট করুন' : 'Print'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setSelectedPaySlip(null)}
                  className="px-3.5 py-2 rounded-xl border border-slate-200 hover:bg-slate-50 font-semibold text-slate-700"
                >
                  {language === 'bn' ? 'বন্ধ করুন' : 'Close'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

interface TeacherClassFeesSectionProps {
  teacherStaff: Staff | null;
  students: Student[];
  payments: FeePayment[];
  classes: ClassInfo[];
}

export const TeacherClassFeesSection: React.FC<TeacherClassFeesSectionProps> = ({
  teacherStaff,
  students,
  payments,
  classes,
}) => {
  const { language, formatTaka, toBnNumber, formatDate } = useLanguage();
  const { schoolProfile } = useSchool();

  const [classFilter, setClassFilter] = useState<string>('all');
  const [sectionFilter, setSectionFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<StatementStatusFilter>('all');
  const [sortBy, setSortBy] = useState<StatementSortOption>('roll');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [detailEntry, setDetailEntry] = useState<StudentFeeStatementEntry | null>(null);

  const classFeeSummary = useMemo(
    () =>
      buildClassTeacherFeeSummary({
        staff: teacherStaff,
        students,
        payments,
        getDueFees: (st) => StorageService.getStudentDueFees(st),
        classes,
      }),
    [teacherStaff, students, payments, classes]
  );

  const assignedClasses = classFeeSummary.assignedClasses;
  const classOrder = useMemo(
    () => getManagedClassNames(classes, { includeInactive: true }),
    [classes]
  );

  const effectiveClassFilter =
    classFilter !== 'all' && assignedClasses.some((c) => c === classFilter) ? classFilter : 'all';

  const availableSections = useMemo(() => {
    const secSet = new Set<string>();
    const targetClasses = effectiveClassFilter === 'all' ? assignedClasses : [effectiveClassFilter];
    targetClasses.forEach((cls) => {
      getSectionsForClass(cls, classes).forEach((s) => secSet.add(s));
    });
    classFeeSummary.entries.forEach((e) => {
      if (effectiveClassFilter === 'all' || e.student.className === effectiveClassFilter) {
        if (e.student.section) secSet.add(e.student.section);
      }
    });
    return Array.from(secSet).sort();
  }, [assignedClasses, classes, classFeeSummary.entries, effectiveClassFilter]);

  const filteredEntries = useMemo(
    () =>
      filterAndSortFeeStatements(classFeeSummary.entries, {
        classFilter: effectiveClassFilter,
        sectionFilter,
        statusFilter,
        searchQuery,
        sortBy,
        classOrder,
      }),
    [
      classFeeSummary.entries,
      effectiveClassFilter,
      sectionFilter,
      statusFilter,
      searchQuery,
      sortBy,
      classOrder,
    ]
  );

  const filteredTotals = useMemo(
    () => summarizeFeeStatements(filteredEntries, classOrder),
    [filteredEntries, classOrder]
  );

  const handleDownloadClassFeesHtml = () => {
    if (filteredEntries.length === 0) return;
    const escapeHtml = (val: unknown) =>
      String(val ?? '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    const rowsHtml = filteredEntries
      .map(
        (e, i) => `<tr>
          <td>${i + 1}</td>
          <td style="font-family:monospace;">${escapeHtml(e.student.roll)}</td>
          <td style="font-family:monospace;">${escapeHtml(e.student.studentId)}</td>
          <td style="text-align:left;"><strong>${escapeHtml(e.student.nameBn || e.student.nameEn)}</strong><br/><span style="font-size:9px;color:#64748b;">${escapeHtml(e.student.className)} (${escapeHtml(e.student.section)})</span></td>
          <td style="text-align:right;">৳${e.totalAssessed.toLocaleString()}</td>
          <td style="text-align:right;color:#047857;font-weight:700;">৳${e.totalPaid.toLocaleString()}</td>
          <td style="text-align:right;color:${e.totalDue > 0 ? '#be123c' : '#64748b'};font-weight:700;">৳${e.totalDue.toLocaleString()}</td>
          <td>${e.totalDue <= 0 ? 'Paid' : 'Due'}</td>
        </tr>`
      )
      .join('');

    const html = `<!DOCTYPE html>
<html lang="bn">
<head>
<meta charset="UTF-8" />
<title>Class Teacher Fee Register - ${escapeHtml(assignedClasses.join(', '))}</title>
<style>
  body { font-family: system-ui, 'Noto Sans Bengali', sans-serif; color: #0f172a; padding: 18px; font-size: 11px; }
  h1 { margin: 0; font-size: 16px; }
  p { margin: 4px 0 12px; color: #475569; }
  table { width: 100%; border-collapse: collapse; }
  th, td { border: 1px solid #cbd5e1; padding: 6px 8px; text-align: center; }
  th { background: #f1f5f9; font-size: 10px; text-transform: uppercase; }
  tfoot td { background: #f8fafc; font-weight: 800; }
  @media print { .no-print { display: none; } }
</style>
</head>
<body>
  <div class="no-print" style="margin-bottom:10px;text-align:right;">
    <button onclick="window.print()" style="padding:8px 14px;background:#2563eb;color:#fff;border:none;border-radius:6px;font-weight:700;cursor:pointer;">Print / Save PDF</button>
  </div>
  <h1>${escapeHtml(schoolProfile.nameBn || schoolProfile.nameEn)}</h1>
  <p>Class Teacher Fee Ledger • Class: <strong>${escapeHtml(assignedClasses.join(', '))}</strong> • Students: ${filteredTotals.studentCount} • Total: ৳${filteredTotals.totalAssessed.toLocaleString()} • Paid: ৳${filteredTotals.totalPaid.toLocaleString()} • Due: ৳${filteredTotals.totalDue.toLocaleString()}</p>
  <table>
    <thead>
      <tr>
        <th>SL</th><th>Roll</th><th>Student ID</th><th style="text-align:left;">Student</th><th>Total Fee</th><th>Paid</th><th>Due</th><th>Status</th>
      </tr>
    </thead>
    <tbody>${rowsHtml}</tbody>
    <tfoot>
      <tr>
        <td colspan="4" style="text-align:right;">TOTAL (${filteredTotals.studentCount} Students):</td>
        <td style="text-align:right;">৳${filteredTotals.totalAssessed.toLocaleString()}</td>
        <td style="text-align:right;color:#047857;">৳${filteredTotals.totalPaid.toLocaleString()}</td>
        <td style="text-align:right;color:#be123c;">৳${filteredTotals.totalDue.toLocaleString()}</td>
        <td>${filteredTotals.collectionRate}%</td>
      </tr>
    </tfoot>
  </table>
</body>
</html>`;

    const blob = new Blob([html], { type: 'text/html;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `Class_Fee_Ledger_${assignedClasses.join('_').replace(/\s+/g, '_')}.html`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  if (!teacherStaff) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <div className="p-4 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2.5">
          <AlertCircle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
          <span>
            {language === 'bn'
              ? 'আপনার শিক্ষক অ্যাকাউন্টের সাথে স্টাফ প্রোফাইল সংযুক্ত না থাকায় শ্রেণির ফি হিসাব দেখানো যাচ্ছে না।'
              : 'Your teacher account is not linked to a Staff profile yet.'}
          </span>
        </div>
      </div>
    );
  }

  if (assignedClasses.length === 0) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-6">
        <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 flex items-start gap-2.5">
          <Lock className="w-4 h-4 text-slate-500 shrink-0 mt-0.5" />
          <div>
            <div className="font-bold text-slate-900">
              {language === 'bn'
                ? 'আপনি কোনো শ্রেণির "শ্রেণি শিক্ষক" হিসেবে নির্ধারিত নন'
                : 'No Class Teacher Assignment Found'}
            </div>
            <p className="mt-1 text-slate-600">
              {language === 'bn'
                ? 'শুধুমাত্র নির্ধারিত শ্রেণি শিক্ষক (Class Teacher) তার নিজস্ব শ্রেণির শিক্ষার্থীদের ফি (মোট, পরিশোধিত ও বকেয়া) হিসাব দেখতে পারবেন। অ্যাডমিন আপনাকে কোনো শ্রেণির দায়িত্ব দিলে এখানেই সব হিসাব দেখা যাবে।'
                : 'Only a designated Class Teacher can view student fee summaries (Total, Paid, Due) strictly for their assigned class(es).'}
            </p>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Scope Header */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2.5 rounded-xl bg-blue-50 text-blue-700 shrink-0">
            <Users className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="text-base font-bold text-slate-900">
                {language === 'bn'
                  ? 'আমার শ্রেণির শিক্ষার্থীদের ফি হিসাব'
                  : 'My Class Students Fee Ledger'}
              </h2>
              <span className="px-2 py-0.5 rounded-md bg-blue-50 text-blue-800 border border-blue-200 text-[10px] font-bold">
                {language === 'bn' ? 'শ্রেণি:' : 'Class:'} {assignedClasses.join(', ')}
              </span>
            </div>
            <p className="text-xs text-slate-500 mt-0.5">
              {language === 'bn'
                ? `শুধুমাত্র আপনার দায়িত্বপ্রাপ্ত শ্রেণির (${assignedClasses.join(', ')}) শিক্ষার্থীদের মোট ফি, পরিশোধ ও বকেয়া হিসাব`
                : `Strictly scoped to your assigned Class Teacher class(es): ${assignedClasses.join(', ')}`}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={handleDownloadClassFeesHtml}
          disabled={filteredEntries.length === 0}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:opacity-40 text-white text-xs font-semibold transition-colors whitespace-nowrap shrink-0"
        >
          <Download className="w-3.5 h-3.5" />
          <span>{language === 'bn' ? 'প্রিন্ট / PDF শিট' : 'Print / PDF Sheet'}</span>
        </button>
      </div>

      {/* 4 Summary KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3.5">
        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>{language === 'bn' ? 'মোট শিক্ষার্থী' : 'Total Students'}</span>
            <Users className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-2 text-xl font-bold text-slate-900 font-mono tabular-nums">
            {language === 'bn' ? toBnNumber(filteredTotals.studentCount) : filteredTotals.studentCount}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {language === 'bn'
              ? `পরিশোধিত ${toBnNumber(filteredTotals.clearedCount)} · বকেয়া ${toBnNumber(filteredTotals.dueStudentCount)}`
              : `${filteredTotals.clearedCount} Cleared · ${filteredTotals.dueStudentCount} With Dues`}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>{language === 'bn' ? 'মোট নির্ধারিত ফি (Total)' : 'Total Assessed Fee'}</span>
            <DollarSign className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="mt-2 text-xl font-bold text-slate-900 font-mono tabular-nums">
            {formatTaka(filteredTotals.totalAssessed)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {language === 'bn'
              ? `আদায়ের হার ${toBnNumber(filteredTotals.collectionRate)}%`
              : `${filteredTotals.collectionRate}% collection rate`}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>{language === 'bn' ? 'মোট পরিশোধিত (Paid)' : 'Total Paid'}</span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 text-xl font-bold text-emerald-700 font-mono tabular-nums">
            {formatTaka(filteredTotals.totalPaid)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {language === 'bn'
              ? `${toBnNumber(filteredTotals.clearedCount)} জনের কোনো বকেয়া নেই`
              : `${filteredTotals.clearedCount} student(s) fully paid`}
          </div>
        </div>

        <div className="bg-white rounded-2xl border border-slate-200 p-4">
          <div className="flex items-center justify-between text-xs text-slate-500 font-medium">
            <span>{language === 'bn' ? 'মোট বকেয়া (Due)' : 'Total Outstanding Due'}</span>
            <AlertCircle className="w-4 h-4 text-rose-600" />
          </div>
          <div
            className={`mt-2 text-xl font-bold font-mono tabular-nums ${
              filteredTotals.totalDue > 0 ? 'text-rose-600' : 'text-slate-900'
            }`}
          >
            {formatTaka(filteredTotals.totalDue)}
          </div>
          <div className="mt-1 text-[11px] text-slate-500 tabular-nums">
            {language === 'bn'
              ? `${toBnNumber(filteredTotals.dueStudentCount)} জনের বকেয়া রয়েছে`
              : `${filteredTotals.dueStudentCount} student(s) with dues`}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white rounded-2xl border border-slate-200 p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-2.5 text-xs">
        <div className="relative lg:col-span-2">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={
              language === 'bn'
                ? 'রোল, আইডি বা শিক্ষার্থীর নাম খুঁজুন...'
                : 'Search by roll, ID, or student name...'
            }
            className="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:outline-none focus:border-blue-500"
          />
        </div>

        {assignedClasses.length > 1 && (
          <select
            value={effectiveClassFilter}
            onChange={(e) => {
              setClassFilter(e.target.value);
              setSectionFilter('all');
            }}
            className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-semibold text-slate-800 focus:outline-none focus:border-blue-500"
          >
            <option value="all">
              {language === 'bn' ? 'আমার সকল নির্ধারিত শ্রেণি' : 'All Assigned Classes'}
            </option>
            {assignedClasses.map((cls) => (
              <option key={cls} value={cls}>
                {cls}
              </option>
            ))}
          </select>
        )}

        <select
          value={sectionFilter}
          onChange={(e) => setSectionFilter(e.target.value)}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-semibold text-slate-800 focus:outline-none focus:border-blue-500"
        >
          <option value="all">{language === 'bn' ? 'সকল শাখা (Section)' : 'All Sections'}</option>
          {availableSections.map((sec) => (
            <option key={sec} value={sec}>
              {language === 'bn' ? `শাখা ${sec}` : `Section ${sec}`}
            </option>
          ))}
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as StatementStatusFilter)}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-semibold text-slate-800 focus:outline-none focus:border-blue-500"
        >
          <option value="all">{language === 'bn' ? 'সকল অবস্থা' : 'All Statuses'}</option>
          <option value="with_dues">{language === 'bn' ? 'বকেয়া আছে' : 'With Dues'}</option>
          <option value="cleared">{language === 'bn' ? 'সম্পূর্ণ পরিশোধিত' : 'Fully Paid'}</option>
          <option value="overdue">{language === 'bn' ? 'মেয়াদোত্তীর্ণ বকেয়া' : 'Overdue'}</option>
        </select>

        <select
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value as StatementSortOption)}
          className="px-3 py-2 rounded-xl border border-slate-200 bg-slate-50 font-semibold text-slate-800 focus:outline-none focus:border-blue-500"
        >
          <option value="roll">{language === 'bn' ? 'রোল অনুযায়ী' : 'Sort by Roll'}</option>
          <option value="due_desc">{language === 'bn' ? 'সর্বোচ্চ বকেয়া' : 'Highest Due'}</option>
          <option value="paid_desc">{language === 'bn' ? 'সর্বোচ্চ পরিশোধিত' : 'Highest Paid'}</option>
          <option value="name">{language === 'bn' ? 'নাম অনুযায়ী' : 'Sort by Name'}</option>
        </select>
      </div>

      {/* Students Fee Table */}
      <div className="bg-white rounded-2xl border border-slate-200 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[680px] text-left text-xs">
            <thead className="bg-slate-50 text-slate-600 uppercase font-bold text-[10px] border-b border-slate-200">
              <tr>
                <th className="py-2.5 px-3">{language === 'bn' ? 'রোল' : 'Roll'}</th>
                <th className="py-2.5 px-3">{language === 'bn' ? 'আইডি' : 'Student ID'}</th>
                <th className="py-2.5 px-3">{language === 'bn' ? 'শিক্ষার্থীর নাম ও শ্রেণি' : 'Student & Class'}</th>
                <th className="py-2.5 px-3 text-right">{language === 'bn' ? 'মোট ফি (Total)' : 'Total Fee'}</th>
                <th className="py-2.5 px-3 text-right">{language === 'bn' ? 'পরিশোধিত (Paid)' : 'Paid'}</th>
                <th className="py-2.5 px-3 text-right">{language === 'bn' ? 'বকেয়া (Due)' : 'Due'}</th>
                <th className="py-2.5 px-3 text-center">{language === 'bn' ? 'অবস্থা' : 'Status'}</th>
                <th className="py-2.5 px-3 text-center">{language === 'bn' ? 'বিবরণী' : 'Details'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredEntries.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-slate-400">
                    {language === 'bn'
                      ? 'এই ফিল্টার অনুযায়ী কোনো শিক্ষার্থীর তথ্য পাওয়া যায়নি।'
                      : 'No students found matching current filters.'}
                  </td>
                </tr>
              ) : (
                filteredEntries.map((entry) => {
                  const st = entry.student;
                  return (
                    <tr key={st.id} className="hover:bg-slate-50">
                      <td className="py-2.5 px-3 font-mono font-bold text-slate-900 tabular-nums">
                        {st.roll}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-blue-700 font-semibold">
                        {st.studentId}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="font-bold text-slate-900">{st.nameBn || st.nameEn}</div>
                        <div className="text-[11px] text-slate-500">
                          {st.className} ({st.section})
                          {st.guardianPhone ? ` · ${st.guardianPhone}` : ''}
                        </div>
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-slate-900 tabular-nums">
                        {formatTaka(entry.totalAssessed)}
                      </td>
                      <td className="py-2.5 px-3 text-right font-mono font-bold text-emerald-700 tabular-nums">
                        {formatTaka(entry.totalPaid)}
                      </td>
                      <td
                        className={`py-2.5 px-3 text-right font-mono font-bold tabular-nums ${
                          entry.totalDue > 0 ? 'text-rose-600' : 'text-slate-400'
                        }`}
                      >
                        {formatTaka(entry.totalDue)}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        {entry.status === 'cleared' ? (
                          <span className="px-2 py-0.5 rounded-md bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                            {language === 'bn' ? 'পরিশোধিত' : 'Paid'}
                          </span>
                        ) : entry.status === 'overdue' ? (
                          <span className="px-2 py-0.5 rounded-md bg-rose-50 text-rose-700 border border-rose-200 text-[10px] font-bold">
                            {language === 'bn' ? 'মেয়াদোত্তীর্ণ' : 'Overdue'}
                          </span>
                        ) : (
                          <span className="px-2 py-0.5 rounded-md bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold">
                            {language === 'bn' ? 'বকেয়া' : 'Due'}
                          </span>
                        )}
                      </td>
                      <td className="py-2.5 px-3 text-center">
                        <button
                          type="button"
                          onClick={() => setDetailEntry(entry)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-100 hover:bg-blue-50 text-slate-700 hover:text-blue-700 text-[11px] font-semibold transition-colors"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>{language === 'bn' ? 'বিস্তারিত' : 'View'}</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
            {filteredEntries.length > 0 && (
              <tfoot className="bg-slate-50 border-t-2 border-slate-200 font-bold text-xs">
                <tr>
                  <td colSpan={3} className="py-2.5 px-3 text-right text-slate-900">
                    {language === 'bn'
                      ? `সর্বমোট (${toBnNumber(filteredTotals.studentCount)} জন):`
                      : `Grand Total (${filteredTotals.studentCount} Students):`}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-slate-900">
                    {formatTaka(filteredTotals.totalAssessed)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-emerald-700">
                    {formatTaka(filteredTotals.totalPaid)}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono tabular-nums text-rose-600">
                    {formatTaka(filteredTotals.totalDue)}
                  </td>
                  <td colSpan={2} className="py-2.5 px-3 text-center text-slate-600 font-mono">
                    {filteredTotals.collectionRate}%
                  </td>
                </tr>
              </tfoot>
            )}
          </table>
        </div>
      </div>

      {/* Read-only Student Fee Statement Modal */}
      {detailEntry && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-2xl border border-slate-200 max-w-2xl w-full max-h-[88vh] flex flex-col overflow-hidden text-xs">
            <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between shrink-0">
              <div>
                <h3 className="font-bold text-sm">
                  {detailEntry.student.nameBn || detailEntry.student.nameEn}
                </h3>
                <p className="text-[11px] text-slate-300">
                  {detailEntry.student.className} ({detailEntry.student.section}) · Roll:{' '}
                  {detailEntry.student.roll} · ID: {detailEntry.student.studentId}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setDetailEntry(null)}
                className="p-1.5 rounded-lg hover:bg-white/15"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 overflow-y-auto space-y-4">
              {/* Total / Paid / Due Strip */}
              <div className="grid grid-cols-3 gap-3">
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200">
                  <div className="text-[11px] text-slate-500">
                    {language === 'bn' ? 'মোট ফি (Total)' : 'Total Fee'}
                  </div>
                  <div className="text-base font-bold text-slate-900 font-mono mt-0.5">
                    {formatTaka(detailEntry.totalAssessed)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-emerald-50 border border-emerald-200">
                  <div className="text-[11px] text-emerald-700">
                    {language === 'bn' ? 'মোট পরিশোধ (Paid)' : 'Total Paid'}
                  </div>
                  <div className="text-base font-bold text-emerald-700 font-mono mt-0.5">
                    {formatTaka(detailEntry.totalPaid)}
                  </div>
                </div>
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200">
                  <div className="text-[11px] text-rose-700">
                    {language === 'bn' ? 'মোট বকেয়া (Due)' : 'Total Due'}
                  </div>
                  <div className="text-base font-bold text-rose-600 font-mono mt-0.5">
                    {formatTaka(detailEntry.totalDue)}
                  </div>
                </div>
              </div>

              {/* Outstanding Dues */}
              <div className="space-y-2">
                <h4 className="font-bold text-slate-900 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 text-rose-600" />
                  <span>
                    {language === 'bn'
                      ? `বকেয়া ফি বিবরণ (${toBnNumber(detailEntry.dues.length)})`
                      : `Outstanding Dues (${detailEntry.dues.length})`}
                  </span>
                </h4>
                {detailEntry.dues.length === 0 ? (
                  <p className="p-3 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 font-semibold">
                    {language === 'bn' ? '✓ এই শিক্ষার্থীর কোনো বকেয়া ফি নেই।' : '✓ No outstanding dues.'}
                  </p>
                ) : (
                  <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <table className="w-full text-left">
                      <thead className="bg-slate-50 text-[10px] text-slate-600 uppercase font-bold border-b border-slate-200">
                        <tr>
                          <th className="py-2 px-3">{language === 'bn' ? 'ফি খাত' : 'Fee Item'}</th>
                          <th className="py-2 px-3">{language === 'bn' ? 'সময়কাল' : 'Period'}</th>
                          <th className="py-2 px-3 text-right">{language === 'bn' ? 'পরিমাণ' : 'Amount'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {detailEntry.dues.map((d) => (
                          <tr key={d.id}>
                            <td className="py-2 px-3 font-semibold text-slate-900">{d.headName}</td>
                            <td className="py-2 px-3 text-slate-600">{d.month || d.dueDate || '—'}</td>
                            <td className="py-2 px-3 text-right font-mono font-bold text-rose-600">
                              {formatTaka(d.amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>

              {/* Payment History */}
              <div className="space-y-2">
                <h4 className="font-bold text-slate-900 flex items-center gap-1.5">
                  <CreditCard className="w-3.5 h-3.5 text-emerald-600" />
                  <span>
                    {language === 'bn'
                      ? `পরিশোধের রসিদ ইতিহাস (${toBnNumber(detailEntry.payments.length)})`
                      : `Payment History (${detailEntry.payments.length})`}
                  </span>
                </h4>
                {detailEntry.payments.length === 0 ? (
                  <p className="p-3 rounded-xl bg-slate-50 text-slate-500 border border-slate-200">
                    {language === 'bn' ? 'এখনো কোনো ফি পরিশোধ হয়নি।' : 'No payments recorded yet.'}
                  </p>
                ) : (
                  <div className="border border-slate-200 rounded-xl overflow-hidden">
                    <table className="w-full text-left">
                      <thead className="bg-slate-50 text-[10px] text-slate-600 uppercase font-bold border-b border-slate-200">
                        <tr>
                          <th className="py-2 px-3">{language === 'bn' ? 'তারিখ' : 'Date'}</th>
                          <th className="py-2 px-3">{language === 'bn' ? 'রসিদ নং' : 'Receipt'}</th>
                          <th className="py-2 px-3">{language === 'bn' ? 'মাধ্যম' : 'Method'}</th>
                          <th className="py-2 px-3 text-right">{language === 'bn' ? 'পরিমাণ' : 'Amount'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {detailEntry.payments.map((p) => (
                          <tr key={p.id}>
                            <td className="py-2 px-3 font-mono text-slate-700">{formatDate(p.paidDate)}</td>
                            <td className="py-2 px-3 font-mono font-bold text-blue-700">{p.receiptNo}</td>
                            <td className="py-2 px-3 text-slate-600">{p.paymentMethod}</td>
                            <td className="py-2 px-3 text-right font-mono font-bold text-emerald-700">
                              {formatTaka(p.amount)}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            </div>

            <div className="px-5 py-3 bg-slate-50 border-t border-slate-200 flex justify-end shrink-0">
              <button
                type="button"
                onClick={() => setDetailEntry(null)}
                className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white font-semibold"
              >
                {language === 'bn' ? 'বন্ধ করুন' : 'Close'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
