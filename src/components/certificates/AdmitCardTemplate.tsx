import React from 'react';
import { ClassInfo, SchoolProfile, Staff, Student, Exam, ExamScheduleItem } from '../../types';
import { DEFAULT_SCHOOL_LOGO } from '../../data/schoolLogo';
import { formatGroupName } from '../../utils/i18n';
import { resolveEffectiveStudentGroup } from '../../utils/academicClasses';
import { PrincipalSignatureDisplay } from '../common/PrincipalSignatureDisplay';
import { ClassTeacherSignatureDisplay } from '../common/ClassTeacherSignatureDisplay';
import { DocumentQrCode } from '../common/DocumentQrCode';
import { buildAdmitCardQrPayload } from '../../utils/qrSvgHelper';
import {
  ModernBlueAdmitCard,
  ModernAdmitLanguage,
  ModernAdmitCustomOptions,
} from './ModernBlueAdmitCard';
import { ModernRoutineAdmitCard } from './ModernRoutineAdmitCard';
import {
  resolvePureBangla,
  resolvePureEnglish,
  toPureBanglaDigits,
  toPureEnglishDigits,
} from '../../utils/bnEnTransliteration';

export type { ModernAdmitLanguage, ModernAdmitCustomOptions };
export type AdmitCardFormat = 'a4_full' | 'half_a4' | 'two_per_page';
export type InstructionMode = 'full' | 'compact' | 'minimal' | 'none';
export type TableDensity = 'auto' | 'standard' | 'compact';
export type AdmitCardVariant = 'with_routine' | 'no_routine' | 'modern_blue' | 'modern_routine';

interface AdmitCardTemplateProps {
  school: SchoolProfile;
  student: Student;
  exam: Exam;
  routines: ExamScheduleItem[];
  issueDate?: string;
  format?: AdmitCardFormat;
  instructionMode?: InstructionMode;
  density?: TableDensity;
  templateVariant?: AdmitCardVariant;
  copyLabel?: string; // e.g. "STUDENT COPY" or "OFFICE COPY"
  language?: 'bn' | 'en';
  modernAdmitLang?: ModernAdmitLanguage;
  modernAdmitOptions?: ModernAdmitCustomOptions;
  academicClasses?: ClassInfo[];
  staffList?: Staff[];
}

