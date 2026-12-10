import { describe, it, expect } from 'vitest';
import {
  getManagedClassList,
  getManagedClassNames,
  getSectionsForClass,
  classHasGroups,
  isEarlyChildhoodClass,
  formatClassOptionLabel,
  buildClassSequence,
  toggleAssignedClass,
  getClassTeachersForClass,
  applyClassTeachersForClass,
  buildDashboardClassCounts,
  doesAcademicGroupMatch,
  filterExamRoutinesForStudent,
  getSubjectsForStudentProfile,
  sortSubjectsWithOptionalLast,
  resolveEffectiveStudentGroup,
  sanitizeStudentGroupForClass,
} from '../academicClasses';
import { ALL_DEFAULT_SUBJECTS } from '../nctbSubjects';
import { ClassInfo, ExamScheduleItem, Staff, Student, Subject } from '../../types';

const sampleClasses: ClassInfo[] = [
  { id: 'c_play', name: 'Play', nameBn: 'প্লে', order: 0, sections: ['A'], shifts: ['Morning'], hasGroups: false, isActive: true },
  { id: 'c_nur', name: 'Nursery', nameBn: 'নার্সারি', order: 1, sections: ['A', 'B'], shifts: ['Morning'], hasGroups: false, isActive: true },
  { id: 'c_kg', name: 'KG', nameBn: 'কেজি', order: 2, sections: ['A'], shifts: ['Morning'], hasGroups: false, isActive: false },
  { id: 'c_9', name: 'Class 9', nameBn: '৯ম শ্রেণি', order: 10, sections: ['A', 'B', 'C'], shifts: ['Day'], hasGroups: true, isActive: true },
  { id: 'c_custom', name: 'Hifz-1', nameBn: 'হিফজ-১', order: 11, sections: ['A'], shifts: ['Morning'], hasGroups: true, isActive: true },
];

