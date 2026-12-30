import { ClassFeeConfig, FeeInvoice, FeeItem, FeePayment, OnlinePaymentRequest, Student, StudentCoaching, StudentFeeConcession, StudentTransport } from '../types';
import { safeGetLocalStorage, safeSetLocalStorage } from './storageHelper';
import { matchesFeeHeadTitle } from './feeDuplicateCheck';

export const CUSTOM_FEE_COLUMNS_KEY = 'school_erp_custom_class_fee_columns';
export const HIDDEN_FEE_COLUMNS_KEY = 'school_erp_hidden_class_fee_columns';
export const STANDARD_FEE_DEADLINES_KEY = 'school_erp_class_fee_deadlines';
export const CLASS_FEES_UPDATED_EVENT = 'school_class_fees_updated';

export interface CustomFeeColumn {
  id: string;
  nameEn: string;
  nameBn: string;
  defaultAmount: number;
  category?: 'activity' | 'exam' | 'session' | 'monthly' | 'one_time';
  dueDate?: string; // Last date of fee submission (জমার শেষ তারিখ)
  lateFee?: number; // Late fine amount after due date passes (বিলম্ব ফি)
}

export interface StandardFeeDeadline {
  dueDate?: string;
  lateFee?: number;
}

export type StandardFeeColumnId =
  | 'admissionFee'
  | 'tuitionFee'
  | 'sessionFee'
  | 'examFee1stModelTest'
  | 'examFee1stSemester'
  | 'examFee2ndModelTest'
  | 'examFee2ndSemester'
  | 'examFee3rdModelTest'
  | 'examFee3rdSemester';

export interface StandardFeeColumnDef {
  id: StandardFeeColumnId;
  presetId: string;
  nameEn: string;
  nameBn: string;
  presetNameEn: string;
  presetNameBn: string;
  color: string;
  supportsDeadline: boolean;
  resolveAmount: (classFee: ClassFeeConfig) => number;
}

export const STANDARD_FEE_COLUMN_DEFS: StandardFeeColumnDef[] = [
  {
    id: 'admissionFee',
    presetId: 'admission',
    nameEn: 'Admission Fee',
    nameBn: 'ভর্তি ফি',
    presetNameEn: 'Admission Fee',
    presetNameBn: 'নতুন ভর্তি ফি',
    color: 'teal',
    supportsDeadline: false,
    resolveAmount: (c) => Number(c.admissionFee ?? 1500),
  },
  {
    id: 'tuitionFee',
    presetId: 'tuition',
    nameEn: 'Monthly Tuition',
    nameBn: 'মাসিক বেতন',
    presetNameEn: 'Monthly Tuition Fee',
    presetNameBn: 'মাসিক বেতন',
    color: 'blue',
    supportsDeadline: false,
    resolveAmount: (c) => Number(c.tuitionFee ?? 0),
  },
  {
    id: 'examFee1stModelTest',
    presetId: 'exam_mt1',
    nameEn: '1st Model Test',
    nameBn: '1ম মডেল টেস্ট',
    presetNameEn: '1st Model Test Fee',
    presetNameBn: '1ম মডেল টেস্ট ফি',
    color: 'amber',
    supportsDeadline: true,
    resolveAmount: (c) => Number(c.examFee1stModelTest ?? c.examFee1stTest ?? 0),
  },
  {
    id: 'examFee1stSemester',
    presetId: 'exam_sem1',
    nameEn: '1st Semester',
    nameBn: '1ম সেমিস্টার',
    presetNameEn: '1st Semester Exam Fee',
    presetNameBn: '1ম সেমিস্টার পরীক্ষা ফি',
    color: 'purple',
    supportsDeadline: true,
    resolveAmount: (c) => Number(c.examFee1stSemester ?? c.examFeeHalfYearly ?? 0),
  },
  {
    id: 'examFee2ndModelTest',
    presetId: 'exam_mt2',
    nameEn: '2nd Model Test',
    nameBn: '2য় মডেল টেস্ট',
    presetNameEn: '2nd Model Test Fee',
    presetNameBn: '2য় মডেল টেস্ট ফি',
    color: 'amber',
    supportsDeadline: true,
    resolveAmount: (c) => Number(c.examFee2ndModelTest ?? c.examFeeModelTest ?? 0),
  },
  {
    id: 'examFee2ndSemester',
    presetId: 'exam_sem2',
    nameEn: '2nd Semester',
    nameBn: '2য় সেমিস্টার',
    presetNameEn: '2nd Semester Exam Fee',
    presetNameBn: '2য় সেমিস্টার পরীক্ষা ফি',
    color: 'indigo',
    supportsDeadline: true,
    resolveAmount: (c) => Number(c.examFee2ndSemester ?? c.examFeeHalfYearly ?? 0),
  },
  {
    id: 'examFee3rdModelTest',
    presetId: 'exam_mt3',
    nameEn: '3rd Model Test',
    nameBn: '3য় মডেল টেস্ট',
    presetNameEn: '3rd Model Test Fee',
    presetNameBn: '3য় মডেল টেস্ট ফি',
    color: 'amber',
    supportsDeadline: true,
    resolveAmount: (c) => Number(c.examFee3rdModelTest ?? c.examFeeModelTest ?? 0),
  },
  {
    id: 'examFee3rdSemester',
    presetId: 'exam_sem3',
    nameEn: '3rd Semester',
    nameBn: '3য় সেমিস্টার',
    presetNameEn: '3rd Semester Exam Fee',
    presetNameBn: '3য় সেমিস্টার পরীক্ষা ফি',
    color: 'emerald',
    supportsDeadline: true,
    resolveAmount: (c) => Number(c.examFee3rdSemester ?? c.examFeeAnnual ?? 0),
  },
  {
    id: 'sessionFee',
    presetId: 'session',
    nameEn: 'Session Charge',
    nameBn: 'সেশন চার্জ',
    presetNameEn: 'Session Charge',
    presetNameBn: 'বাৎসরিক সেশন ফি',
    color: 'slate',
    supportsDeadline: true,
    resolveAmount: (c) => Number(c.sessionFee ?? 0),
  },
];

