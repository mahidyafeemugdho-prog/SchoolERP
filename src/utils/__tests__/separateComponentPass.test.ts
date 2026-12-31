import { describe, it, expect } from 'vitest';
import {
  calculateComponentPassMark,
  calculateExamResultFromSubjects,
  evaluateSubjectMark,
  getSubjectComponentPassMarks,
} from '../grading';
import { computeCombinedPaperGpaItems } from '../secondaryTranscriptHelper';
import { computeSubjectWiseAnalytics } from '../subjectWiseAnalytics';
import { MarksEntry, Student, Subject } from '../../types';

const bangla1: Subject = {
  id: 'sub_ban_1',
  code: '101',
  nameEn: 'Bangla 1st Paper',
  nameBn: 'বাংলা ১ম পত্র',
  className: 'Class 9',
  fullMarks: 100,
  passMarks: 33,
  writtenMarks: 70,
  mcqMarks: 30,
};

const bangla2: Subject = {
  id: 'sub_ban_2',
  code: '102',
  nameEn: 'Bangla 2nd Paper',
  nameBn: 'বাংলা ২য় পত্র',
  className: 'Class 9',
  fullMarks: 100,
  passMarks: 33,
  writtenMarks: 100,
};

const physics: Subject = {
  id: 'sub_phy',
  code: '136',
  nameEn: 'Physics',
  nameBn: 'পদার্থবিজ্ঞান',
  className: 'Class 9',
  fullMarks: 100,
  passMarks: 33,
  writtenMarks: 50,
  mcqMarks: 25,
  practicalMarks: 25,
};

const agricultureOpt: Subject = {
  id: 'sub_agr',
  code: '134',
  nameEn: 'Agriculture Studies',
  nameBn: 'কৃষিশিক্ষা',
  className: 'Class 9',
  fullMarks: 100,
  passMarks: 33,
  writtenMarks: 50,
  mcqMarks: 25,
  practicalMarks: 25,
  isOptional: true,
};

const studentA: Student = {
  id: 'st_1',
  studentId: '20260001',
  nameEn: 'Rahim',
  nameBn: 'রহিম',
  roll: '1',
  className: 'Class 9',
  section: 'A',
  shift: 'Morning',
  group: 'Science',
  session: '2026',
  gender: 'Male',
  dob: '2010-01-01',
  bloodGroup: 'A+',
  religion: 'Islam',
  fatherNameEn: 'Karim',
  fatherNameBn: 'করিম',
  motherNameEn: 'Fatema',
  motherNameBn: 'ফাতেমা',
  guardianName: 'Karim',
  guardianPhone: '01700000000',
  guardianRelation: 'Father',
  presentAddress: 'Dhaka',
  permanentAddress: 'Dhaka',
  admissionDate: '2026-01-01',
  status: 'active',
};

