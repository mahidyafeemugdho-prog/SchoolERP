import React, { useMemo, useState, useEffect } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { useSchool } from '../../context/SchoolContext';
import { StorageService } from '../../services/storage';
import { FeeInvoice, FeeItem, FeePayment, Student, StudentCoaching } from '../../types';
import { DigitInput } from '../common/DigitInput';
import { formatClassOptionLabel, getManagedClassList } from '../../utils/academicClasses';
import { compareStudentsByClassAndRoll } from '../../utils/studentSort';
import {
  GraduationCap,
  Search,
  Plus,
  Trash2,
  Edit2,
  Phone,
  X,
  Users,
  Wallet,
  Receipt,
  FilePlus2,
  CheckCircle2,
  AlertCircle,
  Clock,
  BookOpen,
  Printer,
  CheckSquare,
  Square,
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
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  return `${y}-${m}`;
}

function formatYearMonthLabel(ym: string | undefined, language: string): string {
  if (!ym || !/^\d{4}-\d{2}/.test(ym)) return '—';
  const [y, m] = ym.slice(0, 7).split('-');
  const found = MONTH_OPTIONS.find((opt) => opt.key === m);
  if (!found) return ym;
  return language === 'bn' ? `${found.bn} ${y}` : `${found.en.slice(0, 3)} ${y}`;
}

function isCoachingFeeText(txt?: string): boolean {
  const t = (txt || '').normalize('NFC').toLowerCase();
  return t.includes('coaching') || t.includes('কোচিং');
}

export interface CoachingStudentsTabProps {
  canEdit?: boolean;
  onCollectInCounter?: (student: Student, coachingDues: FeeItem[]) => void;
  onViewStatement?: (student: Student) => void;
  onDataChanged?: () => void;
}

