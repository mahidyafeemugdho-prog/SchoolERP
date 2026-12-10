import { Notice, Staff, Student } from '../types';

export interface CommunicationRecipient {
  id: string;
  name: string;
  subLabel?: string;
  phone: string;
  guardianName?: string;
  category?: string;
  message: string;
}

const BN_DIGIT_MAP: Record<string, string> = {
  '০': '0',
  '১': '1',
  '২': '2',
  '৩': '3',
  '৪': '4',
  '৫': '5',
  '৬': '6',
  '৭': '7',
  '৮': '8',
  '৯': '9',
};

export function toAsciiDigits(input: string): string {
  return String(input || '').replace(/[০-৯]/g, (d) => BN_DIGIT_MAP[d] ?? d);
}

/**
 * Normalizes a Bangladeshi or international phone string into clean dialable format.
 * Preserves leading + if present, strips whitespace/dashes/parentheses.
 */
export function normalizePhoneNumber(raw?: string | null): string {
  const ascii = toAsciiDigits(String(raw || '')).trim();
  if (!ascii) return '';
  const hasPlus = ascii.startsWith('+');
  const digits = ascii.replace(/\D/g, '');
  if (digits.length < 6) return '';

  // Local 11-digit BD number like 01712345678 -> +8801712345678
  if (!hasPlus && digits.length === 11 && digits.startsWith('01')) {
    return `+88${digits}`;
  }
  // 10-digit BD number missing leading 0 (1712345678) -> +8801712345678
  if (!hasPlus && digits.length === 10 && digits.startsWith('1')) {
    return `+880${digits}`;
  }
  // 13-digit BD number 8801712345678 -> +8801712345678
  if (!hasPlus && digits.length === 13 && digits.startsWith('8801')) {
    return `+${digits}`;
  }

  return hasPlus ? `+${digits}` : digits;
}

/**
 * Returns digits-only international number suitable for https://wa.me/<number>
 */
export function toInternationalBDPhone(raw?: string | null): string {
  const normalized = normalizePhoneNumber(raw);
  if (!normalized) return '';
  return normalized.replace(/^\+/, '');
}

export function toTelHref(raw?: string | null): string {
  const normalized = normalizePhoneNumber(raw);
  return normalized ? `tel:${normalized}` : '';
}

export function toSmsHref(raw?: string | null, message?: string): string {
  const normalized = normalizePhoneNumber(raw);
  if (!normalized) return '';
  const body = (message || '').trim();
  return body ? `sms:${normalized}?body=${encodeURIComponent(body)}` : `sms:${normalized}`;
}

export function toBulkSmsHref(phones: (string | null | undefined)[], message?: string): string {
  const unique = Array.from(
    new Set(phones.map((p) => normalizePhoneNumber(p)).filter(Boolean))
  );
  if (unique.length === 0) return '';
  const body = (message || '').trim();
  const joined = unique.join(',');
  return body ? `sms:${joined}?body=${encodeURIComponent(body)}` : `sms:${joined}`;
}

export function toWhatsAppHref(raw?: string | null, message?: string): string {
  const intl = toInternationalBDPhone(raw);
  if (!intl) return '';
  const text = (message || '').trim();
  return text ? `https://wa.me/${intl}?text=${encodeURIComponent(text)}` : `https://wa.me/${intl}`;
}

export function buildNoticeShareMessage(
  notice: Pick<Notice, 'title' | 'content' | 'category' | 'date' | 'author' | 'targetAudience' | 'targetClass'>,
  schoolName: string,
  lang: 'bn' | 'en' = 'bn'
): string {
  const cleanSchool = (schoolName || 'School').trim();
  const audienceLine =
    notice.targetAudience === 'Class' && notice.targetClass ? ` (${notice.targetClass})` : '';
  if (lang === 'bn') {
    return [
      `${cleanSchool}`,
      `[নোটিশ${audienceLine}] ${notice.title}`,
      '',
      notice.content,
      '',
      `তারিখ: ${notice.date} | প্রকাশক: ${notice.author}`,
    ].join('\n');
  }
  return [
    `${cleanSchool}`,
    `[Notice${audienceLine}] ${notice.title}`,
    '',
    notice.content,
    '',
    `Date: ${notice.date} | Published by: ${notice.author}`,
  ].join('\n');
}