describe('Separate CQ / MCQ / Practical 33% pass rule', () => {
  it('calculates NCTB-standard 33% component pass marks accurately', () => {
    expect(calculateComponentPassMark(100)).toBe(33);
    expect(calculateComponentPassMark(70)).toBe(23);
    expect(calculateComponentPassMark(50)).toBe(17);
    expect(calculateComponentPassMark(30)).toBe(10);
    expect(calculateComponentPassMark(25)).toBe(8);
    expect(calculateComponentPassMark(20)).toBe(7);
    expect(calculateComponentPassMark(15)).toBe(5);
    expect(calculateComponentPassMark(0)).toBe(0);
  });

  it('fails Bangla 1st Paper when CQ is 40/70 (pass) and MCQ is 7/30 (fail) even though total is 47', () => {
    const res = evaluateSubjectMark({ written: 40, mcq: 7, practical: 0 }, bangla1);
    expect(res.total).toBe(47);
    expect(res.totalPassed).toBe(true);
    expect(res.isPassed).toBe(false);
    expect(res.grade).toBe('F');
    expect(res.gpa).toBe(0);
    expect(res.failedComponents.map((c) => c.key)).toEqual(['mcq']);
    expect(res.failReasonBn).toContain('MCQ');
    expect(res.failReasonBn).toContain('7/10');
  });

  it('ignores stale stored total when component marks exist (CQ 29 + MCQ 9 with stale total 2 => 38, F)', () => {
    const res = evaluateSubjectMark({ written: 29, mcq: 9, practical: 0, total: 2 }, bangla1);
    expect(res.total).toBe(38);
    expect(res.totalPassed).toBe(true);
    expect(res.isPassed).toBe(false);
    expect(res.grade).toBe('F');
    expect(res.gpa).toBe(0);
    expect(res.failedComponents.map((c) => c.key)).toEqual(['mcq']);
    expect(res.failReasonBn).toContain('9/10');
  });

  it('passes borderline CQ 23/70 and MCQ 10/30', () => {
    const res = evaluateSubjectMark({ written: 23, mcq: 10, practical: 0 }, bangla1);
    expect(res.total).toBe(33);
    expect(res.isPassed).toBe(true);
    expect(res.grade).toBe('D');
    expect(res.gpa).toBe(1.0);
    expect(res.failedComponents).toEqual([]);
  });

  it('fails when CQ is 22/70 even if MCQ is 30/30 (total 52)', () => {
    const res = evaluateSubjectMark({ written: 22, mcq: 30, practical: 0 }, bangla1);
    expect(res.total).toBe(52);
    expect(res.isPassed).toBe(false);
    expect(res.grade).toBe('F');
    expect(res.gpa).toBe(0);
    expect(res.failedComponents.map((c) => c.key)).toEqual(['written']);
  });

  it('handles 25-mark MCQ borderline (8 pass, 7 fail) in Physics (50/25/25)', () => {
    const passRes = evaluateSubjectMark({ written: 25, mcq: 8, practical: 12 }, physics);
    expect(passRes.isPassed).toBe(true);
    expect(passRes.grade).toBe('C');
    expect(passRes.gpa).toBe(2.0);

    const failRes = evaluateSubjectMark({ written: 35, mcq: 7, practical: 20 }, physics);
    expect(failRes.total).toBe(62);
    expect(failRes.isPassed).toBe(false);
    expect(failRes.grade).toBe('F');
    expect(failRes.gpa).toBe(0);
    expect(failRes.failedComponents.map((c) => c.key)).toEqual(['mcq']);
  });

  it('respects custom override pass marks on a subject', () => {
    const customSub: Subject = { ...bangla1, mcqPassMarks: 12 };
    const pm = getSubjectComponentPassMarks(customSub);
    expect(pm.writtenPass).toBe(23);
    expect(pm.mcqPass).toBe(12);

    const res = evaluateSubjectMark({ written: 40, mcq: 10 }, customSub);
    expect(res.isPassed).toBe(false);
    expect(res.grade).toBe('F');
  });

  it('fails combined Bangla 1st + 2nd paper and overall exam when Bangla 1st MCQ is 7/30', () => {
    const marks: Record<string, MarksEntry> = {
      sub_ban_1: {
        id: 'm1',
        examId: 'ex1',
        studentId: 'st_1',
        subjectId: 'sub_ban_1',
        subjectName: 'Bangla 1st Paper',
        written: 40,
        mcq: 7,
        practical: 0,
        total: 47,
        // Even legacy stale grade/gpa saved before this rule must be overridden live
        grade: 'C',
        gpa: 2.0,
      },
      sub_ban_2: {
        id: 'm2',
        examId: 'ex1',
        studentId: 'st_1',
        subjectId: 'sub_ban_2',
        subjectName: 'Bangla 2nd Paper',
        written: 70,
        mcq: 0,
        practical: 0,
        total: 70,
        grade: 'A',
        gpa: 4.0,
      },
      sub_phy: {
        id: 'm3',
        examId: 'ex1',
        studentId: 'st_1',
        subjectId: 'sub_phy',
        subjectName: 'Physics',
        written: 40,
        mcq: 20,
        practical: 20,
        total: 80,
        grade: 'A+',
        gpa: 5.0,
      },
    };

    const gpaItems = computeCombinedPaperGpaItems({
      subjects: [bangla1, bangla2, physics],
      getMark: (subId) => marks[subId],
      isOptional: () => false,
    });
    expect(gpaItems).toHaveLength(2);
    expect(gpaItems[0].isFail).toBe(true);
    expect(gpaItems[0].gpa).toBe(0);

    const overall = calculateExamResultFromSubjects(gpaItems);
    expect(overall.status).toBe('FAILED');
    expect(overall.overallGrade).toBe('F');
    expect(overall.totalGPA).toBe(0);
  });

  it('does not fail overall result when only the optional 4th subject fails MCQ', () => {
    const marks: Record<string, MarksEntry> = {
      sub_phy: {
        id: 'm1',
        examId: 'ex1',
        studentId: 'st_1',
        subjectId: 'sub_phy',
        subjectName: 'Physics',
        written: 40,
        mcq: 20,
        practical: 20,
        total: 80,
        grade: 'A+',
        gpa: 5.0,
      },
      sub_agr: {
        id: 'm2',
        examId: 'ex1',
        studentId: 'st_1',
        subjectId: 'sub_agr',
        subjectName: 'Agriculture Studies',
        written: 40,
        mcq: 5,
        practical: 20,
        total: 65,
        grade: 'A-',
        gpa: 3.5,
      },
    };

    const gpaItems = computeCombinedPaperGpaItems({
      subjects: [physics, agricultureOpt],
      getMark: (subId) => marks[subId],
      isOptional: (s) => Boolean(s.isOptional),
    });
    const overall = calculateExamResultFromSubjects(gpaItems);
    expect(overall.status).toBe('PASSED');
    expect(overall.totalGPA).toBe(5.0);
    expect(overall.optionalSubjectGPA).toBe(0);
  });

  it('counts MCQ fail accurately in subject-wise analytics even on legacy saved grades', () => {
    const analytics = computeSubjectWiseAnalytics({
      students: [studentA],
      subjects: [bangla1],
      marks: [
        {
          id: 'm1',
          examId: 'ex1',
          studentId: 'st_1',
          subjectId: 'sub_ban_1',
          subjectName: 'Bangla 1st Paper',
          written: 40,
          mcq: 7,
          practical: 0,
          total: 47,
          grade: 'C',
          gpa: 2.0,
        },
      ],
      examId: 'ex1',
      classFilter: 'Class 9',
      mode: 'individual',
    });

    expect(analytics.rows[0].failedCount).toBe(1);
    expect(analytics.rows[0].passedCount).toBe(0);
    expect(analytics.rows[0].students[0].grade).toBe('F');
    expect(analytics.rows[0].students[0].gpa).toBe(0);
  });
});
