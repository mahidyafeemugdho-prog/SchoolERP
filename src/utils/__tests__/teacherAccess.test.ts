import { describe, expect, it } from 'vitest';
import {
  isTabAuthorized,
  canManageNotices,
  canManageClassRoutine,
  canManageExamRoutine,
  canTeacherEditExamMarks,
} from '../../utils/permissions';
import { resolveTeacherStaffProfile } from '../../utils/teacherResolver';
import {
  buildClassTeacherFeeSummary,
  buildTeacherYearlySalaryReport,
  filterSalaryPaymentsForStaff,
  filterStudentsForClassTeacher,
} from '../../utils/teacherFinanceHelper';
import { StorageService } from '../../services/storage';
import {
  Exam,
  FeeItem,
  FeePayment,
  MarksEntry,
  Staff,
  StaffSalaryPayment,
  Student,
  UserProfile,
} from '../../types';

const memStore: Record<string, string> = {};
if (typeof globalThis.localStorage === 'undefined') {
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem: (k: string) => (k in memStore ? memStore[k] : null),
      setItem: (k: string, v: string) => {
        memStore[k] = String(v);
      },
      removeItem: (k: string) => {
        delete memStore[k];
      },
      clear: () => {
        Object.keys(memStore).forEach((k) => delete memStore[k]);
      },
      key: (i: number) => Object.keys(memStore)[i] ?? null,
      get length() {
        return Object.keys(memStore).length;
      },
    },
    configurable: true,
  });
}

const teacherUser: UserProfile = {
  id: 'usr_t1',
  schoolId: 'SCH01',
  role: 'teacher',
  name: 'Karim Uddin',
  nameBn: 'করিম উদ্দিন',
  username: 'karim',
  email: 'karim@school.edu.bd',
  linkedStaffId: 'stf_1',
  permissions: {
    manageStudents: true,
    manageAttendance: true,
    manageExams: true,
    manageFees: false,
    manageRoutine: false,
    manageHomework: true,
    manageLibrary: false,
  },
};

const adminUser: UserProfile = {
  id: 'usr_a1',
  schoolId: 'SCH01',
  role: 'admin',
  name: 'Head Teacher',
  nameBn: 'প্রধান শিক্ষক',
  username: 'admin1',
  email: 'admin@school.edu.bd',
  permissions: {
    manageStudents: true,
    manageAttendance: true,
    manageExams: true,
    manageFees: true,
    manageRoutine: true,
    manageHomework: true,
    manageLibrary: true,
  },
};

