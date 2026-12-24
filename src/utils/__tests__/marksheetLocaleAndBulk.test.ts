import { describe, expect, it } from 'vitest';
import { Exam, MarksEntry, SchoolProfile, Student, Subject } from '../../types';
import {
  computeClassExamMeritMap,
  computeHighestMarksBySubject,
  computeSingleExamStudentMeritRank,
} from '../examMeritHelper';
import {
  buildMarksheetsPrintableHtml,
  formatMeritSummaryTexts,
  formatParentDisplayName,
  formatSubjectDisplayName,
  getMarksheetTexts,
} from '../marksheetLocale';
import {
  buildSecondaryTranscriptRows,
  buildStudentAttendanceStatsMap,
  computeCombinedPaperGpaItems,
  isSecondaryTranscriptClass,
} from '../secondaryTranscriptHelper';
import { NCTB_CLASS_1_TO_10_SUBJECTS } from '../nctbSubjects';

const mockSchool: SchoolProfile = {
  id: 'sch_1',
  nameEn: 'Dhaka Model School and College',
  nameBn: 'ঢাকা মডেল স্কুল এন্ড কলেজ',
  eiin: 'SCH001',
  schoolCode: 'SCH003',
  addressEn: 'Mirpur-10, Dhaka',
  addressBn: 'মিরপুর-১০, ঢাকা',
  phone: '01700000000',
  email: 'info@school.edu.bd',
  website: 'https://school.edu.bd',
  principalNameEn: 'Pro. MD Rafiqul Islam',
  principalNameBn: 'প্রফেসর মো: রফিকুল ইসলাম',
  establishedYear: '2026',
  currentSession: '2026',
  currencySymbol: '৳',
  timezone: 'Asia/Dhaka',
};

const mockExam: Exam = {
  id: 'ex_1',
  nameEn: '3rd Model Test Examination',
  nameBn: '৩য় মডেল টেস্ট পরীক্ষা',
  term: 'model_test',
  session: '2026',
  startDate: '2026-10-01',
  endDate: '2026-10-15',
  isPublished: true,
  applicableClasses: ['Class 10'],
};

const mockSubjects: Subject[] = [
  {
    id: 'sub_bn',
    code: '101',
    nameEn: 'Bangla 1st & 2nd Paper',
    nameBn: 'বাংলা ১ম ও ২য় পত্র',
    className: 'Class 10',
    fullMarks: 100,
    passMarks: 33,
    writtenMarks: 70,
    mcqMarks: 30,
  },
  {
    id: 'sub_en',
    code: '107',
    nameEn: 'English 1st & 2nd Paper',
    nameBn: 'ইংরেজি ১ম ও ২য় পত্র',
    className: 'Class 10',
    fullMarks: 100,
    passMarks: 33,
    writtenMarks: 100,
  },
];

function makeStudent(id: string, roll: string, section: string, overrides: Partial<Student> = {}): Student {
  return {
    id,
    studentId: `SCH003-S-2026-${roll}`,
    nameEn: `Student ${roll}`,
    nameBn: `শিক্ষার্থী ${roll}`,
    gender: 'Female',
    dob: '2010-01-01',
    bloodGroup: 'A+',
    religion: 'Islam',
    className: 'Class 10',
    section,
    shift: 'Morning',
    group: 'Science',
    roll,
    session: '2026',
    fatherNameEn: `Father ${roll}`,
    fatherNameBn: `পিতা ${roll}`,
    motherNameEn: `Mother ${roll}`,
    motherNameBn: `মাতা ${roll}`,
    guardianName: `Father ${roll}`,
    guardianPhone: '01711111111',
    guardianRelation: 'Father',
    presentAddress: 'Dhaka',
    permanentAddress: 'Dhaka',
    status: 'active',
    admissionDate: '2026-01-01',
    ...overrides,
  };
}

