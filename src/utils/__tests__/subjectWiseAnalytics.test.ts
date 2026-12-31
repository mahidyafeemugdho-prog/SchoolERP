import { describe, expect, it } from 'vitest';
import { Exam, MarksEntry, SchoolProfile, Student, Subject } from '../../types';
import {
  buildSubjectWiseCsv,
  buildSubjectWisePrintHtml,
  computeSubjectWiseAnalytics,
  normalizeSchoolSubjectKey,
} from '../subjectWiseAnalytics';

const school: SchoolProfile = {
  id: 'sch_1',
  nameEn: 'Mirpur Model School',
  nameBn: 'মিরপুর মডেল স্কুল',
  eiin: '108001',
  schoolCode: 'SCH001',
  addressEn: 'Dhaka',
  addressBn: 'ঢাকা',
  phone: '01700000000',
  email: 'info@school.edu.bd',
  website: 'https://school.edu.bd',
  principalNameEn: 'Principal A',
  principalNameBn: 'অধ্যক্ষ ক',
  establishedYear: '2020',
  currentSession: '2026',
  currencySymbol: '৳',
  timezone: 'Asia/Dhaka',
};

const exam: Exam = {
  id: 'ex_1',
  nameEn: 'Annual Exam 2026',
  nameBn: 'বার্ষিক পরীক্ষা ২০২৬',
  term: 'annual',
  session: '2026',
  startDate: '2026-11-01',
  endDate: '2026-11-20',
  isPublished: true,
  applicableClasses: ['Class 6', 'Class 10'],
};