describe('academicClasses helper', () => {
  it('filters active classes by default, sorts by order, and includes custom classes like Play', () => {
    const names = getManagedClassNames([...sampleClasses].reverse());
    expect(names).toEqual(['Play', 'Nursery', 'Class 9', 'Hifz-1']);
    expect(names).not.toContain('KG'); // inactive excluded by default

    const allNames = getManagedClassNames(sampleClasses, { includeInactive: true });
    expect(allNames).toContain('KG');
  });

  it('falls back to all classes if every class is marked inactive', () => {
    const allInactive = sampleClasses.map((c) => ({ ...c, isActive: false }));
    expect(getManagedClassList(allInactive)).toHaveLength(sampleClasses.length);
  });

  it('resolves class-specific sections and group flags dynamically from Academic Structure', () => {
    expect(getSectionsForClass('Play', sampleClasses)).toEqual(['A']);
    expect(getSectionsForClass('Nursery', sampleClasses)).toEqual(['A', 'B']);
    expect(getSectionsForClass('Unknown', sampleClasses)).toEqual(['A', 'B', 'C']);

    expect(classHasGroups('Play', sampleClasses)).toBe(false);
    expect(classHasGroups('Class 9', sampleClasses)).toBe(true);
    expect(classHasGroups('Hifz-1', sampleClasses)).toBe(true);
  });

  it('detects early childhood classes and formats Bengali labels cleanly', () => {
    expect(isEarlyChildhoodClass('Play')).toBe(true);
    expect(isEarlyChildhoodClass('Nurany')).toBe(true);
    expect(isEarlyChildhoodClass('Nursery')).toBe(true);
    expect(isEarlyChildhoodClass('KG')).toBe(true);
    expect(isEarlyChildhoodClass('Class 5')).toBe(false);

    expect(formatClassOptionLabel(sampleClasses[0], 'bn')).toBe('Play (প্লে)');
    expect(formatClassOptionLabel(sampleClasses[0], 'en')).toBe('Play');
    expect(buildClassSequence(sampleClasses)).toEqual(['Play', 'Nursery', 'Class 9', 'Hifz-1']);
  });

  it('toggles, queries, and updates class teacher assignments across staff records cleanly', () => {
    expect(toggleAssignedClass([], 'Class 10')).toEqual(['Class 10']);
    expect(toggleAssignedClass(['Class 9', 'Class 10'], 'Class 10')).toEqual(['Class 9']);

    const staff: Staff[] = [
      {
        id: 't1', employeeId: 'T-101', nameEn: 'Rahim', nameBn: 'রহিম', gender: 'Male',
        designation: 'Assistant Teacher', department: 'Science', role: 'teacher',
        email: 'r@s.edu', phone: '0171', qualification: 'B.Sc', joiningDate: '2024-01-01',
        basicSalary: 20000, houseRentAllowance: 5000, medicalAllowance: 1000,
        otherAllowance: 0, providentFundDeduction: 0, status: 'active',
        assignedClasses: ['Class 9', 'Class 10'],
      },
      {
        id: 't2', employeeId: 'T-102', nameEn: 'Karim', nameBn: 'করিম', gender: 'Male',
        designation: 'Assistant Teacher', department: 'Languages', role: 'teacher',
        email: 'k@s.edu', phone: '0172', qualification: 'M.A', joiningDate: '2024-01-01',
        basicSalary: 20000, houseRentAllowance: 5000, medicalAllowance: 1000,
        otherAllowance: 0, providentFundDeduction: 0, status: 'active',
        assignedClasses: ['Class 8'],
      },
      {
        id: 't3', employeeId: 'T-103', nameEn: 'Inactive Teacher', nameBn: 'নিষ্ক্রিয়', gender: 'Female',
        designation: 'Assistant Teacher', department: 'Arts', role: 'teacher',
        email: 'i@s.edu', phone: '0173', qualification: 'B.A', joiningDate: '2024-01-01',
        basicSalary: 20000, houseRentAllowance: 5000, medicalAllowance: 1000,
        otherAllowance: 0, providentFundDeduction: 0, status: 'resigned',
        assignedClasses: ['Class 10'],
      },
    ];

    expect(getClassTeachersForClass(staff, 'Class 10').map((s) => s.id)).toEqual(['t1']);

    const { updatedStaffList, changed } = applyClassTeachersForClass(staff, 'Class 10', ['t2']);
    expect(changed).toBe(true);
    expect(updatedStaffList.find((s) => s.id === 't1')?.assignedClasses).toEqual(['Class 9']);
    expect(updatedStaffList.find((s) => s.id === 't2')?.assignedClasses).toEqual(['Class 8', 'Class 10']);

    const noOp = applyClassTeachersForClass(updatedStaffList, 'Class 10', ['t2']);
    expect(noOp.changed).toBe(false);
  });

  it('aggregates Dashboard class counts across case-variants (kg vs KG) and custom classes (Play nursery)', () => {
    const schoolClasses: ClassInfo[] = [
      { id: 'c1', name: 'Nursery', nameBn: 'প্লে / নার্সারি', order: 0, sections: ['A'], shifts: ['Morning'], hasGroups: false, isActive: true },
      { id: 'c2', name: 'KG', nameBn: 'কেজি (KG)', order: 1, sections: ['A'], shifts: ['Morning'], hasGroups: false, isActive: true },
      { id: 'c10', name: 'Class 10', nameBn: '১০ম শ্রেণি', order: 10, sections: ['A'], shifts: ['Day'], hasGroups: true, isActive: true },
    ];

    const students = [
      { className: 'Class 10' },
      { className: 'Class 10' },
      { className: 'kg' },
      { className: 'Play nursery' },
      { className: 'Special Prep' },
    ];

    const breakdown = buildDashboardClassCounts(schoolClasses, students);
    const total = breakdown.reduce((sum, item) => sum + item.count, 0);

    expect(total).toBe(5);
    expect(breakdown.find((c) => c.cls === 'Nursery')?.count).toBe(1);
    expect(breakdown.find((c) => c.cls === 'KG')?.count).toBe(1);
    expect(breakdown.find((c) => c.cls === 'Class 10')?.count).toBe(2);
    expect(breakdown.find((c) => c.cls === 'Special Prep')?.count).toBe(1);
  });

  it('matches Science, Business Studies (Commerce), Humanities (Arts), and Vocational groups consistently', () => {
    expect(doesAcademicGroupMatch('Commerce', 'Business Studies')).toBe(true);
    expect(doesAcademicGroupMatch('Business Studies', 'Commerce')).toBe(true);
    expect(doesAcademicGroupMatch('Humanities', 'Arts')).toBe(true);
    expect(doesAcademicGroupMatch('Arts', 'Humanities')).toBe(true);
    expect(doesAcademicGroupMatch('Science', 'Science')).toBe(true);
    expect(doesAcademicGroupMatch('Vocational', 'Vocational')).toBe(true);
    expect(doesAcademicGroupMatch('General', 'Business Studies')).toBe(true);
    expect(doesAcademicGroupMatch('Science', 'Business Studies')).toBe(false);
    expect(doesAcademicGroupMatch('Commerce', 'Science')).toBe(false);
  });

  it('filters admit card exam routines by stream, student religion (Muslim/Hindu/Buddhist/Christian), and optional subject', () => {
    const class10Subs = ALL_DEFAULT_SUBJECTS.filter((s) => s.className === 'Class 10');
    const routines: ExamScheduleItem[] = class10Subs.map((sub, i) => ({
      id: `er_${sub.id}`,
      examId: 'ex_1',
      className: 'Class 10',
      group: sub.group,
      subjectCode: sub.code,
      // Simulate legacy custom catalog where 111 is named "Religion & Moral Education"
      subjectNameEn: sub.code === '111' ? 'Religion & Moral Education' : sub.nameEn,
      subjectNameBn: sub.code === '111' ? 'ধর্ম ও নৈতিক শিক্ষা' : sub.nameBn,
      examDate: `2026-06-${String(10 + i).padStart(2, '0')}`,
      startTime: '10:00 AM',
      endTime: '01:00 PM',
    }));

    // 1. Business Studies + Muslim + Agriculture optional
    const bizMuslim = filterExamRoutinesForStudent(
      routines,
      {
        className: 'Class 10',
        group: 'Business Studies',
        religion: 'Islam',
        optionalSubjectId: 'sub_10_agr',
      },
      class10Subs
    );
    const bizCodes = bizMuslim.map((r) => r.subjectCode);
    expect(bizCodes).toContain('146'); // Accounting
    expect(bizCodes).toContain('152'); // Finance & Banking
    expect(bizCodes).toContain('143'); // Business Entrepreneurship
    expect(bizCodes).toContain('127'); // General Science (Commerce)
    expect(bizCodes).toContain('111'); // Islam / Religion & Moral Education
    expect(bizCodes).toContain('134'); // Chosen optional Agriculture
    expect(bizCodes).not.toContain('151'); // Excluded Home Science
    expect(bizCodes).not.toContain('112'); // Excluded Hindu
    expect(bizCodes).not.toContain('113'); // Excluded Buddhist
    expect(bizCodes).not.toContain('114'); // Excluded Christian
    expect(bizCodes).not.toContain('136'); // Excluded Physics
    expect(bizCodes).not.toContain('153'); // Excluded History
    expect(bizCodes).not.toContain('191'); // Excluded Vocational

    // 2. Humanities (Arts) + Hindu + Home Science optional
    const humHindu = filterExamRoutinesForStudent(
      routines,
      {
        className: 'Class 10',
        group: 'Arts',
        religion: 'Hinduism',
        optionalSubjectId: 'sub_10_hom',
      },
      class10Subs
    );
    const humCodes = humHindu.map((r) => r.subjectCode);
    expect(humCodes).toContain('153'); // History
    expect(humCodes).toContain('140'); // Civics
    expect(humCodes).toContain('110'); // Geography
    expect(humCodes).toContain('141'); // Economics
    expect(humCodes).toContain('127'); // General Science (Humanities)
    expect(humCodes).toContain('112'); // Hindu Religion
    expect(humCodes).toContain('151'); // Chosen optional Home Science
    expect(humCodes).not.toContain('111'); // Excluded Islam
    expect(humCodes).not.toContain('134'); // Excluded Agriculture
    expect(humCodes).not.toContain('146'); // Excluded Accounting

    // 3. Science + Buddhist + Higher Math optional
    const sciBuddhist = filterExamRoutinesForStudent(
      routines,
      {
        className: 'Class 10',
        group: 'Science',
        religion: 'Buddhism',
        optionalSubjectId: 'sub_10_hmt',
      },
      class10Subs
    );
    const sciCodes = sciBuddhist.map((r) => r.subjectCode);
    expect(sciCodes).toContain('136');
    expect(sciCodes).toContain('137');
    expect(sciCodes).toContain('138');
    expect(sciCodes).toContain('126');
    expect(sciCodes).toContain('113'); // Buddhist
    expect(sciCodes).not.toContain('111');
    expect(sciCodes).not.toContain('112');
    expect(sciCodes).not.toContain('134'); // Excluded optional Agriculture
    expect(sciCodes).not.toContain('151'); // Excluded optional Home Science

    // 4. Vocational + Christian
    const vocChristian = filterExamRoutinesForStudent(
      routines,
      {
        className: 'Class 10',
        group: 'Vocational',
        religion: 'Christianity',
      },
      class10Subs
    );
    const vocCodes = vocChristian.map((r) => r.subjectCode);
    expect(vocCodes).toContain('191');
    expect(vocCodes).toContain('192');
    expect(vocCodes).toContain('114');
    expect(vocCodes).not.toContain('111');
    expect(vocCodes).not.toContain('136');

    // 5. Class 1 shared generic religion (104) stays for Hindu & Muslim alike
    const class1Subs = ALL_DEFAULT_SUBJECTS.filter((s) => s.className === 'Class 1');
    const c1Hindu = getSubjectsForStudentProfile(
      { className: 'Class 1', religion: 'Hinduism' },
      class1Subs
    );
    expect(c1Hindu.some((s) => s.code === '104')).toBe(true);

    // 6. Class 6 Hindu student gets only Hindu religion (070)
    const class6Subs = ALL_DEFAULT_SUBJECTS.filter((s) => s.className === 'Class 6');
    const c6Hindu = getSubjectsForStudentProfile(
      { className: 'Class 6', religion: 'Hinduism' },
      class6Subs
    );
    expect(c6Hindu.some((s) => s.code === '070')).toBe(true);
    expect(c6Hindu.some((s) => s.code === '069')).toBe(false);
  });

  it('sorts optional/4th subject to the very bottom while preserving compulsory order', () => {
    const class10Subs: Subject[] = [
      { id: 'sub_ban', code: '101', nameEn: 'Bangla', nameBn: 'বাংলা', className: 'Class 10', fullMarks: 100, passMarks: 33, writtenMarks: 70 },
      { id: 'sub_agr', code: '134', nameEn: 'Agriculture', nameBn: 'কৃষিশিক্ষা', className: 'Class 10', fullMarks: 100, passMarks: 33, writtenMarks: 50, isOptional: true },
      { id: 'sub_phy', code: '136', nameEn: 'Physics', nameBn: 'পদার্থবিজ্ঞান', className: 'Class 10', group: 'Science', fullMarks: 100, passMarks: 33, writtenMarks: 50 },
      { id: 'sub_hmt', code: '126', nameEn: 'Higher Math', nameBn: 'উচ্চতর গণিত', className: 'Class 10', group: 'Science', fullMarks: 100, passMarks: 33, writtenMarks: 50 },
    ];

    // Default isOptional flag on Agriculture -> moves to end after Higher Math
    const defaultSorted = sortSubjectsWithOptionalLast({} as Student, class10Subs);
    expect(defaultSorted.map((s) => s.id)).toEqual(['sub_ban', 'sub_phy', 'sub_hmt', 'sub_agr']);

    // Student explicitly picks Physics or Agriculture or Higher Math? Suppose Biology/Higher Math picked when Agriculture is earlier:
    // Say student picks 'sub_phy' as optional (or say 'sub_agr' with explicit optionalSubjectId) -> 'sub_phy' moves to bottom!
    const customSorted = sortSubjectsWithOptionalLast(
      { optionalSubjectId: 'sub_phy' },
      class10Subs
    );
    expect(customSorted.map((s) => s.id)).toEqual(['sub_ban', 'sub_agr', 'sub_hmt', 'sub_phy']);
  });

  it('never duplicates an optional/4th subject even when a legacy duplicate exists without isOptional', () => {
    const class10WithLegacyDup: Subject[] = [
      { id: 'sub_10_ban', code: '101', nameEn: 'Bangla 1st Paper', nameBn: 'বাংলা ১ম পত্র', className: 'Class 10', fullMarks: 100, passMarks: 33, writtenMarks: 70 },
      { id: 'sub_10_phy', code: '136', nameEn: 'Physics', nameBn: 'পদার্থবিজ্ঞান', className: 'Class 10', group: 'Science', fullMarks: 100, passMarks: 33, writtenMarks: 50 },
      // Legacy custom 151 Home Science without isOptional flag
      { id: 'sub_legacy_151', code: '151', nameEn: 'Home Science', nameBn: 'গার্হস্থ্য বিজ্ঞান', className: 'Class 10', fullMarks: 100, passMarks: 33, writtenMarks: 50 },
      // NCTB 151 Home Science with isOptional: true
      { id: 'sub_10_hom', code: '151', nameEn: 'Home Science', nameBn: 'গার্হস্থ্য বিজ্ঞান', className: 'Class 10', fullMarks: 100, passMarks: 33, writtenMarks: 50, isOptional: true },
      { id: 'sub_10_agr', code: '134', nameEn: 'Agriculture Studies', nameBn: 'কৃষিশিক্ষা', className: 'Class 10', fullMarks: 100, passMarks: 33, writtenMarks: 50, isOptional: true },
    ];

    const profileA = sortSubjectsWithOptionalLast(
      { optionalSubjectId: 'sub_10_hom' },
      getSubjectsForStudentProfile(
        { className: 'Class 10', group: 'Science', religion: 'Islam', optionalSubjectId: 'sub_10_hom' },
        class10WithLegacyDup
      )
    );
    expect(profileA.map((s) => s.code)).toEqual(['101', '136', '151']);
    expect(profileA.filter((s) => s.code === '151')).toHaveLength(1);
    expect(profileA[2].id).toBe('sub_10_hom');

    const profileB = sortSubjectsWithOptionalLast(
      { optionalSubjectId: 'sub_legacy_151' },
      getSubjectsForStudentProfile(
        { className: 'Class 10', group: 'Science', religion: 'Islam', optionalSubjectId: 'sub_legacy_151' },
        class10WithLegacyDup
      )
    );
    expect(profileB.map((s) => s.code)).toEqual(['101', '136', '151']);
    expect(profileB.filter((s) => s.code === '151')).toHaveLength(1);
    expect(profileB[2].id).toBe('sub_legacy_151');

    // Even if passed directly to sortSubjectsWithOptionalLast without filtering first,
    // the duplicate compulsory copy of 151 Home Science is stripped
    const directSorted = sortSubjectsWithOptionalLast(
      { optionalSubjectId: 'sub_10_hom' },
      class10WithLegacyDup
    );
    expect(directSorted.filter((s) => s.code === '151')).toHaveLength(1);
    expect(directSorted[directSorted.length - 1].id).toBe('sub_10_hom');
  });

  it('ignores and strips stale academic groups on Play through Class 8 while preserving Class 9-10 groups', () => {
    const fullClasses: ClassInfo[] = [
      ...sampleClasses,
      { id: 'c_1', name: 'Class 1', nameBn: '১ম', order: 3, sections: ['A'], shifts: ['Day'], hasGroups: false, isActive: true },
      { id: 'c_2', name: 'Class 2', nameBn: '২য়', order: 4, sections: ['A'], shifts: ['Day'], hasGroups: false, isActive: true },
      { id: 'c_8', name: 'Class 8', nameBn: '৮ম', order: 9, sections: ['A'], shifts: ['Day'], hasGroups: false, isActive: true },
      { id: 'c_10', name: 'Class 10', nameBn: '১০ম', order: 11, sections: ['A'], shifts: ['Day'], hasGroups: true, isActive: true },
    ];

    for (const cls of ['Play', 'Play nursery', 'Nursery', 'kg', 'KG', 'Class 1', 'Class 2', 'Class 8']) {
      expect(resolveEffectiveStudentGroup({ className: cls, group: 'Science' }, fullClasses)).toBeUndefined();
      const cleaned = sanitizeStudentGroupForClass(
        { id: 's1', className: cls as Student['className'], group: 'Science', optionalSubjectId: 'sub_10_hmt' },
        fullClasses
      );
      expect(cleaned.group).toBeUndefined();
      expect(cleaned.optionalSubjectId).toBeUndefined();
    }

    expect(resolveEffectiveStudentGroup({ className: 'Class 9', group: 'Science' }, fullClasses)).toBe('Science');
    expect(resolveEffectiveStudentGroup({ className: 'Class 10', group: 'Business Studies' }, fullClasses)).toBe('Business Studies');
    expect(resolveEffectiveStudentGroup({ className: 'Class 10', group: 'General' }, fullClasses)).toBeUndefined();

    const kept = sanitizeStudentGroupForClass(
      { id: 's10', className: 'Class 10', group: 'Science', optionalSubjectId: 'sub_10_hmt' },
      fullClasses
    );
    expect(kept.group).toBe('Science');
    expect(kept.optionalSubjectId).toBe('sub_10_hmt');
  });
});

