import { describe, it, expect, beforeEach, vi } from 'vitest';
import { ClassFeeConfig, FeeInvoice, FeePayment, OnlinePaymentRequest, Student } from '../../types';

// Provide an isolated in-memory localStorage & sessionStorage for StorageService tests in Node
const memStore: Record<string, string> = {};
if (typeof globalThis.localStorage === 'undefined') {
  Object.defineProperty(globalThis, 'localStorage', {
    value: {
      getItem: (k: string) => (k in memStore ? memStore[k] : null),
      setItem: (k: string, v: string) => {
        memStore[k] = String(v);
      },
      removeItem: (k: string) => {
        delete memStore[k];
      },
      clear: () => {
        Object.keys(memStore).forEach((k) => delete memStore[k]);
      },
      key: (i: number) => Object.keys(memStore)[i] ?? null,
      get length() {
        return Object.keys(memStore).length;
      },
    },
    configurable: true,
  });
}

if (typeof globalThis.sessionStorage === 'undefined') {
  const sessStore: Record<string, string> = {};
  Object.defineProperty(globalThis, 'sessionStorage', {
    value: {
      getItem: (k: string) => (k in sessStore ? sessStore[k] : null),
      setItem: (k: string, v: string) => {
        sessStore[k] = String(v);
      },
      removeItem: (k: string) => {
        delete sessStore[k];
      },
      clear: () => {
        Object.keys(sessStore).forEach((k) => delete sessStore[k]);
      },
      key: (i: number) => Object.keys(sessStore)[i] ?? null,
      get length() {
        return Object.keys(sessStore).length;
      },
    },
    configurable: true,
  });
}

vi.mock('../../services/firebase', () => ({
  db: {},
  handleFirestoreError: vi.fn(),
  OperationType: { WRITE: 'write', DELETE: 'delete', GET: 'get', LIST: 'list' },
}));

vi.mock('firebase/firestore', () => ({
  doc: vi.fn(() => ({})),
  setDoc: vi.fn(() => Promise.resolve()),
  deleteDoc: vi.fn(() => Promise.resolve()),
}));

vi.mock('../../services/cloudSync', () => ({
  SAAS_ACTIVE_SCHOOL_KEY: 'school_erp_saas_active_school_id',
  CloudSyncService: {
    pushSliceToCloud: vi.fn(),
    pushLocalToCloud: vi.fn(),
    scheduleCloudSync: vi.fn(),
  },
}));

import { StorageService } from '../../services/storage';
import {
  buildClassFeePresetItems,
  CUSTOM_FEE_COLUMNS_KEY,
  getFirstDayOfNextMonth,
  HIDDEN_FEE_COLUMNS_KEY,
  isNewAdmissionStudent,
  resolveOldStudentBillingStartDate,
  resolveStudentMonthlyTuition,
  STANDARD_FEE_DEADLINES_KEY,
} from '../classFeePresets';

const createTestStudent = (): Student => ({
  id: 'stu_mahid_1',
  studentId: 'SCH001-S-2026-1001',
  admissionNo: 'ADM-1001',
  roll: '01',
  session: '2026',
  nameEn: 'Mahid Yafee',
  nameBn: 'মাহিদ ইয়াফি',
  className: 'Class 10',
  section: 'A',
  shift: 'Day',
  guardianName: 'Shafiq Ahmed',
  guardianPhone: '01942529984',
  guardianRelation: 'Father',
  fatherNameEn: 'Shafiq Ahmed',
  fatherNameBn: 'শফিক আহমেদ',
  motherNameEn: 'Mother Name',
  motherNameBn: 'মাতার নাম',
  presentAddress: 'Dhaka',
  permanentAddress: 'Dhaka',
  admissionDate: '2026-01-01',
  status: 'active',
  gender: 'Male',
  religion: 'Islam',
  bloodGroup: 'O+',
  dob: '2011-05-10',
});

const setupClassFeeAndCleanState = (tuitionFee = 1200) => {
  globalThis.localStorage.clear();
  globalThis.sessionStorage.clear();

  const classFee: ClassFeeConfig = {
    className: 'Class 10',
    classNameBn: 'দশম শ্রেণি',
    tuitionFee,
    sessionFee: 0,
    admissionFee: 0,
  };
  globalThis.localStorage.setItem('school_erp_class_fees', JSON.stringify([classFee]));
  globalThis.localStorage.setItem('school_erp_scheduled_fees', JSON.stringify([]));
  globalThis.localStorage.setItem('school_erp_student_transports', JSON.stringify([]));
  globalThis.localStorage.setItem('school_erp_invoices', JSON.stringify([]));
  globalThis.localStorage.setItem('school_erp_payments', JSON.stringify([]));
  globalThis.localStorage.setItem('school_erp_online_payment_requests', JSON.stringify([]));
};