export function buildAttendanceMessage(params: {
  studentName: string;
  roll?: string;
  className: string;
  section?: string;
  date: string;
  status: string;
  inTime?: string;
  outTime?: string;
  schoolName: string;
  lang?: 'bn' | 'en';
}): string {
  const {
    studentName,
    roll,
    className,
    section,
    date,
    status,
    inTime,
    outTime,
    schoolName,
    lang = 'bn',
  } = params;
  const clsInfo = `${className}${section ? ` (${section})` : ''}${roll ? `, রোল ${roll}` : ''}`;
  const clsInfoEn = `${className}${section ? ` (Sec ${section})` : ''}${roll ? `, Roll ${roll}` : ''}`;

  if (lang === 'bn') {
    if (status === 'Absent') {
      return `সম্মানিত অভিভাবক, আপনার সন্তান ${studentName} (${clsInfo}) আজ (${date}) বিদ্যালয়ে অনুপস্থিত রয়েছে। অনুগ্রহ করে শ্রেণি শিক্ষকের সাথে যোগাযোগ করুন। — ${schoolName}`;
    }
    if (status === 'Late') {
      return `সম্মানিত অভিভাবক, আপনার সন্তান ${studentName} (${clsInfo}) আজ (${date}) দেরিতে বিদ্যালয়ে উপস্থিত হয়েছে${inTime ? ` (প্রবেশ: ${inTime})` : ''}। — ${schoolName}`;
    }
    if (status === 'Present') {
      return `সম্মানিত অভিভাবক, আপনার সন্তান ${studentName} (${clsInfo}) আজ (${date}) বিদ্যালয়ে উপস্থিত হয়েছে${inTime ? ` (প্রবেশ: ${inTime})` : ''}${outTime ? `, প্রস্থান: ${outTime}` : ''}। — ${schoolName}`;
    }
    if (status === 'Excused') {
      return `সম্মানিত অভিভাবক, আপনার সন্তান ${studentName} (${clsInfo}) আজ (${date}) অনুমোদিত ছুটি (Excused) হিসেবে নথিভুক্ত রয়েছে। — ${schoolName}`;
    }
    return `সম্মানিত অভিভাবক, আপনার সন্তান ${studentName} (${clsInfo})-এর আজকের (${date}) উপস্থিতি সম্পর্কে জানতে বিদ্যালয়ে যোগাযোগ করুন। — ${schoolName}`;
  }

  if (status === 'Absent') {
    return `Dear Guardian, ${studentName} (${clsInfoEn}) is marked ABSENT today (${date}). Please contact the class teacher. — ${schoolName}`;
  }
  if (status === 'Late') {
    return `Dear Guardian, ${studentName} (${clsInfoEn}) arrived LATE today (${date})${inTime ? ` at ${inTime}` : ''}. — ${schoolName}`;
  }
  if (status === 'Present') {
    return `Dear Guardian, ${studentName} (${clsInfoEn}) is PRESENT at school today (${date})${inTime ? ` (In: ${inTime})` : ''}${outTime ? ` (Out: ${outTime})` : ''}. — ${schoolName}`;
  }
  if (status === 'Excused') {
    return `Dear Guardian, ${studentName} (${clsInfoEn}) is marked Excused / On Leave today (${date}). — ${schoolName}`;
  }
  return `Dear Guardian, please contact school regarding ${studentName} (${clsInfoEn})'s attendance for ${date}. — ${schoolName}`;
}

