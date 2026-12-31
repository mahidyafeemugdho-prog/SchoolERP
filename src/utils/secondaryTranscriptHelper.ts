import { AttendanceRecord, MarksEntry, Subject } from '../types';
import {
  ComponentPassCheck,
  EvaluatedSubjectMark,
  calculateSubjectGrade,
  evaluateSubjectMark,
} from './grading';
import { MarksheetRowBreakdown, getMarksheetRowBreakdown } from './marksheetBreakdown';
import type { MarksheetLanguageMode } from './marksheetLocale';

function formatSubjectDisplayName(sub: Subject, mode: MarksheetLanguageMode): { primary: string; secondary?: string } {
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

export interface StudentAttendanceStats {
  workingDays: number;
  present: number;
  absent: number;
  hasData: boolean;
}

export interface SecondaryTranscriptPaperRow {
  sub: Subject;
  mark?: MarksEntry;
  breakdown?: MarksheetRowBreakdown;
  evalResult?: EvaluatedSubjectMark;
  displayPaperLabel: string;
  highestVal?: number;
}

export type SecondaryTranscriptGroupItem =
  | {
      kind: 'grouped';
      key: string;
      groupTitle: string;
      papers: SecondaryTranscriptPaperRow[];
      combinedTotal: number;
      combinedFullMarks: number;
      hasAnyMark: boolean;
      grade: string;
      gpa: number;
      isOptional: boolean;
      failedComponents?: ComponentPassCheck[];
      failReasonEn?: string;
      failReasonBn?: string;
    }
  | {
      kind: 'single';
      key: string;
      displaySubjectLabel: string;
      paper: SecondaryTranscriptPaperRow;
      hasAnyMark: boolean;
      grade: string;
      gpa: number;
      isOptional: boolean;
      failedComponents?: ComponentPassCheck[];
      failReasonEn?: string;
      failReasonBn?: string;
    };

/**
 * Returns true if the given class label represents Class 9 or Class 10
 * (supporting English, Bengali, and common Roman-numeral variants).
 */
export function isSecondaryTranscriptClass(className?: string | null): boolean {
  const clean = (className || '').trim().toLowerCase();
  if (!clean) return false;
  if (
    clean === 'class 9' ||
    clean === 'class 10' ||
    clean === 'class-9' ||
    clean === 'class-10' ||
    clean === 'class ix' ||
    clean === 'class x' ||
    clean === 'ix' ||
    clean === 'x' ||
    clean === '9' ||
    clean === '10' ||
    clean === 'ssc'
  ) {
    return true;
  }
  return /\b(class\s*(9|10|ix|x)|grade\s*(9|10)|ssc)\b|নবম|দশম|৯ম|১০ম|9ম|10ম/i.test(clean);
}

interface ParsedPaperInfo {
  baseKey: string;
  baseLabelEn: string;
  baseLabelBn: string;
  paperOrder: 1 | 2;
}

const COMBINED_PAPER_MARKER_RE =
  /(1st|1)\s*(&|and|\+)\s*(2nd|2)|(১ম|1st)\s*(ও|&|\+)\s*(২য়|২য়|2nd)/i;

function stripTrailingParenthetical(raw: string): string {
  return (raw || '').trim().replace(/\s*\([^)]*\)\s*$/, '').trim();
}

