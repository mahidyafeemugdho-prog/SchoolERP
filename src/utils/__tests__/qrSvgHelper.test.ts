import { describe, expect, it } from 'vitest';
import {
  buildAdmitCardQrPayload,
  buildExpenseVoucherQrPayload,
  buildFeeReceiptQrPayload,
  buildFeeStatementQrPayload,
  buildFinanceReportQrPayload,
  buildIncomeVoucherQrPayload,
  buildMarksheetQrPayload,
  buildQrSvgDataUrl,
  buildQrSvgString,
} from '../qrSvgHelper';
import { buildMarksheetsPrintableHtml } from '../marksheetLocale';
import { buildPrintableStatementHtml } from '../feeStatementHelper';
import { SchoolProfile, Student } from '../../types';

const school: SchoolProfile = {
  id: 'sch-1',
  schoolCode: 'SCH001',
  nameEn: 'Mirpur Model School',
  nameBn: 'মিরপুর মডেল স্কুল',
  eiin: '123456',
  addressEn: 'Mirpur-10, Dhaka',
  addressBn: 'মিরপুর-১০, ঢাকা',
  phone: '01700000000',
  email: 'info@school.edu.bd',
  principalNameEn: 'MD Rafiqul Islam',
  principalNameBn: 'মোঃ রফিকুল ইসলাম',
  currentSession: '2026',
  establishedYear: '2020',
  website: 'https://school.edu.bd',
  currencySymbol: '৳',
  timezone: 'Asia/Dhaka',
};

const student: Student = {
  id: 'st-1',
  studentId: 'SCH001-S-2026-1001',
  admissionNo: 'ADM-1',
  nameEn: 'Hiya Akhter',
  nameBn: 'হিয়া আক্তার',
  roll: '01',
  className: 'Class 10',
  section: 'A',
  shift: 'Day',
  group: 'Science',
  session: '2026',
  gender: 'Female',
  dob: '2011-01-01',
  bloodGroup: 'O+',
  religion: 'Islam',
  fatherNameEn: 'Habibur Rahman',
  fatherNameBn: 'হাবিবুর রহমান',
  motherNameEn: 'Josna',
  motherNameBn: 'জোসনা',
  guardianName: 'Habibur Rahman',
  guardianPhone: '01711111111',
  guardianRelation: 'Father',
  fatherPhone: '01711111111',
  presentAddress: 'Mirpur-10, Dhaka',
  permanentAddress: 'Mirpur-10, Dhaka',
  status: 'active',
  admissionDate: '2026-01-01',
};

describe('qrSvgHelper', () => {
  it('generates valid vector SVG markup and XML data URL synchronously', () => {
    const svg = buildQrSvgString('DOC:TEST\nREF:101', 56);
    expect(svg).toContain('<svg xmlns="http://www.w3.org/2000/svg"');
    expect(svg).toContain('width="56" height="56"');
    expect(svg).toContain('<path d="M');
    expect(svg.endsWith('</svg>')).toBe(true);

    const dataUrl = buildQrSvgDataUrl('DOC:TEST', 48);
    expect(dataUrl.startsWith('data:image/svg+xml;charset=utf-8,')).toBe(true);
    expect(decodeURIComponent(dataUrl)).toContain('<svg');
  });

  it('builds structured payloads for all invoice, admit card, and marksheet document types', () => {
    expect(
      buildFeeReceiptQrPayload({
        school,
        receiptNo: 'MR-2026-001',
        studentId: student.studentId,
        studentName: student.nameEn,
        className: student.className,
        roll: student.roll,
        amount: 2500,
        date: '2026-05-01',
        method: 'bKash',
        trxId: 'TRX123',
      })
    ).toContain('DOC:FEE-RECEIPT');

    expect(
      buildIncomeVoucherQrPayload({
        school,
        voucherNo: 'INC-2026-01',
        receivedFrom: 'Guardian',
        amount: 800,
        date: '2026-05-02',
      })
    ).toContain('DOC:INCOME-VOUCHER');

    expect(
      buildExpenseVoucherQrPayload({
        school,
        voucherNo: 'EXP-2026-01',
        paidTo: 'Stationery Mart',
        amount: 1200,
        date: '2026-05-03',
        approvedBy: 'Accountant',
      })
    ).toContain('DOC:EXPENSE-VOUCHER');

    expect(
      buildFinanceReportQrPayload({
        school,
        docType: 'CASHBOOK-STATEMENT',
        period: 'May 2026',
        income: 5000,
        expense: 2000,
        total: 3000,
      })
    ).toContain('DOC:CASHBOOK-STATEMENT');

    expect(
      buildFeeStatementQrPayload({
        school,
        studentId: student.studentId,
        studentName: student.nameEn,
        className: student.className,
        roll: student.roll,
        paid: 1500,
        due: 500,
      })
    ).toContain('DOC:FEE-STATEMENT');

    expect(
      buildAdmitCardQrPayload({
        school,
        studentId: student.studentId,
        studentName: student.nameEn,
        roll: student.roll,
        className: student.className,
        section: student.section,
        examName: 'Annual Exam',
        issueDate: '2026-11-01',
      })
    ).toContain('DOC:ADMIT-CARD');

    expect(
      buildMarksheetQrPayload({
        school,
        studentId: student.studentId,
        studentName: student.nameEn,
        roll: student.roll,
        className: student.className,
        section: student.section,
        examName: 'Annual Exam',
        obtained: 850,
        fullMarks: 1000,
        gpa: '4.75',
        grade: 'A',
        status: 'PASSED',
      })
    ).toContain('GPA:4.75');
  });

  it('embeds verification QR SVG inside printable marksheet HTML', () => {
    const html = buildMarksheetsPrintableHtml({
      studentsToRender: [student],
      school,
      defaultLogoUrl: 'logo.png',
      classSubjects: [],
      staffList: [],
      langMode: 'en',
      getSubjectsForStudent: () => [],
      getStudentMarkForSubject: () => undefined,
      meritMap: new Map(),
      title: 'Test Marksheet',
    });

    expect(html).toContain('aria-label="QR Code"');
    expect(html).toContain('Scan QR to Verify');
  });

  it('embeds verification QR SVG inside printable fee statement HTML (both register and bulk)', () => {
    const entry = {
      student,
      payments: [],
      dues: [],
      totalPaid: 1000,
      totalDue: 200,
      totalAssessed: 1200,
      overdueCount: 0,
      lastPaidDate: null,
      status: 'due' as const,
    };
    const summary = {
      studentCount: 1,
      clearedCount: 0,
      dueStudentCount: 1,
      overdueStudentCount: 0,
      totalPaid: 1000,
      totalDue: 200,
      totalAssessed: 1200,
      collectionRate: 83,
      byClass: [],
    };

    const registerHtml = buildPrintableStatementHtml({
      mode: 'register',
      entries: [entry],
      summary,
      schoolProfile: school,
      scopeTitle: 'Class 10',
      logoSrc: 'logo.png',
    });
    expect(registerHtml).toContain('aria-label="QR Code"');

    const bulkHtml = buildPrintableStatementHtml({
      mode: 'individual-bulk',
      entries: [entry],
      summary,
      schoolProfile: school,
      scopeTitle: 'Class 10',
      logoSrc: 'logo.png',
    });
    expect(bulkHtml).toContain('aria-label="QR Code"');
  });
});
