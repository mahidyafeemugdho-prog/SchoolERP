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
} from '../academicClasses';
import { ClassInfo, Staff } from '../../types';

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
});


