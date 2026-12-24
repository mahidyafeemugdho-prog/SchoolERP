import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ClassInfo, SchoolProfile, Student } from '../../types';
import { DEFAULT_SCHOOL_LOGO } from '../../data/schoolLogo';
import { StorageService } from '../../services/storage';
import { PrincipalSignatureDisplay } from '../common/PrincipalSignatureDisplay';
import { ClassTeacherSignatureDisplay } from '../common/ClassTeacherSignatureDisplay';
import { resolveClassTeacherSignature, isValidSignatureSrc } from '../../utils/signatureHelper';
import {
  resolvePureBangla,
  resolvePureEnglish,
  toPureBanglaDigits,
  toPureEnglishDigits,
} from '../../utils/bnEnTransliteration';
import { LandscapeCertDocType } from './LandscapeCertificate3x2';

export type ProttoyonTheme = 'classic_white' | 'parchment_emerald' | 'golden_guilloche';

export interface ProttoyonFieldOverrides {
  studentName?: string;
  fatherName?: string;
  motherName?: string;
  address?: string;
  schoolName?: string;
  schoolAddress?: string;
  classTeacherName?: string;
  principalName?: string;
}

export interface BengaliProttoyonTemplateProps {
  docType: LandscapeCertDocType;
  theme: ProttoyonTheme;
  certLang: 'bn' | 'en';
  school: SchoolProfile;
  student: Student;
  scopedStudentId: string;
  serialNo: string;
  issueDate: string;
  qrUrl: string;
  certSize: 'a4_landscape' | 'fourteen_by_eleven';
  academicClasses?: ClassInfo[];
  examNameBn?: string;
  examNameEn?: string;
  examId?: string;
  overrides?: ProttoyonFieldOverrides;
}

const BASE_WIDTH = 1050; // Exact 3:2 ratio matching A4 Landscape (297 x 210 mm)
const BASE_HEIGHT = 700;

interface ParsedAddress {
  village: string;
  postOffice: string;
  upazila: string;
  district: string;
  raw: string;
  isStructured: boolean;
}

function parseAddressFields(rawAddress?: string): ParsedAddress {
  const raw = String(rawAddress || '').trim();
  if (!raw) {
    return { village: '', postOffice: '', upazila: '', district: '', raw: '', isStructured: false };
  }

  const parts = raw
    .split(/[,;\n]+/)
    .map((p) => p.trim())
    .filter(Boolean);

  if (parts.length >= 4) {
    return {
      village: parts[0],
      postOffice: parts[1],
      upazila: parts[2],
      district: parts.slice(3).join(', '),
      raw,
      isStructured: true,
    };
  }

  const extractByLabel = (patterns: RegExp[]): string => {
    for (const part of parts) {
      for (const re of patterns) {
        const m = part.match(re);
        if (m && m[1]?.trim()) return m[1].trim();
      }
    }
    return '';
  };

  const village = extractByLabel([/^(?:গ্রাম|village|vill\.?)[:\s-]+(.+)$/i]);
  const postOffice = extractByLabel([/^(?:ডাকঘর|পোস্ট|পো\.|p\.?o\.?|post office)[:\s-]+(.+)$/i]);
  const upazila = extractByLabel([/^(?:উপজেলা|থানা|upazila|thana|p\.?s\.?)[:\s-]+(.+)$/i]);
  const district = extractByLabel([/^(?:জেলা|district|dist\.?)[:\s-]+(.+)$/i]);

  if (village || postOffice || upazila || district) {
    return { village, postOffice, upazila, district, raw, isStructured: true };
  }

  return {
    village: '',
    postOffice: '',
    upazila: '',
    district: '',
    raw,
    isStructured: false,
  };
}

function getLocalizedClassLabel(
  className: string,
  certLang: 'bn' | 'en',
  academicClasses?: ClassInfo[]
): string {
  if (certLang === 'en') {
    const clean = className.replace(/^Class\s+/i, '').trim();
    const num = Number(clean);
    if (Number.isFinite(num) && num >= 1 && num <= 12) {
      const suffix = num === 1 ? 'st' : num === 2 ? 'nd' : num === 3 ? 'rd' : 'th';
      return `${num}${suffix}`;
    }
    return resolvePureEnglish(className, className);
  }
  const matched = academicClasses?.find((c) => c.name === className);
  if (matched?.nameBn) {
    return toPureBanglaDigits(matched.nameBn.replace(/\s*শ্রেণি\s*$/u, '').trim()) || className;
  }
  const map: Record<string, string> = {
    Play: 'প্লে',
    Nurany: 'নূরানী',
    Nursery: 'নার্সারি',
    KG: 'কেজি',
    'Class 1': '১ম',
    'Class 2': '২য়',
    'Class 3': '৩য়',
    'Class 4': '৪র্থ',
    'Class 5': '৫ম',
    'Class 6': '৬ষ্ঠ',
    'Class 7': '৭ম',
    'Class 8': '৮ম',
    'Class 9': '৯ম',
    'Class 10': '১০ম',
  };
  return map[className] || resolvePureBangla(className, className);
}

function formatDateParts(dateStr?: string): { day: string; month: string; year: string; full: string } {
  const normalized = toPureEnglishDigits(String(dateStr || '').trim());
  const match = normalized.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (match) {
    const [, y, m, d] = match;
    return { day: d, month: m, year: y, full: `${d}/${m}/${y}` };
  }
  return { day: '', month: '', year: '', full: normalized };
}

function getAchievementLevel(
  pct: number,
  certLang: 'bn' | 'en'
): { gradeLabel: string; levelLabel: string } {
  if (certLang === 'en') {
    if (pct >= 80) return { gradeLabel: 'A+', levelLabel: 'Excellent' };
    if (pct >= 60) return { gradeLabel: 'A / A-', levelLabel: 'Very Good' };
    if (pct >= 40) return { gradeLabel: 'B / C', levelLabel: 'Satisfactory' };
    return { gradeLabel: 'F', levelLabel: 'Needs Improvement' };
  }
  if (pct >= 80) return { gradeLabel: 'ক (A+)', levelLabel: 'অতি উত্তম' };
  if (pct >= 60) return { gradeLabel: 'খ (A)', levelLabel: 'উত্তম' };
  if (pct >= 40) return { gradeLabel: 'গ (B-C)', levelLabel: 'সন্তোষজনক' };
  return { gradeLabel: 'ঘ', levelLabel: 'অগ্রগতি প্রয়োজন' };
}

const DOC_TITLE_BY_LANG: Record<'bn' | 'en', Record<LandscapeCertDocType, string>> = {
  bn: {
    testimonial: 'প্রত্যয়নপত্র',
    bonafide: 'অধ্যয়নরত প্রত্যয়নপত্র',
    character: 'চারিত্রিক সনদপত্র',
    transfer: 'ছাড়পত্র',
  },
  en: {
    testimonial: 'Testimonial Certificate',
    bonafide: 'Bonafide Certificate',
    character: 'Character Certificate',
    transfer: 'Transfer Certificate',
  },
};

