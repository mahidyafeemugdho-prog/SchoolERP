import React, { useMemo, useState, useEffect } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useSchool } from '../../context/SchoolContext';
import { StorageService } from '../../services/storage';
import { FeeInvoice, FeeItem, FeePayment, Student, StudentTransport } from '../../types';
import { DigitInput } from '../common/DigitInput';
import { formatClassOptionLabel, getManagedClassList } from '../../utils/academicClasses';
import { compareStudentsByClassAndRoll } from '../../utils/studentSort';
import {
  Bus,
  Search,
  Plus,
  Trash2,
  Edit2,
  Phone,
  MapPin,
  X,
  Receipt,
  FilePlus2,
  CheckCircle2,
  AlertCircle,
  Clock,
  Wallet,
  Users,
  Printer,
  UserCheck,
} from 'lucide-react';

const MONTH_OPTIONS: Array<{ key: string; en: string; bn: string }> = [
  { key: '01', en: 'January', bn: 'জানুয়ারি' },
  { key: '02', en: 'February', bn: 'ফেব্রুয়ারি' },
  { key: '03', en: 'March', bn: 'মার্চ' },
  { key: '04', en: 'April', bn: 'এপ্রিল' },
  { key: '05', en: 'May', bn: 'মে' },
  { key: '06', en: 'June', bn: 'জুন' },
  { key: '07', en: 'July', bn: 'জুলাই' },
  { key: '08', en: 'August', bn: 'আগস্ট' },
  { key: '09', en: 'September', bn: 'সেপ্টেম্বর' },
  { key: '10', en: 'October', bn: 'অক্টোবর' },
  { key: '11', en: 'November', bn: 'নভেম্বর' },
  { key: '12', en: 'December', bn: 'ডিসেম্বর' },
];

function getCurrentYearMonth(): string {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
}

function formatYearMonthLabel(ym: string | undefined, language: string): string {
  if (!ym || !/^\d{4}-\d{2}/.test(ym)) return '—';
  const [y, m] = ym.slice(0, 7).split('-');
  const found = MONTH_OPTIONS.find((opt) => opt.key === m);
  if (!found) return ym;
  return language === 'bn' ? `${found.bn} ${y}` : `${found.en.slice(0, 3)} ${y}`;
}

function isTransportFeeText(txt?: string): boolean {
  const t = (txt || '').normalize('NFC').toLowerCase();
  return t.includes('transport') || t.includes('পরিবহন') || t.includes('bus fee') || t.includes('বাস ফি');
}

export interface TransportStudentsTabProps {
  canEdit?: boolean;
  onCollectInCounter?: (student: Student, transportDues: FeeItem[]) => void;
  onViewStatement?: (student: Student) => void;
  onDataChanged?: () => void;
}

