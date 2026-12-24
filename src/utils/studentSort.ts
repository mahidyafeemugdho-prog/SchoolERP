import { Student } from '../types';

export const CLASS_SEQUENCE_ORDER: string[] = [
  'Play',
  'Nurany',
  'Nursery',
  'KG',
  'Class 1',
  'Class 2',
  'Class 3',
  'Class 4',
  'Class 5',
  'Class 6',
  'Class 7',
  'Class 8',
  'Class 9',
  'Class 10',
  'Class 11',
  'Class 12',
];

const BENGALI_TO_ENGLISH_DIGITS: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

export function normalizeRollDigits(val?: string | number | null): string {
  if (val === undefined || val === null) return '';
  return String(val).replace(/[০-৯]/g, (d) => BENGALI_TO_ENGLISH_DIGITS[d] ?? d);
}

export function parseRollNumber(roll?: string | number | null): number {
  const normalized = normalizeRollDigits(roll).trim();
  if (!normalized) return Number.MAX_SAFE_INTEGER;
  const match = normalized.match(/\d+/);
  if (!match) return Number.MAX_SAFE_INTEGER;
  const parsed = parseInt(match[0], 10);
  return Number.isNaN(parsed) ? Number.MAX_SAFE_INTEGER : parsed;
}

export function compareRolls(rollA?: string | number | null, rollB?: string | number | null): number {
  const numA = parseRollNumber(rollA);
  const numB = parseRollNumber(rollB);
  if (numA !== numB) return numA - numB;

  const strA = normalizeRollDigits(rollA).trim();
  const strB = normalizeRollDigits(rollB).trim();
  return strA.localeCompare(strB, undefined, { numeric: true, sensitivity: 'base' });
}

export function getClassOrderIndex(className?: string | null): number {
  if (!className) return Number.MAX_SAFE_INTEGER;
  const clean = normalizeRollDigits(className).trim().toLowerCase();
  const exactIdx = CLASS_SEQUENCE_ORDER.findIndex((c) => c.toLowerCase() === clean);
  if (exactIdx !== -1) return exactIdx;

  const classMatch = clean.match(/class\s*(\d+)/);
  if (classMatch) {
    return 100 + parseInt(classMatch[1], 10);
  }
  return Number.MAX_SAFE_INTEGER;
}

export type SortableStudentLike = Pick<Student, 'roll' | 'className' | 'section' | 'nameEn'>;

export function compareStudentsByRoll(a: SortableStudentLike, b: SortableStudentLike): number {
  const rollDiff = compareRolls(a.roll, b.roll);
  if (rollDiff !== 0) return rollDiff;

  const clsA = getClassOrderIndex(a.className);
  const clsB = getClassOrderIndex(b.className);
  if (clsA !== clsB) return clsA - clsB;

  const secDiff = String(a.section || '').localeCompare(String(b.section || ''), undefined, {
    sensitivity: 'base',
  });
  if (secDiff !== 0) return secDiff;

  return String(a.nameEn || '').localeCompare(String(b.nameEn || ''), undefined, {
    sensitivity: 'base',
  });
}

export function normalizeSectionCode(section?: string | null): string {
  return String(section || 'A').trim().toUpperCase() || 'A';
}

export function normalizeRollComparisonKey(roll?: string | number | null): string {
  const normalized = normalizeRollDigits(roll).trim();
  if (!normalized) return '';
  if (/^\d+$/.test(normalized)) {
    return String(parseInt(normalized, 10));
  }
  return normalized.toLowerCase();
}

export function compareStudentsByClassAndRoll(
  a: SortableStudentLike,
  b: SortableStudentLike
): number {
  const clsA = getClassOrderIndex(a.className);
  const clsB = getClassOrderIndex(b.className);
  if (clsA !== clsB) return clsA - clsB;

  if (clsA === Number.MAX_SAFE_INTEGER) {
    const clsNameDiff = String(a.className || '').localeCompare(String(b.className || ''), undefined, {
      numeric: true,
      sensitivity: 'base',
    });
    if (clsNameDiff !== 0) return clsNameDiff;
  }

  const secDiff = normalizeSectionCode(a.section).localeCompare(
    normalizeSectionCode(b.section),
    undefined,
    { numeric: true, sensitivity: 'base' }
  );
  if (secDiff !== 0) return secDiff;

  const rollDiff = compareRolls(a.roll, b.roll);
  if (rollDiff !== 0) return rollDiff;

  return String(a.nameEn || '').localeCompare(String(b.nameEn || ''), undefined, {
    sensitivity: 'base',
  });
}

export function sortStudentsByRoll<T extends SortableStudentLike>(list: T[]): T[] {
  return [...list].sort(compareStudentsByRoll);
}

export function sortStudentsByClassAndRoll<T extends SortableStudentLike>(list: T[]): T[] {
  return [...list].sort(compareStudentsByClassAndRoll);
}

export function normalizeShiftCode(shift?: string | null): string {
  const clean = String(shift || 'Day').trim().toLowerCase();
  if (clean.startsWith('morn') || clean.includes('প্রভাতি')) return 'morning';
  if (clean.startsWith('day') || clean.includes('দিবা')) return 'day';
  if (clean.startsWith('eve') || clean.includes('সন্ধ্যা') || clean.includes('বৈকাল')) return 'evening';
  return clean || 'day';
}

export interface SectionRollScopeParams {
  className?: string | null;
  section?: string | null;
  shift?: string | null;
  session?: string | null;
  matchSession?: boolean;
  status?: Student['status'];
  padLength?: number;
}