// Order used inside the Fee Collection Counter ("শ্রেণি প্রিসেট")
const COUNTER_STANDARD_ORDER: StandardFeeColumnId[] = [
  'admissionFee',
  'sessionFee',
  'examFee1stModelTest',
  'examFee1stSemester',
  'examFee2ndModelTest',
  'examFee2ndSemester',
  'examFee3rdModelTest',
  'examFee3rdSemester',
];

export const DEFAULT_CUSTOM_FEE_COLUMNS: CustomFeeColumn[] = [
  { id: 'computer_fee', nameEn: 'Computer Lab Fee', nameBn: 'কম্পিউটার ল্যাব ফি', defaultAmount: 300 },
];

export function getCustomFeeColumns(): CustomFeeColumn[] {
  try {
    const raw = safeGetLocalStorage(CUSTOM_FEE_COLUMNS_KEY);
    if (raw !== null) {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    }
  } catch {}
  return [...DEFAULT_CUSTOM_FEE_COLUMNS];
}

export function saveCustomFeeColumns(cols: CustomFeeColumn[]): void {
  safeSetLocalStorage(CUSTOM_FEE_COLUMNS_KEY, JSON.stringify(cols));
}

export function getHiddenStandardFeeColumns(): string[] {
  try {
    const raw = safeGetLocalStorage(HIDDEN_FEE_COLUMNS_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed : [];
    }
  } catch {}
  return [];
}

export function saveHiddenStandardFeeColumns(hidden: string[]): void {
  safeSetLocalStorage(HIDDEN_FEE_COLUMNS_KEY, JSON.stringify(hidden));
}

export function getStandardFeeDeadlines(): Record<string, StandardFeeDeadline> {
  try {
    const raw = safeGetLocalStorage(STANDARD_FEE_DEADLINES_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
    }
  } catch {}
  return {};
}

export function saveStandardFeeDeadlines(deadlines: Record<string, StandardFeeDeadline>): void {
  safeSetLocalStorage(STANDARD_FEE_DEADLINES_KEY, JSON.stringify(deadlines));
}

export function notifyClassFeesUpdated(): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent(CLASS_FEES_UPDATED_EVENT));
    window.dispatchEvent(new CustomEvent('school_profile_updated'));
  }
}

