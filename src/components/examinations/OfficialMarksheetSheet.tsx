import React from 'react';
import { User } from 'lucide-react';
import { DEFAULT_SCHOOL_LOGO } from '../../data/schoolLogo';
import { ClassInfo, Exam, MarksEntry, SchoolProfile, Staff, Student, Subject } from '../../types';
import { SingleExamMeritResult } from '../../utils/examMeritHelper';
import { calculateExamResultFromSubjects } from '../../utils/grading';
import {
  isStudentOptionalSubject,
  resolveEffectiveStudentGroup,
  sortSubjectsWithOptionalLast,
} from '../../utils/academicClasses';
import {
  MarksheetLanguageMode,
  TRANSCRIPT_GRADING_ROWS,
  formatGroupLabelForMarksheet,
  formatParentDisplayName,
  formatTranscriptShift,
  formatTranscriptWebsite,
  getMarksheetTexts,
  getTranscriptHeaderLabels,
} from '../../utils/marksheetLocale';
import { ClassTeacherSignatureDisplay } from '../common/ClassTeacherSignatureDisplay';
import { PrincipalSignatureDisplay } from '../common/PrincipalSignatureDisplay';
import {
  SecondaryTranscriptGroupItem,
  StudentAttendanceStats,
  buildSecondaryTranscriptRows,
  getSecondaryTranscriptLabels,
  getTranscriptComment,
  isSecondaryTranscriptClass,
} from '../../utils/secondaryTranscriptHelper';
import { DocumentQrCode } from '../common/DocumentQrCode';
import { buildMarksheetQrPayload } from '../../utils/qrSvgHelper';

export interface OfficialMarksheetSheetProps {
  student: Student;
  school: SchoolProfile;
  exam?: Exam | null;
  classSubjects: Subject[];
  staffList: Staff[];
  langMode: MarksheetLanguageMode;
  getSubjectsForStudent: (student: Student, subjects: Subject[]) => Subject[];
  getStudentMarkForSubject: (studentId: string, subjectId: string) => MarksEntry | undefined;
  highestMarksBySubject?: Record<string, number>;
  meritResult: SingleExamMeritResult;
  isBulkPage?: boolean;
  academicClasses?: ClassInfo[];
  attendanceStats?: StudentAttendanceStats;
}

