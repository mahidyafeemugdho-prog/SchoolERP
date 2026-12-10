import { ClassInfo, ClassLevel, ExamScheduleItem, GroupType, Staff, Student, Subject } from '../types';
import { NormalizedReligion, normalizeStudentReligion } from './studentDemographics';

export const DEFAULT_CLASS_LEVELS: ClassLevel[] = [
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
];

function synthesizeDefaultClassInfos(): ClassInfo[] {
  return DEFAULT_CLASS_LEVELS.map((name, idx) => ({
    id: `fallback_${name.toLowerCase().replace(/\s+/g, '_')}`,
    name,
    nameBn: name,
    order: idx,
    sections: ['A', 'B'],
    shifts: ['Morning', 'Day'],
    hasGroups: name === 'Class 9' || name === 'Class 10',
    isActive: true,
  }));
}

/**
 * Returns sorted ClassInfo entries sourced from Academic Structure (StorageService.getClasses()).
 * By default returns only active classes (isActive !== false), falling back to all classes
 * if every class is temporarily inactive, or default class levels if list is empty.
 */
export function getManagedClassList(
  classes: ClassInfo[],
  options?: { includeInactive?: boolean }
): ClassInfo[] {
  if (!Array.isArray(classes) || classes.length === 0) {
    return synthesizeDefaultClassInfos();
  }
  const sorted = [...classes].sort((a, b) => (a.order ?? 0) - (b.order ?? 0));
  if (options?.includeInactive) {
    return sorted;
  }
  const activeOnly = sorted.filter((c) => c.isActive !== false);
  return activeOnly.length > 0 ? activeOnly : sorted;
}

export function getManagedClassNames(
  classes: ClassInfo[],
  options?: { includeInactive?: boolean }
): ClassLevel[] {
  const seen = new Set<string>();
  const result: ClassLevel[] = [];
  for (const cls of getManagedClassList(classes, options)) {
    const trimmed = (cls.name || '').trim();
    if (trimmed && !seen.has(trimmed)) {
      seen.add(trimmed);
      result.push(trimmed as ClassLevel);
    }
  }
  return result;
}

export function getSectionsForClass(className: string, classes: ClassInfo[]): string[] {
  const clean = (className || '').trim().toLowerCase();
  const matched = classes.find((c) => (c.name || '').trim().toLowerCase() === clean);
  if (matched && Array.isArray(matched.sections) && matched.sections.length > 0) {
    return matched.sections;
  }
  return ['A', 'B', 'C'];
}

export function classHasGroups(className: string, classes: ClassInfo[] = []): boolean {
  const clean = (className || '').trim().toLowerCase();
  if (!clean) return false;
  const matched = (classes || []).find((c) => (c.name || '').trim().toLowerCase() === clean);
  if (matched) {
    return Boolean(matched.hasGroups);
  }
  return clean === 'class 9' || clean === 'class 10';
}

export function resolveEffectiveStudentGroup(
  student: (Pick<Student, 'className'> & Partial<Pick<Student, 'group'>>) | null | undefined,
  academicClasses: ClassInfo[] = []
): GroupType | undefined {
  if (!student || !classHasGroups(student.className, academicClasses)) {
    return undefined;
  }
  const raw = (student.group || '').trim();
  if (!raw) return undefined;
  const lower = raw.toLowerCase();
  if (lower === 'general' || raw === 'সাধারণ') {
    return undefined;
  }
  return raw as GroupType;
}

export function sanitizeStudentGroupForClass<T extends Partial<Student>>(
  student: T,
  academicClasses: ClassInfo[] = []
): T {
  const cls = (student.className || '').trim();
  if (!cls || classHasGroups(cls, academicClasses)) {
    return student;
  }
  const hasStaleGroup = Boolean(student.group && String(student.group).trim() !== '');
  const hasStaleOptional = Boolean(
    student.optionalSubjectId && String(student.optionalSubjectId).trim() !== ''
  );
  if (!hasStaleGroup && !hasStaleOptional) {
    return student;
  }
  const cleaned = { ...student };
  delete cleaned.group;
  delete cleaned.optionalSubjectId;
  return cleaned;
}