export interface ClassFeePresetItem {
  id: string;
  sourceType: 'standard' | 'custom' | 'transport' | 'coaching' | 'activity';
  sourceKey: string;
  nameEn: string;
  nameBn: string;
  defaultAmount: number;
  dueDate?: string;
  lateFee?: number;
  category?: string;
}

const normalizeTitleToken = (v?: string) =>
  (v || '').normalize('NFC').toLowerCase().replace(/[^a-z0-9\u0980-\u09FF]/g, '');

const extractStudentIdYear = (id?: string): number | null => {
  if (!id) return null;
  const hyphenMatch = id.match(/(?:^|[-_])(20\d{2})(?:[-_]|$)/);
  if (hyphenMatch) return parseInt(hyphenMatch[1], 10);
  const serialPrefixMatch = id.match(/^(20\d{2})\d{4,}$/);
  if (serialPrefixMatch) return parseInt(serialPrefixMatch[1], 10);
  return null;
};

/**
 * Determines whether a student should be treated as a New Admission (eligible for Admission Fee)
 * versus an Old / Continuing / Promoted student (no Admission Fee).
 */
export function isNewAdmissionStudent(
  student: Student | null | undefined,
  targetSession?: string
): boolean {
  if (!student) return true;
  if (student.admissionType === 'old') return false;
  if (student.status && student.status !== 'active') return false;

  const targetYear = parseInt(String(targetSession || student.session || '').trim(), 10);
  const studentSessionYear = parseInt(String(student.session || '').trim(), 10);
  const admissionDateMatch = String(student.admissionDate || '').trim().match(/^(20\d{2})/);
  const admissionYear = admissionDateMatch ? parseInt(admissionDateMatch[1], 10) : NaN;
  const idYear = extractStudentIdYear(student.studentId || student.admissionNo);

  if (Number.isFinite(targetYear)) {
    if (Number.isFinite(studentSessionYear) && studentSessionYear < targetYear) {
      return false;
    }
    if (idYear !== null && idYear < targetYear) {
      return false;
    }
    if (Number.isFinite(admissionYear)) {
      const isPreSessionNewAdmission =
        student.admissionType === 'new' &&
        admissionYear === targetYear - 1 &&
        (studentSessionYear === targetYear || idYear === targetYear);
      if (!isPreSessionNewAdmission && admissionYear < targetYear) {
        return false;
      }
    }
  } else if (Number.isFinite(studentSessionYear)) {
    if (idYear !== null && idYear < studentSessionYear) {
      return false;
    }
    if (Number.isFinite(admissionYear)) {
      const isPreSessionNewAdmission =
        student.admissionType === 'new' && admissionYear === studentSessionYear - 1;
      if (!isPreSessionNewAdmission && admissionYear < studentSessionYear) {
        return false;
      }
    }
  }

  return true;
}

/**
 * Returns the first day (YYYY-MM-01) of the month immediately following the given YYYY-MM-DD date string.
 * Uses pure numeric parsing to avoid local timezone drift.
 */
export function getFirstDayOfNextMonth(dateStr: string): string {
  const match = String(dateStr || '').trim().match(/^(\d{4})-(\d{2})/);
  if (!match) return '';
  let year = parseInt(match[1], 10);
  let month = parseInt(match[2], 10);
  if (!Number.isFinite(year) || !Number.isFinite(month) || month < 1 || month > 12) return '';
  month += 1;
  if (month > 12) {
    month = 1;
    year += 1;
  }
  return `${year}-${String(month).padStart(2, '0')}-01`;
}

/**
 * Resolves the billing start date (YYYY-MM-DD) for an Old Student (`admissionType === 'old'`)
 * so that adding an existing student via the form does not generate backdated dues.
 *
 * Precedence:
 * 1. Explicit `student.billingStartDate` (YYYY-MM-DD or YYYY-MM -> normalized to YYYY-MM-01).
 * 2. Creation timestamp embedded in form-created student IDs (`std_<13-digit-ms>`) -> 1st of next month.
 * 3. Returns null when not applicable (e.g. new admissions or legacy fixtures without timestamp).
 */