export const CoachingStudentsTab: React.FC<CoachingStudentsTabProps> = ({
  canEdit = true,
  onCollectInCounter,
  onViewStatement,
  onDataChanged,
}) => {
  const { language, formatTaka, toBnNumber } = useLanguage();
  const { schoolProfile } = useSchool();

  const [coachings, setCoachings] = useState<StudentCoaching[]>(() =>
    StorageService.getStudentCoachings()
  );
  const [syncTick, setSyncTick] = useState<number>(0);

  useEffect(() => {
    const refresh = () => {
      setCoachings(StorageService.getStudentCoachings());
      setSyncTick((n) => n + 1);
    };
    window.addEventListener('school_student_coachings_updated', refresh);
    window.addEventListener('school_cloud_data_synced', refresh);
    return () => {
      window.removeEventListener('school_student_coachings_updated', refresh);
      window.removeEventListener('school_cloud_data_synced', refresh);
    };
  }, []);

  const students = useMemo(() => StorageService.getStudents(), [syncTick]);
  const staffList = useMemo(() => StorageService.getStaff(), [syncTick]);
  const classes = useMemo(() => StorageService.getClasses(), [syncTick]);
  const managedClassList = useMemo(() => getManagedClassList(classes), [classes]);
  const allPayments: FeePayment[] = useMemo(() => StorageService.getPayments(), [syncTick]);
  const allInvoices: FeeInvoice[] = useMemo(() => StorageService.getInvoices(), [syncTick]);

  // Filters
  const [searchTerm, setSearchTerm] = useState<string>('');
  const [classFilter, setClassFilter] = useState<string>('all');
  const [batchFilter, setBatchFilter] = useState<string>('all');
  const [statusFilter, setStatusFilter] = useState<'all' | 'active' | 'inactive'>('all');
  const [dueFilter, setDueFilter] = useState<'all' | 'has_due' | 'cleared'>('all');

  // Toast feedback
  const [toast, setToast] = useState<{ type: 'success' | 'info' | 'error'; message: string } | null>(null);
  const showToast = (message: string, type: 'success' | 'info' | 'error' = 'success') => {
    setToast({ type, message });
    setTimeout(() => setToast(null), 3500);
  };

  // Single Add / Edit Modal
  const [showAddModal, setShowAddModal] = useState<boolean>(false);
  const [editingCoaching, setEditingCoaching] = useState<StudentCoaching | null>(null);
  const [modalStudentSearch, setModalStudentSearch] = useState<string>('');
  const [modalClassFilter, setModalClassFilter] = useState<string>('all');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [batchName, setBatchName] = useState<string>('');
  const [subjects, setSubjects] = useState<string>('');
  const [schedule, setSchedule] = useState<string>('');
  const [teacherName, setTeacherName] = useState<string>('');
  const [monthlyFee, setMonthlyFee] = useState<number>(1000);
  const [startMonth, setStartMonth] = useState<string>(() => getCurrentYearMonth());
  const [notes, setNotes] = useState<string>('');

  // Bulk Add Modal
  const [showBulkModal, setShowBulkModal] = useState<boolean>(false);
  const [bulkClass, setBulkClass] = useState<string>('');
  const [bulkOnlyUnenrolled, setBulkOnlyUnenrolled] = useState<boolean>(true);
  const [bulkSelectedIds, setBulkSelectedIds] = useState<Set<string>>(new Set());
  const [bulkFee, setBulkFee] = useState<number>(1000);
  const [bulkBatchName, setBulkBatchName] = useState<string>('');
  const [bulkSubjects, setBulkSubjects] = useState<string>('');
  const [bulkSchedule, setBulkSchedule] = useState<string>('');
  const [bulkStartMonth, setBulkStartMonth] = useState<string>(() => getCurrentYearMonth());

  // Quick Unpaid Invoice Modal
  const [invoiceTarget, setInvoiceTarget] = useState<{ coaching: StudentCoaching; student: Student } | null>(null);
  const [invoiceMonthKey, setInvoiceMonthKey] = useState<string>(() => String(new Date().getMonth() + 1).padStart(2, '0'));
  const [invoiceYear, setInvoiceYear] = useState<string>(() => schoolProfile.currentSession || String(new Date().getFullYear()));
  const [invoiceAmount, setInvoiceAmount] = useState<number>(1000);
  const [invoiceDueDate, setInvoiceDueDate] = useState<string>(() => new Date().toISOString().split('T')[0]);

  // Delete Confirm Modal
  const [deleteTarget, setDeleteTarget] = useState<StudentCoaching | null>(null);

  const studentMap = useMemo(() => {
    const map = new Map<string, Student>();
    students.forEach((s) => {
      map.set(s.id, s);
      if (s.studentId) map.set(s.studentId, s);
    });
    return map;
  }, [students]);

  // Compute live coaching dues per enrolled student
  const coachingDuesByStudentId = useMemo(() => {
    const result = new Map<string, { items: FeeItem[]; total: number }>();
    coachings.forEach((c) => {
      const st = studentMap.get(c.studentId);
      if (!st) {
        result.set(c.studentId, { items: [], total: 0 });
        return;
      }
      const allDues = StorageService.getStudentDueFees(st);
      const coachingDues = allDues.filter((d) => isCoachingFeeText(d.headName));
      const total = coachingDues.reduce((sum, d) => sum + (Number(d.amount) || 0), 0);
      result.set(c.studentId, { items: coachingDues, total });
    });
    return result;
  }, [coachings, studentMap, allInvoices, allPayments, syncTick]);

  // Total coaching fees collected (from payments + settled invoices without payments)
  const totalCoachingCollected = useMemo(() => {
    let sum = 0;
    const countedInvoiceIds = new Set<string>();
    allPayments.forEach((p) => {
      if (Array.isArray(p.items) && p.items.length > 0) {
        const coachingSum = p.items
          .filter((it) => isCoachingFeeText(it.headName))
          .reduce((acc, it) => acc + (Number(it.amount) || 0), 0);
        if (coachingSum > 0) {
          sum += coachingSum;
          if (p.invoiceId) countedInvoiceIds.add(p.invoiceId);
        }
      } else if (isCoachingFeeText(p.notes)) {
        sum += Number(p.amount) || 0;
        if (p.invoiceId) countedInvoiceIds.add(p.invoiceId);
      }
    });
    allInvoices.forEach((inv) => {
      if (countedInvoiceIds.has(inv.id) || Number(inv.paidAmount || 0) <= 0) return;
      if (Array.isArray(inv.items) && inv.items.length > 0) {
        const cItems = inv.items.filter((it) => isCoachingFeeText(it.headName));
        if (cItems.length > 0) {
          const allCoaching = cItems.length === inv.items.length;
          if (allCoaching) {
            sum += Number(inv.paidAmount) || 0;
          } else if (inv.status === 'Paid') {
            sum += cItems.reduce((acc, it) => acc + (Number(it.amount) || 0), 0);
          }
        }
      } else if (isCoachingFeeText(inv.feeType)) {
        sum += Number(inv.paidAmount) || 0;
      }
    });
    return sum;
  }, [allPayments, allInvoices]);

  const activeCoachings = useMemo(
    () => coachings.filter((c) => c.status === 'active'),
    [coachings]
  );

  const totalMonthlyCoachingExpected = useMemo(
    () => activeCoachings.reduce((sum, c) => sum + (Number(c.monthlyFee) || 0), 0),
    [activeCoachings]
  );

  const totalCoachingDue = useMemo(() => {
    let total = 0;
    coachingDuesByStudentId.forEach((val) => {
      total += val.total;
    });
    return total;
  }, [coachingDuesByStudentId]);

  const batchOptions = useMemo(() => {
    const set = new Set<string>();
    coachings.forEach((c) => {
      if (c.batchName && c.batchName.trim()) set.add(c.batchName.trim());
    });
    return Array.from(set).sort();
  }, [coachings]);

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

  const filteredCoachings = useMemo(() => {
    return coachings
      .filter((c) => {
        if (classFilter !== 'all' && c.className !== classFilter) return false;
        if (batchFilter !== 'all' && (c.batchName || '') !== batchFilter) return false;
        if (statusFilter !== 'all' && c.status !== statusFilter) return false;
        const dueInfo = coachingDuesByStudentId.get(c.studentId);
        const dueAmt = dueInfo?.total || 0;
        if (dueFilter === 'has_due' && dueAmt <= 0) return false;
        if (dueFilter === 'cleared' && dueAmt > 0) return false;
        if (searchTerm.trim() !== '') {
          const q = searchTerm.toLowerCase().trim();
          const st = studentMap.get(c.studentId);
          return (
            c.studentName.toLowerCase().includes(q) ||
            (c.studentNameBn || '').includes(q) ||
            (c.roll || '').toLowerCase().includes(q) ||
            (st?.studentId || '').toLowerCase().includes(q) ||
            (c.guardianPhone || '').includes(q) ||
            (c.className || '').toLowerCase().includes(q) ||
            (c.batchName || '').toLowerCase().includes(q) ||
            (c.subjects || '').toLowerCase().includes(q)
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
  }, [
    coachings,
    classFilter,
    batchFilter,
    statusFilter,
    dueFilter,
    searchTerm,
    coachingDuesByStudentId,
    studentMap,
  ]);

  const notifyParentChanged = () => {
    setCoachings(StorageService.getStudentCoachings());
    setSyncTick((n) => n + 1);
    onDataChanged?.();
  };

  // Single modal filtered students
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
    setEditingCoaching(null);
    setModalStudentSearch('');
    setModalClassFilter('all');
    const activeStudents = students
      .filter((s) => (s.status || 'active') === 'active')
      .sort(compareStudentsByClassAndRoll);
    const unenrolled = activeStudents.find(
      (s) => !coachings.some((c) => c.studentId === s.id && c.status === 'active')
    );
    setSelectedStudentId(unenrolled?.id || activeStudents[0]?.id || '');
    setBatchName('');
    setSubjects('');
    setSchedule('');
    setTeacherName('');
    setMonthlyFee(1000);
    setStartMonth(getCurrentYearMonth());
    setNotes('');
    setShowAddModal(true);
  };

  const handleOpenEdit = (item: StudentCoaching) => {
    setEditingCoaching(item);
    setSelectedStudentId(item.studentId);
    setBatchName(item.batchName || '');
    setSubjects(item.subjects || '');
    setSchedule(item.schedule || '');
    setTeacherName(item.teacherName || '');
    setMonthlyFee(item.monthlyFee);
    setStartMonth(item.startMonth || getCurrentYearMonth());
    setNotes(item.notes || '');
    setShowAddModal(true);
  };

  const handleSaveSingle = (e: React.FormEvent) => {
    e.preventDefault();
    const st = studentMap.get(selectedStudentId);
    if (!st) {
      showToast(
        language === 'bn' ? 'একজন শিক্ষার্থী নির্বাচন করুন।' : 'Please select a student.',
        'error'
      );
      return;
    }
    const cleanFee = Math.max(0, Number(monthlyFee) || 0);
    if (cleanFee <= 0) {
      showToast(
        language === 'bn' ? 'সঠিক মাসিক কোচিং ফি লিখুন।' : 'Please enter a valid monthly coaching fee.',
        'error'
      );
      return;
    }

    if (editingCoaching) {
      const updated: StudentCoaching = {
        ...editingCoaching,
        studentName: st.nameEn,
        studentNameBn: st.nameBn,
        className: st.className,
        section: st.section,
        roll: st.roll,
        guardianPhone: st.guardianPhone,
        batchName: batchName.trim(),
        subjects: subjects.trim(),
        schedule: schedule.trim(),
        teacherName: teacherName.trim(),
        monthlyFee: cleanFee,
        startMonth: startMonth || getCurrentYearMonth(),
        notes: notes.trim(),
      };
      StorageService.updateStudentCoaching(updated);
      showToast(
        language === 'bn'
          ? `${st.nameBn || st.nameEn}-এর কোচিং তথ্য হালনাগাদ হয়েছে।`
          : `Updated coaching details for ${st.nameEn}.`
      );
    } else {
      const newRecord: StudentCoaching = {
        id: `st_coach_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
        studentId: st.id,
        studentName: st.nameEn,
        studentNameBn: st.nameBn,
        className: st.className,
        section: st.section,
        roll: st.roll,
        guardianPhone: st.guardianPhone,
        batchName: batchName.trim(),
        subjects: subjects.trim(),
        schedule: schedule.trim(),
        teacherName: teacherName.trim(),
        monthlyFee: cleanFee,
        startMonth: startMonth || getCurrentYearMonth(),
        assignedDate: new Date().toISOString().split('T')[0],
        status: 'active',
        notes: notes.trim(),
      };
      StorageService.addStudentCoaching(newRecord);
      showToast(
        language === 'bn'
          ? `${st.nameBn || st.nameEn}-কে কোচিং তালিকায় যুক্ত করা হয়েছে।`
          : `Enrolled ${st.nameEn} in coaching.`
      );
    }
    notifyParentChanged();
    setShowAddModal(false);
  };

  // Bulk assign logic
  const handleOpenBulk = () => {
    const firstClass = availableClasses[0] || '';
    setBulkClass(firstClass);
    setBulkOnlyUnenrolled(true);
    setBulkSelectedIds(new Set());
    setBulkFee(1000);
    setBulkBatchName('');
    setBulkSubjects('');
    setBulkSchedule('');
    setBulkStartMonth(getCurrentYearMonth());
    setShowBulkModal(true);
  };

  const bulkCandidateStudents = useMemo(() => {
    if (!bulkClass) return [];
    return students
      .filter((s) => (s.status || 'active') === 'active' && s.className === bulkClass)
      .filter((s) => {
        if (!bulkOnlyUnenrolled) return true;
        return !coachings.some((c) => c.studentId === s.id && c.status === 'active');
      })
      .sort(compareStudentsByClassAndRoll);
  }, [students, bulkClass, bulkOnlyUnenrolled, coachings]);

  const handleToggleBulkStudent = (id: string) => {
    setBulkSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const handleToggleAllBulk = () => {
    if (bulkSelectedIds.size === bulkCandidateStudents.length && bulkCandidateStudents.length > 0) {
      setBulkSelectedIds(new Set());
    } else {
      setBulkSelectedIds(new Set(bulkCandidateStudents.map((s) => s.id)));
    }
  };

  const handleSaveBulk = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanFee = Math.max(0, Number(bulkFee) || 0);
    if (bulkSelectedIds.size === 0) {
      showToast(
        language === 'bn' ? 'কমপক্ষে একজন শিক্ষার্থী নির্বাচন করুন।' : 'Select at least one student.',
        'error'
      );
      return;
    }
    if (cleanFee <= 0) {
      showToast(
        language === 'bn' ? 'সঠিক মাসিক কোচিং ফি লিখুন।' : 'Enter a valid monthly coaching fee.',
        'error'
      );
      return;
    }
    const today = new Date().toISOString().split('T')[0];
    const records: StudentCoaching[] = [];
    bulkSelectedIds.forEach((stId) => {
      const st = studentMap.get(stId);
      if (!st) return;
      const existing = coachings.find((c) => c.studentId === st.id);
      records.push({
        id: existing?.id || `st_coach_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        studentId: st.id,
        studentName: st.nameEn,
        studentNameBn: st.nameBn,
        className: st.className,
        section: st.section,
        roll: st.roll,
        guardianPhone: st.guardianPhone,
        batchName: bulkBatchName.trim() || existing?.batchName || '',
        subjects: bulkSubjects.trim() || existing?.subjects || '',
        schedule: bulkSchedule.trim() || existing?.schedule || '',
        teacherName: existing?.teacherName || '',
        monthlyFee: cleanFee,
        startMonth: bulkStartMonth || getCurrentYearMonth(),
        assignedDate: existing?.assignedDate || today,
        status: 'active',
        notes: existing?.notes || '',
      });
    });
    StorageService.upsertStudentCoachingsBulk(records);
    notifyParentChanged();
    setShowBulkModal(false);
    showToast(
      language === 'bn'
        ? `${toBnNumber(records.length)} জন শিক্ষার্থীকে কোচিং তালিকায় যুক্ত করা হয়েছে।`
        : `Assigned ${records.length} students to coaching.`
    );
  };

  const handleToggleStatus = (item: StudentCoaching) => {
    const updated: StudentCoaching = {
      ...item,
      status: item.status === 'active' ? 'inactive' : 'active',
    };
    StorageService.updateStudentCoaching(updated);
    notifyParentChanged();
  };

  const handleConfirmDelete = () => {
    if (!deleteTarget) return;
    StorageService.deleteStudentCoaching(deleteTarget.id);
    notifyParentChanged();
    showToast(
      language === 'bn'
        ? `${deleteTarget.studentNameBn || deleteTarget.studentName}-কে কোচিং তালিকা থেকে বাদ দেওয়া হয়েছে।`
        : `Removed ${deleteTarget.studentName} from coaching.`,
      'info'
    );
    setDeleteTarget(null);
  };

  // Open quick unpaid invoice modal
  const handleOpenCreateInvoice = (coaching: StudentCoaching) => {
    const st = studentMap.get(coaching.studentId);
    if (!st) {
      showToast(
        language === 'bn' ? 'শিক্ষার্থীর প্রোফাইল পাওয়া যায়নি।' : 'Student record not found.',
        'error'
      );
      return;
    }
    const now = new Date();
    const yr = String(now.getFullYear());
    const mk = String(now.getMonth() + 1).padStart(2, '0');
    setInvoiceTarget({ coaching, student: st });
    setInvoiceYear(yr);
    setInvoiceMonthKey(mk);
    setInvoiceAmount(coaching.monthlyFee);
    setInvoiceDueDate(`${yr}-${mk}-10`);
  };

  const handleCreateUnpaidInvoice = (e: React.FormEvent) => {
    e.preventDefault();
    if (!invoiceTarget) return;
    const { coaching, student } = invoiceTarget;
    const mOpt = MONTH_OPTIONS.find((m) => m.key === invoiceMonthKey) || MONTH_OPTIONS[0];
    const cleanAmt = Math.max(0, Number(invoiceAmount) || 0);
    if (cleanAmt <= 0) {
      showToast(
        language === 'bn' ? 'সঠিক ফি-এর পরিমাণ লিখুন।' : 'Please enter a valid invoice amount.',
        'error'
      );
      return;
    }

    const batchSuffix = coaching.batchName ? ` • ${coaching.batchName}` : '';
    const headName = `কোচিং ফি (Coaching Fee - ${mOpt.bn} ${invoiceYear}${batchSuffix})`;
    const monthLabel = `${mOpt.en} ${invoiceYear}`;

    // Guard against duplicate unpaid coaching invoice for the exact same month/year
    const existingDuplicate = allInvoices.find(
      (inv) =>
        (inv.studentId === student.id || inv.studentId === student.studentId) &&
        isCoachingFeeText(inv.feeType) &&
        (inv.month || '').toLowerCase().includes(mOpt.en.toLowerCase()) &&
        (inv.month || inv.session || '').includes(invoiceYear) &&
        inv.dueAmount > 0
    );
    if (existingDuplicate) {
      showToast(
        language === 'bn'
          ? `${mOpt.bn} ${invoiceYear}-এর জন্য একটি বকেয়া কোচিং ইনভয়েস (${existingDuplicate.invoiceNo}) ইতোমধ্যেই রয়েছে।`
          : `An unpaid coaching invoice (${existingDuplicate.invoiceNo}) already exists for ${monthLabel}.`,
        'info'
      );
      return;
    }

    const invNo = `CINV-${invoiceYear}-${String(Date.now()).slice(-5)}`;
    const todayStr = new Date().toISOString().split('T')[0];
    const newInvoice: FeeInvoice = {
      id: `inv_coach_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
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
          id: `coach_${invoiceYear}_${mOpt.key}_${Date.now()}`,
          headName,
          month: monthLabel,
          dueDate: invoiceDueDate || `${invoiceYear}-${mOpt.key}-10`,
          isOverdue: todayStr > (invoiceDueDate || `${invoiceYear}-${mOpt.key}-10`),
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
      dueDate: invoiceDueDate || `${invoiceYear}-${mOpt.key}-10`,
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

  return (
    <div className="space-y-5">
      {/* Inline Toast */}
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
      <div className="p-4 sm:p-5 bg-gradient-to-r from-indigo-50 via-violet-50 to-amber-50 border border-indigo-200/80 rounded-2xl flex flex-col lg:flex-row lg:items-center justify-between gap-4 text-xs print:hidden">
        <div className="flex items-start space-x-3">
          <div className="p-2.5 bg-indigo-600 text-white rounded-xl shadow-xs shrink-0 mt-0.5">
            <GraduationCap className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-black text-slate-900 text-sm sm:text-base">
              {language === 'bn'
                ? 'কোচিং ফি ব্যবস্থাপনা ও শিক্ষার্থী তালিকা (Coaching Fee)'
                : 'Coaching Fee Management & Enrolled Students'}
            </h3>
            <p className="text-slate-600 mt-0.5 max-w-2xl leading-relaxed">
              {language === 'bn'
                ? 'কোন কোন শিক্ষার্থী কোচিং করে ও তাদের মাসিক কোচিং ফি কত তা এখানে যুক্ত করুন। যুক্ত করার সাথে সাথে ফি কাউন্টার, বকেয়া তালিকা, স্টেটমেন্ট এবং অভিভাবকের অনলাইন পেমেন্টে স্বয়ংক্রিয়ভাবে কোচিং ফি ও বকেয়া দেখা যাবে।'
                : 'Add students enrolled in coaching with their customized monthly coaching fee. Fees and dues automatically sync with the Fee Counter, Due List, Statements, and Guardian Online Payment.'}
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
            <>
              <button
                type="button"
                onClick={handleOpenBulk}
                className="flex items-center space-x-1.5 px-3.5 py-2 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-bold shadow-xs transition-colors"
              >
                <Users className="w-4 h-4" />
                <span>{language === 'bn' ? 'ব্যাচ/শ্রেণি যুক্ত' : 'Bulk Add'}</span>
              </button>
              <button
                type="button"
                onClick={handleOpenAdd}
                className="flex items-center space-x-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold shadow-xs transition-colors"
              >
                <Plus className="w-4 h-4" />
                <span>{language === 'bn' ? 'শিক্ষার্থী যুক্ত করুন' : 'Add Student'}</span>
              </button>
            </>
          )}
        </div>
      </div>

      {/* Print Header */}
      <div className="hidden print:block text-center border-b-2 border-slate-800 pb-3 mb-4">
        <h2 className="text-lg font-black text-slate-900">
          {language === 'bn' ? schoolProfile.nameBn || schoolProfile.nameEn : schoolProfile.nameEn}
        </h2>
        <p className="text-xs text-slate-600">
          {language === 'bn' ? 'কোচিং শিক্ষার্থী ও মাসিক কোচিং ফি তালিকা' : 'Coaching Students & Monthly Fee Report'}
        </p>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4">
        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-slate-500 font-semibold text-[11px] sm:text-xs">
              {language === 'bn' ? 'মোট কোচিং শিক্ষার্থী' : 'Coaching Students'}
            </span>
            <Users className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-slate-900 mt-1 font-mono">
            {language === 'bn' ? toBnNumber(activeCoachings.length) : activeCoachings.length}{' '}
            <span className="text-xs font-semibold text-slate-400">
              {language === 'bn' ? 'জন সক্রিয়' : 'active'}
            </span>
          </div>
        </div>

        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-slate-500 font-semibold text-[11px] sm:text-xs">
              {language === 'bn' ? 'মাসিক সম্ভাব্য কোচিং ফি' : 'Monthly Expected'}
            </span>
            <Wallet className="w-4 h-4 text-violet-600" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-violet-700 mt-1 font-mono">
            {formatTaka(totalMonthlyCoachingExpected)}
          </div>
        </div>

        <div className="p-4 bg-white rounded-2xl border border-slate-200 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-slate-500 font-semibold text-[11px] sm:text-xs">
              {language === 'bn' ? 'মোট কোচিং আদায়' : 'Coaching Collected'}
            </span>
            <CheckCircle2 className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-emerald-700 mt-1 font-mono">
            {formatTaka(totalCoachingCollected)}
          </div>
        </div>

        <div className="p-4 bg-white rounded-2xl border border-rose-200/80 shadow-xs">
          <div className="flex items-center justify-between">
            <span className="text-rose-700 font-semibold text-[11px] sm:text-xs">
              {language === 'bn' ? 'মোট কোচিং বকেয়া' : 'Coaching Dues'}
            </span>
            <Clock className="w-4 h-4 text-rose-600" />
          </div>
          <div className="text-xl sm:text-2xl font-black text-rose-700 mt-1 font-mono">
            {formatTaka(totalCoachingDue)}
          </div>
        </div>
      </div>

      {/* Search & Filters */}
      <div className="p-3.5 bg-white rounded-2xl border border-slate-200 shadow-xs grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-2.5 text-xs print:hidden">
        <div className="relative sm:col-span-2">
          <Search className="w-4 h-4 absolute left-3 top-2.5 text-slate-400" />
          <input
            type="text"
            placeholder={
              language === 'bn'
                ? 'নাম, আইডি, রোল, ফোন, ব্যাচ বা বিষয় দিয়ে খুঁজুন...'
                : 'Search name, ID, roll, phone, batch, subject...'
            }
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-3 py-2 border border-slate-200 rounded-xl focus:ring-2 focus:ring-indigo-500 bg-slate-50 focus:bg-white"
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
          value={batchFilter}
          onChange={(e) => setBatchFilter(e.target.value)}
          className="px-3 py-2 border border-slate-200 rounded-xl bg-white font-medium"
        >
          <option value="all">{language === 'bn' ? 'সকল ব্যাচ' : 'All Batches'}</option>
          {batchOptions.map((b) => (
            <option key={b} value={b}>
              {b}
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

      {/* Coaching Students Table */}
      <div className="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-bold text-[11px]">
                <th className="py-3 px-4">{language === 'bn' ? 'শিক্ষার্থী ও শ্রেণি' : 'Student & Class'}</th>
                <th className="py-3 px-4">{language === 'bn' ? 'ব্যাচ / বিষয় / সময়' : 'Batch & Subjects'}</th>
                <th className="py-3 px-4">{language === 'bn' ? 'অভিভাবকের ফোন' : 'Guardian Phone'}</th>
                <th className="py-3 px-4 text-right">{language === 'bn' ? 'মাসিক কোচিং ফি' : 'Monthly Fee'}</th>
                <th className="py-3 px-4">{language === 'bn' ? 'শুরুর মাস' : 'Start Month'}</th>
                <th className="py-3 px-4 text-right">{language === 'bn' ? 'কোচিং বকেয়া' : 'Coaching Due'}</th>
                <th className="py-3 px-4 text-center">{language === 'bn' ? 'স্ট্যাটাস' : 'Status'}</th>
                <th className="py-3 px-4 text-right print:hidden">{language === 'bn' ? 'অ্যাকশন' : 'Actions'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredCoachings.map((item) => {
                const st = studentMap.get(item.studentId);
                const dueInfo = coachingDuesByStudentId.get(item.studentId) || { items: [], total: 0 };
                return (
                  <tr key={item.id} className="hover:bg-indigo-50/30 transition-colors">
                    <td className="py-3 px-4">
                      <div className="font-bold text-slate-900">
                        {language === 'bn' ? item.studentNameBn || item.studentName : item.studentName}
                      </div>
                      <div className="text-[11px] text-slate-500">
                        {item.className} {item.section ? `(${item.section})` : ''} • {language === 'bn' ? 'রোল' : 'Roll'}:{' '}
                        {language === 'bn' ? toBnNumber(item.roll) : item.roll}
                        {st?.studentId ? ` • ${st.studentId}` : ''}
                      </div>
                    </td>

                    <td className="py-3 px-4">
                      <div className="flex flex-wrap items-center gap-1">
                        {item.batchName ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-lg bg-indigo-50 text-indigo-700 border border-indigo-200 font-bold text-[10px]">
                            {item.batchName}
                          </span>
                        ) : (
                          <span className="text-slate-400 text-[11px]">
                            {language === 'bn' ? 'সাধারণ ব্যাচ' : 'General Batch'}
                          </span>
                        )}
                      </div>
                      {(item.subjects || item.schedule || item.teacherName) && (
                        <div className="text-[10px] text-slate-500 mt-1 space-y-0.5">
                          {item.subjects && (
                            <div className="flex items-center gap-1">
                              <BookOpen className="w-3 h-3 text-slate-400 shrink-0" />
                              <span className="truncate max-w-[200px]">{item.subjects}</span>
                            </div>
                          )}
                          {(item.schedule || item.teacherName) && (
                            <div>
                              {[item.schedule, item.teacherName].filter(Boolean).join(' • ')}
                            </div>
                          )}
                        </div>
                      )}
                    </td>

                    <td className="py-3 px-4 font-mono text-slate-600">
                      <div className="flex items-center space-x-1">
                        <Phone className="w-3 h-3 text-slate-400 shrink-0" />
                        <span>{item.guardianPhone || '—'}</span>
                      </div>
                    </td>

                    <td className="py-3 px-4 text-right font-black text-sm text-indigo-700 font-mono">
                      {formatTaka(item.monthlyFee)}
                    </td>

                    <td className="py-3 px-4 text-slate-600 font-medium">
                      {formatYearMonthLabel(item.startMonth, language)}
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
                            className="p-1.5 bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 rounded-lg transition-colors"
                            title={language === 'bn' ? 'বকেয়া কোচিং ইনভয়েস তৈরি করুন (অনলাইন পেমেন্টের জন্য)' : 'Create Unpaid Coaching Invoice'}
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
                              title={language === 'bn' ? 'বাদ দিন' : 'Remove'}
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

              {filteredCoachings.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-12 text-center text-slate-400">
                    <GraduationCap className="w-9 h-9 mx-auto text-slate-300 mb-2" />
                    <div className="font-bold text-slate-600">
                      {language === 'bn'
                        ? 'কোনো কোচিং শিক্ষার্থী পাওয়া যায়নি'
                        : 'No coaching students found'}
                    </div>
                    <p className="text-[11px] mt-1">
                      {language === 'bn'
                        ? 'নতুন শিক্ষার্থী যুক্ত করতে উপরের “শিক্ষার্থী যুক্ত করুন” বা “ব্যাচ/শ্রেণি যুক্ত” বাটনে চাপুন।'
                        : 'Use “Add Student” or “Bulk Add” above to enroll students in coaching.'}
                    </p>
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Single Student Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-lg w-full p-5 sm:p-6 text-xs max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-black text-slate-900 text-sm flex items-center space-x-2">
                <GraduationCap className="w-4 h-4 text-indigo-600" />
                <span>
                  {editingCoaching
                    ? language === 'bn' ? 'কোচিং ফি ও ব্যাচ তথ্য পরিবর্তন' : 'Edit Coaching Fee Details'
                    : language === 'bn' ? 'কোচিং তালিকায় শিক্ষার্থী যুক্ত করুন' : 'Enroll Student in Coaching'}
                </span>
              </h3>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveSingle} className="mt-4 space-y-3.5">
              {!editingCoaching ? (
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
                      const alreadyEnrolled = coachings.some(
                        (c) => c.studentId === s.id && c.status === 'active'
                      );
                      return (
                        <option key={s.id} value={s.id}>
                          {s.nameBn || s.nameEn} ({s.className} - Roll {s.roll}){alreadyEnrolled ? ' [ইতোমধ্যে যুক্ত]' : ''}
                        </option>
                      );
                    })}
                  </select>
                </div>
              ) : (
                <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl">
                  <div className="font-black text-indigo-950 text-sm">
                    {editingCoaching.studentNameBn || editingCoaching.studentName}
                  </div>
                  <div className="text-[11px] text-indigo-700 mt-0.5">
                    {editingCoaching.className} ({editingCoaching.section}) • {language === 'bn' ? 'রোল' : 'Roll'}: {editingCoaching.roll}
                  </div>
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-slate-700">
                    {language === 'bn' ? 'মাসিক কোচিং ফি (৳) *' : 'Monthly Coaching Fee (৳) *'}
                  </label>
                  <DigitInput
                    required
                    min={1}
                    value={monthlyFee}
                    onValueChange={(val) => setMonthlyFee(val)}
                    className="w-full px-3 py-2 border border-indigo-200 rounded-lg font-black text-indigo-800 text-sm bg-indigo-50/30"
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

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-slate-700">
                    {language === 'bn' ? 'ব্যাচের নাম (ঐচ্ছিক)' : 'Batch Name (Optional)'}
                  </label>
                  <input
                    type="text"
                    placeholder={language === 'bn' ? 'যেমন: সকাল ব্যাচ, মডেল স্পেশাল' : 'e.g. Morning Batch'}
                    value={batchName}
                    onChange={(e) => setBatchName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-slate-700">
                    {language === 'bn' ? 'সময় / বার (ঐচ্ছিক)' : 'Schedule / Time (Optional)'}
                  </label>
                  <input
                    type="text"
                    placeholder={language === 'bn' ? 'যেমন: বিকাল ৪টা (রবি-মঙ্গল-বৃহঃ)' : 'e.g. 4:00 PM (Sun-Tue-Thu)'}
                    value={schedule}
                    onChange={(e) => setSchedule(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-slate-700">
                    {language === 'bn' ? 'কোচিং বিষয়সমূহ (ঐচ্ছিক)' : 'Subjects (Optional)'}
                  </label>
                  <input
                    type="text"
                    placeholder={language === 'bn' ? 'যেমন: গণিত, ইংরেজি, বিজ্ঞান' : 'e.g. Math, English, Science'}
                    value={subjects}
                    onChange={(e) => setSubjects(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-slate-700">
                    {language === 'bn' ? 'দায়িত্বপ্রাপ্ত শিক্ষক (ঐচ্ছিক)' : 'Teacher (Optional)'}
                  </label>
                  <input
                    type="text"
                    list="coaching-staff-suggestions"
                    placeholder={language === 'bn' ? 'শিক্ষকের নাম' : 'Teacher name'}
                    value={teacherName}
                    onChange={(e) => setTeacherName(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                  />
                  <datalist id="coaching-staff-suggestions">
                    {staffList.map((st) => (
                      <option key={st.id} value={language === 'bn' ? st.nameBn || st.nameEn : st.nameEn} />
                    ))}
                  </datalist>
                </div>
              </div>

              <div>
                <label className="block font-semibold mb-1 text-slate-700">
                  {language === 'bn' ? 'মন্তব্য / নোট (ঐচ্ছিক)' : 'Notes (Optional)'}
                </label>
                <input
                  type="text"
                  placeholder={language === 'bn' ? 'কোনো বিশেষ নির্দেশনা বা ছাড়ের নোট...' : 'Optional remarks...'}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-200 rounded-lg"
                />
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
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold shadow-xs"
                >
                  {editingCoaching
                    ? language === 'bn' ? 'পরিবর্তন সংরক্ষণ' : 'Save Changes'
                    : language === 'bn' ? 'কোচিংয়ে যুক্ত করুন' : 'Confirm Enrollment'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Class Assign Modal */}
      {showBulkModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-2xl w-full p-5 sm:p-6 text-xs max-h-[92vh] overflow-y-auto">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-black text-slate-900 text-sm flex items-center space-x-2">
                <Users className="w-4 h-4 text-violet-600" />
                <span>
                  {language === 'bn'
                    ? 'একসাথে একাধিক শিক্ষার্থী কোচিংয়ে যুক্ত করুন'
                    : 'Bulk Enroll Students in Coaching'}
                </span>
              </h3>
              <button
                type="button"
                onClick={() => setShowBulkModal(false)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveBulk} className="mt-4 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block font-semibold mb-1 text-slate-700">
                    {language === 'bn' ? 'শ্রেণি নির্বাচন করুন *' : 'Class *'}
                  </label>
                  <select
                    value={bulkClass}
                    onChange={(e) => {
                      setBulkClass(e.target.value);
                      setBulkSelectedIds(new Set());
                    }}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white font-semibold"
                  >
                    {availableClasses.map((cls) => (
                      <option key={cls} value={cls}>
                        {getClassLabel(cls)}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-slate-700">
                    {language === 'bn' ? 'সবার মাসিক কোচিং ফি (৳) *' : 'Monthly Fee (৳) *'}
                  </label>
                  <DigitInput
                    required
                    min={1}
                    value={bulkFee}
                    onValueChange={(val) => setBulkFee(val)}
                    className="w-full px-3 py-2 border border-violet-200 rounded-lg font-black text-violet-800 bg-violet-50/30"
                  />
                </div>
                <div>
                  <label className="block font-semibold mb-1 text-slate-700">
                    {language === 'bn' ? 'শুরুর মাস *' : 'Start Month *'}
                  </label>
                  <input
                    type="month"
                    required
                    value={bulkStartMonth}
                    onChange={(e) => setBulkStartMonth(e.target.value)}
                    className="w-full px-3 py-2 border border-slate-200 rounded-lg bg-white"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <input
                  type="text"
                  placeholder={language === 'bn' ? 'ব্যাচের নাম (ঐচ্ছিক)' : 'Batch name (optional)'}
                  value={bulkBatchName}
                  onChange={(e) => setBulkBatchName(e.target.value)}
                  className="px-3 py-2 border border-slate-200 rounded-lg"
                />
                <input
                  type="text"
                  placeholder={language === 'bn' ? 'বিষয়সমূহ (ঐচ্ছিক)' : 'Subjects (optional)'}
                  value={bulkSubjects}
                  onChange={(e) => setBulkSubjects(e.target.value)}
                  className="px-3 py-2 border border-slate-200 rounded-lg"
                />
                <input
                  type="text"
                  placeholder={language === 'bn' ? 'সময় / বার (ঐচ্ছিক)' : 'Schedule (optional)'}
                  value={bulkSchedule}
                  onChange={(e) => setBulkSchedule(e.target.value)}
                  className="px-3 py-2 border border-slate-200 rounded-lg"
                />
              </div>

              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-3 py-2 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={handleToggleAllBulk}
                    className="inline-flex items-center gap-1.5 font-bold text-slate-700 hover:text-indigo-700"
                  >
                    {bulkSelectedIds.size === bulkCandidateStudents.length && bulkCandidateStudents.length > 0 ? (
                      <CheckSquare className="w-4 h-4 text-indigo-600" />
                    ) : (
                      <Square className="w-4 h-4 text-slate-400" />
                    )}
                    <span>
                      {language === 'bn'
                        ? `সবাইকে নির্বাচন করুন (${toBnNumber(bulkSelectedIds.size)}/${toBnNumber(bulkCandidateStudents.length)})`
                        : `Select All (${bulkSelectedIds.size}/${bulkCandidateStudents.length})`}
                    </span>
                  </button>
                  <label className="inline-flex items-center gap-1.5 text-[11px] text-slate-600 font-medium cursor-pointer">
                    <input
                      type="checkbox"
                      checked={bulkOnlyUnenrolled}
                      onChange={(e) => {
                        setBulkOnlyUnenrolled(e.target.checked);
                        setBulkSelectedIds(new Set());
                      }}
                      className="rounded border-slate-300"
                    />
                    <span>{language === 'bn' ? 'শুধু যারা এখনো যুক্ত নয়' : 'Unenrolled only'}</span>
                  </label>
                </div>

                <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
                  {bulkCandidateStudents.map((s) => {
                    const checked = bulkSelectedIds.has(s.id);
                    return (
                      <button
                        type="button"
                        key={s.id}
                        onClick={() => handleToggleBulkStudent(s.id)}
                        className={`w-full px-3 py-2 text-left flex items-center justify-between hover:bg-violet-50/40 transition-colors ${
                          checked ? 'bg-violet-50' : ''
                        }`}
                      >
                        <div className="flex items-center gap-2.5">
                          {checked ? (
                            <CheckSquare className="w-4 h-4 text-violet-600 shrink-0" />
                          ) : (
                            <Square className="w-4 h-4 text-slate-300 shrink-0" />
                          )}
                          <div>
                            <div className="font-bold text-slate-900">{s.nameBn || s.nameEn}</div>
                            <div className="text-[10px] text-slate-500">
                              {s.section ? `${s.section} • ` : ''}
                              {language === 'bn' ? 'রোল' : 'Roll'}: {s.roll}
                            </div>
                          </div>
                        </div>
                        <span className="text-[10px] font-mono text-slate-400">{s.studentId || s.id}</span>
                      </button>
                    );
                  })}
                  {bulkCandidateStudents.length === 0 && (
                    <div className="py-8 text-center text-slate-400">
                      {language === 'bn'
                        ? 'এই শ্রেণিতে যুক্ত করার মতো শিক্ষার্থী নেই।'
                        : 'No matching students found in this class.'}
                    </div>
                  )}
                </div>
              </div>

              <div className="pt-3 border-t border-slate-100 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowBulkModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-700 font-semibold"
                >
                  {language === 'bn' ? 'বাতিল' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 bg-violet-600 hover:bg-violet-700 text-white rounded-xl font-bold shadow-xs"
                >
                  {language === 'bn'
                    ? `${toBnNumber(bulkSelectedIds.size)} জন যুক্ত করুন`
                    : `Enroll ${bulkSelectedIds.size} Student(s)`}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Quick Create Unpaid Coaching Invoice Modal */}
      {invoiceTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/50 backdrop-blur-xs">
          <div className="bg-white rounded-2xl shadow-xl border border-slate-200 max-w-md w-full p-5 sm:p-6 text-xs">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="font-black text-slate-900 text-sm flex items-center gap-2">
                <FilePlus2 className="w-4 h-4 text-indigo-600" />
                <span>
                  {language === 'bn' ? 'বকেয়া কোচিং ইনভয়েস তৈরি করুন' : 'Create Unpaid Coaching Invoice'}
                </span>
              </h3>
              <button
                type="button"
                onClick={() => setInvoiceTarget(null)}
                className="text-slate-400 hover:text-slate-600"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateUnpaidInvoice} className="mt-4 space-y-3.5">
              <div className="p-3 bg-indigo-50 border border-indigo-200 rounded-xl">
                <div className="font-bold text-indigo-950">
                  {invoiceTarget.student.nameBn || invoiceTarget.student.nameEn}
                </div>
                <div className="text-[11px] text-indigo-700 mt-0.5">
                  {invoiceTarget.student.className} • {language === 'bn' ? 'রোল' : 'Roll'}: {invoiceTarget.student.roll}
                  {invoiceTarget.coaching.batchName ? ` • ${invoiceTarget.coaching.batchName}` : ''}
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
                    {language === 'bn' ? 'কোচিং ফি (৳) *' : 'Amount (৳) *'}
                  </label>
                  <DigitInput
                    required
                    min={1}
                    value={invoiceAmount}
                    onValueChange={(val) => setInvoiceAmount(val)}
                    className="w-full px-3 py-2 border border-indigo-200 rounded-lg font-black text-indigo-800"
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
                  ? 'এই ইনভয়েসটি তৈরি হলে অভিভাবকের পোর্টালে বকেয়া হিসেবে দেখা যাবে এবং তিনি অনলাইনে (বিকাশ/নগদ/রকেট) পেমেন্ট করতে পারবেন অথবা স্কুলের ফি কাউন্টার থেকে পরিশোধ করা যাবে।'
                  : 'Once created, this invoice immediately appears in the Due List, Invoice List, Statement, and Guardian Online Payment portal.'}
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
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold shadow-xs"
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
                  {language === 'bn' ? 'কোচিং তালিকা থেকে বাদ দেবেন?' : 'Remove from Coaching?'}
                </h4>
                <p className="text-slate-600 mt-1">
                  {language === 'bn'
                    ? `${deleteTarget.studentNameBn || deleteTarget.studentName}-কে কোচিং তালিকা থেকে বাদ দিতে চান? পূর্ববর্তী পরিশোধিত রসিদ ও ইনভয়েস অক্ষত থাকবে।`
                    : `Remove ${deleteTarget.studentName} from the coaching list? Past invoices and receipts remain intact.`}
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