export function isEarlyChildhoodClass(className: string): boolean {
  return /^(play|nurany|nursery|kg|prep|pre-?primary)/i.test((className || '').trim());
}

export function formatClassOptionLabel(cls: ClassInfo, language: 'bn' | 'en'): string {
  const en = (cls.name || '').trim();
  const bn = (cls.nameBn || '').trim();
  if (language === 'bn' && bn && bn !== en) {
    return `${en} (${bn})`;
  }
  return en;
}

export function buildClassSequence(classes: ClassInfo[]): string[] {
  return getManagedClassNames(classes, { includeInactive: false });
}

export type CanonicalAcademicGroup =
  | 'general'
  | 'science'
  | 'commerce'
  | 'humanities'
  | 'vocational'
  | string;

/**
 * Normalizes stream/group names across NCTB aliases:
 * - Business Studies / Commerce -> 'commerce'
 * - Humanities / Arts -> 'humanities'
 * - Science -> 'science'
 * - Vocational -> 'vocational'
 * - Empty / All / General / Compulsory -> 'general'
 */
export function normalizeAcademicGroup(group?: string | null): CanonicalAcademicGroup {
  const g = (group || '').trim().toLowerCase();
  if (
    !g ||
    g === 'all' ||
    g === 'general' ||
    g === 'compulsory' ||
    g === 'সকল' ||
    g === 'সাধারণ' ||
    g === 'আবশ্যিক'
  ) {
    return 'general';
  }
  if (g.includes('science') || g.includes('বিজ্ঞান')) return 'science';
  if (
    g.includes('commerce') ||
    g.includes('business') ||
    g.includes('ব্যবসায়') ||
    g.includes('ব্যবসায়') ||
    g.includes('বাণিজ্য')
  ) {
    return 'commerce';
  }
  if (g.includes('humanities') || g.includes('arts') || g.includes('মানবিক')) {
    return 'humanities';
  }
  if (
    g.includes('vocational') ||
    g.includes('technical') ||
    g.includes('ভোকেশনাল') ||
    g.includes('কারিগরি')
  ) {
    return 'vocational';
  }
  return g;
}

export function doesAcademicGroupMatch(
  itemGroup?: string | null,
  studentGroup?: string | null
): boolean {
  const normItem = normalizeAcademicGroup(itemGroup);
  if (normItem === 'general') return true;
  const normStudent = normalizeAcademicGroup(studentGroup || 'Science');
  return normItem === normStudent;
}

export interface ReligionClassifiableItem {
  code?: string;
  subjectCode?: string;
  nameEn?: string;
  nameBn?: string;
  subjectNameEn?: string;
  subjectNameBn?: string;
}

const NCTB_ISLAM_SUBJECT_CODES = new Set(['111', '306', '406', '506', '069', '079', '089']);

function detectExplicitSubjectReligion(item: ReligionClassifiableItem): NormalizedReligion | null {
  const text = `${item.nameEn || item.subjectNameEn || ''} ${item.nameBn || item.subjectNameBn || ''}`.trim();
  if (!text) return null;
  if (/\b(hindu|hinduism|sanatan)\b|হিন্দু|সনাতন/i.test(text)) return 'hinduism';
  if (/\b(buddhist|buddhism)\b|বৌদ্ধ/i.test(text)) return 'buddhism';
  if (/\b(christian|christianity)\b|খ্রিস্ট|খ্রিষ্ট/i.test(text)) return 'christianity';
  if (/\b(islam|islamic|muslim|islamiat|quran)\b|ইসলাম|মুসলিম|কুরআন/i.test(text)) return 'islam';
  return null;
}

