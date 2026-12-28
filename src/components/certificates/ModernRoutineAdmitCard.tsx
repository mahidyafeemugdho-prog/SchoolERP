import React from 'react';
import { ClassInfo, Exam, ExamScheduleItem, SchoolProfile, Staff, Student } from '../../types';
import { DEFAULT_SCHOOL_LOGO } from '../../data/schoolLogo';
import { formatGroupName } from '../../utils/i18n';
import { resolveEffectiveStudentGroup } from '../../utils/academicClasses';
import {
  resolvePureBangla,
  resolvePureEnglish,
  toPureBanglaDigits,
  toPureEnglishDigits,
} from '../../utils/bnEnTransliteration';
import { PrincipalSignatureDisplay } from '../common/PrincipalSignatureDisplay';
import { ClassTeacherSignatureDisplay } from '../common/ClassTeacherSignatureDisplay';
import { DocumentQrCode } from '../common/DocumentQrCode';
import { buildAdmitCardQrPayload } from '../../utils/qrSvgHelper';
import {
  ModernAdmitCustomOptions,
  ModernAdmitLanguage,
} from './ModernBlueAdmitCard';

interface ModernRoutineAdmitCardProps {
  school: SchoolProfile;
  student: Student;
  exam: Exam;
  routines?: ExamScheduleItem[];
  issueDate?: string;
  compact?: boolean;
  copyLabel?: string;
  showInstructions?: boolean;
  admitLang?: ModernAdmitLanguage;
  customOptions?: ModernAdmitCustomOptions;
  academicClasses?: ClassInfo[];
  staffList?: Staff[];
}

const CLASS_TO_BN: Record<string, string> = {
  play: 'প্লে',
  nurany: 'নূরানী',
  nursery: 'নার্সারি',
  kg: 'কেজি',
  'class 1': 'প্রথম',
  'class 2': 'দ্বিতীয়',
  'class 3': 'তৃতীয়',
  'class 4': 'চতুর্থ',
  'class 5': 'পঞ্চম',
  'class 6': 'ষষ্ঠ',
  'class 7': 'সপ্তম',
  'class 8': 'অষ্টম',
  'class 9': 'নবম',
  'class 10': 'দশম',
  one: 'প্রথম',
  two: 'দ্বিতীয়',
  three: 'তৃতীয়',
  four: 'চতুর্থ',
  five: 'পঞ্চম',
  six: 'ষষ্ঠ',
  seven: 'সপ্তম',
  eight: 'অষ্টম',
  nine: 'নবম',
  ten: 'দশম',
};

const CLASS_TO_EN: Record<string, string> = {
  'class 1': 'One',
  'class 2': 'Two',
  'class 3': 'Three',
  'class 4': 'Four',
  'class 5': 'Five',
  'class 6': 'Six',
  'class 7': 'Seven',
  'class 8': 'Eight',
  'class 9': 'Nine',
  'class 10': 'Ten',
};

function formatClassDisplay(className: string, mode: ModernAdmitLanguage): string {
  const clean = String(className || '').trim();
  const key = clean.toLowerCase();
  if (mode === 'bn') return CLASS_TO_BN[key] || resolvePureBangla(clean, clean);
  if (mode === 'en') return CLASS_TO_EN[key] || resolvePureEnglish(clean, clean);
  const en = CLASS_TO_EN[key] || resolvePureEnglish(clean, clean);
  const bn = CLASS_TO_BN[key] || resolvePureBangla(clean, clean);
  return bn && bn !== en ? `${en} (${bn})` : en;
}

function formatRollDisplay(roll: string | number | undefined, mode: ModernAdmitLanguage): string {
  const raw = String(roll ?? '').trim();
  if (!raw) return '—';
  const padded = /^\d+$/.test(raw) && raw.length === 1 ? `0${raw}` : raw;
  return mode === 'bn' ? toPureBanglaDigits(padded) : toPureEnglishDigits(padded);
}

function formatRoutineDate(dateStr: string | undefined, mode: ModernAdmitLanguage): string {
  const raw = String(dateStr || '').trim();
  if (!raw) return '--/--/----';
  let formatted = raw;
  const isoMatch = raw.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (isoMatch) {
    formatted = `${isoMatch[3]}/${isoMatch[2]}/${isoMatch[1]}`;
  }
  return mode === 'bn' ? toPureBanglaDigits(formatted) : toPureEnglishDigits(formatted);
}

function formatRoutineTime(start?: string, end?: string, mode: ModernAdmitLanguage = 'en'): string {
  const s = String(start || '').trim();
  const e = String(end || '').trim();
  if (!s && !e) return '—';
  const range = s && e ? `${s} – ${e}` : s || e;
  return mode === 'bn' ? toPureBanglaDigits(range) : toPureEnglishDigits(range);
}

function deriveDefaultReportingTime(routines?: ExamScheduleItem[], mode: ModernAdmitLanguage = 'en'): string {
  const firstStart = routines?.find((r) => Boolean(r.startTime))?.startTime;
  if (firstStart) {
    return mode === 'bn' ? toPureBanglaDigits(firstStart.trim()) : toPureEnglishDigits(firstStart.trim());
  }
  return mode === 'bn' ? 'সকাল ০৮:৩০ টা' : '08:30 AM';
}

