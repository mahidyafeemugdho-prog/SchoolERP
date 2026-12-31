import { ClassInfo, Exam, MarksEntry, SchoolProfile, Staff, Student, Subject } from '../types';
import { SingleExamMeritResult, formatBnOrdinal, formatEnOrdinal } from './examMeritHelper';
import { calculateExamResultFromSubjects } from './grading';
import {
  isStudentOptionalSubject,
  resolveEffectiveStudentGroup,
  sortSubjectsWithOptionalLast,
} from './academicClasses';
import { buildClassTeacherSignatureHtml, buildPrincipalSignatureHtml } from './signatureHelper';
import { toEnNumber } from './i18n';
import {
  SecondaryTranscriptGroupItem,
  StudentAttendanceStats,
  buildSecondaryTranscriptRows,
  getSecondaryTranscriptLabels,
  getTranscriptComment,
  isSecondaryTranscriptClass,
} from './secondaryTranscriptHelper';
import { buildMarksheetQrPayload, buildQrSvgString } from './qrSvgHelper';

export type MarksheetLanguageMode = 'bn' | 'bilingual' | 'en';

export interface MarksheetTextPack {
  estLabel: string;
  examBanner: string;
  photoCaption: string;
  studentNameLabel: string;
  englishNameLabel: string;
  studentIdLabel: string;
  rollLabel: string;
  classSectionLabel: string;
  groupLabel: string;
  fatherLabel: string;
  motherLabel: string;
  gradingTitle: string;
  gradingFailText: string;
  colSubject: string;
  colFullMarks: string;
  colHighestMarks: string;
  colWritten: string;
  colMcq: string;
  colMcqSub: string;
  colPractical: string;
  colPracticalSub: string;
  colTotal: string;
  colGrade: string;
  colGp: string;
  grandTotalPrefix: string;
  optionalSectionHeading: string;
  resultEvaluationLabel: string;
  statusPending: string;
  statusPassed: string;
  statusFailed: string;
  attendanceLabel: string;
  conductLabel: string;
  conductPending: string;
  conductPassed: string;
  conductFailed: string;
  meritHeading: string;
  meritPending: string;
  sectionRankLabel: string;
  classTeacherSig: string;
  controllerSig: string;
  principalSig: string;
}

export function getMarksheetTexts(
  mode: MarksheetLanguageMode,
  exam?: Exam | null,
  sessionYear = '2026'
): MarksheetTextPack {
  const examNameEn = exam?.nameEn || 'Term Examination';
  const examNameBn = exam?.nameBn || examNameEn;
  const session = exam?.session || sessionYear;

  if (mode === 'en') {
    return {
      estLabel: 'Est.',
      examBanner: `ACADEMIC TRANSCRIPT • ${examNameEn.toUpperCase()} ${session}`,
      photoCaption: 'STUDENT PHOTO',
      studentNameLabel: 'Student Name:',
      englishNameLabel: 'Bangla Name:',
      studentIdLabel: 'Student ID:',
      rollLabel: 'Roll No:',
      classSectionLabel: 'Class & Section:',
      groupLabel: 'Group / Stream:',
      fatherLabel: "Father's Name:",
      motherLabel: "Mother's Name:",
      gradingTitle: 'NCTB Grading Scale',
      gradingFailText: '00-32% : F (0.0) Fail',
      colSubject: 'Subject',
      colFullMarks: 'Full Marks',
      colHighestMarks: 'Highest Mark',
      colWritten: 'Written',
      colMcq: 'MCQ',
      colMcqSub: '',
      colPractical: 'Practical',
      colPracticalSub: '',
      colTotal: 'Total',
      colGrade: 'Letter Grade',
      colGp: 'Grade Point',
      grandTotalPrefix: 'Grand Total Marks',
      optionalSectionHeading: '4th / Additional Subject (GP above 2.00 is added as bonus)',
      resultEvaluationLabel: 'Result Status:',
      statusPending: 'Pending Marks Entry',
      statusPassed: 'PASSED',
      statusFailed: 'FAILED',
      attendanceLabel: 'Attendance:',
      conductLabel: 'Conduct & Discipline:',
      conductPending: 'Evaluation In Progress',
      conductPassed: 'Excellent',
      conductFailed: 'Needs Improvement',
      meritHeading: `Exam Merit Position (${examNameEn}):`,
      meritPending: 'Pending marks entry',
      sectionRankLabel: 'Section Rank',
      classTeacherSig: 'Class Teacher Signature',
      controllerSig: 'Controller of Examinations',
      principalSig: 'Principal Signature & Seal',
    };
  }

  if (mode === 'bilingual') {
    const dualExamTitle =
      examNameBn && examNameBn !== examNameEn
        ? `${examNameEn.toUpperCase()} (${examNameBn})`
        : examNameEn.toUpperCase();
    return {
      estLabel: 'স্থাপিত / Est.',
      examBanner: `ACADEMIC TRANSCRIPT (একাডেমিক ট্রান্সক্রিপ্ট) • ${dualExamTitle} ${session}`,
      photoCaption: 'ছবি / PHOTO',
      studentNameLabel: 'শিক্ষার্থীর নাম (বাংলা):',
      englishNameLabel: 'Student Name (English):',
      studentIdLabel: 'আইডি (Student ID):',
      rollLabel: 'রোল নং (Roll No):',
      classSectionLabel: 'শ্রেণি ও শাখা (Class):',
      groupLabel: 'বিভাগ (Group):',
      fatherLabel: 'পিতা (Father):',
      motherLabel: 'মাতা (Mother):',
      gradingTitle: 'NCTB গ্রেডিং স্কেল / Grading Scale',
      gradingFailText: '00-32% : F (0.0) ফেল / Fail',
      colSubject: 'বিষয় / Subject',
      colFullMarks: 'পূর্ণমান / Full',
      colHighestMarks: 'সর্বোচ্চ / Highest',
      colWritten: 'সৃজনশীল / Written',
      colMcq: 'নৈর্ব্যক্তিক',
      colMcqSub: '(MCQ)',
      colPractical: 'ব্যবহারিক',
      colPracticalSub: '(Practical)',
      colTotal: 'মোট / Total',
      colGrade: 'গ্রেড / Grade',
      colGp: 'জিপিএ / GP',
      grandTotalPrefix: 'সর্বমোট নম্বর / Grand Total',
      optionalSectionHeading: 'চতুর্থ / ঐচ্ছিক বিষয় (4th / Additional Subject — GP ২.০০ এর অতিরিক্ত যোগ হবে)',
      resultEvaluationLabel: 'ফলাফল (Result):',
      statusPending: 'নম্বর এন্ট্রি হয়নি (Pending)',
      statusPassed: 'উত্তীর্ণ (PASSED)',
      statusFailed: 'অনুত্তীর্ণ (FAILED)',
      attendanceLabel: 'উপস্থিতি (Attendance):',
      conductLabel: 'আচরণ (Conduct):',
      conductPending: 'মূল্যায়ন চলমান (In Progress)',
      conductPassed: 'চমৎকার (Excellent)',
      conductFailed: 'মনোযোগ প্রয়োজন (Needs Improvement)',
      meritHeading: `মেধা স্থান / Merit Rank (${examNameEn}):`,
      meritPending: 'অপেক্ষমাণ (Pending marks entry)',
      sectionRankLabel: 'শাখায় অবস্থান / Section Rank',
      classTeacherSig: 'শ্রেণি শিক্ষকের স্বাক্ষর / Class Teacher',
      controllerSig: 'পরীক্ষা নিয়ন্ত্রক / Controller of Exams',
      principalSig: 'প্রধান শিক্ষকের স্বাক্ষর ও সিল / Principal & Seal',
    };
  }

  return {
    estLabel: 'স্থাপিত:',
    examBanner: `একাডেমিক ট্রান্সক্রিপ্ট • ${examNameBn} ${session}`,
    photoCaption: 'শিক্ষার্থীর ছবি',
    studentNameLabel: 'শিক্ষার্থীর নাম:',
    englishNameLabel: 'Student Name:',
    studentIdLabel: 'আইডি (ID):',
    rollLabel: 'রোল নং (Roll):',
    classSectionLabel: 'শ্রেণি ও শাখা:',
    groupLabel: 'বিভাগ/গ্রুপ:',
    fatherLabel: 'পিতা:',
    motherLabel: 'মাতা:',
    gradingTitle: 'NCTB গ্রেডিং স্কেল',
    gradingFailText: '00-32% : F (0.0) ফেল',
    colSubject: 'বিষয় (Subject)',
    colFullMarks: 'পূর্ণমান',
    colHighestMarks: 'সর্বোচ্চ নম্বর',
    colWritten: 'সৃজনশীল',
    colMcq: 'নৈর্ব্যক্তিক',
    colMcqSub: '(MCQ)',
    colPractical: 'ব্যবহারিক',
    colPracticalSub: '(Practical)',
    colTotal: 'মোট প্রাপ্ত',
    colGrade: 'লেটার গ্রেড',
    colGp: 'গ্রেড পয়েন্ট',
    grandTotalPrefix: 'সর্বমোট নম্বর',
    optionalSectionHeading: 'চতুর্থ / ঐচ্ছিক বিষয় (GP ২.০০ এর অতিরিক্ত যোগ হবে)',
    resultEvaluationLabel: 'ফলাফল মূল্যায়ন:',
    statusPending: 'নম্বর এন্ট্রি হয়নি (Pending)',
    statusPassed: 'উত্তীর্ণ (PASSED)',
    statusFailed: 'অনুত্তীর্ণ (FAILED)',
    attendanceLabel: 'উপস্থিতি:',
    conductLabel: 'আচরণ ও শৃঙ্খলা:',
    conductPending: 'মূল্যায়ন চলমান',
    conductPassed: 'চমৎকার (Excellent)',
    conductFailed: 'মনোযোগ ও পুনঃপরীক্ষা প্রয়োজন',
    meritHeading: `একক পরীক্ষার মেধা স্থান (${examNameBn}):`,
    meritPending: 'অপেক্ষমাণ (ফলাফল এন্ট্রি চলছে)',
    sectionRankLabel: 'শাখায় অবস্থান',
    classTeacherSig: 'শ্রেণি শিক্ষকের স্বাক্ষর',
    controllerSig: 'পরীক্ষা নিয়ন্ত্রকের স্বাক্ষর',
    principalSig: 'প্রধান শিক্ষকের স্বাক্ষর ও সিল',
  };
}