describe('StorageService.getStudentDueFees — Online bKash Pay-All & Deduplication', () => {
  beforeEach(() => {
    setupClassFeeAndCleanState(1200);
  });

  it('clears all Feb–Nov 2026 dues after legacy approved "All Outstanding Dues" bKash payment without double-crediting future months', () => {
    const student = createTestStudent();

    // Legacy approvals had separate timestamp IDs for invoice and payment, and no itemized `items` array on Pay-All
    const invoices: FeeInvoice[] = [
      {
        id: 'inv_451484',
        invoiceNo: 'INV-451484',
        studentId: student.id,
        studentNameEn: student.nameEn,
        studentNameBn: student.nameBn,
        className: 'Class 10',
        section: 'A',
        roll: '01',
        session: '2026',
        feeType: 'মাসিক টিউশন ফি (Tuition Fee - জানুয়ারি 2026)',
        month: '2026-11-16',
        amount: 1200,
        discount: 0,
        netAmount: 1200,
        paidAmount: 1200,
        dueAmount: 0,
        dueDate: '2026-11-16',
        status: 'Paid',
      },
      {
        id: 'inv_544200',
        invoiceNo: 'INV-544200',
        studentId: student.id,
        studentNameEn: student.nameEn,
        studentNameBn: student.nameBn,
        className: 'Class 10',
        section: 'A',
        roll: '01',
        session: '2026',
        feeType: 'সকল বকেয়া ফি (All Outstanding Dues)',
        month: '2026-11-16',
        amount: 12000,
        discount: 0,
        netAmount: 12000,
        paidAmount: 12000,
        dueAmount: 0,
        dueDate: '2026-11-16',
        status: 'Paid',
      },
    ];

    const payments: FeePayment[] = [
      {
        id: 'pay_451434',
        receiptNo: 'MR-451434',
        invoiceId: 'inv_mismatched_451434',
        studentId: student.id,
        studentName: student.nameBn,
        className: 'Class 10',
        roll: '01',
        amount: 1200,
        paidDate: '2026-11-16',
        paymentMethod: 'bKash',
        transactionId: 'JFCC',
        collectedBy: 'bKash Online',
        notes: 'মাসিক টিউশন ফি (Tuition Fee - জানুয়ারি 2026) - অনলাইন পেমেন্ট অনুমোদন। প্রেরক: 01942529984, TrxID: JFCC',
      },
      {
        id: 'pay_544163',
        receiptNo: 'MR-544163',
        invoiceId: 'inv_mismatched_544163',
        studentId: student.id,
        studentName: student.nameBn,
        className: 'Class 10',
        roll: '01',
        amount: 12000,
        paidDate: '2026-11-16',
        paymentMethod: 'bKash',
        transactionId: 'HFVBNJ',
        collectedBy: 'bKash Online',
        notes: 'সকল বকেয়া ফি (All Outstanding Dues) - অনলাইন পেমেন্ট অনুমোদন। প্রেরক: 01942529984, TrxID: HFVBNJ',
      },
    ];

    const onlineRequests: OnlinePaymentRequest[] = [
      {
        id: 'opr_1',
        receiptNo: 'MR-451434',
        studentId: student.id,
        studentName: student.nameBn,
        studentRoll: '01',
        className: 'Class 10',
        section: 'A',
        feeTitle: 'মাসিক টিউশন ফি (Tuition Fee - জানুয়ারি 2026)',
        amount: 1200,
        paymentMethod: 'bKash',
        senderPhone: '01942529984',
        transactionId: 'JFCC',
        requestDate: '2026-11-16',
        status: 'approved',
        approvedAt: '2026-11-16T10:05:00.000Z',
      },
      {
        id: 'opr_2',
        receiptNo: 'MR-544163',
        studentId: student.id,
        studentName: student.nameBn,
        studentRoll: '01',
        className: 'Class 10',
        section: 'A',
        feeTitle: 'সকল বকেয়া ফি (All Outstanding Dues)',
        amount: 12000,
        paymentMethod: 'bKash',
        senderPhone: '01942529984',
        transactionId: 'HFVBNJ',
        requestDate: '2026-11-16',
        status: 'approved',
        approvedAt: '2026-11-16T10:08:00.000Z',
      },
    ];

    globalThis.localStorage.setItem('school_erp_invoices', JSON.stringify(invoices));
    globalThis.localStorage.setItem('school_erp_payments', JSON.stringify(payments));
    globalThis.localStorage.setItem('school_erp_online_payment_requests', JSON.stringify(onlineRequests));

    // On 2026-11-16, all 10 months (Feb..Nov) should now be cleared (0 due)
    const novDues = StorageService.getStudentDueFees(student, '2026-11-16');
    expect(novDues).toEqual([]);

    // On 2026-12-15, ONLY December 2026 should become due (৳1,200); Nov payment must NOT bleed into December
    const decDues = StorageService.getStudentDueFees(student, '2026-12-15');
    expect(decDues).toHaveLength(1);
    expect(decDues[0].month).toBe('December 2026');
    expect(decDues[0].amount).toBe(1200);
  });

  it('clears dues covered by an approved online request with explicit items even before finance invoice syncs', () => {
    const student = createTestStudent();

    const approvedReq: OnlinePaymentRequest = {
      id: 'opr_explicit_1',
      receiptNo: 'MR-888111',
      studentId: student.id,
      studentName: student.nameBn,
      studentRoll: '01',
      className: 'Class 10',
      section: 'A',
      feeTitle: 'সকল বকেয়া ফি (All Outstanding Dues)',
      amount: 2400,
      isPayAll: true,
      items: [
        {
          id: `due_tuit_2026_01_${student.id}`,
          headName: 'মাসিক টিউশন ফি (Tuition Fee - জানুয়ারি 2026)',
          month: 'January 2026',
          dueDate: '2026-01-10',
          amount: 1200,
        },
        {
          id: `due_tuit_2026_02_${student.id}`,
          headName: 'মাসিক টিউশন ফি (Tuition Fee - ফেব্রুয়ারি 2026)',
          month: 'February 2026',
          dueDate: '2026-02-10',
          amount: 1200,
        },
      ],
      paymentMethod: 'bKash',
      senderPhone: '01942529984',
      transactionId: 'TRX999',
      requestDate: '2026-02-15',
      status: 'approved',
      approvedAt: '2026-02-15T12:00:00.000Z',
    };

    globalThis.localStorage.setItem('school_erp_online_payment_requests', JSON.stringify([approvedReq]));

    const marchDues = StorageService.getStudentDueFees(student, '2026-03-15');
    expect(marchDues).toHaveLength(1);
    expect(marchDues[0].month).toBe('March 2026');
  });

  it('does NOT clear dues when an online bKash request is still pending approval', () => {
    const student = createTestStudent();

    const pendingReq: OnlinePaymentRequest = {
      id: 'opr_pending_1',
      receiptNo: 'REQ-111222',
      studentId: student.id,
      studentName: student.nameBn,
      studentRoll: '01',
      className: 'Class 10',
      section: 'A',
      feeTitle: 'সকল বকেয়া ফি (All Outstanding Dues)',
      amount: 3600,
      isPayAll: true,
      items: [
        {
          id: `due_tuit_2026_01_${student.id}`,
          headName: 'মাসিক টিউশন ফি (Tuition Fee - জানুয়ারি 2026)',
          month: 'January 2026',
          dueDate: '2026-01-10',
          amount: 1200,
        },
      ],
      paymentMethod: 'bKash',
      senderPhone: '01942529984',
      transactionId: 'PENDING1',
      requestDate: '2026-03-15',
      status: 'pending',
    };

    globalThis.localStorage.setItem('school_erp_online_payment_requests', JSON.stringify([pendingReq]));

    const marchDues = StorageService.getStudentDueFees(student, '2026-03-15');
    expect(marchDues).toHaveLength(3); // Jan, Feb, Mar remain due until approved
  });

  it('settles pre-existing unpaid invoices via approved Pay-All online request when items were omitted', () => {
    const student = createTestStudent();

    const unpaidInvoice: FeeInvoice = {
      id: 'inv_unpaid_session',
      invoiceNo: 'INV-1001',
      studentId: student.id,
      studentNameEn: student.nameEn,
      studentNameBn: student.nameBn,
      className: 'Class 10',
      section: 'A',
      roll: '01',
      session: '2026',
      feeType: 'Session Charge',
      month: 'January 2026',
      amount: 1800,
      discount: 0,
      netAmount: 1800,
      paidAmount: 0,
      dueAmount: 1800,
      dueDate: '2026-01-05',
      status: 'Unpaid',
    };

    // Session Charge (1800) + Jan Tuition (1200) = 3000 paid via approved Pay-All request
    const approvedPayAll: OnlinePaymentRequest = {
      id: 'opr_payall_only',
      receiptNo: 'MR-300001',
      studentId: student.id,
      studentName: student.nameBn,
      studentRoll: '01',
      className: 'Class 10',
      section: 'A',
      feeTitle: 'সকল বকেয়া ফি (All Outstanding Dues)',
      amount: 3000,
      isPayAll: true,
      paymentMethod: 'Nagad',
      senderPhone: '01711000000',
      transactionId: 'NGD3000',
      requestDate: '2026-01-20',
      status: 'approved',
      approvedAt: '2026-01-20T09:00:00.000Z',
    };

    globalThis.localStorage.setItem('school_erp_invoices', JSON.stringify([unpaidInvoice]));
    globalThis.localStorage.setItem('school_erp_online_payment_requests', JSON.stringify([approvedPayAll]));

    const janDues = StorageService.getStudentDueFees(student, '2026-01-20');
    expect(janDues).toEqual([]);
  });
});

