import { describe, it, expect } from 'vitest';
import {
  buildAttendanceMessage,
  buildExamResultMessage,
  buildFeeDueMessage,
  buildNoticeShareMessage,
  normalizePhoneNumber,
  resolveNoticeRecipients,
  toBulkSmsHref,
  toInternationalBDPhone,
  toSmsHref,
  toTelHref,
  toWhatsAppHref,
} from '../communicationHelper';
import { Notice, Staff, Student } from '../../types';

describe('communicationHelper', () => {
  it('normalizes Bangladeshi local, Bengali-digit, and E.164 phone numbers cleanly', () => {
    expect(normalizePhoneNumber('01712-345678')).toBe('+8801712345678');
    expect(normalizePhoneNumber('০১৭১২-৩৪৫৬৭৮')).toBe('+8801712345678');
    expect(normalizePhoneNumber('+880 1811-223344')).toBe('+8801811223344');
    expect(normalizePhoneNumber('8801911223344')).toBe('+8801911223344');
    expect(normalizePhoneNumber('abc')).toBe('');

    expect(toInternationalBDPhone('01712-345678')).toBe('8801712345678');
    expect(toTelHref('01712345678')).toBe('tel:+8801712345678');
    expect(toSmsHref('01712345678', 'Hello Test')).toBe('sms:+8801712345678?body=Hello%20Test');
    expect(toWhatsAppHref('01712345678', 'Hello WA')).toBe('https://wa.me/8801712345678?text=Hello%20WA');
    expect(toBulkSmsHref(['01712345678', '01712345678', '01811223344'], 'Hi')).toBe(
      'sms:+8801712345678,+8801811223344?body=Hi'
    );
  });

  it('builds localized messages for notices, attendance, and exam results', () => {
    const noticeMsg = buildNoticeShareMessage(
      {
        title: 'বার্ষিক পরীক্ষা',
        content: 'আগামী সোমবার থেকে পরীক্ষা শুরু।',
        category: 'Exam',
        targetAudience: 'Class',
        targetClass: 'Class 10',
        date: '2026-12-10',
        author: 'Principal',
      },
      'Mirpur Model School',
      'bn'
    );
    expect(noticeMsg).toContain('[নোটিশ (Class 10)] বার্ষিক পরীক্ষা');
    expect(noticeMsg).toContain('Mirpur Model School');

    const absentMsg = buildAttendanceMessage({
      studentName: 'Hiya Akhter',
      roll: '01',
      className: 'Class 10',
      section: 'A',
      date: '2026-12-10',
      status: 'Absent',
      schoolName: 'Mirpur Model School',
      lang: 'bn',
    });
    expect(absentMsg).toContain('Hiya Akhter');
    expect(absentMsg).toContain('অনুপস্থিত');

    const resultMsg = buildExamResultMessage({
      studentName: 'Hiya Akhter',
      roll: '01',
      className: 'Class 10',
      section: 'A',
      examName: '1st Model Test',
      totalObtained: 850,
      fullMarks: 1000,
      gpa: 5.0,
      grade: 'A+',
      status: 'PASSED',
      rank: 1,
      schoolName: 'Mirpur Model School',
      lang: 'bn',
    });
    expect(resultMsg).toContain('850/1000');
    expect(resultMsg).toContain('GPA 5.00');
    expect(resultMsg).toContain('মেধাক্রম: 1');

    const dueMsgBn = buildFeeDueMessage({
      studentName: 'Hiya Akhter',
      roll: '01',
      className: 'Class 10',
      section: 'A',
      totalDue: 2500,
      dueItemsSummary: 'December Tuition, Exam Fee',
      dueDate: '2026-12-05',
      isOverdue: true,
      schoolName: 'Mirpur Model School',
      lang: 'bn',
    });
    expect(dueMsgBn).toContain('৳2,500');
    expect(dueMsgBn).toContain('December Tuition, Exam Fee');
    expect(dueMsgBn).toContain('2026-12-05');
  });

  it('resolves notice recipients respecting targetAudience and targetClass', () => {
    const students = [
      {
        id: 's1',
        studentId: 'S1',
        nameEn: 'Student 10',
        nameBn: 'শিক্ষার্থী ১০',
        className: 'Class 10',
        section: 'A',
        roll: '01',
        guardianName: 'Parent 10',
        guardianPhone: '01711111111',
        status: 'active',
      },
      {
        id: 's2',
        studentId: 'S2',
        nameEn: 'Student 9',
        nameBn: 'শিক্ষার্থী ৯',
        className: 'Class 9',
        section: 'A',
        roll: '02',
        guardianName: 'Parent 9',
        guardianPhone: '01722222222',
        status: 'active',
      },
    ] as Student[];

    const staff = [
      {
        id: 't1',
        employeeId: 'T1',
        nameEn: 'Kamal Teacher',
        nameBn: 'কামাল শিক্ষক',
        designation: 'Senior Teacher',
        department: 'Science',
        phone: '01833333333',
        status: 'active',
      },
    ] as Staff[];

    const classNotice: Notice = {
      id: 'n1',
      title: 'Class 10 Special',
      content: 'Extra class tomorrow',
      category: 'Academic',
      targetAudience: 'Class',
      targetClass: 'Class 10',
      date: '2026-12-10',
      author: 'Admin',
    };

    const classRecipients = resolveNoticeRecipients({
      notice: classNotice,
      students,
      staff,
      schoolName: 'Test School',
      lang: 'bn',
    });
    expect(classRecipients.map((r) => r.id)).toEqual(['student-s1']);

    const teacherNotice: Notice = {
      ...classNotice,
      id: 'n2',
      targetAudience: 'Teachers',
      targetClass: undefined,
    };
    const teacherRecipients = resolveNoticeRecipients({
      notice: teacherNotice,
      students,
      staff,
      schoolName: 'Test School',
      lang: 'bn',
    });
    expect(teacherRecipients.map((r) => r.id)).toEqual(['staff-t1']);
  });
});