export const OfficialMarksheetSheet: React.FC<OfficialMarksheetSheetProps> = ({
  student,
  school,
  exam,
  classSubjects,
  staffList,
  langMode,
  getSubjectsForStudent,
  getStudentMarkForSubject,
  highestMarksBySubject,
  meritResult,
  isBulkPage = false,
  academicClasses,
  attendanceStats,
}) => {
  const effectiveGroup = resolveEffectiveStudentGroup(student, academicClasses);
  const hasAdditionalSubject = isSecondaryTranscriptClass(student.className);
  const texts = getMarksheetTexts(langMode, exam, school.currentSession || '2026');
  const rawStudentSubjects = getSubjectsForStudent(student, classSubjects);
  const studentSubjects = hasAdditionalSubject
    ? sortSubjectsWithOptionalLast(student, rawStudentSubjects)
    : rawStudentSubjects;

  const addressLine =
    langMode === 'en'
      ? school.addressEn || school.addressBn
      : langMode === 'bilingual' && school.addressEn && school.addressBn && school.addressEn !== school.addressBn
      ? `${school.addressBn} (${school.addressEn})`
      : school.addressBn || school.addressEn;

  const hdrLabels = getTranscriptHeaderLabels(langMode);
  const cleanWebsite = formatTranscriptWebsite(school.website);
  const examDisplayName =
    langMode === 'bn'
      ? exam?.nameBn || exam?.nameEn || '—'
      : langMode === 'bilingual' && exam?.nameBn && exam?.nameEn && exam.nameBn !== exam.nameEn
      ? `${exam.nameEn} (${exam.nameBn})`
      : exam?.nameEn || exam?.nameBn || '—';
  const sessionDisplay = exam?.session || student.session || school.currentSession || '—';
  const groupDisplay = formatGroupLabelForMarksheet(effectiveGroup, langMode);
  const studentDisplayName =
    langMode === 'en'
      ? (student.nameEn || student.nameBn || '—').toUpperCase()
      : langMode === 'bilingual' && student.nameBn && student.nameEn && student.nameBn !== student.nameEn
      ? `${student.nameBn} (${student.nameEn})`
      : student.nameBn || student.nameEn || '—';
  const fatherDisplayName = formatParentDisplayName(student.fatherNameBn, student.fatherNameEn, langMode);
  const motherDisplayName = formatParentDisplayName(student.motherNameBn, student.motherNameEn, langMode);
  const fatherFormatted =
    langMode === 'en' && fatherDisplayName !== '—' ? fatherDisplayName.toUpperCase() : fatherDisplayName;
  const motherFormatted =
    langMode === 'en' && motherDisplayName !== '—' ? motherDisplayName.toUpperCase() : motherDisplayName;
  const groupFormatted = langMode === 'en' ? groupDisplay.toUpperCase() : groupDisplay;
  const shiftDisplay = formatTranscriptShift(student.shift, langMode);
  const metaLine = cleanWebsite
    ? `${hdrLabels.websitePrefix} ${cleanWebsite}`
    : school.eiin
    ? `EIIN: ${school.eiin}${school.establishedYear ? ` • ${texts.estLabel} ${school.establishedYear}` : ''}`
    : '';

  // Unified Academic Transcript computations (all classes; Additional/4th Subject only for Class 9 & 10)
  const secData = buildSecondaryTranscriptRows({
    subjects: studentSubjects,
    getMark: (subId) => getStudentMarkForSubject(student.id, subId),
    isOptional: (sub) => isStudentOptionalSubject(student, sub),
    highestMarksBySubject,
    langMode,
    includeAdditionalSubject: hasAdditionalSubject,
  });
  const secLabels = getSecondaryTranscriptLabels(langMode);
  const secTotalResult = calculateExamResultFromSubjects(secData.gpaItems);
  const secHasMarks = secData.hasEnteredMarks;
  const secIsPassed =
    secHasMarks &&
    !secTotalResult.hasCompulsoryFail &&
    secTotalResult.status === 'PASSED' &&
    secTotalResult.overallGrade !== 'F';
  const secPercentage =
    secData.totalFullMarks > 0
      ? ((secData.grandTotal / secData.totalFullMarks) * 100).toFixed(2)
      : '0.00';
  const secComment = getTranscriptComment(secHasMarks, secIsPassed, secTotalResult.overallGrade, langMode);
  const marksheetQrPayload = buildMarksheetQrPayload({
    school,
    studentId: student.studentId,
    studentName: student.nameEn || student.nameBn || 'Student',
    roll: student.roll,
    className: student.className,
    section: student.section,
    examName: exam?.nameEn || exam?.nameBn || 'Exam',
    session: sessionDisplay === '—' ? undefined : sessionDisplay,
    obtained: secHasMarks ? secData.grandTotal : undefined,
    fullMarks: secData.totalFullMarks,
    gpa: secHasMarks ? secTotalResult.totalGPA.toFixed(2) : undefined,
    grade: secHasMarks ? secTotalResult.overallGrade : undefined,
    status: secHasMarks ? (secIsPassed ? 'PASSED' : 'FAILED') : 'PENDING',
  });

  const renderSecondaryItemRows = (item: SecondaryTranscriptGroupItem) => {
    if (item.kind === 'grouped') {
      const span = item.papers.length;
      return (
        <React.Fragment key={item.key}>
          {item.papers.map((paper, pIdx) => {
            const b = paper.breakdown;
            const failedKeys = new Set(
              (paper.evalResult && paper.evalResult.componentChecks.length > 1
                ? paper.evalResult.failedComponents
                : paper.evalResult?.failedComponents || []
              ).map((c) => c.key)
            );
            const writtenFail = Boolean(b && b.hasWritten && failedKeys.has('written'));
            const mcqFail = Boolean(b && b.hasMcq && failedKeys.has('mcq'));
            const pracFail = Boolean(b && b.hasPractical && failedKeys.has('practical'));
            return (
              <tr key={paper.sub.id} className="border-b border-black">
                {pIdx === 0 && (
                  <td
                    rowSpan={span}
                    className="py-1 px-2 border-r border-black font-bold text-left align-middle text-black bg-white"
                  >
                    {item.groupTitle}
                  </td>
                )}
                <td className="py-1 px-2 border-r border-black text-left text-black whitespace-nowrap">
                  {paper.displayPaperLabel}
                </td>
                <td className="py-1 px-1.5 border-r border-black text-center tabular-nums text-black">
                  {b ? b.fullMarks : paper.sub.fullMarks}
                </td>
                <td
                  className={`py-1 px-1.5 border-r border-black text-center tabular-nums ${
                    writtenFail ? 'text-rose-700 font-bold underline' : 'text-black'
                  }`}
                >
                  {b ? (b.hasWritten ? b.written : '-') : '-'}
                </td>
                <td
                  className={`py-1 px-1.5 border-r border-black text-center tabular-nums ${
                    mcqFail ? 'text-rose-700 font-bold underline' : 'text-black'
                  }`}
                >
                  {b ? (b.hasMcq ? b.mcq : '-') : '-'}
                </td>
                <td
                  className={`py-1 px-1.5 border-r border-black text-center tabular-nums ${
                    pracFail ? 'text-rose-700 font-bold underline' : 'text-black'
                  }`}
                >
                  {b ? (b.hasPractical ? b.practical : '-') : '-'}
                </td>
                {pIdx === 0 && (
                  <td
                    rowSpan={span}
                    className="py-1 px-1.5 border-r border-black text-center align-middle font-bold tabular-nums text-black"
                  >
                    {item.hasAnyMark ? item.combinedTotal : '-'}
                  </td>
                )}
                {pIdx === 0 && (
                  <td
                    rowSpan={span}
                    className={`py-1 px-1.5 border-r border-black text-center align-middle font-bold ${
                      item.hasAnyMark && item.grade === 'F' ? 'text-rose-700' : 'text-black'
                    }`}
                  >
                    <div>{item.hasAnyMark ? item.grade : '-'}</div>
                    {item.hasAnyMark && item.failedComponents && item.failedComponents.length > 0 && (
                      <div className="text-[7.5px] font-bold text-rose-700 leading-tight mt-0.5">
                        {langMode === 'bn' ? item.failReasonBn : item.failReasonEn}
                      </div>
                    )}
                  </td>
                )}
                {pIdx === 0 && (
                  <td
                    rowSpan={span}
                    className={`py-1 px-1.5 border-r border-black text-center align-middle font-bold tabular-nums ${
                      item.hasAnyMark && item.grade === 'F' ? 'text-rose-700' : 'text-black'
                    }`}
                  >
                    {item.hasAnyMark ? item.gpa.toFixed(2) : '-'}
                  </td>
                )}
                <td className="py-1 px-1.5 text-center tabular-nums text-black">
                  {paper.highestVal !== undefined ? paper.highestVal : '-'}
                </td>
              </tr>
            );
          })}
        </React.Fragment>
      );
    }

    const p = item.paper;
    const b = p.breakdown;
    const failedKeys = new Set((p.evalResult?.failedComponents || []).map((c) => c.key));
    const writtenFail = Boolean(b && b.hasWritten && failedKeys.has('written'));
    const mcqFail = Boolean(b && b.hasMcq && failedKeys.has('mcq'));
    const pracFail = Boolean(b && b.hasPractical && failedKeys.has('practical'));
    return (
      <tr key={item.key} className="border-b border-black">
        <td colSpan={2} className="py-1 px-2 border-r border-black font-bold text-left text-black">
          {item.displaySubjectLabel}
        </td>
        <td className="py-1 px-1.5 border-r border-black text-center tabular-nums text-black">
          {b ? b.fullMarks : p.sub.fullMarks}
        </td>
        <td
          className={`py-1 px-1.5 border-r border-black text-center tabular-nums ${
            writtenFail ? 'text-rose-700 font-bold underline' : 'text-black'
          }`}
        >
          {b ? (b.hasWritten ? b.written : '-') : '-'}
        </td>
        <td
          className={`py-1 px-1.5 border-r border-black text-center tabular-nums ${
            mcqFail ? 'text-rose-700 font-bold underline' : 'text-black'
          }`}
        >
          {b ? (b.hasMcq ? b.mcq : '-') : '-'}
        </td>
        <td
          className={`py-1 px-1.5 border-r border-black text-center tabular-nums ${
            pracFail ? 'text-rose-700 font-bold underline' : 'text-black'
          }`}
        >
          {b ? (b.hasPractical ? b.practical : '-') : '-'}
        </td>
        <td className="py-1 px-1.5 border-r border-black text-center font-semibold tabular-nums text-black">
          {b ? b.total : '-'}
        </td>
        <td
          className={`py-1 px-1.5 border-r border-black text-center font-bold ${
            item.hasAnyMark && item.grade === 'F' ? 'text-rose-700' : 'text-black'
          }`}
        >
          <div>{item.hasAnyMark ? item.grade : '-'}</div>
          {item.hasAnyMark && item.failedComponents && item.failedComponents.length > 0 && (
            <div className="text-[7.5px] font-bold text-rose-700 leading-tight mt-0.5">
              {item.failedComponents.map((c) => (langMode === 'bn' ? c.labelBn : c.labelEn)).join('/')}{' '}
              {langMode === 'bn' ? 'ফেল' : 'Fail'}
            </div>
          )}
        </td>
        <td
          className={`py-1 px-1.5 border-r border-black text-center font-bold tabular-nums ${
            item.hasAnyMark && item.grade === 'F' ? 'text-rose-700' : 'text-black'
          }`}
        >
          {item.hasAnyMark ? item.gpa.toFixed(2) : '-'}
        </td>
        <td className="py-1 px-1.5 text-center tabular-nums text-black">
          {p.highestVal !== undefined ? p.highestVal : '-'}
        </td>
      </tr>
    );
  };

  return (
    <div
      className={`p-4 md:p-5 bg-white text-[11px] text-slate-900 border-[3px] border-double border-black rounded-none font-serif print:border-[3px] print:border-double print:p-3 print:min-h-[277mm] print:flex print:flex-col print:break-inside-avoid ${
        isBulkPage ? 'marksheet-page-break' : ''
      }`}
    >
      {/* Top School Header (Reference Academic Transcript Style) */}
      <div className="text-center mb-1.5 text-black font-sans">
        {langMode === 'en' ? (
          <h1 className="text-[17px] font-extrabold text-black leading-tight tracking-wide uppercase">
            {school.nameEn || school.nameBn}
          </h1>
        ) : (
          <>
            <h1 className="text-[17px] font-extrabold text-black leading-tight">
              {school.nameBn || school.nameEn}
            </h1>
            <h2 className="text-[11px] font-bold text-black leading-tight tracking-wider uppercase">
              {school.nameEn}
            </h2>
          </>
        )}
        {addressLine && (
          <div className="text-[11px] font-bold text-black leading-snug mt-0.5">{addressLine}</div>
        )}
        {metaLine && (
          <div className="text-[10.5px] font-bold text-black leading-snug">{metaLine}</div>
        )}
      </div>

      {/* 3-Column Band: Photo | Centered Logo + Title | Grading Table */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-3 my-1.5 mb-2.5 print:flex-row">
        {/* Student Photo */}
        <div className="w-full sm:w-[148px] shrink-0 flex justify-center sm:justify-start print:w-[148px] print:justify-start">
          <div className="w-[88px] h-[106px] bg-white border border-slate-300 overflow-hidden flex items-center justify-center">
            {student.photoUrl ? (
              <img
                src={student.photoUrl}
                alt={student.nameEn}
                className="w-full h-full object-cover"
              />
            ) : (
              <div className="w-full h-full flex flex-col items-center justify-center bg-slate-50 text-slate-400 p-1 text-center">
                <User className="w-8 h-8 text-slate-400 mb-0.5" />
                <span className="text-[7.5px] font-bold text-slate-500 uppercase tracking-tighter">PHOTO</span>
              </div>
            )}
          </div>
        </div>

        {/* Centered School Logo + Underlined Academic Transcript Title */}
        <div className="flex-1 flex flex-col items-center justify-center text-center">
          <img
            src={school.logoUrl || DEFAULT_SCHOOL_LOGO}
            alt="School Logo"
            className="w-[78px] h-[78px] object-contain mb-1.5"
          />
          <div className="font-sans text-[14.5px] font-extrabold text-black border-b-[1.5px] border-slate-700 px-2 pb-0.5 leading-tight">
            {hdrLabels.transcriptTitle}
          </div>
        </div>

        {/* Classic Bordered Range | Grade | GP Table */}
        <div className="w-full sm:w-[148px] shrink-0 flex justify-center sm:justify-end print:w-[148px] print:justify-end">
          <table className="w-[144px] border-collapse font-sans text-[9.5px] text-black bg-white">
            <thead>
              <tr>
                <th className="border border-slate-700 py-0.5 px-1.5 font-bold text-center bg-white">
                  {hdrLabels.gradeColRange}
                </th>
                <th className="border border-slate-700 py-0.5 px-1.5 font-bold text-center bg-white">
                  {hdrLabels.gradeColGrade}
                </th>
                <th className="border border-slate-700 py-0.5 px-1.5 font-bold text-center bg-white">
                  {hdrLabels.gradeColGp}
                </th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {TRANSCRIPT_GRADING_ROWS.map((row) => (
                <tr key={row.range}>
                  <td className="border border-slate-700 py-[1.5px] px-1.5 text-center leading-tight">
                    {row.range}
                  </td>
                  <td className="border border-slate-700 py-[1.5px] px-1.5 text-center leading-tight">
                    {row.grade}
                  </td>
                  <td className="border border-slate-700 py-[1.5px] px-1.5 text-center leading-tight">
                    {row.gp}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Student & Exam Information Grid */}
      <table className="w-full border-collapse font-sans text-[10.8px] leading-snug text-black my-1.5 mb-2">
        <tbody>
          <tr>
            <td className="w-[106px] font-bold py-[1.5px] pr-1 whitespace-nowrap align-top">
              {hdrLabels.studentName}
            </td>
            <td className="w-3 font-bold text-center py-[1.5px] align-top">:</td>
            <td colSpan={4} className="py-[1.5px] pl-1 text-black align-top">
              {studentDisplayName}
            </td>
          </tr>
          <tr>
            <td className="w-[106px] font-bold py-[1.5px] pr-1 whitespace-nowrap align-top">
              {hdrLabels.fatherName}
            </td>
            <td className="w-3 font-bold text-center py-[1.5px] align-top">:</td>
            <td colSpan={4} className="py-[1.5px] pl-1 text-black align-top">
              {fatherFormatted}
            </td>
          </tr>
          <tr>
            <td className="w-[106px] font-bold py-[1.5px] pr-1 whitespace-nowrap align-top">
              {hdrLabels.motherName}
            </td>
            <td className="w-3 font-bold text-center py-[1.5px] align-top">:</td>
            <td colSpan={4} className="py-[1.5px] pl-1 text-black align-top">
              {motherFormatted}
            </td>
          </tr>
          <tr>
            <td className="w-[106px] font-bold py-[1.5px] pr-1 whitespace-nowrap align-top">
              {hdrLabels.studentId}
            </td>
            <td className="w-3 font-bold text-center py-[1.5px] align-top">:</td>
            <td className="w-[34%] py-[1.5px] pl-1 pr-3 text-black align-top">{student.studentId}</td>
            <td className="w-[94px] font-bold py-[1.5px] pr-1 whitespace-nowrap align-top">
              {hdrLabels.exam}
            </td>
            <td className="w-3 font-bold text-center py-[1.5px] align-top">:</td>
            <td className="py-[1.5px] pl-1 text-black align-top">{examDisplayName}</td>
          </tr>
          <tr>
            <td className="w-[106px] font-bold py-[1.5px] pr-1 whitespace-nowrap align-top">
              {hdrLabels.roll}
            </td>
            <td className="w-3 font-bold text-center py-[1.5px] align-top">:</td>
            <td className="w-[34%] py-[1.5px] pl-1 pr-3 text-black align-top">{student.roll}</td>
            <td className="w-[94px] font-bold py-[1.5px] pr-1 whitespace-nowrap align-top">
              {hdrLabels.yearSession}
            </td>
            <td className="w-3 font-bold text-center py-[1.5px] align-top">:</td>
            <td className="py-[1.5px] pl-1 text-black align-top">{sessionDisplay}</td>
          </tr>
          <tr>
            <td className="w-[106px] font-bold py-[1.5px] pr-1 whitespace-nowrap align-top">
              {hdrLabels.classLabel}
            </td>
            <td className="w-3 font-bold text-center py-[1.5px] align-top">:</td>
            <td className="w-[34%] py-[1.5px] pl-1 pr-3 text-black align-top">{student.className}</td>
            <td className="w-[94px] font-bold py-[1.5px] pr-1 whitespace-nowrap align-top">
              {hdrLabels.shift}
            </td>
            <td className="w-3 font-bold text-center py-[1.5px] align-top">:</td>
            <td className="py-[1.5px] pl-1 text-black align-top">{shiftDisplay}</td>
          </tr>
          <tr>
            <td className="w-[106px] font-bold py-[1.5px] pr-1 whitespace-nowrap align-top">
              {hdrLabels.section}
            </td>
            <td className="w-3 font-bold text-center py-[1.5px] align-top">:</td>
            <td className="w-[34%] py-[1.5px] pl-1 pr-3 text-black align-top">{student.section}</td>
            <td className="w-[94px] font-bold py-[1.5px] pr-1 whitespace-nowrap align-top">
              {hdrLabels.group}
            </td>
            <td className="w-3 font-bold text-center py-[1.5px] align-top">:</td>
            <td className="py-[1.5px] pl-1 text-black align-top">{groupFormatted}</td>
          </tr>
        </tbody>
      </table>

      {/* Official Academic Transcript Marks Table (All Classes; Additional Subject only for Class 9 & 10) */}
      <div className="mt-2.5 overflow-x-auto print:overflow-visible">
            <table className="w-full min-w-[620px] print:min-w-0 border-collapse border border-black text-[10.5px] leading-snug text-black">
              <thead>
                <tr className="bg-slate-100/90 font-bold text-black">
                  <th rowSpan={2} className="py-1.5 px-2 border border-black text-center align-middle">
                    {secLabels.subjects}
                  </th>
                  <th rowSpan={2} className="py-1.5 px-2 border border-black text-center align-middle">
                    {secLabels.papers}
                  </th>
                  <th rowSpan={2} className="py-1.5 px-1.5 border border-black text-center align-middle w-[66px]">
                    {secLabels.fullMarks}
                  </th>
                  <th colSpan={4} className="py-1 px-1.5 border border-black text-center">
                    {secLabels.marksObtained}
                  </th>
                  <th rowSpan={2} className="py-1.5 px-1.5 border border-black text-center align-middle w-[52px]">
                    {secLabels.grade}
                  </th>
                  <th rowSpan={2} className="py-1.5 px-1.5 border border-black text-center align-middle w-[52px]">
                    {secLabels.gp}
                  </th>
                  <th rowSpan={2} className="py-1.5 px-1.5 border border-black text-center align-middle w-[74px]">
                    {secLabels.highestMarks}
                  </th>
                </tr>
                <tr className="bg-slate-100/90 font-bold text-black">
                  <th className="py-1 px-1.5 border border-black text-center w-[46px]">{secLabels.cq}</th>
                  <th className="py-1 px-1.5 border border-black text-center w-[46px]">{secLabels.mcq}</th>
                  <th className="py-1 px-1.5 border border-black text-center w-[60px]">{secLabels.practical}</th>
                  <th className="py-1 px-1.5 border border-black text-center w-[56px]">{secLabels.gTotal}</th>
                </tr>
              </thead>
              <tbody>
                {secData.compulsoryItems.map((item) => renderSecondaryItemRows(item))}
                {secData.additionalItems.length > 0 && (
                  <>
                    <tr className="border-y border-black bg-slate-50/70">
                      <td colSpan={10} className="py-1 px-2 text-left font-bold text-black">
                        {secLabels.additionalHeading}
                      </td>
                    </tr>
                    {secData.additionalItems.map((item) => renderSecondaryItemRows(item))}
                  </>
                )}
              </tbody>
            </table>
          </div>

          {/* Class 9 & 10 Double-Framed Summary Bar */}
          <div className="mt-2.5 overflow-x-auto print:overflow-visible">
            <table className="w-full min-w-[620px] print:min-w-0 border-collapse border-[2px] border-black text-[10px] text-center text-black">
              <thead>
                <tr className="font-bold bg-white">
                  <th className="py-1 px-1.5 border border-black leading-tight">{secLabels.workingDays}</th>
                  <th className="py-1 px-1.5 border border-black leading-tight">{secLabels.present}</th>
                  <th className="py-1 px-1.5 border border-black leading-tight">{secLabels.absent}</th>
                  <th className="py-1 px-1.5 border border-black leading-tight">{secLabels.totalMarks}</th>
                  <th className="py-1 px-1.5 border border-black leading-tight">{secLabels.totalMarksObtained}</th>
                  <th className="py-1 px-1.5 border border-black leading-tight">{secLabels.percentage}</th>
                  <th className="py-1 px-1.5 border border-black leading-tight">{secLabels.gpa}</th>
                  <th className="py-1 px-1.5 border border-black leading-tight">{secLabels.letterGrade}</th>
                  <th className="py-1 px-1.5 border border-black leading-tight">{secLabels.classPosition}</th>
                  <th className="py-1 px-2 border border-black leading-tight min-w-[78px]">{secLabels.comments}</th>
                </tr>
              </thead>
              <tbody>
                <tr className="font-bold text-[10.5px]">
                  <td className="py-1.5 px-1.5 border border-black tabular-nums">
                    {attendanceStats?.hasData ? attendanceStats.workingDays : '-'}
                  </td>
                  <td className="py-1.5 px-1.5 border border-black tabular-nums">
                    {attendanceStats?.hasData ? attendanceStats.present : '-'}
                  </td>
                  <td className="py-1.5 px-1.5 border border-black tabular-nums">
                    {attendanceStats?.hasData && attendanceStats.absent > 0 ? attendanceStats.absent : '-'}
                  </td>
                  <td className="py-1.5 px-1.5 border border-black tabular-nums">
                    {secData.totalFullMarks > 0 ? secData.totalFullMarks : '-'}
                  </td>
                  <td className="py-1.5 px-1.5 border border-black tabular-nums">
                    {secHasMarks ? secData.grandTotal.toFixed(2) : '-'}
                  </td>
                  <td className="py-1.5 px-1.5 border border-black tabular-nums">
                    {secHasMarks ? `${secPercentage}%` : '-'}
                  </td>
                  <td
                    className={`py-1.5 px-1.5 border border-black tabular-nums ${
                      secHasMarks && !secIsPassed ? 'text-rose-700' : 'text-black'
                    }`}
                  >
                    {secHasMarks ? secTotalResult.totalGPA.toFixed(2) : '-'}
                  </td>
                  <td
                    className={`py-1.5 px-1.5 border border-black ${
                      secHasMarks && !secIsPassed ? 'text-rose-700' : 'text-black'
                    }`}
                  >
                    {secHasMarks ? secTotalResult.overallGrade : '-'}
                  </td>
                  <td className="py-1.5 px-1.5 border border-black tabular-nums">
                    {secIsPassed && meritResult.classRank !== null ? meritResult.classRank : '-'}
                  </td>
                  <td className="py-1.5 px-2 border border-black whitespace-nowrap">{secComment}</td>
                </tr>
              </tbody>
            </table>
          </div>

          {/* 4-Column Signatures & Computer-Generated Footer */}
          <div className="mt-10 print:mt-auto print:pt-8 print:break-inside-avoid">
            <div className="grid grid-cols-4 items-start gap-3 text-center text-[10.5px] text-black">
              <div>
                <div className="h-10 mb-0.5" />
                <div className="border-t border-black pt-1 font-bold mx-1 sm:mx-3">
                  {secLabels.guardianSig}
                </div>
              </div>
              <div>
                <ClassTeacherSignatureDisplay
                  school={school}
                  className={student.className}
                  section={student.section}
                  staffList={staffList}
                  fallbackText=""
                  heightClass="h-10"
                  imgClassName="max-h-full max-w-[125px] object-contain mx-auto"
                  textClassName="font-serif italic font-bold text-xs text-black"
                />
                <div className="border-t border-black pt-1 font-bold mx-1 sm:mx-3">
                  {secLabels.classTeacherSig}
                </div>
              </div>
              <div>
                <div className="h-10 mb-0.5" />
                <div className="border-t border-black pt-1 font-bold mx-1 sm:mx-3">
                  {secLabels.coordinatorSig}
                </div>
              </div>
              <div>
                <PrincipalSignatureDisplay
                  school={school}
                  fallbackText=""
                  heightClass="h-10"
                  imgClassName="max-h-full max-w-[125px] object-contain mx-auto"
                  textClassName="font-serif italic font-bold text-xs text-black"
                />
                <div className="border-t border-black pt-1 font-bold mx-1 sm:mx-3">
                  {secLabels.principalSig}
                </div>
                {(langMode === 'bn' ? school.principalNameBn || school.principalNameEn : school.principalNameEn || school.principalNameBn) && (
                  <div className="text-[8.5px] text-slate-700 leading-tight mt-0.5 truncate px-1">
                    {langMode === 'bn'
                      ? school.principalNameBn || school.principalNameEn
                      : school.principalNameEn || school.principalNameBn}
                  </div>
                )}
              </div>
            </div>

            <div className="mt-3 pt-2 border-t border-dashed border-slate-300 print:border-slate-500 flex items-center gap-2.5">
              <DocumentQrCode payload={marksheetQrPayload} size={48} />
              <div className="font-sans leading-tight">
                <div className="text-[8.5px] font-extrabold uppercase tracking-wider text-slate-900 print:text-black">
                  {langMode === 'bn' ? 'ডিজিটাল যাচাই (Scan to Verify)' : 'Scan QR to Verify'}
                </div>
                <div className="text-[8px] font-mono text-slate-600 print:text-black mt-0.5">
                  ID: {student.studentId} • Roll: {student.roll} •{' '}
                  {secHasMarks
                    ? `GPA: ${secTotalResult.totalGPA.toFixed(2)} (${secTotalResult.overallGrade})`
                    : 'Pending'}
                </div>
              </div>
              <p className="ml-auto text-right text-[8.8px] italic text-slate-700 print:text-black">
                {secLabels.footerNote}
              </p>
            </div>
          </div>
    </div>
  );
};