export function hasMultipleReligionSubjects(items: ReligionClassifiableItem[]): boolean {
  if (!Array.isArray(items) || items.length === 0) return false;
  const seen = new Set<NormalizedReligion>();
  for (const item of items) {
    const rel = detectExplicitSubjectReligion(item);
    if (rel) {
      if (rel === 'hinduism' || rel === 'buddhism' || rel === 'christianity') {
        return true;
      }
      seen.add(rel);
      if (seen.size > 1) return true;
    }
  }
  return false;
}

export function classifySubjectReligion(
  item: ReligionClassifiableItem,
  hasMultiReligionSubjectsInClass: boolean
): NormalizedReligion | null {
  const explicit = detectExplicitSubjectReligion(item);
  if (explicit) return explicit;

  const text = `${item.nameEn || item.subjectNameEn || ''} ${item.nameBn || item.subjectNameBn || ''}`.trim();
  const code = String(item.code || item.subjectCode || '').trim();
  const isGenericReligionTitle = /\breligion\b|ধর্ম\s*ও\s*নৈতিক|ধর্ম/i.test(text);

  if (isGenericReligionTitle && (NCTB_ISLAM_SUBJECT_CODES.has(code) || hasMultiReligionSubjectsInClass)) {
    return 'islam';
  }
  return null;
}

export function isSubjectMatchingStudentReligion(
  item: ReligionClassifiableItem,
  studentReligion: string | undefined | null,
  hasMultiReligionSubjectsInClass: boolean
): boolean {
  const subjectRel = classifySubjectReligion(item, hasMultiReligionSubjectsInClass);
  if (!subjectRel) return true;
  const cleanStudentRel = (studentReligion || '').trim();
  const stdRel = normalizeStudentReligion(cleanStudentRel || 'Islam');
  return subjectRel === stdRel;
}

/**
 * Determines whether a given subject acts as a student's 4th / Optional subject.
 * Explicit student-level assignment (`student.optionalSubjectId`) takes precedence
 * over the catalog-level `subject.isOptional` flag.
 */
export function isStudentOptionalSubject(
  student?: Pick<Student, 'optionalSubjectId'> | null,
  subject?: Pick<Subject, 'id' | 'isOptional'> | null
): boolean {
  if (!student || !subject) return false;
  if (student.optionalSubjectId && student.optionalSubjectId.trim().length > 0) {
    return student.optionalSubjectId === subject.id;
  }
  return Boolean(subject.isOptional);
}

function areSameClassSubject(a: Pick<Subject, 'id' | 'className' | 'code' | 'nameEn' | 'nameBn'>, b: Pick<Subject, 'id' | 'className' | 'code' | 'nameEn' | 'nameBn'>): boolean {
  if (a.id && b.id && a.id === b.id) return true;
  const clsA = (a.className || '').trim().toLowerCase();
  const clsB = (b.className || '').trim().toLowerCase();
  if (clsA && clsB && clsA !== clsB) return false;

  const codeA = (a.code || '').trim().toLowerCase();
  const codeB = (b.code || '').trim().toLowerCase();
  if (codeA && codeB && codeA !== '-' && codeA !== 'n/a' && codeA === codeB) {
    return true;
  }

  const enA = (a.nameEn || '').trim().toLowerCase();
  const enB = (b.nameEn || '').trim().toLowerCase();
  if (enA && enB && enA === enB) {
    return true;
  }

  const bnA = (a.nameBn || '').trim().toLowerCase();
  const bnB = (b.nameBn || '').trim().toLowerCase();
  if (bnA && bnB && bnA === bnB) {
    return true;
  }

  return false;
}

/**
 * Places optional/4th subject(s) at the very bottom of a student's marksheet subject list,
 * preserving the original relative order of compulsory subjects and optional subjects,
 * and removing any duplicate compulsory copy of an optional/4th subject.
 */
