import { ClassInfo, Exam, MarksEntry, SchoolProfile, Student, Subject } from '../types';
import { calculateSubjectGrade, evaluateSubjectMark } from './grading';
import { getMarksheetRowBreakdown } from './marksheetBreakdown';
import {
  getSubjectsForStudentProfile,
  isStudentOptionalSubject,
  normalizeAcademicGroup,
  resolveEffectiveStudentGroup,
} from './academicClasses';
import { pairMultiPaperSubjects } from './secondaryTranscriptHelper';
import { compareStudentsByClassAndRoll, normalizeSectionCode, normalizeShiftCode } from './studentSort';

export type SubjectAnalyticsMode = 'combined' | 'individual';
export type SubjectResultStatus = 'passed' | 'failed' | 'pending';

export interface GradeDistribution {
  'A+': number;
  A: number;
  'A-': number;
  B: number;
  C: number;
  D: number;
  F: number;
}

export interface PaperMarkDetail {
  subjectId: string;
  subjectCode: string;
  labelEn: string;
  labelBn: string;
  obtained: number;
  fullMarks: number;
  hasMark: boolean;
}

export interface SubjectStudentOutcome {
  student: Student;
  className: string;
  section: string;
  shift: string;
  group: string;
  status: SubjectResultStatus;
  obtained: number;
  fullMarks: number;
  percentage: number;
  grade: string;
  gpa: number;
  isOptional: boolean;
  isGrouped: boolean;
  papers: PaperMarkDetail[];
}

export interface SubjectClassBreakdownRow {
  className: string;
  totalStudents: number;
  gradedCount: number;
  passedCount: number;
  failedCount: number;
  pendingCount: number;
  passRate: number;
  failRate: number;
  averagePct: number;
  averageMarks: number;
  fullMarksLabel: string;
  highestPct: number;
  highestMarks: number;
  highestStudentName: string;
  grades: GradeDistribution;
  students: SubjectStudentOutcome[];
}

export interface SubjectWiseRow {
  key: string;
  displayNameEn: string;
  displayNameBn: string;
  codes: string[];
  classNames: string[];
  isGrouped: boolean;
  hasMultiplePapers: boolean;
  totalStudents: number;
  gradedCount: number;
  passedCount: number;
  failedCount: number;
  pendingCount: number;
  passRate: number; // % of graded students who passed (0 if gradedCount === 0)
  failRate: number; // % of graded students who failed (0 if gradedCount === 0)
  aPlusCount: number;
  aPlusRate: number;
  averagePct: number;
  averageMarks: number;
  fullMarksLabel: string;
  highestPct: number;
  highestMarks: number;
  highestStudentName: string;
  grades: GradeDistribution;
  classBreakdown: SubjectClassBreakdownRow[];
  students: SubjectStudentOutcome[];
}

export interface SubjectWiseSummary {
  scopeLabelEn: string;
  scopeLabelBn: string;
  totalUniqueStudents: number;
  totalSubjects: number;
  totalEvaluatedEntries: number;
  totalPassedEntries: number;
  totalFailedEntries: number;
  totalPendingEntries: number;
  overallPassRate: number;
  overallFailRate: number;
  totalAPlusEntries: number;
  overallAPlusRate: number;
  studentsAllPassed: number;
  studentsWithFail: number;
  studentsPending: number;
  studentOverallPassRate: number;
  studentOverallFailRate: number;
}

export interface ComputeSubjectWiseParams {
  students: Student[];
  subjects: Subject[];
  marks: MarksEntry[];
  academicClasses?: ClassInfo[];
  examId?: string;
  classFilter?: string; // 'all' or specific className
  sectionFilter?: string; // 'all' or section code
  shiftFilter?: string; // 'all' or shift
  groupFilter?: string; // 'all' or academic group
  mode?: SubjectAnalyticsMode; // 'combined' (default) | 'individual'
  getSubjectsForStudent?: (student: Student, classSubjects: Subject[]) => Subject[];
}

export interface SubjectWiseAnalyticsResult {
  rows: SubjectWiseRow[];
  summary: SubjectWiseSummary;
  availableSections: string[];
  availableShifts: string[];
  availableGroups: string[];
}

function createEmptyGrades(): GradeDistribution {
  return { 'A+': 0, A: 0, 'A-': 0, B: 0, C: 0, D: 0, F: 0 };
}

function stripParentheticalAndPaper(raw: string): string {
  return (raw || '')
    .trim()
    .replace(/\s*\([^)]*\)\s*$/g, '')
    .replace(/\s*(1st|1)\s*(&|and|\+)\s*(2nd|2)\s*(?:paper)?$/i, '')
    .replace(/\s*(১ম|1st)\s*(ও|&|\+)\s*(২য়|২য়|2nd)\s*(?:পত্র|paper)?$/i, '')
    .replace(/\s*(1st|2nd|i|ii|১ম|২য়|২য়)\s*(?:paper|পত্র)?$/i, '')
    .replace(/\s*paper\s*[-:]?\s*(1|2|i|ii)$/i, '')
    .trim();
}

/**
 * Normalizes equivalent subject names across classes for Whole-School rollups
 * (e.g., "General Mathematics" / "Mathematics" -> "math", "Bangla 1st & 2nd" -> "bangla").
 */