function parseMultiPaperSubject(sub: Subject): ParsedPaperInfo | null {
  const enRaw = (sub.nameEn || '').trim();
  const bnRaw = (sub.nameBn || '').trim();
  const en = stripTrailingParenthetical(enRaw);
  const bn = stripTrailingParenthetical(bnRaw);
  const combinedText = `${en} ${bn}`;

  // Skip already-combined subjects like "Bangla 1st & 2nd Paper" or "বাংলা ১ম ও ২য় পত্র"
  if (COMBINED_PAPER_MARKER_RE.test(combinedText)) {
    return null;
  }

  // English patterns: "Bangla 1st Paper", "Bangla 1st Paper (Charupath)", "English 2nd", "Bangla Paper 1"
  const enMatch =
    en.match(/^(.+?)\s+(1st|2nd|i|ii)\s*(?:paper)?$/i) ||
    en.match(/^(.+?)\s+paper\s*[-:]?\s*(1|2|i|ii)$/i);

  if (enMatch) {
    const rawBase = enMatch[1].trim();
    const rawOrder = enMatch[2].toLowerCase();
    const paperOrder: 1 | 2 | null =
      rawOrder === '1st' || rawOrder === '1' || rawOrder === 'i'
        ? 1
        : rawOrder === '2nd' || rawOrder === '2' || rawOrder === 'ii'
        ? 2
        : null;
    if (rawBase && paperOrder) {
      const bnBase = bn
        .replace(/\s*(১ম|২য়|২য়|1st|2nd)\s*(?:পত্র|paper)?$/i, '')
        .trim();
      return {
        baseKey: rawBase.toLowerCase().replace(/\s+/g, ' '),
        baseLabelEn: rawBase,
        baseLabelBn: bnBase || rawBase,
        paperOrder,
      };
    }
  }

  // Bengali patterns: "বাংলা ১ম পত্র", "বাংলা ১ম পত্র (চারুপাঠ)", "ইংরেজি ২য় পত্র", "বাংলা ২য়"
  const bnMatch = bn.match(/^(.+?)\s+(১ম|২য়|২য়)\s*(?:পত্র)?$/i);
  if (bnMatch) {
    const rawBaseBn = bnMatch[1].trim();
    const rawOrderBn = bnMatch[2];
    const paperOrder: 1 | 2 = rawOrderBn === '১ম' ? 1 : 2;
    const isBangla = /বাংলা/.test(rawBaseBn);
    const isEnglish = /ইংরেজি|ইংলিশ/.test(rawBaseBn);
    const baseKey = isBangla
      ? 'bangla'
      : isEnglish
      ? 'english'
      : rawBaseBn.toLowerCase().replace(/\s+/g, ' ');
    const baseLabelEn = isBangla ? 'Bangla' : isEnglish ? 'English' : en || rawBaseBn;
    return {
      baseKey,
      baseLabelEn,
      baseLabelBn: rawBaseBn,
      paperOrder,
    };
  }

  return null;
}

function getDisplayGroupTitle(info: ParsedPaperInfo, langMode: MarksheetLanguageMode): string {
  if (langMode === 'bn') return info.baseLabelBn || info.baseLabelEn;
  if (langMode === 'en') return info.baseLabelEn || info.baseLabelBn;
  if (
    info.baseLabelBn &&
    info.baseLabelEn &&
    info.baseLabelBn.toLowerCase() !== info.baseLabelEn.toLowerCase()
  ) {
    return `${info.baseLabelEn} (${info.baseLabelBn})`;
  }
  return info.baseLabelEn || info.baseLabelBn;
}

export function formatSecondarySubjectLabel(
  sub: Subject,
  isOptional: boolean,
  langMode: MarksheetLanguageMode
): string {
  const formatted = formatSubjectDisplayName(sub, langMode);
  const base =
    langMode === 'bilingual' && formatted.secondary
      ? `${formatted.primary} / ${formatted.secondary}`
      : formatted.primary;
  if (!isOptional) return base;
  if (/\(\s*(4th|৪র্থ)\s*\)/i.test(base)) return base;
  const tag = langMode === 'bn' ? ' (৪র্থ)' : '(4th)';
  return `${base}${tag}`;
}

export interface BuildSecondaryRowsParams {
  subjects: Subject[];
  getMark: (subjectId: string) => MarksEntry | undefined;
  isOptional: (sub: Subject) => boolean;
  highestMarksBySubject?: Record<string, number>;
  langMode: MarksheetLanguageMode;
  includeAdditionalSubject?: boolean;
}

const NCTB_PAPER_CODE_PAIRS: Array<{ firstCode: string; secondCode: string; baseKey: 'bangla' | 'english' }> = [
  { firstCode: '101', secondCode: '102', baseKey: 'bangla' },
  { firstCode: '107', secondCode: '108', baseKey: 'english' },
];

