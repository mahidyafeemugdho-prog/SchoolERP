export interface GradeInfo {
  grade: 'A+' | 'A' | 'A-' | 'B' | 'C' | 'D' | 'F';
  gpa: number;
  remarksEn: string;
  remarksBn: string;
}

export interface SubjectComponentPassConfig {
  fullMarks?: number;
  passMarks?: number;
  writtenMarks?: number;
  mcqMarks?: number;
  practicalMarks?: number;
  writtenPassMarks?: number;
  mcqPassMarks?: number;
  practicalPassMarks?: number;
}

export interface ComponentPassCheck {
  key: 'written' | 'mcq' | 'practical';
  labelEn: string;
  labelBn: string;
  max: number;
  passMark: number;
  obtained: number;
  passed: boolean;
}

export interface EvaluatedSubjectMark extends GradeInfo {
  total: number;
  fullMarks: number;
  totalPassMark: number;
  totalPassed: boolean;
  componentChecks: ComponentPassCheck[];
  failedComponents: ComponentPassCheck[];
  isPassed: boolean;
  failReasonEn?: string;
  failReasonBn?: string;
}

/**
 * Computes the NCTB-standard 33% minimum pass mark for a single component
 * (CQ / MCQ / Practical).
 * Examples: 100 -> 33, 70 -> 23, 50 -> 17, 30 -> 10, 25 -> 8, 20 -> 7, 15 -> 5.
 */
export function calculateComponentPassMark(maxMarks: number): number {
  const numeric = Number(maxMarks);
  if (!Number.isFinite(numeric) || numeric <= 0) return 0;
  return Math.max(1, Math.round(numeric * 0.33));
}

/**
 * Resolves effective pass marks for each active component (CQ, MCQ, Practical)
 * of a subject, honoring explicit custom overrides if provided or defaulting to 33%.
 */
export function getSubjectComponentPassMarks(
  subject?: SubjectComponentPassConfig | null
): {
  writtenPass: number;
  mcqPass: number;
  practicalPass: number;
  totalPass: number;
} {
  const full = Number(subject?.fullMarks) > 0 ? Number(subject?.fullMarks) : 100;
  const writtenMax = Number(subject?.writtenMarks) > 0 ? Number(subject?.writtenMarks) : 0;
  const mcqMax = Number(subject?.mcqMarks) > 0 ? Number(subject?.mcqMarks) : 0;
  const practicalMax = Number(subject?.practicalMarks) > 0 ? Number(subject?.practicalMarks) : 0;

  const resolveOverride = (customVal: number | undefined, maxVal: number): number => {
    if (maxVal <= 0) return 0;
    if (typeof customVal === 'number' && Number.isFinite(customVal) && customVal > 0) {
      return Math.min(maxVal, customVal);
    }
    return calculateComponentPassMark(maxVal);
  };

  const totalPass =
    typeof subject?.passMarks === 'number' && Number.isFinite(subject.passMarks) && subject.passMarks > 0
      ? Math.min(full, subject.passMarks)
      : calculateComponentPassMark(full);

  return {
    writtenPass: resolveOverride(subject?.writtenPassMarks, writtenMax),
    mcqPass: resolveOverride(subject?.mcqPassMarks, mcqMax),
    practicalPass: resolveOverride(subject?.practicalPassMarks, practicalMax),
    totalPass,
  };
}

/**
 * Evaluates a student's mark in a subject with strictly separate pass rules
 * for every active component (Written/CQ, MCQ, Practical) at 33% (or custom override),
 * as well as the overall total mark.
 * If ANY active component fails (e.g., CQ 40/70 pass, MCQ 7/30 fail), the subject
 * result is strictly F (GPA 0.00, isPassed: false).
 */