export function buildStaffAttendanceMessage(params: {
  staffName: string;
  designation?: string;
  date: string;
  status: string;
  schoolName: string;
  lang?: 'bn' | 'en';
}): string {
  const { staffName, designation, date, status, schoolName, lang = 'bn' } = params;
  const roleSuffix = designation ? ` (${designation})` : '';
  if (lang === 'bn') {
    if (status === 'Absent') {
      return `প্রিয় ${staffName}${roleSuffix}, আজ (${date}) বিদ্যালয়ে আপনার অনুপস্থিতি নথিভুক্ত হয়েছে। জরুরি প্রয়োজনে অফিসের সাথে যোগাযোগ করুন। — ${schoolName}`;
    }
    if (status === 'Late') {
      return `প্রিয় ${staffName}${roleSuffix}, আজ (${date}) বিদ্যালয়ে আপনার উপস্থিতি দেরি হিসেবে নথিভুক্ত হয়েছে। — ${schoolName}`;
    }
    return `প্রিয় ${staffName}${roleSuffix}, আজ (${date}) বিদ্যালয়ের হাজিরা ও অফিসিয়াল তথ্যের জন্য যোগাযোগ করা হলো। — ${schoolName}`;
  }
  return `Dear ${staffName}${roleSuffix}, attendance notice for ${date} (Status: ${status}). — ${schoolName}`;
}

export function buildExamResultMessage(params: {
  studentName: string;
  roll?: string;
  className: string;
  section?: string;
  examName: string;
  totalObtained: number;
  fullMarks?: number;
  gpa: number;
  grade: string;
  status: 'PASSED' | 'FAILED' | string;
  rank?: number;
  schoolName: string;
  lang?: 'bn' | 'en';
}): string {
  const {
    studentName,
    roll,
    className,
    section,
    examName,
    totalObtained,
    fullMarks,
    gpa,
    grade,
    status,
    rank,
    schoolName,
    lang = 'bn',
  } = params;

  const marksStr = fullMarks && fullMarks > 0 ? `${totalObtained}/${fullMarks}` : `${totalObtained}`;
  const isPassed = status === 'PASSED';

  if (lang === 'bn') {
    const rankPart = isPassed && rank ? `, মেধাক্রম: ${rank}` : '';
    const statusText = isPassed ? 'উত্তীর্ণ (PASSED)' : 'অনুত্তীর্ণ (FAILED)';
    return `সম্মানিত অভিভাবক, ${examName}-এ আপনার সন্তান ${studentName} (${className}${section ? `-${section}` : ''}${roll ? `, রোল ${roll}` : ''})-এর ফলাফল: মোট নম্বর ${marksStr}, GPA ${gpa.toFixed(2)}, গ্রেড ${grade}${rankPart} (${statusText})। — ${schoolName}`;
  }

  const rankPart = isPassed && rank ? `, Rank: ${rank}` : '';
  return `Dear Guardian, ${examName} result for ${studentName} (${className}${section ? ` Sec ${section}` : ''}${roll ? `, Roll ${roll}` : ''}): Total Marks ${marksStr}, GPA ${gpa.toFixed(2)}, Grade ${grade}${rankPart} (${status}). — ${schoolName}`;
}

export function buildFeeDueMessage(params: {
  studentName: string;
  roll?: string;
  className: string;
  section?: string;
  totalDue: number;
  dueItemsSummary?: string;
  dueDate?: string;
  isOverdue?: boolean;
  schoolName: string;
  lang?: 'bn' | 'en';
}): string {
  const {
    studentName,
    roll,
    className,
    section,
    totalDue,
    dueItemsSummary,
    dueDate,
    isOverdue,
    schoolName,
    lang = 'bn',
  } = params;

  const amountFormatted = Math.round(Number(totalDue) || 0).toLocaleString('en-US');
  const cleanSummary = (dueItemsSummary || '').trim();
  const cleanDueDate = (dueDate || '').trim();

  if (lang === 'bn') {
    const clsInfo = `${className}${section ? `-${section}` : ''}${roll ? `, রোল ${roll}` : ''}`;
    const itemsPart = cleanSummary ? ` (${cleanSummary})` : '';
    const datePart =
      cleanDueDate && cleanDueDate !== '—'
        ? isOverdue
          ? ` [জমার শেষ তারিখ ${cleanDueDate} পার হয়েছে]`
          : ` [শেষ তারিখ: ${cleanDueDate}]`
        : '';
    return `সম্মানিত অভিভাবক, আপনার সন্তান ${studentName} (${clsInfo})-এর মোট ৳${amountFormatted} ফি বকেয়া রয়েছে${itemsPart}${datePart}। অনুগ্রহ করে দ্রুত বকেয়া পরিশোধ করুন। — ${schoolName}`;
  }

  const clsInfoEn = `${className}${section ? ` Sec ${section}` : ''}${roll ? `, Roll ${roll}` : ''}`;
  const itemsPart = cleanSummary ? ` (${cleanSummary})` : '';
  const datePart =
    cleanDueDate && cleanDueDate !== '—'
      ? isOverdue
        ? ` [Overdue since ${cleanDueDate}]`
        : ` [Due by: ${cleanDueDate}]`
      : '';
  return `Dear Guardian, ${studentName} (${clsInfoEn}) has an outstanding fee due of BDT ${amountFormatted}${itemsPart}${datePart}. Kindly clear the dues at your earliest convenience. — ${schoolName}`;
}

