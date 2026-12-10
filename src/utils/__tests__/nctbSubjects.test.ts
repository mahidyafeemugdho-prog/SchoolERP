import { describe, it, expect } from 'vitest';
import {
  ALL_DEFAULT_SUBJECTS,
  NCTB_CLASS_1_TO_10_SUBJECTS,
  NCTB_EARLY_CHILDHOOD_SUBJECTS,
  mergeMissingNctbSubjects,
} from '../nctbSubjects';
import { Subject } from '../../types';

describe('NCTB Class 1-10 Subjects Catalog', () => {
  it('covers every class from Class 1 through Class 10', () => {
    const classesPresent = new Set(NCTB_CLASS_1_TO_10_SUBJECTS.map((s) => s.className));
    for (let i = 1; i <= 10; i++) {
      expect(classesPresent.has(`Class ${i}`)).toBe(true);
    }
  });

  it('includes early childhood subjects plus Class 1-10 subjects in ALL_DEFAULT_SUBJECTS', () => {
    expect(ALL_DEFAULT_SUBJECTS.length).toBe(
      NCTB_EARLY_CHILDHOOD_SUBJECTS.length + NCTB_CLASS_1_TO_10_SUBJECTS.length
    );
  });

  it('has unique IDs and valid mark distributions for every subject', () => {
    const ids = new Set<string>();
    for (const sub of ALL_DEFAULT_SUBJECTS) {
      expect(ids.has(sub.id)).toBe(false);
      ids.add(sub.id);

      expect(sub.nameEn.trim().length).toBeGreaterThan(0);
      expect(sub.nameBn.trim().length).toBeGreaterThan(0);
      expect(sub.code.trim().length).toBeGreaterThan(0);
      expect(sub.fullMarks).toBeGreaterThan(0);
      expect(sub.passMarks).toBeGreaterThan(0);
      expect(sub.passMarks).toBeLessThan(sub.fullMarks);

      const partsTotal =
        (sub.writtenMarks ?? 0) +
        (sub.mcqMarks ?? 0) +
        (sub.practicalMarks ?? 0) +
        (sub.oralMarks ?? 0);
      expect(partsTotal).toBe(sub.fullMarks);
    }
  });

  it('configures Class 1-2 with 6 primary subjects each', () => {
    for (const cls of ['Class 1', 'Class 2'] as const) {
      const subs = NCTB_CLASS_1_TO_10_SUBJECTS.filter((s) => s.className === cls);
      expect(subs).toHaveLength(6);
      expect(subs.some((s) => s.nameEn.includes('Amar Bangla Boi'))).toBe(true);
      expect(subs.some((s) => s.nameEn.includes('English For Today'))).toBe(true);
      expect(subs.some((s) => s.nameEn.includes('Elementary Mathematics'))).toBe(true);
      expect(subs.some((s) => s.nameEn.includes('Religion'))).toBe(true);
      expect(subs.some((s) => s.nameEn.includes('Environment'))).toBe(true);
      expect(subs.some((s) => s.nameEn.includes('Arts & Crafts'))).toBe(true);
    }
  });

  it('configures Class 3-5 with 10 primary subjects each including all 4 religions', () => {
    for (const cls of ['Class 3', 'Class 4', 'Class 5'] as const) {
      const subs = NCTB_CLASS_1_TO_10_SUBJECTS.filter((s) => s.className === cls);
      expect(subs).toHaveLength(10);
      expect(subs.some((s) => s.nameEn.includes('Elementary Science'))).toBe(true);
      expect(subs.some((s) => s.nameEn.includes('Bangladesh & Global Studies'))).toBe(true);
      expect(subs.some((s) => s.nameEn.includes('Islam'))).toBe(true);
      expect(subs.some((s) => s.nameEn.includes('Hindu'))).toBe(true);
      expect(subs.some((s) => s.nameEn.includes('Buddhist'))).toBe(true);
      expect(subs.some((s) => s.nameEn.includes('Christian'))).toBe(true);
    }
  });

  it('configures Class 6-8 with 17 junior secondary subjects each', () => {
    for (const cls of ['Class 6', 'Class 7', 'Class 8'] as const) {
      const subs = NCTB_CLASS_1_TO_10_SUBJECTS.filter((s) => s.className === cls);
      expect(subs).toHaveLength(17);
      expect(subs.some((s) => s.nameEn.includes('Bangla 1st Paper'))).toBe(true);
      expect(subs.some((s) => s.nameEn.includes('Bangla 2nd Paper'))).toBe(true);
      expect(subs.some((s) => s.nameEn.includes('English 1st Paper'))).toBe(true);
      expect(subs.some((s) => s.nameEn.includes('English 2nd Paper'))).toBe(true);
      expect(subs.some((s) => s.nameEn.includes('ICT'))).toBe(true);
      expect(subs.some((s) => s.nameEn.includes('Agriculture Studies'))).toBe(true);
      expect(subs.some((s) => s.nameEn.includes('Home Science'))).toBe(true);
      expect(subs.some((s) => s.nameEn.includes('Work & Life Oriented Education'))).toBe(true);
    }
  });

  it('configures Class 9-10 with Compulsory, Science, Commerce, Humanities, and Vocational groups', () => {
    for (const cls of ['Class 9', 'Class 10'] as const) {
      const subs = NCTB_CLASS_1_TO_10_SUBJECTS.filter((s) => s.className === cls);
      expect(subs).toHaveLength(30);

      const compulsory = subs.filter((s) => !s.group);
      const science = subs.filter((s) => s.group === 'Science');
      const commerce = subs.filter((s) => s.group === 'Commerce');
      const humanities = subs.filter((s) => s.group === 'Humanities');
      const vocational = subs.filter((s) => s.group === 'Vocational');

      expect(compulsory).toHaveLength(15);
      expect(science.map((s) => s.nameEn)).toEqual([
        'Physics',
        'Chemistry',
        'Biology',
        'Higher Mathematics',
      ]);
      expect(commerce.map((s) => s.nameEn)).toContain('Accounting');
      expect(commerce.map((s) => s.nameEn)).toContain('Finance & Banking');
      expect(commerce.map((s) => s.nameEn)).toContain('Business Entrepreneurship');
      expect(commerce.map((s) => s.nameEn)).toContain('General Science');

      expect(humanities.map((s) => s.nameEn)).toContain('History of BD & World Civilization');
      expect(humanities.map((s) => s.nameEn)).toContain('Civics & Citizenship');
      expect(humanities.map((s) => s.nameEn)).toContain('Geography & Environment');
      expect(humanities.map((s) => s.nameEn)).toContain('Economics');
      expect(humanities.map((s) => s.nameEn)).toContain('General Science');

      expect(vocational).toHaveLength(2);
    }
  });

  it('preserves existing legacy and custom subjects during mergeMissingNctbSubjects and stays idempotent', () => {
    const legacyExisting: Subject[] = [
      {
        id: 'sub_10_ban',
        code: '101',
        nameEn: 'Bangla 1st & 2nd',
        nameBn: 'বাংলা ১ম ও ২য় পত্র',
        className: 'Class 10',
        fullMarks: 100,
        passMarks: 33,
        writtenMarks: 70,
        mcqMarks: 30,
      },
      {
        id: 'custom_arabic_6',
        code: '699',
        nameEn: 'Arabic Grammar',
        nameBn: 'আরবি ব্যাকরণ',
        className: 'Class 6',
        fullMarks: 100,
        passMarks: 33,
        writtenMarks: 100,
      },
    ];

    const firstPass = mergeMissingNctbSubjects(legacyExisting);
    expect(firstPass.addedCount).toBe(NCTB_CLASS_1_TO_10_SUBJECTS.length - 1);
    // Preserves legacy Bangla 1st & 2nd and custom Arabic Grammar without duplicating code 101 in Class 10
    const class10Code101 = firstPass.merged.filter((s) => s.className === 'Class 10' && s.code === '101');
    expect(class10Code101).toHaveLength(1);
    expect(class10Code101[0].nameEn).toBe('Bangla 1st & 2nd');
    expect(firstPass.merged.some((s) => s.id === 'custom_arabic_6')).toBe(true);

    const secondPass = mergeMissingNctbSubjects(firstPass.merged);
    expect(secondPass.addedCount).toBe(0);
    expect(secondPass.merged).toHaveLength(firstPass.merged.length);
  });
});