export function formatSubjectDisplayName(sub: Subject, mode: MarksheetLanguageMode): { primary: string; secondary?: string } {
  const bn = (sub.nameBn || '').trim();
  const en = (sub.nameEn || '').trim();
  if (mode === 'en') {
    return { primary: en || bn };
  }
  if (mode === 'bilingual') {
    if (bn && en && bn !== en) {
      return { primary: bn, secondary: en };
    }
    return { primary: bn || en };
  }
  return { primary: bn || en };
}

export function formatParentDisplayName(
  bnName: string | undefined,
  enName: string | undefined,
  mode: MarksheetLanguageMode
): string {
  const bn = (bnName || '').trim();
  const en = (enName || '').trim();
  if (mode === 'en') return en || bn || '—';
  if (mode === 'bilingual') {
    if (bn && en && bn !== en) return `${bn} (${en})`;
    return bn || en || '—';
  }
  return bn || en || '—';
}

export function formatGroupLabelForMarksheet(group: string | undefined, mode: MarksheetLanguageMode): string {
  const g = (group || '').trim();
  if (!g || g === 'General') {
    if (mode === 'en') return 'General';
    if (mode === 'bilingual') return 'সাধারণ (General)';
    return 'সাধারণ (General)';
  }
  if (mode === 'en') return g;
  const bnMap: Record<string, string> = {
    Science: 'বিজ্ঞান (Science)',
    Commerce: 'ব্যবসায় শিক্ষা (Commerce)',
    'Business Studies': 'ব্যবসায় শিক্ষা (Business Studies)',
    Humanities: 'মানবিক (Humanities)',
    Arts: 'মানবিক (Arts)',
    Vocational: 'ভোকেশনাল (Vocational)',
  };
  return bnMap[g] || g;
}

export const TRANSCRIPT_GRADING_ROWS: ReadonlyArray<{ range: string; grade: string; gp: string }> = [
  { range: '80-100', grade: 'A+', gp: '5' },
  { range: '70-79', grade: 'A', gp: '4' },
  { range: '60-69', grade: 'A-', gp: '3.5' },
  { range: '50-59', grade: 'B', gp: '3' },
  { range: '40-49', grade: 'C', gp: '2' },
  { range: '33-39', grade: 'D', gp: '1' },
  { range: '0-32', grade: 'F', gp: '0' },
];