export function normalizeSchoolSubjectKey(
  rawEn: string,
  rawBn: string,
  isGrouped: boolean,
  mode: SubjectAnalyticsMode
): { key: string; nameEn: string; nameBn: string } {
  const cleanEnRaw = (rawEn || '').trim().replace(/\s*\([^)]*\)\s*$/g, '').trim();
  const cleanBnRaw = (rawBn || '').trim().replace(/\s*\([^)]*\)\s*$/g, '').trim();

  // In individual mode, keep 1st / 2nd paper distinct across classes!
  if (mode === 'individual') {
    const enPaper = cleanEnRaw.match(/(1st|2nd|i|ii)\s*(?:paper)?$/i);
    const bnPaper = cleanBnRaw.match(/(১ম|২য়|২য়)\s*(?:পত্র)?$/i);
    const paperNum =
      enPaper
        ? /2nd|ii/i.test(enPaper[1])
          ? 2
          : 1
        : bnPaper
        ? /২/.test(bnPaper[1])
          ? 2
          : 1
        : 0;
    const base = normalizeSchoolSubjectKey(cleanEnRaw, cleanBnRaw, false, 'combined');
    if (paperNum === 1) {
      return {
        key: `${base.key}__p1`,
        nameEn: `${base.nameEn} 1st Paper`,
        nameBn: `${base.nameBn} ১ম পত্র`,
      };
    }
    if (paperNum === 2) {
      return {
        key: `${base.key}__p2`,
        nameEn: `${base.nameEn} 2nd Paper`,
        nameBn: `${base.nameBn} ২য় পত্র`,
      };
    }
    return base;
  }

  const baseEn = stripParentheticalAndPaper(cleanEnRaw);
  const baseBn = stripParentheticalAndPaper(cleanBnRaw);
  const lowerEn = baseEn.toLowerCase().replace(/\s+/g, ' ');
  const lowerBn = baseBn.toLowerCase().replace(/\s+/g, ' ');

  if (/^(bangla|bengali|বাংলা)$/i.test(lowerEn) || /^বাংলা$/.test(lowerBn)) {
    return { key: 'bangla', nameEn: 'Bangla', nameBn: 'বাংলা' };
  }
  if (/^(english)$/i.test(lowerEn) || /^(ইংরেজি|ইংলিশ)$/.test(lowerBn)) {
    return { key: 'english', nameEn: 'English', nameBn: 'ইংরেজি' };
  }
  if (/^(general\s+)?math(ematics)?$/i.test(lowerEn) || /^(সাধারণ\s*)?গণিত$/.test(lowerBn)) {
    return { key: 'mathematics', nameEn: 'Mathematics', nameBn: 'গণিত' };
  }
  if (/^(ict|information\s*(&|and)\s*communication\s*technology)$/i.test(lowerEn) || /তথ্য ও যোগাযোগ/.test(lowerBn)) {
    return { key: 'ict', nameEn: 'ICT', nameBn: 'তথ্য ও যোগাযোগ প্রযুক্তি' };
  }
  if (/^(bangladesh\s*(&|and)\s*global\s*studies|bgs)$/i.test(lowerEn) || /বাংলাদেশ ও বিশ্ব/.test(lowerBn)) {
    return { key: 'bgs', nameEn: 'Bangladesh & Global Studies', nameBn: 'বাংলাদেশ ও বিশ্বপরিচয়' };
  }
  if (/^(islam|hindu|christian|buddhist|religion)/i.test(lowerEn) || /ধর্ম/.test(lowerBn)) {
    return { key: 'religion', nameEn: 'Religion & Moral Education', nameBn: 'ধর্ম ও নৈতিক শিক্ষা' };
  }
  if (/^(general\s+)?science$/i.test(lowerEn) || /^(সাধারণ\s*)?বিজ্ঞান$/.test(lowerBn)) {
    return { key: 'science', nameEn: 'Science', nameBn: 'বিজ্ঞান' };
  }
  if (/^physical\s+education/i.test(lowerEn) || /শারীরিক শিক্ষা/.test(lowerBn)) {
    return { key: 'physical_edu', nameEn: 'Physical Education & Health', nameBn: 'শারীরিক শিক্ষা ও স্বাস্থ্য' };
  }
  if (/^agriculture/i.test(lowerEn) || /কৃষিশিক্ষা|কৃষি শিক্ষা/.test(lowerBn)) {
    return { key: 'agriculture', nameEn: 'Agriculture Studies', nameBn: 'কৃষিশিক্ষা' };
  }
  if (/^home\s+science/i.test(lowerEn) || /গার্হস্থ্য/.test(lowerBn)) {
    return { key: 'home_science', nameEn: 'Home Science', nameBn: 'গার্হস্থ্য বিজ্ঞান' };
  }
  if (/^career\s+education/i.test(lowerEn) || /ক্যারিয়ার/.test(lowerBn)) {
    return { key: 'career_edu', nameEn: 'Career Education', nameBn: 'ক্যারিয়ার শিক্ষা' };
  }
  if (/^(arts?\s*(&|and)\s*crafts?|drawing)/i.test(lowerEn) || /চারু ও কারুকলা|চিত্রাংকন/.test(lowerBn)) {
    return { key: 'arts_crafts', nameEn: 'Arts & Crafts', nameBn: 'চারু ও কারুকলা' };
  }

  const fallbackKey = (lowerEn || lowerBn || 'unknown')
    .replace(/[^a-z0-9\u0980-\u09ff]+/gi, '_')
    .replace(/^_+|_+$/g, '');
  return {
    key: isGrouped ? `grp_${fallbackKey}` : fallbackKey,
    nameEn: baseEn || cleanEnRaw || baseBn || cleanBnRaw,
    nameBn: baseBn || cleanBnRaw || baseEn || cleanEnRaw,
  };
}