describe('marksheetLocale & bulk merit helpers', () => {
  it('computes identical class and section merit ranks in O(N) bulk map as single-student helper', () => {
    const students = [
      makeStudent('s1', '01', 'A'),
      makeStudent('s2', '02', 'A'),
      makeStudent('s3', '03', 'B'),
    ];

    const marks: Record<string, MarksEntry> = {
      's1:sub_bn': {
        id: 'm1', examId: 'ex_1', studentId: 's1', className: 'Class 10', subjectId: 'sub_bn',
        subjectName: 'Bangla', written: 60, mcq: 25, practical: 0, total: 85, grade: 'A+', gpa: 5.0,
      },
      's1:sub_en': {
        id: 'm2', examId: 'ex_1', studentId: 's1', className: 'Class 10', subjectId: 'sub_en',
        subjectName: 'English', written: 75, mcq: 0, practical: 0, total: 75, grade: 'A', gpa: 4.0,
      },
      's2:sub_bn': {
        id: 'm3', examId: 'ex_1', studentId: 's2', className: 'Class 10', subjectId: 'sub_bn',
        subjectName: 'Bangla', written: 15, mcq: 5, practical: 0, total: 20, grade: 'F', gpa: 0.0,
      },
      's3:sub_bn': {
        id: 'm4', examId: 'ex_1', studentId: 's3', className: 'Class 10', subjectId: 'sub_bn',
        subjectName: 'Bangla', written: 65, mcq: 25, practical: 0, total: 90, grade: 'A+', gpa: 5.0,
      },
      's3:sub_en': {
        id: 'm5', examId: 'ex_1', studentId: 's3', className: 'Class 10', subjectId: 'sub_en',
        subjectName: 'English', written: 82, mcq: 0, practical: 0, total: 82, grade: 'A+', gpa: 5.0,
      },
    };

    const getMark = (sid: string, subId: string) => marks[`${sid}:${subId}`];
    const getSubs = (_std: Student, subs: Subject[]) => subs;

    const bulkMap = computeClassExamMeritMap({
      classStudents: students,
      classSubjects: mockSubjects,
      getSubjectsForStudent: getSubs,
      getStudentMarkForSubject: getMark,
    });

    for (const st of students) {
      const single = computeSingleExamStudentMeritRank({
        targetStudent: st,
        classStudents: students,
        classSubjects: mockSubjects,
        getSubjectsForStudent: getSubs,
        getStudentMarkForSubject: getMark,
      });
      expect(bulkMap.get(st.id)).toEqual(single);
    }

    expect(bulkMap.get('s3')?.classRank).toBe(1);
    expect(bulkMap.get('s1')?.classRank).toBe(2);
    expect(bulkMap.get('s2')?.status).toBe('failed');
  });

  it('formats labels and subjects accurately across bn, bilingual, and en modes', () => {
    const enTexts = getMarksheetTexts('en', mockExam, '2026');
    const biTexts = getMarksheetTexts('bilingual', mockExam, '2026');
    const bnTexts = getMarksheetTexts('bn', mockExam, '2026');

    expect(enTexts.colSubject).toBe('Subject');
    expect(enTexts.colHighestMarks).toBe('Highest Mark');
    expect(enTexts.classTeacherSig).toBe('Class Teacher Signature');
    expect(biTexts.colSubject).toContain('বিষয়');
    expect(biTexts.colSubject).toContain('Subject');
    expect(biTexts.colHighestMarks).toBe('সর্বোচ্চ / Highest');
    expect(bnTexts.colFullMarks).toBe('পূর্ণমান');
    expect(bnTexts.colHighestMarks).toBe('সর্বোচ্চ নম্বর');

    expect(formatSubjectDisplayName(mockSubjects[0], 'en')).toEqual({
      primary: 'Bangla 1st & 2nd Paper',
    });
    expect(formatSubjectDisplayName(mockSubjects[0], 'bilingual')).toEqual({
      primary: 'বাংলা ১ম ও ২য় পত্র',
      secondary: 'Bangla 1st & 2nd Paper',
    });
    expect(formatParentDisplayName('হাবিবুর রহমান', 'Habibur Rahman', 'bilingual')).toBe(
      'হাবিবুর রহমান (Habibur Rahman)'
    );
    expect(formatParentDisplayName('হাবিবুর রহমান', 'Habibur Rahman', 'en')).toBe('Habibur Rahman');

    const meritSummary = formatMeritSummaryTexts(
      {
        status: 'passed',
        classRank: 1,
        classPassedCount: 5,
        classTotalStudents: 6,
        sectionRank: 1,
        sectionPassedCount: 3,
        sectionTotalStudents: 4,
        totalObtained: 172,
        totalFullMarks: 200,
        gpa: 5.0,
        overallGrade: 'A+',
        failedCount: 0,
      },
      'A',
      'bilingual'
    );
    expect(meritSummary.rankText).toContain('1st in Class');
    expect(meritSummary.rankText).toContain('১ম স্থান');
  });

  it('builds whole-class printable HTML with A4 page breaks between students and escaped XSS strings', () => {
    const students = [
      makeStudent('s1', '01', 'A', { className: 'Class 8', nameEn: 'Hiya <script>alert(1)</script>', nameBn: 'হিয়া আক্তার' }),
      makeStudent('s2', '02', 'A', { className: 'Class 8', nameEn: 'Nadia Islam', nameBn: 'নাদিয়া ইসলাম' }),
    ];

    const meritMap = computeClassExamMeritMap({
      classStudents: students,
      classSubjects: mockSubjects,
      getSubjectsForStudent: (_s, subs) => subs,
      getStudentMarkForSubject: () => undefined,
    });

    const html = buildMarksheetsPrintableHtml({
      studentsToRender: students,
      school: mockSchool,
      defaultLogoUrl: '/logo.png',
      exam: mockExam,
      classSubjects: mockSubjects,
      staffList: [],
      langMode: 'bilingual',
      getSubjectsForStudent: (_s, subs) => subs,
      getStudentMarkForSubject: () => undefined,
      meritMap,
      title: 'Class 10 - All Marksheets',
    });

    expect(html).toContain('class="sheet sheet-secondary page-break"');
    expect(html).toContain('class="sheet sheet-secondary"');
    expect(html).not.toContain('<script>alert(1)</script>');
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(html).toContain('Bangla 1st &amp; 2nd Paper');
    expect(html).toContain('বাংলা ১ম ও ২য় পত্র');
    expect(html).toContain('Marks Obtained');
    expect(html).toContain('It is an absolutely computer-generated academic transcript.');
    expect(html).not.toContain('Additional Subject:');
  });

  it('computes highest marks per subject and displays Highest Marks in the transcript table', () => {
    const students = [
      makeStudent('s1', '01', 'A', { className: 'Class 8' }),
      makeStudent('s2', '02', 'A', { className: 'Class 8' }),
      makeStudent('s3', '03', 'B', { className: 'Class 8' }),
    ];
    const marks: Record<string, MarksEntry> = {
      's1:sub_bn': {
        id: 'm1', examId: 'ex_1', studentId: 's1', className: 'Class 8', subjectId: 'sub_bn',
        subjectName: 'Bangla', written: 55, mcq: 22, practical: 0, total: 77, grade: 'A', gpa: 4.0,
      },
      's2:sub_bn': {
        id: 'm2', examId: 'ex_1', studentId: 's2', className: 'Class 8', subjectId: 'sub_bn',
        subjectName: 'Bangla', written: 64, mcq: 27, practical: 0, total: 91, grade: 'A+', gpa: 5.0,
      },
      's1:sub_en': {
        id: 'm3', examId: 'ex_1', studentId: 's1', className: 'Class 8', subjectId: 'sub_en',
        subjectName: 'English', written: 83, mcq: 0, practical: 0, total: 83, grade: 'A+', gpa: 5.0,
      },
    };
    const getMark = (sid: string, subId: string) => marks[`${sid}:${subId}`];

    const highest = computeHighestMarksBySubject({
      classStudents: students,
      classSubjects: mockSubjects,
      getStudentMarkForSubject: getMark,
    });
    expect(highest).toEqual({ sub_bn: 91, sub_en: 83 });

    const meritMap = computeClassExamMeritMap({
      classStudents: students,
      classSubjects: mockSubjects,
      getSubjectsForStudent: (_s, subs) => subs,
      getStudentMarkForSubject: getMark,
    });

    const html = buildMarksheetsPrintableHtml({
      studentsToRender: [students[0], students[2]],
      school: mockSchool,
      defaultLogoUrl: '/logo.png',
      exam: mockExam,
      classSubjects: mockSubjects,
      staffList: [],
      langMode: 'en',
      getSubjectsForStudent: (_s, subs) => subs,
      getStudentMarkForSubject: getMark,
      highestMarksBySubject: highest,
      meritMap,
    });

    expect(html).toContain('Full Marks');
    expect(html).toContain('Marks Obtained');
    expect(html).toContain('Highest Marks');
    expect(html).toContain('>91<');
    expect(html).toContain('>83<');
    expect(html).toContain('Working Days');
    expect(html).toContain('Guardian');
    expect(html).toContain('Coordinator');
  });

  it('uses unified transcript layout WITHOUT Additional/4th Subject for Nursery, Play, KG, and Class 1-8', () => {
    const optFirstSubjects: Subject[] = [
      {
        id: 'sub_agr',
        code: '134',
        nameEn: 'Agriculture Studies',
        nameBn: 'কৃষিশিক্ষা',
        className: 'Class 8',
        fullMarks: 100,
        passMarks: 33,
        writtenMarks: 50,
        mcqMarks: 25,
        practicalMarks: 25,
        isOptional: true,
      },
      ...mockSubjects,
    ];
    for (const cls of ['Nursery', 'Play', 'KG', 'Class 5', 'Class 8'] as const) {
      const student = makeStudent(`s_${cls}`, '04', 'A', { className: cls, optionalSubjectId: 'sub_agr' });
      const meritMap = computeClassExamMeritMap({
        classStudents: [student],
        classSubjects: optFirstSubjects,
        getSubjectsForStudent: (_s, subs) => subs,
        getStudentMarkForSubject: () => undefined,
      });

      const html = buildMarksheetsPrintableHtml({
        studentsToRender: [student],
        school: mockSchool,
        defaultLogoUrl: '/logo.png',
        exam: mockExam,
        classSubjects: optFirstSubjects,
        staffList: [],
        langMode: 'en',
        getSubjectsForStudent: (_s, subs) => subs,
        getStudentMarkForSubject: () => undefined,
        meritMap,
      });

      expect(html).toContain('sheet-secondary');
      expect(html).toContain('Marks Obtained');
      expect(html).toContain('Working Days');
      expect(html).toContain('Agriculture Studies');
      expect(html).not.toContain('Additional Subject:');
      expect(html).not.toContain('(4th)');
      expect(html).toContain('It is an absolutely computer-generated academic transcript.');
    }

    const biTexts = getMarksheetTexts('bilingual', mockExam, '2026');
    expect(biTexts.optionalSectionHeading).toContain('চতুর্থ / ঐচ্ছিক বিষয়');
    expect(biTexts.optionalSectionHeading).toContain('GP ২.০০ এর অতিরিক্ত যোগ হবে');
  });
});

