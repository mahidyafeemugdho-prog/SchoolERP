import { Exam, UserRole, UserProfile } from '../types';

/**
 * Validates whether a user with given role and custom permissions
 * is authorized to access a specific module / view tab.
 */
export const isTabAuthorized = (tab: string, role: UserRole, user: UserProfile | null): boolean => {
  // 1. Master Admin has absolute global access
  if (role === 'master_admin') {
    return true;
  }

  // 2. Master Portal is STRICTLY reserved for Master Admin
  if (tab === 'master_portal') {
    return false;
  }

  // 3. Super Admin has access to all operational modules
  if (role === 'super_admin') {
    return true;
  }

  // 3.5. School Gate / QR Kiosk Lockdown Mode: STRICTLY ONLY qr_attendance is allowed
  const perms = user?.permissions;
  if (role === 'gatekeeper' || perms?.onlyQrAttendanceKiosk) {
    return tab === 'qr_attendance';
  }

  // 4. Non-super-admins can NEVER access system Settings or RBAC Staff management
  if (tab === 'settings') {
    return false;
  }
  if (tab === 'staff') {
    // Only Head Teacher / Admin can access staff directory if specifically needed, never teachers/accountants
    return role === 'admin';
  }
  if (role === 'teacher' && (tab === 'qr_attendance' || tab === 'certificates' || tab === 'blog')) {
    return false;
  }

  // 5. If user is a staff member with granular permissions configured by Super Admin
  if (perms) {
    if (tab === 'students' || tab === 'admissions' || tab === 'certificates') {
      return perms.manageStudents !== false;
    }
    if (tab === 'attendance' || tab === 'qr_attendance') {
      return perms.manageAttendance !== false;
    }
    if (tab === 'examinations') {
      return perms.manageExams !== false;
    }
    if (tab === 'fees') {
      return perms.manageFees === true || role === 'accountant';
    }
    if (tab === 'routine') {
      return role === 'teacher' || role === 'student' || role === 'guardian' || perms.manageRoutine !== false;
    }
    if (tab === 'academic') {
      return role !== 'teacher' && perms.manageRoutine !== false;
    }
    if (tab === 'homework') {
      return perms.manageHomework !== false;
    }
    if (tab === 'library' || tab === 'inventory' || tab === 'transport') {
      return perms.manageLibrary === true || role === 'librarian';
    }
    if (tab === 'reports') {
      return role === 'teacher' || role === 'admin' || role === 'accountant' || perms.manageFees === true;
    }
    if (tab === 'staff_documents') {
      return role === 'admin' ||
        role === 'teacher' ||
        role === 'receptionist' ||
        role === 'librarian' ||
        (role === 'accountant' && (perms.viewSalaryDocuments === true || perms.manageFees === true || perms.manageHrDocuments === true)) ||
        perms.manageHrDocuments === true;
    }
  }

  // 6. Base default role-to-tab access mapping
  const baseAllowedRoles: Record<string, UserRole[]> = {
    dashboard: ['super_admin', 'admin', 'teacher', 'accountant', 'student', 'guardian', 'librarian', 'receptionist'],
    students: ['super_admin', 'admin', 'teacher', 'receptionist', 'accountant', 'guardian'],
    staff_documents: ['super_admin', 'admin', 'teacher', 'accountant', 'librarian', 'receptionist'],
    attendance: ['super_admin', 'admin', 'teacher', 'student', 'guardian'],
    qr_attendance: ['super_admin', 'admin', 'student', 'guardian', 'gatekeeper'],
    routine: ['super_admin', 'admin', 'teacher', 'student', 'guardian'],
    examinations: ['super_admin', 'admin', 'teacher', 'student', 'guardian'],
    fees: ['super_admin', 'admin', 'accountant', 'guardian', 'student'],
    homework: ['super_admin', 'admin', 'teacher', 'student', 'guardian'],
    admissions: ['super_admin', 'admin', 'receptionist'],
    library: ['super_admin', 'admin', 'librarian', 'teacher', 'student'],
    transport: ['super_admin', 'admin', 'student', 'guardian'],
    inventory: ['super_admin', 'admin', 'librarian'],
    certificates: ['super_admin', 'admin', 'receptionist', 'student'],
    notices: ['super_admin', 'admin', 'teacher', 'accountant', 'student', 'guardian', 'librarian', 'receptionist'],
    communication: ['super_admin', 'admin', 'teacher', 'accountant', 'student', 'guardian', 'librarian', 'receptionist'],
    blog: ['super_admin', 'admin'],
    reports: ['super_admin', 'admin', 'accountant', 'teacher'],
    academic: ['super_admin', 'admin'],
    analytics: ['super_admin', 'admin', 'teacher', 'student', 'guardian'],
    subscription_billing: ['super_admin', 'admin'],
    support: ['super_admin', 'admin', 'teacher', 'accountant', 'student', 'guardian', 'librarian', 'receptionist'],
    website_preview: ['super_admin', 'admin', 'teacher', 'accountant', 'student', 'guardian', 'librarian', 'receptionist'],
  };

  const allowed = baseAllowedRoles[tab];
  return allowed ? allowed.includes(role) : false;
};

/**
 * Only Super Admin (or Master Admin) may edit or delete financial records
 * (fee invoices, payment receipts, and expense vouchers) after creation.
 * Accountants and other staff can create records and collect fees, but cannot modify or delete existing ones.
 */
export const canEditOrDeleteFinanceRecord = (role?: UserRole | null): boolean => {
  return role === 'super_admin' || role === 'master_admin';
};

export const canEditOrDeleteInvoice = (role?: UserRole | null): boolean => {
  return canEditOrDeleteFinanceRecord(role);
};

/**
 * Admin roles (super_admin, admin, master_admin) may add, edit, or delete
 * POS / store & canteen catalog items. Accountants can only sell items.
 */
export const canManagePosCatalog = (role?: UserRole | null): boolean => {
  return role === 'super_admin' || role === 'admin' || role === 'master_admin';
};

/**
 * Teachers can view notices, class routines, and exam routines,
 * but ONLY school admins (super_admin, admin, master_admin) may create, edit, or delete them.
 */
export const canManageNotices = (role?: UserRole | null): boolean => {
  return role === 'super_admin' || role === 'admin' || role === 'master_admin';
};

export const canManageClassRoutine = (role?: UserRole | null, user?: UserProfile | null): boolean => {
  return (
    (role === 'super_admin' || role === 'admin' || role === 'master_admin') &&
    user?.permissions?.manageRoutine !== false
  );
};

export const canManageExamRoutine = (role?: UserRole | null, user?: UserProfile | null): boolean => {
  return (
    (role === 'super_admin' || role === 'admin' || role === 'master_admin') &&
    user?.permissions?.manageExams !== false
  );
};

/**
 * Once an exam is published, teachers can no longer enter or modify marks.
 * Only Super Admin / Admin / Master Admin may unpublish or adjust marks.
 */
export const canTeacherEditExamMarks = (
  role?: UserRole | null,
  exam?: Pick<Exam, 'isPublished'> | null
): boolean => {
  if (role === 'teacher' && exam?.isPublished) {
    return false;
  }
  return true;
};