export function resolveNoticeRecipients(params: {
  notice: Notice;
  students: Student[];
  staff: Staff[];
  schoolName: string;
  lang?: 'bn' | 'en';
}): CommunicationRecipient[] {
  const { notice, students, staff, schoolName, lang = 'bn' } = params;
  const message = buildNoticeShareMessage(notice, schoolName, lang);
  const audience = notice.targetAudience || 'All';
  const recipients: CommunicationRecipient[] = [];
  const seenKeys = new Set<string>();

  const activeStudents = students.filter(
    (s) => s.status !== 'inactive' && s.status !== 'transferred' && s.status !== 'graduated'
  );
  const activeStaff = staff.filter((s) => s.status === 'active');

  const includeGuardians = audience === 'All' || audience === 'Guardians' || audience === 'Class';
  const includeTeachers = audience === 'All' || audience === 'Teachers';

  if (includeGuardians) {
    const targetCls = (notice.targetClass || '').trim().toLowerCase();
    for (const st of activeStudents) {
      if (audience === 'Class' && targetCls && (st.className || '').trim().toLowerCase() !== targetCls) {
        continue;
      }
      const phoneRaw = st.guardianPhone || st.fatherPhone || st.motherPhone || st.phone || '';
      const norm = normalizePhoneNumber(phoneRaw);
      if (!norm) continue;
      const dedupeKey = `g:${st.id}:${norm}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);

      recipients.push({
        id: `student-${st.id}`,
        name: lang === 'bn' ? st.nameBn || st.nameEn : st.nameEn || st.nameBn,
        subLabel: `${st.className}${st.section ? ` · Sec ${st.section}` : ''} · Roll ${st.roll}`,
        guardianName: st.guardianName,
        phone: phoneRaw,
        category: 'guardian',
        message,
      });
    }
  }

  if (includeTeachers) {
    for (const t of activeStaff) {
      const phoneRaw = t.phone || t.emergencyContact || '';
      const norm = normalizePhoneNumber(phoneRaw);
      if (!norm) continue;
      const dedupeKey = `t:${t.id}:${norm}`;
      if (seenKeys.has(dedupeKey)) continue;
      seenKeys.add(dedupeKey);

      recipients.push({
        id: `staff-${t.id}`,
        name: lang === 'bn' ? t.nameBn || t.nameEn : t.nameEn || t.nameBn,
        subLabel: `${t.designation || 'Teacher'}${t.department ? ` · ${t.department}` : ''}`,
        phone: phoneRaw,
        category: 'teacher',
        message,
      });
    }
  }

  return recipients;
}

const COMM_LOG_STORAGE_KEY = 'school_erp_comm_dispatch_log_v1';

export interface CommDispatchEntry {
  id: string;
  recipientName: string;
  phone: string;
  channel: 'call' | 'sms' | 'whatsapp';
  context: string;
  timestamp: string;
}

export function recordCommDispatch(entry: Omit<CommDispatchEntry, 'id' | 'timestamp'>): void {
  try {
    if (typeof localStorage === 'undefined') return;
    const raw = localStorage.getItem(COMM_LOG_STORAGE_KEY);
    const existing: CommDispatchEntry[] = raw ? JSON.parse(raw) : [];
    const next: CommDispatchEntry[] = [
      {
        ...entry,
        id: `comm_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
        timestamp: new Date().toISOString(),
      },
      ...(Array.isArray(existing) ? existing : []),
    ].slice(0, 120);
    localStorage.setItem(COMM_LOG_STORAGE_KEY, JSON.stringify(next));
  } catch {}
}