describe('Class 9 & 10 Secondary Academic Transcript layout', () => {
  it('detects Class 9 and Class 10 variants while excluding Class 1-8', () => {
    expect(isSecondaryTranscriptClass('Class 9')).toBe(true);
    expect(isSecondaryTranscriptClass('Class 10')).toBe(true);
    expect(isSecondaryTranscriptClass('class ix')).toBe(true);
    expect(isSecondaryTranscriptClass('৯ম শ্রেণি')).toBe(true);
    expect(isSecondaryTranscriptClass('১০ম শ্রেণি')).toBe(true);
    expect(isSecondaryTranscriptClass('Class 8')).toBe(false);
    expect(isSecondaryTranscriptClass('Class 5')).toBe(false);
    expect(isSecondaryTranscriptClass('Nursery')).toBe(false);
  });

  it('groups Bangla & English 1st/2nd papers with combined Grade/GP and renders screenshot transcript sections', () => {
    const secSubjects: Subject[] = [
      { id: 'bn1', code: '101', nameEn: 'Bangla 1st Paper', nameBn: 'বাংলা ১ম পত্র', className: 'Class 9', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
      { id: 'bn2', code: '102', nameEn: 'Bangla 2nd Paper', nameBn: 'বাংলা ২য় পত্র', className: 'Class 9', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
      { id: 'en1', code: '107', nameEn: 'English 1st Paper', nameBn: 'ইংরেজি ১ম পত্র', className: 'Class 9', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
      { id: 'en2', code: '108', nameEn: 'English 2nd Paper', nameBn: 'ইংরেজি ২য় পত্র', className: 'Class 9', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
      { id: 'ict', code: '154', nameEn: 'ICT', nameBn: 'তথ্য ও যোগাযোগ প্রযুক্তি', className: 'Class 9', fullMarks: 50, passMarks: 17, writtenMarks: 0, mcqMarks: 25, practicalMarks: 25 },
      { id: 'hm', code: '126', nameEn: 'Higher Math', nameBn: 'উচ্চতর গণিত', className: 'Class 9', fullMarks: 100, passMarks: 33, writtenMarks: 50, mcqMarks: 25, practicalMarks: 25, isOptional: true },
    ];

    const marks: Record<string, MarksEntry> = {
      bn1: { id: 'm1', examId: 'ex_1', studentId: 's9', className: 'Class 9', subjectId: 'bn1', subjectName: 'Bangla 1st Paper', written: 52, mcq: 24, practical: 0, total: 76, grade: 'A', gpa: 4.0 },
      bn2: { id: 'm2', examId: 'ex_1', studentId: 's9', className: 'Class 9', subjectId: 'bn2', subjectName: 'Bangla 2nd Paper', written: 48, mcq: 24, practical: 0, total: 72, grade: 'A', gpa: 4.0 },
      en1: { id: 'm3', examId: 'ex_1', studentId: 's9', className: 'Class 9', subjectId: 'en1', subjectName: 'English 1st Paper', written: 63, mcq: 0, practical: 0, total: 63, grade: 'A-', gpa: 3.5 },
      en2: { id: 'm4', examId: 'ex_1', studentId: 's9', className: 'Class 9', subjectId: 'en2', subjectName: 'English 2nd Paper', written: 53, mcq: 0, practical: 0, total: 53, grade: 'B', gpa: 3.0 },
      ict: { id: 'm5', examId: 'ex_1', studentId: 's9', className: 'Class 9', subjectId: 'ict', subjectName: 'ICT', written: 0, mcq: 20, practical: 24, total: 44, grade: 'A+', gpa: 5.0 },
      hm: { id: 'm6', examId: 'ex_1', studentId: 's9', className: 'Class 9', subjectId: 'hm', subjectName: 'Higher Math', written: 29, mcq: 16, practical: 25, total: 70, grade: 'A', gpa: 4.0 },
    };

    const grouped = buildSecondaryTranscriptRows({
      subjects: secSubjects,
      getMark: (sid) => marks[sid],
      isOptional: (sub) => sub.id === 'hm',
      highestMarksBySubject: { bn1: 78, bn2: 87, en1: 88, en2: 62, ict: 48, hm: 85 },
      langMode: 'en',
    });

    expect(grouped.compulsoryItems).toHaveLength(3); // Bangla (grouped), English (grouped), ICT (single)
    expect(grouped.additionalItems).toHaveLength(1); // Higher Math (4th)

    const bnGroup = grouped.compulsoryItems[0];
    expect(bnGroup.kind).toBe('grouped');
    if (bnGroup.kind === 'grouped') {
      expect(bnGroup.combinedTotal).toBe(148);
      expect(bnGroup.grade).toBe('A');
      expect(bnGroup.gpa).toBe(4.0);
    }

    const enGroup = grouped.compulsoryItems[1];
    expect(enGroup.kind).toBe('grouped');
    if (enGroup.kind === 'grouped') {
      expect(enGroup.combinedTotal).toBe(116);
      expect(enGroup.grade).toBe('B');
      expect(enGroup.gpa).toBe(3.0);
    }

    const student = makeStudent('s9', '08', 'A', { className: 'Class 9', optionalSubjectId: 'hm' });
    const attStats = buildStudentAttendanceStatsMap(
      [
        { id: 'a1', date: '2026-01-05', targetId: 's9', targetType: 'student', targetName: student.nameEn, rollOrEmpId: '08', status: 'Present', method: 'manual' },
        { id: 'a2', date: '2026-01-06', targetId: 's9', targetType: 'student', targetName: student.nameEn, rollOrEmpId: '08', status: 'Late', method: 'manual' },
        { id: 'a3', date: '2026-01-07', targetId: 's9', targetType: 'student', targetName: student.nameEn, rollOrEmpId: '08', status: 'Absent', method: 'manual' },
      ],
      ['s9'],
      '2026'
    );
    expect(attStats.s9).toEqual({ workingDays: 3, present: 2, absent: 1, hasData: true });

    const meritMap = computeClassExamMeritMap({
      classStudents: [student],
      classSubjects: secSubjects,
      getSubjectsForStudent: (_s, subs) => subs,
      getStudentMarkForSubject: (_sid, subId) => marks[subId],
    });

    const html = buildMarksheetsPrintableHtml({
      studentsToRender: [student],
      school: mockSchool,
      defaultLogoUrl: '/logo.png',
      exam: mockExam,
      classSubjects: secSubjects,
      staffList: [],
      langMode: 'en',
      getSubjectsForStudent: (_s, subs) => subs,
      getStudentMarkForSubject: (_sid, subId) => marks[subId],
      highestMarksBySubject: { bn1: 78, bn2: 87, en1: 88, en2: 62, ict: 48, hm: 85 },
      meritMap,
      attendanceStatsMap: attStats,
    });

    expect(html).toContain('sheet-secondary');
    expect(html).toContain('rowspan="2"');
    expect(html).toContain('Marks Obtained');
    expect(html).toContain('G. Total');
    expect(html).toContain('Additional Subject:');
    expect(html).toContain('Higher Math(4th)');
    expect(html).toContain('Working Days');
    expect(html).toContain('Total Marks Obtained');
    expect(html).toContain('Class Position');
    expect(html).toContain('Guardian');
    expect(html).toContain('Coordinator');
    expect(html).toContain('It is an absolutely computer-generated academic transcript.');
  });

  it('pairs unlabelled "Bangla" + "Bangla 2nd Paper" and "English" + "English 2nd Paper" with a single merged G. Total', () => {
    const liveSubjects: Subject[] = [
      { id: 'bn1', code: '101', nameEn: 'Bangla', nameBn: 'বাংলা', className: 'Class 10', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
      { id: 'bn2', code: '102', nameEn: 'Bangla 2nd Paper', nameBn: 'বাংলা ২য় পত্র', className: 'Class 10', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
      { id: 'en1', code: '107', nameEn: 'English', nameBn: 'ইংরেজি', className: 'Class 10', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
      { id: 'en2', code: '108', nameEn: 'English 2nd Paper', nameBn: 'ইংরেজি ২য় পত্র', className: 'Class 10', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
      { id: 'math', code: '109', nameEn: 'General Mathematics', nameBn: 'সাধারণ গণিত', className: 'Class 10', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
    ];

    const marks: Record<string, MarksEntry> = {
      bn1: { id: 'm1', examId: 'ex_1', studentId: 's10', className: 'Class 10', subjectId: 'bn1', subjectName: 'Bangla', written: 52, mcq: 24, practical: 0, total: 76, grade: 'A', gpa: 4.0 },
      bn2: { id: 'm2', examId: 'ex_1', studentId: 's10', className: 'Class 10', subjectId: 'bn2', subjectName: 'Bangla 2nd Paper', written: 48, mcq: 24, practical: 0, total: 72, grade: 'A', gpa: 4.0 },
      en1: { id: 'm3', examId: 'ex_1', studentId: 's10', className: 'Class 10', subjectId: 'en1', subjectName: 'English', written: 63, mcq: 0, practical: 0, total: 63, grade: 'A-', gpa: 3.5 },
      en2: { id: 'm4', examId: 'ex_1', studentId: 's10', className: 'Class 10', subjectId: 'en2', subjectName: 'English 2nd Paper', written: 53, mcq: 0, practical: 0, total: 53, grade: 'B', gpa: 3.0 },
    };

    const withMarks = buildSecondaryTranscriptRows({
      subjects: liveSubjects,
      getMark: (sid) => marks[sid],
      isOptional: () => false,
      langMode: 'en',
    });
    expect(withMarks.compulsoryItems).toHaveLength(3);
    expect(withMarks.compulsoryItems[0].kind).toBe('grouped');
    if (withMarks.compulsoryItems[0].kind === 'grouped') {
      expect(withMarks.compulsoryItems[0].groupTitle).toBe('Bangla');
      expect(withMarks.compulsoryItems[0].papers.map((p) => p.displayPaperLabel)).toEqual([
        'Bangla 1st Paper',
        'Bangla 2nd Paper',
      ]);
      expect(withMarks.compulsoryItems[0].combinedTotal).toBe(148);
    }
    if (withMarks.compulsoryItems[1].kind === 'grouped') {
      expect(withMarks.compulsoryItems[1].groupTitle).toBe('English');
      expect(withMarks.compulsoryItems[1].papers.map((p) => p.displayPaperLabel)).toEqual([
        'English 1st Paper',
        'English 2nd Paper',
      ]);
      expect(withMarks.compulsoryItems[1].combinedTotal).toBe(116);
    }

    const student = makeStudent('s10', '01', 'A', { className: 'Class 10' });
    const meritWithMarks = computeClassExamMeritMap({
      classStudents: [student],
      classSubjects: liveSubjects,
      getSubjectsForStudent: (_s, subs) => subs,
      getStudentMarkForSubject: (_sid, subId) => marks[subId],
    });

    const htmlWithMarks = buildMarksheetsPrintableHtml({
      studentsToRender: [student],
      school: mockSchool,
      defaultLogoUrl: '/logo.png',
      exam: mockExam,
      classSubjects: liveSubjects,
      staffList: [],
      langMode: 'en',
      getSubjectsForStudent: (_s, subs) => subs,
      getStudentMarkForSubject: (_sid, subId) => marks[subId],
      meritMap: meritWithMarks,
    });
    expect(htmlWithMarks).toContain('Bangla 1st Paper');
    expect(htmlWithMarks).toContain('English 1st Paper');
    expect(htmlWithMarks).toMatch(/rowspan="2"[^>]*>148<\/td>/);
    expect(htmlWithMarks).toMatch(/rowspan="2"[^>]*>116<\/td>/);
    expect(htmlWithMarks).not.toMatch(/<td[^>]*>76<\/td>/);
    expect(htmlWithMarks).not.toMatch(/<td[^>]*>72<\/td>/);

    // Without marks entered yet, grouped G. Total should still merge with '-'
    const meritEmpty = computeClassExamMeritMap({
      classStudents: [student],
      classSubjects: liveSubjects,
      getSubjectsForStudent: (_s, subs) => subs,
      getStudentMarkForSubject: () => undefined,
    });
    const htmlEmpty = buildMarksheetsPrintableHtml({
      studentsToRender: [student],
      school: mockSchool,
      defaultLogoUrl: '/logo.png',
      exam: mockExam,
      classSubjects: liveSubjects,
      staffList: [],
      langMode: 'en',
      getSubjectsForStudent: (_s, subs) => subs,
      getStudentMarkForSubject: () => undefined,
      meritMap: meritEmpty,
    });
    const mergedDashMatches = htmlEmpty.match(/<td rowspan="2" style="border:1px solid #000;font-weight:700;vertical-align:middle;font-variant-numeric:tabular-nums;">-<\/td>/g) || [];
    expect(mergedDashMatches).toHaveLength(2);
  });

  it('pairs legacy "বাংলা ১ম ও ২য় পত্র" (code 101) with "বাংলা ২য় পত্র" (code 102) and computes ONE combined GPA entry', () => {
    const legacyMixedSubjects: Subject[] = [
      { id: 'bn1', code: '101', nameEn: 'Bangla', nameBn: 'বাংলা ১ম ও ২য় পত্র', className: 'Class 10', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
      { id: 'bn2', code: '102', nameEn: 'Bangla 2nd Paper', nameBn: 'বাংলা ২য় পত্র', className: 'Class 10', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
      { id: 'en1', code: '107', nameEn: 'English', nameBn: 'ইংরেজি ১ম ও ২য় পত্র', className: 'Class 10', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
      { id: 'en2', code: '108', nameEn: 'English 2nd Paper', nameBn: 'ইংরেজি ২য় পত্র', className: 'Class 10', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
    ];
    // Bangla: 85 + 75 = 160/200 (80% = A+, GPA 5.00), English: 63 + 53 = 116/200 (58% = B, GPA 3.00)
    // Overall GPA = (5.00 + 3.00) / 2 = 4.00 (NOT 4 individual paper entries!)
    const marks: Record<string, MarksEntry> = {
      bn1: { id: 'm1', examId: 'ex_1', studentId: 's10', className: 'Class 10', subjectId: 'bn1', subjectName: 'Bangla', written: 60, mcq: 25, practical: 0, total: 85, grade: 'A+', gpa: 5.0 },
      bn2: { id: 'm2', examId: 'ex_1', studentId: 's10', className: 'Class 10', subjectId: 'bn2', subjectName: 'Bangla 2nd Paper', written: 52, mcq: 23, practical: 0, total: 75, grade: 'A', gpa: 4.0 },
      en1: { id: 'm3', examId: 'ex_1', studentId: 's10', className: 'Class 10', subjectId: 'en1', subjectName: 'English', written: 63, mcq: 0, practical: 0, total: 63, grade: 'A-', gpa: 3.5 },
      en2: { id: 'm4', examId: 'ex_1', studentId: 's10', className: 'Class 10', subjectId: 'en2', subjectName: 'English 2nd Paper', written: 53, mcq: 0, practical: 0, total: 53, grade: 'B', gpa: 3.0 },
    };

    const gpaItems = computeCombinedPaperGpaItems({
      subjects: legacyMixedSubjects,
      getMark: (subId) => marks[subId],
      isOptional: () => false,
    });
    expect(gpaItems).toEqual([
      { gpa: 5.0, isFail: false, isOptional: false },
      { gpa: 3.0, isFail: false, isOptional: false },
    ]);

    const student = makeStudent('s10', '01', 'A', { className: 'Class 10' });
    const merit = computeSingleExamStudentMeritRank({
      targetStudent: student,
      classStudents: [student],
      classSubjects: legacyMixedSubjects,
      getSubjectsForStudent: (_s, subs) => subs,
      getStudentMarkForSubject: (_sid, subId) => marks[subId],
    });
    expect(merit.gpa).toBe(4.0);
    expect(merit.overallGrade).toBe('A');
    expect(merit.totalObtained).toBe(276);
    expect(merit.totalFullMarks).toBe(400);

    const bnRows = buildSecondaryTranscriptRows({
      subjects: legacyMixedSubjects,
      getMark: (subId) => marks[subId],
      isOptional: () => false,
      langMode: 'bn',
    });
    expect(bnRows.compulsoryItems).toHaveLength(2);
    if (bnRows.compulsoryItems[0].kind === 'grouped') {
      expect(bnRows.compulsoryItems[0].papers.map((p) => p.displayPaperLabel)).toEqual([
        'বাংলা ১ম পত্র',
        'বাংলা ২য় পত্র',
      ]);
      expect(bnRows.compulsoryItems[0].combinedTotal).toBe(160);
    }
  });

  it('applies the exact same paired Bangla/English grouping, merged G. Total, and combined GPA (out of 150) for Class 6, 7, and 8', () => {
    for (const cls of ['Class 6', 'Class 7', 'Class 8'] as const) {
      const clsSubs = NCTB_CLASS_1_TO_10_SUBJECTS.filter((s) => s.className === cls);
      const bn1 = clsSubs.find((s) => s.nameEn.startsWith('Bangla 1st Paper'))!;
      const bn2 = clsSubs.find((s) => s.nameEn.startsWith('Bangla 2nd Paper'))!;
      const en1 = clsSubs.find((s) => s.nameEn.startsWith('English 1st Paper'))!;
      const en2 = clsSubs.find((s) => s.nameEn.startsWith('English 2nd Paper'))!;
      const mat = clsSubs.find((s) => s.nameEn === 'Mathematics')!;

      const testSubs = [bn1, bn2, en1, en2, mat];
      const marks: Record<string, MarksEntry> = {
        // Bangla: 78/100 + 42/50 = 120/150 (80% -> A+, GPA 5.00)
        [bn1.id]: { id: 'm1', examId: 'ex_1', studentId: 's68', className: cls, subjectId: bn1.id, subjectName: bn1.nameEn, written: 54, mcq: 24, practical: 0, total: 78, grade: 'A', gpa: 4.0 },
        [bn2.id]: { id: 'm2', examId: 'ex_1', studentId: 's68', className: cls, subjectId: bn2.id, subjectName: bn2.nameEn, written: 29, mcq: 13, practical: 0, total: 42, grade: 'A+', gpa: 5.0 },
        // English: 60/100 + 30/50 = 90/150 (60% -> A-, GPA 3.50)
        [en1.id]: { id: 'm3', examId: 'ex_1', studentId: 's68', className: cls, subjectId: en1.id, subjectName: en1.nameEn, written: 60, mcq: 0, practical: 0, total: 60, grade: 'A-', gpa: 3.5 },
        [en2.id]: { id: 'm4', examId: 'ex_1', studentId: 's68', className: cls, subjectId: en2.id, subjectName: en2.nameEn, written: 30, mcq: 0, practical: 0, total: 30, grade: 'A-', gpa: 3.5 },
        // Math: 75/100 (A, GPA 4.00)
        [mat.id]: { id: 'm5', examId: 'ex_1', studentId: 's68', className: cls, subjectId: mat.id, subjectName: mat.nameEn, written: 55, mcq: 20, practical: 0, total: 75, grade: 'A', gpa: 4.0 },
      };

      const rows = buildSecondaryTranscriptRows({
        subjects: testSubs,
        getMark: (sid) => marks[sid],
        isOptional: () => false,
        langMode: 'en',
        includeAdditionalSubject: false,
      });

      expect(rows.compulsoryItems).toHaveLength(3); // Bangla grouped, English grouped, Math single
      expect(rows.additionalItems).toHaveLength(0);

      const bnGroup = rows.compulsoryItems[0];
      expect(bnGroup.kind).toBe('grouped');
      if (bnGroup.kind === 'grouped') {
        expect(bnGroup.groupTitle).toBe('Bangla');
        expect(bnGroup.papers.map((p) => p.displayPaperLabel)).toEqual([
          'Bangla 1st Paper',
          'Bangla 2nd Paper',
        ]);
        expect(bnGroup.combinedTotal).toBe(120);
        expect(bnGroup.combinedFullMarks).toBe(150);
        expect(bnGroup.grade).toBe('A+');
        expect(bnGroup.gpa).toBe(5.0);
      }

      const enGroup = rows.compulsoryItems[1];
      expect(enGroup.kind).toBe('grouped');
      if (enGroup.kind === 'grouped') {
        expect(enGroup.groupTitle).toBe('English');
        expect(enGroup.papers.map((p) => p.displayPaperLabel)).toEqual([
          'English 1st Paper',
          'English 2nd Paper',
        ]);
        expect(enGroup.combinedTotal).toBe(90);
        expect(enGroup.combinedFullMarks).toBe(150);
        expect(enGroup.grade).toBe('A-');
        expect(enGroup.gpa).toBe(3.5);
      }

      const student = makeStudent('s68', '01', 'A', { className: cls });
      const merit = computeSingleExamStudentMeritRank({
        targetStudent: student,
        classStudents: [student],
        classSubjects: testSubs,
        getSubjectsForStudent: (_s, subs) => subs,
        getStudentMarkForSubject: (_sid, subId) => marks[subId],
      });
      // (5.0 + 3.5 + 4.0) / 3 = 4.17
      expect(merit.gpa).toBe(4.17);
      expect(merit.totalObtained).toBe(285);
      expect(merit.totalFullMarks).toBe(400);

      const meritMap = computeClassExamMeritMap({
        classStudents: [student],
        classSubjects: testSubs,
        getSubjectsForStudent: (_s, subs) => subs,
        getStudentMarkForSubject: (_sid, subId) => marks[subId],
      });

      const html = buildMarksheetsPrintableHtml({
        studentsToRender: [student],
        school: mockSchool,
        defaultLogoUrl: '/logo.png',
        exam: mockExam,
        classSubjects: testSubs,
        staffList: [],
        langMode: 'en',
        getSubjectsForStudent: (_s, subs) => subs,
        getStudentMarkForSubject: (_sid, subId) => marks[subId],
        meritMap,
      });

      expect(html).toMatch(/rowspan="2"[^>]*>120<\/td>/);
      expect(html).toMatch(/rowspan="2"[^>]*>90<\/td>/);
      expect(html).not.toContain('Additional Subject:');
      expect(html).not.toContain('(4th)');
    }
  });
});

