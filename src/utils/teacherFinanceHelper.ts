import { ClassInfo, FeeItem, FeePayment, Staff, StaffSalaryPayment, Student } from '../types';
import {
  PAYROLL_MONTHS,
  StaffMonthPayrollSummary,
  computeStaffMonthSummary,
  getCurrentYearMonth,
} from './payrollCalculator';
import {
  FeeStatementTotals,
  StudentFeeStatementEntry,
  buildStudentFeeStatementEntries,
  summarizeFeeStatements,
} from './feeStatementHelper';
import { getManagedClassNames } from './academicClasses';

export interface TeacherSalaryStructure {
  basicSalary: number;
  houseRentAllowance: number;
  medicalAllowance: number;
  otherAllowance: number;
  grossSalary: number;
  providentFundDeduction: number;
  netMonthlyPayable: number;
}

export interface TeacherYearlySalaryReport {
  staff: Staff;
  year: string;
  salaryStructure: TeacherSalaryStructure;
  currentMonthSummary: StaffMonthPayrollSummary;
  months: StaffMonthPayrollSummary[];
  yearGross: number;
  yearNetPayable: number;
  yearPaid: number;
  yearDue: number;
  paidMonthsCount: number;
  partialMonthsCount: number;
  dueMonthsCount: number;
  paymentHistory: StaffSalaryPayment[];
}

/**
 * Strictly returns ONLY salary payments belonging to the resolved staff profile.
 * Never falls back to other staff members.
 */
export function filterSalaryPaymentsForStaff(
  staff: Staff | null | undefined,
  allPayments: StaffSalaryPayment[]
): StaffSalaryPayment[] {
  if (!staff || !Array.isArray(allPayments) || allPayments.length === 0) {
    return [];
  }
  const staffId = (staff.id || '').trim();
  const empId = (staff.employeeId || '').trim().toLowerCase();

  return allPayments.filter((p) => {
    if (!p) return false;
    if (staffId && p.staffId === staffId) return true;
    if (empId && (p.employeeId || '').trim().toLowerCase() === empId) return true;
    return false;
  });
}

/**
 * Builds the logged-in teacher's personal salary structure, monthly breakdown,
 * yearly totals, and sorted payment receipts.
 */
export function buildTeacherYearlySalaryReport(
  staff: Staff | null | undefined,
  year: string,
  allPayments: StaffSalaryPayment[],
  currentYm: string = getCurrentYearMonth()
): TeacherYearlySalaryReport | null {
  if (!staff) return null;

  const cleanYear = /^\d{4}$/.test((year || '').trim()) ? year.trim() : currentYm.slice(0, 4);
  const scopedPayments = filterSalaryPaymentsForStaff(staff, allPayments);

  const basicSalary = Number(staff.basicSalary) || 0;
  const houseRentAllowance = Number(staff.houseRentAllowance) || 0;
  const medicalAllowance = Number(staff.medicalAllowance) || 0;
  const otherAllowance = Number(staff.otherAllowance) || 0;
  const grossSalary = basicSalary + houseRentAllowance + medicalAllowance + otherAllowance;
  const providentFundDeduction = Number(staff.providentFundDeduction) || 0;
  const netMonthlyPayable = Math.max(0, grossSalary - providentFundDeduction);

  const months = PAYROLL_MONTHS.map((m) =>
    computeStaffMonthSummary(staff, `${cleanYear}-${m.key}`, scopedPayments, currentYm)
  );

  let yearGross = 0;
  let yearNetPayable = 0;
  let yearPaid = 0;
  let yearDue = 0;
  let paidMonthsCount = 0;
  let partialMonthsCount = 0;
  let dueMonthsCount = 0;

  for (const ms of months) {
    if (ms.status === 'BeforeJoining' || ms.status === 'Resigned') continue;
    yearGross += ms.grossSalary;
    yearNetPayable += ms.netPayable;
    yearPaid += ms.paidAmount;
    yearDue += ms.dueAmount;
    if (ms.status === 'Paid') paidMonthsCount++;
    else if (ms.status === 'Partial') {
      partialMonthsCount++;
      dueMonthsCount++;
    } else if (ms.status === 'Due') {
      dueMonthsCount++;
    }
  }

  const currentMonthSummary = computeStaffMonthSummary(staff, currentYm, scopedPayments, currentYm);
  const paymentHistory = [...scopedPayments].sort((a, b) =>
    String((b.paymentDate || '') + (b.createdAt || '')).localeCompare(
      String((a.paymentDate || '') + (a.createdAt || ''))
    )
  );

  return {
    staff,
    year: cleanYear,
    salaryStructure: {
      basicSalary,
      houseRentAllowance,
      medicalAllowance,
      otherAllowance,
      grossSalary,
      providentFundDeduction,
      netMonthlyPayable,
    },
    currentMonthSummary,
    months,
    yearGross,
    yearNetPayable,
    yearPaid,
    yearDue,
    paidMonthsCount,
    partialMonthsCount,
    dueMonthsCount,
    paymentHistory,
  };
}