function round1(val: number): number {
  return Math.round(val * 10) / 10;
}

function formatFullMarksLabel(fullMarksSet: Set<number>): string {
  const sorted = Array.from(fullMarksSet).filter((n) => n > 0).sort((a, b) => a - b);
  if (sorted.length === 0) return '—';
  if (sorted.length === 1) return `${sorted[0]}`;
  return `${sorted[0]}–${sorted[sorted.length - 1]}`;
}

export function computeSubjectWiseAnalytics({
  students,
  subjects,
  marks,
  academicClasses,
  examId,
  classFilter = 'all',
  sectionFilter = 'all',
  shiftFilter = 'all',
  groupFilter = 'all',
  mode = 'combined',
  getSubjectsForStudent,
}: ComputeSubjectWiseParams): SubjectWiseAnalyticsResult {
  const activeStudents = students.filter((s) => s.status === 'active');

  // Filter pool by class first so dropdown options accurately reflect scope
  const classScopedStudents =
    classFilter === 'all'
      ? activeStudents
      : activeStudents.filter((s) => s.className === classFilter);

  const availableSections = Array.from(
    new Set(classScopedStudents.map((s) => normalizeSectionCode(s.section)).filter(Boolean))
  ).sort();
  const availableShifts = Array.from(
    new Set(classScopedStudents.map((s) => (s.shift || '').trim()).filter(Boolean))
  ).sort();
  const availableGroups = Array.from(
    new Set(
      classScopedStudents
        .map((s) => resolveEffectiveStudentGroup(s, academicClasses) || 'General')
        .filter(Boolean)
    )
  ).sort();

  const filteredStudents = classScopedStudents
    .filter((s) => {
      if (sectionFilter !== 'all' && normalizeSectionCode(s.section) !== normalizeSectionCode(sectionFilter)) {
        return false;
      }
      if (shiftFilter !== 'all' && normalizeShiftCode(s.shift) !== normalizeShiftCode(shiftFilter)) {
        return false;
      }
      if (groupFilter !== 'all') {
        const effGroup = resolveEffectiveStudentGroup(s, academicClasses) || 'General';
        if (normalizeAcademicGroup(effGroup) !== normalizeAcademicGroup(groupFilter)) {
          return false;
        }
      }
      return true;
    })
    .sort(compareStudentsByClassAndRoll);

  // Build fast lookup map for marks scoped to selected exam
  const markLookup = new Map<string, MarksEntry>();
  for (const m of marks) {
    if (examId && m.examId !== examId) continue;
    markLookup.set(`${m.studentId}::${m.subjectId}`, m);
  }

  // Group subjects by className for fast lookup
  const subjectsByClass = new Map<string, Subject[]>();
  for (const sub of subjects) {
    const arr = subjectsByClass.get(sub.className) || [];
    arr.push(sub);
    subjectsByClass.set(sub.className, arr);
  }

  const classOrderMap = new Map<string, number>();
  (academicClasses || []).forEach((cls, idx) => {
    classOrderMap.set(cls.name, typeof cls.order === 'number' ? cls.order : idx);
  });

  interface MutableBucket {
    key: string;
    displayNameEn: string;
    displayNameBn: string;
    codes: Set<string>;
    classNames: Set<string>;
    isGrouped: boolean;
    hasMultiplePapers: boolean;
    fullMarksSet: Set<number>;
    outcomes: SubjectStudentOutcome[];
    byClass: Map<string, { fullMarksSet: Set<number>; outcomes: SubjectStudentOutcome[] }>;
  }

  const buckets = new Map<string, MutableBucket>();
  const ensureBucket = (
    key: string,
    nameEn: string,
    nameBn: string,
    isGrouped: boolean
  ): MutableBucket => {
    let b = buckets.get(key);
    if (!b) {
      b = {
        key,
        displayNameEn: nameEn,
        displayNameBn: nameBn,
        codes: new Set(),
        classNames: new Set(),
        isGrouped,
        hasMultiplePapers: false,
        fullMarksSet: new Set(),
        outcomes: [],
        byClass: new Map(),
      };
      buckets.set(key, b);
    }
    return b;
  };

  let studentsAllPassed = 0;
  let studentsWithFail = 0;
  let studentsPending = 0;

  for (const std of filteredStudents) {
    const rawClassSubjects = subjectsByClass.get(std.className) || [];
    const studentSubjects = getSubjectsForStudent
      ? getSubjectsForStudent(std, rawClassSubjects)
      : getSubjectsForStudentProfile(std, rawClassSubjects, academicClasses);

    const effGroup = resolveEffectiveStudentGroup(std, academicClasses) || 'General';
    const isOptFn = (sub: Subject) => isStudentOptionalSubject(std, sub);

    let studentGradedSubjects = 0;
    let studentCompulsoryFailed = 0;

    const recordOutcome = (
      bucketKey: string,
      nameEn: string,
      nameBn: string,
      codes: string[],
      outcome: SubjectStudentOutcome
    ) => {
      const b = ensureBucket(bucketKey, nameEn, nameBn, outcome.isGrouped);
      codes.forEach((c) => {
        if (c) b.codes.add(c);
      });
      b.classNames.add(std.className);
      if (outcome.isGrouped) {
        b.isGrouped = true;
        b.hasMultiplePapers = true;
      }
      if (outcome.fullMarks > 0) b.fullMarksSet.add(outcome.fullMarks);
      b.outcomes.push(outcome);

      let clsEntry = b.byClass.get(std.className);
      if (!clsEntry) {
        clsEntry = { fullMarksSet: new Set(), outcomes: [] };
        b.byClass.set(std.className, clsEntry);
      }
      if (outcome.fullMarks > 0) clsEntry.fullMarksSet.add(outcome.fullMarks);
      clsEntry.outcomes.push(outcome);

      if (outcome.status !== 'pending') {
        studentGradedSubjects++;
        if (outcome.status === 'failed' && !outcome.isOptional) {
          studentCompulsoryFailed++;
        }
      }
    };

    if (mode === 'combined') {
      const { bucketMap, subToBucketKey } = pairMultiPaperSubjects(studentSubjects, isOptFn);
      const consumedIds = new Set<string>();

      for (const sub of studentSubjects) {
        if (consumedIds.has(sub.id)) continue;
        const pKey = subToBucketKey.get(sub.id);
        const pairBucket = pKey ? bucketMap.get(pKey) : undefined;

        if (pairBucket && pairBucket.entries.length === 2) {
          const sortedPapers = [...pairBucket.entries].sort((a, b) => a.order - b.order);
          sortedPapers.forEach((p) => consumedIds.add(p.sub.id));

          let combinedTotal = 0;
          let combinedFull = 0;
          let anyMark = false;
          let hasPaperComponentFail = false;
          const paperDetails: PaperMarkDetail[] = [];

          for (const { sub: pSub, order } of sortedPapers) {
            const m = markLookup.get(`${std.id}::${pSub.id}`);
            const bd = m ? getMarksheetRowBreakdown(m, pSub) : undefined;
            const ev = m ? evaluateSubjectMark(m, pSub) : undefined;
            const pFull = bd ? bd.fullMarks : pSub.fullMarks || 100;
            const pObt = bd ? bd.total : 0;
            combinedFull += pFull;
            if (m && bd) {
              anyMark = true;
              combinedTotal += pObt;
              if (ev && ev.componentChecks.length > 1 && ev.failedComponents.length > 0) {
                hasPaperComponentFail = true;
              }
            }
            paperDetails.push({
              subjectId: pSub.id,
              subjectCode: pSub.code || '',
              labelEn: `${pairBucket.info.baseLabelEn} ${order === 1 ? '1st' : '2nd'}`,
              labelBn: `${pairBucket.info.baseLabelBn} ${order === 1 ? '১ম' : '২য়'}`,
              obtained: pObt,
              fullMarks: pFull,
              hasMark: Boolean(m && bd),
            });
          }

          const gradeInfo = anyMark
            ? hasPaperComponentFail
              ? { grade: 'F' as const, gpa: 0.0 }
              : calculateSubjectGrade(combinedTotal, combinedFull || 200)
            : null;
          const pct = combinedFull > 0 && anyMark ? round1((combinedTotal / combinedFull) * 100) : 0;
          const status: SubjectResultStatus = !anyMark
            ? 'pending'
            : hasPaperComponentFail || gradeInfo?.grade === 'F'
            ? 'failed'
            : 'passed';

          const norm = normalizeSchoolSubjectKey(
            pairBucket.info.baseLabelEn,
            pairBucket.info.baseLabelBn,
            true,
            mode
          );
          const finalKey = classFilter === 'all' ? norm.key : `grp_${norm.key}`;
          recordOutcome(
            finalKey,
            norm.nameEn,
            norm.nameBn,
            sortedPapers.map((p) => p.sub.code || ''),
            {
              student: std,
              className: std.className,
              section: std.section || '',
              shift: std.shift || '',
              group: effGroup,
              status,
              obtained: combinedTotal,
              fullMarks: combinedFull,
              percentage: pct,
              grade: gradeInfo ? gradeInfo.grade : '—',
              gpa: gradeInfo ? gradeInfo.gpa : 0,
              isOptional: pairBucket.isOpt,
              isGrouped: true,
              papers: paperDetails,
            }
          );
          continue;
        }

        consumedIds.add(sub.id);
        const m = markLookup.get(`${std.id}::${sub.id}`);
        const bd = m ? getMarksheetRowBreakdown(m, sub) : undefined;
        const fullMarks = bd ? bd.fullMarks : sub.fullMarks || 100;
        const obtained = bd ? bd.total : 0;
        const hasMark = Boolean(m && bd);
        const ev = m ? evaluateSubjectMark(m, sub) : undefined;
        const pct = fullMarks > 0 && hasMark ? round1((obtained / fullMarks) * 100) : 0;
        const gradeStr = ev ? ev.grade : '—';
        const gpaVal = ev ? ev.gpa : 0;
        const status: SubjectResultStatus = !hasMark
          ? 'pending'
          : !ev?.isPassed || gradeStr === 'F'
          ? 'failed'
          : 'passed';

        const norm = normalizeSchoolSubjectKey(sub.nameEn, sub.nameBn, false, mode);
        const finalKey = classFilter === 'all' ? norm.key : sub.id;
        recordOutcome(finalKey, classFilter === 'all' ? norm.nameEn : sub.nameEn || norm.nameEn, classFilter === 'all' ? norm.nameBn : sub.nameBn || norm.nameBn, [sub.code || ''], {
          student: std,
          className: std.className,
          section: std.section || '',
          shift: std.shift || '',
          group: effGroup,
          status,
          obtained,
          fullMarks,
          percentage: pct,
          grade: gradeStr,
          gpa: gpaVal,
          isOptional: isOptFn(sub),
          isGrouped: false,
          papers: [
            {
              subjectId: sub.id,
              subjectCode: sub.code || '',
              labelEn: sub.nameEn,
              labelBn: sub.nameBn,
              obtained,
              fullMarks,
              hasMark,
            },
          ],
        });
      }
    } else {
      // Individual paper mode
      for (const sub of studentSubjects) {
        const m = markLookup.get(`${std.id}::${sub.id}`);
        const bd = m ? getMarksheetRowBreakdown(m, sub) : undefined;
        const fullMarks = bd ? bd.fullMarks : sub.fullMarks || 100;
        const obtained = bd ? bd.total : 0;
        const hasMark = Boolean(m && bd);
        const ev = m ? evaluateSubjectMark(m, sub) : undefined;
        const pct = fullMarks > 0 && hasMark ? round1((obtained / fullMarks) * 100) : 0;
        const gradeStr = ev ? ev.grade : '—';
        const gpaVal = ev ? ev.gpa : 0;
        const status: SubjectResultStatus = !hasMark
          ? 'pending'
          : !ev?.isPassed || gradeStr === 'F'
          ? 'failed'
          : 'passed';

        const norm = normalizeSchoolSubjectKey(sub.nameEn, sub.nameBn, false, mode);
        const finalKey = classFilter === 'all' ? norm.key : sub.id;
        recordOutcome(
          finalKey,
          classFilter === 'all' ? norm.nameEn : sub.nameEn || norm.nameEn,
          classFilter === 'all' ? norm.nameBn : sub.nameBn || norm.nameBn,
          [sub.code || ''],
          {
            student: std,
            className: std.className,
            section: std.section || '',
            shift: std.shift || '',
            group: effGroup,
            status,
            obtained,
            fullMarks,
            percentage: pct,
            grade: gradeStr,
            gpa: gpaVal,
            isOptional: isOptFn(sub),
            isGrouped: false,
            papers: [
              {
                subjectId: sub.id,
                subjectCode: sub.code || '',
                labelEn: sub.nameEn,
                labelBn: sub.nameBn,
                obtained,
                fullMarks,
                hasMark,
              },
            ],
          }
        );
      }
    }

    if (studentGradedSubjects === 0) {
      studentsPending++;
    } else if (studentCompulsoryFailed > 0) {
      studentsWithFail++;
    } else {
      studentsAllPassed++;
    }
  }

  const summarizeOutcomes = (
    outcomes: SubjectStudentOutcome[],
    fullMarksSet: Set<number>
  ) => {
    const grades = createEmptyGrades();
    let passedCount = 0;
    let failedCount = 0;
    let pendingCount = 0;
    let sumPct = 0;
    let sumMarks = 0;
    let highestPct = 0;
    let highestMarks = 0;
    let highestStudentName = '';

    for (const o of outcomes) {
      if (o.status === 'pending') {
        pendingCount++;
        continue;
      }
      if (o.status === 'passed') passedCount++;
      else failedCount++;

      const gKey = o.grade as keyof GradeDistribution;
      if (gKey in grades) grades[gKey]++;

      sumPct += o.percentage;
      sumMarks += o.obtained;
      if (
        o.percentage > highestPct ||
        (o.percentage === highestPct && o.obtained > highestMarks)
      ) {
        highestPct = o.percentage;
        highestMarks = o.obtained;
        highestStudentName = o.student.nameEn || o.student.nameBn;
      }
    }

    const gradedCount = passedCount + failedCount;
    return {
      totalStudents: outcomes.length,
      gradedCount,
      passedCount,
      failedCount,
      pendingCount,
      passRate: gradedCount > 0 ? round1((passedCount / gradedCount) * 100) : 0,
      failRate: gradedCount > 0 ? round1((failedCount / gradedCount) * 100) : 0,
      aPlusCount: grades['A+'],
      aPlusRate: gradedCount > 0 ? round1((grades['A+'] / gradedCount) * 100) : 0,
      averagePct: gradedCount > 0 ? round1(sumPct / gradedCount) : 0,
      averageMarks: gradedCount > 0 ? round1(sumMarks / gradedCount) : 0,
      fullMarksLabel: formatFullMarksLabel(fullMarksSet),
      highestPct: gradedCount > 0 ? highestPct : 0,
      highestMarks: gradedCount > 0 ? highestMarks : 0,
      highestStudentName,
      grades,
    };
  };

  let totalEvaluatedEntries = 0;
  let totalPassedEntries = 0;
  let totalFailedEntries = 0;
  let totalPendingEntries = 0;
  let totalAPlusEntries = 0;

  const rows: SubjectWiseRow[] = Array.from(buckets.values()).map((b) => {
    const stats = summarizeOutcomes(b.outcomes, b.fullMarksSet);
    totalEvaluatedEntries += stats.gradedCount;
    totalPassedEntries += stats.passedCount;
    totalFailedEntries += stats.failedCount;
    totalPendingEntries += stats.pendingCount;
    totalAPlusEntries += stats.aPlusCount;

    const classBreakdown: SubjectClassBreakdownRow[] = Array.from(b.byClass.entries())
      .map(([clsName, entry]) => {
        const cs = summarizeOutcomes(entry.outcomes, entry.fullMarksSet);
        return {
          className: clsName,
          totalStudents: cs.totalStudents,
          gradedCount: cs.gradedCount,
          passedCount: cs.passedCount,
          failedCount: cs.failedCount,
          pendingCount: cs.pendingCount,
          passRate: cs.passRate,
          failRate: cs.failRate,
          averagePct: cs.averagePct,
          averageMarks: cs.averageMarks,
          fullMarksLabel: cs.fullMarksLabel,
          highestPct: cs.highestPct,
          highestMarks: cs.highestMarks,
          highestStudentName: cs.highestStudentName,
          grades: cs.grades,
          students: entry.outcomes,
        };
      })
      .sort((x, y) => {
        const ox = classOrderMap.get(x.className) ?? 999;
        const oy = classOrderMap.get(y.className) ?? 999;
        if (ox !== oy) return ox - oy;
        return x.className.localeCompare(y.className);
      });

    return {
      key: b.key,
      displayNameEn: b.displayNameEn,
      displayNameBn: b.displayNameBn,
      codes: Array.from(b.codes).sort(),
      classNames: classBreakdown.map((c) => c.className),
      isGrouped: b.isGrouped,
      hasMultiplePapers: b.hasMultiplePapers,
      ...stats,
      classBreakdown,
      students: b.outcomes,
    };
  });

  // Default order: subjects with marks first (sorted by name), then pending subjects
  rows.sort((a, b) => {
    if ((a.gradedCount > 0) !== (b.gradedCount > 0)) {
      return a.gradedCount > 0 ? -1 : 1;
    }
    return a.displayNameEn.localeCompare(b.displayNameEn);
  });

  const gradedStudentsTotal = studentsAllPassed + studentsWithFail;

  return {
    rows,
    summary: {
      scopeLabelEn: classFilter === 'all' ? 'Whole School (All Classes)' : classFilter,
      scopeLabelBn: classFilter === 'all' ? 'পুরো স্কুল (সকল শ্রেণি)' : classFilter,
      totalUniqueStudents: filteredStudents.length,
      totalSubjects: rows.length,
      totalEvaluatedEntries,
      totalPassedEntries,
      totalFailedEntries,
      totalPendingEntries,
      overallPassRate:
        totalEvaluatedEntries > 0 ? round1((totalPassedEntries / totalEvaluatedEntries) * 100) : 0,
      overallFailRate:
        totalEvaluatedEntries > 0 ? round1((totalFailedEntries / totalEvaluatedEntries) * 100) : 0,
      totalAPlusEntries,
      overallAPlusRate:
        totalEvaluatedEntries > 0 ? round1((totalAPlusEntries / totalEvaluatedEntries) * 100) : 0,
      studentsAllPassed,
      studentsWithFail,
      studentsPending,
      studentOverallPassRate:
        gradedStudentsTotal > 0 ? round1((studentsAllPassed / gradedStudentsTotal) * 100) : 0,
      studentOverallFailRate:
        gradedStudentsTotal > 0 ? round1((studentsWithFail / gradedStudentsTotal) * 100) : 0,
    },
    availableSections,
    availableShifts,
    availableGroups,
  };
}