export const SingleAdmitCard: React.FC<AdmitCardTemplateProps> = ({
  school,
  student,
  exam,
  routines,
  issueDate = '2026-06-10',
  format = 'a4_full',
  instructionMode = 'auto' as any,
  density = 'auto',
  templateVariant = 'with_routine',
  copyLabel,
  language = 'bn',
  modernAdmitLang,
  modernAdmitOptions,
  academicClasses,
  staffList,
}) => {
  const effectiveGroup = resolveEffectiveStudentGroup(student, academicClasses);
  const subjectCount = routines.length;
  const isHighSubjectCount = subjectCount >= 8;
  const isUltraHigh = subjectCount >= 11;
  const isHalfA4 = format === 'half_a4' || format === 'two_per_page';
  const isNoRoutine = templateVariant === 'no_routine';
  const isModernBlue = templateVariant === 'modern_blue';
  const isModernRoutine = templateVariant === 'modern_routine';

  if (isModernBlue) {
    return (
      <ModernBlueAdmitCard
        school={school}
        student={student}
        exam={exam}
        routines={routines}
        issueDate={issueDate}
        compact={isHalfA4}
        copyLabel={copyLabel}
        showInstructions={instructionMode !== 'none'}
        admitLang={modernAdmitLang || language}
        customOptions={modernAdmitOptions}
        academicClasses={academicClasses}
      />
    );
  }

  if (isModernRoutine) {
    return (
      <ModernRoutineAdmitCard
        school={school}
        student={student}
        exam={exam}
        routines={routines}
        issueDate={issueDate}
        compact={isHalfA4}
        copyLabel={copyLabel}
        showInstructions={instructionMode !== 'none'}
        admitLang={modernAdmitLang || language}
        customOptions={modernAdmitOptions}
        academicClasses={academicClasses}
        staffList={staffList}
      />
    );
  }

  // Determine effective density
  const effectiveDensity: 'standard' | 'compact' =
    density === 'compact' || isHalfA4 || (density === 'auto' && isHighSubjectCount)
      ? 'compact'
      : 'standard';

  // Determine effective instruction mode
  let effectiveInstructions: InstructionMode = instructionMode;
  if (instructionMode === ('auto' as any) || !instructionMode) {
    if (isNoRoutine) {
      effectiveInstructions = isHalfA4 ? 'compact' : 'full';
    } else if (isHalfA4 && subjectCount > 6) {
      effectiveInstructions = 'minimal';
    } else if (isHalfA4) {
      effectiveInstructions = 'compact';
    } else if (isUltraHigh) {
      effectiveInstructions = 'minimal';
    } else if (isHighSubjectCount) {
      effectiveInstructions = 'compact';
    } else {
      effectiveInstructions = 'full';
    }
  }

  const admitQrPayload = buildAdmitCardQrPayload({
    school,
    studentId: student.studentId || student.admissionNo || '',
    studentName: student.nameEn || student.nameBn || 'Student',
    roll: student.roll,
    className: student.className,
    section: student.section,
    examName: exam.nameEn || exam.nameBn || 'Exam',
    session: student.session || school.currentSession,
    issueDate,
  });

  if (isNoRoutine) {
    const cardLang: ModernAdmitLanguage = modernAdmitLang || language;
    const isBn = cardLang === 'bn';
    const isEn = cardLang === 'en';
    const isBi = cardLang === 'bilingual';

    const fmtDigits = (val: string | number | undefined) => {
      const raw = String(val ?? '');
      return isBn ? toPureBanglaDigits(raw) : toPureEnglishDigits(raw);
    };

    const schoolNameBn = resolvePureBangla(school.nameBn || school.nameEn, school.nameBn || school.nameEn);
    const schoolNameEn = resolvePureEnglish(school.nameEn || school.nameBn, school.nameEn || school.nameBn);
    const schoolAddressDisplay = isBn
      ? school.addressBn || resolvePureBangla(school.addressEn, '')
      : isEn
        ? school.addressEn || resolvePureEnglish(school.addressBn, '')
        : school.addressBn || school.addressEn || '';

    const examNameBn = exam.nameBn || resolvePureBangla(exam.nameEn, exam.nameEn || '');
    const examNameEn = exam.nameEn || resolvePureEnglish(exam.nameBn, exam.nameBn || '');

    const studentNameBn = student.nameBn || resolvePureBangla(student.nameEn, student.nameEn || '');
    const studentNameEn = student.nameEn || resolvePureEnglish(student.nameBn, student.nameBn || '');

    const rawFatherBn = student.fatherNameBn || student.guardianName || '';
    const rawFatherEn = student.fatherNameEn || student.guardianName || '';
    const fatherDisplay = isBn
      ? rawFatherBn ? resolvePureBangla(rawFatherBn, rawFatherBn) : '—'
      : isEn
        ? rawFatherEn ? resolvePureEnglish(rawFatherEn, rawFatherEn) : '—'
        : rawFatherEn || rawFatherBn || '—';

    const rawMotherBn = student.motherNameBn || '';
    const rawMotherEn = student.motherNameEn || '';
    const motherDisplay = isBn
      ? rawMotherBn ? resolvePureBangla(rawMotherBn, rawMotherBn) : '—'
      : isEn
        ? rawMotherEn ? resolvePureEnglish(rawMotherEn, rawMotherEn) : '—'
        : rawMotherEn || rawMotherBn || '—';

    const classDisplay = isBn
      ? resolvePureBangla(student.className, student.className)
      : isEn
        ? resolvePureEnglish(student.className, student.className)
        : student.className;

    const shiftRaw = student.shift || 'Day';
    const shiftDisplay = isBn
      ? shiftRaw.toLowerCase().includes('morn')
        ? 'প্রভাতী'
        : shiftRaw.toLowerCase().includes('day')
          ? 'দিবা'
          : resolvePureBangla(shiftRaw, shiftRaw)
      : shiftRaw;

    const groupDisplay = effectiveGroup
      ? formatGroupName(effectiveGroup, isBn ? 'bn' : 'en')
      : isBn
        ? 'সাধারণ'
        : 'General';

    const eiinDisplay = fmtDigits(school.eiin || '—');
    const phoneDisplay = fmtDigits(school.phone || '—');
    const sessionValue = fmtDigits(student.session || school.currentSession || '2026');
    const rollDisplay = fmtDigits(student.roll);
    const idRaw = student.studentId || student.admissionNo || '—';
    const idDisplay = isBn ? fmtDigits(idRaw) : idRaw;
    const issueDateDisplay = fmtDigits(issueDate);

    return (
      <div
        className={`bg-white text-slate-900 border-2 border-slate-900 print:border-black print:shadow-none flex flex-col justify-between w-full max-w-[840px] mx-auto sm:aspect-[210/148] print:max-w-none print:aspect-auto ${
          isHalfA4
            ? 'p-3 sm:p-4 rounded-xl print:p-[4mm] print:h-[139mm] print:max-h-[139mm] print:rounded-[6px] overflow-hidden'
            : 'p-4 sm:p-6 rounded-2xl print:p-[6mm] print:h-[196mm] print:max-h-[196mm] print:rounded-[8px]'
        }`}
        style={{
          boxSizing: 'border-box',
          pageBreakInside: 'avoid',
          breakInside: 'avoid',
        }}
      >
        {/* 1. HEADER */}
        <div className={`text-center relative ${isHalfA4 ? 'pb-1.5 border-b' : 'pb-3 border-b-2'} border-slate-900`}>
          {copyLabel && (
            <div className="absolute right-0 top-0 px-2 py-0.5 bg-slate-100 border border-slate-500 rounded text-[9px] font-black uppercase tracking-wider text-slate-800 print:border-black">
              {copyLabel}
            </div>
          )}

          <div className="flex items-center justify-center space-x-3">
            <img
              src={school.logoUrl || DEFAULT_SCHOOL_LOGO}
              alt="School Logo"
              className={`${isHalfA4 ? 'w-10 h-10' : 'w-16 h-16'} object-contain shrink-0`}
            />
            <div className="text-left leading-tight">
              <h1
                className={`font-black text-slate-950 tracking-tight ${
                  isHalfA4 ? 'text-sm sm:text-base' : 'text-xl sm:text-2xl'
                }`}
              >
                {isEn ? schoolNameEn : schoolNameBn}
              </h1>
              {isBi && schoolNameEn && schoolNameEn.trim() !== schoolNameBn.trim() && (
                <h2
                  className={`font-bold text-slate-700 uppercase tracking-wider ${
                    isHalfA4 ? 'text-[9.5px]' : 'text-xs'
                  }`}
                >
                  {schoolNameEn}
                </h2>
              )}
              <p className={`text-slate-600 ${isHalfA4 ? 'text-[8.5px]' : 'text-[11px] mt-0.5'}`}>
                {isBn ? 'ইআইআইএন' : 'EIIN'}: {eiinDisplay} • {schoolAddressDisplay} • {isBn ? 'মোবাইল' : 'Tel'}: {phoneDisplay}
              </p>
            </div>
          </div>

          <div
            className={`inline-flex items-center space-x-2 bg-slate-900 text-white font-extrabold uppercase tracking-wider rounded print:bg-black ${
              isHalfA4 ? 'mt-1.5 px-3 py-0.5 text-[9.5px]' : 'mt-3 px-4 py-1.5 text-xs'
            }`}
          >
            {isBn ? (
              <span>প্রবেশপত্র • {examNameBn}</span>
            ) : isEn ? (
              <span>ADMIT CARD • {examNameEn}</span>
            ) : (
              <>
                <span>ADMIT CARD (প্রবেশপত্র) • {examNameEn}</span>
                {examNameBn && examNameBn.trim() !== examNameEn.trim() && (
                  <span className="text-amber-300">({examNameBn})</span>
                )}
              </>
            )}
          </div>
        </div>

        {/* 2. CANDIDATE PARTICULARS & PHOTO + ROLL BLOCK */}
        <div
          className={`flex items-stretch justify-between gap-4 border border-slate-300 rounded-xl bg-slate-50/60 print:bg-transparent print:border-slate-500 ${
            isHalfA4 ? 'my-1.5 p-2.5 print:my-[2mm] print:p-[2.5mm]' : 'my-3 p-4 print:my-[3mm] print:p-[4mm]'
          }`}
        >
          <div className={`flex-1 grid grid-cols-2 ${isHalfA4 ? 'gap-x-3 gap-y-1.5 text-[10px]' : 'gap-x-6 gap-y-3 text-xs'}`}>
            <div className="col-span-2 border-b border-slate-200 pb-1">
              <span className="text-[9px] text-slate-500 uppercase font-semibold block">
                {isBn ? 'পরীক্ষার্থীর নাম' : isEn ? "Candidate's Name" : "Candidate's Name (পরীক্ষার্থীর নাম)"}
              </span>
              <strong className={`text-slate-950 font-black block ${isHalfA4 ? 'text-xs' : 'text-sm'}`}>
                {isBn ? studentNameBn : studentNameEn}
              </strong>
              {isBi && studentNameBn && studentNameBn !== studentNameEn && (
                <span className="text-slate-700 font-semibold block">{studentNameBn}</span>
              )}
            </div>

            <div>
              <span className="text-[9px] text-slate-500 uppercase font-semibold block">
                {isBn ? 'পিতার নাম' : isEn ? "Father's Name" : "Father's Name (পিতার নাম)"}
              </span>
              <strong className="text-slate-900 font-bold block truncate">{fatherDisplay}</strong>
            </div>

            <div>
              <span className="text-[9px] text-slate-500 uppercase font-semibold block">
                {isBn ? 'মাতার নাম' : isEn ? "Mother's Name" : "Mother's Name (মাতার নাম)"}
              </span>
              <strong className="text-slate-900 font-bold block truncate">{motherDisplay}</strong>
            </div>

            <div>
              <span className="text-[9px] text-slate-500 uppercase font-semibold block">
                {isBn ? 'শিক্ষার্থী আইডি' : isEn ? 'Student ID' : 'Student ID (শিক্ষার্থী আইডি)'}
              </span>
              <strong className="text-blue-900 font-mono font-black tabular-nums block print:text-black">
                {idDisplay}
              </strong>
            </div>

            <div>
              <span className="text-[9px] text-slate-500 uppercase font-semibold block">
                {isBn ? 'শ্রেণি ও শাখা' : isEn ? 'Class & Section' : 'Class & Section (শ্রেণি ও শাখা)'}
              </span>
              <strong className="text-slate-900 font-bold block">
                {classDisplay} • {isBn ? 'শাখা' : 'Sec'}: {student.section}
              </strong>
            </div>

            <div>
              <span className="text-[9px] text-slate-500 uppercase font-semibold block">
                {isBn ? 'বিভাগ ও শিফট' : isEn ? 'Group & Shift' : 'Group & Shift (বিভাগ ও শিফট)'}
              </span>
              <strong className="text-slate-900 font-bold block">
                {groupDisplay} · {shiftDisplay}
              </strong>
            </div>

            <div>
              <span className="text-[9px] text-slate-500 uppercase font-semibold block">
                {isBn ? 'শিক্ষাবর্ষ ও রক্তের গ্রুপ' : isEn ? 'Session & Blood Group' : 'Session & Blood Group (শিক্ষাবর্ষ)'}
              </span>
              <strong className="text-slate-900 font-semibold tabular-nums block">
                {sessionValue} · <span className="text-rose-700 print:text-black">{student.bloodGroup || 'N/A'}</span>
              </strong>
            </div>
          </div>

          {/* Right Column: Candidate Photo & Prominent Roll Box */}
          <div className="flex flex-col items-center justify-between shrink-0 gap-2">
            <div
              className={`border border-slate-800 bg-white rounded-lg p-0.5 overflow-hidden flex items-center justify-center print:border-black ${
                isHalfA4 ? 'w-18 h-20' : 'w-26 h-32'
              }`}
            >
              {student.photoUrl ? (
                <img src={student.photoUrl} alt={student.nameEn} className="w-full h-full object-cover rounded" />
              ) : (
                <div className="w-full h-full bg-slate-100 flex flex-col items-center justify-center text-slate-400">
                  <span className="font-extrabold text-lg text-slate-600">{(student.nameEn || 'S').charAt(0)}</span>
                  <span className="text-[8px] font-semibold text-slate-400">{isBn ? 'ছবি' : 'Photo'}</span>
                </div>
              )}
            </div>

            <div
              className={`w-full border border-slate-900 bg-slate-900 text-white rounded-md text-center print:bg-black ${
                isHalfA4 ? 'px-2 py-1' : 'px-3 py-1.5'
              }`}
            >
              <span className="block text-[8px] font-bold uppercase tracking-wider text-amber-300">
                {isBn ? 'রোল নং' : isEn ? 'Roll No' : 'Roll No (রোল)'}
              </span>
              <span className={`font-mono font-black tabular-nums block ${isHalfA4 ? 'text-sm' : 'text-lg'}`}>
                {rollDisplay}
              </span>
            </div>
          </div>
        </div>

        {/* 3. EXAM AUTHORIZATION & CENTER STRIP (NO ROUTINE TABLE) */}
        <div
          className={`grid grid-cols-3 divide-x divide-slate-300 border border-slate-300 rounded-lg text-center print:border-slate-500 ${
            isHalfA4 ? 'py-1.5 text-[9.5px]' : 'py-3 text-xs my-2'
          }`}
        >
          <div className="px-2">
            <span className="block text-[8.5px] uppercase text-slate-500 font-semibold">
              {isBn ? 'পরীক্ষার কেন্দ্র' : isEn ? 'Exam Center' : 'পরীক্ষার কেন্দ্র (Exam Center)'}
            </span>
            <strong className="text-slate-900 font-bold block truncate">{isBn ? schoolNameBn : schoolNameEn}</strong>
          </div>
          <div className="px-2">
            <span className="block text-[8.5px] uppercase text-slate-500 font-semibold">
              {isBn ? 'পরীক্ষার নাম' : isEn ? 'Examination' : 'পরীক্ষার নাম (Examination)'}
            </span>
            <strong className="text-slate-900 font-bold block truncate">{isEn ? examNameEn : examNameBn}</strong>
          </div>
          <div className="px-2">
            <span className="block text-[8.5px] uppercase text-slate-500 font-semibold">
              {isBn ? 'ইস্যু তারিখ ও অনুমোদন' : isEn ? 'Issue Date & Status' : 'ইস্যু তারিখ (Issue Date)'}
            </span>
            <strong className="text-emerald-800 font-bold tabular-nums print:text-black block">
              {issueDateDisplay} · {isBn ? 'অনুমোদিত' : isEn ? 'Verified' : 'অনুমোদিত / Verified'}
            </strong>
          </div>
        </div>

        {/* 4. EXAM HALL INSTRUCTIONS */}
        {effectiveInstructions !== 'none' && (
          <div
            className={`bg-slate-50 border border-slate-300 rounded text-slate-700 print:bg-transparent print:border-slate-400 ${
              isHalfA4 ? 'p-2 my-1.5 text-[9px]' : 'p-4 my-3 text-[11px]'
            }`}
          >
            {effectiveInstructions === 'minimal' ? (
              <p className="text-[8.5px] leading-tight text-slate-800">
                {isEn ? (
                  <>
                    <strong>Important Instructions:</strong> 1. Take seat 30 mins before exam • 2. Entry prohibited without Admit Card • 3. Mobile phones & extra papers strictly forbidden.
                  </>
                ) : (
                  <>
                    <strong>জরুরি নির্দেশনাবলী:</strong> ১. পরীক্ষা শুরুর ৩০ মিনিট পূর্বে আসন গ্রহণ বাধ্যতামূলক • ২. প্রবেশপত্র ব্যতিরেকে পরীক্ষায় অংশগ্রহণ নিষিদ্ধ • ৩. মোবাইল ফোন ও অপ্রয়োজনীয় কাগজ সম্পূর্ণ নিষিদ্ধ।
                  </>
                )}
              </p>
            ) : effectiveInstructions === 'compact' ? (
              <div>
                <strong className="block text-slate-900 uppercase font-bold text-[9px] mb-0.5">
                  {isBn
                    ? 'পরীক্ষার্থীদের জন্য বিশেষ নির্দেশনাবলী:'
                    : isEn
                      ? 'Important Exam Instructions:'
                      : 'পরীক্ষার্থীদের জন্য বিশেষ নির্দেশনাবলী (Instructions):'}
                </strong>
                <div className="grid grid-cols-2 gap-x-3 gap-y-0.5 text-[8.5px] leading-tight">
                  {isEn ? (
                    <>
                      <p>1. Take your seat 30 minutes before the exam starts.</p>
                      <p>2. Entry without this Admit Card is strictly prohibited.</p>
                      <p>3. Mobile phones, unauthorized calculators & papers are forbidden.</p>
                      <p>4. Fill Roll & Subject Code bubbles correctly on the script.</p>
                    </>
                  ) : (
                    <>
                      <p>১. পরীক্ষা শুরুর ৩০ মিনিট পূর্বে আসন গ্রহণ করতে হবে।</p>
                      <p>২. প্রবেশপত্র ব্যতিরেকে কক্ষে প্রবেশ নিষিদ্ধ।</p>
                      <p>৩. মোবাইল ফোন, ক্যালকুলেটর বা অপ্রয়োজনীয় কাগজ নিষিদ্ধ।</p>
                      <p>৪. উত্তরপত্রের কভার পৃষ্ঠায় রোল ও বিষয় কোড বৃত্ত ভরাট করুন।</p>
                    </>
                  )}
                </div>
              </div>
            ) : (
              <div className="space-y-1 leading-relaxed">
                <strong className="block text-slate-900 uppercase font-bold text-[11px] mb-1">
                  {isBn
                    ? 'পরীক্ষার্থীদের জন্য বিশেষ নির্দেশনাবলী:'
                    : isEn
                      ? 'Important Exam Hall Instructions:'
                      : 'পরীক্ষার্থীদের জন্য বিশেষ নির্দেশনাবলী (Exam Hall Instructions):'}
                </strong>
                {isEn ? (
                  <>
                    <p>1. Candidates must take their seats at least 30 minutes before the exam begins.</p>
                    <p>2. No candidate will be allowed inside the exam hall without this Admit Card.</p>
                    <p>3. Mobile phones, unauthorized calculators, or extra papers are strictly prohibited.</p>
                    <p>4. Write and bubble Roll, Registration, and Subject Code accurately on the answer script.</p>
                  </>
                ) : (
                  <>
                    <p>১. পরীক্ষা শুরুর ৩০ মিনিট পূর্বে পরীক্ষার্থীদের অবশ্যই পরীক্ষা কক্ষে আসন গ্রহণ করতে হবে।</p>
                    <p>২. প্রবেশপত্র ব্যতিরেকে কাউকে পরীক্ষা কক্ষে প্রবেশ করতে দেওয়া হবে না।</p>
                    <p>৩. পরীক্ষা কক্ষে মোবাইল ফোন, ক্যালকুলেটর (অননুমোদিত) বা যেকোনো অপ্রয়োজনীয় কাগজ আনা সম্পূর্ণ নিষিদ্ধ।</p>
                    <p>৪. উত্তরপত্রের কভার পৃষ্ঠায় রোল, রেজিস্ট্রেশন ও বিষয় কোড সঠিকভাবে লিখতে ও বৃত্ত ভরাট করতে হবে।</p>
                  </>
                )}
              </div>
            )}
          </div>
        )}

        {/* 5. SIGNATURES & VERIFICATION */}
        <div
          className={`border-t border-slate-400 flex items-end justify-between ${
            isHalfA4 ? 'mt-1.5 pt-2 text-[9px]' : 'mt-6 pt-4 text-xs'
          }`}
        >
          <div className="text-center w-36">
            <div className="border-t border-slate-800 pt-1 font-bold text-slate-800">
              {isBn ? 'পরীক্ষার্থীর স্বাক্ষর' : "Candidate's Signature"}
              {isBi && (
                <span className="block text-[8px] text-slate-500 font-normal">(পরীক্ষার্থীর স্বাক্ষর)</span>
              )}
            </div>
          </div>

          <div className="flex flex-col items-center text-center">
            <DocumentQrCode payload={admitQrPayload} size={isHalfA4 ? 46 : 58} />
            <span className="text-[7.5px] text-slate-600 print:text-black block mt-0.5 font-mono">
              {isBn ? 'যাচাইকৃত' : 'VERIFIED'} • {eiinDisplay} • {issueDateDisplay}
            </span>
          </div>

          <div className="text-center w-44">
            {school.principalSignatureUrl && (
              <PrincipalSignatureDisplay
                school={school}
                fallbackText=""
                heightClass={isHalfA4 ? 'h-7' : 'h-10'}
                imgClassName="max-h-full max-w-[140px] object-contain mx-auto"
              />
            )}
            <div className="border-t border-slate-800 pt-1 font-bold text-slate-900">
              {isBn ? 'পরীক্ষা নিয়ন্ত্রক / অধ্যক্ষ' : 'Controller / Principal'}
              {isBi && (
                <span className="block text-[8px] text-slate-500 font-normal">(পরীক্ষা নিয়ন্ত্রক / অধ্যক্ষ)</span>
              )}
            </div>
          </div>
        </div>
      </div>
    );
  }

  const is16Plus = subjectCount >= 13;
  const cardLang: ModernAdmitLanguage = modernAdmitLang || language;
  const isBn = cardLang === 'bn';
  const isEn = cardLang === 'en';
  const isBi = cardLang === 'bilingual';

  const fmtDigits = (val: string | number | undefined) => {
    const raw = String(val ?? '');
    return isBn ? toPureBanglaDigits(raw) : toPureEnglishDigits(raw);
  };

  const dayShortBnMap: Record<string, string> = {
    sat: 'শনি',
    sun: 'রবি',
    mon: 'সোম',
    tue: 'মঙ্গল',
    wed: 'বুধ',
    thu: 'বৃহ',
    fri: 'শুক্র',
  };

  const formatDayShort = (day?: string) => {
    if (!day) return '';
    const shortEn = day.slice(0, 3);
    if (isBn) return dayShortBnMap[shortEn.toLowerCase()] || shortEn;
    return shortEn;
  };

  const schoolNameBn = resolvePureBangla(school.nameBn || school.nameEn, school.nameBn || school.nameEn);
  const schoolNameEn = resolvePureEnglish(school.nameEn || school.nameBn, school.nameEn || school.nameBn);
  const schoolDisplayPrimary = isEn ? schoolNameEn : schoolNameBn;
  const schoolDisplaySecondary =
    isBi && schoolNameEn && schoolNameBn && schoolNameEn.trim() !== schoolNameBn.trim()
      ? schoolNameEn
      : '';
  const schoolAddressDisplay = isBn
    ? school.addressBn || resolvePureBangla(school.addressEn, '')
    : isEn
      ? school.addressEn || resolvePureEnglish(school.addressBn, '')
      : school.addressBn || school.addressEn || '';

  const examNameBn = exam.nameBn || resolvePureBangla(exam.nameEn, exam.nameEn || '');
  const examNameEn = exam.nameEn || resolvePureEnglish(exam.nameBn, exam.nameBn || '');
  const examTitleDisplay = isBn
    ? examNameBn
    : isEn
      ? examNameEn
      : examNameBn && examNameEn && examNameBn.trim() !== examNameEn.trim()
        ? `${examNameEn} (${examNameBn})`
        : examNameEn || examNameBn;

  const studentNameBn = student.nameBn || resolvePureBangla(student.nameEn, student.nameEn || '');
  const studentNameEn = student.nameEn || resolvePureEnglish(student.nameBn, student.nameBn || '');
  const studentNameDisplay = isBn
    ? studentNameBn
    : isEn
      ? studentNameEn
      : studentNameBn && studentNameBn !== studentNameEn
        ? `${studentNameEn} (${studentNameBn})`
        : studentNameEn;

  const rawFatherBn = student.fatherNameBn || student.guardianName || '';
  const rawFatherEn = student.fatherNameEn || student.guardianName || '';
  const fatherDisplay = isBn
    ? rawFatherBn ? resolvePureBangla(rawFatherBn, rawFatherBn) : '—'
    : isEn
      ? rawFatherEn ? resolvePureEnglish(rawFatherEn, rawFatherEn) : '—'
      : rawFatherEn || rawFatherBn || '—';

  const rawMotherBn = student.motherNameBn || '';
  const rawMotherEn = student.motherNameEn || '';
  const motherDisplay = isBn
    ? rawMotherBn ? resolvePureBangla(rawMotherBn, rawMotherBn) : '—'
    : isEn
      ? rawMotherEn ? resolvePureEnglish(rawMotherEn, rawMotherEn) : '—'
      : rawMotherEn || rawMotherBn || '—';

  const classDisplay = isBn
    ? resolvePureBangla(student.className, student.className)
    : isEn
      ? resolvePureEnglish(student.className, student.className)
      : student.className;

  const groupDisplay = effectiveGroup
    ? formatGroupName(effectiveGroup, isBn ? 'bn' : 'en')
    : isBn
      ? 'সাধারণ'
      : 'General';

  const eiinDisplay = fmtDigits(school.eiin || '—');
  const phoneDisplay = fmtDigits(school.phone || '—');
  const sessionDisplay = fmtDigits(student.session || school.currentSession || '2026');
  const rollDisplay = fmtDigits(student.roll);
  const issueDateDisplay = fmtDigits(issueDate);

  return (
    <div
      className={`bg-white text-slate-900 border-[1.8px] border-slate-900 print:border-black print:shadow-none flex flex-col w-full max-w-[840px] mx-auto sm:aspect-[210/148] print:max-w-none print:aspect-auto ${
        isHalfA4
          ? 'p-2.5 sm:p-2.5 rounded-lg print:p-[2.4mm] print:h-[139mm] print:max-h-[139mm] print:rounded-[5px] overflow-hidden'
          : 'p-3 sm:p-4 rounded-xl print:p-[4mm] print:h-[196mm] print:max-h-[196mm] print:rounded-[6px] overflow-hidden'
      }`}
      style={{
        boxSizing: 'border-box',
        pageBreakInside: 'avoid',
        breakInside: 'avoid',
      }}
    >
      {/* 1. HEADER: LOGO + SCHOOL NAME + ADDRESS + EIIN + MOBILE */}
      <div className="shrink-0 relative flex items-center justify-center gap-3 pb-1 border-b-[1.5px] border-slate-900 print:pb-[1mm] print:gap-[2.5mm]">
        {copyLabel && (
          <div className="absolute right-0 top-0 max-w-[115px] truncate px-1.5 py-[1px] bg-slate-100 border border-slate-500 rounded text-[6.8px] font-black uppercase tracking-wide text-slate-800 print:border-black print:text-[5.5pt]">
            {copyLabel}
          </div>
        )}
        <img
          src={school.logoUrl || DEFAULT_SCHOOL_LOGO}
          alt="School Logo"
          className={`object-contain shrink-0 rounded-full border border-slate-200 p-[1px] bg-white ${
            isHalfA4 ? 'w-11 h-11 sm:w-12 sm:h-12 print:w-[12mm] print:h-[12mm]' : 'w-12 h-12 sm:w-14 sm:h-14 print:w-[16mm] print:h-[16mm]'
          }`}
        />
        <div className={`text-center leading-tight min-w-0 ${copyLabel ? 'max-w-[70%]' : 'max-w-[78%]'}`}>
          <h1
            className={`font-black text-slate-950 tracking-tight leading-[1.08] ${
              isHalfA4 ? 'text-[15px] sm:text-[18px] print:text-[13pt]' : 'text-[17px] sm:text-[21px] print:text-[17pt]'
            }`}
          >
            {schoolDisplayPrimary}
          </h1>
          {schoolDisplaySecondary && (
            <h2
              className={`font-bold text-slate-700 uppercase tracking-wide leading-[1.08] ${
                isHalfA4 ? 'text-[8.5px] sm:text-[9.5px] print:text-[7pt]' : 'text-[9.5px] sm:text-[11px] print:text-[9pt]'
              }`}
            >
              {schoolDisplaySecondary}
            </h2>
          )}
          <p
            className={`text-slate-700 font-semibold leading-snug mt-[1px] truncate ${
              isHalfA4 ? 'text-[8px] sm:text-[9px] print:text-[6.6pt]' : 'text-[9px] sm:text-[10.5px] print:text-[8.2pt]'
            }`}
          >
            {schoolAddressDisplay}
          </p>
          <p
            className={`text-slate-800 font-bold tabular-nums leading-snug ${
              isHalfA4 ? 'text-[7.8px] sm:text-[8.8px] print:text-[6.4pt]' : 'text-[8.8px] sm:text-[10px] print:text-[8pt]'
            }`}
          >
            {isBn ? 'ইআইআইএন' : 'EIIN'}: {eiinDisplay} &nbsp;•&nbsp; {isBn ? 'মোবাইল' : isEn ? 'Mobile' : 'মোবাইল / Mobile'}: {phoneDisplay}
          </p>
        </div>
      </div>

      {/* 2. ADMIT CARD + EXAM NAME BANNER */}
      <div className="shrink-0 flex justify-center mt-1 mb-1 print:mt-[0.9mm] print:mb-[0.9mm]">
        <div
          className={`inline-flex items-center justify-center gap-2 bg-slate-900 text-white rounded-md font-extrabold tracking-wide shadow-2xs print:bg-black ${
            isHalfA4 ? 'px-4 py-[3px] text-[9px] sm:text-[10.5px] print:px-[4mm] print:py-[0.8mm] print:text-[7.8pt]' : 'px-5 py-1 text-[10.5px] sm:text-[12px] print:px-[6mm] print:py-[1.2mm] print:text-[9.5pt]'
          }`}
        >
          <span className="uppercase">
            {isBn ? 'প্রবেশপত্র' : isEn ? 'ADMIT CARD' : 'প্রবেশপত্র (ADMIT CARD)'}
          </span>
          <span className="text-amber-300">•</span>
          <span className="text-amber-300 truncate max-w-[380px] print:max-w-[115mm]">{examTitleDisplay}</span>
        </div>
      </div>

      {/* 3. STUDENT PHOTO (LEFT, LARGER) + STUDENT INFORMATION (CENTER) + QR CODE (RIGHT) */}
      <div
        className={`shrink-0 bg-slate-50/90 border border-slate-400 rounded-md flex items-center justify-between gap-2.5 sm:gap-3 print:bg-transparent print:border-slate-600 ${
          isHalfA4 ? 'px-2 py-1 mb-1 print:px-[2mm] print:py-[1mm] print:mb-[1mm]' : 'px-3 py-1.5 mb-1.5 print:px-[3mm] print:py-[1.5mm] print:mb-[1.5mm]'
        }`}
      >
        {/* Left: Candidate Photo (slightly larger) */}
        <div className="shrink-0 flex flex-col items-center">
          <div
            className={`border-[1.5px] border-slate-800 bg-white rounded-md p-[1.5px] overflow-hidden flex items-center justify-center print:border-black ${
              isHalfA4
                ? 'w-[56px] h-[64px] sm:w-[62px] sm:h-[70px] print:w-[15mm] print:h-[17mm]'
                : 'w-[66px] h-[76px] sm:w-[74px] sm:h-[86px] print:w-[19mm] print:h-[22mm]'
            }`}
          >
            {student.photoUrl ? (
              <img src={student.photoUrl} alt={student.nameEn} className="w-full h-full object-cover rounded-[3px]" />
            ) : (
              <div className="w-full h-full bg-slate-100 flex flex-col items-center justify-center text-slate-500">
                <span className="font-extrabold text-base">{(student.nameEn || 'S').charAt(0)}</span>
                <span className="text-[6.5px] uppercase font-bold">{isBn ? 'ছবি' : 'Photo'}</span>
              </div>
            )}
          </div>
        </div>

        {/* Center: Student Info 4x2 Grid */}
        <div
          className={`grid grid-cols-2 sm:grid-cols-4 print:grid-cols-4 gap-x-2.5 gap-y-[3px] flex-1 min-w-0 items-center ${
            isHalfA4 ? 'text-[8.2px] sm:text-[9px] print:text-[6.8pt]' : 'text-[9px] sm:text-[10px] print:text-[8pt]'
          }`}
        >
          <div className="min-w-0">
            <span className="text-[6.8px] text-slate-500 uppercase block font-bold leading-none print:text-[5.5pt]">
              {isBn ? 'শিক্ষার্থীর নাম' : isEn ? "Student's Name" : 'শিক্ষার্থীর নাম / Name'}
            </span>
            <strong className="text-slate-950 font-black block truncate leading-tight">
              {studentNameDisplay}
            </strong>
          </div>
          <div className="min-w-0">
            <span className="text-[6.8px] text-slate-500 uppercase block font-bold leading-none print:text-[5.5pt]">
              {isBn ? 'শিক্ষার্থী আইডি' : isEn ? 'Student ID' : 'আইডি / Student ID'}
            </span>
            <strong className="text-blue-950 font-mono font-black block truncate print:text-black leading-tight tabular-nums">
              {isBn ? fmtDigits(student.studentId || student.admissionNo || '—') : (student.studentId || student.admissionNo || '—')}
            </strong>
          </div>
          <div className="min-w-0">
            <span className="text-[6.8px] text-slate-500 uppercase block font-bold leading-none print:text-[5.5pt]">
              {isBn ? 'শ্রেণি ও শাখা' : isEn ? 'Class & Section' : 'শ্রেণি ও শাখা / Class'}
            </span>
            <strong className="text-slate-900 block font-bold truncate leading-tight">
              {classDisplay} • {isBn ? 'শাখা' : 'Sec'}: {student.section || 'A'}
            </strong>
          </div>
          <div className="min-w-0">
            <span className="text-[6.8px] text-slate-500 uppercase block font-bold leading-none print:text-[5.5pt]">
              {isBn ? 'রোল ও বিভাগ' : isEn ? 'Roll & Group' : 'রোল ও বিভাগ / Roll'}
            </span>
            <div className="flex items-center gap-1 leading-tight">
              <span className="inline-block px-1.5 py-[0.5px] bg-slate-900 text-white font-black rounded font-mono text-[8px] print:text-[6.4pt] print:bg-black tabular-nums">
                {rollDisplay}
              </span>
              {effectiveGroup ? (
                <span className="inline-block px-1 py-[0.5px] bg-amber-300 text-slate-950 font-black text-[6.8px] print:text-[5.5pt] rounded uppercase border border-amber-500 print:border-black print:bg-transparent truncate">
                  {groupDisplay}
                </span>
              ) : (
                <span className="text-slate-800 font-bold text-[7.5px] print:text-[6pt]">{groupDisplay}</span>
              )}
            </div>
          </div>
          <div className="min-w-0">
            <span className="text-[6.8px] text-slate-500 uppercase block font-bold leading-none print:text-[5.5pt]">
              {isBn ? 'পিতার নাম' : isEn ? "Father's Name" : 'পিতার নাম / Father'}
            </span>
            <strong className="text-slate-900 font-semibold block truncate leading-tight">
              {fatherDisplay}
            </strong>
          </div>
          <div className="min-w-0">
            <span className="text-[6.8px] text-slate-500 uppercase block font-bold leading-none print:text-[5.5pt]">
              {isBn ? 'মাতার নাম' : isEn ? "Mother's Name" : 'মাতার নাম / Mother'}
            </span>
            <strong className="text-slate-900 font-semibold block truncate leading-tight">
              {motherDisplay}
            </strong>
          </div>
          <div className="min-w-0">
            <span className="text-[6.8px] text-slate-500 uppercase block font-bold leading-none print:text-[5.5pt]">
              {isBn ? 'শিক্ষাবর্ষ' : isEn ? 'Session' : 'শিক্ষাবর্ষ / Session'}
            </span>
            <strong className="text-slate-900 font-bold block truncate leading-tight tabular-nums">
              {sessionDisplay}
            </strong>
          </div>
          <div className="min-w-0">
            <span className="text-[6.8px] text-slate-500 uppercase block font-bold leading-none print:text-[5.5pt]">
              {isBn ? 'রক্তের গ্রুপ' : isEn ? 'Blood Group' : 'রক্তের গ্রুপ / Blood'}
            </span>
            <strong className="text-rose-700 font-bold block truncate leading-tight print:text-black">
              {student.bloodGroup || 'N/A'}
            </strong>
          </div>
        </div>

        {/* Right: QR Verification Code (moved up from bottom row) */}
        <div className="shrink-0 flex flex-col items-center text-center">
          <div className="p-[2px] bg-white border-[1.2px] border-slate-500 rounded print:border-black">
            <DocumentQrCode payload={admitQrPayload} size={isHalfA4 ? 50 : 62} />
          </div>
          <span className="text-[5.8px] text-slate-700 print:text-black font-mono leading-none mt-[2px] tabular-nums">
            {eiinDisplay} • {issueDateDisplay}
          </span>
        </div>
      </div>

      {/* 4. EXAM ROUTINE TABLE (flex-1 + h-full so rows fill cleanly with ZERO empty white gap) */}
      <div className="flex-1 min-h-0 flex flex-col">
        <div className="shrink-0 flex items-center justify-between mb-[2px]">
          <h3 className={`font-extrabold text-slate-900 uppercase tracking-wide ${isHalfA4 ? 'text-[8px] sm:text-[9px] print:text-[6.8pt]' : 'text-[9.5px] print:text-[8pt]'}`}>
            {isBn ? 'পরীক্ষার সময়সূচি' : isEn ? 'Exam Routine' : 'পরীক্ষার সময়সূচি (Exam Routine)'} — {classDisplay}
            {effectiveGroup ? ` (${groupDisplay})` : ''}
          </h3>
          <span className="text-[7.5px] font-bold text-slate-600 print:text-[6pt] tabular-nums">
            {fmtDigits(routines.length)} {isBn ? 'টি বিষয়' : isEn ? 'Subject(s)' : 'টি বিষয় / Sub.'}
          </span>
        </div>

        <div className="flex-1 min-h-0 border border-slate-500 overflow-hidden flex flex-col print:border-black">
          <table className="w-full h-full flex-1 text-left border-collapse table-fixed" style={{ height: '100%' }}>
            <thead>
              <tr
                className={`bg-slate-200 text-slate-900 font-extrabold border-b border-slate-500 uppercase print:bg-slate-100 print:border-black ${
                  isHalfA4 ? 'h-[19px] print:h-[5mm] text-[7.2px] sm:text-[8px] print:text-[6pt]' : 'h-[24px] print:h-[6.5mm] text-[8.5px] print:text-[7pt]'
                }`}
              >
                <th className="py-[2px] px-1 border-r border-slate-400 text-center w-[5%]">
                  {isBn ? 'ক্রম' : 'SL'}
                </th>
                <th className="py-[2px] px-1 border-r border-slate-400 text-center w-[8%]">
                  {isBn ? 'কোড' : 'Code'}
                </th>
                <th className="py-[2px] px-1.5 border-r border-slate-400 w-[35%]">
                  {isBn ? 'বিষয়ের নাম' : isEn ? 'Subject Name' : 'Subject Name (বিষয়)'}
                </th>
                <th className="py-[2px] px-1 border-r border-slate-400 text-center w-[17%]">
                  {isBn ? 'তারিখ ও বার' : isEn ? 'Exam Date & Day' : 'তারিখ / Date & Day'}
                </th>
                <th className="py-[2px] px-1 border-r border-slate-400 text-center w-[16%]">
                  {isBn ? 'সময়' : 'Time'}
                </th>
                <th className="py-[2px] px-1 border-r border-slate-400 text-center w-[10%]">
                  {isBn ? 'কক্ষ' : 'Room'}
                </th>
                <th className="py-[2px] px-1 text-center w-[9%]">
                  {isBn ? 'পরিদর্শক' : 'Invig.'}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-300">
              {routines.length > 0 ? (
                routines.map((routine, idx) => {
                  const subBn = routine.subjectNameBn || resolvePureBangla(routine.subjectNameEn, routine.subjectNameEn);
                  const subEn = routine.subjectNameEn || resolvePureEnglish(routine.subjectNameBn, routine.subjectNameBn);
                  const roomText = routine.roomNo || (isBn ? 'হল' : 'Hall');
                  return (
                    <tr
                      key={routine.id || idx}
                      className={`${idx % 2 === 1 ? 'bg-slate-50/80 print:bg-slate-50/60' : 'bg-white'} ${
                        isHalfA4 && is16Plus
                          ? 'text-[7.2px] sm:text-[7.8px] leading-[1.12] print:text-[6pt] print:leading-[1.1]'
                          : isHalfA4
                            ? 'text-[8.2px] sm:text-[9px] leading-[1.18] print:text-[6.8pt] print:leading-[1.15]'
                            : 'text-[9px] sm:text-[10px] leading-[1.2] print:text-[7.8pt]'
                      }`}
                    >
                      <td className="border-r border-slate-300 text-center font-bold text-slate-600 tabular-nums py-[1px] px-0.5">
                        {fmtDigits(idx + 1)}
                      </td>
                      <td className="border-r border-slate-300 text-center font-mono font-bold text-blue-950 print:text-black tabular-nums py-[1px] px-0.5">
                        {fmtDigits(routine.subjectCode)}
                      </td>
                      <td className="border-r border-slate-300 font-medium truncate py-[1px] px-1.5">
                        {isBn ? (
                          <span className="font-bold text-slate-900">{subBn}</span>
                        ) : isEn ? (
                          <span className="font-bold text-slate-900">{subEn}</span>
                        ) : (
                          <>
                            <span className="font-bold text-slate-900">{subEn}</span>
                            {subBn && subBn !== subEn && (
                              <span className="text-slate-600 ml-1">({subBn})</span>
                            )}
                          </>
                        )}
                      </td>
                      <td className="border-r border-slate-300 text-center whitespace-nowrap tabular-nums py-[1px] px-0.5">
                        <strong className="text-slate-950 font-bold">{fmtDigits(routine.examDate)}</strong>
                        {routine.dayOfWeek && (
                          <span className="text-slate-500 ml-0.5">({formatDayShort(routine.dayOfWeek)})</span>
                        )}
                      </td>
                      <td className="border-r border-slate-300 text-center font-semibold whitespace-nowrap overflow-hidden text-ellipsis tabular-nums py-[1px] px-0.5">
                        {fmtDigits(`${routine.startTime}-${routine.endTime}`)}
                      </td>
                      <td className="border-r border-slate-300 text-center text-slate-700 font-semibold truncate py-[1px] px-0.5">
                        {isBn ? resolvePureBangla(roomText, roomText) : isEn ? resolvePureEnglish(roomText, roomText) : roomText}
                      </td>
                      <td className="text-center text-slate-400 font-mono py-[1px] px-0.5">
                        _____
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="p-4 text-center text-slate-500 italic bg-amber-50/50 text-xs">
                    {isBn
                      ? `এই শ্রেণির (${classDisplay}) কোনো পরীক্ষার রুটিন নির্ধারিত হয়নি।`
                      : `No exam routine configured yet for ${classDisplay}.`}
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* 5. FOUR EXAM HALL INSTRUCTIONS (2x2 clean grid, directly below routine) */}
      {effectiveInstructions !== 'none' && (
        <div
          className={`shrink-0 bg-slate-50 border border-slate-400 rounded-md text-slate-800 print:bg-transparent print:border-slate-500 ${
            isHalfA4
              ? 'px-2.5 py-1 mt-1 print:px-[2mm] print:py-[1mm] print:mt-[1mm]'
              : 'px-3 py-1.5 mt-1.5 print:px-[3mm] print:py-[1.5mm] print:mt-[1.5mm]'
          }`}
        >
          <div className="font-extrabold text-slate-900 uppercase text-[7.2px] sm:text-[7.8px] print:text-[5.8pt] leading-none mb-[2px]">
            {isBn
              ? 'পরীক্ষার্থীদের জন্য বিশেষ নির্দেশনাবলী:'
              : isEn
                ? 'Important Exam Instructions:'
                : 'পরীক্ষার্থীদের জন্য বিশেষ নির্দেশনাবলী (Important Exam Instructions):'}
          </div>
          <div
            className={`grid grid-cols-2 gap-x-4 gap-y-[1.5px] font-semibold leading-[1.18] ${
              isHalfA4 ? 'text-[7px] sm:text-[7.5px] print:text-[5.5pt]' : 'text-[8px] sm:text-[8.8px] print:text-[6.8pt]'
            }`}
          >
            {isEn ? (
              <>
                <p>1. Take your seat at least 30 minutes before the exam starts.</p>
                <p>2. Entry into the exam hall is strictly prohibited without this Admit Card.</p>
                <p>3. Mobile phones, smartwatches, and extra papers are strictly forbidden.</p>
                <p>4. Write Roll, Registration, and Subject Code accurately on the script.</p>
              </>
            ) : (
              <>
                <p>১. পরীক্ষা শুরুর ৩০ মিনিট পূর্বে পরীক্ষা কক্ষে আসন গ্রহণ করতে হবে।</p>
                <p>২. প্রবেশপত্র ব্যতিরেকে কাউকে পরীক্ষা কক্ষে প্রবেশ করতে দেওয়া হবে না।</p>
                <p>৩. মোবাইল ফোন, স্মার্টওয়াচ ও অপ্রয়োজনীয় কাগজ আনা সম্পূর্ণ নিষিদ্ধ।</p>
                <p>৪. উত্তরপত্রে রোল, রেজিস্ট্রেশন ও বিষয় কোড সঠিকভাবে লিখতে হবে।</p>
              </>
            )}
          </div>
        </div>
      )}

      {/* 6. BOTTOM ROW: 3 SIGNATURES ONLY (QR moved up next to Student Info) */}
      <div
        className={`shrink-0 grid grid-cols-3 items-end gap-6 sm:gap-10 print:gap-[10mm] ${
          isHalfA4 ? 'mt-1 pt-0.5 print:mt-[1.2mm]' : 'mt-2 pt-1 print:mt-[2.5mm]'
        }`}
      >
        {/* 1. Student Signature */}
        <div className="text-center min-w-0">
          <div className={isHalfA4 ? 'h-5 sm:h-6 print:h-[6mm]' : 'h-7 print:h-[8.5mm]'} />
          <div className="border-t-[1.5px] border-slate-900 pt-[2px] print:border-black">
            <span className="font-extrabold text-slate-900 block leading-tight truncate text-[7.8px] sm:text-[8.5px] print:text-[6.5pt]">
              {isBn
                ? 'শিক্ষার্থীর স্বাক্ষর'
                : isEn
                  ? "Student's Signature"
                  : "Student's Signature (শিক্ষার্থীর স্বাক্ষর)"}
            </span>
          </div>
        </div>

        {/* 2. Class Teacher Signature */}
        <div className="text-center min-w-0">
          <ClassTeacherSignatureDisplay
            school={school}
            className={student.className}
            section={student.section}
            staffList={staffList}
            fallbackText=""
            heightClass={isHalfA4 ? 'h-5 sm:h-6 print:h-[6mm]' : 'h-7 print:h-[8.5mm]'}
            imgClassName="max-h-full max-w-[115px] object-contain mx-auto"
            textClassName="font-serif italic font-bold text-[9.5px] text-slate-900 truncate"
          />
          <div className="border-t-[1.5px] border-slate-900 pt-[2px] print:border-black">
            <span className="font-extrabold text-slate-900 block leading-tight truncate text-[7.8px] sm:text-[8.5px] print:text-[6.5pt]">
              {isBn
                ? 'শ্রেণি শিক্ষকের স্বাক্ষর'
                : isEn
                  ? "Class Teacher's Signature"
                  : "Class Teacher (শ্রেণি শিক্ষক)"}
            </span>
          </div>
        </div>

        {/* 3. Principal Signature */}
        <div className="text-center min-w-0">
          <PrincipalSignatureDisplay
            school={school}
            fallbackText=""
            heightClass={isHalfA4 ? 'h-5 sm:h-6 print:h-[6mm]' : 'h-7 print:h-[8.5mm]'}
            imgClassName="max-h-full max-w-[125px] object-contain mx-auto"
          />
          <div className="border-t-[1.5px] border-slate-900 pt-[2px] print:border-black">
            <span className="font-extrabold text-slate-900 block leading-tight truncate text-[7.8px] sm:text-[8.5px] print:text-[6.5pt]">
              {isBn
                ? 'প্রধান শিক্ষক / অধ্যক্ষ'
                : isEn
                  ? 'Principal / Headmaster'
                  : 'Principal (প্রধান শিক্ষক / অধ্যক্ষ)'}
            </span>
          </div>
        </div>
      </div>
    </div>
  );
};

export const AdmitCardTemplate: React.FC<{
  school: SchoolProfile;
  student: Student;
  exam: Exam;
  routines: ExamScheduleItem[];
  issueDate?: string;
  format: AdmitCardFormat;
  instructionMode?: InstructionMode;
  density?: TableDensity;
  templateVariant?: AdmitCardVariant;
  twoPerPageMode?: 'duplicate' | 'two_students';
  pairedStudent?: Student;
  pairedRoutines?: ExamScheduleItem[];
  language?: 'bn' | 'en';
  modernAdmitLang?: ModernAdmitLanguage;
  modernAdmitOptions?: ModernAdmitCustomOptions;
  academicClasses?: ClassInfo[];
  staffList?: Staff[];
}> = ({
  school,
  student,
  exam,
  routines,
  issueDate = '2026-06-10',
  format,
  instructionMode = 'auto' as any,
  density = 'auto',
  templateVariant = 'with_routine',
  twoPerPageMode = 'duplicate',
  pairedStudent,
  pairedRoutines,
  language = 'bn',
  modernAdmitLang,
  modernAdmitOptions,
  academicClasses,
  staffList,
}) => {
  const isModernStyled = templateVariant === 'modern_blue' || templateVariant === 'modern_routine';
  const isModernBlue = isModernStyled;
  const outerMaxClass = 'max-w-[840px]';

  // Case 1: Standard A4 Full Page
  if (format === 'a4_full') {
    return (
      <div className={`w-full ${outerMaxClass} mx-auto print:max-w-none print:w-full print:m-0`}>
        <SingleAdmitCard
          school={school}
          student={student}
          exam={exam}
          routines={routines}
          issueDate={issueDate}
          format="a4_full"
          instructionMode={instructionMode}
          density={density}
          templateVariant={templateVariant}
          language={language}
          modernAdmitLang={modernAdmitLang}
          modernAdmitOptions={modernAdmitOptions}
          academicClasses={academicClasses}
          staffList={staffList}
        />
      </div>
    );
  }

  // Case 2: Half A4 Single Card
  if (format === 'half_a4') {
    return (
      <div className={`w-full ${outerMaxClass} mx-auto print:max-w-none print:w-full print:m-0`}>
        <SingleAdmitCard
          school={school}
          student={student}
          exam={exam}
          routines={routines}
          issueDate={issueDate}
          format="half_a4"
          instructionMode={instructionMode}
          density={density}
          templateVariant={templateVariant}
          copyLabel={
            isModernBlue || templateVariant === 'with_routine'
              ? undefined
              : language === 'bn'
                ? 'প্রবেশপত্র'
                : 'ADMIT CARD'
          }
          language={language}
          modernAdmitLang={modernAdmitLang}
          modernAdmitOptions={modernAdmitOptions}
          academicClasses={academicClasses}
          staffList={staffList}
        />
        {/* Scissor Cutting Guide */}
        <div className="my-3 text-center text-slate-400 font-mono text-[10px] flex items-center justify-center space-x-2 print:my-1.5 print:hidden">
          <span>✂ - - - - - - - - - - - - - - - - - - - -</span>
          <span className="font-bold text-slate-500 uppercase">
            {language === 'bn' ? 'A5 সাইজ (210×148 mm)' : 'A5 Size (210×148 mm)'}
          </span>
          <span>- - - - - - - - - - - - - - - - - - - - ✂</span>
        </div>
      </div>
    );
  }

  // Case 3: 2 Admit Cards per A4 Page (Paper Saver)
  const secondStudent = twoPerPageMode === 'two_students' && pairedStudent ? pairedStudent : student;
  const secondRoutines = twoPerPageMode === 'two_students' && pairedRoutines ? pairedRoutines : routines;
  const firstLabel =
    twoPerPageMode === 'duplicate'
      ? modernAdmitLang === 'en'
        ? 'STUDENT COPY'
        : modernAdmitLang === 'bn'
          ? 'শিক্ষার্থী কপি'
          : language === 'bn'
            ? 'শিক্ষার্থী কপি (Student Copy)'
            : 'STUDENT COPY'
      : undefined;
  const secondLabel =
    twoPerPageMode === 'duplicate'
      ? modernAdmitLang === 'en'
        ? 'OFFICE COPY'
        : modernAdmitLang === 'bn'
          ? 'অফিস কপি'
          : language === 'bn'
            ? 'অফিস কপি (Office Copy)'
            : 'OFFICE COPY'
      : undefined;

  return (
    <div className={`w-full ${outerMaxClass} mx-auto print:max-w-none print:w-full print:m-0 space-y-3 print:space-y-[2mm]`}>
      {/* Top Card */}
      <SingleAdmitCard
        school={school}
        student={student}
        exam={exam}
        routines={routines}
        issueDate={issueDate}
        format="two_per_page"
        instructionMode={instructionMode}
        density={density}
        templateVariant={templateVariant}
        copyLabel={firstLabel}
        language={language}
        modernAdmitLang={modernAdmitLang}
        modernAdmitOptions={modernAdmitOptions}
        academicClasses={academicClasses}
        staffList={staffList}
      />

      {/* Scissor Cutting Line */}
      <div className="py-1 text-center text-slate-400 font-mono text-[10px] flex items-center justify-center space-x-2 print:py-0.5">
        <span className="flex-1 border-b border-dashed border-slate-400"></span>
        <span className="px-2 font-bold text-slate-600 uppercase text-[9px] bg-white">
          ✂ {language === 'bn' ? 'কাটার দাগ (Cut Here)' : 'Cut Line'} ✂
        </span>
        <span className="flex-1 border-b border-dashed border-slate-400"></span>
      </div>

      {/* Bottom Card */}
      <SingleAdmitCard
        school={school}
        student={secondStudent}
        exam={exam}
        routines={secondRoutines}
        issueDate={issueDate}
        format="two_per_page"
        instructionMode={instructionMode}
        density={density}
        templateVariant={templateVariant}
        copyLabel={secondLabel}
        language={language}
        modernAdmitLang={modernAdmitLang}
        modernAdmitOptions={modernAdmitOptions}
        academicClasses={academicClasses}
        staffList={staffList}
      />
    </div>
  );
};