/**
 * Returns the canonical list of classes the staff member is assigned to as Class Teacher.
 */
export function getClassTeacherAssignedClasses(
  staff: Staff | null | undefined,
  allClasses?: ClassInfo[]
): string[] {
  if (!staff || !Array.isArray(staff.assignedClasses) || staff.assignedClasses.length === 0) {
    return [];
  }

  const seen = new Set<string>();
  const rawUnique: string[] = [];
  for (const c of staff.assignedClasses) {
    const trimmed = String(c || '').trim();
    const key = trimmed.toLowerCase();
    if (trimmed && !seen.has(key)) {
      seen.add(key);
      rawUnique.push(trimmed);
    }
  }

  if (!Array.isArray(allClasses) || allClasses.length === 0) {
    return rawUnique;
  }

  const orderMap = new Map<string, number>();
  getManagedClassNames(allClasses, { includeInactive: true }).forEach((cls, idx) => {
    orderMap.set(cls.trim().toLowerCase(), idx);
  });

  return [...rawUnique].sort((a, b) => {
    const ra = orderMap.get(a.toLowerCase());
    const rb = orderMap.get(b.toLowerCase());
    if (ra !== undefined && rb !== undefined) return ra - rb;
    if (ra !== undefined) return -1;
    if (rb !== undefined) return 1;
    return a.localeCompare(b);
  });
}

/**
 * Strictly filters active students belonging ONLY to the teacher's assigned Class Teacher classes.
 * Returns [] if the teacher has no assigned classes.
 */
export function filterStudentsForClassTeacher(
  staff: Staff | null | undefined,
  students: Student[]
): Student[] {
  const assigned = getClassTeacherAssignedClasses(staff);
  if (assigned.length === 0 || !Array.isArray(students) || students.length === 0) {
    return [];
  }
  const assignedLower = new Set(assigned.map((c) => c.toLowerCase()));
  return students.filter((st) => {
    if (!st || st.status !== 'active') return false;
    const cls = (st.className || '').trim().toLowerCase();
    return Boolean(cls && assignedLower.has(cls));
  });
}

export interface ClassTeacherFeeSummaryResult {
  assignedClasses: string[];
  entries: StudentFeeStatementEntry[];
  totals: FeeStatementTotals;
}

/**
 * Computes Paid / Due / Total fee statements strictly for students in the teacher's
 * assigned Class Teacher class(es).
 */
export function buildClassTeacherFeeSummary(params: {
  staff: Staff | null | undefined;
  students: Student[];
  payments: FeePayment[];
  getDueFees: (student: Student) => FeeItem[];
  classes?: ClassInfo[];
}): ClassTeacherFeeSummaryResult {
  const { staff, students, payments, getDueFees, classes } = params;
  const assignedClasses = getClassTeacherAssignedClasses(staff, classes);
  if (assignedClasses.length === 0) {
    return {
      assignedClasses: [],
      entries: [],
      totals: summarizeFeeStatements([]),
    };
  }

  const scopedStudents = filterStudentsForClassTeacher(staff, students);
  const classOrder = classes ? getManagedClassNames(classes, { includeInactive: true }) : assignedClasses;
  const entries = buildStudentFeeStatementEntries({
    students: scopedStudents,
    payments,
    getDueFees,
  });
  const totals = summarizeFeeStatements(entries, classOrder);

  return {
    assignedClasses,
    entries,
    totals,
  };
}