export function sortSubjectsWithOptionalLast(
  student: Pick<Student, 'optionalSubjectId'> | null | undefined,
  subjectsList: Subject[]
): Subject[] {
  if (!Array.isArray(subjectsList) || subjectsList.length === 0) return [];
  const compulsory: Subject[] = [];
  const optional: Subject[] = [];

  for (const sub of subjectsList) {
    if (isStudentOptionalSubject(student, sub)) {
      if (!optional.some((existing) => areSameClassSubject(existing, sub))) {
        optional.push(sub);
      }
    } else {
      compulsory.push(sub);
    }
  }

  const dedupedCompulsory: Subject[] = [];
  for (const sub of compulsory) {
    if (optional.some((opt) => areSameClassSubject(opt, sub))) {
      continue;
    }
    if (!dedupedCompulsory.some((existing) => areSameClassSubject(existing, sub))) {
      dedupedCompulsory.push(sub);
    }
  }

  return [...dedupedCompulsory, ...optional];
}

/**
 * Returns subjects applicable to a student based on class, religion, secondary group,
 * and assigned optional/4th subject.
 */
export function getSubjectsForStudentProfile(
  student:
    | (Pick<Student, 'className'> & Partial<Pick<Student, 'group' | 'religion' | 'optionalSubjectId'>>)
    | null
    | undefined,
  allClassSubjects: Subject[],
  academicClasses?: ClassInfo[]
): Subject[] {
  if (!student) return allClassSubjects;
  const hasSecondaryGroups = academicClasses
    ? classHasGroups(student.className, academicClasses)
    : ['Class 9', 'Class 10'].includes(student.className);
  const chosenOptionalId = (student.optionalSubjectId || '').trim();
  const chosenOptionalSub = chosenOptionalId
    ? allClassSubjects.find((s) => s.id === chosenOptionalId)
    : undefined;
  const optionalPoolSubs = allClassSubjects.filter((s) => Boolean(s.isOptional));
  const hasMultiReligions = hasMultipleReligionSubjects(allClassSubjects);

  const filtered = allClassSubjects.filter((sub) => {
    if (!isSubjectMatchingStudentReligion(sub, student.religion, hasMultiReligions)) {
      return false;
    }
    if (!hasSecondaryGroups) {
      return true;
    }
    if (chosenOptionalId && sub.id === chosenOptionalId) return true;
    if (chosenOptionalId && chosenOptionalSub && areSameClassSubject(sub, chosenOptionalSub)) {
      return false;
    }
    if (chosenOptionalId && sub.isOptional && sub.id !== chosenOptionalId) return false;
    if (
      chosenOptionalId &&
      optionalPoolSubs.some((optSub) => optSub.id !== chosenOptionalId && areSameClassSubject(sub, optSub))
    ) {
      return false;
    }
    return doesAcademicGroupMatch(sub.group, student.group || 'Science');
  });

  // Deduplicate any duplicate subject definitions in the same class, keeping the highest-priority entry
  const deduped: Subject[] = [];
  for (const sub of filtered) {
    const existingIdx = deduped.findIndex((item) => areSameClassSubject(item, sub));
    if (existingIdx === -1) {
      deduped.push(sub);
    } else {
      const existing = deduped[existingIdx];
      const existingIsChosen = Boolean(chosenOptionalId && existing.id === chosenOptionalId);
      const subIsChosen = Boolean(chosenOptionalId && sub.id === chosenOptionalId);
      if (subIsChosen && !existingIsChosen) {
        deduped[existingIdx] = sub;
      } else if (!existingIsChosen && sub.isOptional && !existing.isOptional) {
        deduped[existingIdx] = sub;
      }
    }
  }
  return deduped;
}

