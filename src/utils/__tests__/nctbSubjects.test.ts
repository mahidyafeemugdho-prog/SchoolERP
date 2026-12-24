import { describe, it, expect } from 'vitest';
import {
  ALL_DEFAULT_SUBJECTS,
  NCTB_CLASS_1_TO_10_SUBJECTS,
  NCTB_EARLY_CHILDHOOD_SUBJECTS,
  mergeMissingNctbSubjects,
  splitLegacyCombinedPaperSubjects,
  ensureJuniorSecondarySecondPapers,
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

  it('relabels legacy combined Bangla/English 1st-paper records when a separate 2nd Paper exists in the same class', () => {
    const schoolSubjects: Subject[] = [
      { id: 'sub_10_ban', code: '101', nameEn: 'Bangla', nameBn: 'বাংলা ১ম ও ২য় পত্র', className: 'Class 10', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
      { id: 'sub_10_ban2', code: '102', nameEn: 'Bangla 2nd Paper', nameBn: 'বাংলা ২য় পত্র', className: 'Class 10', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
      { id: 'sub_10_eng', code: '107', nameEn: 'English', nameBn: 'ইংরেজি ১ম ও ২য় পত্র', className: 'Class 10', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
      { id: 'sub_10_eng2', code: '108', nameEn: 'English 2nd Paper', nameBn: 'ইংরেজি ২য় পত্র', className: 'Class 10', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
      // Class 5 only has a single combined subject (no 2nd paper sibling) -> stays untouched
      { id: 'sub_5_ban', code: '101', nameEn: 'Bangla 1st & 2nd Paper', nameBn: 'বাংলা ১ম ও ২য় পত্র', className: 'Class 5', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
    ];

    const res = splitLegacyCombinedPaperSubjects(schoolSubjects);
    expect(res.changed).toBe(true);
    expect(res.subjects.find((s) => s.id === 'sub_10_ban')?.nameEn).toBe('Bangla 1st Paper');
    expect(res.subjects.find((s) => s.id === 'sub_10_ban')?.nameBn).toBe('বাংলা ১ম পত্র');
    expect(res.subjects.find((s) => s.id === 'sub_10_eng')?.nameEn).toBe('English 1st Paper');
    expect(res.subjects.find((s) => s.id === 'sub_10_eng')?.nameBn).toBe('ইংরেজি ১ম পত্র');
    expect(res.subjects.find((s) => s.id === 'sub_10_ban2')?.nameBn).toBe('বাংলা ২য় পত্র');
    expect(res.subjects.find((s) => s.id === 'sub_5_ban')?.nameBn).toBe('বাংলা ১ম ও ২য় পত্র');

    // Idempotent second run
    const res2 = splitLegacyCombinedPaperSubjects(res.subjects);
    expect(res2.changed).toBe(false);
  });

  it('adds missing Bangla 2nd Paper and English 2nd Paper for Class 6, 7, and 8 even when codes 067/068/076/077/086/087 are already used by other subjects', () => {
    const legacyCatalog: Subject[] = [
      // Exact Class 6 layout from user screenshot (067 = Religion, 068 = Agriculture)
      { id: 'c6_ban1', code: '061', nameEn: 'Bangla 1st Paper', nameBn: 'বাংলা ১ম পত্র', className: 'Class 6', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
      { id: 'c6_eng1', code: '062', nameEn: 'English 1st Paper', nameBn: 'ইংরেজি ১ম পত্র', className: 'Class 6', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
      { id: 'c6_rel', code: '067', nameEn: 'Religion & Moral Education', nameBn: 'ধর্ম ও নৈতিক শিক্ষা', className: 'Class 6', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
      { id: 'c6_agr', code: '068', nameEn: 'Agriculture Studies / Home Science', nameBn: 'কৃষিশিক্ষা / গার্হস্থ্য বিজ্ঞান', className: 'Class 6', fullMarks: 100, passMarks: 33, writtenMarks: 50, mcqMarks: 25, practicalMarks: 25 },
      // Class 7 with 076/077 taken
      { id: 'c7_ban1', code: '071', nameEn: 'Bangla 1st Paper', nameBn: 'বাংলা ১ম পত্র', className: 'Class 7', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
      { id: 'c7_eng1', code: '072', nameEn: 'English 1st Paper', nameBn: 'ইংরেজি ১ম পত্র', className: 'Class 7', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
      { id: 'c7_rel', code: '076', nameEn: 'Religion & Moral Education', nameBn: 'ধর্ম ও নৈতিক শিক্ষা', className: 'Class 7', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
      { id: 'c7_agr', code: '077', nameEn: 'Agriculture Studies', nameBn: 'কৃষিশিক্ষা', className: 'Class 7', fullMarks: 100, passMarks: 33, writtenMarks: 50, mcqMarks: 25, practicalMarks: 25 },
      // Class 8 with 086/087 taken
      { id: 'c8_ban1', code: '081', nameEn: 'Bangla 1st Paper', nameBn: 'বাংলা ১ম পত্র', className: 'Class 8', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
      { id: 'c8_eng1', code: '082', nameEn: 'English 1st Paper', nameBn: 'ইংরেজি ১ম পত্র', className: 'Class 8', fullMarks: 100, passMarks: 33, writtenMarks: 100 },
      { id: 'c8_rel', code: '086', nameEn: 'Religion & Moral Education', nameBn: 'ধর্ম ও নৈতিক শিক্ষা', className: 'Class 8', fullMarks: 100, passMarks: 33, writtenMarks: 70, mcqMarks: 30 },
      { id: 'c8_agr', code: '087', nameEn: 'Agriculture Studies', nameBn: 'কৃষিশিক্ষা', className: 'Class 8', fullMarks: 100, passMarks: 33, writtenMarks: 50, mcqMarks: 25, practicalMarks: 25 },
    ];

    const firstPass = ensureJuniorSecondarySecondPapers(legacyCatalog);
    expect(firstPass.addedCount).toBe(6);

    for (const cls of ['Class 6', 'Class 7', 'Class 8'] as const) {
      const clsSubs = firstPass.subjects.filter((s) => s.className === cls);
      expect(clsSubs).toHaveLength(6);
      const codes = clsSubs.map((s) => s.code);
      expect(new Set(codes).size).toBe(6); // all codes strictly unique within the class
      expect(clsSubs.some((s) => s.nameEn.includes('Bangla 2nd Paper'))).toBe(true);
      expect(clsSubs.some((s) => s.nameEn.includes('English 2nd Paper'))).toBe(true);
      // Preserves existing Religion & Agriculture subjects untouched
      expect(clsSubs.some((s) => s.nameEn.includes('Religion'))).toBe(true);
      expect(clsSubs.some((s) => s.nameEn.includes('Agriculture'))).toBe(true);
    }

    // Class 6 Bangla 2nd Paper is inserted right after Bangla 1st Paper
    const c6 = firstPass.subjects.filter((s) => s.className === 'Class 6');
    expect(c6[0].nameEn).toBe('Bangla 1st Paper');
    expect(c6[1].nameEn).toContain('Bangla 2nd Paper');
    expect(c6[1].code).toBe('602');
    expect(c6[2].nameEn).toBe('English 1st Paper');
    expect(c6[3].nameEn).toContain('English 2nd Paper');
    expect(c6[3].code).toBe('604');

    // Idempotent second run
    const secondPass = ensureJuniorSecondarySecondPapers(firstPass.subjects);
    expect(secondPass.addedCount).toBe(0);
    expect(secondPass.subjects).toHaveLength(firstPass.subjects.length);
  });
});