export interface TranscriptHeaderLabels {
  websitePrefix: string;
  transcriptTitle: string;
  gradeColRange: string;
  gradeColGrade: string;
  gradeColGp: string;
  studentName: string;
  fatherName: string;
  motherName: string;
  studentId: string;
  roll: string;
  classLabel: string;
  section: string;
  exam: string;
  yearSession: string;
  shift: string;
  group: string;
}

export function getTranscriptHeaderLabels(mode: MarksheetLanguageMode): TranscriptHeaderLabels {
  if (mode === 'bn') {
    return {
      websitePrefix: 'ওয়েবসাইট:',
      transcriptTitle: 'একাডেমিক ট্রান্সক্রিপ্ট',
      gradeColRange: 'নম্বর',
      gradeColGrade: 'গ্রেড',
      gradeColGp: 'জিপি',
      studentName: 'শিক্ষার্থীর নাম',
      fatherName: 'পিতার নাম',
      motherName: 'মাতার নাম',
      studentId: 'শিক্ষার্থী আইডি',
      roll: 'রোল',
      classLabel: 'শ্রেণি',
      section: 'শাখা',
      exam: 'পরীক্ষা',
      yearSession: 'শিক্ষাবর্ষ',
      shift: 'শিফট',
      group: 'বিভাগ',
    };
  }
  return {
    websitePrefix: 'Website:',
    transcriptTitle: 'Academic Transcript',
    gradeColRange: 'Range',
    gradeColGrade: 'Grade',
    gradeColGp: 'GP',
    studentName: "Student's Name",
    fatherName: "Father's Name",
    motherName: "Mother's Name",
    studentId: 'Student ID',
    roll: 'Roll',
    classLabel: 'Class',
    section: 'Section',
    exam: 'Exam',
    yearSession: 'Year/Session',
    shift: 'Shift',
    group: 'Group',
  };
}

