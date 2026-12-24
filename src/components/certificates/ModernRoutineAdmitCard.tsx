import React from 'react';
import { ClassInfo, Exam, ExamScheduleItem, SchoolProfile, Student } from '../../types';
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
}) => {
  const isBn = admitLang === 'bn';
  const isEn = admitLang === 'en';
  const effectiveGroup = resolveEffectiveStudentGroup(student, academicClasses);
  const sessionRaw = student.session || school.currentSession || '2026';
  const subjectCount = routines.length;
  const isDenseRoutine = compact || subjectCount >= 10;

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
        controller: customOptions?.controllerTitle?.trim() || 'পরীক্ষা নিয়ন্ত্রক',
        principal: 'অধ্যক্ষ / প্রধান শিক্ষক',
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
          controller: customOptions?.controllerTitle?.trim() || 'Controller of Examinations',
          principal: 'Principal',
          examCenter: 'Exam Center',
          reportingTime: 'Reporting Time',
          bestWishes: 'Best Wishes for Your Exam!',
          photoLabel: 'Photo',
        }
      : {
          bannerTitle: 'Student Admit Card • প্রবেশপত্র',
          name: 'শিক্ষার্থীর নাম / Name',
          classLabel: 'শ্রেণি / Class',
          roll: 'রোল নং / Roll',
          studentId: 'আইডি / Student ID',
          section: 'বিভাগ / Section',
          father: 'পিতার নাম / Father',
          mother: 'মাতার নাম / Mother',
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
          controller: customOptions?.controllerTitle?.trim() || 'Controller of Examinations',
          principal: 'Principal',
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

  return (
    <div
      className={`modern-routine-admit relative w-full mx-auto bg-white overflow-hidden rounded-[14px] border-2 border-[#084D9C] shadow-md print:shadow-none flex flex-col justify-between ${
        compact ? 'max-h-[133mm]' : 'max-w-[980px] print:max-w-none'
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
        viewBox="0 0 1000 165"
        preserveAspectRatio="none"
        className="pointer-events-none absolute top-0 left-0 w-full h-[23%] z-0"
        aria-hidden="true"
      >
        {/* Top-left gold + sky + navy ribbons */}
        <path d="M0,96 C95,108 175,118 245,126 L0,145 Z" fill="#F7C61D" />
        <path d="M0,112 C90,118 170,126 240,136 L0,160 Z" fill="#0088E8" />
        <path d="M0,130 C95,128 180,134 250,146 L0,165 Z" fill="#00225E" opacity="0.2" />
        {/* Top-right sweeping gold + sky + royal navy ribbons */}
        <path d="M930,0 C885,55 820,92 710,116 L1000,116 L1000,0 Z" fill="#F7C61D" />
        <path d="M968,0 C915,64 845,102 725,125 L1000,125 L1000,0 Z" fill="#0088E8" />
        <path d="M1000,32 C940,86 862,118 730,136 L1000,140 Z" fill="#00225E" />
        <path d="M1000,66 C942,102 865,124 732,140 L1000,148 Z" fill="#8CCFF8" />
        <path d="M0,148 Q500,115 1000,144 L1000,165 L0,165 Z" fill="#F1F8FE" opacity="0.7" />
      </svg>

      {/* BOTTOM GOLDEN + SKY + NAVY FLOWING WAVES */}
      <svg
        viewBox="0 0 1000 92"
        preserveAspectRatio="none"
        className="pointer-events-none absolute bottom-0 left-0 w-full h-[12%] z-0"
        aria-hidden="true"
      >
        <path d="M0,26 Q190,62 490,46 T1000,26 L1000,92 L0,92 Z" fill="#F7C61D" />
        <path d="M0,38 Q220,72 500,52 T1000,38 L1000,92 L0,92 Z" fill="#0088E8" />
        <path d="M0,54 Q260,82 520,62 T1000,54 L1000,92 L0,92 Z" fill="#00225E" />
      </svg>

      {/* Copy label badge when printing Student Copy / Office Copy */}
      {copyLabel && (
        <div className="absolute right-3 top-2 z-30 px-2.5 py-0.5 rounded-full bg-white/95 border border-[#00225E] text-[#00225E] text-[9px] font-extrabold uppercase tracking-wider shadow-2xs">
          {copyLabel}
        </div>
      )}

      {/* MAIN INNER CONTENT */}
      <div
        className={`relative z-10 flex flex-col ${
          compact ? 'px-4 pt-2 pb-1 gap-1' : 'px-6 sm:px-8 pt-3 pb-2 gap-2'
        }`}
      >
        {/* 1. HEADER: LOGO + DIVIDER + SCHOOL NAME / MOTTO / ADDRESS */}
        <div className={`flex items-center justify-center ${compact ? 'gap-2.5' : 'gap-4'}`}>
          <div
            className={`shrink-0 flex items-center justify-center rounded-full bg-white/95 p-0.5 ${
              compact ? 'w-[50px] h-[50px]' : 'w-[76px] h-[76px] sm:w-[86px] sm:h-[86px]'
            }`}
          >
            <img
              src={school.logoUrl || DEFAULT_SCHOOL_LOGO}
              alt="School Logo"
              className="w-full h-full object-contain rounded-full"
            />
          </div>

          <div
            className={`shrink-0 w-[2.5px] bg-[#00225E] rounded-full ${
              compact ? 'h-10' : 'h-[62px] sm:h-[70px]'
            }`}
          />

          <div className="min-w-0 text-center max-w-[74%]">
            <h1
              className={`font-black text-[#00225E] leading-[1.06] tracking-tight ${
                compact ? 'text-lg sm:text-xl' : 'text-[26px] sm:text-[34px]'
              }`}
              style={{ fontFamily: displayFont }}
            >
              {schoolName}
            </h1>
            <div className={`flex items-center justify-center gap-2 ${compact ? 'mt-0.5' : 'mt-0.5'}`}>
              <span className="h-[1.5px] flex-1 max-w-[95px] bg-[#00225E]/70 rounded-full" />
              <span
                className={`text-[#004EA8] whitespace-nowrap leading-none font-bold ${
                  compact ? 'text-[9.5px]' : isBn ? 'text-xs sm:text-sm' : 'text-sm sm:text-[17px] italic'
                }`}
                style={{ fontFamily: displayFont }}
              >
                {mottoText}
              </span>
              <span className="h-[1.5px] flex-1 max-w-[95px] bg-[#00225E]/70 rounded-full" />
            </div>
            <p
              className={`font-extrabold text-[#062152] leading-snug ${
                compact ? 'text-[9.5px]' : 'text-xs sm:text-[14.5px] mt-0.5'
              }`}
            >
              {schoolAddress}
            </p>
          </div>
        </div>

        {/* 2. CENTER NAVY PILL BANNER WITH GRADUATION CAP & GOLD SUBTITLE */}
        <div className="flex justify-center -mt-0.5">
          <div
            className={`inline-flex items-center justify-center bg-[#00225E] text-white rounded-full shadow-sm border-2 border-white ${
              compact ? 'px-5 py-0.5 gap-2 min-w-[58%]' : 'px-8 py-1.5 gap-3.5 min-w-[62%]'
            }`}
          >
            {/* Graduation Cap SVG */}
            <svg
              viewBox="0 0 48 36"
              fill="none"
              className={compact ? 'w-7 h-5 shrink-0' : 'w-11 h-8 shrink-0'}
              aria-hidden="true"
            >
              <path d="M24 3L2 13L24 23L46 13L24 3Z" fill="#FFFFFF" />
              <path
                d="M11 18.5V27.5C11 30 16.8 33 24 33C31.2 33 37 30 37 27.5V18.5L24 24.5L11 18.5Z"
                fill="#FFFFFF"
              />
              <path d="M41 15V26" stroke="#FFE033" strokeWidth="2.8" strokeLinecap="round" />
              <circle cx="41" cy="27.5" r="2.2" fill="#FFE033" />
            </svg>

            <div className="text-center leading-tight">
              <div
                className={`font-bold text-white tracking-tight ${
                  compact ? 'text-base sm:text-lg' : 'text-xl sm:text-[27px]'
                }`}
                style={{ fontFamily: displayFont }}
              >
                {labels.bannerTitle}
              </div>
              <div className="flex items-center justify-center gap-2 mt-0.5">
                <span className="h-[2px] w-7 sm:w-10 bg-[#FFE033] rounded-full" />
                <span
                  className={`font-extrabold text-[#FFE033] tracking-wide whitespace-nowrap ${
                    compact ? 'text-[9px]' : 'text-[11.5px] sm:text-[14px]'
                  }`}
                >
                  {examNameDisplay} – {sessionDisplay}
                </span>
                <span className="h-[2px] w-7 sm:w-10 bg-[#FFE033] rounded-full" />
              </div>
            </div>
          </div>
        </div>

        {/* 3. TOP ROW: STUDENT PHOTO | STRIPED INFO BOX | QR + VERIFY ONLINE */}
        <div
          className={`grid items-stretch ${
            compact
              ? 'grid-cols-[88px_minmax(0,1fr)_96px] gap-2'
              : 'grid-cols-[120px_minmax(0,1fr)_136px] sm:grid-cols-[142px_minmax(0,1fr)_154px] gap-3'
          }`}
        >
          {/* Student Photo */}
          <div
            className={`w-full rounded-[12px] border-[2px] border-[#0874C8] bg-[#14A3F5] p-[2px] overflow-hidden flex items-center justify-center shadow-2xs ${
              compact ? 'h-[108px]' : 'h-[154px] sm:h-[168px]'
            }`}
          >
            {student.photoUrl ? (
              <img
                src={student.photoUrl}
                alt={student.nameEn || student.nameBn}
                className="w-full h-full object-cover rounded-[9px]"
              />
            ) : (
              <div className="w-full h-full rounded-[9px] bg-gradient-to-b from-[#1AA9FA] to-[#0D8CE0] flex flex-col items-center justify-center text-white">
                <svg viewBox="0 0 64 64" className={compact ? 'w-11 h-11' : 'w-16 h-16'} fill="none">
                  <circle cx="32" cy="23" r="12" fill="rgba(255,255,255,0.92)" />
                  <path d="M11 56c2.5-11 11-17 21-17s18.5 6 21 17" fill="rgba(255,255,255,0.92)" />
                </svg>
                <span className="text-[9px] font-bold uppercase tracking-wider text-white/90">
                  {labels.photoLabel}
                </span>
              </div>
            )}
          </div>

          {/* Center Striped Student Info Box */}
          <div className="rounded-[12px] border-[2px] border-[#0874C8] bg-white overflow-hidden flex flex-col justify-center shadow-2xs">
            {infoRows.map((row, idx) => (
              <div
                key={idx}
                className={`grid items-baseline ${
                  idx % 2 === 0 ? 'bg-[#EBF6FD]' : 'bg-white'
                } ${
                  compact
                    ? 'grid-cols-[84px_8px_minmax(0,1fr)] px-2 py-[1.5px] text-[9.5px] leading-[1.22]'
                    : admitLang === 'bilingual'
                      ? 'grid-cols-[148px_12px_minmax(0,1fr)] px-3.5 py-[2.5px] text-[12px] sm:text-[13.5px] leading-[1.25]'
                      : 'grid-cols-[126px_12px_minmax(0,1fr)] sm:grid-cols-[142px_12px_minmax(0,1fr)] px-4 py-[2.5px] text-[12.5px] sm:text-[14px] leading-[1.25]'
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
          <div className="flex flex-col items-center justify-between gap-1">
            <div className="w-full flex-1 rounded-[12px] border-[2px] border-[#0874C8] bg-white p-1.5 flex items-center justify-center shadow-2xs">
              <DocumentQrCode payload={admitQrPayload} size={compact ? 68 : 112} />
            </div>
            <div
              className={`w-full inline-flex items-center justify-center gap-1 rounded-full bg-[#00225E] text-white font-extrabold shadow-2xs ${
                compact ? 'py-0.5 text-[8px]' : 'py-1 text-[10.5px] sm:text-[11.5px]'
              }`}
            >
              <svg viewBox="0 0 16 16" className={compact ? 'w-2.5 h-2.5 shrink-0' : 'w-3.5 h-3.5 shrink-0'}>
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

        {/* 4. MIDDLE ROW: EXAM ROUTINE TABLE (LEFT) + IMPORTANT INSTRUCTIONS (RIGHT) */}
        <div
          className={`grid items-stretch ${
            showInstructions
              ? compact
                ? 'grid-cols-[minmax(0,1fr)_165px] gap-2'
                : 'grid-cols-[minmax(0,1fr)_225px] sm:grid-cols-[minmax(0,1fr)_262px] gap-3'
              : 'grid-cols-1'
          }`}
        >
          {/* Left: Exam Routine Table */}
          <div className="rounded-[12px] border-[2px] border-[#0874C8] bg-white overflow-hidden shadow-2xs flex flex-col">
            {/* Dark Navy Header Bar */}
            <div
              className={`bg-[#00225E] text-white flex items-center justify-center gap-2 font-extrabold ${
                compact ? 'py-0.5 text-[11px]' : 'py-1.5 text-[15px] sm:text-[17px]'
              }`}
            >
              {/* Open Book SVG Icon */}
              <svg viewBox="0 0 28 22" fill="none" className={compact ? 'w-4 h-3.5' : 'w-6 h-4.5'} aria-hidden="true">
                <path
                  d="M14 5C11 2.5 6.5 2 2 3V18.5C6.5 17.5 11 18 14 20.5C17 18 21.5 17.5 26 18.5V3C21.5 2 17 2.5 14 5Z"
                  fill="#FFFFFF"
                />
                <line x1="14" y1="5" x2="14" y2="20" stroke="#00225E" strokeWidth="2" />
              </svg>
              <span>{labels.routineHeader}</span>
            </div>

            <table className="w-full border-collapse text-left">
              <thead>
                <tr
                  className={`bg-[#C8ECFD] text-[#00225E] font-extrabold border-b border-[#0874C8] ${
                    compact ? 'text-[8.5px]' : 'text-[11px] sm:text-[12.5px]'
                  }`}
                >
                  <th className={`border-r border-[#0874C8]/60 text-center ${compact ? 'py-0.5 px-1 w-9' : 'py-1 px-1.5 w-12'}`}>
                    {labels.colSl}
                  </th>
                  <th className={`border-r border-[#0874C8]/60 ${compact ? 'py-0.5 px-1.5' : 'py-1 px-2.5'}`}>
                    {labels.colSubject}
                  </th>
                  <th className={`border-r border-[#0874C8]/60 text-center ${compact ? 'py-0.5 px-1 w-20' : 'py-1 px-2 w-28'}`}>
                    {labels.colDate}
                  </th>
                  <th className={`text-center ${compact ? 'py-0.5 px-1 w-24' : 'py-1 px-2 w-36'}`}>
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
                        className={`border-b border-[#0874C8]/40 last:border-b-0 ${
                          idx % 2 === 1 ? 'bg-[#F1F9FE]' : 'bg-white'
                        } ${
                          isDenseRoutine
                            ? 'text-[8.5px] sm:text-[9.5px] leading-[1.15]'
                            : 'text-[10.5px] sm:text-[12px] leading-[1.22]'
                        }`}
                      >
                        <td
                          className={`border-r border-[#0874C8]/50 text-center font-extrabold text-[#00225E] tabular-nums ${
                            isDenseRoutine ? 'py-[1.5px] px-1' : 'py-[3px] px-1.5'
                          }`}
                        >
                          {sl}
                        </td>
                        <td
                          className={`border-r border-[#0874C8]/50 font-bold text-[#07152D] ${
                            isDenseRoutine ? 'py-[1.5px] px-1.5' : 'py-[3px] px-2.5'
                          }`}
                        >
                          {subName}
                        </td>
                        <td
                          className={`border-r border-[#0874C8]/50 text-center font-bold text-[#07152D] tabular-nums whitespace-nowrap ${
                            isDenseRoutine ? 'py-[1.5px] px-1' : 'py-[3px] px-2'
                          }`}
                        >
                          {dateTxt}
                        </td>
                        <td
                          className={`text-center font-bold text-[#07152D] tabular-nums whitespace-nowrap ${
                            isDenseRoutine ? 'py-[1.5px] px-1' : 'py-[3px] px-2'
                          }`}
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
                      className="py-5 px-3 text-center text-slate-500 font-semibold italic text-xs bg-amber-50/40"
                    >
                      {labels.noRoutine}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          {/* Right: Important Instructions Card (Warm Cream Tint + Yellow Header Text + Numbered Badges) */}
          {showInstructions && (
            <div className="rounded-[12px] border-[2px] border-[#0874C8] bg-[#FFF9EC] overflow-hidden shadow-2xs flex flex-col">
              <div
                className={`bg-[#00225E] flex items-center justify-center gap-1.5 font-extrabold ${
                  compact ? 'px-2 py-0.5 text-[9.5px]' : 'px-3 py-1.5 text-[13px] sm:text-[14.5px]'
                }`}
              >
                <span
                  className={`inline-flex items-center justify-center rounded-full bg-white text-[#00225E] font-black shrink-0 ${
                    compact ? 'w-3.5 h-3.5 text-[9px]' : 'w-5 h-5 text-[13px]'
                  }`}
                >
                  !
                </span>
                <span className="text-[#FFE033] truncate">{labels.instructionsTitle}</span>
              </div>

              <ol
                className={`flex-1 flex flex-col justify-center ${
                  compact
                    ? 'p-2 space-y-1 text-[8px] leading-[1.2]'
                    : 'p-3 sm:p-3.5 space-y-2.5 text-[11px] sm:text-[12.5px] leading-[1.3]'
                } font-bold text-[#07152D]`}
              >
                {labels.instructions.map((rule, i) => (
                  <li key={i} className="flex items-start gap-2">
                    <span
                      className={`inline-flex items-center justify-center rounded-full bg-[#00225E] text-white font-extrabold shrink-0 tabular-nums ${
                        compact ? 'w-3.5 h-3.5 text-[7.5px] mt-0.5' : 'w-5 h-5 text-[10.5px] mt-0.5'
                      }`}
                    >
                      {isBn ? toPureBanglaDigits(i + 1) : i + 1}
                    </span>
                    <span>{rule}</span>
                  </li>
                ))}
              </ol>
            </div>
          )}
        </div>

        {/* 5. SIGNATURES & LOCATION-PIN EXAM CENTER PILL */}
        <div
          className={`flex items-end justify-between ${
            compact ? 'mt-0.5 mb-3 gap-2' : 'mt-1 mb-6 sm:mb-7 gap-4'
          }`}
        >
          {/* Left: Controller of Examinations */}
          <div className={`text-center shrink-0 ${compact ? 'w-[140px]' : 'w-[190px] sm:w-[215px]'}`}>
            <div className={compact ? 'h-5' : 'h-8'} />
            <div className="border-t-[2px] border-[#00225E] pt-0.5">
              <span
                className={`font-extrabold text-[#00225E] block leading-tight ${
                  compact ? 'text-[9px]' : 'text-[12px] sm:text-[13px]'
                }`}
              >
                {labels.controller}
              </span>
            </div>
          </div>

          {/* Center: Exam Center & Reporting Time Navy Pill with Map Pin */}
          <div className="flex-1 flex justify-center min-w-0">
            <div
              className={`bg-[#00225E] text-white rounded-[12px] flex items-center gap-2.5 shadow-sm max-w-full ${
                compact ? 'px-3 py-1' : 'px-5 sm:px-7 py-1.5 sm:py-2'
              }`}
            >
              <svg
                viewBox="0 0 24 30"
                fill="none"
                className={compact ? 'w-4 h-5 shrink-0' : 'w-6 h-7 shrink-0'}
                aria-hidden="true"
              >
                <path
                  d="M12 1C6.2 1 1.5 5.6 1.5 11.4C1.5 19.2 12 29 12 29C12 29 22.5 19.2 22.5 11.4C22.5 5.6 17.8 1 12 1Z"
                  fill="#FFFFFF"
                />
                <circle cx="12" cy="11.2" r="4.2" fill="#00225E" />
              </svg>
              <div className="text-center min-w-0">
                <div
                  className={`font-extrabold text-white truncate ${
                    compact ? 'text-[9.5px]' : 'text-[12.5px] sm:text-[14px]'
                  }`}
                >
                  {labels.examCenter} : {examCenterDisplay}
                </div>
                <div
                  className={`font-extrabold text-[#FFE033] tabular-nums ${
                    compact ? 'text-[9.5px]' : 'text-[12.5px] sm:text-[14px]'
                  }`}
                >
                  {labels.reportingTime} : {reportingTimeDisplay}
                </div>
              </div>
            </div>
          </div>

          {/* Right: Principal */}
          <div className={`text-center shrink-0 ${compact ? 'w-[140px]' : 'w-[190px] sm:w-[215px]'}`}>
            <PrincipalSignatureDisplay
              school={school}
              fallbackText=""
              heightClass={compact ? 'h-5' : 'h-8'}
              imgClassName="max-h-full max-w-[145px] object-contain mx-auto"
            />
            <div className="border-t-[2px] border-[#00225E] pt-0.5">
              <span
                className={`font-extrabold text-[#00225E] block leading-tight ${
                  compact ? 'text-[9px]' : 'text-[12px] sm:text-[13px]'
                }`}
              >
                {labels.principal}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 6. FOOTER WISHES TEXT OVER BOTTOM NAVY WAVE */}
      <div
        className={`absolute bottom-0 left-0 right-0 z-20 flex items-center justify-center gap-3 px-8 ${
          compact ? 'h-[24px]' : 'h-[34px] sm:h-[38px]'
        }`}
      >
        <span className="h-[1.5px] flex-1 max-w-[230px] bg-white/85 rounded-full" />
        <span
          className={`text-white whitespace-nowrap leading-none ${
            compact
              ? isBn
                ? 'text-[10.5px] font-bold'
                : 'text-[13px]'
              : isBn
                ? 'text-[14px] sm:text-[16px] font-bold'
                : 'text-[18px] sm:text-[22px]'
          }`}
          style={{ fontFamily: scriptFont }}
        >
          {labels.bestWishes}
        </span>
        <span className="h-[1.5px] flex-1 max-w-[230px] bg-white/85 rounded-full" />
      </div>
    </div>
  );
};