function doesRoutineItemMatchCatalogSubject(item: ExamScheduleItem, sub: Subject): boolean {
  const itemCode = (item.subjectCode || '').trim().toLowerCase();
  const subCode = (sub.code || '').trim().toLowerCase();
  const itemName = (item.subjectNameEn || '').trim().toLowerCase();
  const subName = (sub.nameEn || '').trim().toLowerCase();
  const codeMatch = Boolean(itemCode && subCode && itemCode === subCode);
  const nameMatch = Boolean(itemName && subName && itemName === subName);
  if (codeMatch && nameMatch) return true;
  if (codeMatch && item.group && sub.group) {
    return normalizeAcademicGroup(item.group) === normalizeAcademicGroup(sub.group);
  }
  if (codeMatch && !item.group) return true;
  if (nameMatch && !itemCode) return true;
  return false;
}

/**
 * Filters exam routine items strictly for an individual student (Admit Card / Student Portal):
 * - Matches student's secondary stream/group (Science / Business Studies-Commerce / Humanities-Arts / Vocational)
 * - Filters religion subjects to match student.religion (Islam, Hindu, Buddhist, Christian)
 * - Respects student.optionalSubjectId (includes chosen 4th subject, excludes other isOptional subjects)
 */
export function filterExamRoutinesForStudent(
  routines: ExamScheduleItem[],
  student:
    | (Pick<Student, 'className'> & Partial<Pick<Student, 'group' | 'religion' | 'optionalSubjectId'>>)
    | null
    | undefined,
  allSubjects: Subject[] = [],
  academicClasses?: ClassInfo[]
): ExamScheduleItem[] {
  if (!Array.isArray(routines) || routines.length === 0 || !student) {
    return routines || [];
  }

  const classScopedSubjects = (allSubjects || []).filter(
    (s) => !s.className || s.className === student.className
  );
  const hasSecondaryGroups = academicClasses
    ? classHasGroups(student.className, academicClasses)
    : ['Class 9', 'Class 10'].includes(student.className);
  const hasMultiReligions =
    hasMultipleReligionSubjects(routines) || hasMultipleReligionSubjects(classScopedSubjects);

  const chosenOptionalId = (student.optionalSubjectId || '').trim();
  const chosenOptionalSub = chosenOptionalId
    ? classScopedSubjects.find((s) => s.id === chosenOptionalId)
    : undefined;

  return routines.filter((item) => {
    // 1. Religion filter applies across all classes (Class 3-10, etc.)
    if (!isSubjectMatchingStudentReligion(item, student.religion, hasMultiReligions)) {
      return false;
    }

    if (!hasSecondaryGroups) {
      return true;
    }

    const matchingCatalogSubs = classScopedSubjects.filter((s) =>
      doesRoutineItemMatchCatalogSubject(item, s)
    );

    // 2. Explicit 4th/optional subject handling
    if (chosenOptionalId && chosenOptionalSub) {
      if (doesRoutineItemMatchCatalogSubject(item, chosenOptionalSub)) {
        return true;
      }
      if (matchingCatalogSubs.some((s) => s.isOptional)) {
        return false;
      }
    }

    // 3. Group / stream matching (prefer explicit item.group when non-general)
    const itemGroupNorm = normalizeAcademicGroup(item.group);
    if (itemGroupNorm !== 'general') {
      return doesAcademicGroupMatch(item.group, student.group || 'Science');
    }

    // Fallback: if routine item had empty group, check catalog subject metadata
    if (matchingCatalogSubs.length > 0) {
      return matchingCatalogSubs.some((s) =>
        doesAcademicGroupMatch(s.group, student.group || 'Science')
      );
    }

    return true;
  });
}

export function toggleAssignedClass(assignedClasses: string[] | undefined, className: string): string[] {
  const clean = (className || '').trim();
  const current = Array.isArray(assignedClasses) ? assignedClasses.map((c) => c.trim()).filter(Boolean) : [];
  if (!clean) return current;
  if (current.includes(clean)) {
    return current.filter((c) => c !== clean);
  }
  return [...current, clean];
}

export function getClassTeachersForClass(staffList: Staff[], className: string): Staff[] {
  const clean = (className || '').trim();
  if (!clean || !Array.isArray(staffList)) return [];
  return staffList.filter(
    (s) => s.status === 'active' && Array.isArray(s.assignedClasses) && s.assignedClasses.includes(clean)
  );
}

