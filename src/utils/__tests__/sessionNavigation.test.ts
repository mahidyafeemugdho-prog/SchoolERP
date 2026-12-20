import { describe, it, expect, beforeEach } from 'vitest';
import {
  STORAGE_KEY_ACTIVE_TAB,
  STORAGE_KEY_AUTH_FLAG,
  STORAGE_KEY_AUTH_ROLE,
  STORAGE_KEY_FEES_SUBTAB,
  clearSavedNavigationState,
  getDefaultTabForRole,
  getSavedAuthRole,
  isSessionRestoreExpectedOnMount,
  resolveInitialActiveTab,
  resolveInitialFeesSubTab,
  saveActiveAppTab,
  saveActiveFeesSubTab,
  shouldRestoreSessionOnLoad,
} from '../sessionNavigation';

const mockStorage = new Map<string, string>();
const localStorageStub = {
  getItem: (key: string) => (mockStorage.has(key) ? mockStorage.get(key)! : null),
  setItem: (key: string, value: string) => {
    mockStorage.set(key, String(value));
  },
  removeItem: (key: string) => {
    mockStorage.delete(key);
  },
  clear: () => {
    mockStorage.clear();
  },
};

beforeEach(() => {
  Object.defineProperty(globalThis, 'localStorage', {
    value: localStorageStub,
    configurable: true,
    writable: true,
  });
  mockStorage.clear();
});

describe('sessionNavigation persistence helpers', () => {
  it('restores Firebase session on reload unless user explicitly logged out', () => {
    expect(
      shouldRestoreSessionOnLoad({
        hasFirebaseUser: true,
        authFlag: 'true',
        hasExplicitLoginThisLoad: false,
      })
    ).toBe(true);

    expect(
      shouldRestoreSessionOnLoad({
        hasFirebaseUser: true,
        authFlag: null,
        hasExplicitLoginThisLoad: false,
      })
    ).toBe(true);

    expect(
      shouldRestoreSessionOnLoad({
        hasFirebaseUser: true,
        authFlag: 'false',
        hasExplicitLoginThisLoad: false,
      })
    ).toBe(false);

    expect(
      shouldRestoreSessionOnLoad({
        hasFirebaseUser: true,
        authFlag: 'false',
        hasExplicitLoginThisLoad: true,
      })
    ).toBe(true);

    expect(
      shouldRestoreSessionOnLoad({
        hasFirebaseUser: false,
        authFlag: 'true',
        hasExplicitLoginThisLoad: false,
      })
    ).toBe(false);
  });

  it('expects session restore loader on mount only when auth flag is true', () => {
    expect(isSessionRestoreExpectedOnMount('true')).toBe(true);
    expect(isSessionRestoreExpectedOnMount('false')).toBe(false);
    expect(isSessionRestoreExpectedOnMount(null)).toBe(false);
  });

  it('returns saved auth role only when auth flag is true and role is valid', () => {
    expect(getSavedAuthRole('super_admin')).toBe('super_admin');
    mockStorage.set(STORAGE_KEY_AUTH_FLAG, 'true');
    mockStorage.set(STORAGE_KEY_AUTH_ROLE, 'accountant');
    expect(getSavedAuthRole('super_admin')).toBe('accountant');

    mockStorage.set(STORAGE_KEY_AUTH_ROLE, 'invalid_role');
    expect(getSavedAuthRole('super_admin')).toBe('super_admin');

    mockStorage.set(STORAGE_KEY_AUTH_FLAG, 'false');
    mockStorage.set(STORAGE_KEY_AUTH_ROLE, 'accountant');
    expect(getSavedAuthRole('super_admin')).toBe('super_admin');
  });

  it('restores active app tab and Fees sub-tab across reloads with role guards', () => {
    expect(resolveInitialActiveTab('super_admin', 'fees')).toBe('fees');
    expect(resolveInitialActiveTab('master_admin', 'fees')).toBe('fees');
    expect(resolveInitialActiveTab('super_admin', 'master_portal')).toBe('dashboard');
    expect(resolveInitialActiveTab('gatekeeper', 'fees')).toBe('qr_attendance');
    expect(resolveInitialActiveTab('teacher', 'unknown_tab')).toBe('dashboard');
    expect(getDefaultTabForRole('master_admin')).toBe('master_portal');

    expect(resolveInitialFeesSubTab('counter')).toBe('counter');
    expect(resolveInitialFeesSubTab('concessions')).toBe('concessions');
    expect(resolveInitialFeesSubTab('invalid_subtab')).toBe('counter');
    expect(resolveInitialFeesSubTab(null)).toBe('counter');
  });

  it('saves valid tabs and clears them on logout', () => {
    saveActiveAppTab('fees');
    saveActiveFeesSubTab('concessions');
    expect(mockStorage.get(STORAGE_KEY_ACTIVE_TAB)).toBe('fees');
    expect(mockStorage.get(STORAGE_KEY_FEES_SUBTAB)).toBe('concessions');

    saveActiveAppTab('bogus_tab');
    saveActiveFeesSubTab('bogus_subtab');
    expect(mockStorage.get(STORAGE_KEY_ACTIVE_TAB)).toBe('fees');
    expect(mockStorage.get(STORAGE_KEY_FEES_SUBTAB)).toBe('concessions');

    clearSavedNavigationState();
    expect(mockStorage.has(STORAGE_KEY_ACTIVE_TAB)).toBe(false);
    expect(mockStorage.has(STORAGE_KEY_FEES_SUBTAB)).toBe(false);
  });
});