export const TransportStudentsTab: React.FC<TransportStudentsTabProps> = ({
  canEdit = true,
  onCollectInCounter,
  onViewStatement,
  onDataChanged,
}) => {
  const { language, formatTaka, toBnNumber } = useLanguage();
  const { schoolProfile } = useSchool();

  const [transports, setTransports] = useState<StudentTransport[]>(() =>
    StorageService.getStudentTransports()
  );
  const [syncTick, setSyncTick] = useState<number>(0);

  useEffect(() => {
    const refresh = () => {
      setTransports(StorageService.getStudentTransports());
      setSyncTick((n) => n + 1);
    };
    window.addEventListener('school_student_transports_updated', refresh);
    window.addEventListener('school_cloud_data_synced', refresh);
    return () => {
      window.removeEventListener('school_student_transports_updated', refresh);
      window.removeEventListener('school_cloud_data_synced', refresh);
    };
  }, []);

  const students = useMemo(() => StorageService.getStudents(), [syncTick]);
  const routes = useMemo(() => StorageService.getRoutes(), [syncTick]);
  const classes = useMemo(() => StorageService.getClasses(), [syncTick]);
  const managedClassList = useMemo(() => getManagedClassList(classes), [classes]);
  const allPayments: FeePayment[] = useMemo(() => StorageService.getPayments(), [syncTick]);
  const allInvoices: FeeInvoice[] = useMemo(() => StorageService.getInvoices(), [syncTick]);

  // Filters
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [routeFilter, setRouteFilter] = useState<string>('all');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [dueFilter, setDueFilter] = useState<'all' | 'has_due' | 'cleared'>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');

  // Toast feedback
  const [toast, setToast] = useState<{ type: 'success' | 'info' | 'error'; message: string } | null>(null);
  const showToast = (message: string, type: 'success' | 'info' | 'error' = 'success') => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  };

  // Add / Edit Modal
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [editingAssignment, setEditingAssignment] = useState<StudentTransport | null>(null);
  const [modalStudentSearch, setModalStudentSearch] = useState<string>('');
  const [modalClassFilter, setModalClassFilter] = useState<string>('all');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [selectedRouteId, setSelectedRouteId] = useState<string>(routes[0]?.id || 'rt_1');
  const [pickupPoint, setPickupPoint] = useState<string>('');
  const [monthlyFare, setMonthlyFare] = useState<number>(1500);
  const [startMonth, setStartMonth] = useState<string>(() => getCurrentYearMonth());

  // Quick Unpaid Invoice Modal
  const [invoiceTarget, setInvoiceTarget] = useState<{ transport: StudentTransport; student: Student } | null>(null);
  const [invoiceMonthKey, setInvoiceMonthKey] = useState<string>(() => String(new Date().getMonth() + 1).padStart(2, '0'));
  const [invoiceYear, setInvoiceYear] = useState<string>(() => schoolProfile.currentSession || String(new Date().getFullYear()));
  const [invoiceAmount, setInvoiceAmount] = useState<number>(1500);
  const [invoiceDueDate, setInvoiceDueDate] = useState<string>(() => new Date().toISOString().split('T')[0]);

  // Delete Confirm Modal
  const [deleteTarget, setDeleteTarget] = useState<StudentTransport | null>(null);

  const studentMap = useMemo(() => {
    const map = new Map<string, Student>();
    students.forEach((s) => {
      map.set(s.id, s);
      if (s.studentId) map.set(s.studentId, s);
    });
    return map;
  }, [students]);

  const availableClasses = useMemo(() => {
    const set = new Set<string>(managedClassList.map((c) => c.name));
    students.forEach((s) => {
      if (s.className) set.add(s.className);
    });
    return Array.from(set);
  }, [managedClassList, students]);

  const getClassLabel = (clsName: string): string => {
    const info = managedClassList.find((c) => c.name === clsName);
    if (info) return formatClassOptionLabel(info, language === 'bn' ? 'bn' : 'en');
    return clsName;
  };

  // Live transport dues per enrolled student
  const transportDuesByStudentId = useMemo(() => {
    const result = new Map<string, { items: FeeItem[]; total: number }>();
    transports.forEach((t) => {
      const st = studentMap.get(t.studentId);
      if (!st) {
        result.set(t.studentId, { items: [], total: 0 });
        return;
      }
      const allDues = StorageService.getStudentDueFees(st);
      const transportDues = allDues.filter((d) => isTransportFeeText(d.headName));
      const total = transportDues.reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
      result.set(t.studentId, { items: transportDues, total });
    });
    return result;
  }, [transports, studentMap, allInvoices, allPayments, syncTick]);

  // Total collected transport fees
  const totalTransportCollected = useMemo(() => {
    let sum = 0;
    const countedInvoiceIds = new Set<string>();
    allPayments.forEach((p) => {
      if (Array.isArray(p.items) && p.items.length > 0) {
        const transSum = p.items
          .filter((it) => isTransportFeeText(it.headName))
          .reduce((acc, it) => acc + (Number(it.amount) || 0), 0);
        if (transSum > 0) {
          sum += transSum;
          if (p.invoiceId) countedInvoiceIds.add(p.invoiceId);
        }
      } else if (isTransportFeeText(p.notes)) {
        sum += Number(p.amount) || 0;
        if (p.invoiceId) countedInvoiceIds.add(p.invoiceId);
      }
    });
    allInvoices.forEach((inv) => {
      if (countedInvoiceIds.has(inv.id) || Number(inv.paidAmount || 0) <= 0) return;
      if (Array.isArray(inv.items) && inv.items.length > 0) {
        const tItems = inv.items.filter((it) => isTransportFeeText(it.headName));
        if (tItems.length > 0) {
          if (tItems.length === inv.items.length) {
            sum += Number(inv.paidAmount) || 0;
          } else if (inv.status === 'Paid') {
            sum += tItems.reduce((acc, it) => acc + (Number(it.amount) || 0), 0);
          }
        }
      } else if (isTransportFeeText(inv.feeType)) {
        sum += Number(inv.paidAmount) || 0;
      }
    });
    return sum;
  }, [allPayments, allInvoices]);

  const activeTransports = useMemo(
    () => transports.filter((t) => t.status === 'active'),
    [transports]
  );

  const totalMonthlyTransportFare = useMemo(
    () => activeTransports.reduce((sum, t) => sum + (Number(t.monthlyFare) || 0), 0),
    [activeTransports]
  );

  const totalTransportDue = useMemo(() => {
    let total = 0;
    transportDuesByStudentId.forEach((val) => {
      total += val.total;
    });
    return total;
  }, [transportDuesByStudentId]);

  const notifyParentChanged = () => {
    setTransports(StorageService.getStudentTransports());
    setSyncTick((n) => n + 1);
    onDataChanged?.();
  };

  const modalSelectableStudents = useMemo(() => {
    return students
      .filter((s) => (s.status || 'active') === 'active')
      .filter((s) => modalClassFilter === 'all' || s.className === modalClassFilter)
      .filter((s) => {
        if (!modalStudentSearch.trim()) return true;
        const q = modalStudentSearch.toLowerCase().trim();
        return (
          s.nameEn.toLowerCase().includes(q) ||
          (s.nameBn || '').includes(q) ||
          (s.roll || '').toLowerCase().includes(q) ||
          (s.studentId || '').toLowerCase().includes(q) ||
          (s.guardianPhone || '').includes(q)
        );
      })
      .sort(compareStudentsByClassAndRoll);
  }, [students, modalClassFilter, modalStudentSearch]);

  const handleOpenAdd = () => {
    setEditingAssignment(null);
    setModalStudentSearch('');
    setModalClassFilter('all');
    const activeStudents = students
      .filter((s) => (s.status || 'active') === 'active')
      .sort(compareStudentsByClassAndRoll);
    const unassigned = activeStudents.find(
      (s) => !transports.some((t) => t.studentId === s.id && t.status === 'active')
    );
    setSelectedStudentId(unassigned?.id || activeStudents[0]?.id || '');
    const firstRoute = routes[0];
    setSelectedRouteId(firstRoute?.id || 'rt_1');
    setPickupPoint(firstRoute?.stops[0] || '');
    setMonthlyFare(firstRoute?.monthlyFare || 1500);
    setStartMonth(getCurrentYearMonth());
    setShowAddModal(true);
  };

  const handleOpenEdit = (assignment: StudentTransport) => {
    setEditingAssignment(assignment);
    setSelectedStudentId(assignment.studentId);
    setSelectedRouteId(assignment.routeId);
    setPickupPoint(assignment.pickupPoint);
    setMonthlyFare(assignment.monthlyFare);
    setStartMonth(assignment.startMonth || getCurrentYearMonth());
    setShowAddModal(true);
  };

  const handleRouteChange = (rId: string) => {
    setSelectedRouteId(rId);
    const r = routes.find((route) => route.id === rId);
    if (r) {
      setPickupPoint(r.stops[0] || '');
      setMonthlyFare(r.monthlyFare);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    const st = studentMap.get(selectedStudentId);
    const r = routes.find((route) => route.id === selectedRouteId);
    if (!st) {
      showToast(language === 'bn' ? 'একজন শিক্ষার্থী নির্বাচন করুন।' : 'Please select a student.', 'error');
      return;
    }
    const routeId = r?.id || selectedRouteId || 'rt_default';
    const routeName = r?.routeName || (language === 'bn' ? 'স্কুল বাস রুট' : 'School Bus Route');
    const cleanFare = Math.max(0, Number(monthlyFare) || 0);
    if (cleanFare <= 0) {
      showToast(language === 'bn' ? 'সঠিক মাসিক ভাড়া লিখুন।' : 'Please enter a valid monthly fare.', 'error');
      return;
    }

    if (editingAssignment) {
      const updated: StudentTransport = {
        ...editingAssignment,
        studentName: st.nameEn,
        studentNameBn: st.nameBn,
        className: st.className,
        section: st.section,
        roll: st.roll,
        guardianPhone: st.guardianPhone,
        routeId,
        routeName,
        pickupPoint: pickupPoint.trim() || 'School Gate',
        monthlyFare: cleanFare,
        startMonth: startMonth || getCurrentYearMonth(),
      };
      StorageService.updateStudentTransport(updated);
      showToast(
        language === 'bn'
          ? `${st.nameBn || st.nameEn}-এর পরিবহন তথ্য হালনাগাদ হয়েছে।`
          : `Updated transport details for ${st.nameEn}.`
      );
    } else {
      const newAssignment: StudentTransport = {
        id: `st_tr_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        studentId: st.id,
        studentName: st.nameEn,
        studentNameBn: st.nameBn,
        className: st.className,
        section: st.section,
        roll: st.roll,
        guardianPhone: st.guardianPhone,
        routeId,
        routeName,
        pickupPoint: pickupPoint.trim() || 'School Gate',
        monthlyFare: cleanFare,
        startMonth: startMonth || getCurrentYearMonth(),
        assignedDate: new Date().toISOString().split('T')[0],
        status: 'active',
      };
      StorageService.addStudentTransport(newAssignment);
      showToast(
        language === 'bn'
          ? `${st.nameBn || st.nameEn}-কে পরিবহন তালিকায় যুক্ত করা হয়েছে।`
          : `Assigned ${st.nameEn} to transport.`
      );
    }

    notifyParentChanged();
    setShowAddModal(false);
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    StorageService.deleteStudentTransport(deleteTarget.id);
    notifyParentChanged();
    showToast(
      language === 'bn'
        ? `${deleteTarget.studentNameBn || deleteTarget.studentName}-কে পরিবহন তালিকা থেকে বাদ দেওয়া হয়েছে।`
        : `Removed ${deleteTarget.studentName} from transport.`,
      'info'
    );
    setDeleteTarget(null);
  };

  const handleToggleStatus = (assignment: StudentTransport) => {
    const updated: StudentTransport = {
      ...assignment,
      status: assignment.status === 'active' ? 'inactive' : 'active',
    };
    StorageService.updateStudentTransport(updated);
    notifyParentChanged();
  };

  const handleOpenCreateInvoice = (transport: StudentTransport) => {
    const st = studentMap.get(transport.studentId);
    if (!st) {
      showToast(language === 'bn' ? 'শিক্ষার্থীর প্রোফাইল পাওয়া যায়নি।' : 'Student record not found.', 'error');
      return;
    }
    const now = new Date();
    const yr = String(now.getFullYear());
    const mk = String(now.getMonth() + 1).padStart(2, '0');
    setInvoiceTarget({ transport, student: st });
    setInvoiceYear(yr);
    setInvoiceMonthKey(mk);
    setInvoiceAmount(transport.monthlyFare);
    setInvoiceDueDate(`${yr}-${mk}-10`);
  };

  const handleCreateUnpaidInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!invoiceTarget) return;
    const { transport, student } = invoiceTarget;
    const mOpt = MONTH_OPTIONS.find((m) => m.key === invoiceMonthKey) || MONTH_OPTIONS[0];
    const cleanAmt = Math.max(0, Number(invoiceAmount) || 0);
    if (cleanAmt <= 0) {
      showToast(language === 'bn' ? 'সঠিক ভাড়ার পরিমাণ লিখুন।' : 'Please enter a valid fare amount.', 'error');
      return;
    }

    const routeSuffix = transport.routeName ? ` • ${transport.routeName}` : '';
    const headName = `পরিবহন ফি (Transport Fee - ${mOpt.bn} ${invoiceYear}${routeSuffix})`;
    const monthLabel = `${mOpt.en} ${invoiceYear}`;

    const existingDuplicate = allInvoices.find(
      (inv) =>
        (inv.studentId === student.id || inv.studentId === student.studentId) &&
        isTransportFeeText(inv.feeType) &&
        (inv.month || '').toLowerCase().includes(mOpt.en.toLowerCase()) &&
        (inv.month || inv.session || '').includes(invoiceYear) &&
        inv.dueAmount > 0
    );
    if (existingDuplicate) {
      showToast(
        language === 'bn'
          ? `${mOpt.bn} ${invoiceYear}-এর জন্য একটি বকেয়া পরিবহন ইনভয়েস (${existingDuplicate.invoiceNo}) ইতোমধ্যেই রয়েছে।`
          : `An unpaid transport invoice (${existingDuplicate.invoiceNo}) already exists for ${monthLabel}.`,
        'info'
      );
      return;
    }

    const invNo = `TINV-${invoiceYear}-${String(Date.now()).slice(-5)}`;
    const todayStr = new Date().toISOString().split('T')[0];
    const dueDate = invoiceDueDate || `${invoiceYear}-${mOpt.key}-10`;
    const newInvoice: FeeInvoice = {
      id: `inv_trans_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      invoiceNo: invNo,
      studentId: student.id,
      studentNameEn: student.nameEn,
      studentNameBn: student.nameBn,
      studentName: student.nameEn,
      className: student.className,
      section: student.section,
      roll: student.roll,
      session: invoiceYear,
      year: invoiceYear,
      feeType: headName,
      month: monthLabel,
      items: [
        {
          id: `trans_${invoiceYear}_${mOpt.key}_${Date.now()}`,
          headName,
          month: monthLabel,
          dueDate,
          isOverdue: todayStr > dueDate,
          amount: cleanAmt,
        },
      ],
      amount: cleanAmt,
      totalAmount: cleanAmt,
      discount: 0,
      netAmount: cleanAmt,
      paidAmount: 0,
      dueAmount: cleanAmt,
      issueDate: todayStr,
      dueDate,
      status: 'Unpaid',
    };

    StorageService.addInvoice(newInvoice);
    notifyParentChanged();
    setInvoiceTarget(null);
    showToast(
      language === 'bn'
        ? `ইনভয়েস ${invNo} তৈরি হয়েছে। অভিভাবক এখন অনলাইনে বা ফি কাউন্টার থেকে পরিশোধ করতে পারবেন।`
        : `Invoice ${invNo} created. Guardians can now pay online or at the fee counter.`
    );
  };

  const filteredTransports = useMemo(() => {
    return transports
      .filter((t) => {
        if (routeFilter !== 'all' && t.routeId !== routeFilter) return false;
        if (classFilter !== 'all' && t.className !== classFilter) return false;
        if (statusFilter !== 'all' && t.status !== statusFilter) return false;
        const dueAmt = transportDuesByStudentId.get(t.studentId)?.total || 0;
        if (dueFilter === 'has_due' && dueAmt <= 0) return false;
        if (dueFilter === 'cleared' && dueAmt > 0) return false;
        if (searchTerm.trim() !== '') {
          const q = searchTerm.toLowerCase().trim();
          const st = studentMap.get(t.studentId);
          return (
            t.studentName.toLowerCase().includes(q) ||
            (t.studentNameBn || '').includes(q) ||
            (t.roll || '').includes(q) ||
            (st?.studentId || '').toLowerCase().includes(q) ||
            (t.className || '').toLowerCase().includes(q) ||
            (t.pickupPoint || '').toLowerCase().includes(q) ||
            (t.routeName || '').toLowerCase().includes(q) ||
            (t.guardianPhone || '').includes(q)
          );
        }
        return true;
      })
      .sort((a, b) => {
        const sa = studentMap.get(a.studentId);
        const sb = studentMap.get(b.studentId);
        if (sa && sb) return compareStudentsByClassAndRoll(sa, sb);
        return a.className.localeCompare(b.className) || a.roll.localeCompare(b.roll);
      });
  }, [transports, routeFilter, classFilter, statusFilter, dueFilter, searchTerm, transportDuesByStudentId, studentMap]);

  return (
    <div className="space-y-5">
      {/* Toast Notification */}
      {toast && (
        <div
          className={`fixed bottom-5 right-5 z-[60] max-w-sm px-4 py-3 rounded-2xl shadow-lg border text-xs font-bold flex items-center gap-2 ${
            toast.type === 'error'
              ? 'bg-rose-600 text-white border-rose-500'
              : toast.type === 'info'
              ? 'bg-slate-900 text-white border-slate-700'
              : 'bg-emerald-600 text-white border-emerald-500'
          }`}
        >
          {toast.type === 'error' ? (
            <AlertCircle className="w-4 h-4 shrink-0" />
          ) : (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.message}</span>
        </div>
      )}

      {/* Top Banner */}
      <div className="p-4 sm:p-5 bg-gradient-to-r from-teal-50 via-emerald-50 to-sky-50 border border-teal-200 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4 text-xs print:hidden">
        <div className="flex items-start space-x-3">
          <div className="p-2.5 bg-teal-600 text-white rounded-xl shadow-xs shrink-0 mt-0.5">
            <Bus className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-black text-slate-900 text-sm sm:text-base">
              {language === 'bn'
                ? 'পরিবহন ফি ব্যবস্থাপনা ও যাত্রী শিক্ষার্থী তালিকা (Transport Fee)'
                : 'Student Transport Allocations & Monthly Bus Fares'}
            </h3>
            <p className="text-slate-600 mt-0.5 max-w-2xl leading-relaxed">
              {language === 'bn'
                ? 'যেসব শিক্ষার্থী স্কুল বাস বা পরিবহন ব্যবহার করে শুধু তাদের এখানে যুক্ত করুন। ফি কাউন্টার, বকেয়া তালিকা, স্টেটমেন্ট এবং অভিভাবকের অনলাইন পেমেন্টে শুধুমাত্র তাদের জন্যই মাসিক (জানুয়ারি–ডিসেম্বর) পরিবহন ফি দেখা যাবে।'
                : 'Assign only students who use school transport. Their monthly Jan–Dec transport fee selector and dues appear automatically in the Fee Counter, Due List, Statements, and Guardian Online Payment.'}
            </p>
          </div>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => window.print()}
            className="flex items-center space-x-1.5 px-3 py-2 bg-white hover:bg-slate-50 border border-slate-200 text-slate-700 rounded-xl font-bold shadow-2xs transition-colors"
          >
            <Printer className="w-4 h-4" />
            <span>{language === 'bn' ? 'প্রিন্ট' : 'Print'}</span>
          </button>
          {canEdit && (
            <button
              type="button"
              onClick={handleOpenAdd}
              className="flex items-center space-x-1.5 px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-bold shadow-xs transition-colors"
            >
              <Plus className="w-4 h-4" />
              <span>{language === 'bn' ? 'শিক্ষার্থী যুক্ত করুন' : 'Assign Student'}</span>
            </button>
          )}
        </div>
      </div>

      {/* Print Header */}
      <div className="hidden print:block text-center border-b-2 border-slate-800 pb-3 mb-4">
        <h2 className="text-lg font-black text-slate-900">
          {language === 'bn' ? schoolProfile.nameBn || schoolProfile.nameEn : schoolProfile.nameEn}
        </h2>
        <p className="text-xs text-slate-600">
          {language === 'bn' ? 'পরিবহন যাত্রী শিক্ষার্থী ও মাসিক বাস ভাড়ার তালিকা' : 'Transport Students & Monthly Bus Fare Report'}
        </p>
      </div>

      {/* KPI Stats */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-slate-500 font-semibold text-[11px] sm:text-xs">
              {language === 'bn' ? 'মোট পরিবহন যাত্রী' : 'Bus Students'}
            </span>
            <Users className="w-4 h-4 text-teal-600" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-slate-900 mt-1 font-mono">
            {language === 'bn' ? toBnNumber(activeTransports.length) : activeTransports.length}{' '}
            <span className="text-xs font-semibold text-slate-400">
              {language === 'bn' ? 'জন সক্রিয়' : 'active'}
            </span>
          </div>
        </div>

        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-slate-500 font-semibold text-[11px] sm:text-xs">
              {language === 'bn' ? 'মাসিক সম্ভাব্য পরিবহন আয়' : 'Monthly Expected'}
            </span>
            <Wallet className="w-4 h-4 text-blue-600" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-blue-700 mt-1 font-mono">
            {formatTaka(totalMonthlyTransportFare)}
          </div>
        </div>

        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-slate-500 font-semibold text-[11px] sm:text-xs">
              {language === 'bn' ? 'মোট পরিবহন আদায়' : 'Transport Collected'}
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-emerald-700 mt-1 font-mono">
            {formatTaka(totalTransportCollected)}
          </div>
        </div>

        <div className="p-4 bg-white rounded-2xl border border-rose-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-rose-700 font-semibold text-[11px] sm:text-xs">
              {language === 'bn' ? 'মোট পরিবহন বকেয়া' : 'Transport Dues'}
            </span>
            <Clock className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-rose-700 mt-1 font-mono">
            {formatTaka(totalTransportDue)}
          </div>
        </div>
      </div>

      {/* Filter and Search */}
      <div className="p-3.5 bg-white rounded-2xl border border-slate-200 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs print:hidden">
        <div className="relative sm:col-span-2">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder={
              language === 'bn'
                ? 'নাম, রোল, শ্রেণি, রুট বা পিকআপ পয়েন্ট...'
                : 'Search name, roll, class, route, pickup stop...'
            }
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-teal-500 bg-slate-50 focus:bg-white"
          />
        </div>

        <select
          value={classFilter}
          onChange={(e) => setClassFilter(e.target.value)}
          className="px-3 py-2 border border-slate-200 rounded-xl bg-white font-medium"
        >
          <option value="all">{language === 'bn' ? 'সকল শ্রেণি' : 'All Classes'}</option>
          {availableClasses.map((cls) => (
            <option key={cls} value={cls}>
              {getClassLabel(cls)}
            </option>
          ))}
        </select>

        <select
          value={routeFilter}
          onChange={(e) => setRouteFilter(e.target.value)}
          className="px-3 py-2 border border-slate-200 rounded-xl bg-white font-medium"
        >
          <option value="all">{language === 'bn' ? 'সকল বাস রুট' : 'All Routes'}</option>
          {routes.map((r) => (
            <option key={r.id} value={r.id}>
              {r.routeName}
            </option>
          ))}
        </select>

        <select
          value={dueFilter}
          onChange={(e) => setDueFilter(e.target.value as 'all' | 'has_due' | 'cleared')}
          className="px-3 py-2 border border-slate-200 rounded-xl bg-white font-medium"
        >
          <option value="all">{language === 'bn' ? 'বকেয়া: সব' : 'Dues: All'}</option>
          <option value="has_due">{language === 'bn' ? 'শুধু বকেয়া আছে' : 'Has Due Only'}</option>
          <option value="cleared">{language === 'bn' ? 'বকেয়ামুক্ত' : 'Cleared Only'}</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value as 'all' | 'active' | 'inactive')}
          className="px-3 py-2 border border-slate-200 rounded-xl bg-white font-medium"
        >
          <option value="all">{language === 'bn' ? 'স্ট্যাটাস: সব' : 'Status: All'}</option>
          <option value="active">{language === 'bn' ? 'সক্রিয়' : 'Active'}</option>
          <option value="inactive">{language === 'bn' ? 'নিষ্ক্রিয়' : 'Inactive'}</option>
        </select>
      </div>

      {/* Transport Students Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold text-[11px]">
                <th className="py-3 px-4">{language === 'bn' ? 'শিক্ষার্থী ও শ্রেণি' : 'Student & Class'}</th>
                <th className="py-3 px-4">{language === 'bn' ? 'বাস রুট ও পিকআপ' : 'Route & Pickup'}</th>
                <th className="py-3 px-4">{language === 'bn' ? 'অভিভাবকের ফোন' : 'Guardian Phone'}</th>
                <th className="py-3 px-4 text-right">{language === 'bn' ? 'মাসিক ভাড়া' : 'Monthly Fare'}</th>
                <th className="py-3 px-4">{language === 'bn' ? 'শুরুর মাস' : 'Start Month'}</th>
                <th className="py-3 px-4 text-right">{language === 'bn' ? 'পরিবহন বকেয়া' : 'Transport Due'}</th>
                <th className="py-3 px-4 text-center">{language === 'bn' ? 'স্ট্যাটাস' : 'Status'}</th>
                <th className="py-3 px-4 text-right print:hidden">{language === 'bn' ? 'অ্যাকশন' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredTransports.map((item) => {
                const st = studentMap.get(item.studentId);
                const dueInfo = transportDuesByStudentId.get(item.studentId) || { items: [], total: 0 };
                return (
                  <tr key={item.id} className="hover:bg-teal-50/30 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">
                        {language === 'bn' ? item.studentNameBn || item.studentName : item.studentName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {item.className} {item.section ? `(${item.section})` : ''} • {language === 'bn' ? 'রোল' : 'Roll'}:{' '}
                        {language === 'bn' ? toBnNumber(item.roll) : item.roll}
                      </div>
                    </td>
                    <td className="py-3 px-4">
                      <div className="font-semibold text-slate-800">{item.routeName}</div>
                      <span className="inline-flex items-center space-x-1 mt-0.5 px-2 py-0.5 rounded-lg bg-slate-100 font-medium text-slate-700 text-[10px]">
                        <MapPin className="w-3 h-3 text-rose-500 shrink-0" />
                        <span>{item.pickupPoint}</span>
                      </span>
                    </td>
                    <td className="py-3 px-4 text-slate-600 font-mono">
                      <div className="flex items-center space-x-1">
                        <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>{item.guardianPhone || '—'}</span>
                      </div>
                    </td>
                    <td className="py-3 px-4 text-right font-black text-sm text-teal-700 font-mono">
                      {formatTaka(item.monthlyFare)}
                    </td>
                    <td className="py-3 px-4 text-slate-600 font-medium">
                      {item.startMonth ? formatYearMonthLabel(item.startMonth, language) : item.assignedDate || '—'}
                    </td>
                    <td className="py-3 px-4 text-right">
                      {dueInfo.total > 0 ? (
                        <div>
                          <span className="font-black text-rose-700 text-sm font-mono">
                            {formatTaka(dueInfo.total)}
                          </span>
                          <div className="text-[10px] text-rose-600 font-semibold">
                            {language === 'bn'
                              ? `${toBnNumber(dueInfo.items.length)} টি বকেয়া`
                              : `${dueInfo.items.length} due item(s)`}
                          </div>
                        </div>
                      ) : (
                        <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold">
                          <CheckCircle2 className="w-3 h-3" />
                          <span>{language === 'bn' ? 'পরিশোধিত' : 'Cleared'}</span>
                        </span>
                      )}
                    </td>
                    <td className="py-3 px-4 text-center">
                      <button
                        type="button"
                        disabled={!canEdit}
                        onClick={() => handleToggleStatus(item)}
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold border transition-colors ${
                          item.status === 'active'
                            ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                            : 'bg-slate-100 text-slate-600 border-slate-200'
                        }`}
                      >
                        {item.status === 'active'
                          ? language === 'bn' ? 'সক্রিয়' : 'Active'
                          : language === 'bn' ? 'নিষ্ক্রিয়' : 'Inactive'}
                      </button>
                    </td>
                    <td className="py-3 px-4 text-right print:hidden">
                      <div className="inline-flex items-center justify-end gap-1">
                        {st && onCollectInCounter && (
                          <button
                            type="button"
                            onClick={() => onCollectInCounter(st, dueInfo.items)}
                            className="inline-flex items-center gap-1 px-2.5 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-[10px] font-bold shadow-2xs transition-colors"
                            title={language === 'bn' ? 'ফি কাউন্টারে ইনভয়েস ও পেমেন্ট গ্রহণ' : 'Collect in Fee Counter'}
                          >
                            <Receipt className="w-3 h-3" />
                            <span>{language === 'bn' ? 'ফি নিন' : 'Collect'}</span>
                          </button>
                        )}
                        {canEdit && st && (
                          <button
                            type="button"
                            onClick={() => handleOpenCreateInvoice(item)}
                            className="p-1.5 bg-teal-50 hover:bg-teal-100 text-teal-700 border border-teal-200 rounded-lg transition-colors"
                            title={language === 'bn' ? 'বকেয়া পরিবহন ইনভয়েস তৈরি করুন (অনলাইন পেমেন্টের জন্য)' : 'Create Unpaid Transport Invoice'}
                          >
                            <FilePlus2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {st && onViewStatement && (
                          <button
                            type="button"
                            onClick={() => onViewStatement(st)}
                            className="p-1.5 hover:bg-slate-100 text-slate-600 rounded-lg transition-colors"
                            title={language === 'bn' ? 'স্টেটমেন্ট দেখুন' : 'View Statement'}
                          >
                            <UserCheck className="w-3.5 h-3.5" />
                          </button>
                        )}
                        {canEdit && (
                          <>
                            <button
                              type="button"
                              onClick={() => handleOpenEdit(item)}
                              className="p-1.5 hover:bg-slate-100 text-slate-600 hover:text-blue-600 rounded-lg transition-colors"
                              title={language === 'bn' ? 'সম্পাদনা' : 'Edit'}
                            >
                              <Edit2 className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteTarget(item)}
                              className="p-1.5 hover:bg-rose-50 text-slate-400 hover:text-rose-600 rounded-lg transition-colors"
                              title={language === 'bn' ? 'বাদ দিন' : 'Delete'}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })}
              {filteredTransports.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <Bus className="w-9 h-9 mx-auto text-slate-300 mb-2" />
                    <div className="font-bold text-slate-600">
                      {language === 'bn'
                        ? 'কোনো পরিবহন শিক্ষার্থী পাওয়া যায়নি'
                        : 'No transport students found'}
                    </div>
                    <p className="text-[11px] mt-1">
                      {language === 'bn'
                        ? 'নতুন শিক্ষার্থী যুক্ত করতে উপরের “শিক্ষার্থী যুক্ত করুন” বাটনে চাপুন।'
                        : 'Click “Assign Student” above to add a bus user.'}
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-lg w-full p-5 sm:p-6 text-xs max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-black text-slate-900 text-sm flex items-center space-x-2">
                <Bus className="w-4 h-4 text-teal-600" />
                <span>
                  {editingAssignment
                    ? language === 'bn' ? 'পরিবহন ফি ও স্টপ পরিবর্তন' : 'Edit Transport Fare & Stop'
                    : language === 'bn' ? 'শিক্ষার্থীকে পরিবহন সেবায় যুক্ত করুন' : 'Assign Student to Transport'}
                </span>
              </h3>
              <button type="button" onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSave} className="mt-4 space-y-3.5">
              {!editingAssignment ? (
                <div className="space-y-2 p-3 bg-slate-50 rounded-xl border border-slate-200/80">
                  <label className="block font-bold text-slate-700">
                    {language === 'bn' ? 'শিক্ষার্থী খুঁজুন ও নির্বাচন করুন *' : 'Search & Select Student *'}
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
                    <div className="relative sm:col-span-2">
                      <Search className="w-3.5 h-3.5 absolute left-2.5 top-2.5 text-slate-400" />
                      <input
                        type="text"
                        placeholder={language === 'bn' ? 'নাম, রোল বা আইডি...' : 'Name, roll or ID...'}
                        value={modalStudentSearch}
                        onChange={(e) => setModalStudentSearch(e.target.value)}
                        className="w-full pl-8 pr-2.5 py-2 border border-slate-200 rounded-lg bg-white"
                      />
                    </div>
                    <select
                      value={modalClassFilter}
                      onChange={(e) => setModalClassFilter(e.target.value)}
                      className="px-2.5 py-2 border border-slate-200 rounded-lg bg-white font-medium"
                    >
                      <option value="all">{language === 'bn' ? 'সকল শ্রেণি' : 'All Classes'}</option>
                      {availableClasses.map((cls) => (
                        <option key={cls} value={cls}>
                          {cls}
                        </option>
                      ))}
                    </select>
                  </div>
                  <select
                    required
                    value={selectedStudentId}
                    onChange={(e) => setSelectedStudentId(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white font-semibold text-slate-900"
                  >
                    <option value="">{language === 'bn' ? '-- শিক্ষার্থী নির্বাচন করুন --' : '-- Select Student --'}</option>
                    {modalSelectableStudents.map((s) => {
                      const alreadyAssigned = transports.some((t) => t.studentId === s.id && t.status === 'active');
                      return (
                        <option key={s.id} value={s.id}>
                          {s.nameBn || s.nameEn} ({s.className} - Roll {s.roll}){alreadyAssigned ? ' [ইতোমধ্যে যুক্ত]' : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>
              ) : (
                <div className="p-3 bg-teal-50 border border-teal-200 rounded-xl">
                  <div className="font-black text-teal-950 text-sm">
                    {editingAssignment.studentNameBn || editingAssignment.studentName}
                  </div>
                  <div className="text-[11px] text-teal-700 mt-0.5">
                    {editingAssignment.className} ({editingAssignment.section}) • {language === 'bn' ? 'রোল' : 'Roll'}: {editingAssignment.roll}
                  </div>
                </div>
              )}

              <div>
                <label className="block font-semibold mb-1 text-slate-700">
                  {language === 'bn' ? 'বাস রুট নির্বাচন করুন *' : 'Select Route *'}
                </label>
                {routes.length > 0 ? (
                  <select
                    required
                    value={selectedRouteId}
                    onChange={(e) => handleRouteChange(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white font-medium text-slate-900"
                  >
                    {routes.map((r) => (
                      <option key={r.id} value={r.id}>
                        {r.routeName} ({formatTaka(r.monthlyFare)}/mo)
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-amber-800 text-[11px]">
                    {language === 'bn'
                      ? 'কোনো বাস রুট তৈরি করা নেই — ডিফল্ট “স্কুল বাস রুট” ব্যবহার হবে।'
                      : 'No bus routes configured yet — default “School Bus Route” will be used.'}
                  </div>
                )}
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700">
                  {language === 'bn' ? 'পিকআপ পয়েন্ট / স্টপ *' : 'Pickup Point / Stop *'}
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Mirpur-10 Circle / Sony Hall"
                  value={pickupPoint}
                  onChange={(e) => setPickupPoint(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white font-medium"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-slate-700">
                    {language === 'bn' ? 'মাসিক পরিবহন ভাড়া (৳) *' : 'Monthly Fare (৳) *'}
                  </label>
                  <DigitInput
                    required
                    min={1}
                    value={monthlyFare}
                    onValueChange={(val) => setMonthlyFare(val)}
                    className="w-full px-3 py-2 border border-teal-200 rounded-lg font-black text-teal-800 text-sm bg-teal-50/30"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-slate-700">
                    {language === 'bn' ? 'বিলিং শুরুর মাস *' : 'Billing Start Month *'}
                  </label>
                  <input
                    type="month"
                    required
                    value={startMonth}
                    onChange={(e) => setStartMonth(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-medium bg-white"
                  />
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-700 font-semibold"
                >
                  {language === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-bold shadow-xs"
                >
                  {editingAssignment
                    ? language === 'bn' ? 'পরিবর্তন সংরক্ষণ' : 'Save Changes'
                    : language === 'bn' ? 'পরিবহনে যুক্ত করুন' : 'Confirm Assignment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Create Unpaid Transport Invoice Modal */}
      {invoiceTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full p-5 sm:p-6 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-black text-slate-900 text-sm flex items-center gap-2">
                <FilePlus2 className="w-4 h-4 text-teal-600" />
                <span>
                  {language === 'bn' ? 'বকেয়া পরিবহন ইনভয়েস তৈরি করুন' : 'Create Unpaid Transport Invoice'}
                </span>
              </h3>
              <button type="button" onClick={() => setInvoiceTarget(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateUnpaidInvoice} className="mt-4 space-y-3.5">
              <div className="p-3 bg-teal-50 border border-teal-200 rounded-xl">
                <div className="font-bold text-teal-950">
                  {invoiceTarget.student.nameBn || invoiceTarget.student.nameEn}
                </div>
                <div className="text-[11px] text-teal-700 mt-0.5">
                  {invoiceTarget.student.className} • {language === 'bn' ? 'রোল' : 'Roll'}: {invoiceTarget.student.roll}
                  {invoiceTarget.transport.routeName ? ` • ${invoiceTarget.transport.routeName}` : ''}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-slate-700">
                    {language === 'bn' ? 'মাস *' : 'Month *'}
                  </label>
                  <select
                    value={invoiceMonthKey}
                    onChange={(e) => {
                      const mk = e.target.value;
                      setInvoiceMonthKey(mk);
                      setInvoiceDueDate(`${invoiceYear}-${mk}-10`);
                    }}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white font-semibold"
                  >
                    {MONTH_OPTIONS.map((m) => (
                      <option key={m.key} value={m.key}>
                        {language === 'bn' ? m.bn : m.en}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-slate-700">
                    {language === 'bn' ? 'বছর *' : 'Year *'}
                  </label>
                  <input
                    type="text"
                    required
                    value={invoiceYear}
                    onChange={(e) => setInvoiceYear(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg font-mono font-semibold"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-slate-700">
                    {language === 'bn' ? 'পরিবহন ভাড়া (৳) *' : 'Amount (৳) *'}
                  </label>
                  <DigitInput
                    required
                    min={1}
                    value={invoiceAmount}
                    onValueChange={(val) => setInvoiceAmount(val)}
                    className="w-full px-3 py-2 border border-teal-200 rounded-lg font-black text-teal-800"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-slate-700">
                    {language === 'bn' ? 'জমার শেষ তারিখ *' : 'Due Date *'}
                  </label>
                  <input
                    type="date"
                    required
                    value={invoiceDueDate}
                    onChange={(e) => setInvoiceDueDate(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <p className="text-[11px] text-slate-500 leading-relaxed">
                {language === 'bn'
                  ? 'এই ইনভয়েসটি তৈরি হলে অভিভাবকের পোর্টালে বকেয়া হিসেবে দেখা যাবে এবং তিনি বাসা থেকেই অনলাইনে (বিকাশ/নগদ/রকেট) পেমেন্ট করতে পারবেন।'
                  : 'Once created, this invoice appears immediately in the Due List, Invoice List, Statement, and Guardian Online Payment portal.'}
              </p>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setInvoiceTarget(null)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-700 font-semibold"
                >
                  {language === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-xl font-bold shadow-xs"
                >
                  {language === 'bn' ? 'ইনভয়েস তৈরি করুন' : 'Create Invoice'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation Modal */}
      {deleteTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-sm w-full p-5 text-xs space-y-4">
            <div className="flex items-start gap-3">
              <div className="p-2 bg-rose-100 text-rose-600 rounded-xl shrink-0">
                <Trash2 className="w-5 h-5" />
              </div>
              <div>
                <h4 className="font-black text-slate-900 text-sm">
                  {language === 'bn' ? 'পরিবহন তালিকা থেকে বাদ দেবেন?' : 'Remove from Transport?'}
                </h4>
                <p className="text-slate-600 mt-1">
                  {language === 'bn'
                    ? `${deleteTarget.studentNameBn || deleteTarget.studentName}-কে পরিবহন তালিকা থেকে বাদ দিতে চান? পূর্ববর্তী পরিশোধিত রসিদ ও ইনভয়েস অক্ষত থাকবে।`
                    : `Remove ${deleteTarget.studentName} from transport service? Past invoices and receipts remain intact.`}
                </p>
              </div>
            </div>
            <div className="flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                className="px-4 py-2 border border-slate-200 rounded-xl font-semibold text-slate-700"
              >
                {language === 'bn' ? 'না, থাক' : 'Cancel'}
              </button>
              <button
                type="button"
                onClick={handleConfirmDelete}
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-xl font-bold"
              >
                {language === 'bn' ? 'হ্যাঁ, বাদ দিন' : 'Remove'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