export function resolveOldStudentBillingStartDate(
  student: Student | null | undefined
): string | null {
  if (!student || student.admissionType !== 'old') return null;

  const explicit = String(student.billingStartDate || '').trim();
  if (explicit) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(explicit)) return explicit;
    if (/^\d{4}-\d{2}$/.test(explicit)) return `${explicit}-01`;
  }

  const idMatch = String(student.id || '').trim().match(/^std_(\d{13})$/);
  if (idMatch) {
    const ms = Number(idMatch[1]);
    if (Number.isFinite(ms)) {
      const dt = new Date(ms);
      const y = dt.getUTCFullYear();
      const m = dt.getUTCMonth() + 1;
      if (y >= 2020 && y <= 2100) {
        return getFirstDayOfNextMonth(`${y}-${String(m).padStart(2, '0')}-01`) || null;
      }
    }
  }

  return null;
}

export interface ResolvedStudentTuition {
  baseRate: number;
  effectiveRate: number;
  discountAmount: number;
  extraAmount: number;
  isModified: boolean;
  isFree: boolean;
  type: NonNullable<StudentFeeConcession['type']>;
  categoryLabel: string;
  labelBn: string;
  labelEn: string;
  badgeTone: 'slate' | 'emerald' | 'amber' | 'sky' | 'purple' | 'indigo';
}

/**
 * Computes the effective monthly tuition rate for a student accounting for
 * scholarships, stipends, half-free, full-free, fixed discounts, or custom monthly rates.
 */
export function resolveStudentMonthlyTuition(
  student: Student | null | undefined,
  baseClassTuition: number
): ResolvedStudentTuition {
  const baseRate = Math.max(0, Math.round(Number(baseClassTuition) || 0));
  const c = student?.feeConcession;

  if (!c || !c.type || c.type === 'regular') {
    return {
      baseRate,
      effectiveRate: baseRate,
      discountAmount: 0,
      extraAmount: 0,
      isModified: false,
      isFree: baseRate === 0,
      type: 'regular',
      categoryLabel: '',
      labelBn: 'সাধারণ বেতন',
      labelEn: 'Regular',
      badgeTone: 'slate',
    };
  }

  const label = (c.categoryLabel || '').trim();
  const rawVal = Number(c.value);
  const val = Number.isFinite(rawVal) ? Math.max(0, rawVal) : 0;

  let effectiveRate = baseRate;
  let defaultBn = 'সাধারণ বেতন';
  let defaultEn = 'Regular';
  let badgeTone: ResolvedStudentTuition['badgeTone'] = 'slate';

  switch (c.type) {
    case 'free':
      effectiveRate = 0;
      defaultBn = 'সম্পূর্ণ ফ্রি';
      defaultEn = 'Full Free';
      badgeTone = 'emerald';
      break;
    case 'half':
      effectiveRate = Math.round(baseRate / 2);
      defaultBn = 'হাফ বেতন (৫০%)';
      defaultEn = 'Half Fee (50%)';
      badgeTone = 'amber';
      break;
    case 'percentage': {
      const pct = Math.min(100, val);
      effectiveRate = Math.max(0, Math.round(baseRate * (1 - pct / 100)));
      defaultBn = `${pct}% ছাড়`;
      defaultEn = `${pct}% Off`;
      badgeTone = pct >= 100 ? 'emerald' : 'sky';
      break;
    }
    case 'fixed_discount':
      effectiveRate = Math.max(0, Math.round(baseRate - val));
      defaultBn = `৳${Math.round(val)} ছাড়`;
      defaultEn = `৳${Math.round(val)} Off`;
      badgeTone = effectiveRate === 0 ? 'emerald' : 'purple';
      break;
    case 'fixed_amount':
      effectiveRate = Math.max(0, Math.round(val));
      defaultBn = effectiveRate > baseRate ? 'বিশেষ বেতন (বর্ধিত)' : 'বিশেষ নির্ধারিত বেতন';
      defaultEn = effectiveRate > baseRate ? 'Custom Rate (+)' : 'Custom Rate';
      badgeTone = effectiveRate === 0 ? 'emerald' : 'indigo';
      break;
  }

  const discountAmount = Math.max(0, baseRate - effectiveRate);
  const extraAmount = Math.max(0, effectiveRate - baseRate);
  const isModified = true;

  return {
    baseRate,
    effectiveRate,
    discountAmount,
    extraAmount,
    isModified,
    isFree: effectiveRate === 0,
    type: c.type,
    categoryLabel: label,
    labelBn: label ? `${label} • ${defaultBn}` : defaultBn,
    labelEn: label ? `${label} • ${defaultEn}` : defaultEn,
    badgeTone,
  };
}

