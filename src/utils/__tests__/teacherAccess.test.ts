import { describe, expect, it } from 'vitest';
import {
  isTabAuthorized,
  canManageNotices,
  canManageClassRoutine,
  canManageExamRoutine,
  canTeacherEditExamMarks,
} from '../../utils/permissions';
import { resolveTeacherStaffProfile } from '../../utils/teacherResolver';
import { StorageService } from '../../services/storage';
import { Exam, MarksEntry, Staff, UserProfile } from '../../types';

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
});