export function evaluateSubjectMark(
  mark: {
    written?: number;
    writtenCQ?: number;
    mcq?: number;
    practical?: number;
    total?: number;
    totalMarks?: number;
  },
  subject?: SubjectComponentPassConfig | null
): EvaluatedSubjectMark {
  const written = Number(mark.written ?? mark.writtenCQ ?? 0) || 0;
  const mcq = Number(mark.mcq ?? 0) || 0;
  const practical = Number(mark.practical ?? 0) || 0;
  const computedTotal = written + mcq + practical;

  const rawStoredTotal = mark.total ?? mark.totalMarks;
  const parsedStoredTotal = rawStoredTotal !== undefined ? Number(rawStoredTotal) : NaN;
  const total =
    computedTotal > 0
      ? computedTotal
      : Number.isFinite(parsedStoredTotal) && parsedStoredTotal > 0
      ? parsedStoredTotal
      : 0;

  const fullMarks = Number(subject?.fullMarks) > 0 ? Number(subject?.fullMarks) : 100;
  const { writtenPass, mcqPass, practicalPass, totalPass } = getSubjectComponentPassMarks(subject);

  const componentChecks: ComponentPassCheck[] = [];
  const writtenMax = Number(subject?.writtenMarks) > 0 ? Number(subject?.writtenMarks) : 0;
  const mcqMax = Number(subject?.mcqMarks) > 0 ? Number(subject?.mcqMarks) : 0;
  const practicalMax = Number(subject?.practicalMarks) > 0 ? Number(subject?.practicalMarks) : 0;

  if (writtenMax > 0) {
    componentChecks.push({
      key: 'written',
      labelEn: 'CQ',
      labelBn: 'CQ',
      max: writtenMax,
      passMark: writtenPass,
      obtained: written,
      passed: written >= writtenPass,
    });
  }
  if (mcqMax > 0) {
    componentChecks.push({
      key: 'mcq',
      labelEn: 'MCQ',
      labelBn: 'MCQ',
      max: mcqMax,
      passMark: mcqPass,
      obtained: mcq,
      passed: mcq >= mcqPass,
    });
  }
  if (practicalMax > 0) {
    componentChecks.push({
      key: 'practical',
      labelEn: 'Practical',
      labelBn: 'ব্যবহারিক',
      max: practicalMax,
      passMark: practicalPass,
      obtained: practical,
      passed: practical >= practicalPass,
    });
  }

  const failedComponents = componentChecks.filter((c) => !c.passed);
  const totalGradeInfo = calculateSubjectGrade(total, fullMarks);
  const totalPassed = totalGradeInfo.grade !== 'F' && total >= totalPass;

  if (failedComponents.length > 0) {
    const reasonPartsEn = failedComponents.map((c) => `${c.labelEn} (${c.obtained}/${c.passMark})`);
    const reasonPartsBn = failedComponents.map((c) => `${c.labelBn} (${c.obtained}/${c.passMark})`);
    return {
      grade: 'F',
      gpa: 0.0,
      remarksEn: 'Fail',
      remarksBn: 'অনুত্তীর্ণ',
      total,
      fullMarks,
      totalPassMark: totalPass,
      totalPassed,
      componentChecks,
      failedComponents,
      isPassed: false,
      failReasonEn: `Failed in ${reasonPartsEn.join(', ')}`,
      failReasonBn: `${reasonPartsBn.join(', ')}-তে ফেল`,
    };
  }

  if (!totalPassed) {
    return {
      grade: 'F',
      gpa: 0.0,
      remarksEn: 'Fail',
      remarksBn: 'অনুত্তীর্ণ',
      total,
      fullMarks,
      totalPassMark: totalPass,
      totalPassed: false,
      componentChecks,
      failedComponents: [],
      isPassed: false,
      failReasonEn: `Total below pass mark (${total}/${totalPass})`,
      failReasonBn: `মোট নম্বর কম (${total}/${totalPass})`,
    };
  }

  return {
    ...totalGradeInfo,
    total,
    fullMarks,
    totalPassMark: totalPass,
    totalPassed: true,
    componentChecks,
    failedComponents: [],
    isPassed: true,
  };
}

export function calculateSubjectGrade(marks: number, fullMarks: number = 100): GradeInfo {
  // Normalize to 100 scale
  const percentage = fullMarks > 0 ? (marks / fullMarks) * 100 : marks;
  if (percentage >= 80) {
    return { grade: 'A+', gpa: 5.0, remarksEn: 'Outstanding', remarksBn: 'অসাধারণ' };
  } else if (percentage >= 70) {
    return { grade: 'A', gpa: 4.0, remarksEn: 'Excellent', remarksBn: 'খুব ভালো' };
  } else if (percentage >= 60) {
    return { grade: 'A-', gpa: 3.5, remarksEn: 'Very Good', remarksBn: 'উত্তম' };
  } else if (percentage >= 50) {
    return { grade: 'B', gpa: 3.0, remarksEn: 'Good', remarksBn: 'ভালো' };
  } else if (percentage >= 40) {
    return { grade: 'C', gpa: 2.0, remarksEn: 'Satisfactory', remarksBn: 'সন্তোষজনক' };
  } else if (percentage >= 33) {
    return { grade: 'D', gpa: 1.0, remarksEn: 'Pass', remarksBn: 'উত্তীর্ণ' };
  } else {
    return { grade: 'F', gpa: 0.0, remarksEn: 'Fail', remarksBn: 'অনুত্তীর্ণ' };
  }
}

export function getGradeFromGPA(gpa: number): string {
  if (gpa >= 5.0) return 'A+';
  if (gpa >= 4.0) return 'A';
  if (gpa >= 3.5) return 'A-';
  if (gpa >= 3.0) return 'B';
  if (gpa >= 2.0) return 'C';
  if (gpa >= 1.0) return 'D';
  return 'F';
}

export interface TotalGPAOptions {
  optionalSubjectGPA?: number | null;
}

export function calculateTotalGPA(
  subjectGPAs: number[],
  hasAnyFail: boolean,
  options?: TotalGPAOptions
): { totalGPA: number; overallGrade: string; status: 'PASSED' | 'FAILED' } {
  if (hasAnyFail || subjectGPAs.length === 0) {
    return { totalGPA: 0.0, overallGrade: 'F', status: 'FAILED' };
  }
  const sum = subjectGPAs.reduce((acc, curr) => acc + curr, 0);
  const optionalBonus =
    typeof options?.optionalSubjectGPA === 'number' && Number.isFinite(options.optionalSubjectGPA)
      ? Math.max(0, options.optionalSubjectGPA - 2.0)
      : 0;
  const avg = Number(((sum + optionalBonus) / subjectGPAs.length).toFixed(2));
  const capped = Math.min(5.0, avg);
  const overallGrade = getGradeFromGPA(capped);

  return { totalGPA: capped, overallGrade, status: 'PASSED' };
}