function matchesRollScope(
  s: Partial<Pick<Student, 'className' | 'section' | 'shift' | 'session' | 'status'>>,
  {
    className,
    section = 'A',
    shift,
    session,
    matchSession,
    status = 'active',
  }: SectionRollScopeParams
): boolean {
  const targetCls = String(className || '').trim().toLowerCase();
  const targetSec = normalizeSectionCode(section);
  const targetStatus = status || 'active';
  const targetSession = String(session || '').trim();
  const shouldMatchSession =
    Boolean(targetSession) &&
    (matchSession === true || (matchSession === undefined && targetStatus !== 'active'));

  if (String(s.className || '').trim().toLowerCase() !== targetCls) return false;
  if (normalizeSectionCode(s.section) !== targetSec) return false;
  if ((s.status || 'active') !== targetStatus) return false;
  if (shift !== undefined && shift !== null && String(shift).trim() !== '') {
    if (normalizeShiftCode(s.shift) !== normalizeShiftCode(shift)) return false;
  }
  if (shouldMatchSession && String(s.session || targetSession).trim() !== targetSession) {
    return false;
  }
  return true;
}

/**
 * Returns the first available positive roll number (01, 02, 03, ...) for the given
 * class, section, and shift across active students (regardless of old/new session).
 */
export function getNextAvailableRollForSection(
  students: Array<Partial<Pick<Student, 'className' | 'section' | 'shift' | 'session' | 'status' | 'roll'>>>,
  params: SectionRollScopeParams
): string {
  const padLength = params.padLength ?? 2;
  const usedNumbers = new Set<number>();

  for (const s of students || []) {
    if (!matchesRollScope(s, params)) continue;
    const parsed = parseRollNumber(s.roll);
    if (parsed !== Number.MAX_SAFE_INTEGER && parsed > 0) {
      usedNumbers.add(parsed);
    }
  }

  let candidate = 1;
  while (usedNumbers.has(candidate)) {
    candidate++;
  }
  return String(candidate).padStart(padLength, '0');
}

export interface DuplicateRollCheckParams extends SectionRollScopeParams {
  roll?: string | number | null;
  excludeStudentId?: string;
}

export function isDuplicateRollInSection(
  students: Array<Partial<Pick<Student, 'id' | 'className' | 'section' | 'shift' | 'session' | 'status' | 'roll'>>>,
  params: DuplicateRollCheckParams
): boolean {
  const targetRollKey = normalizeRollComparisonKey(params.roll);
  if (!targetRollKey) return false;

  return (students || []).some((s) => {
    if (params.excludeStudentId && s.id === params.excludeStudentId) return false;
    if (!matchesRollScope(s, params)) return false;
    return normalizeRollComparisonKey(s.roll) === targetRollKey;
  });
}

/**
 * Detects any pre-existing duplicate rolls among active students in the same
 * (className, section, shift) regardless of session (e.g. old 2026 + new 2027 student
 * both holding Roll 01). Keeps the earliest-admitted student's roll unchanged and
 * reassigns later duplicates to the next available unique roll number.
 */
export function resolveDuplicateActiveRolls(students: Student[]): {
  students: Student[];
  changed: boolean;
  fixedCount: number;
} {
  if (!Array.isArray(students) || students.length < 2) {
    return { students, changed: false, fixedCount: 0 };
  }

  const groups = new Map<string, Student[]>();
  for (const s of students) {
    if ((s.status || 'active') !== 'active') continue;
    const key = `${String(s.className || '').trim().toLowerCase()}|${normalizeSectionCode(s.section)}|${normalizeShiftCode(s.shift)}`;
    const arr = groups.get(key);
    if (arr) arr.push(s);
    else groups.set(key, [s]);
  }

  const updatedRollById = new Map<string, string>();

  for (const group of groups.values()) {
    if (group.length < 2) continue;

    // Earliest admission date keeps its roll; ties broken by session, studentId, id
    const ordered = [...group].sort((a, b) => {
      const dateA = String(a.admissionDate || '9999-12-31');
      const dateB = String(b.admissionDate || '9999-12-31');
      if (dateA !== dateB) return dateA.localeCompare(dateB);
      const sesA = String(a.session || '');
      const sesB = String(b.session || '');
      if (sesA !== sesB) return sesA.localeCompare(sesB);
      return String(a.studentId || a.id).localeCompare(String(b.studentId || b.id));
    });

    const usedRollKeys = new Set<string>();
    const usedNumbers = new Set<number>();
    const duplicates: Student[] = [];

    for (const s of ordered) {
      const rollKey = normalizeRollComparisonKey(s.roll);
      const parsed = parseRollNumber(s.roll);
      if (rollKey && !usedRollKeys.has(rollKey)) {
        usedRollKeys.add(rollKey);
        if (parsed !== Number.MAX_SAFE_INTEGER && parsed > 0) {
          usedNumbers.add(parsed);
        }
      } else {
        duplicates.push(s);
      }
    }

    for (const dup of duplicates) {
      let candidate = 1;
      while (usedNumbers.has(candidate) || usedRollKeys.has(String(candidate))) {
        candidate++;
      }
      usedNumbers.add(candidate);
      usedRollKeys.add(String(candidate));
      updatedRollById.set(dup.id, String(candidate).padStart(2, '0'));
    }
  }

  if (updatedRollById.size === 0) {
    return { students, changed: false, fixedCount: 0 };
  }

  const next = students.map((s) => {
    const newRoll = updatedRollById.get(s.id);
    return newRoll !== undefined ? { ...s, roll: newRoll } : s;
  });

  return { students: next, changed: true, fixedCount: updatedRollById.size };
}