describe('StorageService.getStudentDueFees — 2027 Session Deferred Billing (After January 2027)', () => {
  beforeEach(() => {
    setupClassFeeAndCleanState(1200);
  });

  const create2027Student = (): Student => ({
    ...createTestStudent(),
    id: 'stu_2027_1',
    studentId: 'SCH001-S-2027-1001',
    admissionNo: 'ADM-2027-1001',
    session: '2027',
    admissionDate: '2026-12-10',
  });

  it('has zero dues in Dec 2026 and throughout Jan 2027, then starts accruing from Feb 1, 2027 onward', () => {
    const student2027 = create2027Student();

    // Active 2026 scheduled fee + active 2027 scheduled fee + active transport
    globalThis.localStorage.setItem(
      'school_erp_scheduled_fees',
      JSON.stringify([
        {
          id: 'sf_2026_tour',
          titleEn: 'Study Tour 2026',
          titleBn: 'শিক্ষা সফর ২০২৬',
          category: 'Study Tour',
          amount: 800,
          applicableClasses: 'all',
          dueDate: '2026-10-15',
          session: '2026',
          month: 'October 2026',
          isCompulsory: true,
          status: 'active',
        },
        {
          id: 'sf_2027_session',
          titleEn: 'Session Charge 2027',
          titleBn: 'সেশন ফি ২০২৭',
          category: 'Session Fee',
          amount: 2000,
          applicableClasses: 'all',
          dueDate: '2027-02-15',
          session: '2027',
          month: 'Session 2027',
          isCompulsory: true,
          status: 'active',
        },
      ])
    );

    globalThis.localStorage.setItem(
      'school_erp_student_transports',
      JSON.stringify([
        {
          id: 'tr_2027_1',
          studentId: student2027.id,
          studentName: student2027.nameEn,
          studentNameBn: student2027.nameBn,
          className: student2027.className,
          section: student2027.section,
          roll: student2027.roll,
          guardianPhone: student2027.guardianPhone,
          routeId: 'route_1',
          routeName: 'Route A',
          monthlyFare: 500,
          startDate: '2027-01-01',
          status: 'active',
        },
      ])
    );

    // 1. In Dec 2026 (admission time): 0 dues
    expect(StorageService.getStudentDueFees(student2027, '2026-12-10')).toEqual([]);

    // 2. Mid-January & end of January 2027 (before January ends): still 0 dues
    expect(StorageService.getStudentDueFees(student2027, '2027-01-15')).toEqual([]);
    expect(StorageService.getStudentDueFees(student2027, '2027-01-31')).toEqual([]);

    // 3. On 2027-02-01 (after January 2027 ends): Jan 2027 Tuition + Jan 2027 Transport + 2027 Session Charge accrue; 2026 scheduled fee NEVER applies
    const feb1Dues = StorageService.getStudentDueFees(student2027, '2027-02-01');
    expect(feb1Dues.some((d) => d.headName.includes('Study Tour 2026'))).toBe(false);
    expect(feb1Dues.some((d) => d.month === 'January 2027' && d.headName.includes('Tuition'))).toBe(true);
    expect(feb1Dues.some((d) => d.month === 'January 2027' && d.headName.includes('Transport'))).toBe(true);
    expect(feb1Dues.some((d) => d.headName.includes('Session Charge 2027'))).toBe(true);
    expect(feb1Dues.some((d) => d.month === 'February 2027')).toBe(false);

    // 4. On 2027-02-15 (past Feb 10): February 2027 also accrues
    const feb15Dues = StorageService.getStudentDueFees(student2027, '2027-02-15');
    expect(feb15Dues.some((d) => d.month === 'February 2027' && d.headName.includes('Tuition'))).toBe(true);
  });

  it('does not show deferred unpaid admission invoice until 2027-02-01 and respects advance payment of Jan 2027', () => {
    const student2027 = create2027Student();

    const unpaidAdmInv: FeeInvoice = {
      id: 'inv_adm_2027',
      invoiceNo: 'INV-2027-10001',
      studentId: student2027.id,
      studentNameEn: student2027.nameEn,
      studentNameBn: student2027.nameBn,
      className: student2027.className,
      section: student2027.section,
      roll: student2027.roll,
      session: '2027',
      feeType: 'নতুন ভর্তি ফি (2027 সেশন)',
      month: '2027 Session Admission',
      amount: 2500,
      discount: 0,
      netAmount: 2500,
      paidAmount: 0,
      dueAmount: 2500,
      dueDate: '2027-02-01',
      status: 'Unpaid',
    };

    const advanceJanTuitionInv: FeeInvoice = {
      id: 'inv_adv_jan_2027',
      invoiceNo: 'INV-2027-10002',
      studentId: student2027.id,
      studentNameEn: student2027.nameEn,
      studentNameBn: student2027.nameBn,
      className: student2027.className,
      section: student2027.section,
      roll: student2027.roll,
      session: '2027',
      feeType: 'Monthly Tuition Fee (জানুয়ারি - মাসিক বেতন)',
      month: 'January 2027',
      amount: 1200,
      discount: 0,
      netAmount: 1200,
      paidAmount: 1200,
      dueAmount: 0,
      dueDate: '2026-12-10',
      status: 'Paid',
    };

    globalThis.localStorage.setItem('school_erp_invoices', JSON.stringify([unpaidAdmInv, advanceJanTuitionInv]));

    // Still 0 dues before Feb 1, 2027
    expect(StorageService.getStudentDueFees(student2027, '2026-12-10')).toEqual([]);
    expect(StorageService.getStudentDueFees(student2027, '2027-01-25')).toEqual([]);

    // On Feb 1, 2027: unpaid admission invoice shows up, while pre-paid Jan 2027 tuition does NOT appear as due
    const feb1Dues = StorageService.getStudentDueFees(student2027, '2027-02-01');
    expect(feb1Dues).toHaveLength(1);
    expect(feb1Dues[0].id).toBe('due_inv_inv_adm_2027');
  });
});