// Normalize base subject names so "Bangla" / "বাংলা" and "English" / "ইংরেজি" pair reliably
function normalizeBaseKey(raw: string): string {
  const clean = (raw || '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (clean === 'bangla' || clean === 'bengali' || clean === 'বাংলা') return 'bangla';
  if (clean === 'english' || clean === 'ইংরেজি' || clean === 'ইংলিশ') return 'english';
  return clean;
}

function stripPaperOrLegacySuffix(raw: string): string {
  return (raw || '')
    .trim()
    .replace(/\s*(1st|1)\s*(&|and|\+)\s*(2nd|2)\s*(?:paper)?$/i, '')
    .replace(/\s*(১ম|1st)\s*(ও|&|\+)\s*(২য়|২য়|2nd)\s*(?:পত্র|paper)?$/i, '')
    .replace(/\s*(1st|2nd|i|ii|১ম|২য়|২য়)\s*(?:paper|পত্র)?$/i, '')
    .trim();
}

interface PairedBucket {
  info: ParsedPaperInfo;
  isOpt: boolean;
  entries: { sub: Subject; order: 1 | 2; inferredFirstPaper?: boolean }[];
}

export function pairMultiPaperSubjects(
  subjects: Subject[],
  effectiveIsOptional: (sub: Subject) => boolean
): {
  bucketMap: Map<string, PairedBucket>;
  subToBucketKey: Map<string, string>;
} {
  const bucketMap = new Map<string, PairedBucket>();
  const subToBucketKey = new Map<string, string>();

  for (const sub of subjects) {
    const info = parseMultiPaperSubject(sub);
    if (!info) continue;
    const normKey = normalizeBaseKey(info.baseKey);
    const isOpt = effectiveIsOptional(sub);
    const mapKey = `${isOpt ? 'opt' : 'cmp'}:${normKey}`;
    const existing = bucketMap.get(mapKey);
    if (existing) {
      if (!existing.entries.some((e) => e.order === info.paperOrder)) {
        existing.entries.push({ sub, order: info.paperOrder });
        subToBucketKey.set(sub.id, mapKey);
      }
    } else {
      bucketMap.set(mapKey, {
        info: { ...info, baseKey: normKey },
        isOpt,
        entries: [{ sub, order: info.paperOrder }],
      });
      subToBucketKey.set(sub.id, mapKey);
    }
  }

  // Fallback pairing: when Paper 2 exists (e.g. "Bangla 2nd Paper" / code 102,
  // "English 2nd Paper" / code 108) and Paper 1 is stored as bare "Bangla" / "English"
  // or legacy "বাংলা ১ম ও ২য় পত্র" / "Bangla 1st & 2nd".
  for (const [mapKey, bucket] of bucketMap.entries()) {
    if (bucket.entries.length !== 1 || bucket.entries[0].order !== 2) continue;
    const secondSub = bucket.entries[0].sub;
    const secondCode = (secondSub.code || '').trim();
    const codePair = NCTB_PAPER_CODE_PAIRS.find((p) => p.secondCode === secondCode);
    const targetEn = normalizeBaseKey(bucket.info.baseLabelEn);
    const targetBn = normalizeBaseKey(bucket.info.baseLabelBn);

    const sibling = subjects.find((candidate) => {
      if (subToBucketKey.has(candidate.id)) return false;
      if (effectiveIsOptional(candidate) !== bucket.isOpt) return false;
      const candCode = (candidate.code || '').trim();
      if (codePair && candCode === codePair.firstCode) return true;

      const candEn = normalizeBaseKey(stripPaperOrLegacySuffix(candidate.nameEn || ''));
      const candBn = normalizeBaseKey(stripPaperOrLegacySuffix(candidate.nameBn || ''));
      return (
        (candEn && candEn === targetEn) ||
        (candBn && candBn === targetBn)
      );
    });

    if (sibling) {
      bucket.entries.push({ sub: sibling, order: 1, inferredFirstPaper: true });
      subToBucketKey.set(sibling.id, mapKey);
    }
  }

  return { bucketMap, subToBucketKey };
}

export interface ComputeCombinedGpaItemsParams {
  subjects: Subject[];
  getMark: (subjectId: string) => MarksEntry | undefined;
  isOptional: (sub: Subject) => boolean;
  singleMarkToGpaItem?: (
    mark: MarksEntry,
    sub: Subject,
    isOptional: boolean
  ) => { gpa: number; isFail: boolean; isOptional: boolean };
}

/**
 * Produces GPA items for an exam while combining paired 1st & 2nd paper subjects
 * (e.g. Bangla 1st + 2nd Paper, English 1st + 2nd Paper) into ONE combined grade/GP entry.
 * Single-paper subjects keep their individual mark GPA unchanged.
 */
export function computeCombinedPaperGpaItems({
  subjects,
  getMark,
  isOptional,
  singleMarkToGpaItem,
}: ComputeCombinedGpaItemsParams): { gpa: number; isFail: boolean; isOptional: boolean }[] {
  const { bucketMap, subToBucketKey } = pairMultiPaperSubjects(subjects, isOptional);
  const consumedIds = new Set<string>();
  const gpaItems: { gpa: number; isFail: boolean; isOptional: boolean }[] = [];

  for (const sub of subjects) {
    if (consumedIds.has(sub.id)) continue;
    const isOpt = isOptional(sub);
    const mapKey = subToBucketKey.get(sub.id) || null;
    const bucket = mapKey ? bucketMap.get(mapKey) : undefined;

    if (bucket && bucket.entries.length === 2) {
      bucket.entries.forEach((p) => consumedIds.add(p.sub.id));
      let combinedTotal = 0;
      let combinedFullMarks = 0;
      let anyMark = false;
      let hasPaperComponentFail = false;

      for (const { sub: pSub } of bucket.entries) {
        const m = getMark(pSub.id);
        if (!m) continue;
        const breakdown = getMarksheetRowBreakdown(m, pSub);
        const evalRes = evaluateSubjectMark(m, pSub);
        anyMark = true;
        combinedTotal += breakdown.total;
        combinedFullMarks += breakdown.fullMarks;
        if (evalRes.componentChecks.length > 1 && evalRes.failedComponents.length > 0) {
          hasPaperComponentFail = true;
        }
      }

      if (anyMark) {
        const combinedGradeInfo = hasPaperComponentFail
          ? { grade: 'F' as const, gpa: 0.0 }
          : calculateSubjectGrade(combinedTotal, combinedFullMarks || 200);
        gpaItems.push({
          gpa: combinedGradeInfo.gpa,
          isFail: hasPaperComponentFail || combinedGradeInfo.grade === 'F',
          isOptional: bucket.isOpt,
        });
      }
      continue;
    }

    consumedIds.add(sub.id);
    const m = getMark(sub.id);
    if (!m) continue;
    if (singleMarkToGpaItem) {
      gpaItems.push(singleMarkToGpaItem(m, sub, isOpt));
    } else {
      const evalRes = evaluateSubjectMark(m, sub);
      gpaItems.push({
        gpa: evalRes.gpa,
        isFail: !evalRes.isPassed || evalRes.grade === 'F',
        isOptional: isOpt,
      });
    }
  }

  return gpaItems;
}

/**
 * Groups paired 1st/2nd paper subjects (e.g. Bangla 1st & 2nd, English 1st & 2nd)
 * into merged rows for the unified academic transcript format while keeping
 * single-paper subjects as full-width name rows and computing combined Grade/GP
 * across paired papers. When `includeAdditionalSubject` is false (Nursery-Class 8),
 * no Additional Subject divider or (4th) label is emitted.
 */
export function buildSecondaryTranscriptRows({
  subjects,
  getMark,
  isOptional,
  highestMarksBySubject,
  langMode,
  includeAdditionalSubject = true,
}: BuildSecondaryRowsParams): {
  compulsoryItems: SecondaryTranscriptGroupItem[];
  additionalItems: SecondaryTranscriptGroupItem[];
  gpaItems: { gpa: number; isFail: boolean; isOptional: boolean }[];
  grandTotal: number;
  totalFullMarks: number;
  hasEnteredMarks: boolean;
} {
  const effectiveIsOptional = (sub: Subject) =>
    includeAdditionalSubject ? isOptional(sub) : false;
  const compulsoryItems: SecondaryTranscriptGroupItem[] = [];
  const additionalItems: SecondaryTranscriptGroupItem[] = [];
  const gpaItems: { gpa: number; isFail: boolean; isOptional: boolean }[] = [];

  let grandTotal = 0;
  let totalFullMarks = 0;
  let hasEnteredMarks = false;

  const { bucketMap, subToBucketKey } = pairMultiPaperSubjects(subjects, effectiveIsOptional);
  const consumedIds = new Set<string>();

  for (const sub of subjects) {
    if (consumedIds.has(sub.id)) continue;

    const isOpt = effectiveIsOptional(sub);
    const mapKey = subToBucketKey.get(sub.id) || null;
    const bucket = mapKey ? bucketMap.get(mapKey) : undefined;

    if (bucket && bucket.entries.length === 2) {
      const sortedPapers = [...bucket.entries].sort((a, b) => a.order - b.order);
      sortedPapers.forEach((p) => consumedIds.add(p.sub.id));

      let combinedTotal = 0;
      let combinedFullMarks = 0;
      let anyMark = false;
      const paperFailedComponents: ComponentPassCheck[] = [];
      const paperFailReasonsEn: string[] = [];
      const paperFailReasonsBn: string[] = [];

      const paperRows: SecondaryTranscriptPaperRow[] = sortedPapers.map(
        ({ sub: pSub, order, inferredFirstPaper }) => {
          const m = getMark(pSub.id);
          const breakdown = m ? getMarksheetRowBreakdown(m, pSub) : undefined;
          const evalResult = m ? evaluateSubjectMark(m, pSub) : undefined;
          if (m && breakdown) {
            anyMark = true;
            hasEnteredMarks = true;
            combinedTotal += breakdown.total;
            combinedFullMarks += breakdown.fullMarks;
            grandTotal += breakdown.total;
            totalFullMarks += breakdown.fullMarks;
            if (evalResult && evalResult.componentChecks.length > 1 && evalResult.failedComponents.length > 0) {
              paperFailedComponents.push(...evalResult.failedComponents);
              const pTagEn = `${order === 1 ? '1st' : '2nd'}`;
              const pTagBn = `${order === 1 ? '১ম' : '২য়'}`;
              paperFailReasonsEn.push(
                `${pTagEn}: ${evalResult.failedComponents.map((c) => `${c.labelEn} ${c.obtained}/${c.passMark}`).join(', ')}`
              );
              paperFailReasonsBn.push(
                `${pTagBn}: ${evalResult.failedComponents.map((c) => `${c.labelBn} ${c.obtained}/${c.passMark}`).join(', ')}`
              );
            }
          }
          const formattedName = formatSubjectDisplayName(pSub, langMode);
          const cleanPrimary = stripTrailingParenthetical(formattedName.primary);
          const paperLabelBn = `${bucket.info.baseLabelBn || bucket.info.baseLabelEn} ${order === 1 ? '১ম' : '২য়'} পত্র`;
          const paperLabelEn = `${bucket.info.baseLabelEn || bucket.info.baseLabelBn} ${order === 1 ? '1st' : '2nd'} Paper`;
          const displayPaperLabel = inferredFirstPaper
            ? langMode === 'bn'
              ? paperLabelBn
              : paperLabelEn
            : cleanPrimary || (langMode === 'bn' ? paperLabelBn : paperLabelEn);
          return {
            sub: pSub,
            mark: m,
            breakdown,
            evalResult,
            displayPaperLabel,
            highestVal: highestMarksBySubject?.[pSub.id],
          };
        }
      );

      const hasPaperComponentFail = paperFailedComponents.length > 0;
      const combinedGradeInfo = anyMark
        ? hasPaperComponentFail
          ? { grade: 'F' as const, gpa: 0.0, remarksEn: 'Fail', remarksBn: 'অনুত্তীর্ণ' }
          : calculateSubjectGrade(combinedTotal, combinedFullMarks || 200)
        : null;

      if (anyMark && combinedGradeInfo) {
        gpaItems.push({
          gpa: combinedGradeInfo.gpa,
          isFail: hasPaperComponentFail || combinedGradeInfo.grade === 'F',
          isOptional: isOpt,
        });
      }

      const item: SecondaryTranscriptGroupItem = {
        kind: 'grouped',
        key: `grp-${mapKey}`,
        groupTitle: getDisplayGroupTitle(bucket.info, langMode),
        papers: paperRows,
        combinedTotal,
        combinedFullMarks,
        hasAnyMark: anyMark,
        grade: combinedGradeInfo ? combinedGradeInfo.grade : '-',
        gpa: combinedGradeInfo ? combinedGradeInfo.gpa : 0,
        isOptional: isOpt,
        failedComponents: hasPaperComponentFail ? paperFailedComponents : undefined,
        failReasonEn: hasPaperComponentFail ? paperFailReasonsEn.join('; ') : undefined,
        failReasonBn: hasPaperComponentFail ? paperFailReasonsBn.join('; ') : undefined,
      };

      if (isOpt) {
        additionalItems.push(item);
      } else {
        compulsoryItems.push(item);
      }
      continue;
    }

    consumedIds.add(sub.id);
    const m = getMark(sub.id);
    const breakdown = m ? getMarksheetRowBreakdown(m, sub) : undefined;
    const evalResult = m ? evaluateSubjectMark(m, sub) : undefined;
    const anyMark = Boolean(m && breakdown);
    if (m && breakdown && evalResult) {
      hasEnteredMarks = true;
      grandTotal += breakdown.total;
      totalFullMarks += breakdown.fullMarks;
      gpaItems.push({
        gpa: evalResult.gpa,
        isFail: !evalResult.isPassed || evalResult.grade === 'F',
        isOptional: isOpt,
      });
    }

    const item: SecondaryTranscriptGroupItem = {
      kind: 'single',
      key: `sgl-${sub.id}`,
      displaySubjectLabel: formatSecondarySubjectLabel(sub, isOpt, langMode),
      paper: {
        sub,
        mark: m,
        breakdown,
        evalResult,
        displayPaperLabel: '',
        highestVal: highestMarksBySubject?.[sub.id],
      },
      hasAnyMark: anyMark,
      grade: evalResult ? evalResult.grade : '-',
      gpa: evalResult ? evalResult.gpa : 0,
      isOptional: isOpt,
      failedComponents: evalResult && evalResult.failedComponents.length > 0 ? evalResult.failedComponents : undefined,
      failReasonEn: evalResult?.failReasonEn,
      failReasonBn: evalResult?.failReasonBn,
    };

    if (isOpt) {
      additionalItems.push(item);
    } else {
      compulsoryItems.push(item);
    }
  }

  return {
    compulsoryItems,
    additionalItems,
    gpaItems,
    grandTotal,
    totalFullMarks,
    hasEnteredMarks,
  };
}

/**
 * Computes per-student Working Days / Present / Absent counts strictly from
 * recorded AttendanceRecord rows (scoped to the exam session year when available).
 */
export function buildStudentAttendanceStatsMap(
  attendanceRecords: AttendanceRecord[],
  studentIds: string[],
  sessionYear?: string | null
): Record<string, StudentAttendanceStats> {
  const result: Record<string, StudentAttendanceStats> = {};
  if (!Array.isArray(attendanceRecords) || attendanceRecords.length === 0 || studentIds.length === 0) {
    return result;
  }
  const targetSet = new Set(studentIds);
  const yearPrefix = sessionYear && /^\d{4}$/.test(sessionYear.trim()) ? sessionYear.trim() : '';

  const perStudentDays = new Map<string, Map<string, AttendanceRecord['status']>>();

  for (const rec of attendanceRecords) {
    if (!rec || rec.targetType === 'staff') continue;
    if (!rec.targetId || !targetSet.has(rec.targetId)) continue;
    if (yearPrefix && rec.date && /^\d{4}/.test(rec.date) && !rec.date.startsWith(yearPrefix)) {
      continue;
    }
    const dateKey = (rec.date || '').trim();
    if (!dateKey) continue;
    let dayMap = perStudentDays.get(rec.targetId);
    if (!dayMap) {
      dayMap = new Map();
      perStudentDays.set(rec.targetId, dayMap);
    }
    dayMap.set(dateKey, rec.status);
  }

  for (const sid of studentIds) {
    const dayMap = perStudentDays.get(sid);
    if (!dayMap || dayMap.size === 0) continue;
    let present = 0;
    let absent = 0;
    let workingDays = 0;
    for (const status of dayMap.values()) {
      workingDays++;
      if (status === 'Present' || status === 'Late') {
        present++;
      } else if (status === 'Absent') {
        absent++;
      }
    }
    result[sid] = {
      workingDays,
      present,
      absent,
      hasData: workingDays > 0,
    };
  }

  return result;
}

export function getTranscriptComment(
  hasEnteredMarks: boolean,
  isPassed: boolean,
  overallGrade: string,
  langMode: MarksheetLanguageMode
): string {
  if (!hasEnteredMarks) {
    return langMode === 'bn' ? 'অপেক্ষমাণ' : 'Pending';
  }
  if (!isPassed || overallGrade === 'F') {
    return langMode === 'bn' ? 'উন্নতি প্রয়োজন' : 'Needs Improvement';
  }
  switch (overallGrade) {
    case 'A+':
      return langMode === 'bn' ? 'অসাধারণ' : 'Outstanding';
    case 'A':
      return langMode === 'bn' ? 'খুব ভালো' : 'Very Good';
    case 'A-':
      return langMode === 'bn' ? 'ভালো' : 'Good';
    case 'B':
      return langMode === 'bn' ? 'সন্তোষজনক' : 'Satisfactory';
    case 'C':
      return langMode === 'bn' ? 'চলনসই' : 'Fair';
    case 'D':
      return langMode === 'bn' ? 'উত্তীর্ণ' : 'Pass';
    default:
      return langMode === 'bn' ? 'ভালো' : 'Good';
  }
}

export function getSecondaryTranscriptLabels(langMode: MarksheetLanguageMode) {
  if (langMode === 'bn') {
    return {
      subjects: 'বিষয়',
      papers: 'পত্র',
      fullMarks: 'পূর্ণমান',
      marksObtained: 'প্রাপ্ত নম্বর',
      cq: 'CQ',
      mcq: 'MCQ',
      practical: 'ব্যবহারিক',
      gTotal: 'মোট',
      grade: 'গ্রেড',
      gp: 'জিপি',
      highestMarks: 'সর্বোচ্চ নম্বর',
      additionalHeading: 'অতিরিক্ত / ৪র্থ বিষয়:',
      workingDays: 'কার্যদিবস',
      present: 'উপস্থিত',
      absent: 'অনুপস্থিত',
      totalMarks: 'মোট নম্বর',
      totalMarksObtained: 'মোট প্রাপ্ত নম্বর',
      percentage: 'শতকরা হার',
      gpa: 'জিপিএ',
      letterGrade: 'লেটার গ্রেড',
      classPosition: 'মেধা স্থান',
      comments: 'মন্তব্য',
      guardianSig: 'অভিভাবক',
      classTeacherSig: 'শ্রেণি শিক্ষক',
      coordinatorSig: 'সমন্বয়ক',
      principalSig: 'অধ্যক্ষ / প্রধান শিক্ষক',
      footerNote: 'এটি সম্পূর্ণ কম্পিউটার-জেনারেটেড একাডেমিক ট্রান্সক্রিপ্ট।',
    };
  }
  return {
    subjects: 'Subjects',
    papers: 'Papers',
    fullMarks: 'Full Marks',
    marksObtained: 'Marks Obtained',
    cq: 'CQ',
    mcq: 'MCQ',
    practical: 'Practical',
    gTotal: 'G. Total',
    grade: 'Grade',
    gp: 'GP',
    highestMarks: 'Highest Marks',
    additionalHeading: 'Additional Subject:',
    workingDays: 'Working Days',
    present: 'Present',
    absent: 'Absent',
    totalMarks: 'Total Marks',
    totalMarksObtained: 'Total Marks Obtained',
    percentage: 'Percentage',
    gpa: 'GPA',
    letterGrade: 'Letter Grade',
    classPosition: 'Class Position',
    comments: 'Comments',
    guardianSig: 'Guardian',
    classTeacherSig: 'Class Teacher',
    coordinatorSig: 'Coordinator',
    principalSig: 'Principal',
    footerNote: 'It is an absolutely computer-generated academic transcript.',
  };
}
