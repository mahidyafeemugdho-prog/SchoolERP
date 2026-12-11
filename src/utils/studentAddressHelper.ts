import { SchoolProfile, Student } from '../types';

export const LEGACY_PLACEHOLDER_ADDRESSES = new Set([
  'mirpur, dhaka',
  'mirpur dhaka',
  'mirpur,dhaka',
]);

export function isLegacyPlaceholderAddress(address?: string | null): boolean {
  const normalized = (address || '').trim().replace(/\s+/g, ' ').toLowerCase();
  if (!normalized) return false;
  return LEGACY_PLACEHOLDER_ADDRESSES.has(normalized);
}

export function resolveStudentPresentAddress(
  student: Partial<Pick<Student, 'presentAddress' | 'permanentAddress'>>,
  school?: Partial<Pick<SchoolProfile, 'addressEn' | 'addressBn'>> | null,
  fallback = 'N/A'
): string {
  const present = (student.presentAddress || '').trim();
  if (present) return present;
  const permanent = (student.permanentAddress || '').trim();
  if (permanent) return permanent;
  const schoolAddr = (school?.addressEn || school?.addressBn || '').trim();
  return schoolAddr || fallback;
}

/**
 * Resolves the Permanent Address shown on Student ID cards, admission prints, and profiles.
 *
 * Historically, the Student Admission modal prefilled both `presentAddress` and
 * `permanentAddress` with `"Mirpur, Dhaka"` while only exposing a `Present Address` input.
 * As a result, students whose Present Address was entered at admission still had
 * `permanentAddress === "Mirpur, Dhaka"` saved in storage.
 *
 * This resolver heals that automatically:
 * 1. If `permanentAddress` is a non-empty, non-legacy address -> use it.
 * 2. If `permanentAddress` is empty or the legacy `"Mirpur, Dhaka"` placeholder:
 *    - Prefer `presentAddress` whenever `presentAddress` is non-empty and not the placeholder.
 *    - If `presentAddress` is empty, prefer `school.addressEn || school.addressBn` over the legacy placeholder.
 *    - Only return `"Mirpur, Dhaka"` if both `presentAddress` and `permanentAddress` explicitly hold it.
 */
export function resolveStudentPermanentAddress(
  student: Partial<Pick<Student, 'presentAddress' | 'permanentAddress'>>,
  school?: Partial<Pick<SchoolProfile, 'addressEn' | 'addressBn'>> | null,
  fallback = 'Bangladesh'
): string {
  const present = (student.presentAddress || '').trim();
  const permanent = (student.permanentAddress || '').trim();
  const schoolAddr = (school?.addressEn || school?.addressBn || '').trim();

  if (permanent && !isLegacyPlaceholderAddress(permanent)) {
    return permanent;
  }

  if (present && !isLegacyPlaceholderAddress(present)) {
    return present;
  }

  // Both present and permanent are explicitly set to the same address (e.g. a genuine Mirpur student)
  if (permanent && present && isLegacyPlaceholderAddress(permanent)) {
    return permanent;
  }

  if (schoolAddr) {
    return schoolAddr;
  }

  return permanent || present || fallback;
}

export interface NormalizeStudentAddressInput {
  presentAddress?: string | null;
  permanentAddress?: string | null;
  sameAsPresent?: boolean;
}

export function normalizeStudentAddressesForSave({
  presentAddress,
  permanentAddress,
  sameAsPresent = false,
}: NormalizeStudentAddressInput): { presentAddress: string; permanentAddress: string } {
  const cleanPresent = (presentAddress || '').trim();
  const cleanPermanent = (permanentAddress || '').trim();

  if (sameAsPresent) {
    return {
      presentAddress: cleanPresent,
      permanentAddress: cleanPresent,
    };
  }

  if (!cleanPermanent) {
    return {
      presentAddress: cleanPresent,
      permanentAddress: cleanPresent,
    };
  }

  if (
    isLegacyPlaceholderAddress(cleanPermanent) &&
    cleanPresent &&
    !isLegacyPlaceholderAddress(cleanPresent)
  ) {
    return {
      presentAddress: cleanPresent,
      permanentAddress: cleanPresent,
    };
  }

  return {
    presentAddress: cleanPresent,
    permanentAddress: cleanPermanent,
  };
}