describe('Class-wise Fee Presets & Last Date Due List Integration', () => {
  beforeEach(() => {
    setupClassFeeAndCleanState(1200);
  });

  it('syncs deleted standard columns, edited rates, and newly added custom fee items into Counter presets while preserving Admission & Tuition', () => {
    const class10Fee: ClassFeeConfig = {
      className: 'Class 10',
      classNameBn: '10ম শ্রেণি',
      admissionFee: 2500,
      tuitionFee: 1200,
      sessionFee: 5000,
      examFee1stModelTest: 0,
      examFee1stSemester: 0,
      examFee2ndModelTest: 0,
      examFee2ndSemester: 0,
      examFee3rdModelTest: 700,
      examFee3rdSemester: 900,
      customFees: {
        fee_science_fair: 650,
        fee_zero_nursery_only: 0,
      },
    };

    const hidden = [
      'examFee1stModelTest',
      'examFee1stSemester',
      'examFee2ndModelTest',
      'examFee2ndSemester',
    ];

    const customColumns = [
      {
        id: 'fee_science_fair',
        nameEn: 'Science Fair Fee',
        nameBn: 'বিজ্ঞান মেলা ফি',
        defaultAmount: 500,
        dueDate: '2026-12-10',
      },
      {
        id: 'fee_zero_nursery_only',
        nameEn: 'Drawing Kit',
        nameBn: 'ড্রয়িং কিট',
        defaultAmount: 200,
      },
    ];

    const presets = buildClassFeePresetItems({
      classFee: class10Fee,
      hiddenStandardColumns: hidden,
      customColumns,
    });

    const ids = presets.map((p) => p.id);
    // Admission stays intact; Monthly Tuition is handled via the 12-month grid (not duplicated in presets)
    expect(presets.find((p) => p.id === 'admission')?.defaultAmount).toBe(2500);
    expect(ids).not.toContain('tuition');
    // Deleted standard columns MUST NOT appear with 0৳
    expect(ids).not.toContain('exam_mt1');
    expect(ids).not.toContain('exam_sem1');
    expect(ids).not.toContain('exam_mt2');
    expect(ids).not.toContain('exam_sem2');
    // Active exam columns appear with updated rates
    expect(presets.find((p) => p.id === 'exam_mt3')?.defaultAmount).toBe(700);
    expect(presets.find((p) => p.id === 'exam_sem3')?.defaultAmount).toBe(900);
    // Added custom column appears with Class 10 override (650), while 0-rate custom column for this class is omitted
    expect(presets.find((p) => p.id === 'custom_fee_science_fair')?.defaultAmount).toBe(650);
    expect(ids).not.toContain('custom_fee_zero_nursery_only');
    // Removed Tour & Sports default presets do not appear; Transport does NOT appear when student has no active transport
    expect(ids).not.toContain('tour');
    expect(ids).not.toContain('sports');
    expect(ids).not.toContain('transport');

    // Transport preset DOES appear with student's assigned fare when active transport is mapped
    const activeTransport = {
      id: 'st_tr_1',
      studentId: 'stu_tr_1',
      studentName: 'Bus Student',
      studentNameBn: 'বাস শিক্ষার্থী',
      className: 'Class 10',
      section: 'A',
      roll: '01',
      guardianPhone: '01700000000',
      routeId: 'r1',
      routeName: 'Route 1',
      pickupPoint: 'Gate',
      monthlyFare: 900,
      assignedDate: '2026-01-01',
      status: 'active' as const,
    };
    const transportPresets = buildClassFeePresetItems({
      classFee: class10Fee,
      hiddenStandardColumns: hidden,
      customColumns,
      transport: activeTransport,
    });
    expect(transportPresets.find((p) => p.id === 'transport')?.defaultAmount).toBe(900);

    const customTransportPresets = buildClassFeePresetItems({
      classFee: class10Fee,
      hiddenStandardColumns: hidden,
      customColumns: [
        ...customColumns,
        { id: 'bus_col', nameEn: 'Transport Fee', nameBn: 'পরিবহন ফি', defaultAmount: 1500 },
      ],
      transport: activeTransport,
    });
    expect(customTransportPresets.find((p) => p.id === 'custom_bus_col')?.defaultAmount).toBe(1500);

    // Non-transport student does NOT see custom transport fee column either
    const nonTransportCustomPresets = buildClassFeePresetItems({
      classFee: class10Fee,
      hiddenStandardColumns: hidden,
      customColumns: [
        { id: 'bus_col', nameEn: 'Transport Fee', nameBn: 'পরিবহন ফি', defaultAmount: 1500 },
      ],
      transport: null,
    });
    expect(nonTransportCustomPresets.map((p) => p.id)).not.toContain('custom_bus_col');
    expect(nonTransportCustomPresets.map((p) => p.id)).not.toContain('transport');
  });

  it('shows Admission Fee ONLY for new admission students and excludes it for old/promoted students', () => {
    const class10Fee: ClassFeeConfig = {
      className: 'Class 10',
      classNameBn: 'দশম শ্রেণি',
      admissionFee: 2500,
      tuitionFee: 1200,
      sessionFee: 5000,
    };

    const newStudent: Student = {
      ...createTestStudent(),
      id: 'stu_new_1',
      studentId: 'SCH003-S-2026-2001',
      session: '2026',
      admissionDate: '2026-01-15',
      admissionType: 'new',
    };

    const explicitOldStudent: Student = {
      ...createTestStudent(),
      id: 'stu_old_1',
      studentId: 'SCH003-S-2026-1003',
      session: '2026',
      admissionDate: '2026-01-10',
      admissionType: 'old',
    };

    const priorYearOldStudent: Student = {
      ...createTestStudent(),
      id: 'stu_old_2025',
      studentId: 'SCH003-S-2025-1005',
      session: '2025',
      admissionDate: '2025-01-10',
    };

    expect(isNewAdmissionStudent(newStudent, '2026')).toBe(true);
    expect(isNewAdmissionStudent(explicitOldStudent, '2026')).toBe(false);
    expect(isNewAdmissionStudent(priorYearOldStudent, '2026')).toBe(false);

    // Promoted student becomes old automatically
    globalThis.localStorage.setItem('school_erp_students', JSON.stringify([newStudent]));
    StorageService.promoteStudentsBatch(
      [{ studentId: newStudent.id, className: 'Class 10', roll: '01', session: '2027' }],
      '2027'
    );
    const promoted = StorageService.getStudents().find((s) => s.id === newStudent.id)!;
    expect(promoted.admissionType).toBe('old');
    expect(isNewAdmissionStudent(promoted, '2027')).toBe(false);

    // Preset items check: New student gets admission + session; Old student does NOT get admission; neither gets duplicate tuition preset
    const newPresets = buildClassFeePresetItems({
      classFee: class10Fee,
      isNewAdmission: isNewAdmissionStudent(newStudent, '2026'),
    });
    expect(newPresets.map((p) => p.id)).toContain('admission');
    expect(newPresets.map((p) => p.id)).not.toContain('tuition');

    const oldPresets = buildClassFeePresetItems({
      classFee: class10Fee,
      isNewAdmission: isNewAdmissionStudent(explicitOldStudent, '2026'),
    });
    expect(oldPresets.map((p) => p.id)).not.toContain('admission');
    expect(oldPresets.map((p) => p.id)).not.toContain('tuition');
    expect(oldPresets.map((p) => p.id)).toContain('session');

    // Pre-session intake (e.g. Dec 2026 admission for 2027 Session) stays New Admission
    const preSessionNewStudent: Student = {
      ...createTestStudent(),
      id: 'stu_new_2027_dec',
      studentId: '20270275',
      session: '2027',
      admissionDate: '2026-12-17',
      admissionType: 'new',
      status: 'active',
    };
    expect(isNewAdmissionStudent(preSessionNewStudent, '2027')).toBe(true);
    const preSessionPresets = buildClassFeePresetItems({
      classFee: class10Fee,
      isNewAdmission: isNewAdmissionStudent(preSessionNewStudent, '2027'),
    });
    expect(preSessionPresets.map((p) => p.id)).toContain('admission');
  });

  it('does not generate new monthly or scheduled dues for inactive, transferred, or graduated students', () => {
    const class10Fee: ClassFeeConfig = {
      className: 'Class 10',
      classNameBn: 'দশম শ্রেণি',
      admissionFee: 2500,
      tuitionFee: 1200,
      sessionFee: 5000,
    };
    globalThis.localStorage.setItem('school_erp_class_fees', JSON.stringify([class10Fee]));

    for (const status of ['inactive', 'transferred', 'graduated'] as const) {
      const nonActiveStudent: Student = {
        ...createTestStudent(),
        id: `stu_${status}`,
        status,
      };
      expect(StorageService.getStudentDueFees(nonActiveStudent, '2026-04-20')).toEqual([]);
      expect(isNewAdmissionStudent(nonActiveStudent, '2026')).toBe(false);
    }
  });

  it('adds unpaid custom and standard class fees to Due List on/after their Last Date (with late fine when overdue) and clears when paid', () => {
    const student = createTestStudent();
    const class10Fee: ClassFeeConfig = {
      className: 'Class 10',
      classNameBn: 'দশম শ্রেণি',
      admissionFee: 2500,
      tuitionFee: 1200,
      sessionFee: 0,
      examFee1stModelTest: 0,
      examFee1stSemester: 0,
      examFee2ndModelTest: 0,
      examFee2ndSemester: 0,
      examFee3rdModelTest: 700,
      examFee3rdSemester: 900,
      customFees: {
        fee_lab_2026: 450,
      },
    };
    globalThis.localStorage.setItem('school_erp_class_fees', JSON.stringify([class10Fee]));
    globalThis.localStorage.setItem(
      HIDDEN_FEE_COLUMNS_KEY,
      JSON.stringify(['examFee1stModelTest', 'examFee1stSemester', 'examFee2ndModelTest', 'examFee2ndSemester'])
    );
    globalThis.localStorage.setItem(
      CUSTOM_FEE_COLUMNS_KEY,
      JSON.stringify([
        {
          id: 'fee_lab_2026',
          nameEn: 'Science Lab Fee',
          nameBn: 'বিজ্ঞান ল্যাব ফি',
          defaultAmount: 300,
          dueDate: '2026-01-20',
          lateFee: 50,
        },
      ])
    );
    globalThis.localStorage.setItem(
      STANDARD_FEE_DEADLINES_KEY,
      JSON.stringify({
        examFee3rdModelTest: { dueDate: '2026-01-25', lateFee: 100 },
        // Even if someone left a deadline on a hidden column, deleted columns never charge
        examFee1stModelTest: { dueDate: '2026-01-05', lateFee: 50 },
      })
    );

    // 1. Before Jan 10: neither tuition nor Jan 20/Jan 25 fees are due yet
    expect(StorageService.getStudentDueFees(student, '2026-01-09')).toEqual([]);

    // 2. On Jan 15: January Tuition (due 10th) IS due, while Jan 20 custom fee & Jan 25 exam fee are NOT due yet
    const jan15Dues = StorageService.getStudentDueFees(student, '2026-01-15');
    expect(jan15Dues.some((d) => d.month === 'January 2026' && d.amount === 1200)).toBe(true);
    expect(jan15Dues.some((d) => d.id.includes('fee_lab_2026'))).toBe(false);
    expect(jan15Dues.some((d) => d.id.includes('examFee3rdModelTest'))).toBe(false);

    // 3. On Jan 20 (exact last date for Science Lab Fee): appears in Due List without late fine yet
    const jan20Dues = StorageService.getStudentDueFees(student, '2026-01-20');
    const labOnDueDate = jan20Dues.find((d) => d.id === `due_custom_fee_lab_2026_${student.id}`);
    expect(labOnDueDate).toBeDefined();
    expect(labOnDueDate?.amount).toBe(450);
    expect(labOnDueDate?.isOverdue).toBe(false);

    // 4. On Jan 26 (past both Jan 20 and Jan 25): both Science Lab Fee (450+50=500) and 3rd Model Test (700+100=800) are overdue; deleted 1st Model Test stays excluded
    const jan26Dues = StorageService.getStudentDueFees(student, '2026-01-26');
    const labOverdue = jan26Dues.find((d) => d.id === `due_custom_fee_lab_2026_${student.id}`);
    const mt3Overdue = jan26Dues.find((d) => d.id === `due_std_examFee3rdModelTest_${student.id}`);
    expect(labOverdue?.amount).toBe(500);
    expect(labOverdue?.isOverdue).toBe(true);
    expect(mt3Overdue?.amount).toBe(800);
    expect(mt3Overdue?.isOverdue).toBe(true);
    expect(jan26Dues.some((d) => d.id.includes('examFee1stModelTest'))).toBe(false);

    // 5. After student pays Science Lab Fee & 3rd Model Test Fee via invoice, both disappear from Due List
    const paidInv: FeeInvoice = {
      id: 'inv_paid_fees',
      invoiceNo: 'INV-2026-777',
      studentId: student.id,
      studentNameEn: student.nameEn,
      studentNameBn: student.nameBn,
      className: 'Class 10',
      section: 'A',
      roll: '01',
      session: '2026',
      feeType: 'Science Lab Fee + 3rd Model Test Fee',
      month: '2026 Session',
      items: [
        { id: 'it1', headName: 'Science Lab Fee (বিজ্ঞান ল্যাব ফি)', month: '2026 Session', amount: 450 },
        { id: 'it2', headName: '3rd Model Test Fee (3য় মডেল টেস্ট ফি)', month: '2026 Session', amount: 700 },
      ],
      amount: 1150,
      discount: 0,
      netAmount: 1150,
      paidAmount: 1150,
      dueAmount: 0,
      dueDate: '2026-01-26',
      status: 'Paid',
    };
    globalThis.localStorage.setItem('school_erp_invoices', JSON.stringify([paidInv]));

    const afterPayDues = StorageService.getStudentDueFees(student, '2026-01-26');
    expect(afterPayDues.some((d) => d.id.includes('fee_lab_2026'))).toBe(false);
    expect(afterPayDues.some((d) => d.id.includes('examFee3rdModelTest'))).toBe(false);
    // January tuition still intact in Due List
    expect(afterPayDues.some((d) => d.month === 'January 2026')).toBe(true);
  });
});

