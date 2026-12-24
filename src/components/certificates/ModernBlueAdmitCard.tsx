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

export type ModernAdmitLanguage = 'bn' | 'en' | 'bilingual';

export interface ModernAdmitCustomOptions {
  reportingTime?: string;
  examCenter?: string;
  motto?: string;
  controllerTitle?: string;
}

interface ModernBlueAdmitCardProps {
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
  if (mode === 'bn') {
    return CLASS_TO_BN[key] || resolvePureBangla(clean, clean);
  }
  if (mode === 'en') {
    return CLASS_TO_EN[key] || resolvePureEnglish(clean, clean);
  }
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

function deriveDefaultReportingTime(routines?: ExamScheduleItem[], mode: ModernAdmitLanguage = 'en'): string {
  const firstStart = routines?.find((r) => Boolean(r.startTime))?.startTime;
  if (firstStart) {
    const clean = firstStart.trim();
    if (mode === 'bn') return toPureBanglaDigits(clean);
    return toPureEnglishDigits(clean);
  }
  return mode === 'bn' ? 'সকাল ০৮:৩০ টা' : '08:30 AM';
}

export const ModernBlueAdmitCard: React.FC<ModernBlueAdmitCardProps> = ({
  school,
  student,
  exam,
  routines = [],
  issueDate = '2026-06-10',
  compact = false,
  copyLabel,
  showInstructions = true,
  admitLang = 'en',
  customOptions,
  academicClasses,
}) => {
  const isBn = admitLang === 'bn';
  const isEn = admitLang === 'en';
  const effectiveGroup = resolveEffectiveStudentGroup(student, academicClasses);
  const sessionRaw = student.session || school.currentSession || '2026';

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
    ? school.mottoBn?.trim() || 'শিখুন • বাড়ুন • এগিয়ে যান'
    : school.mottoEn?.trim() || 'Learn • Grow • Excel';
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
  const sectionDisplay = effectiveGroup
    ? `${sectionBase} (${formatGroupName(effectiveGroup, isBn ? 'bn' : 'en')})`
    : sectionBase;

  const examCenterDisplay = customOptions?.examCenter?.trim() || schoolName;
  const reportingTimeDisplay =
    customOptions?.reportingTime?.trim() || deriveDefaultReportingTime(routines, admitLang);

  const labels = isBn
    ? {
        bannerTitle: 'শিক্ষার্থীর প্রবেশপত্র',
        name: 'নাম',
        classLabel: 'শ্রেণি',
        roll: 'রোল নং',
        studentId: 'শিক্ষার্থী আইডি',
        section: 'শাখা',
        father: 'পিতার নাম',
        mother: 'মাতার নাম',
        scanToVerify: 'যাচাই করতে স্ক্যান করুন',
        instructionsTitle: 'জরুরি নির্দেশনাবলী',
        instructions: [
          'পরীক্ষার দিন এই প্রবেশপত্রটি সাথে আনুন।',
          'পরীক্ষার সকল নিয়মকানুন মেনে চলুন।',
          'শুধুমাত্র প্রয়োজনীয় শিক্ষা উপকরণ ব্যবহার করুন।',
          'মোবাইল ফোন আনা সম্পূর্ণ নিষিদ্ধ।',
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
          name: 'Name',
          classLabel: 'Class',
          roll: 'Roll No',
          studentId: 'Student ID',
          section: 'Section',
          father: "Father's Name",
          mother: "Mother's Name",
          scanToVerify: 'Scan to Verify',
          instructionsTitle: 'Important Instructions',
          instructions: [
            'Bring this Admit Card on exam day.',
            'Follow all exam rules and regulations.',
            'Use only necessary stationery.',
            'Mobile phone is strictly prohibited.',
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
          name: 'Name / নাম',
          classLabel: 'Class / শ্রেণি',
          roll: 'Roll No / রোল',
          studentId: 'Student ID / আইডি',
          section: 'Section / শাখা',
          father: "Father's Name / পিতা",
          mother: "Mother's Name / মাতা",
          scanToVerify: 'Scan to Verify • যাচাই',
          instructionsTitle: 'Instructions • নির্দেশনা',
          instructions: [
            'Bring this Admit Card on exam day (প্রবেশপত্র সাথে আনুন)।',
            'Follow all exam rules (পরীক্ষার নিয়ম মেনে চলুন)।',
            'Use only necessary stationery (প্রয়োজনীয় কলম/উপকরণ)।',
            'Mobile phone is prohibited (মোবাইল ফোন নিষিদ্ধ)।',
          ],
          controller: customOptions?.controllerTitle?.trim() || 'Controller / পরীক্ষা নিয়ন্ত্রক',
          principal: 'Principal / অধ্যক্ষ',
          examCenter: 'Exam Center / কেন্দ্র',
          reportingTime: 'Reporting Time / সময়',
          bestWishes: 'Best Wishes for Your Exam! • শুভকামনা!',
          photoLabel: 'Photo',
        };

  const infoRows = [
    { label: labels.name, value: studentName, valueClass: 'font-extrabold text-[#061838]' },
    { label: labels.classLabel, value: classDisplay },
    { label: labels.roll, value: rollDisplay, isTabular: true },
    { label: labels.studentId, value: studentIdDisplay, isTabular: true },
    { label: labels.section, value: sectionDisplay },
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
      className={`modern-blue-admit relative w-full mx-auto bg-white overflow-hidden rounded-[14px] border-2 border-[#084D9C] shadow-md print:shadow-none select-none flex flex-col justify-between ${
        compact ? 'max-h-[133mm]' : 'max-w-[960px] print:max-w-none'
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
      {/* TOP DECORATIVE FLOWING WAVES */}
      <svg
        viewBox="0 0 1000 185"
        preserveAspectRatio="none"
        className="pointer-events-none absolute top-0 left-0 w-full h-[31%] z-0"
        aria-hidden="true"
      >
        {/* Top-left sky & ice blue swoosh */}
        <path d="M0,108 C90,115 160,132 230,148 L0,168 Z" fill="#0088E8" />
        <path d="M0,132 C85,126 175,134 255,152 L0,180 Z" fill="#002664" />
        <path d="M0,148 C110,115 245,125 360,142 L0,185 Z" fill="#E3F2FD" opacity="0.7" />
        {/* Top-right sweeping layered royal waves */}
        <path d="M972,0 C930,68 855,112 720,132 L1000,132 L1000,0 Z" fill="#0088E8" />
        <path d="M1000,32 C945,86 868,120 735,140 L1000,142 Z" fill="#002664" />
        <path d="M1000,66 C945,104 868,128 730,144 L1000,146 Z" fill="#9ED4FA" />
        <path d="M1000,82 C940,118 858,136 720,152 L1000,162 Z" fill="#002664" />
        {/* Soft full-width mist under header */}
        <path d="M0,166 Q500,126 1000,160 L1000,185 L0,185 Z" fill="#F0F7FF" opacity="0.85" />
      </svg>

      {/* BOTTOM DECORATIVE FLOWING WAVES */}
      <svg
        viewBox="0 0 1000 105"
        preserveAspectRatio="none"
        className="pointer-events-none absolute bottom-0 left-0 w-full h-[17%] z-0"
        aria-hidden="true"
      >
        <path d="M0,38 Q260,82 520,56 T1000,44 L1000,105 L0,105 Z" fill="#9ED4FA" opacity="0.65" />
        <path d="M0,48 Q260,88 530,60 T1000,50 L1000,105 L0,105 Z" fill="#0088E8" />
        <path d="M0,66 Q260,96 540,70 T1000,64 L1000,105 L0,105 Z" fill="#002664" />
      </svg>

      {/* Copy label badge when printing Student Copy / Office Copy */}
      {copyLabel && (
        <div className="absolute right-3 top-2 z-30 px-2.5 py-0.5 rounded-full bg-white/95 border border-[#002664] text-[#002664] text-[9px] font-extrabold uppercase tracking-wider shadow-2xs">
          {copyLabel}
        </div>
      )}

      {/* MAIN INNER CONTENT */}
      <div
        className={`relative z-10 flex flex-col justify-between ${
          compact ? 'px-5 pt-2.5 pb-1.5 gap-1.5' : 'px-7 sm:px-9 pt-4 pb-2.5 gap-2.5'
        }`}
      >
        {/* 1. HEADER: LOGO + DIVIDER + SCHOOL NAME / ADDRESS / MOTTO */}
        <div className={`flex items-center justify-center ${compact ? 'gap-3' : 'gap-4 sm:gap-5'}`}>
          <div
            className={`shrink-0 flex items-center justify-center rounded-full bg-white/90 p-0.5 ${
              compact ? 'w-[58px] h-[58px]' : 'w-[84px] h-[84px] sm:w-[94px] sm:h-[94px]'
            }`}
          >
            <img
              src={school.logoUrl || DEFAULT_SCHOOL_LOGO}
              alt="School Logo"
              className="w-full h-full object-contain rounded-full"
            />
          </div>

          <div
            className={`shrink-0 w-[2.5px] bg-[#002664] rounded-full ${
              compact ? 'h-12' : 'h-[70px] sm:h-[78px]'
            }`}
          />

          <div className="min-w-0 text-center max-w-[74%]">
            <h1
              className={`font-black text-[#002664] leading-[1.08] tracking-tight ${
                compact ? 'text-xl sm:text-2xl' : 'text-[28px] sm:text-[38px]'
              }`}
              style={{ fontFamily: displayFont }}
            >
              {schoolName}
            </h1>
            <p
              className={`font-bold text-[#052357] leading-snug ${
                compact ? 'text-[11px] mt-0.5' : 'text-sm sm:text-[17px] mt-0.5'
              }`}
            >
              {schoolAddress}
            </p>
            <div className={`flex items-center justify-center gap-2.5 ${compact ? 'mt-0.5' : 'mt-1'}`}>
              <span className="h-[1.5px] flex-1 max-w-[110px] bg-[#002664]/75 rounded-full" />
              <span
                className={`text-[#0066CC] whitespace-nowrap leading-none ${
                  compact
                    ? isBn
                      ? 'text-[11px] font-bold'
                      : 'text-[14px]'
                    : isBn
                      ? 'text-sm sm:text-base font-bold'
                      : 'text-lg sm:text-[22px]'
                }`}
                style={{ fontFamily: scriptFont }}
              >
                {mottoText}
              </span>
              <span className="h-[1.5px] flex-1 max-w-[110px] bg-[#002664]/75 rounded-full" />
            </div>
          </div>
        </div>

        {/* 2. CENTER NAVY PILL BANNER: STUDENT ADMIT CARD */}
        <div className="flex justify-center -mt-0.5">
          <div
            className={`inline-flex items-center justify-center bg-[#002664] text-white rounded-[16px] shadow-sm border border-[#0a3c8a] ${
              compact ? 'px-5 py-1 gap-2.5 min-w-[60%]' : 'px-8 py-1.5 gap-3.5 min-w-[62%]'
            }`}
          >
            {/* Clipboard Check SVG Icon */}
            <svg
              viewBox="0 0 36 40"
              fill="none"
              className={compact ? 'w-7 h-8 shrink-0' : 'w-9 h-10 shrink-0'}
              aria-hidden="true"
            >
              <rect x="4" y="7" width="24" height="30" rx="3" stroke="#FFFFFF" strokeWidth="2.8" />
              <path d="M11 7V5a2 2 0 0 1 2-2h6a2 2 0 0 1 2 2v2" stroke="#FFFFFF" strokeWidth="2.8" />
              <rect x="10" y="5" width="12" height="5" rx="1.5" fill="#FFFFFF" />
              <path d="M9.5 16l2 2 3.5-3.5" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              <line x1="18" y1="16.5" x2="23.5" y2="16.5" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
              <path d="M9.5 23l2 2 3.5-3.5" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
              <line x1="18" y1="23.5" x2="23.5" y2="23.5" stroke="#FFFFFF" strokeWidth="2.4" strokeLinecap="round" />
              <circle cx="27" cy="29.5" r="7" fill="#002664" stroke="#FFFFFF" strokeWidth="2.5" />
              <path d="M23.8 29.5l2.2 2.2 4.3-4.3" stroke="#FFE033" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
            </svg>

            <div className="text-center leading-tight">
              <div
                className={`font-extrabold tracking-tight text-white ${
                  compact ? 'text-lg sm:text-xl' : 'text-2xl sm:text-[31px]'
                }`}
              >
                {labels.bannerTitle}
              </div>
              <div
                className={`font-bold text-slate-100 tracking-wide ${
                  compact ? 'text-[10px]' : 'text-xs sm:text-[15px] mt-0.5'
                }`}
              >
                {examNameDisplay} – {sessionDisplay}
              </div>
            </div>
          </div>
        </div>

        {/* 3. MIDDLE 3-COLUMN BODY: PHOTO | INFO CARD | QR + INSTRUCTIONS */}
        <div
          className={`grid items-stretch ${
            compact
              ? 'grid-cols-[106px_minmax(0,1fr)_170px] gap-2.5'
              : 'grid-cols-[136px_minmax(0,1fr)_225px] sm:grid-cols-[164px_minmax(0,1fr)_258px] gap-3.5'
          }`}
        >
          {/* Left: Student Photo Card */}
          <div className="flex flex-col">
            <div
              className={`w-full rounded-[12px] border-[2.5px] border-[#0874C8] bg-[#14A3F5] p-[2px] overflow-hidden flex items-center justify-center shadow-2xs ${
                compact ? 'h-[126px]' : 'h-[182px] sm:h-[202px]'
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
                  <svg viewBox="0 0 64 64" className={compact ? 'w-14 h-14' : 'w-20 h-20'} fill="none">
                    <circle cx="32" cy="23" r="12" fill="rgba(255,255,255,0.92)" />
                    <path
                      d="M11 56c2.5-11 11-17 21-17s18.5 6 21 17"
                      fill="rgba(255,255,255,0.92)"
                    />
                  </svg>
                  <span className="text-[10px] font-bold uppercase tracking-wider text-white/90 mt-0.5">
                    {labels.photoLabel}
                  </span>
                </div>
              )}
            </div>
          </div>

          {/* Center: Student Details Rounded Blue Box */}
          <div
            className={`bg-white/95 rounded-[14px] border-[2px] border-[#0874C8] flex flex-col justify-center shadow-2xs ${
              compact ? 'px-3 py-1.5' : 'px-4 sm:px-5 py-2.5 sm:py-3'
            }`}
          >
            <div className={compact ? 'space-y-[3px]' : 'space-y-[5px] sm:space-y-[6px]'}>
              {infoRows.map((row, idx) => (
                <div
                  key={idx}
                  className={`grid items-baseline ${
                    compact
                      ? 'grid-cols-[78px_10px_minmax(0,1fr)] text-[11px] leading-[1.28]'
                      : admitLang === 'bilingual'
                        ? 'grid-cols-[148px_12px_minmax(0,1fr)] text-[13px] sm:text-[14.5px] leading-[1.32]'
                        : 'grid-cols-[112px_12px_minmax(0,1fr)] sm:grid-cols-[126px_14px_minmax(0,1fr)] text-[13.5px] sm:text-[16px] leading-[1.32]'
                  }`}
                >
                  <span className="font-extrabold text-[#002664] truncate">{row.label}</span>
                  <span className="font-extrabold text-[#002664] text-center">:</span>
                  <span
                    className={`font-bold text-[#07152D] break-words ${
                      row.isTabular ? 'tabular-nums' : ''
                    } ${row.valueClass || ''}`}
                  >
                    {row.value || '—'}
                  </span>
                </div>
              ))}
            </div>
          </div>

          {/* Right: QR Verification Box + Important Instructions Box */}
          <div className={`flex flex-col items-center justify-between ${compact ? 'gap-1.5' : 'gap-2.5'}`}>
            {/* QR Card */}
            <div
              className={`rounded-[12px] border-[2px] border-[#0874C8] bg-white overflow-hidden flex flex-col items-center shadow-2xs ${
                compact ? 'w-[106px]' : 'w-[144px] sm:w-[154px]'
              }`}
            >
              <div className={compact ? 'p-1 bg-white' : 'p-1.5 bg-white'}>
                <DocumentQrCode payload={admitQrPayload} size={compact ? 64 : 104} />
              </div>
              <div
                className={`w-full bg-[#002664] text-white text-center font-extrabold tracking-wide leading-tight ${
                  compact ? 'py-0.5 text-[8.5px]' : 'py-1 text-[11px] sm:text-[12px]'
                }`}
              >
                {labels.scanToVerify}
              </div>
            </div>

            {/* Important Instructions Card */}
            {showInstructions && (
              <div className="w-full rounded-[12px] border-[2px] border-[#0874C8] bg-white/95 overflow-hidden shadow-2xs">
                <div
                  className={`bg-[#002664] text-white flex items-center justify-center gap-1.5 font-extrabold ${
                    compact ? 'px-2 py-0.5 text-[9px]' : 'px-3 py-1 text-[11.5px] sm:text-[12.5px]'
                  }`}
                >
                  <span
                    className={`inline-flex items-center justify-center rounded-full bg-white text-[#002664] font-black shrink-0 ${
                      compact ? 'w-3 h-3 text-[8px]' : 'w-4 h-4 text-[10px]'
                    }`}
                  >
                    i
                  </span>
                  <span className="truncate">{labels.instructionsTitle}</span>
                </div>
                <ul
                  className={`${
                    compact
                      ? 'px-2 py-1 space-y-[2px] text-[7.5px] leading-[1.22]'
                      : 'px-2.5 py-1.5 space-y-[3.5px] text-[9.5px] sm:text-[10.5px] leading-[1.25]'
                  } font-bold text-[#07152D]`}
                >
                  {labels.instructions.map((rule, i) => (
                    <li key={i} className="flex items-start gap-1.5">
                      <svg
                        viewBox="0 0 16 16"
                        className={`${compact ? 'w-2.5 h-2.5 mt-[1px]' : 'w-3.5 h-3.5 mt-[1px]'} shrink-0`}
                        aria-hidden="true"
                      >
                        <circle cx="8" cy="8" r="7.5" fill="#002664" />
                        <path
                          d="M4.5 8.2l2.3 2.3 4.7-4.8"
                          stroke="#FFFFFF"
                          strokeWidth="1.9"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          fill="none"
                        />
                      </svg>
                      <span>{rule}</span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </div>

        {/* 4. SIGNATURE & EXAM CENTER / REPORTING TIME STRIP */}
        <div
          className={`flex items-end justify-between ${
            compact ? 'mt-0.5 mb-3 gap-2' : 'mt-1 mb-6 sm:mb-7 gap-4'
          }`}
        >
          {/* Left: Controller of Examinations */}
          <div className={`text-center shrink-0 ${compact ? 'w-[145px]' : 'w-[195px] sm:w-[215px]'}`}>
            <div className={compact ? 'h-6' : 'h-9'} />
            <div className="border-t-[2px] border-[#002664] pt-0.5">
              <span
                className={`font-extrabold text-[#002664] block leading-tight ${
                  compact ? 'text-[9.5px]' : 'text-[12.5px] sm:text-[13.5px]'
                }`}
              >
                {labels.controller}
              </span>
            </div>
          </div>

          {/* Center: Exam Center & Reporting Time Navy Pill */}
          <div className="flex-1 flex justify-center min-w-0">
            <div
              className={`bg-[#002664] text-white rounded-[12px] text-center shadow-sm max-w-full ${
                compact ? 'px-3.5 py-1' : 'px-6 sm:px-8 py-1.5 sm:py-2'
              }`}
            >
              <div
                className={`font-extrabold text-white truncate ${
                  compact ? 'text-[10px]' : 'text-[13.5px] sm:text-[15.5px]'
                }`}
              >
                {labels.examCenter} : {examCenterDisplay}
              </div>
              <div
                className={`font-extrabold text-[#FFE033] tabular-nums ${
                  compact ? 'text-[10px]' : 'text-[13.5px] sm:text-[15.5px] mt-0.5'
                }`}
              >
                {labels.reportingTime} : {reportingTimeDisplay}
              </div>
            </div>
          </div>

          {/* Right: Principal */}
          <div className={`text-center shrink-0 ${compact ? 'w-[145px]' : 'w-[195px] sm:w-[215px]'}`}>
            <PrincipalSignatureDisplay
              school={school}
              fallbackText=""
              heightClass={compact ? 'h-6' : 'h-9'}
              imgClassName="max-h-full max-w-[145px] object-contain mx-auto"
            />
            <div className="border-t-[2px] border-[#002664] pt-0.5">
              <span
                className={`font-extrabold text-[#002664] block leading-tight ${
                  compact ? 'text-[9.5px]' : 'text-[12.5px] sm:text-[13.5px]'
                }`}
              >
                {labels.principal}
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 5. FOOTER WISHES TEXT OVER BOTTOM NAVY WAVE */}
      <div
        className={`absolute bottom-0 left-0 right-0 z-20 flex items-center justify-center gap-3 px-8 ${
          compact ? 'h-[26px]' : 'h-[36px] sm:h-[40px]'
        }`}
      >
        <span className="h-[1.5px] flex-1 max-w-[230px] bg-white/85 rounded-full" />
        <span
          className={`text-white whitespace-nowrap leading-none ${
            compact
              ? isBn
                ? 'text-[11px] font-bold'
                : 'text-[14px]'
              : isBn
                ? 'text-[15px] sm:text-[17px] font-bold'
                : 'text-[19px] sm:text-[23px]'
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