export function applyClassTeachersForClass(
  staffList: Staff[],
  className: string,
  selectedStaffIds: string[]
): { updatedStaffList: Staff[]; changed: boolean } {
  const clean = (className || '').trim();
  if (!clean || !Array.isArray(staffList)) {
    return { updatedStaffList: staffList || [], changed: false };
  }
  const targetIds = new Set(selectedStaffIds);
  let changed = false;

  const updatedStaffList = staffList.map((member) => {
    const existing = Array.isArray(member.assignedClasses)
      ? member.assignedClasses.map((c) => c.trim()).filter(Boolean)
      : [];
    const currentlyAssigned = existing.includes(clean);
    const shouldBeAssigned = targetIds.has(member.id);

    if (shouldBeAssigned && !currentlyAssigned) {
      changed = true;
      return { ...member, assignedClasses: [...existing, clean] };
    }
    if (!shouldBeAssigned && currentlyAssigned) {
      changed = true;
      return { ...member, assignedClasses: existing.filter((c) => c !== clean) };
    }
    return member;
  });

  return { updatedStaffList, changed };
}

export interface DashboardClassCountItem {
  cls: string;
  bn: string;
  count: number;
}

const DEFAULT_BN_CLASS_NAMES: Record<string, string> = {
  nursery: 'প্লে / নার্সারি',
  'play nursery': 'প্লে / নার্সারি',
  play: 'প্লে',
  kg: 'কেজি (KG)',
  'class 1': '১ম শ্রেণি',
  'class 2': '২য় শ্রেণি',
  'class 3': '৩য় শ্রেণি',
  'class 4': '৪র্থ শ্রেণি',
  'class 5': '৫ম শ্রেণি',
  'class 6': '৬ষ্ঠ শ্রেণি',
  'class 7': '৭ম শ্রেণি',
  'class 8': '৮ম শ্রেণি',
  'class 9': '৯ম শ্রেণি',
  'class 10': '১০ম শ্রেণি',
};

/**
 * Builds the Dashboard class-wise student enrollment breakdown dynamically from
 * managed Academic Classes while preserving any extra/custom/case-variant class names
 * found among active students so the sum always matches activeStudents.length.
 */
export function buildDashboardClassCounts(
  classes: ClassInfo[],
  activeStudents: Array<Pick<Student, 'className'>>
): DashboardClassCountItem[] {
  const managed = getManagedClassList(classes, { includeInactive: false });
  const items: DashboardClassCountItem[] = managed.map((c) => {
    const cleanName = (c.name || '').trim();
    const key = cleanName.toLowerCase();
    const bnName =
      c.nameBn && c.nameBn.trim() && c.nameBn.trim().toLowerCase() !== key
        ? c.nameBn.trim()
        : DEFAULT_BN_CLASS_NAMES[key] || cleanName;
    return {
      cls: cleanName,
      bn: bnName,
      count: 0,
    };
  });

  const indexByLower = new Map<string, number>();
  items.forEach((item, idx) => {
    indexByLower.set(item.cls.toLowerCase(), idx);
  });

  for (const st of activeStudents || []) {
    const rawClass = (st.className || '').trim() || 'Unassigned';
    const lower = rawClass.toLowerCase();
    let targetIdx = indexByLower.get(lower);

    if (targetIdx === undefined && (lower === 'play nursery' || lower === 'play')) {
      targetIdx = indexByLower.get('nursery');
    }

    if (targetIdx !== undefined) {
      items[targetIdx].count += 1;
    } else {
      const bnName = DEFAULT_BN_CLASS_NAMES[lower] || rawClass;
      const newIdx = items.length;
      items.push({
        cls: rawClass,
        bn: bnName,
        count: 1,
      });
      indexByLower.set(lower, newIdx);
    }
  }

  return items;
}

