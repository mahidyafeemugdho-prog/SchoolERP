import React from 'react';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  CalendarCheck2,
  BookOpen,
  CalendarDays,
  Award,
  Wallet,
  FileCheck,
  UserPlus,
  Library,
  Bus,
  Package,
  FileBadge,
  Bell,
  BarChart3,
  Sparkles,
  Settings,
  ShieldAlert,
  Globe,
  CreditCard,
  Headphones,
  LogOut,
  X,
  FileSignature,
  Banknote,
  PhoneCall,
} from 'lucide-react';

import { isTabAuthorized } from '../../utils/permissions';
import { StorageService } from '../../services/storage';
import { useSchool } from '../../context/SchoolContext';
import { resolveSchoolDisplayName } from '../../utils/schoolNameResolver';
import {
  SUPPORT_UPDATED_EVENT,
  subscribeToSupportTickets,
} from '../../services/supportService';
import { COMM_BADGE_UPDATED_EVENT } from '../../services/communicationService';
import { SupportTicketDTO } from '../../services/saasApi';

interface SidebarProps {
  activeTab: string;
  dashboardSubTab?: 'overview' | 'my_salary' | 'class_fees';
  setActiveTab: (tab: string) => void;
  isOpen: boolean;
  onClose: () => void;
}

interface NavItem {
  id: string;
  labelKey: any;
  icon: React.ComponentType<{ className?: string }>;
  roles: string[];
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  dashboardSubTab = 'overview',
  setActiveTab,
  isOpen,
  onClose,
}) => {
  const { activeRole, currentUser, saasSession, firebaseUser, logout } = useAuth();
  const { t, language, toBnNumber } = useLanguage();
  const { schoolProfile } = useSchool();
  const [pendingOnlineCount, setPendingOnlineCount] = React.useState<number>(() =>
    StorageService.getOnlinePaymentRequests().filter((r) => r.status === 'pending').length
  );
  const [unreadSupportCount, setUnreadSupportCount] = React.useState<number>(0);
  const [unreadCommCount, setUnreadCommCount] = React.useState<number>(0);

  React.useEffect(() => {
    const onCommBadge = (e: Event) => {
      const detail = (e as CustomEvent<{ count?: number }>).detail;
      if (typeof detail?.count === 'number') setUnreadCommCount(detail.count);
    };
    window.addEventListener(COMM_BADGE_UPDATED_EVENT, onCommBadge);
    return () => window.removeEventListener(COMM_BADGE_UPDATED_EVENT, onCommBadge);
  }, []);

  const isMasterAdminUser =
    activeRole === 'master_admin' || Boolean(saasSession?.principal?.isMasterAdmin);

  React.useEffect(() => {
    const refreshCount = () => {
      setPendingOnlineCount(
        StorageService.getOnlinePaymentRequests().filter((r) => r.status === 'pending').length
      );
    };
    refreshCount();
    window.addEventListener('online_payments_updated', refreshCount);
    window.addEventListener('school_cloud_data_synced', refreshCount);
    window.addEventListener('storage', refreshCount);
    return () => {
      window.removeEventListener('online_payments_updated', refreshCount);
      window.removeEventListener('school_cloud_data_synced', refreshCount);
      window.removeEventListener('storage', refreshCount);
    };
  }, []);

  React.useEffect(() => {
    if (!firebaseUser?.uid) {
      setUnreadSupportCount(0);
      return;
    }
    const updateUnread = (list?: SupportTicketDTO[]) => {
      if (!Array.isArray(list)) return;
      const count = list.filter((item) =>
        isMasterAdminUser ? item.unreadByMaster : item.unreadBySchool
      ).length;
      setUnreadSupportCount(count);
    };
    const unsub = subscribeToSupportTickets({
      schoolId: isMasterAdminUser
        ? null
        : saasSession?.school?.schoolId || currentUser?.schoolId || null,
      uid: firebaseUser.uid,
      isMasterAdmin: isMasterAdminUser,
      onTickets: updateUnread,
    });
    const onCustom = (e: Event) => {
      const detail = (e as CustomEvent<{ tickets?: SupportTicketDTO[] }>).detail;
      if (detail?.tickets) updateUnread(detail.tickets);
    };
    window.addEventListener(SUPPORT_UPDATED_EVENT, onCustom);
    return () => {
      unsub();
      window.removeEventListener(SUPPORT_UPDATED_EVENT, onCustom);
    };
  }, [firebaseUser?.uid, isMasterAdminUser, saasSession?.school?.schoolId, currentUser?.schoolId]);

  if (activeRole === 'student') {
    return null;
  }

  const navItems: NavItem[] = [
    {
      id: 'master_portal',
      labelKey: 'masterPortal',
      icon: ShieldAlert,
      roles: ['master_admin'],
    },
    {
      id: 'dashboard',
      labelKey: 'dashboard',
      icon: LayoutDashboard,
      roles: ['super_admin', 'admin', 'teacher', 'accountant', 'student', 'guardian', 'librarian', 'receptionist'],
    },
    {
      id: 'students',
      labelKey: 'students',
      icon: GraduationCap,
      roles: ['super_admin', 'admin', 'teacher', 'receptionist', 'accountant', 'guardian'],
    },
    {
      id: 'staff',
      labelKey: 'teachersAndStaff',
      icon: Users,
      roles: ['super_admin', 'admin'],
    },
    {
      id: 'staff_documents',
      labelKey: 'staffDocuments',
      icon: FileSignature,
      roles: ['super_admin', 'admin', 'teacher', 'accountant', 'librarian', 'receptionist'],
    },
    {
      id: 'attendance',
      labelKey: 'attendance',
      icon: CalendarCheck2,
      roles: ['super_admin', 'admin', 'teacher', 'student', 'guardian'],
    },
    {
      id: 'academic',
      labelKey: 'academic',
      icon: BookOpen,
      roles: ['super_admin', 'admin'],
    },
    {
      id: 'routine',
      labelKey: 'routine',
      icon: CalendarDays,
      roles: ['super_admin', 'admin', 'teacher', 'student', 'guardian'],
    },
    {
      id: 'examinations',
      labelKey: 'examinations',
      icon: Award,
      roles: ['super_admin', 'admin', 'teacher', 'student', 'guardian'],
    },
    {
      id: 'fees',
      labelKey: 'feesAndAccounts',
      icon: Wallet,
      roles: ['super_admin', 'admin', 'accountant', 'guardian', 'student'],
    },
    {
      id: 'homework',
      labelKey: 'homework',
      icon: FileCheck,
      roles: ['super_admin', 'admin', 'teacher', 'student', 'guardian'],
    },
    {
      id: 'admissions',
      labelKey: 'admissions',
      icon: UserPlus,
      roles: ['super_admin', 'admin', 'receptionist'],
    },
    {
      id: 'library',
      labelKey: 'library',
      icon: Library,
      roles: ['super_admin', 'admin', 'librarian', 'teacher', 'student'],
    },
    {
      id: 'transport',
      labelKey: 'transport',
      icon: Bus,
      roles: ['super_admin', 'admin', 'student', 'guardian'],
    },
    {
      id: 'inventory',
      labelKey: 'inventory',
      icon: Package,
      roles: ['super_admin', 'admin', 'librarian'],
    },
    {
      id: 'certificates',
      labelKey: 'certificates',
      icon: FileBadge,
      roles: ['super_admin', 'admin', 'receptionist', 'student'],
    },
    {
      id: 'notices',
      labelKey: 'notices',
      icon: Bell,
      roles: ['super_admin', 'admin', 'teacher', 'accountant', 'student', 'guardian', 'librarian', 'receptionist'],
    },
    {
      id: 'communication',
      labelKey: 'communication',
      icon: PhoneCall,
      roles: ['master_admin', 'super_admin', 'admin', 'teacher', 'accountant', 'student', 'guardian', 'librarian', 'receptionist'],
    },
    {
      id: 'blog',
      labelKey: 'schoolBlog',
      icon: BookOpen,
      roles: ['super_admin', 'admin'],
    },
    {
      id: 'reports',
      labelKey: 'reports',
      icon: BarChart3,
      roles: ['super_admin', 'admin', 'accountant', 'teacher'],
    },
    {
      id: 'analytics',
      labelKey: 'analytics',
      icon: Sparkles,
      roles: ['super_admin', 'admin', 'teacher', 'student', 'guardian'],
    },
    {
      id: 'subscription_billing',
      labelKey: 'subscriptionBilling',
      icon: CreditCard,
      roles: ['super_admin', 'admin'],
    },
    {
      id: 'settings',
      labelKey: 'settings',
      icon: Settings,
      roles: ['super_admin', 'admin'],
    },
    {
      id: 'support',
      labelKey: 'supportTeam',
      icon: Headphones,
      roles: ['master_admin', 'super_admin', 'admin', 'teacher', 'accountant', 'guardian', 'librarian', 'receptionist'],
    },
  ];

  const visibleItems = navItems.filter((item) => {
    return isTabAuthorized(item.id, activeRole, currentUser);
  });

  return (
    <>
      {/* Mobile Backdrop */}
      {isOpen && (
        <div
          onClick={onClose}
          className="fixed inset-0 z-40 bg-slate-900/50 backdrop-blur-xs lg:hidden print:hidden"
        />
      )}

      {/* Sidebar container */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex flex-col w-64 bg-slate-900 text-slate-200 transition-transform duration-300 ease-in-out lg:translate-x-0 lg:static lg:inset-auto print:hidden ${
          isOpen ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        {/* Mobile Header in Sidebar */}
        <div className="flex items-center justify-between h-16 px-4 bg-slate-950/60 border-b border-slate-800 lg:hidden">
          <span className="font-bold text-white text-sm">
            {language === 'bn' ? 'মেনু নেভিগেশন' : 'Navigation Menu'}
          </span>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* School Info Subheader */}
        <div className="px-4 py-3 border-b border-slate-800/80 bg-slate-950/30">
          <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
            {language === 'bn' ? 'স্কুল ম্যানেজমেন্ট সিস্টেম' : 'School Management System'}
          </div>
          <div className="text-xs text-blue-400 font-medium mt-0.5 flex items-center justify-between">
            <span className="truncate">
              {(activeRole === 'master_admin' || saasSession?.principal?.isMasterAdmin) && !saasSession?.school
                ? 'Smart School BD ERP'
                : resolveSchoolDisplayName(schoolProfile, saasSession?.school, language)}
            </span>
            <span className="px-1.5 py-0.2 bg-blue-950 text-blue-300 border border-blue-800 rounded text-[10px] font-mono shrink-0 ml-1">
              {saasSession?.principal?.isMasterAdmin
                ? 'MASTER'
                : saasSession?.school?.schoolId || currentUser?.schoolId || 'SaaS'}
            </span>
          </div>
        </div>

        {(activeRole === 'gatekeeper' || currentUser?.permissions?.onlyQrAttendanceKiosk) && (
          <div className="m-3 p-2.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300">
            <div className="flex items-center space-x-2 text-xs font-bold text-amber-400">
              <span className="w-2 h-2 rounded-full bg-amber-400 animate-ping" />
              <span>{language === 'bn' ? '🔒 গেট কিওস্ক লকড' : '🔒 Gate Kiosk Locked'}</span>
            </div>
            <p className="text-[10px] text-amber-200/80 mt-1 leading-snug">
              {language === 'bn'
                ? 'স্কুল গেট কিওস্ক মোড সক্রিয়। অন্য সকল সেকশন সুরক্ষিতভাবে বন্ধ রয়েছে।'
                : 'School gate lockdown active. Only QR camera scanner is accessible.'}
            </p>
          </div>
        )}

        {/* Nav Items List */}
        <nav className="flex-1 px-3 py-3 space-y-1 overflow-y-auto custom-scrollbar">
          {visibleItems.map((item, idx) => {
            const Icon = item.icon;
            const isActive =
              item.id === 'dashboard' && activeRole === 'teacher'
                ? activeTab === 'dashboard' && dashboardSubTab === 'overview'
                : activeTab === item.id;
            const isFirstHrItem =
              (item.id === 'staff' || item.id === 'staff_documents') &&
              !visibleItems.slice(0, idx).some((prev) => prev.id === 'staff' || prev.id === 'staff_documents');
            const isHrSubItem = item.id === 'staff' || item.id === 'staff_documents';
            const showFeePendingBadge =
              item.id === 'fees' &&
              pendingOnlineCount > 0 &&
              (activeRole === 'super_admin' ||
                activeRole === 'admin' ||
                activeRole === 'accountant' ||
                activeRole === 'master_admin');
            const showSupportBadge = item.id === 'support' && unreadSupportCount > 0;
            const showCommBadge = item.id === 'communication' && unreadCommCount > 0;
            const isMySalaryActive = activeTab === 'dashboard' && dashboardSubTab === 'my_salary';
            const isClassFeesActive = activeTab === 'dashboard' && dashboardSubTab === 'class_fees';
            return (
              <React.Fragment key={item.id}>
                {isFirstHrItem && (
                  <div className="pt-2.5 pb-1 px-3 text-[10px] font-bold uppercase tracking-wider text-slate-400">
                    {t('hrManagement')}
                  </div>
                )}
                <button
                  onClick={() => {
                    setActiveTab(item.id);
                    onClose();
                  }}
                  className={`w-full flex items-center justify-between space-x-2 ${isHrSubItem ? 'pl-4 pr-3' : 'px-3'} py-2.5 rounded-lg text-xs font-medium transition-all ${
                    isActive
                      ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/20 font-semibold'
                      : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                  }`}
                >
                <div className="flex items-center space-x-3 min-w-0">
                  <Icon className={`w-4 h-4 shrink-0 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                  <span className="truncate">{t(item.labelKey)}</span>
                </div>
                {showFeePendingBadge && (
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-rose-600 text-white animate-pulse shrink-0">
                    {language === 'bn' ? toBnNumber(pendingOnlineCount) : pendingOnlineCount}
                  </span>
                )}
                {showSupportBadge && (
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-500 text-white shrink-0">
                    {language === 'bn' ? toBnNumber(unreadSupportCount) : unreadSupportCount}
                  </span>
                )}
                {showCommBadge && (
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-emerald-500 text-white animate-pulse shrink-0">
                    {language === 'bn' ? toBnNumber(unreadCommCount) : unreadCommCount}
                  </span>
                )}
              </button>
              {item.id === 'dashboard' && activeRole === 'teacher' && (
                <>
                  <button
                    onClick={() => {
                      setActiveTab('dashboard:my_salary');
                      onClose();
                    }}
                    className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-all ${
                      isMySalaryActive
                        ? 'bg-teal-600 text-white shadow-sm shadow-teal-500/20 font-semibold'
                        : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                    }`}
                  >
                    <Banknote className={`w-4 h-4 shrink-0 ${isMySalaryActive ? 'text-white' : 'text-slate-400'}`} />
                    <span className="truncate">{t('mySalary')}</span>
                  </button>
                  <button
                    onClick={() => {
                      setActiveTab('dashboard:class_fees');
                      onClose();
                    }}
                    className={`w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-xs font-medium transition-all ${
                      isClassFeesActive
                        ? 'bg-blue-600 text-white shadow-sm shadow-blue-500/20 font-semibold'
                        : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                    }`}
                  >
                    <Wallet className={`w-4 h-4 shrink-0 ${isClassFeesActive ? 'text-white' : 'text-slate-400'}`} />
                    <span className="truncate">{t('classStudentFees')}</span>
                  </button>
                </>
              )}
              </React.Fragment>
            );
          })}

          <div className="pt-2 mt-2 border-t border-slate-800/80">
            <button
              type="button"
              onClick={() => {
                onClose();
                void logout();
              }}
              className="w-full flex items-center space-x-3 px-3 py-2.5 rounded-lg text-xs font-semibold text-rose-400 hover:bg-rose-500/15 hover:text-rose-300 transition-colors"
            >
              <LogOut className="w-4 h-4 shrink-0" />
              <span className="truncate">{t('logout')}</span>
            </button>
          </div>
        </nav>

        {/* Footer Role Info */}
        <div className="p-3 bg-slate-950/80 border-t border-slate-800 text-[11px] text-slate-400">
          <div className="flex items-center justify-between text-slate-300 font-medium">
            <span>{language === 'bn' ? 'ব্যবহারকারী রোল:' : 'Access Level:'}</span>
            <span className="text-blue-400 font-semibold uppercase text-[10px]">
              {activeRole.replace('_', ' ')}
            </span>
          </div>
          <p className="text-[10px] text-slate-500 mt-1">
            Asia/Dhaka GMT+6 • {new Date().getFullYear()}
          </p>
        </div>
      </aside>
    </>
  );
};