const DottedField: React.FC<{
  value?: string;
  minWidth?: number;
  className?: string;
  colorClass?: string;
  borderColor?: string;
  bold?: boolean;
}> = ({
  value,
  minWidth = 90,
  className = '',
  colorClass = 'text-black',
  borderColor = '#334155',
  bold = true,
}) => (
  <span
    className={`inline-flex items-end justify-center px-2 mx-1 leading-[1.3] text-center align-baseline ${
      bold ? 'font-extrabold' : 'font-bold'
    } ${colorClass} ${className}`}
    style={{
      minWidth: `${minWidth}px`,
      borderBottom: `1.5px dotted ${borderColor}`,
    }}
  >
    {value || '\u00A0'}
  </span>
);

export const BengaliProttoyonTemplate: React.FC<BengaliProttoyonTemplateProps> = ({
  docType,
  theme,
  certLang,
  school,
  student,
  scopedStudentId,
  serialNo,
  issueDate,
  qrUrl,
  certSize,
  academicClasses,
  examNameBn,
  examNameEn,
  examId,
  overrides,
}) => {
  const isBn = certLang === 'bn';
  const fmtDigits = (v?: string | number | null) =>
    isBn ? toPureBanglaDigits(v) : toPureEnglishDigits(v);

  const containerRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState<number>(1);

  useEffect(() => {
    const updateScale = () => {
      if (!containerRef.current) return;
      const availableWidth = containerRef.current.clientWidth;
      if (availableWidth > 0) {
        setScale(Math.min(1, availableWidth / BASE_WIDTH));
      }
    };
    updateScale();
    const observer = new ResizeObserver(updateScale);
    if (containerRef.current) observer.observe(containerRef.current);
    window.addEventListener('resize', updateScale);
    return () => {
      observer.disconnect();
      window.removeEventListener('resize', updateScale);
    };
  }, []);

  const staffList = useMemo(() => StorageService.getStaff(), []);
  const classTeacher = useMemo(
    () => resolveClassTeacherSignature(school, student.className, student.section, staffList, ''),
    [school, student.className, student.section, staffList]
  );

  // Pull real exam grade/achievement only when actual marks exist for this student
  const realExamSummary = useMemo(() => {
    const allMarks = StorageService.getMarks().filter((m) => m.studentId === student.id);
    if (allMarks.length === 0) return null;
    const filteredMarks = examId ? allMarks.filter((m) => m.examId === examId) : allMarks;
    const targetMarks = filteredMarks.length > 0 ? filteredMarks : allMarks;
    const subjects = StorageService.getSubjects().filter((s) => s.className === student.className);
    let totalObtained = 0;
    let totalFull = 0;
    targetMarks.forEach((m) => {
      const sub = subjects.find((s) => s.id === m.subjectId || s.nameEn === m.subjectName);
      totalObtained += Number(m.total) || 0;
      totalFull += Number(sub?.fullMarks) || 100;
    });
    if (totalFull <= 0) return null;
    const pct = Math.round((totalObtained / totalFull) * 100);
    return {
      pct,
      ...getAchievementLevel(pct, certLang),
    };
  }, [student.id, student.className, examId, certLang]);

  // Strict single-language field resolution (Bangla mode = 100% Bangla, English mode = 100% English)
  const schoolName = useMemo(() => {
    if (overrides?.schoolName?.trim()) return overrides.schoolName.trim();
    return isBn
      ? resolvePureBangla(school.nameBn, school.nameEn)
      : resolvePureEnglish(school.nameEn, school.nameBn);
  }, [overrides?.schoolName, isBn, school.nameBn, school.nameEn]);

  const schoolAddress = useMemo(() => {
    if (overrides?.schoolAddress?.trim()) return overrides.schoolAddress.trim();
    return isBn
      ? resolvePureBangla(school.addressBn, school.addressEn)
      : resolvePureEnglish(school.addressEn, school.addressBn);
  }, [overrides?.schoolAddress, isBn, school.addressBn, school.addressEn]);

  const principalName = useMemo(() => {
    if (overrides?.principalName?.trim()) return overrides.principalName.trim();
    return isBn
      ? resolvePureBangla(school.principalNameBn, school.principalNameEn)
      : resolvePureEnglish(school.principalNameEn, school.principalNameBn);
  }, [overrides?.principalName, isBn, school.principalNameBn, school.principalNameEn]);

  const classTeacherDisplayName = useMemo(() => {
    if (overrides?.classTeacherName?.trim()) return overrides.classTeacherName.trim();
    if (!classTeacher.name) return '';
    return isBn
      ? resolvePureBangla(classTeacher.name, classTeacher.name)
      : resolvePureEnglish(classTeacher.name, classTeacher.name);
  }, [overrides?.classTeacherName, isBn, classTeacher.name]);

  const studentDisplayName = useMemo(() => {
    if (overrides?.studentName?.trim()) return overrides.studentName.trim();
    return isBn
      ? resolvePureBangla(student.nameBn, student.nameEn)
      : resolvePureEnglish(student.nameEn, student.nameBn);
  }, [overrides?.studentName, isBn, student.nameBn, student.nameEn]);

  const fatherDisplayName = useMemo(() => {
    if (overrides?.fatherName?.trim()) return overrides.fatherName.trim();
    return isBn
      ? resolvePureBangla(student.fatherNameBn, student.fatherNameEn)
      : resolvePureEnglish(student.fatherNameEn, student.fatherNameBn);
  }, [overrides?.fatherName, isBn, student.fatherNameBn, student.fatherNameEn]);

  const motherDisplayName = useMemo(() => {
    if (overrides?.motherName?.trim()) return overrides.motherName.trim();
    return isBn
      ? resolvePureBangla(student.motherNameBn, student.motherNameEn)
      : resolvePureEnglish(student.motherNameEn, student.motherNameBn);
  }, [overrides?.motherName, isBn, student.motherNameBn, student.motherNameEn]);

  const resolvedAddressRaw = useMemo(() => {
    if (overrides?.address?.trim()) return overrides.address.trim();
    const raw = student.presentAddress || student.permanentAddress || '';
    return isBn ? resolvePureBangla(raw, raw) : resolvePureEnglish(raw, raw);
  }, [overrides?.address, isBn, student.presentAddress, student.permanentAddress]);

  const parsedAddress = useMemo(() => parseAddressFields(resolvedAddressRaw), [resolvedAddressRaw]);

  const dobParts = useMemo(() => formatDateParts(student.dob), [student.dob]);
  const issueParts = useMemo(() => formatDateParts(issueDate), [issueDate]);
  const classLabel = useMemo(
    () => getLocalizedClassLabel(student.className, certLang, academicClasses),
    [student.className, certLang, academicClasses]
  );

  const formattedSerial = useMemo(() => {
    const base =
      docType === 'transfer'
        ? serialNo.replace(/^AC/, 'TC')
        : docType === 'character'
        ? serialNo.replace(/^AC/, 'CC')
        : docType === 'bonafide'
        ? serialNo.replace(/^AC/, 'BON')
        : serialNo.replace(/^AC/, 'PR');
    return fmtDigits(base);
  }, [docType, serialNo, isBn]);

  const formattedPhone = fmtDigits(school.phone);
  const formattedEstYear = fmtDigits(school.establishedYear);
  const formattedRoll = fmtDigits(student.roll);
  const formattedSession = fmtDigits(student.session || school.currentSession);
  const formattedDob = fmtDigits(dobParts.full);
  const formattedIssueFull = fmtDigits(issueParts.full);
  const formattedEiin = isBn ? toPureBanglaDigits(school.eiin) : school.eiin;
  const formattedId = isBn ? toPureBanglaDigits(scopedStudentId) : scopedStudentId;

  const activeExamLabel = useMemo(() => {
    if (isBn) {
      return resolvePureBangla(examNameBn || '', examNameEn || '') || 'বার্ষিক';
    }
    return resolvePureEnglish(examNameEn || '', examNameBn || '') || 'Annual';
  }, [isBn, examNameBn, examNameEn]);

  const docTitle = DOC_TITLE_BY_LANG[certLang][docType];

  const isGolden = theme === 'golden_guilloche';
  const isParchment = theme === 'parchment_emerald';

  const bgColor = isGolden ? '#FCF7E3' : isParchment ? '#FAF5E7' : '#FFFFFF';
  const dotColor = isGolden ? '#4A5236' : '#334155';
  const titleAccentColor = isGolden ? '#14532D' : isParchment ? '#0E5A49' : '#0F172A';
  const textColor = isGolden ? '#111827' : '#020617';
  const fontFamily = isBn
    ? "'Noto Serif Bengali', 'Hind Siliguri', 'Noto Sans Bengali', serif"
    : "'Georgia', 'Times New Roman', serif";

  const hasPrincipalSigImg = isValidSignatureSrc(school.principalSignatureUrl);
  const hasTeacherSigImg = isValidSignatureSrc(classTeacher.signatureUrl);

  const renderBorderFrame = () => {
    if (isGolden) {
      return (
        <svg
          className="absolute inset-0 w-full h-full pointer-events-none"
          viewBox={`0 0 ${BASE_WIDTH} ${BASE_HEIGHT}`}
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <defs>
            <pattern id="goldGuillochePattern" width="96" height="48" patternUnits="userSpaceOnUse">
              <path d="M0 24 Q24 4, 48 24 T96 24" fill="none" stroke="#D8C279" strokeWidth="0.7" opacity="0.32" />
              <path d="M0 12 Q24 32, 48 12 T96 12" fill="none" stroke="#D8C279" strokeWidth="0.6" opacity="0.22" />
              <path d="M0 36 Q24 16, 48 36 T96 36" fill="none" stroke="#D8C279" strokeWidth="0.6" opacity="0.22" />
              <circle cx="48" cy="24" r="14" fill="none" stroke="#CBB05B" strokeWidth="0.45" opacity="0.2" />
            </pattern>
            <pattern id="goldLaceH" width="32" height="26" patternUnits="userSpaceOnUse">
              <path d="M0 13 C6 2, 10 2, 16 13 C22 24, 26 24, 32 13" fill="none" stroke="#B8933A" strokeWidth="1.6" />
              <path d="M0 13 C6 24, 10 24, 16 13 C22 2, 26 2, 32 13" fill="none" stroke="#C9A84C" strokeWidth="1.3" />
              <circle cx="16" cy="13" r="3.5" fill="none" stroke="#9F7C2D" strokeWidth="1" />
              <circle cx="0" cy="13" r="2.2" fill="#C9A84C" opacity="0.75" />
            </pattern>
            <pattern id="goldLaceV" width="26" height="32" patternUnits="userSpaceOnUse">
              <path d="M13 0 C2 6, 2 10, 13 16 C24 22, 24 26, 13 32" fill="none" stroke="#B8933A" strokeWidth="1.6" />
              <path d="M13 0 C24 6, 24 10, 13 16 C2 22, 2 26, 13 32" fill="none" stroke="#C9A84C" strokeWidth="1.3" />
              <circle cx="13" cy="16" r="3.5" fill="none" stroke="#9F7C2D" strokeWidth="1" />
              <circle cx="13" cy="0" r="2.2" fill="#C9A84C" opacity="0.75" />
            </pattern>
          </defs>
          <rect x="0" y="0" width={BASE_WIDTH} height={BASE_HEIGHT} fill="url(#goldGuillochePattern)" />
          <rect x="10" y="10" width={BASE_WIDTH - 20} height="26" fill="url(#goldLaceH)" />
          <rect x="10" y={BASE_HEIGHT - 36} width={BASE_WIDTH - 20} height="26" fill="url(#goldLaceH)" />
          <rect x="10" y="34" width="26" height={BASE_HEIGHT - 68} fill="url(#goldLaceV)" />
          <rect x={BASE_WIDTH - 36} y="34" width="26" height={BASE_HEIGHT - 68} fill="url(#goldLaceV)" />
          <rect x="38" y="38" width={BASE_WIDTH - 76} height={BASE_HEIGHT - 76} fill="none" stroke="#A5984C" strokeWidth="5" />
          <rect x="45" y="45" width={BASE_WIDTH - 90} height={BASE_HEIGHT - 90} fill="none" stroke="#CBB66C" strokeWidth="1.2" />
        </svg>
      );
    }

    const borderStroke = isParchment ? '#57534E' : '#334155';
    const borderSoft = isParchment ? '#A8A29E' : '#64748B';
    return (
      <svg
        className="absolute inset-0 w-full h-full pointer-events-none"
        viewBox={`0 0 ${BASE_WIDTH} ${BASE_HEIGHT}`}
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          {isParchment && (
            <pattern id="parchmentWavePattern" width="80" height="40" patternUnits="userSpaceOnUse">
              <path d="M0 20 Q20 6, 40 20 T80 20" fill="none" stroke="#D6C79C" strokeWidth="0.65" opacity="0.34" />
              <path d="M0 0 Q20 14, 40 0 T80 0" fill="none" stroke="#D6C79C" strokeWidth="0.5" opacity="0.22" />
            </pattern>
          )}
          <pattern id={`latticeH_${theme}`} width="20" height="18" patternUnits="userSpaceOnUse">
            <polygon points="10,2 18,9 10,16 2,9" fill="none" stroke={borderStroke} strokeWidth="1.2" />
            <polygon points="10,5.5 14,9 10,12.5 6,9" fill="none" stroke={borderSoft} strokeWidth="0.85" />
            <line x1="0" y1="9" x2="2" y2="9" stroke={borderStroke} strokeWidth="1" />
            <line x1="18" y1="9" x2="20" y2="9" stroke={borderStroke} strokeWidth="1" />
          </pattern>
          <pattern id={`latticeV_${theme}`} width="18" height="20" patternUnits="userSpaceOnUse">
            <polygon points="9,2 16,10 9,18 2,10" fill="none" stroke={borderStroke} strokeWidth="1.2" />
            <polygon points="9,6 12.5,10 9,14 5.5,10" fill="none" stroke={borderSoft} strokeWidth="0.85" />
            <line x1="9" y1="0" x2="9" y2="2" stroke={borderStroke} strokeWidth="1" />
            <line x1="9" y1="18" x2="9" y2="20" stroke={borderStroke} strokeWidth="1" />
          </pattern>
        </defs>
        {isParchment && (
          <rect x="0" y="0" width={BASE_WIDTH} height={BASE_HEIGHT} fill="url(#parchmentWavePattern)" />
        )}
        <rect x="10" y="10" width={BASE_WIDTH - 20} height={BASE_HEIGHT - 20} fill="none" stroke={borderStroke} strokeWidth="2" />
        <rect x="13" y="13" width={BASE_WIDTH - 26} height="18" fill={`url(#latticeH_${theme})`} />
        <rect x="13" y={BASE_HEIGHT - 31} width={BASE_WIDTH - 26} height="18" fill={`url(#latticeH_${theme})`} />
        <rect x="13" y="31" width="18" height={BASE_HEIGHT - 62} fill={`url(#latticeV_${theme})`} />
        <rect x={BASE_WIDTH - 31} y="31" width="18" height={BASE_HEIGHT - 62} fill={`url(#latticeV_${theme})`} />
        {[
          [13, 13],
          [BASE_WIDTH - 31, 13],
          [13, BASE_HEIGHT - 31],
          [BASE_WIDTH - 31, BASE_HEIGHT - 31],
        ].map(([cx, cy], idx) => (
          <g key={idx}>
            <rect x={cx} y={cy} width="18" height="18" fill={bgColor} stroke={borderStroke} strokeWidth="1.2" />
            <polygon
              points={`${cx + 9},${cy + 3} ${cx + 15},${cy + 9} ${cx + 9},${cy + 15} ${cx + 3},${cy + 9}`}
              fill={isParchment ? '#0E5A49' : borderStroke}
            />
          </g>
        ))}
        <rect x="32" y="32" width={BASE_WIDTH - 64} height={BASE_HEIGHT - 64} fill="none" stroke={borderStroke} strokeWidth="1.6" />
        <rect x="36" y="36" width={BASE_WIDTH - 72} height={BASE_HEIGHT - 72} fill="none" stroke={borderSoft} strokeWidth="0.9" />
      </svg>
    );
  };

  const renderGradingMiniTable = () => (
    <table
      className="border-collapse text-[9.5px] leading-tight shrink-0"
      style={{
        borderColor: isParchment ? '#57534E' : '#334155',
        backgroundColor: isParchment ? 'rgba(255,252,244,0.88)' : '#FFFFFF',
      }}
    >
      <thead>
        <tr style={{ backgroundColor: isParchment ? '#EAE3CF' : '#F1F5F9' }}>
          <th className="border border-slate-700 px-1.5 py-0.5 font-extrabold text-black">
            {isBn ? 'নম্বর' : 'Marks'}
          </th>
          <th className="border border-slate-700 px-1.5 py-0.5 font-extrabold text-black">
            {isBn ? 'গ্রেড' : 'Grade'}
          </th>
          <th className="border border-slate-700 px-2 py-0.5 font-extrabold text-black">
            {isBn ? 'শিখনের মাত্রা' : 'Achievement'}
          </th>
        </tr>
      </thead>
      <tbody className="text-center text-slate-950 font-bold">
        {isBn ? (
          <>
            <tr>
              <td className="border border-slate-500 px-1.5 py-0.5 whitespace-nowrap">৮০% – ১০০%</td>
              <td className="border border-slate-500 px-1.5 py-0.5">ক</td>
              <td className="border border-slate-500 px-2 py-0.5">অতি উত্তম</td>
            </tr>
            <tr>
              <td className="border border-slate-500 px-1.5 py-0.5 whitespace-nowrap">৬০% – ৭৯%</td>
              <td className="border border-slate-500 px-1.5 py-0.5">খ</td>
              <td className="border border-slate-500 px-2 py-0.5">উত্তম</td>
            </tr>
            <tr>
              <td className="border border-slate-500 px-1.5 py-0.5 whitespace-nowrap">৪০% – ৫৯%</td>
              <td className="border border-slate-500 px-1.5 py-0.5">গ</td>
              <td className="border border-slate-500 px-2 py-0.5">সন্তোষজনক</td>
            </tr>
            <tr>
              <td className="border border-slate-500 px-1.5 py-0.5 whitespace-nowrap">৪০% এর কম</td>
              <td className="border border-slate-500 px-1.5 py-0.5">ঘ</td>
              <td className="border border-slate-500 px-2 py-0.5">অগ্রগতি প্রয়োজন</td>
            </tr>
          </>
        ) : (
          <>
            <tr>
              <td className="border border-slate-500 px-1.5 py-0.5 tabular-nums whitespace-nowrap">80% – 100%</td>
              <td className="border border-slate-500 px-1.5 py-0.5">A+</td>
              <td className="border border-slate-500 px-2 py-0.5">Excellent</td>
            </tr>
            <tr>
              <td className="border border-slate-500 px-1.5 py-0.5 tabular-nums whitespace-nowrap">60% – 79%</td>
              <td className="border border-slate-500 px-1.5 py-0.5">A / A-</td>
              <td className="border border-slate-500 px-2 py-0.5">Very Good</td>
            </tr>
            <tr>
              <td className="border border-slate-500 px-1.5 py-0.5 tabular-nums whitespace-nowrap">40% – 59%</td>
              <td className="border border-slate-500 px-1.5 py-0.5">B / C</td>
              <td className="border border-slate-500 px-2 py-0.5">Satisfactory</td>
            </tr>
            <tr>
              <td className="border border-slate-500 px-1.5 py-0.5 tabular-nums whitespace-nowrap">Below 40%</td>
              <td className="border border-slate-500 px-1.5 py-0.5">F</td>
              <td className="border border-slate-500 px-2 py-0.5">Needs Work</td>
            </tr>
          </>
        )}
      </tbody>
    </table>
  );

  const renderTitleBanner = () => {
    if (isGolden) {
      return (
        <div className="relative inline-flex items-center justify-center px-14 py-1.5 mt-1">
          <svg
            viewBox="0 0 360 44"
            className="absolute inset-0 w-full h-full pointer-events-none"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <path
              d="M12 6 C40 2, 120 5, 180 4 C240 3, 320 2, 348 7 L356 14 L344 21 L354 30 L345 38 C300 41, 210 39, 180 40 C130 41, 50 40, 14 37 L4 29 L16 21 L6 13 Z"
              fill="#1E6B52"
            />
          </svg>
          <span className="relative z-10 text-[20px] font-extrabold text-white tracking-wide leading-none whitespace-nowrap">
            {docTitle}
          </span>
        </div>
      );
    }

    if (isParchment) {
      return (
        <div className="relative inline-flex items-center justify-center px-14 py-1.5">
          <svg
            viewBox="0 0 340 46"
            className="absolute inset-0 w-full h-full pointer-events-none"
            preserveAspectRatio="none"
            aria-hidden="true"
          >
            <polygon points="24,3 316,3 336,23 316,43 24,43 4,23" fill="#0E5A49" />
            <polygon
              points="28,7 312,7 328,23 312,39 28,39 12,23"
              fill="none"
              stroke="#E7D8B1"
              strokeWidth="1"
              opacity="0.7"
            />
          </svg>
          <span className="relative z-10 text-[20px] font-extrabold text-white tracking-wide leading-none whitespace-nowrap">
            {docTitle}
          </span>
        </div>
      );
    }

    return (
      <div className="inline-flex items-center gap-3">
        <span className="text-slate-900 text-sm" aria-hidden="true">◆</span>
        <div
          className="px-14 py-1.5 rounded-full bg-white"
          style={{
            border: '2px solid #0F172A',
            boxShadow: 'inset 0 0 0 2px #FFFFFF, inset 0 0 0 3px #334155',
          }}
        >
          <span className="text-[20px] font-extrabold text-slate-950 tracking-wide leading-none whitespace-nowrap">
            {docTitle}
          </span>
        </div>
        <span className="text-slate-900 text-sm" aria-hidden="true">◆</span>
      </div>
    );
  };

  const renderAddressLine = () => {
    if (isBn) {
      if (parsedAddress.isStructured) {
        return (
          <div className="flex flex-wrap items-baseline">
            <span>গ্রাম :</span>
            <DottedField value={parsedAddress.village} minWidth={140} borderColor={dotColor} />
            <span>ডাকঘর :</span>
            <DottedField value={parsedAddress.postOffice} minWidth={125} borderColor={dotColor} />
            <span>উপজেলা :</span>
            <DottedField value={parsedAddress.upazila} minWidth={120} borderColor={dotColor} />
            <span>জেলা :</span>
            <DottedField value={parsedAddress.district} minWidth={110} borderColor={dotColor} />
            <span>, বাংলাদেশ।</span>
          </div>
        );
      }
      return (
        <div className="flex flex-wrap items-baseline">
          <span>ঠিকানা :</span>
          <DottedField value={parsedAddress.raw} minWidth={540} borderColor={dotColor} className="flex-1" />
          <span>, বাংলাদেশ।</span>
        </div>
      );
    }

    if (parsedAddress.isStructured) {
      return (
        <div className="flex flex-wrap items-baseline">
          <span>Village:</span>
          <DottedField value={parsedAddress.village} minWidth={135} borderColor={dotColor} />
          <span>P.O.:</span>
          <DottedField value={parsedAddress.postOffice} minWidth={120} borderColor={dotColor} />
          <span>Upazila:</span>
          <DottedField value={parsedAddress.upazila} minWidth={115} borderColor={dotColor} />
          <span>District:</span>
          <DottedField value={parsedAddress.district} minWidth={105} borderColor={dotColor} />
          <span>, Bangladesh.</span>
        </div>
      );
    }
    return (
      <div className="flex flex-wrap items-baseline">
        <span>Address:</span>
        <DottedField value={parsedAddress.raw} minWidth={520} borderColor={dotColor} className="flex-1" />
        <span>, Bangladesh.</span>
      </div>
    );
  };

  const renderBodyParagraphs = () => {
    const resolvedGrade = realExamSummary?.gradeLabel || '';
    const resolvedLevel = realExamSummary?.levelLabel || '';
    const proseClass = isBn
      ? 'space-y-3 text-[16.5px] leading-[1.82] font-semibold'
      : 'space-y-3 text-[15.5px] leading-[1.8] font-semibold';

    if (!isBn) {
      // 100% Pure English body prose
      if (docType === 'bonafide') {
        return (
          <div className={proseClass} style={{ color: textColor }}>
            <div className="flex flex-wrap items-baseline">
              <span>This is to certify that</span>
              <DottedField value={studentDisplayName} minWidth={480} borderColor={dotColor} className="text-[17.5px] flex-1" />
              <span>,</span>
            </div>
            <div className="flex flex-wrap items-baseline">
              <span>Son/Daughter of</span>
              <DottedField value={fatherDisplayName} minWidth={270} borderColor={dotColor} />
              <span className="ml-1">and</span>
              <DottedField value={motherDisplayName} minWidth={270} borderColor={dotColor} className="flex-1" />
            </div>
            {renderAddressLine()}
            <div className="flex flex-wrap items-baseline">
              <span>Date of Birth:</span>
              <DottedField value={formattedDob} minWidth={145} borderColor={dotColor} className="tabular-nums" />
              <span>Roll No:</span>
              <DottedField value={formattedRoll} minWidth={70} borderColor={dotColor} className="tabular-nums" />
              <span>. He/She is a regular and bonafide student of Class</span>
              <DottedField value={classLabel} minWidth={70} borderColor={dotColor} />
            </div>
            <div className="flex flex-wrap items-baseline">
              <span>for the academic session</span>
              <DottedField value={formattedSession} minWidth={85} borderColor={dotColor} className="tabular-nums" />
              <span>(Student ID:</span>
              <DottedField value={formattedId} minWidth={170} borderColor={dotColor} className="tabular-nums text-[14px]" />
              <span>). His/Her moral character is good.</span>
            </div>
          </div>
        );
      }

      if (docType === 'character') {
        return (
          <div className={proseClass} style={{ color: textColor }}>
            <div className="flex flex-wrap items-baseline">
              <span>This is to certify that</span>
              <DottedField value={studentDisplayName} minWidth={480} borderColor={dotColor} className="text-[17.5px] flex-1" />
              <span>,</span>
            </div>
            <div className="flex flex-wrap items-baseline">
              <span>Son/Daughter of</span>
              <DottedField value={fatherDisplayName} minWidth={270} borderColor={dotColor} />
              <span className="ml-1">and</span>
              <DottedField value={motherDisplayName} minWidth={270} borderColor={dotColor} className="flex-1" />
            </div>
            {renderAddressLine()}
            <div className="flex flex-wrap items-baseline">
              <span>Date of Birth:</span>
              <DottedField value={formattedDob} minWidth={145} borderColor={dotColor} className="tabular-nums" />
              <span>Roll No:</span>
              <DottedField value={formattedRoll} minWidth={70} borderColor={dotColor} className="tabular-nums" />
              <span>, studied in Class</span>
              <DottedField value={classLabel} minWidth={70} borderColor={dotColor} />
              <span>during session</span>
              <DottedField value={formattedSession} minWidth={85} borderColor={dotColor} className="tabular-nums" />
              <span>.</span>
            </div>
            <div className="flex flex-wrap items-baseline">
              <span>To the best of my knowledge, he/she bears a</span>
              <DottedField value="Good Moral" minWidth={130} borderColor={dotColor} />
              <span>character and was never involved in any subversive activity.</span>
            </div>
          </div>
        );
      }

      if (docType === 'transfer') {
        return (
          <div className={proseClass} style={{ color: textColor }}>
            <div className="flex flex-wrap items-baseline">
              <span>This is to certify that</span>
              <DottedField value={studentDisplayName} minWidth={480} borderColor={dotColor} className="text-[17.5px] flex-1" />
              <span>,</span>
            </div>
            <div className="flex flex-wrap items-baseline">
              <span>Son/Daughter of</span>
              <DottedField value={fatherDisplayName} minWidth={270} borderColor={dotColor} />
              <span className="ml-1">and</span>
              <DottedField value={motherDisplayName} minWidth={270} borderColor={dotColor} className="flex-1" />
            </div>
            {renderAddressLine()}
            <div className="flex flex-wrap items-baseline">
              <span>Date of Birth:</span>
              <DottedField value={formattedDob} minWidth={145} borderColor={dotColor} className="tabular-nums" />
              <span>Roll No:</span>
              <DottedField value={formattedRoll} minWidth={70} borderColor={dotColor} className="tabular-nums" />
              <span>, was a student of Class</span>
              <DottedField value={classLabel} minWidth={70} borderColor={dotColor} />
              <span>in session</span>
              <DottedField value={formattedSession} minWidth={85} borderColor={dotColor} className="tabular-nums" />
              <span>.</span>
            </div>
            <div className="flex flex-wrap items-baseline">
              <span>This Transfer Certificate is issued upon guardian&apos;s request. All institutional dues are</span>
              <DottedField value="Cleared" minWidth={110} borderColor={dotColor} />
              <span>.</span>
            </div>
          </div>
        );
      }

      // English Testimonial
      return (
        <div className={proseClass} style={{ color: textColor }}>
          <div className="flex flex-wrap items-baseline">
            <span>This is to certify that</span>
            <DottedField value={studentDisplayName} minWidth={480} borderColor={dotColor} className="text-[17.5px] flex-1" />
            <span>,</span>
          </div>
          <div className="flex flex-wrap items-baseline">
            <span>Son/Daughter of</span>
            <DottedField value={fatherDisplayName} minWidth={270} borderColor={dotColor} />
            <span className="ml-1">and</span>
            <DottedField value={motherDisplayName} minWidth={270} borderColor={dotColor} className="flex-1" />
          </div>
          {renderAddressLine()}
          <div className="flex flex-wrap items-baseline">
            <span>Date of Birth:</span>
            <DottedField value={formattedDob} minWidth={145} borderColor={dotColor} className="tabular-nums" />
            <span>Roll No:</span>
            <DottedField value={formattedRoll} minWidth={70} borderColor={dotColor} className="tabular-nums" />
            <span>. He/She studied in Class</span>
            <DottedField value={classLabel} minWidth={70} borderColor={dotColor} />
            <span>in session</span>
            <DottedField value={formattedSession} minWidth={85} borderColor={dotColor} className="tabular-nums" />
          </div>
          <div className="flex flex-wrap items-baseline">
            <span>and appeared in the</span>
            <DottedField value={activeExamLabel} minWidth={135} borderColor={dotColor} />
            <span>examination securing Grade</span>
            <DottedField value={resolvedGrade} minWidth={90} borderColor={dotColor} />
            <span>(</span>
            <DottedField value={resolvedLevel} minWidth={130} borderColor={dotColor} />
            <span>).</span>
          </div>
        </div>
      );
    }

    // 100% Pure Bangla body prose
    if (docType === 'bonafide') {
      return (
        <div className={proseClass} style={{ color: textColor }}>
          <div className="flex flex-wrap items-baseline">
            <span>এই মর্মে প্রত্যয়ন করা যাচ্ছে যে, নাম :</span>
            <DottedField value={studentDisplayName} minWidth={470} borderColor={dotColor} className="text-[18px] flex-1" />
            <span>,</span>
          </div>
          <div className="flex flex-wrap items-baseline">
            <span>পিতা :</span>
            <DottedField value={fatherDisplayName} minWidth={310} borderColor={dotColor} />
            <span className="ml-2">মাতা :</span>
            <DottedField value={motherDisplayName} minWidth={310} borderColor={dotColor} className="flex-1" />
          </div>
          {renderAddressLine()}
          <div className="flex flex-wrap items-baseline">
            <span>তার জন্ম তারিখ :</span>
            <DottedField value={formattedDob} minWidth={145} borderColor={dotColor} />
            <span>রোল নম্বর :</span>
            <DottedField value={formattedRoll} minWidth={75} borderColor={dotColor} />
            <span>। সে এই প্রতিষ্ঠানে</span>
            <DottedField value={formattedSession} minWidth={80} borderColor={dotColor} />
            <span>শিক্ষাবর্ষে</span>
            <DottedField value={classLabel} minWidth={75} borderColor={dotColor} />
            <span>শ্রেণিতে</span>
          </div>
          <div className="flex flex-wrap items-baseline">
            <span>(আইডি:</span>
            <DottedField value={formattedId} minWidth={175} borderColor={dotColor} className="text-[14.5px]" />
            <span>) নিয়মিত শিক্ষার্থী হিসেবে অধ্যয়নরত আছে। আমার জানামতে তার স্বভাব ও চরিত্র অত্যন্ত উত্তম।</span>
          </div>
        </div>
      );
    }

    if (docType === 'character') {
      return (
        <div className={proseClass} style={{ color: textColor }}>
          <div className="flex flex-wrap items-baseline">
            <span>এই মর্মে প্রত্যয়ন করা যাচ্ছে যে, নাম :</span>
            <DottedField value={studentDisplayName} minWidth={470} borderColor={dotColor} className="text-[18px] flex-1" />
            <span>,</span>
          </div>
          <div className="flex flex-wrap items-baseline">
            <span>পিতা :</span>
            <DottedField value={fatherDisplayName} minWidth={310} borderColor={dotColor} />
            <span className="ml-2">মাতা :</span>
            <DottedField value={motherDisplayName} minWidth={310} borderColor={dotColor} className="flex-1" />
          </div>
          {renderAddressLine()}
          <div className="flex flex-wrap items-baseline">
            <span>তার জন্ম তারিখ :</span>
            <DottedField value={formattedDob} minWidth={145} borderColor={dotColor} />
            <span>রোল নম্বর :</span>
            <DottedField value={formattedRoll} minWidth={75} borderColor={dotColor} />
            <span>। সে এই প্রতিষ্ঠানে</span>
            <DottedField value={formattedSession} minWidth={80} borderColor={dotColor} />
            <span>শিক্ষাবর্ষে</span>
            <DottedField value={classLabel} minWidth={75} borderColor={dotColor} />
            <span>শ্রেণিতে</span>
          </div>
          <div className="flex flex-wrap items-baseline">
            <span>অধ্যয়নকালে অত্যন্ত বিনয়ী ও নিয়মানুবর্তী ছিল। আমার জানামতে তার স্বভাব ও চরিত্র</span>
            <DottedField value="অত্যন্ত উত্তম" minWidth={125} borderColor={dotColor} />
            <span>।</span>
          </div>
        </div>
      );
    }

    if (docType === 'transfer') {
      return (
        <div className={proseClass} style={{ color: textColor }}>
          <div className="flex flex-wrap items-baseline">
            <span>এই মর্মে ছাড়পত্র প্রদান করা যাচ্ছে যে, নাম :</span>
            <DottedField value={studentDisplayName} minWidth={430} borderColor={dotColor} className="text-[18px] flex-1" />
            <span>,</span>
          </div>
          <div className="flex flex-wrap items-baseline">
            <span>পিতা :</span>
            <DottedField value={fatherDisplayName} minWidth={310} borderColor={dotColor} />
            <span className="ml-2">মাতা :</span>
            <DottedField value={motherDisplayName} minWidth={310} borderColor={dotColor} className="flex-1" />
          </div>
          {renderAddressLine()}
          <div className="flex flex-wrap items-baseline">
            <span>তার জন্ম তারিখ :</span>
            <DottedField value={formattedDob} minWidth={145} borderColor={dotColor} />
            <span>রোল নং :</span>
            <DottedField value={formattedRoll} minWidth={70} borderColor={dotColor} />
            <span>। সে এই প্রতিষ্ঠানে</span>
            <DottedField value={formattedSession} minWidth={80} borderColor={dotColor} />
            <span>শিক্ষাবর্ষে</span>
            <DottedField value={classLabel} minWidth={75} borderColor={dotColor} />
            <span>শ্রেণিতে অধ্যয়নরত ছিল।</span>
          </div>
          <div className="flex flex-wrap items-baseline">
            <span>অভিভাবকের আবেদনক্রমে তাকে ছাড়পত্র দেওয়া হলো। প্রতিষ্ঠানের সকল পাওনা</span>
            <DottedField value="পরিশোধিত" minWidth={115} borderColor={dotColor} />
            <span>এবং তার চরিত্র সন্তোষজনক।</span>
          </div>
        </div>
      );
    }

    if (isGolden) {
      return (
        <div className="space-y-3 text-[17px] leading-[1.9] font-semibold" style={{ color: textColor }}>
          <div className="flex flex-wrap items-baseline">
            <span>এই মর্মে প্রত্যয়ন করা যাইতেছে যে, নাম :</span>
            <DottedField value={studentDisplayName} minWidth={460} borderColor={dotColor} className="text-[18px] flex-1" />
          </div>
          <div className="flex flex-wrap items-baseline">
            <span>পিতা :</span>
            <DottedField value={fatherDisplayName} minWidth={310} borderColor={dotColor} />
            <span className="ml-2">মাতা :</span>
            <DottedField value={motherDisplayName} minWidth={310} borderColor={dotColor} className="flex-1" />
          </div>
          {renderAddressLine()}
          <div className="flex flex-wrap items-baseline">
            <span>জন্ম তারিখ :</span>
            <DottedField value={formattedDob} minWidth={165} borderColor={dotColor} />
            <span>রোল নং</span>
            <DottedField value={formattedRoll} minWidth={85} borderColor={dotColor} />
            <span>এই বিদ্যালয়ে</span>
            <DottedField value={formattedSession} minWidth={85} borderColor={dotColor} />
            <span>শিক্ষাবর্ষে</span>
            <DottedField value={classLabel} minWidth={75} borderColor={dotColor} />
            <span>শ্রেণিতে</span>
          </div>
          <div className="flex flex-wrap items-baseline">
            <span>অধ্যয়ন করেছে। তার শিখন মূল্যায়ন</span>
            <DottedField value={resolvedLevel || 'সন্তোষজনক'} minWidth={155} borderColor={dotColor} />
            <span>। সে পরবর্তী শ্রেণিতে উন্নীত হওয়ার যোগ্য।</span>
          </div>
        </div>
      );
    }

    return (
      <div className={proseClass} style={{ color: textColor }}>
        <div className="flex flex-wrap items-baseline">
          <span>এই মর্মে প্রত্যয়ন করা যাচ্ছে যে, নাম :</span>
          <DottedField value={studentDisplayName} minWidth={470} borderColor={dotColor} className="text-[18px] flex-1" />
          <span>,</span>
        </div>
        <div className="flex flex-wrap items-baseline">
          <span>পিতা :</span>
          <DottedField value={fatherDisplayName} minWidth={310} borderColor={dotColor} />
          <span className="ml-2">মাতা :</span>
          <DottedField value={motherDisplayName} minWidth={310} borderColor={dotColor} className="flex-1" />
        </div>
        {renderAddressLine()}
        <div className="flex flex-wrap items-baseline">
          <span>তার জন্ম তারিখ :</span>
          <DottedField value={formattedDob} minWidth={145} borderColor={dotColor} />
          <span>রোল নম্বর :</span>
          <DottedField value={formattedRoll} minWidth={75} borderColor={dotColor} />
          <span>। সে এই বিদ্যালয়ে</span>
          <DottedField value={formattedSession} minWidth={80} borderColor={dotColor} />
          <span>শিক্ষাবর্ষে</span>
          <DottedField value={classLabel} minWidth={75} borderColor={dotColor} />
          <span>শ্রেণিতে</span>
        </div>
        <div className="flex flex-wrap items-baseline">
          <DottedField value={activeExamLabel} minWidth={135} borderColor={dotColor} />
          <span>পরীক্ষায় অংশগ্রহণ করে</span>
          <DottedField value={resolvedGrade} minWidth={100} borderColor={dotColor} />
          <span>গ্রেড অর্জন করেছে। তার শিখনের অর্জিত মাত্রা</span>
          <DottedField value={resolvedLevel} minWidth={145} borderColor={dotColor} />
          <span>।</span>
        </div>
      </div>
    );
  };

  return (
    <div ref={containerRef} className="w-full flex justify-center print:block">
      <div
        className="landscape-cert-3x2-outer relative"
        style={{
          width: `${BASE_WIDTH * scale}px`,
          height: `${BASE_HEIGHT * scale}px`,
        }}
      >
        <div
          data-cert-size={certSize}
          data-cert-design={`bd_prottoyon_${theme}_${docType}_${certLang}`}
          className="landscape-cert-3x2 relative overflow-hidden shadow-2xl select-none flex flex-col justify-between"
          style={{
            width: `${BASE_WIDTH}px`,
            height: `${BASE_HEIGHT}px`,
            transform: `scale(${scale})`,
            transformOrigin: 'top left',
            backgroundColor: bgColor,
            fontFamily,
            padding: isGolden ? '56px 66px 60px 66px' : '48px 56px 56px 56px',
            boxSizing: 'border-box',
          }}
        >
          {/* Ornate Border & Paper Texture */}
          {renderBorderFrame()}

          {/* Subtle center watermark using the real school logo */}
          <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
            <img
              src={school.logoUrl || DEFAULT_SCHOOL_LOGO}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="w-[280px] h-[280px] object-contain"
              style={{ opacity: isGolden ? 0.045 : 0.055 }}
            />
          </div>

          {/* HEADER */}
          <div className="relative z-10">
            {isGolden ? (
              <div className="flex items-start justify-between gap-4">
                <div className="w-[88px] flex flex-col items-center shrink-0 pt-1">
                  <div className="w-[80px] h-[80px] rounded-full bg-white border-2 border-[#B8933A] p-1 shadow-xs flex items-center justify-center overflow-hidden">
                    <img
                      src={school.logoUrl || DEFAULT_SCHOOL_LOGO}
                      alt={schoolName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  </div>
                </div>

                <div className="flex-1 text-center pt-0.5">
                  <div className="text-[11.5px] font-bold text-[#7C2D12] tracking-wide mb-0.5">
                    {school.eiin ? `${isBn ? 'ইআইআইএন' : 'EIIN'}: ${formattedEiin}` : ''}
                    {school.eiin && school.establishedYear ? '  ·  ' : ''}
                    {school.establishedYear ? `${isBn ? 'স্থাপিত' : 'Est.'}: ${formattedEstYear}` : ''}
                  </div>
                  <h1
                    className={`${isBn ? 'text-[33px]' : 'text-[28px]'} font-extrabold leading-tight tracking-tight`}
                    style={{ color: titleAccentColor }}
                  >
                    {schoolName}
                  </h1>
                  <p className="text-[13.5px] font-bold text-slate-900 mt-0.5">{schoolAddress}</p>
                  <div className="mt-1.5 flex justify-center">{renderTitleBanner()}</div>
                </div>

                <div className="w-[88px] flex flex-col items-center justify-start shrink-0 pt-1.5">
                  {qrUrl ? (
                    <div className="bg-white p-1 border border-[#B8933A] rounded-md shadow-2xs">
                      <img src={qrUrl} alt="Verification QR" className="w-[58px] h-[58px] object-contain" />
                      <div className="text-[7px] font-extrabold text-center text-[#14532D] tracking-wide mt-0.5 leading-none">
                        {isBn ? 'যাচাই করুন' : 'VERIFY'}
                      </div>
                    </div>
                  ) : (
                    <div className="w-[68px]" />
                  )}
                </div>
              </div>
            ) : (
              <div className="flex items-start justify-between gap-4">
                <div className="w-[92px] shrink-0 pt-0.5">
                  <div className="w-[78px] h-[78px] rounded-full bg-white border-2 border-slate-300 p-1 flex items-center justify-center overflow-hidden shadow-2xs">
                    <img
                      src={school.logoUrl || DEFAULT_SCHOOL_LOGO}
                      alt={schoolName}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain"
                    />
                  </div>
                </div>

                <div className="flex-1 text-center pt-0.5">
                  <div className="text-[11.5px] font-bold text-slate-800 leading-snug">
                    {school.eiin ? `${isBn ? 'ইআইআইএন' : 'EIIN'}: ${formattedEiin}` : ''}
                    {school.eiin && school.establishedYear ? '  ·  ' : ''}
                    {school.establishedYear ? `${isBn ? 'স্থাপিত' : 'Est.'}: ${formattedEstYear}` : ''}
                  </div>
                  <h1
                    className={`${isBn ? 'text-[29px]' : 'text-[25px]'} font-extrabold leading-tight tracking-tight mt-0.5`}
                    style={{ color: isParchment ? '#0E5A49' : '#020617' }}
                  >
                    {schoolName}
                  </h1>
                  <p className="text-[12.5px] font-bold text-slate-900 mt-0.5">{schoolAddress}</p>
                  {school.phone && (
                    <p className="text-[11px] font-bold text-slate-800 mt-0.5">
                      {isBn ? 'মোবাইল' : 'Phone'}: {formattedPhone}
                    </p>
                  )}
                </div>

                <div className="shrink-0 pt-0.5">{renderGradingMiniTable()}</div>
              </div>
            )}

            {/* Serial / Date Row */}
            {isGolden ? (
              <div className="flex items-center justify-between mt-2.5 mb-1.5 text-[14.5px] font-bold text-slate-950">
                <div className="flex items-baseline">
                  <span>{isBn ? 'ক্রমিক নং-' : 'Serial No:'}</span>
                  <DottedField value={formattedSerial} minWidth={125} borderColor={dotColor} className="text-[13.5px]" />
                </div>
                <div className="flex items-baseline">
                  <span>{isBn ? 'তারিখঃ' : 'Date:'}</span>
                  <DottedField value={formattedIssueFull} minWidth={118} borderColor={dotColor} className="text-[13.5px]" />
                </div>
              </div>
            ) : (
              <>
                <div
                  className="flex items-center justify-between mt-2.5 pt-2 text-[13.5px] font-extrabold text-slate-950"
                  style={{ borderTop: `1px solid ${isParchment ? '#C7BFA7' : '#CBD5E1'}` }}
                >
                  <div className="flex items-center gap-2">
                    <span>{isBn ? 'সিরিয়াল নং-' : 'Serial No:'}</span>
                    <span className="px-3.5 py-0.5 rounded-md border border-slate-800 bg-white text-black text-[13px] font-extrabold min-w-[112px] text-center">
                      {formattedSerial}
                    </span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span>{isBn ? 'তারিখ:' : 'Date:'}</span>
                    <span className="w-[36px] py-0.5 rounded-md border border-slate-800 bg-white text-black text-[13px] font-extrabold text-center">
                      {fmtDigits(issueParts.day) || '--'}
                    </span>
                    <span className="w-[36px] py-0.5 rounded-md border border-slate-800 bg-white text-black text-[13px] font-extrabold text-center">
                      {fmtDigits(issueParts.month) || '--'}
                    </span>
                    <span className="w-[58px] py-0.5 rounded-md border border-slate-800 bg-white text-black text-[13px] font-extrabold text-center">
                      {fmtDigits(issueParts.year) || '----'}
                    </span>
                  </div>
                </div>

                <div className="flex justify-center mt-3 mb-1.5">{renderTitleBanner()}</div>
              </>
            )}
          </div>

          {/* BODY PROSE */}
          <div className="relative z-10 flex-1 flex flex-col justify-center px-2 py-1">
            {renderBodyParagraphs()}

            <p
              className="text-center text-[16.5px] font-extrabold mt-4 tracking-wide"
              style={{ color: isParchment || isGolden ? '#0E5A49' : '#0F172A' }}
            >
              {isBn
                ? 'আমি তার সর্বাঙ্গীণ সাফল্য কামনা করি।'
                : 'I wish him/her every success in life.'}
            </p>
          </div>

          {/* FOOTER SIGNATURES & SEAL — safely padded inside the inner border */}
          <div className="relative z-10 grid grid-cols-[1fr_auto_1fr] items-end gap-6 pt-2">
            {/* Left: Class Teacher */}
            <div className="flex flex-col items-start">
              <div className="w-[210px] text-center">
                {hasTeacherSigImg ? (
                  <ClassTeacherSignatureDisplay
                    school={school}
                    className={student.className}
                    section={student.section}
                    staffList={staffList}
                    fallbackText=""
                    heightClass="h-9"
                  />
                ) : (
                  <div className="h-9 flex items-end justify-center pb-0.5 font-serif italic font-extrabold text-[14.5px] text-black truncate">
                    {classTeacherDisplayName}
                  </div>
                )}
                <div
                  className="pt-1 leading-tight"
                  style={{
                    borderTop: `1.5px dotted ${dotColor}`,
                    color: isGolden ? '#14532D' : '#020617',
                  }}
                >
                  {hasTeacherSigImg && classTeacherDisplayName && (
                    <div className="text-[11.5px] font-extrabold truncate">{classTeacherDisplayName}</div>
                  )}
                  <div className="text-[13px] font-extrabold">
                    {isBn ? 'শ্রেণি শিক্ষক' : 'Class Teacher'}
                  </div>
                </div>
              </div>
            </div>

            {/* Center: Official Seal + Crisp QR Verification */}
            <div className="flex flex-col items-center justify-end min-w-[100px]">
              {!isGolden && qrUrl ? (
                <div className="flex flex-col items-center gap-0.5">
                  <div className="bg-white p-0.5 border border-slate-400 rounded">
                    <img src={qrUrl} alt="Verification QR" className="w-[46px] h-[46px] object-contain" />
                  </div>
                  <span className="text-[10px] font-extrabold text-slate-900 leading-none">
                    {isBn ? 'সীল / যাচাই' : 'Seal / Verify'}
                  </span>
                </div>
              ) : (
                <span className="text-[11.5px] font-extrabold text-slate-800">
                  {isBn ? 'সীল' : 'Official Seal'}
                </span>
              )}
            </div>

            {/* Right: Principal / Head Teacher */}
            <div className="flex flex-col items-end">
              <div className="w-[245px] text-center">
                {hasPrincipalSigImg ? (
                  <PrincipalSignatureDisplay school={school} heightClass="h-9" />
                ) : (
                  <div className="h-9 flex items-end justify-center pb-0.5 font-serif italic font-extrabold text-[14.5px] text-black truncate">
                    {principalName}
                  </div>
                )}
                <div
                  className="pt-1 leading-tight"
                  style={{
                    borderTop: `1.5px dotted ${dotColor}`,
                    color: isGolden ? '#14532D' : '#020617',
                  }}
                >
                  {hasPrincipalSigImg && principalName && (
                    <div className="text-[11.5px] font-extrabold text-black truncate">{principalName}</div>
                  )}
                  <div className="text-[12.5px] font-extrabold">
                    {isBn ? 'প্রধান শিক্ষক' : 'Head Teacher / Principal'}
                  </div>
                  <div className="text-[10px] font-bold text-slate-900 truncate">{schoolName}</div>
                  {school.phone && (
                    <div className="text-[9.5px] font-bold text-slate-800">
                      {isBn ? 'মোবাইল' : 'Phone'}: {formattedPhone}
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