function escapeHtml(val: string | number | undefined | null): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function csvCell(val: string | number | undefined | null): string {
  const s = String(val ?? '');
  if (/[",\n\r]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function buildSubjectWiseCsv(
  rows: SubjectWiseRow[],
  language: 'bn' | 'en',
  includeClassBreakdown = false
): string {
  const headers = [
    language === 'bn' ? 'বিষয় (English)' : 'Subject (English)',
    language === 'bn' ? 'বিষয় (বাংলা)' : 'Subject (Bangla)',
    language === 'bn' ? 'শ্রেণি' : 'Class',
    language === 'bn' ? 'মোট শিক্ষার্থী' : 'Total Students',
    language === 'bn' ? 'পরীক্ষার্থী (এন্ট্রি)' : 'Graded',
    language === 'bn' ? 'পাস সংখ্যা' : 'Passed Count',
    language === 'bn' ? 'পাসের হার (%)' : 'Pass %',
    language === 'bn' ? 'ফেল সংখ্যা' : 'Failed Count',
    language === 'bn' ? 'ফেলের হার (%)' : 'Fail %',
    language === 'bn' ? 'বাকি / অনুপস্থিত' : 'Pending',
    language === 'bn' ? 'গড় (%)' : 'Avg %',
    language === 'bn' ? 'সর্বোচ্চ (%)' : 'Highest %',
    'A+',
    'A',
    'A-',
    'B',
    'C',
    'D',
    'F',
  ];

  const lines: string[] = [headers.map(csvCell).join(',')];
  for (const r of rows) {
    lines.push(
      [
        r.displayNameEn,
        r.displayNameBn,
        r.classNames.length > 1 ? `All (${r.classNames.length} classes)` : r.classNames[0] || '',
        r.totalStudents,
        r.gradedCount,
        r.passedCount,
        `${r.passRate}%`,
        r.failedCount,
        `${r.failRate}%`,
        r.pendingCount,
        `${r.averagePct}%`,
        `${r.highestPct}%`,
        r.grades['A+'],
        r.grades.A,
        r.grades['A-'],
        r.grades.B,
        r.grades.C,
        r.grades.D,
        r.grades.F,
      ]
        .map(csvCell)
        .join(',')
    );

    if (includeClassBreakdown && r.classBreakdown.length > 1) {
      for (const c of r.classBreakdown) {
        lines.push(
          [
            `  ↳ ${r.displayNameEn}`,
            `  ↳ ${r.displayNameBn}`,
            c.className,
            c.totalStudents,
            c.gradedCount,
            c.passedCount,
            `${c.passRate}%`,
            c.failedCount,
            `${c.failRate}%`,
            c.pendingCount,
            `${c.averagePct}%`,
            `${c.highestPct}%`,
            c.grades['A+'],
            c.grades.A,
            c.grades['A-'],
            c.grades.B,
            c.grades.C,
            c.grades.D,
            c.grades.F,
          ]
            .map(csvCell)
            .join(',')
        );
      }
    }
  }
  return `\uFEFF${lines.join('\r\n')}`;
}

export interface BuildSubjectWisePrintParams {
  school: SchoolProfile;
  defaultLogoUrl: string;
  exam?: Exam | null;
  analytics: SubjectWiseAnalyticsResult;
  rows: SubjectWiseRow[];
  language: 'bn' | 'en';
  mode: SubjectAnalyticsMode;
  filtersSummary: string;
  includeClassBreakdown?: boolean;
}

export function buildSubjectWisePrintHtml({
  school,
  defaultLogoUrl,
  exam,
  analytics,
  rows,
  language,
  mode,
  filtersSummary,
  includeClassBreakdown = false,
}: BuildSubjectWisePrintParams): string {
  const isBn = language === 'bn';
  const s = analytics.summary;
  const schoolName = isBn ? school.nameBn || school.nameEn : school.nameEn || school.nameBn;
  const examName = exam ? (isBn ? exam.nameBn || exam.nameEn : exam.nameEn || exam.nameBn) : '—';
  const scopeTitle = isBn ? s.scopeLabelBn : s.scopeLabelEn;
  const logoSrc = escapeHtml(school.logoUrl || defaultLogoUrl);
  const modeLabel =
    mode === 'combined'
      ? isBn
        ? 'যৌথ বিষয় (মার্কশিট নিয়ম: ১ম+২য় পত্র একত্রে)'
        : 'Combined Subjects (Marksheet Rule)'
      : isBn
      ? 'আলাদা পত্র (১ম ও ২য় পত্র আলাদা)'
      : 'Individual Papers (1st & 2nd Separate)';

  const bodyRows = rows
    .map((r, idx) => {
      const subName = isBn
        ? `${escapeHtml(r.displayNameBn)}${r.displayNameEn && r.displayNameEn !== r.displayNameBn ? ` <span style="color:#64748b;font-size:9px;">(${escapeHtml(r.displayNameEn)})</span>` : ''}`
        : escapeHtml(r.displayNameEn);
      const breakdownRows =
        includeClassBreakdown && r.classBreakdown.length > 1
          ? r.classBreakdown
              .map(
                (c) => `<tr class="sub-row">
                  <td></td>
                  <td style="text-align:left;padding-left:18px;color:#334155;">↳ ${escapeHtml(c.className)}</td>
                  <td>${c.totalStudents}</td>
                  <td>${c.gradedCount}</td>
                  <td class="pass">${c.passedCount} (${c.passRate}%)</td>
                  <td class="fail">${c.failedCount} (${c.failRate}%)</td>
                  <td>${c.pendingCount}</td>
                  <td>${c.averagePct}%</td>
                  <td>${c.highestPct}%</td>
                  <td>${c.grades['A+']}</td>
                  <td>${c.grades.A}</td>
                  <td>${c.grades['A-']}</td>
                  <td>${c.grades.B}</td>
                  <td>${c.grades.C}</td>
                  <td>${c.grades.D}</td>
                  <td class="fail">${c.grades.F}</td>
                </tr>`
              )
              .join('')
          : '';
      return `<tr>
        <td>${idx + 1}</td>
        <td style="text-align:left;font-weight:700;">${subName}${r.hasMultiplePapers ? ' <span style="font-size:8.5px;color:#4f46e5;">[1st+2nd]</span>' : ''}</td>
        <td>${r.totalStudents}</td>
        <td>${r.gradedCount}</td>
        <td class="pass"><strong>${r.passedCount}</strong> (${r.passRate}%)</td>
        <td class="fail"><strong>${r.failedCount}</strong> (${r.failRate}%)</td>
        <td>${r.pendingCount}</td>
        <td>${r.gradedCount > 0 ? `${r.averagePct}%` : '—'}</td>
        <td>${r.gradedCount > 0 ? `${r.highestPct}%` : '—'}</td>
        <td>${r.grades['A+']}</td>
        <td>${r.grades.A}</td>
        <td>${r.grades['A-']}</td>
        <td>${r.grades.B}</td>
        <td>${r.grades.C}</td>
        <td>${r.grades.D}</td>
        <td class="fail">${r.grades.F}</td>
      </tr>${breakdownRows}`;
    })
    .join('');

  return `<!DOCTYPE html>
<html lang="${isBn ? 'bn' : 'en'}">
<head>
  <meta charset="UTF-8" />
  <title>${escapeHtml(isBn ? 'বিষয় ভিত্তিক ফলাফল' : 'Subject-wise Result Analysis')} - ${escapeHtml(examName)}</title>
  <style>
    @page { size: A4 landscape; margin: 10mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { font-family: system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans Bengali', sans-serif; color: #0f172a; margin: 0; padding: 12px; background: #fff; font-size: 10.5px; }
    .print-bar { display: flex; justify-content: space-between; align-items: center; margin-bottom: 10px; padding: 8px 12px; border: 1px solid #cbd5e1; border-radius: 8px; background: #f8fafc; }
    .btn { padding: 7px 14px; background: #2563eb; color: #fff; border: none; border-radius: 6px; font-weight: 700; cursor: pointer; font-size: 11px; }
    .head { display: flex; align-items: center; justify-content: center; gap: 12px; border-bottom: 2px solid #0f172a; padding-bottom: 8px; margin-bottom: 10px; text-align: center; }
    .head img { width: 48px; height: 48px; object-fit: contain; }
    .head h1 { margin: 0; font-size: 18px; font-weight: 800; }
    .head p { margin: 2px 0 0; font-size: 10.5px; color: #334155; }
    .kpis { display: grid; grid-template-columns: repeat(6, 1fr); gap: 8px; margin-bottom: 10px; }
    .kpi { border: 1px solid #cbd5e1; border-radius: 6px; padding: 6px 8px; background: #f8fafc; text-align: center; }
    .kpi .lbl { font-size: 9px; color: #475569; font-weight: 700; }
    .kpi .val { font-size: 14px; font-weight: 800; margin-top: 2px; font-variant-numeric: tabular-nums; }
    table { width: 100%; border-collapse: collapse; font-size: 9.8px; }
    th, td { border: 1px solid #64748b; padding: 4px 5px; text-align: center; font-variant-numeric: tabular-nums; }
    th { background: #e2e8f0; font-weight: 800; font-size: 9.2px; }
    .sub-row td { background: #f8fafc; font-size: 9px; }
    .pass { color: #047857; }
    .fail { color: #be123c; }
    .sigs { display: grid; grid-template-columns: repeat(3, 1fr); gap: 28px; margin-top: 32px; text-align: center; font-size: 10px; }
    .sig-line { border-top: 1px solid #334155; padding-top: 4px; font-weight: 700; }
    @media print {
      body { padding: 0; }
      .print-bar { display: none !important; }
    }
  </style>
</head>
<body>
  <div class="print-bar">
    <strong>${escapeHtml(isBn ? 'বিষয় ভিত্তিক ফলাফল বিশ্লেষণ' : 'Subject-wise Result Analysis')}</strong>
    <button class="btn" onclick="window.print()">${escapeHtml(isBn ? 'প্রিন্ট / PDF সেভ করুন' : 'Print / Save as PDF')}</button>
  </div>
  <div class="head">
    <img src="${logoSrc}" alt="Logo" />
    <div>
      <h1>${escapeHtml(schoolName)}</h1>
      <p><strong>${escapeHtml(isBn ? 'বিষয় ভিত্তিক ফলাফল ও পাসের হার প্রতিবেদন' : 'Subject-wise Result & Pass/Fail Report')}</strong> • ${escapeHtml(examName)} • ${escapeHtml(scopeTitle)}</p>
      <p>${escapeHtml(modeLabel)}${filtersSummary ? ` • ${escapeHtml(filtersSummary)}` : ''}</p>
    </div>
  </div>
  <div class="kpis">
    <div class="kpi"><div class="lbl">${isBn ? 'মোট বিষয়' : 'Subjects'}</div><div class="val">${s.totalSubjects}</div></div>
    <div class="kpi"><div class="lbl">${isBn ? 'মোট শিক্ষার্থী' : 'Students'}</div><div class="val">${s.totalUniqueStudents}</div></div>
    <div class="kpi"><div class="lbl">${isBn ? 'মূল্যায়িত এন্ট্রি' : 'Graded Entries'}</div><div class="val">${s.totalEvaluatedEntries}</div></div>
    <div class="kpi"><div class="lbl">${isBn ? 'মোট পাস' : 'Total Passed'}</div><div class="val pass">${s.totalPassedEntries} (${s.overallPassRate}%)</div></div>
    <div class="kpi"><div class="lbl">${isBn ? 'মোট ফেল' : 'Total Failed'}</div><div class="val fail">${s.totalFailedEntries} (${s.overallFailRate}%)</div></div>
    <div class="kpi"><div class="lbl">${isBn ? 'মোট A+' : 'Total A+'}</div><div class="val" style="color:#4338ca;">${s.totalAPlusEntries} (${s.overallAPlusRate}%)</div></div>
  </div>
  <table>
    <thead>
      <tr>
        <th style="width:28px;">#</th>
        <th style="text-align:left;">${isBn ? 'বিষয়' : 'Subject'}</th>
        <th>${isBn ? 'মোট' : 'Total'}</th>
        <th>${isBn ? 'পরীক্ষার্থী' : 'Graded'}</th>
        <th>${isBn ? 'পাস (সংখ্যা ও %)' : 'Passed (# & %)'}</th>
        <th>${isBn ? 'ফেল (সংখ্যা ও %)' : 'Failed (# & %)'}</th>
        <th>${isBn ? 'বাকি' : 'Pending'}</th>
        <th>${isBn ? 'গড় %' : 'Avg %'}</th>
        <th>${isBn ? 'সর্বোচ্চ' : 'High %'}</th>
        <th>A+</th>
        <th>A</th>
        <th>A-</th>
        <th>B</th>
        <th>C</th>
        <th>D</th>
        <th>F</th>
      </tr>
    </thead>
    <tbody>
      ${bodyRows || `<tr><td colspan="16" style="padding:16px;color:#64748b;">${isBn ? 'কোনো তথ্য পাওয়া যায়নি' : 'No data available'}</td></tr>`}
    </tbody>
  </table>
  <div class="sigs">
    <div><div class="sig-line">${isBn ? 'প্রস্তুতকারী' : 'Prepared By'}</div></div>
    <div><div class="sig-line">${isBn ? 'পরীক্ষা নিয়ন্ত্রক' : 'Controller of Examinations'}</div></div>
    <div><div class="sig-line">${isBn ? 'প্রধান শিক্ষক / অধ্যক্ষ' : 'Principal / Headmaster'}</div></div>
  </div>
</body>
</html>`;
}