export interface SubjectMarkGPAItem {
  gpa: number;
  isFail: boolean;
  isOptional?: boolean;
}

export function calculateExamResultFromSubjects(items: SubjectMarkGPAItem[]): {
  totalGPA: number;
  overallGrade: string;
  status: 'PASSED' | 'FAILED';
  compulsoryCount: number;
  hasCompulsoryFail: boolean;
  optionalSubjectGPA: number | null;
  optionalBonusPoints: number;
  failedCompulsoryCount: number;
} {
  const compulsory = items.filter((item) => !item.isOptional);
  const optionals = items.filter((item) => item.isOptional);

  const effectiveCompulsory = compulsory.length > 0 ? compulsory : optionals;
  const effectiveOptional = compulsory.length > 0 && optionals.length > 0 ? optionals[0] : null;

  const failedCompulsoryCount = effectiveCompulsory.filter((item) => item.isFail).length;
  const hasCompulsoryFail = failedCompulsoryCount > 0;
  const optionalSubjectGPA = effectiveOptional ? effectiveOptional.gpa : null;
  const optionalBonusPoints =
    optionalSubjectGPA !== null ? Number(Math.max(0, optionalSubjectGPA - 2.0).toFixed(2)) : 0;

  const summary = calculateTotalGPA(
    effectiveCompulsory.map((item) => item.gpa),
    hasCompulsoryFail,
    { optionalSubjectGPA }
  );

  return {
    ...summary,
    compulsoryCount: effectiveCompulsory.length,
    hasCompulsoryFail,
    optionalSubjectGPA,
    optionalBonusPoints,
    failedCompulsoryCount,
  };
}

export interface ExamGPABreakdown {
  examId: string;
  examName: string;
  gpa: number;
  overallGrade: string;
  totalObtained: number;
  fullMarks: number;
  hasFail: boolean;
  hasData: boolean;
  weight?: number;
}

export type CombinedPassPolicy = 'strict_all_exams' | 'cumulative_cgpa';

export function calculateCombinedCGPA(
  examBreakdowns: ExamGPABreakdown[],
  passPolicy: CombinedPassPolicy = 'strict_all_exams'
): {
  cgpa: number;
  overallGrade: string;
  status: 'PASSED' | 'FAILED';
  totalObtained: number;
  totalFullMarks: number;
  examsCompletedCount: number;
  failedExamsCount: number;
} {
  if (examBreakdowns.length === 0) {
    return {
      cgpa: 0,
      overallGrade: 'F',
      status: 'FAILED',
      totalObtained: 0,
      totalFullMarks: 0,
      examsCompletedCount: 0,
      failedExamsCount: 0,
    };
  }

  let totalObtained = 0;
  let totalFullMarks = 0;
  let weightedGpaSum = 0;
  let totalWeight = 0;
  let examsCompletedCount = 0;
  let failedExamsCount = 0;

  for (const ex of examBreakdowns) {
    const w = ex.weight && ex.weight > 0 ? ex.weight : 1;
    totalObtained += ex.totalObtained;
    totalFullMarks += ex.fullMarks;
    if (ex.hasData) {
      examsCompletedCount++;
    }
    if (!ex.hasData || ex.hasFail) {
      failedExamsCount++;
    }
    weightedGpaSum += ex.gpa * w;
    totalWeight += w;
  }

  if (examsCompletedCount === 0) {
    return {
      cgpa: 0,
      overallGrade: 'F',
      status: 'FAILED',
      totalObtained: 0,
      totalFullMarks: 0,
      examsCompletedCount: 0,
      failedExamsCount: examBreakdowns.length,
    };
  }

  const rawCgpa = totalWeight > 0 ? Number((weightedGpaSum / totalWeight).toFixed(2)) : 0;
  const cappedCgpa = Math.min(5.0, Math.max(0, rawCgpa));

  if (passPolicy === 'strict_all_exams' && failedExamsCount > 0) {
    return {
      cgpa: 0,
      overallGrade: 'F',
      status: 'FAILED',
      totalObtained,
      totalFullMarks,
      examsCompletedCount,
      failedExamsCount,
    };
  }

  if (passPolicy === 'cumulative_cgpa' && cappedCgpa < 1.0) {
    return {
      cgpa: 0,
      overallGrade: 'F',
      status: 'FAILED',
      totalObtained,
      totalFullMarks,
      examsCompletedCount,
      failedExamsCount,
    };
  }

  const overallGrade = getGradeFromGPA(cappedCgpa);
  return {
    cgpa: cappedCgpa,
    overallGrade,
    status: overallGrade === 'F' ? 'FAILED' : 'PASSED',
    totalObtained,
    totalFullMarks,
    examsCompletedCount,
    failedExamsCount,
  };
}