export function buildClassFeePresetItems(params: {
  classFee: ClassFeeConfig;
  hiddenStandardColumns?: string[];
  customColumns?: CustomFeeColumn[];
  transport?: StudentTransport | null;
  coaching?: StudentCoaching | null;
  standardDeadlines?: Record<string, StandardFeeDeadline>;
  includeFallbackActivities?: boolean;
  isNewAdmission?: boolean;
  studentTuitionRate?: number;
}): ClassFeePresetItem[] {
  const {
    classFee,
    hiddenStandardColumns = [],
    customColumns = [],
    transport = null,
    coaching = null,
    standardDeadlines = {},
    includeFallbackActivities = false,
    isNewAdmission = true,
    studentTuitionRate,
  } = params;

  const hiddenSet = new Set(hiddenStandardColumns);
  const hasActiveTransport = Boolean(
    transport && transport.status === 'active' && Number(transport.monthlyFare) > 0
  );
  const hasActiveCoaching = Boolean(
    coaching && coaching.status === 'active' && Number(coaching.monthlyFee) > 0
  );
  const items: ClassFeePresetItem[] = [];

  for (const colId of COUNTER_STANDARD_ORDER) {
    if (hiddenSet.has(colId)) continue;
    if (colId === 'admissionFee' && !isNewAdmission) continue;
    const def = STANDARD_FEE_COLUMN_DEFS.find((d) => d.id === colId);
    if (!def) continue;
    const rawAmt = def.resolveAmount(classFee);
    const amt = colId === 'tuitionFee' && studentTuitionRate !== undefined ? Math.max(0, Math.round(studentTuitionRate)) : rawAmt;
    // Admission (for new admission students) & Monthly Tuition remain visible when not deleted; other standard columns appear when amount > 0
    if (colId !== 'admissionFee' && colId !== 'tuitionFee' && amt <= 0) continue;
    const deadline = def.supportsDeadline ? standardDeadlines[colId] : undefined;
    items.push({
      id: def.presetId,
      sourceType: 'standard',
      sourceKey: def.id,
      nameEn: def.presetNameEn,
      nameBn: def.presetNameBn,
      defaultAmount: amt,
      dueDate: deadline?.dueDate,
      lateFee: deadline?.lateFee,
    });
  }

  // Custom fee columns defined in Class Fee Setup
  const customTokens = new Set<string>();
  for (const col of customColumns) {
    if (!col || !col.id) continue;
    const rawAmt =
      classFee.customFees && classFee.customFees[col.id] !== undefined
        ? Number(classFee.customFees[col.id])
        : Number(col.defaultAmount || 0);
    if (rawAmt <= 0) continue;
    const tokenEn = normalizeTitleToken(col.nameEn);
    const tokenBn = normalizeTitleToken(col.nameBn);
    const isTransportCustom =
      tokenEn.includes('transport') ||
      tokenBn.includes('transport') ||
      tokenBn.includes('পরিবহন');
    // Only show transport-related custom fees to students actively enrolled in transport
    if (isTransportCustom && !hasActiveTransport) continue;
    const isCoachingCustom =
      tokenEn.includes('coaching') ||
      tokenBn.includes('coaching') ||
      tokenBn.includes('কোচিং');
    if (isCoachingCustom && !hasActiveCoaching) continue;
    customTokens.add(tokenEn);
    customTokens.add(tokenBn);
    items.push({
      id: `custom_${col.id}`,
      sourceType: 'custom',
      sourceKey: col.id,
      nameEn: col.nameEn || col.nameBn,
      nameBn: col.nameBn || col.nameEn,
      defaultAmount: rawAmt,
      dueDate: col.dueDate,
      lateFee: col.lateFee,
      category: col.category,
    });
  }

  // Transport preset (reflects student's assigned monthly fare if active)
  if (!hiddenSet.has('transport')) {
    const hasCustomTransport = Array.from(customTokens).some(
      (t) => t.includes('transport') || t.includes('পরিবহন')
    );
    if (!hasCustomTransport) {
      if (hasActiveTransport && transport) {
        items.push({
          id: 'transport',
          sourceType: 'transport',
          sourceKey: 'transport',
          nameEn: 'Transport Bus Fee',
          nameBn: 'পরিবহন বাস ফি',
          defaultAmount: Number(transport.monthlyFare),
        });
      } else if (includeFallbackActivities) {
        items.push({
          id: 'transport',
          sourceType: 'transport',
          sourceKey: 'transport',
          nameEn: 'Transport Bus Fee',
          nameBn: 'পরিবহন বাস ফি',
          defaultAmount: 1500,
        });
      }
    }
  }

  // Coaching preset (reflects student's assigned monthly coaching fee if active)
  if (!hiddenSet.has('coaching')) {
    const hasCustomCoaching = Array.from(customTokens).some(
      (t) => t.includes('coaching') || t.includes('কোচিং')
    );
    if (!hasCustomCoaching && hasActiveCoaching && coaching) {
      items.push({
        id: 'coaching',
        sourceType: 'coaching',
        sourceKey: 'coaching',
        nameEn: 'Coaching Fee',
        nameBn: 'কোচিং ফি',
        defaultAmount: Number(coaching.monthlyFee),
      });
    }
  }

  return items;
}

