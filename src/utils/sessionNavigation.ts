import { UserRole } from '../types';
import {
  safeGetLocalStorage,
  safeRemoveLocalStorage,
  safeSetLocalStorage,
} from './storageHelper';

export const STORAGE_KEY_AUTH_FLAG = 'school_erp_authenticated';
export const STORAGE_KEY_AUTH_ROLE = 'school_erp_role';
export const STORAGE_KEY_AUTH_USER = 'school_erp_user';
export const STORAGE_KEY_ACTIVE_TAB = 'school_erp_active_tab';
export const STORAGE_KEY_FEES_SUBTAB = 'school_erp_fees_subtab';

export const VALID_USER_ROLES: ReadonlySet<UserRole> = new Set<UserRole>([
  'master_admin',
  'super_admin',
  'admin',
  'teacher',
  'accountant',
  'student',
  'guardian',
  'librarian',
  'receptionist',
  'gatekeeper',
]);

export const VALID_APP_TABS: ReadonlySet<string> = new Set<string>([
  'master_portal',
  'dashboard',
  'students',
  'staff',
  'staff_documents',
  'attendance',
  'qr_attendance',
  'academic',
  'routine',
  'examinations',
  'fees',
  'homework',
  'admissions',
  'library',
  'transport',
  'inventory',
  'certificates',
  'notices',
  'communication',
  'blog',
  'reports',
  'analytics',
  'subscription_billing',
  'settings',
  'support',
]);

export const VALID_FEES_SUBTABS: ReadonlySet<string> = new Set<string>([
  'counter',
  'statement',
  'online_approvals',
  'class_fees',
  'concessions',
  'coaching_fees',
  'transport_fees',
  'collection',
  'invoices',
  'collector_report',
  'dues',
  'expenses',
  'payroll',
  'cashbook',
]);

export function isValidUserRole(value: string | null | undefined): value is UserRole {
  return Boolean(value && VALID_USER_ROLES.has(value as UserRole));
}

export function getSavedAuthRole(fallback: UserRole = 'super_admin'): UserRole {
  const authFlag = safeGetLocalStorage(STORAGE_KEY_AUTH_FLAG);
  if (authFlag !== 'true') return fallback;
  const savedRole = safeGetLocalStorage(STORAGE_KEY_AUTH_ROLE);
  return isValidUserRole(savedRole) ? savedRole : fallback;
}

export function isSessionRestoreExpectedOnMount(authFlag: string | null | undefined): boolean {
  return authFlag === 'true';
}

export function shouldRestoreSessionOnLoad(params: {
  hasFirebaseUser: boolean;
  authFlag: string | null | undefined;
  hasExplicitLoginThisLoad: boolean;
}): boolean {
  if (!params.hasFirebaseUser) return false;
  if (params.hasExplicitLoginThisLoad) return true;
  if (params.authFlag === 'false') return false;
  return true;
}

export function getDefaultTabForRole(role: UserRole): string {
  if (role === 'master_admin') return 'master_portal';
  if (role === 'gatekeeper') return 'qr_attendance';
  return 'dashboard';
}

export function resolveInitialActiveTab(role: UserRole, savedTab: string | null | undefined): string {
  if (role === 'gatekeeper') return 'qr_attendance';
  if (savedTab && VALID_APP_TABS.has(savedTab)) {
    if (savedTab === 'master_portal' && role !== 'master_admin') {
      return 'dashboard';
    }
    return savedTab;
  }
  return getDefaultTabForRole(role);
}

export function resolveInitialFeesSubTab(savedSubTab: string | null | undefined): string {
  if (savedSubTab === 'scheduled_fees') {
    return 'coaching_fees';
  }
  if (savedSubTab && VALID_FEES_SUBTABS.has(savedSubTab)) {
    return savedSubTab;
  }
  return 'counter';
}

export function getSavedActiveAppTab(): string | null {
  return safeGetLocalStorage(STORAGE_KEY_ACTIVE_TAB);
}

export function saveActiveAppTab(tab: string): void {
  if (VALID_APP_TABS.has(tab)) {
    safeSetLocalStorage(STORAGE_KEY_ACTIVE_TAB, tab);
  }
}

export function getSavedFeesSubTab(): string | null {
  return safeGetLocalStorage(STORAGE_KEY_FEES_SUBTAB);
}

export function saveActiveFeesSubTab(subTab: string): void {
  if (VALID_FEES_SUBTABS.has(subTab)) {
    safeSetLocalStorage(STORAGE_KEY_FEES_SUBTAB, subTab);
  }
}

export function clearSavedNavigationState(): void {
  safeRemoveLocalStorage(STORAGE_KEY_ACTIVE_TAB);
  safeRemoveLocalStorage(STORAGE_KEY_FEES_SUBTAB);
}