describe('Teacher RBAC & Strict Privacy Isolation', () => {
  it('authorizes teacher to view dashboard, attendance, routine, examinations, notices, homework, and reports', () => {
    expect(isTabAuthorized('dashboard', 'teacher', teacherUser)).toBe(true);
    expect(isTabAuthorized('students', 'teacher', teacherUser)).toBe(true);
    expect(isTabAuthorized('attendance', 'teacher', teacherUser)).toBe(true);
    expect(isTabAuthorized('routine', 'teacher', teacherUser)).toBe(true);
    expect(isTabAuthorized('examinations', 'teacher', teacherUser)).toBe(true);
    expect(isTabAuthorized('homework', 'teacher', teacherUser)).toBe(true);
    expect(isTabAuthorized('reports', 'teacher', teacherUser)).toBe(true);
    expect(isTabAuthorized('analytics', 'teacher', teacherUser)).toBe(true);
    expect(isTabAuthorized('notices', 'teacher', teacherUser)).toBe(true);
  });

  it('keeps teachers strictly read-only for Notices, Class Routine, and Exam Routine even with legacy permissions', () => {
    const legacyTeacher: UserProfile = {
      ...teacherUser,
      permissions: { ...teacherUser.permissions!, manageRoutine: true, manageExams: true },
    };
    expect(canManageNotices('teacher')).toBe(false);
    expect(canManageClassRoutine('teacher', legacyTeacher)).toBe(false);
    expect(canManageExamRoutine('teacher', legacyTeacher)).toBe(false);

    // Admins & Super Admins retain full create/edit/delete permissions
    expect(canManageNotices('super_admin')).toBe(true);
    expect(canManageNotices('admin')).toBe(true);
    expect(canManageClassRoutine('admin', adminUser)).toBe(true);
    expect(canManageExamRoutine('admin', adminUser)).toBe(true);
    expect(canManageClassRoutine('super_admin', null)).toBe(true);
    expect(canManageExamRoutine('super_admin', null)).toBe(true);
  });

  it('blocks teacher from fees, staff payroll, academic structure, settings, master portal, qr kiosk, and certificates', () => {
    expect(isTabAuthorized('fees', 'teacher', teacherUser)).toBe(false);
    expect(isTabAuthorized('staff', 'teacher', teacherUser)).toBe(false);
    expect(isTabAuthorized('academic', 'teacher', teacherUser)).toBe(false);
    expect(isTabAuthorized('settings', 'teacher', teacherUser)).toBe(false);
    expect(isTabAuthorized('master_portal', 'teacher', teacherUser)).toBe(false);
    expect(isTabAuthorized('qr_attendance', 'teacher', teacherUser)).toBe(false);
    expect(isTabAuthorized('certificates', 'teacher', teacherUser)).toBe(false);
    expect(isTabAuthorized('blog', 'teacher', teacherUser)).toBe(false);
  });

  it('resolves strictly ONLY the logged-in teacher staff record with no fallback', () => {
    const staffList: Staff[] = [
      {
        id: 'stf_other',
        schoolId: 'SCH01',
        employeeId: 'EMP002',
        nameEn: 'Other Teacher',
        nameBn: 'অন্য শিক্ষক',
        gender: 'Male',
        designation: 'Teacher',
        department: 'Science',
        role: 'teacher',
        phone: '01700000002',
        email: 'other@school.edu.bd',
        qualification: 'B.Sc',
        joiningDate: '2022-01-01',
        basicSalary: 20000,
        houseRentAllowance: 0,
        medicalAllowance: 0,
        otherAllowance: 0,
        providentFundDeduction: 0,
        status: 'active',
      },
      {
        id: 'stf_1',
        schoolId: 'SCH01',
        employeeId: 'EMP001',
        nameEn: 'Karim Uddin',
        nameBn: 'করিম উদ্দিন',
        gender: 'Male',
        designation: 'Senior Teacher',
        department: 'Mathematics',
        role: 'teacher',
        phone: '01700000001',
        email: 'karim@school.edu.bd',
        qualification: 'M.Sc',
        joiningDate: '2020-01-01',
        basicSalary: 25000,
        houseRentAllowance: 0,
        medicalAllowance: 0,
        otherAllowance: 0,
        providentFundDeduction: 0,
        status: 'active',
      },
    ];

    const matched = resolveTeacherStaffProfile(teacherUser, staffList);
    expect(matched?.id).toBe('stf_1');

    const unlinkedTeacher: UserProfile = {
      id: 'usr_unlinked',
      schoolId: 'SCH01',
      role: 'teacher',
      name: 'Unlinked Teacher',
      nameBn: 'আনলিংকড শিক্ষক',
      username: 'unknown_user',
      email: 'unknown@school.edu.bd',
    };
    expect(resolveTeacherStaffProfile(unlinkedTeacher, staffList)).toBeNull();
  });

  it('blocks teachers from entering, saving, or submitting marks once an exam is published', () => {
    const draftExam: Pick<Exam, 'isPublished'> = { isPublished: false };
    const publishedExam: Pick<Exam, 'isPublished'> = { isPublished: true };

    expect(canTeacherEditExamMarks('teacher', draftExam)).toBe(true);
    expect(canTeacherEditExamMarks('teacher', publishedExam)).toBe(false);
    expect(canTeacherEditExamMarks('super_admin', publishedExam)).toBe(true);
    expect(canTeacherEditExamMarks('admin', publishedExam)).toBe(true);

    localStorage.clear();
    const publishedExamObj: Exam = {
      id: 'ex_pub_lock',
      nameEn: 'Published Final',
      nameBn: 'প্রকাশিত বার্ষিক',
      term: 'annual',
      session: '2026',
      startDate: '2026-11-01',
      endDate: '2026-11-15',
      isPublished: true,
      applicableClasses: ['Class 10'],
    };
    const draftExamObj: Exam = {
      id: 'ex_draft_ok',
      nameEn: 'Draft Mid',
      nameBn: 'খসড়া অর্ধ-বার্ষিক',
      term: 'half_yearly',
      session: '2026',
      startDate: '2026-06-01',
      endDate: '2026-06-15',
      isPublished: false,
      applicableClasses: ['Class 10'],
    };
    StorageService.saveExam(publishedExamObj);
    StorageService.saveExam(draftExamObj);

    const existingPublishedMark: MarksEntry = {
      id: 'm_pub_1',
      examId: 'ex_pub_lock',
      studentId: 'std_1',
      className: 'Class 10',
      subjectId: 'sub_1',
      subjectName: 'Bangla',
      written: 60,
      mcq: 25,
      practical: 0,
      total: 85,
      grade: 'A+',
      gpa: 5.0,
      approvalStatus: 'published',
    };
    StorageService.saveMarksBatch([existingPublishedMark]);

    // Teacher attempt to mutate published exam marks must be ignored
    StorageService.saveMarksBatch(
      [{ ...existingPublishedMark, written: 10, total: 35, grade: 'D', gpa: 1.0 }],
      { actorRole: 'teacher' }
    );
    expect(StorageService.getMarks().find((m) => m.id === 'm_pub_1')?.total).toBe(85);
    expect(
      StorageService.submitMarksDraft('ex_pub_lock', 'sub_1', {
        name: 'Teacher',
        id: 'usr_t1',
        role: 'teacher',
      })
    ).toBe(0);

    // Teacher attempt on draft exam succeeds
    const draftMark: MarksEntry = {
      ...existingPublishedMark,
      id: 'm_draft_1',
      examId: 'ex_draft_ok',
      total: 72,
      grade: 'A',
      gpa: 4.0,
      approvalStatus: 'draft',
    };
    StorageService.saveMarksBatch([draftMark], { actorRole: 'teacher' });
    expect(StorageService.getMarks().some((m) => m.id === 'm_draft_1')).toBe(true);
    expect(
      StorageService.submitMarksDraft('ex_draft_ok', 'sub_1', {
        name: 'Teacher',
        id: 'usr_t1',
        role: 'teacher',
      })
    ).toBe(1);

    // Super Admin can still update marks if needed
    StorageService.saveMarksBatch(
      [{ ...existingPublishedMark, written: 65, total: 90 }],
      { actorRole: 'super_admin' }
    );
    expect(StorageService.getMarks().find((m) => m.id === 'm_pub_1')?.total).toBe(90);
  });

  it('scopes personal salary payments and yearly report strictly to the logged-in teacher', () => {
    const teacherStaff: Staff = {
      id: 'stf_1',
      schoolId: 'SCH01',
      employeeId: 'EMP001',
      nameEn: 'Karim Uddin',
      nameBn: 'করিম উদ্দিন',
      gender: 'Male',
      designation: 'Senior Teacher',
      department: 'Mathematics',
      role: 'teacher',
      phone: '01700000001',
      email: 'karim@school.edu.bd',
      qualification: 'M.Sc',
      joiningDate: '2025-01-01',
      basicSalary: 20000,
      houseRentAllowance: 5000,
      medicalAllowance: 1500,
      otherAllowance: 500,
      providentFundDeduction: 1000,
      status: 'active',
    };

    const allSalaryPayments: StaffSalaryPayment[] = [
      {
        id: 'sal_1',
        voucherNo: 'SAL-001',
        staffId: 'stf_1',
        employeeId: 'EMP001',
        staffNameEn: 'Karim Uddin',
        staffNameBn: 'করিম উদ্দিন',
        designation: 'Senior Teacher',
        department: 'Mathematics',
        month: '2026-01',
        basicSalary: 20000,
        houseRentAllowance: 5000,
        medicalAllowance: 1500,
        otherAllowance: 500,
        bonus: 0,
        providentFundDeduction: 1000,
        otherDeduction: 0,
        grossSalary: 27000,
        netPayable: 26000,
        paidAmount: 26000,
        dueAmount: 0,
        paymentDate: '2026-02-01',
        paymentMethod: 'Bank',
        paidBy: 'Accountant',
        status: 'Paid',
        createdAt: '2026-02-01T10:00:00Z',
      },
      {
        id: 'sal_other',
        voucherNo: 'SAL-002',
        staffId: 'stf_other',
        employeeId: 'EMP002',
        staffNameEn: 'Other Teacher',
        staffNameBn: 'অন্য শিক্ষক',
        designation: 'Teacher',
        department: 'Science',
        month: '2026-01',
        basicSalary: 30000,
        houseRentAllowance: 5000,
        medicalAllowance: 1500,
        otherAllowance: 0,
        bonus: 0,
        providentFundDeduction: 1000,
        otherDeduction: 0,
        grossSalary: 36500,
        netPayable: 35500,
        paidAmount: 35500,
        dueAmount: 0,
        paymentDate: '2026-02-01',
        paymentMethod: 'Bank',
        paidBy: 'Accountant',
        status: 'Paid',
        createdAt: '2026-02-01T10:05:00Z',
      },
    ];

    expect(filterSalaryPaymentsForStaff(null, allSalaryPayments)).toEqual([]);
    expect(buildTeacherYearlySalaryReport(null, '2026', allSalaryPayments, '2026-02')).toBeNull();

    const scopedPayments = filterSalaryPaymentsForStaff(teacherStaff, allSalaryPayments);
    expect(scopedPayments).toHaveLength(1);
    expect(scopedPayments[0].id).toBe('sal_1');

    const report = buildTeacherYearlySalaryReport(teacherStaff, '2026', allSalaryPayments, '2026-02');
    expect(report).not.toBeNull();
    expect(report!.salaryStructure.grossSalary).toBe(27000);
    expect(report!.salaryStructure.netMonthlyPayable).toBe(26000);
    expect(report!.yearPaid).toBe(26000);
    expect(report!.yearDue).toBe(26000); // Feb 2026 is currentYm and unpaid
    expect(report!.paymentHistory.map((p) => p.id)).toEqual(['sal_1']);
  });

  it('scopes student fee ledger strictly to the class teacher assigned classes only', () => {
    const classTeacher: Staff = {
      id: 'stf_ct_10',
      schoolId: 'SCH01',
      employeeId: 'EMP010',
      nameEn: 'Karim Uddin',
      nameBn: 'করিম উদ্দিন',
      gender: 'Male',
      designation: 'Senior Teacher',
      department: 'Science',
      role: 'teacher',
      assignedClasses: ['Class 10'],
      phone: '01700000010',
      email: 'karim@school.edu.bd',
      qualification: 'M.Sc',
      joiningDate: '2021-01-01',
      basicSalary: 25000,
      houseRentAllowance: 0,
      medicalAllowance: 0,
      otherAllowance: 0,
      providentFundDeduction: 0,
      status: 'active',
    };

    const nonClassTeacher: Staff = {
      ...classTeacher,
      id: 'stf_no_cls',
      assignedClasses: [],
    };

    const baseStudentFields = {
      dob: '2010-01-01',
      bloodGroup: 'O+',
      session: '2026',
      fatherNameEn: 'Father Name',
      fatherNameBn: 'পিতার নাম',
      motherNameEn: 'Mother Name',
      motherNameBn: 'মাতার নাম',
      guardianRelation: 'Father',
      presentAddress: 'Dhaka',
      permanentAddress: 'Dhaka',
    };

    const students: Student[] = [
      {
        ...baseStudentFields,
        id: 'std_10_1',
        studentId: '2026-10-01',
        nameEn: 'Amina',
        nameBn: 'আমিনা',
        className: 'Class 10',
        section: 'A',
        shift: 'Day',
        roll: '01',
        gender: 'Female',
        religion: 'Islam',
        guardianName: 'Rahim',
        guardianPhone: '01711111111',
        admissionDate: '2026-01-01',
        status: 'active',
      },
      {
        ...baseStudentFields,
        id: 'std_10_inactive',
        studentId: '2026-10-02',
        nameEn: 'Old Student',
        nameBn: 'পুরানো শিক্ষার্থী',
        className: 'Class 10',
        section: 'A',
        shift: 'Day',
        roll: '02',
        gender: 'Male',
        religion: 'Islam',
        guardianName: 'Karim',
        guardianPhone: '01722222222',
        admissionDate: '2026-01-01',
        status: 'inactive',
      },
      {
        ...baseStudentFields,
        id: 'std_9_1',
        studentId: '2026-09-01',
        nameEn: 'Nabil',
        nameBn: 'নাবিল',
        className: 'Class 9',
        section: 'A',
        shift: 'Day',
        roll: '01',
        gender: 'Male',
        religion: 'Islam',
        guardianName: 'Jamal',
        guardianPhone: '01733333333',
        admissionDate: '2026-01-01',
        status: 'active',
      },
    ];

    const payments: FeePayment[] = [
      {
        id: 'pay_1',
        receiptNo: 'RCP-101',
        invoiceId: 'inv_101',
        studentId: 'std_10_1',
        studentName: 'Amina',
        className: 'Class 10',
        roll: '01',
        amount: 1500,
        paidDate: '2026-02-05',
        paymentMethod: 'Cash',
        collectedBy: 'Accountant',
        items: [{ id: 'f_1', headName: 'Tuition Feb', amount: 1500 }],
      },
      {
        id: 'pay_9',
        receiptNo: 'RCP-901',
        invoiceId: 'inv_901',
        studentId: 'std_9_1',
        studentName: 'Nabil',
        className: 'Class 9',
        roll: '01',
        amount: 5000,
        paidDate: '2026-02-05',
        paymentMethod: 'Cash',
        collectedBy: 'Accountant',
        items: [{ id: 'f_9', headName: 'Tuition Feb', amount: 5000 }],
      },
    ];

    const getDueFees = (st: Student): FeeItem[] =>
      st.id === 'std_10_1'
        ? [
            {
              id: 'due_10_1',
              headName: 'Tuition March',
              amount: 1000,
              dueDate: '2026-03-10',
            },
          ]
        : [
            {
              id: 'due_9_1',
              headName: 'Tuition March',
              amount: 2000,
              dueDate: '2026-03-10',
            },
          ];

    expect(filterStudentsForClassTeacher(nonClassTeacher, students)).toEqual([]);
    const emptySummary = buildClassTeacherFeeSummary({
      staff: nonClassTeacher,
      students,
      payments,
      getDueFees,
    });
    expect(emptySummary.entries).toEqual([]);
    expect(emptySummary.totals.totalAssessed).toBe(0);

    const scoped = filterStudentsForClassTeacher(classTeacher, students);
    expect(scoped.map((s) => s.id)).toEqual(['std_10_1']);

    const summary = buildClassTeacherFeeSummary({
      staff: classTeacher,
      students,
      payments,
      getDueFees,
    });
    expect(summary.assignedClasses).toEqual(['Class 10']);
    expect(summary.entries).toHaveLength(1);
    expect(summary.entries[0].totalPaid).toBe(1500);
    expect(summary.entries[0].totalDue).toBe(1000);
    expect(summary.entries[0].totalAssessed).toBe(2500);
    expect(summary.totals.totalPaid).toBe(1500);
    expect(summary.totals.totalDue).toBe(1000);
    expect(summary.totals.totalAssessed).toBe(2500);
    expect(summary.totals.studentCount).toBe(1);
  });
});