export interface CollectClassFeeColumnDuesParams {
  student: Student;
  classFee: ClassFeeConfig;
  todayStr: string;
  isBeforeSessionBillingStart: boolean;
  billingStartDate?: string | null;
  studentSessionNum: number;
  invoices: FeeInvoice[];
  payments: FeePayment[];
  approvedOnlineRequests: OnlinePaymentRequest[];
  existingDues: FeeItem[];
  customColumns: CustomFeeColumn[];
  hiddenStandardColumns: string[];
  standardDeadlines: Record<string, StandardFeeDeadline>;
}

function isFeeColumnCovered(
  targetTitles: string[],
  targetYearStr: string,
  invoices: FeeInvoice[],
  payments: FeePayment[],
  approvedOnlineRequests: OnlinePaymentRequest[],
  existingDues: FeeItem[]
): boolean {
  // 1. Existing due item already added (e.g. unpaid invoice or matching ScheduledFee)
  if (
    existingDues.some((d) =>
      matchesFeeHeadTitle(targetTitles, targetYearStr, d.headName || '', d.month || d.dueDate || '')
    )
  ) {
    return true;
  }

  // 2. Any invoice for this student (settled or already tracked as unpaid in step 1)
  const inInvoices = invoices.some((inv) => {
    if (Array.isArray(inv.items) && inv.items.length > 0) {
      return inv.items.some((it) =>
        matchesFeeHeadTitle(
          targetTitles,
          targetYearStr,
          it.headName || '',
          it.month || inv.month || inv.session || ''
        )
      );
    }
    return matchesFeeHeadTitle(
      targetTitles,
      targetYearStr,
      inv.feeType || '',
      inv.month || inv.session || ''
    );
  });
  if (inInvoices) return true;

  // 3. Direct settled payments without matching invoice
  const inPayments = payments.some((p) => {
    const linkedInv = invoices.find((i) => i.id === p.invoiceId);
    if (linkedInv && linkedInv.dueAmount > 0 && linkedInv.status !== 'Paid') return false;
    if (Array.isArray(p.items) && p.items.length > 0) {
      return p.items.some((it) =>
        matchesFeeHeadTitle(
          targetTitles,
          targetYearStr,
          it.headName || '',
          it.month || p.paidDate || ''
        )
      );
    }
    if (p.notes) {
      return matchesFeeHeadTitle(targetTitles, targetYearStr, p.notes, p.paidDate || '');
    }
    return false;
  });
  if (inPayments) return true;

  // 4. Approved online payment requests
  const inApprovedOnline = approvedOnlineRequests.some((r) => {
    if (Array.isArray(r.items) && r.items.length > 0) {
      return r.items.some((it) =>
        matchesFeeHeadTitle(
          targetTitles,
          targetYearStr,
          it.headName || '',
          it.month || r.requestDate || ''
        )
      );
    }
    if (r.feeTitle) {
      return matchesFeeHeadTitle(targetTitles, targetYearStr, r.feeTitle, r.requestDate || '');
    }
    return false;
  });

  return inApprovedOnline;
}