export const ModernRoutineAdmitCard: React.FC<ModernRoutineAdmitCardProps> = ({
  school,
  student,
  exam,
  routines = [],
  issueDate = '2026-06-10',
  compact = false,
  copyLabel,
  showInstructions = true,
  admitLang = 'bilingual',
  customOptions,
  academicClasses,
  staffList,
}) => {
  const isBn = admitLang === 'bn';
  const isEn = admitLang === 'en';
  const effectiveGroup = resolveEffectiveStudentGroup(student, academicClasses);
  const sessionRaw = student.session || school.currentSession || '2026';
  const subjectCount = routines.length;
  const isVeryDense = subjectCount >= 17;
  const isDense = subjectCount >= 12;

  const schoolName = isBn
    ? resolvePureBangla(school.nameBn, school.nameEn)
    : isEn
      ? resolvePureEnglish(school.nameEn, school.nameBn)
      : school.nameEn || school.nameBn;

  const schoolAddress = isBn
    ? resolvePureBangla(school.addressBn, school.addressEn)
    : isEn
      ? resolvePureEnglish(school.addressEn, school.addressBn)
      : school.addressEn || school.addressBn;

  const defaultMotto = isBn
    ? school.mottoBn?.trim() || 'শিখুন • উদ্ভাবন করুন • এগিয়ে যান'
    : school.mottoEn?.trim() || 'Learn • Innovate • Excel';
  const mottoText = customOptions?.motto?.trim() || defaultMotto;

  const examNameDisplay = isBn
    ? resolvePureBangla(exam.nameBn, exam.nameEn)
    : isEn
      ? resolvePureEnglish(exam.nameEn, exam.nameBn)
      : exam.nameBn && exam.nameEn && exam.nameBn !== exam.nameEn
        ? `${exam.nameEn} (${exam.nameBn})`
        : exam.nameEn || exam.nameBn;

  const sessionDisplay = isBn ? toPureBanglaDigits(sessionRaw) : toPureEnglishDigits(sessionRaw);

  const studentName = isBn
    ? resolvePureBangla(student.nameBn, student.nameEn)
    : isEn
      ? resolvePureEnglish(student.nameEn, student.nameBn)
      : student.nameEn || student.nameBn;

  const fatherName = isBn
    ? resolvePureBangla(student.fatherNameBn, student.fatherNameEn || student.guardianName)
    : isEn
      ? resolvePureEnglish(student.fatherNameEn || student.guardianName, student.fatherNameBn)
      : student.fatherNameEn || student.fatherNameBn || student.guardianName || '—';

  const motherName = isBn
    ? resolvePureBangla(student.motherNameBn, student.motherNameEn)
    : isEn
      ? resolvePureEnglish(student.motherNameEn, student.motherNameBn)
      : student.motherNameEn || student.motherNameBn || '—';

  const rawId = student.studentId || student.admissionNo || '—';
  const studentIdDisplay = isBn ? toPureBanglaDigits(rawId) : toPureEnglishDigits(rawId);

  const classDisplay = formatClassDisplay(student.className, admitLang);
  const rollDisplay = formatRollDisplay(student.roll, admitLang);

  const rawSection = student.section || 'A';
  const sectionBase = isBn ? resolvePureBangla(rawSection, rawSection) : resolvePureEnglish(rawSection, rawSection);
  const sectionGroupDisplay = effectiveGroup
    ? `${sectionBase} (${formatGroupName(effectiveGroup, isBn ? 'bn' : 'en')})`
    : sectionBase;

  const examCenterDisplay = customOptions?.examCenter?.trim() || schoolName;
  const reportingTimeDisplay =
    customOptions?.reportingTime?.trim() || deriveDefaultReportingTime(routines, admitLang);

  const labels = isBn
    ? {
        bannerTitle: 'শিক্ষার্থীর প্রবেশপত্র',
        name: 'শিক্ষার্থীর নাম',
        classLabel: 'শ্রেণি',
        roll: 'রোল নং',
        studentId: 'শিক্ষার্থী আইডি',
        section: 'শাখা / বিভাগ',
        father: 'পিতার নাম',
        mother: 'মাতার নাম',
        verifyOnline: 'অনলাইনে যাচাই',
        routineHeader: 'পরীক্ষার রুটিন',
        colSl: 'ক্রমিক',
        colSubject: 'বিষয়',
        colDate: 'তারিখ',
        colTime: 'সময়',
        noRoutine: 'এই শ্রেণির কোনো পরীক্ষার রুটিন নির্ধারিত হয়নি।',
        instructionsTitle: 'গুরুত্বপূর্ণ নির্দেশনা',
        instructions: [
          'পরীক্ষার হলে প্রবেশপত্র অবশ্যই সঙ্গে আনতে হবে।',
          'পরীক্ষার সকল নিয়ম-কানুন মেনে চলুন।',
          'অপরিহার্য শিক্ষা সামগ্রী সঙ্গে আনুন।',
          'মোবাইল ফোন ব্যবহার করা যাবে না।',
        ],
        studentSig: 'শিক্ষার্থীর স্বাক্ষর',
        classTeacherSig: 'শ্রেণি শিক্ষকের স্বাক্ষর',
        principalSig: 'প্রধান শিক্ষক / অধ্যক্ষের স্বাক্ষর',
        examCenter: 'পরীক্ষার কেন্দ্র',
        reportingTime: 'উপস্থিতির সময়',
        bestWishes: 'তোমার পরীক্ষার জন্য রইল শুভকামনা!',
        photoLabel: 'ছবি',
      }
    : isEn
      ? {
          bannerTitle: 'Student Admit Card',
          name: "Student's Name",
          classLabel: 'Class',
          roll: 'Roll No',
          studentId: 'Student ID',
          section: 'Section / Group',
          father: "Father's Name",
          mother: "Mother's Name",
          verifyOnline: 'Verify Online',
          routineHeader: 'Exam Routine',
          colSl: 'SL',
          colSubject: 'Subject',
          colDate: 'Date',
          colTime: 'Time',
          noRoutine: 'No exam routine scheduled for this class yet.',
          instructionsTitle: 'Important Instructions',
          instructions: [
            'Bring this Admit Card to the exam hall.',
            'Follow all exam rules and regulations.',
            'Bring only necessary stationery.',
            'Mobile phones are strictly prohibited.',
          ],
          studentSig: "Student's Signature",
          classTeacherSig: "Class Teacher's Signature",
          principalSig: "Principal / Headmaster's Signature",
          examCenter: 'Exam Center',
          reportingTime: 'Reporting Time',
          bestWishes: 'Best Wishes for Your Exam!',
          photoLabel: 'Photo',
        }
      : {
          bannerTitle: 'Student Admit Card • প্রবেশপত্র',
          name: 'নাম / Name',
          classLabel: 'শ্রেণি / Class',
          roll: 'রোল / Roll',
          studentId: 'আইডি / ID',
          section: 'বিভাগ / Group',
          father: 'পিতা / Father',
          mother: 'মাতা / Mother',
          verifyOnline: 'Verify Online',
          routineHeader: 'পরীক্ষার রুটিন (Exam Routine)',
          colSl: 'ক্রমিক',
          colSubject: 'বিষয় (Subject)',
          colDate: 'তারিখ (Date)',
          colTime: 'সময় (Time)',
          noRoutine: 'এই শ্রেণির কোনো পরীক্ষার রুটিন নির্ধারিত হয়নি (No routine yet).',
          instructionsTitle: 'গুরুত্বপূর্ণ নির্দেশনা',
          instructions: [
            'পরীক্ষার হলে প্রবেশপত্র অবশ্যই সঙ্গে আনতে হবে।',
            'পরীক্ষার সকল নিয়ম-কানুন মেনে চলুন।',
            'অপরিহার্য শিক্ষা সামগ্রী সঙ্গে আনুন।',
            'মোবাইল ফোন ব্যবহার করা যাবে না।',
          ],
          studentSig: 'শিক্ষার্থীর স্বাক্ষর / Student',
          classTeacherSig: 'শ্রেণি শিক্ষক / Class Teacher',
          principalSig: 'প্রধান শিক্ষক / Principal',
          examCenter: 'Exam Center',
          reportingTime: 'Reporting Time',
          bestWishes: 'Best Wishes for Your Exam!',
          photoLabel: 'Photo',
        };

  const infoRows = [
    { label: labels.name, value: studentName },
    { label: labels.classLabel, value: classDisplay },
    { label: labels.roll, value: rollDisplay, isTabular: true },
    { label: labels.studentId, value: studentIdDisplay, isTabular: true },
    { label: labels.section, value: sectionGroupDisplay },
    { label: labels.father, value: fatherName },
    { label: labels.mother, value: motherName },
  ];

  const admitQrPayload = buildAdmitCardQrPayload({
    school,
    studentId: student.studentId || student.admissionNo || '',
    studentName: student.nameEn || student.nameBn || 'Student',
    roll: student.roll,
    className: student.className,
    section: student.section,
    examName: exam.nameEn || exam.nameBn || 'Exam',
    session: sessionRaw,
    issueDate,
  });

  const displayFont = isBn
    ? "'Noto Serif Bengali', 'Hind Siliguri', serif"
    : "'Playfair Display', Georgia, 'Noto Serif Bengali', serif";
  const bodyFont = isBn
    ? "'Noto Sans Bengali', 'Hind Siliguri', sans-serif"
    : "'Plus Jakarta Sans', 'Noto Sans Bengali', sans-serif";
  const scriptFont = isBn
    ? "'Noto Serif Bengali', 'Hind Siliguri', serif"
    : "'Satisfy', 'Playfair Display', cursive";

  // Sized to fit all 16 subjects cleanly on 210x148 mm (A5 Landscape)
  const routineRowTextClass = isVeryDense
    ? 'text-[7.2px] sm:text-[7.8px] leading-[1.1] print:text-[6.5px] print:leading-[1.08]'
    : isDense
      ? 'text-[7.8px] sm:text-[8.6px] leading-[1.14] print:text-[7.1px] print:leading-[1.12]'
      : 'text-[9px] sm:text-[10px] leading-[1.2] print:text-[8.2px] print:leading-[1.16]';

  const routineCellPadClass = isVeryDense
    ? 'py-[1px] px-1.5 print:py-[0.5px] print:px-1'
    : isDense
      ? 'py-[1.5px] px-1.5 print:py-[0.8px] print:px-[1.5px]'
      : 'py-[2.5px] px-2 print:py-[1.8px] print:px-1.5';

  return (
    <div
      className={`modern-routine-admit relative w-full mx-auto bg-white overflow-hidden rounded-[12px] border-2 border-[#084D9C] shadow-md print:shadow-none flex flex-col justify-between max-w-[840px] sm:aspect-[210/148] print:max-w-none print:aspect-auto print:rounded-[6px] ${
        compact
          ? 'print:h-[139mm] print:max-h-[139mm]'
          : 'print:h-[196mm] print:max-h-[196mm]'
      }`}
      style={{
        fontFamily: bodyFont,
        boxSizing: 'border-box',
        pageBreakInside: 'avoid',
        breakInside: 'avoid',
        WebkitPrintColorAdjust: 'exact',
        printColorAdjust: 'exact',
      }}
    >
      {/* TOP BLUE + GOLD FLOWING WAVES */}
      <svg
        viewBox="0 0 1000 135"
        preserveAspectRatio="none"
        className="pointer-events-none absolute top-0 left-0 w-full h-[18%] z-0"
        aria-hidden="true"
      >
        <path d="M0,76 C95,88 175,96 245,104 L0,118 Z" fill="#F7C61D" />
        <path d="M0,90 C90,96 170,104 240,112 L0,128 Z" fill="#0088E8" />
        <path d="M0,106 C95,106 180,110 250,120 L0,135 Z" fill="#00225E" opacity="0.18" />
        <path d="M930,0 C885,46 820,76 710,96 L1000,96 L1000,0 Z" fill="#F7C61D" />
        <path d="M968,0 C915,54 845,84 725,104 L1000,104 L1000,0 Z" fill="#0088E8" />
        <path d="M1000,26 C940,70 862,98 730,114 L1000,118 Z" fill="#00225E" />
        <path d="M1000,54 C942,84 865,102 732,118 L1000,124 Z" fill="#8CCFF8" />
        <path d="M0,120 Q500,96 1000,118 L1000,135 L0,135 Z" fill="#F1F8FE" opacity="0.7" />
      </svg>

      {/* BOTTOM GOLDEN + SKY + NAVY FLOWING WAVES */}
      <svg
        viewBox="0 0 1000 66"
        preserveAspectRatio="none"
        className="pointer-events-none absolute bottom-0 left-0 w-full h-[7.2%] z-0"
        aria-hidden="true"
      >
        <path d="M0,16 Q190,42 490,28 T1000,16 L1000,66 L0,66 Z" fill="#F7C61D" />
        <path d="M0,25 Q220,48 500,34 T1000,25 L1000,66 L0,66 Z" fill="#0088E8" />
        <path d="M0,36 Q260,56 520,42 T1000,36 L1000,66 L0,66 Z" fill="#00225E" />
      </svg>

      {/* Copy label badge when printing Student Copy / Office Copy */}
      {copyLabel && (
        <div className="absolute right-2.5 top-1.5 z-30 px-2 py-0.5 rounded-full bg-white/95 border border-[#00225E] text-[#00225E] text-[8px] font-extrabold uppercase tracking-wider shadow-2xs">
          {copyLabel}
        </div>
      )}

      {/* MAIN INNER CONTENT — A5 LANDSCAPE (210 × 148 mm) */}
      <div
        className={`relative z-10 flex-1 flex flex-col justify-between min-h-0 ${
          compact
            ? 'px-3.5 pt-2 pb-[30px] sm:pb-[6.6%] gap-1 print:px-3.5 print:pt-1.5 print:pb-[8.2mm] print:gap-[1mm]'
            : 'px-4 sm:px-5 pt-2 pb-[32px] sm:pb-[6.8%] gap-1.5 print:px-4.5 print:pt-2 print:pb-[9.5mm] print:gap-[1.5mm]'
        }`}
      >
        {/* TOP GROUP: Header + Pill Banner + Student Identity Row */}
        <div className="shrink-0 flex flex-col gap-1 print:gap-[1mm]">
          {/* 1. HEADER: LOGO + DIVIDER + SCHOOL NAME / MOTTO / ADDRESS */}
          <div className="flex items-center justify-center gap-3">
            <div
              className={`shrink-0 flex items-center justify-center rounded-full bg-white/95 p-0.5 border border-[#084D9C]/20 shadow-2xs ${
                compact
                  ? 'w-[44px] h-[44px] sm:w-[48px] sm:h-[48px] print:w-[11mm] print:h-[11mm]'
                  : 'w-[48px] h-[48px] sm:w-[56px] sm:h-[56px] print:w-[14mm] print:h-[14mm]'
              }`}
            >
              <img
                src={school.logoUrl || DEFAULT_SCHOOL_LOGO}
                alt="School Logo"
                className="w-full h-full object-contain rounded-full"
              />
            </div>

            <div
              className={`shrink-0 w-[2px] bg-[#00225E] rounded-full ${
                compact ? 'h-8 sm:h-9 print:h-[8.5mm]' : 'h-10 sm:h-11 print:h-[11mm]'
              }`}
            />

            <div className="min-w-0 text-center max-w-[78%]">
              <h1
                className={`font-black text-[#00225E] leading-[1.05] tracking-tight ${
                  compact
                    ? 'text-[16px] sm:text-[20px] print:text-[14pt]'
                    : 'text-[18px] sm:text-[24px] print:text-[18pt]'
                }`}
                style={{ fontFamily: displayFont }}
              >
                {schoolName}
              </h1>
              <div className="flex items-center justify-center gap-1.5 mt-0.5">
                <span className="h-[1px] flex-1 max-w-[70px] bg-[#00225E]/65 rounded-full" />
                <span
                  className={`text-[#004EA8] whitespace-nowrap leading-none font-bold ${
                    isBn
                      ? 'text-[9.5px] sm:text-[10.5px] print:text-[7.5pt]'
                      : 'text-[10.5px] sm:text-[12px] italic print:text-[8.5pt]'
                  }`}
                  style={{ fontFamily: displayFont }}
                >
                  {mottoText}
                </span>
                <span className="h-[1px] flex-1 max-w-[70px] bg-[#00225E]/65 rounded-full" />
              </div>
              <p
                className={`font-extrabold text-[#062152] leading-tight mt-0.5 ${
                  compact
                    ? 'text-[9px] sm:text-[10px] print:text-[7.2pt]'
                    : 'text-[9.5px] sm:text-[11px] print:text-[8.5pt]'
                }`}
              >
                {schoolAddress}
              </p>
            </div>
          </div>

          {/* 2. CENTER NAVY PILL BANNER */}
          <div className="flex justify-center">
            <div className="inline-flex items-center justify-center bg-[#00225E] text-white rounded-full shadow-sm border-[1.5px] border-white px-5 sm:px-7 py-0.5 sm:py-1 gap-2 min-w-[54%] print:px-6 print:py-[1mm]">
              <svg viewBox="0 0 48 36" fill="none" className="w-6 h-4.5 sm:w-7 sm:h-5 shrink-0 print:w-[6mm] print:h-[4.5mm]" aria-hidden="true">
                <path d="M24 3L2 13L24 23L46 13L24 3Z" fill="#FFFFFF" />
                <path
                  d="M11 18.5V27.5C11 30 16.8 33 24 33C31.2 33 37 30 37 27.5V18.5L24 24.5L11 18.5Z"
                  fill="#FFFFFF"
                />
                <path d="M41 15V26" stroke="#FFE033" strokeWidth="2.8" strokeLinecap="round" />
                <circle cx="41" cy="27.5" r="2.2" fill="#FFE033" />
              </svg>

              <div className="text-center leading-tight min-w-0">
                <div
                  className={`font-bold text-white tracking-tight truncate ${
                    compact
                      ? 'text-[13.5px] sm:text-[15.5px] print:text-[11.5pt]'
                      : 'text-[14.5px] sm:text-[18px] print:text-[14pt]'
                  }`}
                  style={{ fontFamily: displayFont }}
                >
                  {labels.bannerTitle}
                </div>
                <div className="flex items-center justify-center gap-1.5">
                  <span className="h-[1.5px] w-5 sm:w-7 bg-[#FFE033] rounded-full shrink-0" />
                  <span
                    className={`font-extrabold text-[#FFE033] tracking-wide truncate ${
                      compact
                        ? 'text-[8.5px] sm:text-[9.5px] print:text-[7pt]'
                        : 'text-[9px] sm:text-[10.5px] print:text-[8.5pt]'
                    }`}
                  >
                    {examNameDisplay} – {sessionDisplay}
                  </span>
                  <span className="h-[1.5px] w-5 sm:w-7 bg-[#FFE033] rounded-full shrink-0" />
                </div>
              </div>
            </div>
          </div>

          {/* 3. TOP ROW: STUDENT PHOTO | STRIPED INFO BOX | QR + VERIFY ONLINE */}
          <div className="grid items-stretch grid-cols-[74px_minmax(0,1fr)_82px] sm:grid-cols-[84px_minmax(0,1fr)_88px] gap-2 print:grid-cols-[19mm_minmax(0,1fr)_20mm] print:gap-[2mm]">
            {/* Student Photo */}
            <div className="w-full rounded-[9px] border-[1.8px] border-[#0874C8] bg-[#14A3F5] p-[1.5px] overflow-hidden flex items-center justify-center shadow-2xs self-center aspect-[3/3.45] max-h-[104px] print:max-h-[22.5mm]">
              {student.photoUrl ? (
                <img
                  src={student.photoUrl}
                  alt={student.nameEn || student.nameBn}
                  className="w-full h-full object-cover rounded-[7px]"
                />
              ) : (
                <div className="w-full h-full rounded-[7px] bg-gradient-to-b from-[#1AA9FA] to-[#0D8CE0] flex flex-col items-center justify-center text-white">
                  <svg viewBox="0 0 64 64" className="w-9 h-9 sm:w-10 sm:h-10" fill="none">
                    <circle cx="32" cy="23" r="12" fill="rgba(255,255,255,0.92)" />
                    <path d="M11 56c2.5-11 11-17 21-17s18.5 6 21 17" fill="rgba(255,255,255,0.92)" />
                  </svg>
                  <span className="text-[7px] font-bold uppercase tracking-wider text-white/90">
                    {labels.photoLabel}
                  </span>
                </div>
              )}
            </div>

            {/* Center Striped Student Info Box (2 compact columns on sm+ / print for crisp 210x148mm height!) */}
            <div className="rounded-[9px] border-[1.8px] border-[#0874C8] bg-white overflow-hidden flex flex-col justify-center shadow-2xs">
              {infoRows.map((row, idx) => (
                <div
                  key={idx}
                  className={`grid items-baseline ${
                    idx % 2 === 0 ? 'bg-[#EBF6FD]' : 'bg-white'
                  } ${
                    admitLang === 'bilingual'
                      ? 'grid-cols-[96px_8px_minmax(0,1fr)] px-2.5 py-[1px] text-[8.5px] sm:text-[9.5px] leading-[1.18] print:text-[7pt] print:leading-[1.15]'
                      : 'grid-cols-[84px_8px_minmax(0,1fr)] sm:grid-cols-[105px_10px_minmax(0,1fr)] px-2.5 py-[1px] text-[8.8px] sm:text-[10px] leading-[1.18] print:text-[7.2pt] print:leading-[1.15]'
                  }`}
                >
                  <span className="font-extrabold text-[#00225E] truncate">{row.label}</span>
                  <span className="font-extrabold text-[#00225E] text-center">:</span>
                  <span
                    className={`font-bold text-[#07152D] truncate ${
                      row.isTabular ? 'tabular-nums' : ''
                    }`}
                  >
                    {row.value || '—'}
                  </span>
                </div>
              ))}
            </div>

            {/* Right QR + Verify Online Pill */}
            <div className="flex flex-col items-center justify-center gap-0.5">
              <div className="w-full aspect-square max-h-[78px] print:max-h-[17.5mm] rounded-[9px] border-[1.8px] border-[#0874C8] bg-white p-1 flex items-center justify-center shadow-2xs">
                <DocumentQrCode payload={admitQrPayload} size={compact ? 56 : 64} />
              </div>
              <div className="w-full inline-flex items-center justify-center gap-1 rounded-full bg-[#00225E] text-white font-extrabold shadow-2xs py-[1.5px] text-[7px] sm:text-[7.8px] print:text-[6pt]">
                <svg viewBox="0 0 16 16" className="w-2.5 h-2.5 shrink-0">
                  <circle cx="8" cy="8" r="7.5" fill="#FFFFFF" />
                  <path
                    d="M4.5 8.2l2.3 2.3 4.7-4.8"
                    stroke="#00225E"
                    strokeWidth="2"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                    fill="none"
                  />
                </svg>
                <span className="truncate">{labels.verifyOnline}</span>
              </div>
            </div>
          </div>
        </div>

        {/* 4. MIDDLE ROW: 16-SUBJECT EXAM ROUTINE (LEFT) + INSTRUCTIONS & CENTER (RIGHT) */}
        <div
          className={`flex-1 min-h-0 grid items-stretch ${
            showInstructions
              ? 'grid-cols-1 sm:grid-cols-[minmax(0,1fr)_188px] print:grid-cols-[minmax(0,1fr)_49mm] gap-2 print:gap-[2mm]'
              : 'grid-cols-1'
          }`}
        >
          {/* Left: Full 16-Subject Exam Routine Table */}
          <div className="rounded-[9px] border-[1.8px] border-[#084D9C] bg-white overflow-hidden shadow-2xs flex flex-col">
            <div className="bg-[#00225E] text-white flex items-center justify-center gap-1.5 font-extrabold py-[2.5px] text-[10.5px] sm:text-[11.5px] print:py-[0.8mm] print:text-[8.5pt] shrink-0">
              <svg viewBox="0 0 28 22" fill="none" className="w-4 h-3 shrink-0" aria-hidden="true">
                <path
                  d="M14 5C11 2.5 6.5 2 2 3V18.5C6.5 17.5 11 18 14 20.5C17 18 21.5 17.5 26 18.5V3C21.5 2 17 2.5 14 5Z"
                  fill="#FFFFFF"
                />
                <line x1="14" y1="5" x2="14" y2="20" stroke="#00225E" strokeWidth="2" />
              </svg>
              <span>{labels.routineHeader}</span>
            </div>

            <table className="w-full border-collapse text-left table-fixed flex-1">
              <thead>
                <tr className="bg-[#C8ECFD] text-[#00225E] font-extrabold border-b border-[#0874C8] text-[8px] sm:text-[8.8px] print:text-[6.8pt]">
                  <th className="border-r border-[#0874C8]/60 text-center py-[1.5px] px-1 w-[8%] print:py-[0.6mm]">
                    {labels.colSl}
                  </th>
                  <th className="border-r border-[#0874C8]/60 py-[1.5px] px-1.5 w-[44%] print:py-[0.6mm]">
                    {labels.colSubject}
                  </th>
                  <th className="border-r border-[#0874C8]/60 text-center py-[1.5px] px-1 w-[20%] print:py-[0.6mm]">
                    {labels.colDate}
                  </th>
                  <th className="text-center py-[1.5px] px-1 w-[28%] print:py-[0.6mm]">
                    {labels.colTime}
                  </th>
                </tr>
              </thead>
              <tbody>
                {routines.length > 0 ? (
                  routines.map((r, idx) => {
                    const sl = isBn ? toPureBanglaDigits(idx + 1) : String(idx + 1);
                    const subName = isBn
                      ? resolvePureBangla(r.subjectNameBn, r.subjectNameEn)
                      : isEn
                        ? resolvePureEnglish(r.subjectNameEn, r.subjectNameBn)
                        : r.subjectNameBn && r.subjectNameEn && r.subjectNameBn !== r.subjectNameEn
                          ? `${r.subjectNameBn} (${r.subjectNameEn})`
                          : r.subjectNameBn || r.subjectNameEn;
                    const dateTxt = formatRoutineDate(r.examDate, admitLang);
                    const timeTxt = formatRoutineTime(r.startTime, r.endTime, admitLang);

                    return (
                      <tr
                        key={r.id || idx}
                        className={`border-b border-[#0874C8]/30 last:border-b-0 ${
                          idx % 2 === 1 ? 'bg-[#F1F9FE]' : 'bg-white'
                        } ${routineRowTextClass}`}
                      >
                        <td
                          className={`border-r border-[#0874C8]/40 text-center font-extrabold text-[#00225E] tabular-nums ${routineCellPadClass}`}
                        >
                          {sl}
                        </td>
                        <td
                          className={`border-r border-[#0874C8]/40 font-bold text-[#07152D] truncate ${routineCellPadClass}`}
                        >
                          {subName}
                        </td>
                        <td
                          className={`border-r border-[#0874C8]/40 text-center font-bold text-[#07152D] tabular-nums whitespace-nowrap ${routineCellPadClass}`}
                        >
                          {dateTxt}
                        </td>
                        <td
                          className={`text-center font-bold text-[#07152D] tabular-nums whitespace-nowrap ${routineCellPadClass}`}
                        >
                          {timeTxt}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr>
                    <td
                      colSpan={4}
                      className="py-5 px-3 text-center text-slate-500 font-semibold italic text-[10px] bg-amber-50/40"
                    >
                      {labels.noRoutine}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Right Column: Important Instructions + Exam Center & Reporting Time Pill */}
          {showInstructions && (
            <div className="flex flex-col gap-1.5 print:gap-[1.5mm] min-h-0">
              <div className="flex-1 rounded-[9px] border-[1.8px] border-[#0874C8] bg-[#FFF9EC] overflow-hidden shadow-2xs flex flex-col">
                <div className="bg-[#00225E] flex items-center justify-center gap-1 font-extrabold px-2 py-[2.5px] text-[9.5px] sm:text-[10.5px] print:py-[0.8mm] print:text-[7.5pt] shrink-0">
                  <span className="inline-flex items-center justify-center rounded-full bg-white text-[#00225E] font-black shrink-0 w-3.5 h-3.5 text-[9px]">
                    !
                  </span>
                  <span className="text-[#FFE033] truncate">{labels.instructionsTitle}</span>
                </div>

                <ol className="flex-1 flex flex-col justify-evenly p-2 sm:p-2.5 gap-1 text-[8px] sm:text-[9px] leading-[1.22] font-bold text-[#07152D] print:p-[1.6mm] print:text-[6.8pt] print:leading-[1.2]">
                  {labels.instructions.map((rule, i) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <span className="inline-flex items-center justify-center rounded-full bg-[#00225E] text-white font-extrabold shrink-0 tabular-nums w-3.5 h-3.5 text-[7px] mt-[1px]">
                        {isBn ? toPureBanglaDigits(i + 1) : i + 1}
                      </span>
                      <span>{rule}</span>
                    </li>
                  ))}
                </ol>
              </div>

              {/* Exam Center & Reporting Time Navy Card */}
              <div className="shrink-0 bg-[#00225E] text-white rounded-[9px] px-2.5 py-1.5 print:px-[2mm] print:py-[1.2mm] flex items-center gap-1.5 shadow-2xs">
                <svg viewBox="0 0 24 30" fill="none" className="w-4 h-5 shrink-0 print:w-[3.6mm] print:h-[4.5mm]" aria-hidden="true">
                  <path
                    d="M12 1C6.2 1 1.5 5.6 1.5 11.4C1.5 19.2 12 29 12 29C12 29 22.5 19.2 22.5 11.4C22.5 5.6 17.8 1 12 1Z"
                    fill="#FFFFFF"
                  />
                  <circle cx="12" cy="11.2" r="4.2" fill="#00225E" />
                </svg>
                <div className="min-w-0 leading-tight">
                  <div className="font-extrabold text-white text-[8px] sm:text-[9px] truncate print:text-[6.4pt]">
                    {labels.examCenter}: {examCenterDisplay}
                  </div>
                  <div className="font-extrabold text-[#FFE033] text-[8px] sm:text-[9px] tabular-nums truncate print:text-[6.4pt]">
                    {labels.reportingTime}: {reportingTimeDisplay}
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Fallback Exam Center bar when instructions are turned off */}
        {!showInstructions && (
          <div className="shrink-0 flex justify-center">
            <div className="bg-[#00225E] text-white rounded-full inline-flex items-center gap-2 px-4 py-0.5 text-[9px] print:text-[7pt] shadow-2xs max-w-full">
              <span className="font-extrabold truncate">{labels.examCenter}: {examCenterDisplay}</span>
              <span className="text-[#FFE033]/70">|</span>
              <span className="font-extrabold text-[#FFE033] tabular-nums whitespace-nowrap">
                {labels.reportingTime}: {reportingTimeDisplay}
              </span>
            </div>
          </div>
        )}

        {/* 5. THREE SIGNATURES ROW: STUDENT | CLASS TEACHER | HEADMASTER / PRINCIPAL */}
        <div className="shrink-0 grid grid-cols-3 items-end gap-5 sm:gap-8 pt-0.5 print:gap-[8mm] print:pt-[0.5mm]">
          {/* Left: Student's Signature */}
          <div className="text-center min-w-0">
            <div className={compact ? 'h-5 sm:h-6 print:h-[6mm]' : 'h-6 sm:h-7 print:h-[8mm]'} />
            <div className="border-t-[1.6px] border-[#00225E] pt-0.5">
              <span className="font-extrabold text-[#00225E] block leading-tight truncate text-[8px] sm:text-[9.5px] print:text-[7pt]">
                {labels.studentSig}
              </span>
            </div>
          </div>

          {/* Center: Class Teacher's Signature */}
          <div className="text-center min-w-0">
            <ClassTeacherSignatureDisplay
              school={school}
              className={student.className}
              section={student.section}
              staffList={staffList}
              fallbackText=""
              heightClass={compact ? 'h-5 sm:h-6 print:h-[6mm]' : 'h-6 sm:h-7 print:h-[8mm]'}
              imgClassName="max-h-full max-w-[110px] object-contain mx-auto"
              textClassName="font-serif italic font-bold text-[10px] text-[#00225E] truncate"
            />
            <div className="border-t-[1.6px] border-[#00225E] pt-0.5">
              <span className="font-extrabold text-[#00225E] block leading-tight truncate text-[8px] sm:text-[9.5px] print:text-[7pt]">
                {labels.classTeacherSig}
              </span>
            </div>
          </div>

          {/* Right: Principal / Headmaster's Signature */}
          <div className="text-center min-w-0">
            <PrincipalSignatureDisplay
              school={school}
              fallbackText=""
              heightClass={compact ? 'h-5 sm:h-6 print:h-[6mm]' : 'h-6 sm:h-7 print:h-[8mm]'}
              imgClassName="max-h-full max-w-[115px] object-contain mx-auto"
            />
            <div className="border-t-[1.6px] border-[#00225E] pt-0.5">
              <span className="font-extrabold text-[#00225E] block leading-tight truncate text-[8px] sm:text-[9.5px] print:text-[7pt]">
                {labels.principalSig}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 6. FOOTER WISHES TEXT OVER BOTTOM NAVY WAVE */}
      <div className="absolute bottom-0 left-0 right-0 z-20 flex items-center justify-center gap-2.5 px-8 h-[22px] sm:h-[26px] print:h-[6.2mm]">
        <span className="h-[1px] flex-1 max-w-[180px] bg-white/80 rounded-full" />
        <span
          className={`text-white whitespace-nowrap leading-none ${
            isBn
              ? 'text-[10.5px] sm:text-[12px] font-bold print:text-[8.5pt]'
              : 'text-[13px] sm:text-[15.5px] print:text-[11pt]'
          }`}
          style={{ fontFamily: scriptFont }}
        >
          {labels.bestWishes}
        </span>
        <span className="h-[1px] flex-1 max-w-[180px] bg-white/80 rounded-full" />
      </div>
    </div>
  );
};
