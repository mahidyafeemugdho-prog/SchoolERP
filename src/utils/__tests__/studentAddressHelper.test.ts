import { describe, it, expect } from 'vitest';
import {
  isLegacyPlaceholderAddress,
  normalizeStudentAddressesForSave,
  resolveStudentPermanentAddress,
  resolveStudentPresentAddress,
} from '../studentAddressHelper';

describe('studentAddressHelper', () => {
  it('detects legacy placeholder addresses case-insensitively', () => {
    expect(isLegacyPlaceholderAddress('Mirpur, Dhaka')).toBe(true);
    expect(isLegacyPlaceholderAddress('  mirpur dhaka  ')).toBe(true);
    expect(isLegacyPlaceholderAddress('Daragram, Saturia, Manikganj')).toBe(false);
    expect(isLegacyPlaceholderAddress('')).toBe(false);
  });

  it('heals stuck legacy Mirpur, Dhaka permanentAddress using admission presentAddress', () => {
    const resolved = resolveStudentPermanentAddress(
      {
        presentAddress: 'Daragram, Saturia, Manikganj',
        permanentAddress: 'Mirpur, Dhaka',
      },
      { addressEn: 'Daragram, Sturia, Manikganj' }
    );
    expect(resolved).toBe('Daragram, Saturia, Manikganj');
  });

  it('uses explicit custom permanentAddress when provided even if different from presentAddress', () => {
    const resolved = resolveStudentPermanentAddress(
      {
        presentAddress: 'Dhanmondi, Dhaka',
        permanentAddress: 'Muradnagar, Cumilla',
      },
      { addressEn: 'Dhaka' }
    );
    expect(resolved).toBe('Muradnagar, Cumilla');
  });

  it('falls back to school address when permanentAddress is legacy placeholder and presentAddress is blank', () => {
    const resolved = resolveStudentPermanentAddress(
      {
        presentAddress: '',
        permanentAddress: 'Mirpur, Dhaka',
      },
      { addressEn: 'Daragram, Sturia, Manikganj' }
    );
    expect(resolved).toBe('Daragram, Sturia, Manikganj');
  });

  it('preserves Mirpur, Dhaka if both present and permanent explicitly state it', () => {
    const resolved = resolveStudentPermanentAddress(
      {
        presentAddress: 'Mirpur, Dhaka',
        permanentAddress: 'Mirpur, Dhaka',
      },
      { addressEn: 'Mirpur-10, Dhaka' }
    );
    expect(resolved).toBe('Mirpur, Dhaka');
  });

  it('normalizes addresses cleanly on save when sameAsPresent is checked or permanent is blank', () => {
    expect(
      normalizeStudentAddressesForSave({
        presentAddress: '  Saturia, Manikganj  ',
        permanentAddress: 'Mirpur, Dhaka',
        sameAsPresent: true,
      })
    ).toEqual({
      presentAddress: 'Saturia, Manikganj',
      permanentAddress: 'Saturia, Manikganj',
    });

    expect(
      normalizeStudentAddressesForSave({
        presentAddress: 'Saturia, Manikganj',
        permanentAddress: '',
        sameAsPresent: false,
      })
    ).toEqual({
      presentAddress: 'Saturia, Manikganj',
      permanentAddress: 'Saturia, Manikganj',
    });

    expect(
      normalizeStudentAddressesForSave({
        presentAddress: 'Saturia, Manikganj',
        permanentAddress: 'Tangail Sadar, Tangail',
        sameAsPresent: false,
      })
    ).toEqual({
      presentAddress: 'Saturia, Manikganj',
      permanentAddress: 'Tangail Sadar, Tangail',
    });
  });

  it('resolves present address with fallback to permanent or school address', () => {
    expect(
      resolveStudentPresentAddress(
        { presentAddress: 'Savar, Dhaka', permanentAddress: 'Manikganj' },
        { addressEn: 'School Addr' }
      )
    ).toBe('Savar, Dhaka');

    expect(
      resolveStudentPresentAddress(
        { presentAddress: '', permanentAddress: 'Manikganj' },
        { addressEn: 'School Addr' }
      )
    ).toBe('Manikganj');
  });
});