describe('Old Student Billing Start Date — No Backdated Dues When Added via Form', () => {
  beforeEach(() => {
    setupClassFeeAndCleanState(1200);
  });

  it('produces zero backdated dues for an old student added in Dec 2026 and starts billing in Jan 2027', () => {
    const addedDec2026Ms = Date.UTC(2026, 11, 20, 10, 0, 0); // 2026-12-20
    const oldStudentAddedViaForm: Student = {
      ...createTestStudent(),
      id: `std_${addedDec2026Ms}`,
      studentId: '20260099',
      session: '2026',
      admissionDate: '2026-01-10',
      admissionType: 'old',
      status: 'active',
    };

    expect(getFirstDayOfNextMonth('2026-12-20')).toBe('2027-01-01');
    expect(resolveOldStudentBillingStartDate(oldStudentAddedViaForm)).toBe('2027-01-01');

    // Configure past scheduled fee, transport, standard deadline & custom fee in 2026
    globalThis.localStorage.setItem(
      'school_erp_scheduled_fees',
      JSON.stringify([
        {
          id: 'sf_2026_past',
          titleEn: 'Annual Picnic 2026',
          titleBn: 'বার্ষিক পিকনিক ২০২৬',
          category: 'Picnic',
          amount: 500,
          applicableClasses: 'all',
          dueDate: '2026-06-15',
          session: '2026',
          month: 'June 2026',
          isCompulsory: true,
          status: 'active',
        },
        {
          id: 'sf_2027_future',
          titleEn: 'Annual Sports 2027',
          titleBn: 'বার্ষিক ক্রীড়া ২০২৭',
          category: 'Sports',
          amount: 300,
          applicableClasses: 'all',
          dueDate: '2027-02-01',
          session: '2026',
          month: 'February 2027',
          isCompulsory: true,
          status: 'active',
        },
      ])
    );
    globalThis.localStorage.setItem(
      'school_erp_student_transports',
      JSON.stringify([
        {
          id: 'tr_old_1',
          studentId: oldStudentAddedViaForm.id,
          studentName: oldStudentAddedViaForm.nameEn,
          studentNameBn: oldStudentAddedViaForm.nameBn,
          className: oldStudentAddedViaForm.className,
          section: oldStudentAddedViaForm.section,
          roll: oldStudentAddedViaForm.roll,
          guardianPhone: oldStudentAddedViaForm.guardianPhone,
          routeId: 'route_1',
          routeName: 'Route A',
          monthlyFare: 500,
          startDate: '2026-01-01',
          status: 'active',
        },
      ])
    );
    globalThis.localStorage.setItem(
      STANDARD_FEE_DEADLINES_KEY,
      JSON.stringify({
        examFee1stModelTest: { dueDate: '2026-03-20', lateFee: 50 },
      })
    );
    globalThis.localStorage.setItem(
      CUSTOM_FEE_COLUMNS_KEY,
      JSON.stringify([
        {
          id: 'fee_id_card_2026',
          nameEn: 'ID Card Fee',
          nameBn: 'আইডি কার্ড ফি',
          defaultAmount: 150,
          dueDate: '2026-02-10',
        },
      ])
    );

    // On 2026-12-20 (same month added): ZERO backdated or premature future dues
    expect(StorageService.getStudentDueFees(oldStudentAddedViaForm, '2026-12-20')).toEqual([]);

    // On 2027-01-05 (billing month started, before 10th): no Jan tuition/transport and no 2026 fees
    const jan5Dues = StorageService.getStudentDueFees(oldStudentAddedViaForm, '2027-01-05');
    expect(jan5Dues.some((d) => d.month === 'January 2027')).toBe(false);
    expect(jan5Dues.some((d) => d.headName.includes('Annual Picnic 2026'))).toBe(false);
    expect(jan5Dues.some((d) => d.id.includes('examFee1stModelTest'))).toBe(false);
    expect(jan5Dues.some((d) => d.id.includes('fee_id_card_2026'))).toBe(false);

    // On 2027-01-15 (next month past 10th): ONLY Jan 2027 tuition + transport (+ future 2027 scheduled fee); NO 2026 fees
    const jan2027Dues = StorageService.getStudentDueFees(oldStudentAddedViaForm, '2027-01-15');
    expect(jan2027Dues.some((d) => d.month === 'January 2027' && d.headName.includes('Tuition'))).toBe(true);
    expect(jan2027Dues.some((d) => d.month === 'January 2027' && d.headName.includes('Transport'))).toBe(true);
    expect(jan2027Dues.some((d) => d.headName.includes('Annual Picnic 2026'))).toBe(false);
    expect(jan2027Dues.some((d) => d.id.includes('examFee1stModelTest'))).toBe(false);
    expect(jan2027Dues.some((d) => d.id.includes('fee_id_card_2026'))).toBe(false);
  });

  it('respects explicit billingStartDate set to the current month (skips prior months, bills only current month onward)', () => {
    const oldStudentCurrentMonth: Student = {
      ...createTestStudent(),
      id: `std_${Date.UTC(2026, 11, 20)}`,
      session: '2026',
      admissionDate: '2025-01-10',
      admissionType: 'old',
      billingStartDate: '2026-12-01',
      status: 'active',
    };

    const decDues = StorageService.getStudentDueFees(oldStudentCurrentMonth, '2026-12-20');
    expect(decDues).toHaveLength(1);
    expect(decDues[0].month).toBe('December 2026');
  });

  it('keeps normal current-year dues for promoted students created in an earlier year', () => {
    const promotedFrom2025: Student = {
      ...createTestStudent(),
      id: `std_${Date.UTC(2025, 2, 10)}`, // Created March 2025
      session: '2026',
      admissionDate: '2025-03-10',
      admissionType: 'old',
      status: 'active',
    };

    expect(resolveOldStudentBillingStartDate(promotedFrom2025)).toBe('2025-04-01');
    const feb2026Dues = StorageService.getStudentDueFees(promotedFrom2025, '2026-02-15');
    expect(feb2026Dues.some((d) => d.month === 'January 2026')).toBe(true);
    expect(feb2026Dues.some((d) => d.month === 'February 2026')).toBe(true);
  });
});