export function formatTranscriptWebsite(website?: string): string {
  const raw = (website || '').trim();
  if (!raw) return '';
  return raw.replace(/^https?:\/\//i, '').replace(/\/+$/, '');
}

export function formatTranscriptShift(shift: string | undefined, mode: MarksheetLanguageMode): string {
  const s = (shift || '').trim();
  if (!s) return '—';
  if (mode === 'bn') {
    if (/^morning$/i.test(s)) return 'প্রভাতি';
    if (/^day$/i.test(s)) return 'দিবা';
  }
  return s;
}

export function formatMeritSummaryTexts(
  merit: SingleExamMeritResult,
  section: string,
  mode: MarksheetLanguageMode
): {
  rankText: string;
  sectionRankText: string | null;
  passedSummaryText: string;
} {
  let rankText = '';
  if (merit.status === 'passed' && merit.classRank !== null) {
    if (mode === 'en') {
      rankText = `${formatEnOrdinal(merit.classRank)} in Class`;
    } else if (mode === 'bilingual') {
      rankText = `${formatEnOrdinal(merit.classRank)} in Class (${formatBnOrdinal(merit.classRank)} স্থান)`;
    } else {
      rankText = `${formatBnOrdinal(merit.classRank)} স্থান (শ্রেণিতে)`;
    }
  } else if (merit.status === 'failed') {
    if (mode === 'en') {
      rankText = `Unranked (${merit.failedCount} subject${merit.failedCount === 1 ? '' : 's'} failed)`;
    } else if (mode === 'bilingual') {
      rankText = `অনুত্তীর্ণ / Unranked (${toEnNumber(merit.failedCount)} বিষয়ে F)`;
    } else {
      rankText = `অপ্রযোজ্য / অনুত্তীর্ণ (${toEnNumber(merit.failedCount)} বিষয়ে অকৃতকার্য)`;
    }
  } else {
    rankText =
      mode === 'en'
        ? 'Pending marks entry'
        : mode === 'bilingual'
        ? 'অপেক্ষমাণ (Pending marks entry)'
        : 'অপেক্ষমাণ (ফলাফল এন্ট্রি চলছে)';
  }

  let sectionRankText: string | null = null;
  if (merit.status === 'passed' && merit.sectionRank !== null) {
    if (mode === 'en') {
      sectionRankText = `${formatEnOrdinal(merit.sectionRank)} (Sec ${section})`;
    } else if (mode === 'bilingual') {
      sectionRankText = `${formatEnOrdinal(merit.sectionRank)} / ${formatBnOrdinal(merit.sectionRank)} (Sec ${section})`;
    } else {
      sectionRankText = `${formatBnOrdinal(merit.sectionRank)} (Sec ${section})`;
    }
  }

  const passedSummaryText =
    mode === 'en'
      ? `Passed: ${merit.classPassedCount} / Examinees: ${merit.classTotalStudents}`
      : mode === 'bilingual'
      ? `উত্তীর্ণ / Passed: ${toEnNumber(merit.classPassedCount)} / ${toEnNumber(merit.classTotalStudents)}`
      : `উত্তীর্ণ: ${toEnNumber(merit.classPassedCount)} জন / মোট পরীক্ষার্থী: ${toEnNumber(merit.classTotalStudents)} জন`;

  return { rankText, sectionRankText, passedSummaryText };
}

function escapeHtml(val: string | number | undefined | null): string {
  return String(val ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export interface BuildMarksheetsHtmlParams {
  studentsToRender: Student[];
  school: SchoolProfile;
  defaultLogoUrl: string;
  exam?: Exam | null;
  classSubjects: Subject[];
  staffList: Staff[];
  langMode: MarksheetLanguageMode;
  getSubjectsForStudent: (student: Student, subjects: Subject[]) => Subject[];
  getStudentMarkForSubject: (studentId: string, subjectId: string) => MarksEntry | undefined;
  highestMarksBySubject?: Record<string, number>;
  meritMap: Map<string, SingleExamMeritResult>;
  title?: string;
  academicClasses?: ClassInfo[];
  attendanceStatsMap?: Record<string, StudentAttendanceStats>;
}

export function buildMarksheetsPrintableHtml({
  studentsToRender,
  school,
  defaultLogoUrl,
  exam,
  classSubjects,
  staffList,
  langMode,
  getSubjectsForStudent,
  getStudentMarkForSubject,
  highestMarksBySubject,
  meritMap,
  title,
  academicClasses,
  attendanceStatsMap,
}: BuildMarksheetsHtmlParams): string {
  const texts = getMarksheetTexts(langMode, exam, school.currentSession || '2026');
  const logoSrc = escapeHtml(school.logoUrl || defaultLogoUrl);

  const sheetsHtml = studentsToRender
    .map((std, index) => {
      const hasAdditionalSubject = isSecondaryTranscriptClass(std.className);
      const rawStudentSubjects = getSubjectsForStudent(std, classSubjects);
      const studentSubjects = hasAdditionalSubject
        ? sortSubjectsWithOptionalLast(std, rawStudentSubjects)
        : rawStudentSubjects;

      const addressLine =
        langMode === 'en'
          ? school.addressEn || school.addressBn
          : langMode === 'bilingual' && school.addressEn && school.addressBn && school.addressEn !== school.addressBn
          ? `${school.addressBn} (${school.addressEn})`
          : school.addressBn || school.addressEn;

      const photoHtml = std.photoUrl
        ? `<img src="${escapeHtml(std.photoUrl)}" alt="${escapeHtml(std.nameEn)}" style="width:100%;height:100%;object-fit:cover;" />`
        : `<div style="font-size:8px;font-weight:700;color:#64748b;">PHOTO</div>`;

      const classTeacherSigHtml = buildClassTeacherSignatureHtml(school, std.className, std.section, staffList);
      const principalSigHtml = buildPrincipalSignatureHtml(school);

      const secData = buildSecondaryTranscriptRows({
        subjects: studentSubjects,
        getMark: (subId) => getStudentMarkForSubject(std.id, subId),
        isOptional: (sub) => isStudentOptionalSubject(std, sub),
        highestMarksBySubject,
        langMode,
        includeAdditionalSubject: hasAdditionalSubject,
      });
      const secLabels = getSecondaryTranscriptLabels(langMode);
      const secTotalResult = calculateExamResultFromSubjects(secData.gpaItems);
      const merit = meritMap.get(std.id) || {
        status: 'pending' as const,
        classRank: null,
        classPassedCount: 0,
        classTotalStudents: studentsToRender.length,
        sectionRank: null,
        sectionPassedCount: 0,
        sectionTotalStudents: 0,
        totalObtained: secData.grandTotal,
        totalFullMarks: secData.totalFullMarks,
        gpa: secTotalResult.totalGPA,
        overallGrade: secTotalResult.overallGrade,
        failedCount: 0,
      };
        const secHasMarks = secData.hasEnteredMarks;
        const secIsPassed =
          secHasMarks &&
          !secTotalResult.hasCompulsoryFail &&
          secTotalResult.status === 'PASSED' &&
          secTotalResult.overallGrade !== 'F';
        const secPct =
          secData.totalFullMarks > 0
            ? ((secData.grandTotal / secData.totalFullMarks) * 100).toFixed(2)
            : '0.00';
        const secComment = getTranscriptComment(
          secHasMarks,
          secIsPassed,
          secTotalResult.overallGrade,
          langMode
        );
        const att = attendanceStatsMap?.[std.id];
        const principalDisplayName =
          langMode === 'bn'
            ? school.principalNameBn || school.principalNameEn
            : school.principalNameEn || school.principalNameBn;

        const renderSecItemHtml = (item: SecondaryTranscriptGroupItem): string => {
          if (item.kind === 'grouped') {
            const span = item.papers.length;
            return item.papers
              .map((paper, pIdx) => {
                const b = paper.breakdown;
                const failedKeys = new Set((paper.evalResult?.failedComponents || []).map((c) => c.key));
                const wStyle = b && b.hasWritten && failedKeys.has('written') ? 'color:#be123c;font-weight:700;text-decoration:underline;' : '';
                const mStyle = b && b.hasMcq && failedKeys.has('mcq') ? 'color:#be123c;font-weight:700;text-decoration:underline;' : '';
                const pStyle = b && b.hasPractical && failedKeys.has('practical') ? 'color:#be123c;font-weight:700;text-decoration:underline;' : '';
                const failColor = item.hasAnyMark && item.grade === 'F' ? 'color:#be123c;' : 'color:#000;';
                const failNote =
                  item.hasAnyMark && item.failedComponents && item.failedComponents.length > 0
                    ? `<div style="font-size:7px;color:#be123c;font-weight:700;line-height:1.1;margin-top:1px;">${escapeHtml(langMode === 'bn' ? item.failReasonBn || '' : item.failReasonEn || '')}</div>`
                    : '';
                return `<tr>
                  ${
                    pIdx === 0
                      ? `<td rowspan="${span}" style="text-align:left;font-weight:700;vertical-align:middle;border:1px solid #000;">${escapeHtml(item.groupTitle)}</td>`
                      : ''
                  }
                  <td style="text-align:left;border:1px solid #000;white-space:nowrap;">${escapeHtml(paper.displayPaperLabel)}</td>
                  <td style="border:1px solid #000;font-variant-numeric:tabular-nums;">${b ? b.fullMarks : paper.sub.fullMarks}</td>
                  <td style="border:1px solid #000;font-variant-numeric:tabular-nums;${wStyle}">${b ? (b.hasWritten ? b.written : '-') : '-'}</td>
                  <td style="border:1px solid #000;font-variant-numeric:tabular-nums;${mStyle}">${b ? (b.hasMcq ? b.mcq : '-') : '-'}</td>
                  <td style="border:1px solid #000;font-variant-numeric:tabular-nums;${pStyle}">${b ? (b.hasPractical ? b.practical : '-') : '-'}</td>
                  ${
                    pIdx === 0
                      ? `<td rowspan="${span}" style="border:1px solid #000;font-weight:700;vertical-align:middle;font-variant-numeric:tabular-nums;">${item.hasAnyMark ? item.combinedTotal : '-'}</td>
                         <td rowspan="${span}" style="border:1px solid #000;font-weight:700;vertical-align:middle;${failColor}">${item.hasAnyMark ? escapeHtml(item.grade) : '-'}${failNote}</td>
                         <td rowspan="${span}" style="border:1px solid #000;font-weight:700;vertical-align:middle;font-variant-numeric:tabular-nums;${failColor}">${item.hasAnyMark ? item.gpa.toFixed(2) : '-'}</td>`
                      : ''
                  }
                  <td style="border:1px solid #000;font-variant-numeric:tabular-nums;">${paper.highestVal !== undefined ? paper.highestVal : '-'}</td>
                </tr>`;
              })
              .join('');
          }
          const p = item.paper;
          const b = p.breakdown;
          const failedKeys = new Set((p.evalResult?.failedComponents || []).map((c) => c.key));
          const wStyle = b && b.hasWritten && failedKeys.has('written') ? 'color:#be123c;font-weight:700;text-decoration:underline;' : '';
          const mStyle = b && b.hasMcq && failedKeys.has('mcq') ? 'color:#be123c;font-weight:700;text-decoration:underline;' : '';
          const pStyle = b && b.hasPractical && failedKeys.has('practical') ? 'color:#be123c;font-weight:700;text-decoration:underline;' : '';
          const failColor = item.hasAnyMark && item.grade === 'F' ? 'color:#be123c;' : 'color:#000;';
          const failNote =
            item.hasAnyMark && item.failedComponents && item.failedComponents.length > 0
              ? `<div style="font-size:7px;color:#be123c;font-weight:700;line-height:1.1;margin-top:1px;">${escapeHtml(
                  item.failedComponents.map((c) => (langMode === 'bn' ? c.labelBn : c.labelEn)).join('/') + (langMode === 'bn' ? ' ফেল' : ' Fail')
                )}</div>`
              : '';
          return `<tr>
            <td colspan="2" style="text-align:left;font-weight:700;border:1px solid #000;">${escapeHtml(item.displaySubjectLabel)}</td>
            <td style="border:1px solid #000;font-variant-numeric:tabular-nums;">${b ? b.fullMarks : p.sub.fullMarks}</td>
            <td style="border:1px solid #000;font-variant-numeric:tabular-nums;${wStyle}">${b ? (b.hasWritten ? b.written : '-') : '-'}</td>
            <td style="border:1px solid #000;font-variant-numeric:tabular-nums;${mStyle}">${b ? (b.hasMcq ? b.mcq : '-') : '-'}</td>
            <td style="border:1px solid #000;font-variant-numeric:tabular-nums;${pStyle}">${b ? (b.hasPractical ? b.practical : '-') : '-'}</td>
            <td style="border:1px solid #000;font-weight:700;font-variant-numeric:tabular-nums;">${b ? b.total : '-'}</td>
            <td style="border:1px solid #000;font-weight:700;${failColor}">${item.hasAnyMark ? escapeHtml(item.grade) : '-'}${failNote}</td>
            <td style="border:1px solid #000;font-weight:700;font-variant-numeric:tabular-nums;${failColor}">${item.hasAnyMark ? item.gpa.toFixed(2) : '-'}</td>
            <td style="border:1px solid #000;font-variant-numeric:tabular-nums;">${p.highestVal !== undefined ? p.highestVal : '-'}</td>
          </tr>`;
        };

        const secCompHtml = secData.compulsoryItems.map(renderSecItemHtml).join('');
        const secAddHtml =
          secData.additionalItems.length > 0
            ? `<tr><td colspan="10" style="text-align:left;font-weight:700;border:1px solid #000;background:#f8fafc;">${escapeHtml(secLabels.additionalHeading)}</td></tr>${secData.additionalItems.map(renderSecItemHtml).join('')}`
            : '';

      const lowerSectionHtml = `
          <table class="sec-table">
            <thead>
              <tr>
                <th rowspan="2">${escapeHtml(secLabels.subjects)}</th>
                <th rowspan="2">${escapeHtml(secLabels.papers)}</th>
                <th rowspan="2" style="width:62px;">${escapeHtml(secLabels.fullMarks)}</th>
                <th colspan="4">${escapeHtml(secLabels.marksObtained)}</th>
                <th rowspan="2" style="width:48px;">${escapeHtml(secLabels.grade)}</th>
                <th rowspan="2" style="width:48px;">${escapeHtml(secLabels.gp)}</th>
                <th rowspan="2" style="width:66px;">${escapeHtml(secLabels.highestMarks)}</th>
              </tr>
              <tr>
                <th style="width:42px;">${escapeHtml(secLabels.cq)}</th>
                <th style="width:42px;">${escapeHtml(secLabels.mcq)}</th>
                <th style="width:56px;">${escapeHtml(secLabels.practical)}</th>
                <th style="width:52px;">${escapeHtml(secLabels.gTotal)}</th>
              </tr>
            </thead>
            <tbody>
              ${secCompHtml}
              ${secAddHtml}
            </tbody>
          </table>

          <table class="sec-summary">
            <thead>
              <tr>
                <th>${escapeHtml(secLabels.workingDays)}</th>
                <th>${escapeHtml(secLabels.present)}</th>
                <th>${escapeHtml(secLabels.absent)}</th>
                <th>${escapeHtml(secLabels.totalMarks)}</th>
                <th>${escapeHtml(secLabels.totalMarksObtained)}</th>
                <th>${escapeHtml(secLabels.percentage)}</th>
                <th>${escapeHtml(secLabels.gpa)}</th>
                <th>${escapeHtml(secLabels.letterGrade)}</th>
                <th>${escapeHtml(secLabels.classPosition)}</th>
                <th>${escapeHtml(secLabels.comments)}</th>
              </tr>
            </thead>
            <tbody>
              <tr>
                <td>${att?.hasData ? att.workingDays : '-'}</td>
                <td>${att?.hasData ? att.present : '-'}</td>
                <td>${att?.hasData && att.absent > 0 ? att.absent : '-'}</td>
                <td>${secData.totalFullMarks > 0 ? secData.totalFullMarks : '-'}</td>
                <td>${secHasMarks ? secData.grandTotal.toFixed(2) : '-'}</td>
                <td>${secHasMarks ? `${secPct}%` : '-'}</td>
                <td style="${secHasMarks && !secIsPassed ? 'color:#be123c;' : ''}">${secHasMarks ? secTotalResult.totalGPA.toFixed(2) : '-'}</td>
                <td style="${secHasMarks && !secIsPassed ? 'color:#be123c;' : ''}">${secHasMarks ? escapeHtml(secTotalResult.overallGrade) : '-'}</td>
                <td>${secIsPassed && merit.classRank !== null ? merit.classRank : '-'}</td>
                <td style="white-space:nowrap;">${escapeHtml(secComment)}</td>
              </tr>
            </tbody>
          </table>

          <div class="sec-sigs-wrap">
            <div class="sec-sigs">
              <div class="sig-col">
                <div class="sig-slot"></div>
                <div class="sec-sig-line">${escapeHtml(secLabels.guardianSig)}</div>
              </div>
              <div class="sig-col">
                <div class="sig-slot">${classTeacherSigHtml}</div>
                <div class="sec-sig-line">${escapeHtml(secLabels.classTeacherSig)}</div>
              </div>
              <div class="sig-col">
                <div class="sig-slot"></div>
                <div class="sec-sig-line">${escapeHtml(secLabels.coordinatorSig)}</div>
              </div>
              <div class="sig-col">
                <div class="sig-slot">${principalSigHtml}</div>
                <div class="sec-sig-line">${escapeHtml(secLabels.principalSig)}</div>
                ${
                  principalDisplayName
                    ? `<div style="font-size:8.5px;color:#334155;margin-top:2px;">${escapeHtml(principalDisplayName)}</div>`
                    : ''
                }
              </div>
            </div>
            <div class="sec-verify-bar">
              <div class="sec-qr-box">
                ${buildQrSvgString(
                  buildMarksheetQrPayload({
                    school,
                    studentId: std.studentId,
                    studentName: std.nameEn || std.nameBn || 'Student',
                    roll: std.roll,
                    className: std.className,
                    section: std.section,
                    examName: exam?.nameEn || exam?.nameBn || 'Exam',
                    session: exam?.session || std.session || school.currentSession,
                    obtained: secHasMarks ? secData.grandTotal : undefined,
                    fullMarks: secData.totalFullMarks,
                    gpa: secHasMarks ? secTotalResult.totalGPA.toFixed(2) : undefined,
                    grade: secHasMarks ? secTotalResult.overallGrade : undefined,
                    status: secHasMarks ? (secIsPassed ? 'PASSED' : 'FAILED') : 'PENDING',
                  }),
                  48
                )}
              </div>
              <div class="sec-verify-meta">
                <div class="sec-verify-title">${langMode === 'bn' ? 'ডিজিটাল যাচাই (Scan to Verify)' : 'Scan QR to Verify'}</div>
                <div class="sec-verify-line">ID: ${escapeHtml(std.studentId)} &bull; Roll: ${escapeHtml(std.roll)} &bull; ${secHasMarks ? `GPA: ${secTotalResult.totalGPA.toFixed(2)} (${escapeHtml(secTotalResult.overallGrade)})` : 'Pending'}</div>
              </div>
              <p class="sec-footer-note">${escapeHtml(secLabels.footerNote)}</p>
            </div>
          </div>
        `;

      const hdrLabels = getTranscriptHeaderLabels(langMode);
      const cleanWebsite = formatTranscriptWebsite(school.website);
      const examDisplayName =
        langMode === 'bn'
          ? exam?.nameBn || exam?.nameEn || '—'
          : langMode === 'bilingual' && exam?.nameBn && exam?.nameEn && exam.nameBn !== exam.nameEn
          ? `${exam.nameEn} (${exam.nameBn})`
          : exam?.nameEn || exam?.nameBn || '—';
      const sessionDisplay = exam?.session || std.session || school.currentSession || '—';
      const effectiveGroup = resolveEffectiveStudentGroup(std, academicClasses);
      const groupDisplay = formatGroupLabelForMarksheet(effectiveGroup, langMode);
      const studentDisplayName =
        langMode === 'en'
          ? (std.nameEn || std.nameBn || '—').toUpperCase()
          : langMode === 'bilingual' && std.nameBn && std.nameEn && std.nameBn !== std.nameEn
          ? `${std.nameBn} (${std.nameEn})`
          : std.nameBn || std.nameEn || '—';
      const fatherDisplayName = formatParentDisplayName(std.fatherNameBn, std.fatherNameEn, langMode);
      const motherDisplayName = formatParentDisplayName(std.motherNameBn, std.motherNameEn, langMode);
      const fatherFormatted = langMode === 'en' && fatherDisplayName !== '—' ? fatherDisplayName.toUpperCase() : fatherDisplayName;
      const motherFormatted = langMode === 'en' && motherDisplayName !== '—' ? motherDisplayName.toUpperCase() : motherDisplayName;
      const groupFormatted = langMode === 'en' ? groupDisplay.toUpperCase() : groupDisplay;
      const shiftDisplay = formatTranscriptShift(std.shift, langMode);
      const gradingRowsHtml = TRANSCRIPT_GRADING_ROWS.map(
        (r) => `<tr><td>${r.range}</td><td>${r.grade}</td><td>${r.gp}</td></tr>`
      ).join('');
      const metaLineHtml = cleanWebsite
        ? `${escapeHtml(hdrLabels.websitePrefix)} ${escapeHtml(cleanWebsite)}`
        : school.eiin
        ? `EIIN: ${escapeHtml(school.eiin)}${school.establishedYear ? ` • ${escapeHtml(texts.estLabel)} ${escapeHtml(school.establishedYear)}` : ''}`
        : '';

      return `<div class="sheet sheet-secondary${index < studentsToRender.length - 1 ? ' page-break' : ''}">
        <div class="tx-school-head">
          ${
            langMode === 'en'
              ? `<h1>${escapeHtml((school.nameEn || school.nameBn).toUpperCase())}</h1>`
              : `<h1>${escapeHtml(school.nameBn || school.nameEn)}</h1>
                 <h2>${escapeHtml(school.nameEn.toUpperCase())}</h2>`
          }
          ${addressLine ? `<div class="tx-addr">${escapeHtml(addressLine)}</div>` : ''}
          ${metaLineHtml ? `<div class="tx-meta">${metaLineHtml}</div>` : ''}
        </div>

        <div class="tx-mid-row">
          <div class="tx-photo-col">
            <div class="tx-photo-box">${photoHtml}</div>
          </div>

          <div class="tx-center-col">
            <img src="${logoSrc}" alt="Logo" class="tx-logo" />
            <div class="tx-title">${escapeHtml(hdrLabels.transcriptTitle)}</div>
          </div>

          <div class="tx-grade-col">
            <table class="tx-grade-tbl">
              <thead>
                <tr>
                  <th>${escapeHtml(hdrLabels.gradeColRange)}</th>
                  <th>${escapeHtml(hdrLabels.gradeColGrade)}</th>
                  <th>${escapeHtml(hdrLabels.gradeColGp)}</th>
                </tr>
              </thead>
              <tbody>
                ${gradingRowsHtml}
              </tbody>
            </table>
          </div>
        </div>

        <table class="tx-info-tbl">
          <tbody>
            <tr>
              <td class="tx-lbl">${escapeHtml(hdrLabels.studentName)}</td>
              <td class="tx-sep">:</td>
              <td colspan="4" class="tx-val">${escapeHtml(studentDisplayName)}</td>
            </tr>
            <tr>
              <td class="tx-lbl">${escapeHtml(hdrLabels.fatherName)}</td>
              <td class="tx-sep">:</td>
              <td colspan="4" class="tx-val">${escapeHtml(fatherFormatted)}</td>
            </tr>
            <tr>
              <td class="tx-lbl">${escapeHtml(hdrLabels.motherName)}</td>
              <td class="tx-sep">:</td>
              <td colspan="4" class="tx-val">${escapeHtml(motherFormatted)}</td>
            </tr>
            <tr>
              <td class="tx-lbl">${escapeHtml(hdrLabels.studentId)}</td>
              <td class="tx-sep">:</td>
              <td class="tx-val-l">${escapeHtml(std.studentId)}</td>
              <td class="tx-lbl-r">${escapeHtml(hdrLabels.exam)}</td>
              <td class="tx-sep">:</td>
              <td class="tx-val-r">${escapeHtml(examDisplayName)}</td>
            </tr>
            <tr>
              <td class="tx-lbl">${escapeHtml(hdrLabels.roll)}</td>
              <td class="tx-sep">:</td>
              <td class="tx-val-l">${escapeHtml(std.roll)}</td>
              <td class="tx-lbl-r">${escapeHtml(hdrLabels.yearSession)}</td>
              <td class="tx-sep">:</td>
              <td class="tx-val-r">${escapeHtml(sessionDisplay)}</td>
            </tr>
            <tr>
              <td class="tx-lbl">${escapeHtml(hdrLabels.classLabel)}</td>
              <td class="tx-sep">:</td>
              <td class="tx-val-l">${escapeHtml(std.className)}</td>
              <td class="tx-lbl-r">${escapeHtml(hdrLabels.shift)}</td>
              <td class="tx-sep">:</td>
              <td class="tx-val-r">${escapeHtml(shiftDisplay)}</td>
            </tr>
            <tr>
              <td class="tx-lbl">${escapeHtml(hdrLabels.section)}</td>
              <td class="tx-sep">:</td>
              <td class="tx-val-l">${escapeHtml(std.section)}</td>
              <td class="tx-lbl-r">${escapeHtml(hdrLabels.group)}</td>
              <td class="tx-sep">:</td>
              <td class="tx-val-r">${escapeHtml(groupFormatted)}</td>
            </tr>
          </tbody>
        </table>

        ${lowerSectionHtml}
      </div>`;
    })
    .join('\n');

  const safeTitle = escapeHtml(title || 'Official Marksheets');

  return `<!DOCTYPE html>
<html lang="${langMode === 'en' ? 'en' : 'bn'}">
<head>
  <meta charset="UTF-8" />
  <title>${safeTitle}</title>
  <style>
    @page { size: A4 portrait; margin: 8mm; }
    * { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
    body { font-family: system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans Bengali', 'Hind Siliguri', sans-serif; color: #0f172a; margin: 0; padding: 14px; background: #f8fafc; font-size: 11px; }
    .print-bar { display: flex; justify-content: space-between; align-items: center; gap: 10px; max-width: 794px; margin: 0 auto 12px auto; padding: 10px 14px; background: #fff; border: 1px solid #cbd5e1; border-radius: 10px; }
    .btn-print { padding: 8px 16px; background: #2563eb; color: #fff; border: none; border-radius: 8px; font-weight: 700; font-size: 12px; cursor: pointer; }
    .sheet { width: 100%; max-width: 794px; margin: 0 auto 18px auto; background: #fff; border: 2px solid #1e293b; border-radius: 10px; padding: 16px 18px; display: flex; flex-direction: column; break-inside: avoid; page-break-inside: avoid; }
    .page-break { page-break-after: always; break-after: page; }
    .header { text-align: center; border-bottom: 2px solid #1e293b; padding-bottom: 8px; }
    .header-top { display: flex; align-items: center; justify-content: center; gap: 10px; margin-bottom: 2px; }
    .header-top img { width: 46px; height: 46px; object-fit: contain; }
    .header h1 { margin: 0; font-size: 17px; font-weight: 900; line-height: 1.2; }
    .header h2 { margin: 1px 0 0; font-size: 11px; font-weight: 700; color: #334155; letter-spacing: 0.04em; }
    .header p { margin: 3px 0 0; font-size: 10px; color: #475569; }
    .badge { display: inline-block; margin-top: 5px; padding: 3px 10px; background: #0f172a; color: #fff; border-radius: 4px; font-size: 9.5px; font-weight: 900; letter-spacing: 0.06em; }
    .bio-row { display: flex; align-items: stretch; gap: 10px; margin: 10px 0 8px 0; padding: 6px 0; border-bottom: 1px solid #cbd5e1; }
    .photo-col { width: 74px; flex-shrink: 0; text-align: center; }
    .photo-box { width: 72px; height: 86px; border: 1.5px solid #94a3b8; border-radius: 5px; overflow: hidden; display: flex; align-items: center; justify-content: center; background: #f8fafc; margin: 0 auto; }
    .photo-cap { font-size: 8px; font-weight: 700; color: #64748b; margin-top: 2px; }
    .bio-grid { flex: 1; display: grid; grid-template-columns: 1fr 1fr; gap: 4px 10px; font-size: 10.5px; align-content: center; }
    .lbl { color: #64748b; }
    .grade-box { width: 186px; flex-shrink: 0; border: 1px solid #94a3b8; border-radius: 5px; background: #fff; font-size: 8.6px; display: flex; flex-direction: column; overflow: hidden; }
    .grade-title { font-weight: 800; text-align: center; background: #f1f5f9; border-bottom: 1px solid #cbd5e1; padding: 3px 6px; color: #1e293b; }
    .grade-rows { flex: 1; display: flex; flex-direction: column; }
    .grade-pair { flex: 1; display: grid; grid-template-columns: 1fr 1fr; border-bottom: 1px solid #e2e8f0; font-variant-numeric: tabular-nums; }
    .grade-pair:nth-child(even) { background: #f8fafc; }
    .grade-pair > div { display: flex; align-items: center; justify-content: center; padding: 2px 3px; text-align: center; white-space: nowrap; }
    .grade-pair > div:first-child { border-right: 1px solid #e2e8f0; }
    .grade-fail { display: flex; align-items: center; justify-content: center; padding: 3px 4px; text-align: center; background: #fff1f2; color: #be123c; font-weight: 700; font-variant-numeric: tabular-nums; }
    table { width: 100%; border-collapse: collapse; font-size: 10.5px; margin: 6px 0; }
    th, td { border: 1px solid #94a3b8; padding: 4px 6px; text-align: center; }
    th { background: #f1f5f9; font-weight: 800; font-size: 9.5px; text-transform: uppercase; border-color: #64748b; }
    .summary-box { margin: 8px 0; padding: 7px 10px; background: #f8fafc; border: 1px solid #cbd5e1; border-radius: 6px; font-size: 10.5px; }
    .summary-row { display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px; }
    .merit-row { margin-top: 5px; padding-top: 5px; border-top: 1px solid #e2e8f0; display: flex; flex-wrap: wrap; justify-content: space-between; gap: 8px; }
    .sigs { margin-top: 22px; padding-top: 10px; border-top: 1px solid #cbd5e1; display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; text-align: center; font-size: 9.8px; }
    .sig-slot { height: 42px; display: flex; flex-direction: column; align-items: center; justify-content: flex-end; margin-bottom: 2px; }
    .sig-line { border-top: 1px solid #64748b; padding-top: 3px; font-weight: 700; }
    .tx-school-head { text-align: center; margin-bottom: 6px; color: #000; font-family: system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans Bengali', sans-serif; }
    .tx-school-head h1 { margin: 0; font-size: 16.5px; font-weight: 800; line-height: 1.2; letter-spacing: 0.01em; color: #000; }
    .tx-school-head h2 { margin: 1px 0 0; font-size: 11px; font-weight: 700; line-height: 1.2; color: #111; letter-spacing: 0.03em; }
    .tx-addr { margin-top: 2px; font-size: 11px; font-weight: 700; color: #000; line-height: 1.25; }
    .tx-meta { margin-top: 1px; font-size: 10.5px; font-weight: 700; color: #000; line-height: 1.25; }
    .tx-mid-row { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin: 4px 0 10px 0; }
    .tx-photo-col { width: 148px; flex-shrink: 0; display: flex; justify-content: flex-start; align-items: flex-start; }
    .tx-photo-box { width: 88px; height: 106px; border: 1.5px solid #cbd5e1; background: #fff; overflow: hidden; display: flex; align-items: center; justify-content: center; }
    .tx-center-col { flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; text-align: center; }
    .tx-logo { width: 78px; height: 78px; object-fit: contain; display: block; margin-bottom: 6px; }
    .tx-title { font-family: system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans Bengali', sans-serif; font-size: 14.5px; font-weight: 800; color: #000; border-bottom: 1.5px solid #334155; padding: 0 8px 2px; display: inline-block; line-height: 1.2; }
    .tx-grade-col { width: 148px; flex-shrink: 0; display: flex; justify-content: flex-end; }
    .tx-grade-tbl { width: 144px; border-collapse: collapse; margin: 0; font-family: system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans Bengali', sans-serif; font-size: 9.2px; color: #000; }
    .tx-grade-tbl th, .tx-grade-tbl td { border: 1px solid #334155; padding: 2px 5px; text-align: center; background: #fff; line-height: 1.25; font-variant-numeric: tabular-nums; }
    .tx-grade-tbl th { font-weight: 700; text-transform: none; font-size: 9.2px; }
    .tx-info-tbl { width: 100%; border-collapse: collapse; margin: 4px 0 8px 0; font-family: system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans Bengali', sans-serif; font-size: 10.6px; color: #000; }
    .tx-info-tbl td { border: none; padding: 2px 2px; text-align: left; vertical-align: top; line-height: 1.3; }
    .tx-lbl { width: 104px; font-weight: 700; white-space: nowrap; color: #000; }
    .tx-lbl-r { width: 92px; font-weight: 700; white-space: nowrap; color: #000; }
    .tx-sep { width: 12px; font-weight: 700; text-align: center; }
    .tx-val { font-weight: 500; color: #000; }
    .tx-val-l { width: 34%; font-weight: 500; color: #000; padding-right: 12px; }
    .tx-val-r { font-weight: 500; color: #000; }
    .sheet-secondary { border: 3px double #000; border-radius: 0; font-family: Georgia, 'Times New Roman', 'Noto Sans Bengali', serif; color: #000; min-height: 277mm; }
    .sec-table { width: 100%; border-collapse: collapse; font-size: 10.4px; margin: 10px 0 8px 0; color: #000; }
    .sec-table th, .sec-table td { border: 1px solid #000; padding: 5px 6px; text-align: center; }
    .sec-table tr { break-inside: avoid; page-break-inside: avoid; }
    .sec-table th { background: #f1f5f9; font-weight: 700; font-size: 9.9px; text-transform: none; }
    .sec-summary { width: 100%; border-collapse: collapse; border: 2px solid #000; font-size: 9.8px; margin: 10px 0 8px 0; color: #000; break-inside: avoid; page-break-inside: avoid; }
    .sec-summary th, .sec-summary td { border: 1px solid #000; padding: 5px 4px; text-align: center; font-weight: 700; text-transform: none; background: #fff; font-variant-numeric: tabular-nums; }
    .sec-summary td { font-size: 10.3px; }
    .sec-sigs-wrap { margin-top: auto; padding-top: 34px; break-inside: avoid; page-break-inside: avoid; }
    .sec-sigs { display: grid; grid-template-columns: repeat(4, 1fr); gap: 14px; text-align: center; font-size: 10px; color: #000; align-items: start; }
    .sec-sig-line { border-top: 1px solid #000; padding-top: 4px; font-weight: 700; }
    .sec-verify-bar { margin-top: 12px; padding-top: 8px; border-top: 1px dashed #cbd5e1; display: flex; align-items: center; gap: 10px; }
    .sec-qr-box { width: 52px; height: 52px; padding: 1px; background: #fff; border: 1px solid #475569; border-radius: 3px; flex-shrink: 0; line-height: 0; }
    .sec-verify-meta { font-family: system-ui, -apple-system, 'Segoe UI', Roboto, 'Noto Sans Bengali', sans-serif; line-height: 1.25; }
    .sec-verify-title { font-size: 8.5px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.04em; color: #0f172a; }
    .sec-verify-line { font-size: 8px; color: #475569; font-family: monospace; margin-top: 1px; }
    .sec-footer-note { margin: 0 0 0 auto; text-align: right; font-size: 8.8px; font-style: italic; color: #334155; }
    @media print {
      html, body { width: 210mm; background: #fff; padding: 0; margin: 0; }
      .print-bar { display: none !important; }
      .sheet { max-width: none; width: 100%; margin: 0; border-radius: 0; padding: 12px 14px; }
      .sheet-secondary { min-height: 277mm; }
    }
  </style>
</head>
<body>
  <div class="print-bar">
    <span style="font-weight:700;font-size:12px;">${safeTitle} (${studentsToRender.length})</span>
    <button class="btn-print" onclick="window.print()">Print All / Save as PDF</button>
  </div>
  ${sheetsHtml}
</body>
</html>`;
}