export function collectClassFeeColumnDues(params: CollectClassFeeColumnDuesParams): FeeItem[] {
  const {
    student,
    classFee,
    todayStr,
    isBeforeSessionBillingStart,
    billingStartDate,
    studentSessionNum,
    invoices,
    payments,
    approvedOnlineRequests,
    existingDues,
    customColumns,
    hiddenStandardColumns,
    standardDeadlines,
  } = params;

  if (isBeforeSessionBillingStart) return [];

  const addedDues: FeeItem[] = [];
  const hiddenSet = new Set(hiddenStandardColumns);

  // 1. Standard exam & session columns that have a configured Last Date (dueDate)
  for (const def of STANDARD_FEE_COLUMN_DEFS) {
    if (!def.supportsDeadline) continue; // Admission & Tuition remain untouched
    if (hiddenSet.has(def.id)) continue;

    const deadline = standardDeadlines[def.id];
    const dueDate = deadline?.dueDate?.trim();
    if (!dueDate) continue;

    if (billingStartDate && dueDate < billingStartDate) {
      continue;
    }

    const colDueYear = parseInt(dueDate.slice(0, 4), 10);
    if (Number.isFinite(studentSessionNum) && Number.isFinite(colDueYear) && colDueYear < studentSessionNum) {
      continue;
    }

    // Only include in Due List once the last date has arrived or passed
    if (todayStr < dueDate) continue;

    const amount = def.resolveAmount(classFee);
    if (amount <= 0) continue;

    const targetTitles = [def.presetNameEn, def.presetNameBn, def.nameEn, def.nameBn];
    const targetYearStr = Number.isFinite(colDueYear) ? String(colDueYear) : '';

    if (
      isFeeColumnCovered(
        targetTitles,
        targetYearStr,
        invoices,
        payments,
        approvedOnlineRequests,
        [...existingDues, ...addedDues]
      )
    ) {
      continue;
    }

    const isOverdue = todayStr > dueDate;
    const lateFine = isOverdue && deadline?.lateFee ? Math.max(0, Number(deadline.lateFee)) : 0;

    addedDues.push({
      id: `due_std_${def.id}_${student.id}`,
      headName: `${def.presetNameBn} (${def.presetNameEn}) (জমার শেষ তারিখ: ${dueDate})${
        lateFine > 0 ? ` [বিলম্ব ফি: ৳${lateFine}]` : ''
      }`,
      month: Number.isFinite(colDueYear) ? `${colDueYear} Session` : undefined,
      dueDate,
      isOverdue,
      amount: amount + lateFine,
    });
  }

  // 2. Custom fee columns with configured Last Date (dueDate)
  for (const col of customColumns) {
    if (!col || !col.id) continue;
    const dueDate = col.dueDate?.trim();
    if (!dueDate) continue;

    if (billingStartDate && dueDate < billingStartDate) {
      continue;
    }

    const colDueYear = parseInt(dueDate.slice(0, 4), 10);
    if (Number.isFinite(studentSessionNum) && Number.isFinite(colDueYear) && colDueYear < studentSessionNum) {
      continue;
    }

    // Only include in Due List once the last date has arrived or passed
    if (todayStr < dueDate) continue;

    const amount =
      classFee?.customFees && classFee.customFees[col.id] !== undefined
        ? Number(classFee.customFees[col.id])
        : Number(col.defaultAmount || 0);
    if (amount <= 0) continue;

    const targetTitles = [col.nameEn, col.nameBn].filter(Boolean) as string[];
    const targetYearStr = Number.isFinite(colDueYear) ? String(colDueYear) : '';

    if (
      isFeeColumnCovered(
        targetTitles,
        targetYearStr,
        invoices,
        payments,
        approvedOnlineRequests,
        [...existingDues, ...addedDues]
      )
    ) {
      continue;
    }

    const isOverdue = todayStr > dueDate;
    const lateFine = isOverdue && col.lateFee ? Math.max(0, Number(col.lateFee)) : 0;

    addedDues.push({
      id: `due_custom_${col.id}_${student.id}`,
      headName: `${col.nameBn || col.nameEn} (জমার শেষ তারিখ: ${dueDate})${
        lateFine > 0 ? ` [বিলম্ব ফি: ৳${lateFine}]` : ''
      }`,
      month: Number.isFinite(colDueYear) ? `${colDueYear} Session` : undefined,
      dueDate,
      isOverdue,
      amount: amount + lateFine,
    });
  }

  return addedDues;
}
