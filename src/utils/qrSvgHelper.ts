import QRCode from 'qrcode';
import { SchoolProfile } from '../types';

/**
 * Generates a crisp, self-contained vector SVG QR code string synchronously.
 * Works identically in browser DOM and exported printable HTML files with zero network requests.
 */
export function buildQrSvgString(payload: string, size = 64, quietZone = 2): string {
  const safePayload = (payload || 'VERIFIED').trim().slice(0, 420);
  const qr = QRCode.create(safePayload, { errorCorrectionLevel: 'M' });
  const moduleCount = qr.modules.size;
  const totalSize = moduleCount + quietZone * 2;
  const data = qr.modules.data;

  const rects: string[] = [];
  for (let row = 0; row < moduleCount; row++) {
    for (let col = 0; col < moduleCount; col++) {
      if (data[row * moduleCount + col]) {
        rects.push(`M${col + quietZone},${row + quietZone}h1v1h-1z`);
      }
    }
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${totalSize} ${totalSize}" width="${size}" height="${size}" shape-rendering="crispEdges" role="img" aria-label="QR Code"><rect width="${totalSize}" height="${totalSize}" fill="#ffffff"/><path d="${rects.join('')}" fill="#000000"/></svg>`;
}

/**
 * Encodes the synchronous QR SVG into a crisp data URL safe for <img src="..." />.
 */
export function buildQrSvgDataUrl(payload: string, size = 64, quietZone = 2): string {
  const svg = buildQrSvgString(payload, size, quietZone);
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

function schoolTag(school: Pick<SchoolProfile, 'nameEn' | 'eiin' | 'schoolCode'>): string {
  const name = (school.nameEn || 'SCHOOL').trim().slice(0, 36);
  const id = (school.eiin || school.schoolCode || '').trim();
  return id ? `${name} (EIIN:${id})` : name;
}

export function buildFeeReceiptQrPayload(params: {
  school: Pick<SchoolProfile, 'nameEn' | 'eiin' | 'schoolCode'>;
  receiptNo: string;
  studentId?: string;
  studentName: string;
  className?: string;
  roll?: string;
  amount: number;
  date: string;
  method?: string;
  trxId?: string;
}): string {
  return [
    'DOC:FEE-RECEIPT',
    `SCH:${schoolTag(params.school)}`,
    `REF:${params.receiptNo}`,
    params.studentId ? `SID:${params.studentId}` : '',
    `NAME:${params.studentName}`,
    params.className ? `CLS:${params.className}${params.roll ? ` R:${params.roll}` : ''}` : '',
    `AMT:BDT ${Number(params.amount || 0).toFixed(0)}`,
    `DATE:${params.date}`,
    params.method ? `VIA:${params.method}${params.trxId ? ` (${params.trxId})` : ''}` : '',
    'STATUS:PAID',
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildIncomeVoucherQrPayload(params: {
  school: Pick<SchoolProfile, 'nameEn' | 'eiin' | 'schoolCode'>;
  voucherNo: string;
  receivedFrom: string;
  amount: number;
  date: string;
  method?: string;
  trxId?: string;
}): string {
  return [
    'DOC:INCOME-VOUCHER',
    `SCH:${schoolTag(params.school)}`,
    `REF:${params.voucherNo}`,
    `FROM:${params.receivedFrom}`,
    `AMT:BDT ${Number(params.amount || 0).toFixed(0)}`,
    `DATE:${params.date}`,
    params.method ? `VIA:${params.method}${params.trxId ? ` (${params.trxId})` : ''}` : '',
    'STATUS:RECEIVED',
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildExpenseVoucherQrPayload(params: {
  school: Pick<SchoolProfile, 'nameEn' | 'eiin' | 'schoolCode'>;
  voucherNo: string;
  paidTo?: string;
  amount: number;
  date: string;
  method?: string;
  approvedBy?: string;
}): string {
  return [
    'DOC:EXPENSE-VOUCHER',
    `SCH:${schoolTag(params.school)}`,
    `REF:${params.voucherNo}`,
    params.paidTo ? `TO:${params.paidTo}` : '',
    `AMT:BDT ${Number(params.amount || 0).toFixed(0)}`,
    `DATE:${params.date}`,
    params.method ? `VIA:${params.method}` : '',
    params.approvedBy ? `BY:${params.approvedBy}` : '',
    'STATUS:APPROVED',
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildFinanceReportQrPayload(params: {
  school: Pick<SchoolProfile, 'nameEn' | 'eiin' | 'schoolCode'>;
  docType: string;
  period?: string;
  income?: number;
  expense?: number;
  total?: number;
  count?: number;
}): string {
  return [
    `DOC:${params.docType}`,
    `SCH:${schoolTag(params.school)}`,
    params.period ? `PERIOD:${params.period}` : '',
    typeof params.count === 'number' ? `ITEMS:${params.count}` : '',
    typeof params.income === 'number' ? `INC:BDT ${params.income.toFixed(0)}` : '',
    typeof params.expense === 'number' ? `EXP:BDT ${params.expense.toFixed(0)}` : '',
    typeof params.total === 'number' ? `TOTAL:BDT ${params.total.toFixed(0)}` : '',
    `GEN:${new Date().toISOString().slice(0, 10)}`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildFeeStatementQrPayload(params: {
  school: Pick<SchoolProfile, 'nameEn' | 'eiin' | 'schoolCode'>;
  studentId: string;
  studentName?: string;
  className?: string;
  roll?: string;
  paid?: number;
  due?: number;
}): string {
  return [
    'DOC:FEE-STATEMENT',
    `SCH:${schoolTag(params.school)}`,
    `SID:${params.studentId}`,
    params.studentName ? `NAME:${params.studentName}` : '',
    params.className ? `CLS:${params.className}${params.roll ? ` R:${params.roll}` : ''}` : '',
    typeof params.paid === 'number' ? `PAID:BDT ${params.paid.toFixed(0)}` : '',
    typeof params.due === 'number' ? `DUE:BDT ${params.due.toFixed(0)}` : '',
    `GEN:${new Date().toISOString().slice(0, 10)}`,
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildAdmitCardQrPayload(params: {
  school: Pick<SchoolProfile, 'nameEn' | 'eiin' | 'schoolCode'>;
  studentId: string;
  studentName: string;
  roll: string;
  className: string;
  section?: string;
  examName: string;
  session?: string;
  issueDate?: string;
}): string {
  return [
    'DOC:ADMIT-CARD',
    `SCH:${schoolTag(params.school)}`,
    `EXAM:${params.examName}${params.session ? ` ${params.session}` : ''}`,
    `SID:${params.studentId}`,
    `NAME:${params.studentName}`,
    `CLS:${params.className}${params.section ? ` (${params.section})` : ''}`,
    `ROLL:${params.roll}`,
    params.issueDate ? `ISSUED:${params.issueDate}` : '',
    'STATUS:VERIFIED',
  ]
    .filter(Boolean)
    .join('\n');
}

export function buildMarksheetQrPayload(params: {
  school: Pick<SchoolProfile, 'nameEn' | 'eiin' | 'schoolCode'>;
  studentId: string;
  studentName: string;
  roll: string;
  className: string;
  section?: string;
  examName: string;
  session?: string;
  obtained?: number;
  fullMarks?: number;
  gpa?: string;
  grade?: string;
  status?: string;
}): string {
  return [
    'DOC:MARKSHEET',
    `SCH:${schoolTag(params.school)}`,
    `EXAM:${params.examName}${params.session ? ` ${params.session}` : ''}`,
    `SID:${params.studentId}`,
    `NAME:${params.studentName}`,
    `CLS:${params.className}${params.section ? ` (${params.section})` : ''}`,
    `ROLL:${params.roll}`,
    typeof params.fullMarks === 'number' && params.fullMarks > 0 && typeof params.obtained === 'number'
      ? `MARKS:${params.obtained.toFixed(0)}/${params.fullMarks}`
      : '',
    params.gpa ? `GPA:${params.gpa}` : '',
    params.grade ? `GRADE:${params.grade}` : '',
    params.status ? `RESULT:${params.status}` : '',
  ]
    .filter(Boolean)
    .join('\n');
}