describe('Student Fee Concessions — Scholarships, Half-Free, Full-Free & Custom Monthly Tuition', () => {
  beforeEach(() => {
    setupClassFeeAndCleanState(1000);
  });

  it('calculates regular, free, half, percentage, fixed_discount, and fixed_amount (lower & higher) correctly', () => {
    const base = createTestStudent();

    expect(resolveStudentMonthlyTuition(base, 1000).effectiveRate).toBe(1000);

    const freeStudent: Student = {
      ...base,
      feeConcession: { type: 'free', categoryLabel: 'সম্পূর্ণ ফ্রি' },
    };
    const freeRes = resolveStudentMonthlyTuition(freeStudent, 1000);
    expect(freeRes.effectiveRate).toBe(0);
    expect(freeRes.isFree).toBe(true);
    expect(freeRes.discountAmount).toBe(1000);
    expect(StorageService.getStudentDueFees(freeStudent, '2026-03-15')).toEqual([]);

    const halfStudent: Student = {
      ...base,
      feeConcession: { type: 'half', categoryLabel: 'হাফ ফ্রি' },
    };
    expect(resolveStudentMonthlyTuition(halfStudent, 1000).effectiveRate).toBe(500);
    const halfDues = StorageService.getStudentDueFees(halfStudent, '2026-01-15');
    expect(halfDues).toHaveLength(1);
    expect(halfDues[0].amount).toBe(500);

    const stipendStudent: Student = {
      ...base,
      feeConcession: { type: 'percentage', value: 30, categoryLabel: 'উপবৃত্তি' },
    };
    expect(resolveStudentMonthlyTuition(stipendStudent, 1000).effectiveRate).toBe(700);
    const stipendDues = StorageService.getStudentDueFees(stipendStudent, '2026-01-15');
    expect(stipendDues[0].amount).toBe(700);
    expect(stipendDues[0].headName).toContain('উপবৃত্তি');

    const fixedDiscStudent: Student = {
      ...base,
      feeConcession: { type: 'fixed_discount', value: 250, categoryLabel: 'ভাই-বোন ছাড়' },
    };
    expect(resolveStudentMonthlyTuition(fixedDiscStudent, 1000).effectiveRate).toBe(750);

    const customLowerStudent: Student = {
      ...base,
      feeConcession: { type: 'fixed_amount', value: 400, categoryLabel: 'বিশেষ ছাড়' },
    };
    expect(resolveStudentMonthlyTuition(customLowerStudent, 1000).effectiveRate).toBe(400);

    const customHigherStudent: Student = {
      ...base,
      feeConcession: { type: 'fixed_amount', value: 1500, categoryLabel: 'বিশেষ কোচিংসহ' },
    };
    const higherRes = resolveStudentMonthlyTuition(customHigherStudent, 1000);
    expect(higherRes.effectiveRate).toBe(1500);
    expect(higherRes.extraAmount).toBe(500);
    expect(StorageService.getStudentDueFees(customHigherStudent, '2026-01-15')[0].amount).toBe(1500);

    // Preset items exclude redundant monthly tuition (monthly selector grid reflects effective concession rate)
    const classFee: ClassFeeConfig = {
      className: 'Class 10',
      classNameBn: 'দশম শ্রেণি',
      tuitionFee: 1000,
      sessionFee: 2000,
      admissionFee: 1500,
    };
    const presets = buildClassFeePresetItems({
      classFee,
      studentTuitionRate: resolveStudentMonthlyTuition(halfStudent, 1000).effectiveRate,
    });
    expect(presets.find((p) => p.id === 'tuition')).toBeUndefined();
    expect(presets.find((p) => p.id === 'transport')).toBeUndefined();
  });
});


