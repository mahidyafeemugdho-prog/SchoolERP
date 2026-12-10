import { ClassInfo, ClassLevel, Staff, Student, Subject } from '../types';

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

export function classHasGroups(className: string, classes: ClassInfo[]): boolean {
  const clean = (className || '').trim().toLowerCase();
  const matched = classes.find((c) => (c.name || '').trim().toLowerCase() === clean);
  if (matched) {
    return Boolean(matched.hasGroups);
  }
  return ['Class 9', 'Class 10'].includes(className);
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

/**
 * Returns subjects applicable to a student based on class, secondary group,
 * and assigned optional/4th subject.
 */
export function getSubjectsForStudentProfile(
  student: Student,
  allClassSubjects: Subject[],
  academicClasses?: ClassInfo[]
): Subject[] {
  if (!student) return allClassSubjects;
  const hasSecondaryGroups = academicClasses
    ? classHasGroups(student.className, academicClasses)
    : ['Class 9', 'Class 10'].includes(student.className);
  if (!hasSecondaryGroups) {
    return allClassSubjects;
  }
  const sGroup = (student.group || 'Science').toLowerCase();
  const chosenOptionalId = (student.optionalSubjectId || '').trim();

  return allClassSubjects.filter((sub) => {
    if (chosenOptionalId && sub.id === chosenOptionalId) return true;
    if (chosenOptionalId && sub.isOptional && sub.id !== chosenOptionalId) return false;
    if (!sub.group || sub.group === 'General') return true;
    const subGroup = sub.group.toLowerCase();
    if (sGroup.includes('science') && subGroup.includes('science')) return true;
    if ((sGroup.includes('commerce') || sGroup.includes('business')) && (subGroup.includes('commerce') || subGroup.includes('business'))) return true;
    if ((sGroup.includes('humanities') || sGroup.includes('arts')) && (subGroup.includes('humanities') || subGroup.includes('arts'))) return true;
    if (sGroup.includes('vocational') && subGroup.includes('vocational')) return true;
    return subGroup === sGroup;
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