const subjects: Subject[] = [
  { id: 'c6_bn1', code: '601', nameEn: 'Bangla 1st Paper', nameBn: 'বাংলা ১ম পত্র', className: 'Class 6', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'c6_bn2', code: '602', nameEn: 'Bangla 2nd Paper', nameBn: 'বাংলা ২য় পত্র', className: 'Class 6', fullMarks: 50, passMarks: 17, writtenMarks: 35, mcqMarks: 15 },
  { id: 'c6_mat', code: '609', nameEn: 'Mathematics', nameBn: 'গণিত', className: 'Class 6', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'c10_bn1', code: '101', nameEn: 'Bangla 1st Paper', nameBn: 'বাংলা ১ম পত্র', className: 'Class 10', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'c10_bn2', code: '102', nameEn: 'Bangla 2nd Paper', nameBn: 'বাংলা ২য় পত্র', className: 'Class 10', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
  { id: 'c10_mat', code: '109', nameEn: 'General Mathematics', nameBn: 'সাধারণ গণিত', className: 'Class 10', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
];

const students: Student[] = [
  { id: 's1', studentId: 'S1', nameEn: 'Amina', nameBn: 'আমিনা', gender: 'Female', dob: '2014-01-01', bloodGroup: 'A+', religion: 'Islam', className: 'Class 6', section: 'A', shift: 'Day', roll: '01', session: '2026', fatherNameEn: 'F1', fatherNameBn: 'প১', motherNameEn: 'M1', motherNameBn: 'ম১', guardianName: 'F1', guardianPhone: '0171', guardianRelation: 'Father', presentAddress: 'Dhaka', permanentAddress: 'Dhaka', status: 'active', admissionDate: '2026-01-01' },
  { id: 's2', studentId: 'S2', nameEn: 'Bilal', nameBn: 'বিলাল', gender: 'Male', dob: '2014-01-01', bloodGroup: 'B+', religion: 'Islam', className: 'Class 6', section: 'B', shift: 'Morning', roll: '02', session: '2026', fatherNameEn: 'F2', fatherNameBn: 'প২', motherNameEn: 'M2', motherNameBn: 'ম২', guardianName: 'F2', guardianPhone: '0172', guardianRelation: 'Father', presentAddress: 'Dhaka', permanentAddress: 'Dhaka', status: 'active', admissionDate: '2026-01-01' },
  { id: 's3', studentId: 'S3', nameEn: 'Hiya', nameBn: 'হিয়া', gender: 'Female', dob: '2010-01-01', bloodGroup: 'O+', religion: 'Islam', className: 'Class 10', section: 'A', shift: 'Day', group: 'Science', roll: '01', session: '2026', fatherNameEn: 'F3', fatherNameBn: 'প৩', motherNameEn: 'M3', motherNameBn: 'ম৩', guardianName: 'F3', guardianPhone: '0173', guardianRelation: 'Father', presentAddress: 'Dhaka', permanentAddress: 'Dhaka', status: 'active', admissionDate: '2026-01-01' },
  { id: 's4', studentId: 'S4', nameEn: 'Karim', nameBn: 'করিম', gender: 'Male', dob: '2010-01-01', bloodGroup: 'AB+', religion: 'Islam', className: 'Class 10', section: 'A', shift: 'Day', group: 'Science', roll: '02', session: '2026', fatherNameEn: 'F4', fatherNameBn: 'প৪', motherNameEn: 'M4', motherNameBn: 'ম৪', guardianName: 'F4', guardianPhone: '0174', guardianRelation: 'Father', presentAddress: 'Dhaka', permanentAddress: 'Dhaka', status: 'active', admissionDate: '2026-01-01' },
];

const marks: MarksEntry[] = [
  // Class 6 s1: Bangla combined 85/100 + 35/50 = 120/150 (80% A+), Math 70 (A)
  { id: 'm1', examId: 'ex_1', studentId: 's1', className: 'Class 6', subjectId: 'c6_bn1', subjectName: 'Bangla 1st', written: 60, mcq: 25, practical: 0, total: 85, grade: 'A+', gpa: 5 },
  { id: 'm2', examId: 'ex_1', studentId: 's1', className: 'Class 6', subjectId: 'c6_bn2', subjectName: 'Bangla 2nd', written: 25, mcq: 10, practical: 0, total: 35, grade: 'A', gpa: 4 },
  { id: 'm3', examId: 'ex_1', studentId: 's1', className: 'Class 6', subjectId: 'c6_mat', subjectName: 'Math', written: 50, mcq: 20, practical: 0, total: 70, grade: 'A', gpa: 4 },
  // Class 6 s2: Bangla combined 20/100 + 10/50 = 30/150 (20% F), Math pending
  { id: 'm4', examId: 'ex_1', studentId: 's2', className: 'Class 6', subjectId: 'c6_bn1', subjectName: 'Bangla 1st', written: 15, mcq: 5, practical: 0, total: 20, grade: 'F', gpa: 0 },
  { id: 'm5', examId: 'ex_1', studentId: 's2', className: 'Class 6', subjectId: 'c6_bn2', subjectName: 'Bangla 2nd', written: 6, mcq: 4, practical: 0, total: 10, grade: 'F', gpa: 0 },
  // Class 10 s3: Bangla combined 72/100 + 68/100 = 140/200 (70% A), Math 25 (F)
  { id: 'm6', examId: 'ex_1', studentId: 's3', className: 'Class 10', subjectId: 'c10_bn1', subjectName: 'Bangla 1st', written: 50, mcq: 22, practical: 0, total: 72, grade: 'A', gpa: 4 },
  { id: 'm7', examId: 'ex_1', studentId: 's3', className: 'Class 10', subjectId: 'c10_bn2', subjectName: 'Bangla 2nd', written: 48, mcq: 20, practical: 0, total: 68, grade: 'A-', gpa: 3.5 },
  { id: 'm8', examId: 'ex_1', studentId: 's3', className: 'Class 10', subjectId: 'c10_mat', subjectName: 'General Math', written: 15, mcq: 10, practical: 0, total: 25, grade: 'F', gpa: 0 },
  // Class 10 s4: Bangla combined 40/100 + 30/100 = 70/200 (35% D - passes combined even though paper 2 was 30!)
  { id: 'm9', examId: 'ex_1', studentId: 's4', className: 'Class 10', subjectId: 'c10_bn1', subjectName: 'Bangla 1st', written: 30, mcq: 10, practical: 0, total: 40, grade: 'C', gpa: 2 },
  { id: 'm10', examId: 'ex_1', studentId: 's4', className: 'Class 10', subjectId: 'c10_bn2', subjectName: 'Bangla 2nd', written: 20, mcq: 10, practical: 0, total: 30, grade: 'F', gpa: 0 },
];

describe('subjectWiseAnalytics', () => {
  it('normalizes equivalent subject keys across classes', () => {
    expect(normalizeSchoolSubjectKey('Bangla 1st Paper', 'বাংলা ১ম পত্র', true, 'combined').key).toBe('bangla');
    expect(normalizeSchoolSubjectKey('General Mathematics', 'সাধারণ গণিত', false, 'combined').key).toBe('mathematics');
    expect(normalizeSchoolSubjectKey('Mathematics', 'গণিত', false, 'combined').key).toBe('mathematics');
    expect(normalizeSchoolSubjectKey('Bangla 2nd Paper', 'বাংলা ২য় পত্র', false, 'individual').key).toBe('bangla__p2');
  });

  it('aggregates whole-school Bangla & Mathematics across classes using combined marksheet rules', () => {
    const res = computeSubjectWiseAnalytics({
      students,
      subjects,
      marks,
      examId: 'ex_1',
      classFilter: 'all',
      mode: 'combined',
    });

    const bangla = res.rows.find((r) => r.key === 'bangla')!;
    expect(bangla).toBeDefined();
    expect(bangla.totalStudents).toBe(4);
    expect(bangla.gradedCount).toBe(4);
    expect(bangla.passedCount).toBe(2); // s1 A+, s3 A (s4 fails Bangla 2nd CQ: 20 < 23!)
    expect(bangla.failedCount).toBe(2); // s2 F, s4 F (component fail)
    expect(bangla.passRate).toBe(50);
    expect(bangla.failRate).toBe(50);
    expect(bangla.grades['A+']).toBe(1);
    expect(bangla.grades.A).toBe(1);
    expect(bangla.grades.D).toBe(0);
    expect(bangla.grades.F).toBe(2);
    expect(bangla.classBreakdown).toHaveLength(2);

    const math = res.rows.find((r) => r.key === 'mathematics')!;
    expect(math.totalStudents).toBe(4);
    expect(math.gradedCount).toBe(2);
    expect(math.passedCount).toBe(1);
    expect(math.failedCount).toBe(1);
    expect(math.pendingCount).toBe(2);
    expect(math.passRate).toBe(50);
    expect(math.failRate).toBe(50);
  });

  it('separates 1st and 2nd paper pass/fail counts accurately in individual mode', () => {
    const res = computeSubjectWiseAnalytics({
      students,
      subjects,
      marks,
      examId: 'ex_1',
      classFilter: 'Class 10',
      mode: 'individual',
    });

    const bn1 = res.rows.find((r) => r.displayNameEn.includes('1st Paper'))!;
    const bn2 = res.rows.find((r) => r.displayNameEn.includes('2nd Paper'))!;
    expect(bn1.passedCount).toBe(2);
    expect(bn1.failedCount).toBe(0);
    expect(bn2.passedCount).toBe(1);
    expect(bn2.failedCount).toBe(1); // s4 got 30 (F) individually!
  });

  it('filters by class, section, and shift accurately', () => {
    const res = computeSubjectWiseAnalytics({
      students,
      subjects,
      marks,
      examId: 'ex_1',
      classFilter: 'Class 6',
      sectionFilter: 'B',
      shiftFilter: 'Morning',
      mode: 'combined',
    });
    expect(res.summary.totalUniqueStudents).toBe(1);
    const bangla = res.rows.find((r) => r.displayNameEn === 'Bangla')!;
    expect(bangla.passedCount).toBe(0);
    expect(bangla.failedCount).toBe(1);
    expect(bangla.failRate).toBe(100);
  });

  it('builds UTF-8 BOM CSV and escaped A4 landscape printable HTML', () => {
    const xssStudents = [...students];
    xssStudents[0] = { ...xssStudents[0], nameEn: '<script>alert(1)</script>' };
    const res = computeSubjectWiseAnalytics({
      students: xssStudents,
      subjects,
      marks,
      examId: 'ex_1',
      classFilter: 'all',
      mode: 'combined',
    });

    const csv = buildSubjectWiseCsv(res.rows, 'bn', true);
    expect(csv.startsWith('\uFEFF')).toBe(true);
    expect(csv).toContain('বাংলা');
    expect(csv).toContain('50%');

    const html = buildSubjectWisePrintHtml({
      school,
      defaultLogoUrl: '/logo.png',
      exam,
      analytics: res,
      rows: res.rows,
      language: 'bn',
      mode: 'combined',
      filtersSummary: '',
      includeClassBreakdown: true,
    });
    expect(html).toContain('বিষয় ভিত্তিক ফলাফল ও পাসের হার প্রতিবেদন');
    expect(html).toContain('size: A4 landscape');
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('50%');
  });
});
