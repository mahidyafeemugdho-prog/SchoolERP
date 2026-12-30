import {
  SchoolProfile,
  ClassInfo,
  Subject,
  Student,
  Staff,
  AttendanceRecord,
  AttendanceStatus,
  Exam,
  MarksEntry,
  FeeHead,
  FeeInvoice,
  FeePayment,
  Expense,
  RoutinePeriod,
  Homework,
  AdmissionEnquiry,
  Book,
  BookIssue,
  TransportRoute,
  InventoryItem,
  Notice,
  ExamScheduleItem,
  SchoolHoliday,
  ClassFeeConfig,
  ScheduledFee,
  StudentTransport,
  StudentCoaching,
  WebsiteMessage,
  HomeworkSubmission,
  AttendanceRuleConfig,
  AttendanceAuditLog,
  BlogPost,
  OnlinePaymentRequest,
} from '../types';
import { DEFAULT_SCHOOL_LOGO } from './schoolLogo';
import { ALL_DEFAULT_SUBJECTS } from '../utils/nctbSubjects';

export const initialSchoolProfile: SchoolProfile = {
  id: 'school_main',
  nameEn: 'Smart School BD ERP',
  nameBn: 'স্মার্ট স্কুল বিডি ইআরপি',
  eiin: '',
  schoolCode: '',
  addressEn: 'Bangladesh',
  addressBn: 'বাংলাদেশ',
  phone: '',
  email: 'support@smartschoolbd.com',
  website: 'www.smartschoolbd.com',
  principalNameEn: '',
  principalNameBn: '',
  principalSignatureUrl: '',
  establishedYear: '2026',
  currentSession: '2026',
  logoUrl: DEFAULT_SCHOOL_LOGO,
  heroImageUrl: '/assets/aistudio/school_hero.webp',
  aboutImageUrl: '/assets/aistudio/school_hero.webp',
  heroTaglineBn: 'জ্ঞান, নৈতিকতা ও আধুনিক শিক্ষা',
  heroTaglineEn: 'Knowledge, Ethics & Modern Education',
  heroWelcomeTitleBn: 'স্বাগতম',
  heroWelcomeTitleEn: 'Welcome',
  heroSubtitleBn: 'আধুনিক শিক্ষা, নৈতিকতা ও প্রযুক্তির সমন্বয়ে গড়ে তুলছি স্মার্ট বাংলাদেশ গড়ার ভবিষ্যৎ আলোকিত প্রজন্ম।',
  heroSubtitleEn: 'Building an enlightened and skilled generation through modern education and moral values.',
  mottoBn: 'জ্ঞান • নৈতিকতা • আধুনিক শিক্ষা',
  mottoEn: 'Knowledge • Ethics • Modern Education',
  statsStudents: '0',
  statsTeachers: '0',
  statsClassrooms: '0',
  statsExperience: '0',
  currencySymbol: '৳',
  timezone: 'Asia/Dhaka',
};

export const initialClasses: ClassInfo[] = [
  { id: 'c_nursery', name: 'Nursery', nameBn: 'প্লে / নার্সারি', order: 0, sections: ['A'], shifts: ['Morning'], hasGroups: false, isActive: true },
  { id: 'c_kg', name: 'KG', nameBn: 'কেজি (KG)', order: 1, sections: ['A', 'B'], shifts: ['Morning'], hasGroups: false, isActive: true },
  { id: 'c_1', name: 'Class 1', nameBn: '1ম শ্রেণি', order: 2, sections: ['A', 'B'], shifts: ['Morning', 'Day'], hasGroups: false, isActive: true },
  { id: 'c_2', name: 'Class 2', nameBn: '2য় শ্রেণি', order: 3, sections: ['A', 'B'], shifts: ['Morning', 'Day'], hasGroups: false, isActive: true },
  { id: 'c_3', name: 'Class 3', nameBn: '3য় শ্রেণি', order: 4, sections: ['A', 'B'], shifts: ['Morning', 'Day'], hasGroups: false, isActive: true },
  { id: 'c_4', name: 'Class 4', nameBn: '4র্থ শ্রেণি', order: 5, sections: ['A', 'B'], shifts: ['Morning', 'Day'], hasGroups: false, isActive: true },
  { id: 'c_5', name: 'Class 5', nameBn: '5ম শ্রেণি', order: 6, sections: ['A', 'B'], shifts: ['Morning', 'Day'], hasGroups: false, isActive: true },
  { id: 'c_6', name: 'Class 6', nameBn: '6ষ্ঠ শ্রেণি', order: 7, sections: ['A', 'B', 'C'], shifts: ['Day'], hasGroups: false, isActive: true },
  { id: 'c_7', name: 'Class 7', nameBn: '7ম শ্রেণি', order: 8, sections: ['A', 'B', 'C'], shifts: ['Day'], hasGroups: false, isActive: true },
  { id: 'c_8', name: 'Class 8', nameBn: '8ম শ্রেণি', order: 9, sections: ['A', 'B', 'C'], shifts: ['Day'], hasGroups: false, isActive: true },
  { id: 'c_9', name: 'Class 9', nameBn: '9ম শ্রেণি', order: 10, sections: ['A', 'B', 'C'], shifts: ['Day'], hasGroups: true, isActive: true },
  { id: 'c_10', name: 'Class 10', nameBn: '10ম শ্রেণি', order: 11, sections: ['A', 'B', 'C'], shifts: ['Day'], hasGroups: true, isActive: true },
];

export const initialSubjects: Subject[] = ALL_DEFAULT_SUBJECTS;

export const initialHolidays: SchoolHoliday[] = [];

export const initialStaff: Staff[] = [];

export const initialStudents: Student[] = [];

export const initialExams: Exam[] = [];

export const initialExamRoutines: ExamScheduleItem[] = [];

export const initialMarks: MarksEntry[] = [];

export const initialFeeHeads: FeeHead[] = [
  { id: 'fh_1', nameEn: 'Monthly Tuition Fee', nameBn: 'মাসিক টিউশন ফি', code: 'TUIT', frequency: 'Monthly', defaultAmount: 1800 },
  { id: 'fh_2', nameEn: 'Admission Fee', nameBn: 'ভর্তি ফি', code: 'ADM', frequency: 'One-Time', defaultAmount: 8500 },
  { id: 'fh_3', nameEn: 'Examination Fee', nameBn: 'পরীক্ষা ফি', code: 'EXAM', frequency: 'Per-Exam', defaultAmount: 1200 },
  { id: 'fh_4', nameEn: 'Session Charge', nameBn: 'সেশন চার্জ', code: 'SESS', frequency: 'Annual', defaultAmount: 4000 },
  { id: 'fh_5', nameEn: 'Computer & Lab Fee', nameBn: 'কম্পিউটার ও ল্যাব ফি', code: 'LAB', frequency: 'Monthly', defaultAmount: 300 },
  { id: 'fh_6', nameEn: 'Transport Fee', nameBn: 'পরিবহন ফি', code: 'TRANS', frequency: 'Monthly', defaultAmount: 1500 },
  { id: 'fh_7', nameEn: 'Coaching Fee', nameBn: 'কোচিং ফি', code: 'COACH', frequency: 'Monthly', defaultAmount: 1000 },
];

export const initialInvoices: FeeInvoice[] = [];

export const initialPayments: FeePayment[] = [];

export const initialExpenses: Expense[] = [];

export const initialAttendance: AttendanceRecord[] = [];

export const initialOnlinePaymentRequests: OnlinePaymentRequest[] = [];

export const initialRoutines: RoutinePeriod[] = [];

export const initialHomework: Homework[] = [];

export const initialHomeworkSubmissions: HomeworkSubmission[] = [];

export const initialAttendanceRules: AttendanceRuleConfig = {
  schoolStartTime: '08:00',
  lateThresholdTime: '08:30',
  attendanceClosingTime: '10:30',
  workingDays: ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday'],
  holidayDays: ['Friday'],
  allowManualCorrection: true,
  session: '2026',
  staffStartTime: '08:15',
  staffLateThresholdTime: '08:30',
  morningShiftStartTime: '07:30',
  morningShiftLateThresholdTime: '08:00',
  dayShiftStartTime: '11:30',
  dayShiftLateThresholdTime: '12:00',
  schoolDismissalTime: '13:30',
  morningShiftDismissalTime: '11:30',
  dayShiftDismissalTime: '16:00',
  duplicateCooldownMinutes: 10,
  minStayMinutesForCheckout: 15,
  classSchedules: {
    Play: { className: 'Play', shift: 'Morning', startTime: '07:45', lateThresholdTime: '08:00', dismissalTime: '09:45', closingTime: '09:30', enabled: true },
    Nurany: { className: 'Nurany', shift: 'Morning', startTime: '07:45', lateThresholdTime: '08:00', dismissalTime: '10:00', closingTime: '09:30', enabled: true },
    Nursery: { className: 'Nursery', shift: 'Morning', startTime: '07:45', lateThresholdTime: '08:00', dismissalTime: '10:00', closingTime: '09:30', enabled: true },
    KG: { className: 'KG', shift: 'Morning', startTime: '07:45', lateThresholdTime: '08:00', dismissalTime: '10:30', closingTime: '09:30', enabled: true },
    'Class 1': { className: 'Class 1', shift: 'Morning', startTime: '08:00', lateThresholdTime: '08:15', dismissalTime: '11:15', closingTime: '10:00', enabled: true },
    'Class 2': { className: 'Class 2', shift: 'Morning', startTime: '08:00', lateThresholdTime: '08:15', dismissalTime: '11:30', closingTime: '10:00', enabled: true },
    'Class 3': { className: 'Class 3', shift: 'Morning', startTime: '08:00', lateThresholdTime: '08:20', dismissalTime: '12:00', closingTime: '10:00', enabled: true },
    'Class 4': { className: 'Class 4', shift: 'Morning', startTime: '08:00', lateThresholdTime: '08:20', dismissalTime: '12:30', closingTime: '10:00', enabled: true },
    'Class 5': { className: 'Class 5', shift: 'Morning', startTime: '08:00', lateThresholdTime: '08:20', dismissalTime: '13:00', closingTime: '10:00', enabled: true },
    'Class 6': { className: 'Class 6', shift: 'Day', startTime: '11:30', lateThresholdTime: '12:00', dismissalTime: '15:00', closingTime: '13:30', enabled: true },
    'Class 7': { className: 'Class 7', shift: 'Day', startTime: '11:30', lateThresholdTime: '12:00', dismissalTime: '15:00', closingTime: '13:30', enabled: true },
    'Class 8': { className: 'Class 8', shift: 'Day', startTime: '11:30', lateThresholdTime: '12:00', dismissalTime: '15:30', closingTime: '13:30', enabled: true },
    'Class 9': { className: 'Class 9', shift: 'Day', startTime: '11:30', lateThresholdTime: '12:00', dismissalTime: '16:00', closingTime: '13:30', enabled: true },
    'Class 10': { className: 'Class 10', shift: 'Day', startTime: '11:30', lateThresholdTime: '12:00', dismissalTime: '16:00', closingTime: '13:30', enabled: true },
  },
};

export const initialAttendanceAuditLogs: AttendanceAuditLog[] = [];

export const initialBooks: Book[] = [];

export const initialBookIssues: BookIssue[] = [];

export const initialRoutes: TransportRoute[] = [];

export const initialInventory: InventoryItem[] = [];

export const initialNotices: Notice[] = [];

export const initialEnquiries: AdmissionEnquiry[] = [];

export const initialClassFeeConfigs: ClassFeeConfig[] = [
  {
    className: 'Nursery',
    classNameBn: 'প্লে / নার্সারি',
    tuitionFee: 400,
    sessionFee: 1500,
    examFee1stModelTest: 200,
    examFee1stSemester: 250,
    examFee2ndModelTest: 200,
    examFee2ndSemester: 250,
    examFee3rdModelTest: 200,
    examFee3rdSemester: 300,
    examFee1stTest: 200,
    examFeeModelTest: 200,
    examFeeHalfYearly: 250,
    examFeeAnnual: 300,
  },
  {
    className: 'KG',
    classNameBn: 'কেজি (KG)',
    tuitionFee: 450,
    sessionFee: 1800,
    examFee1stModelTest: 200,
    examFee1stSemester: 250,
    examFee2ndModelTest: 200,
    examFee2ndSemester: 250,
    examFee3rdModelTest: 200,
    examFee3rdSemester: 300,
    examFee1stTest: 200,
    examFeeModelTest: 200,
    examFeeHalfYearly: 250,
    examFeeAnnual: 300,
  },
  {
    className: 'Class 1',
    classNameBn: '1ম শ্রেণি',
    tuitionFee: 500,
    sessionFee: 2000,
    examFee1stModelTest: 250,
    examFee1stSemester: 300,
    examFee2ndModelTest: 250,
    examFee2ndSemester: 300,
    examFee3rdModelTest: 250,
    examFee3rdSemester: 350,
    examFee1stTest: 250,
    examFeeModelTest: 250,
    examFeeHalfYearly: 300,
    examFeeAnnual: 350,
  },
  {
    className: 'Class 2',
    classNameBn: '2য় শ্রেণি',
    tuitionFee: 550,
    sessionFee: 2200,
    examFee1stModelTest: 250,
    examFee1stSemester: 300,
    examFee2ndModelTest: 250,
    examFee2ndSemester: 300,
    examFee3rdModelTest: 250,
    examFee3rdSemester: 350,
    examFee1stTest: 250,
    examFeeModelTest: 250,
    examFeeHalfYearly: 300,
    examFeeAnnual: 350,
  },
  {
    className: 'Class 3',
    classNameBn: '3য় শ্রেণি',
    tuitionFee: 600,
    sessionFee: 2500,
    examFee1stModelTest: 250,
    examFee1stSemester: 350,
    examFee2ndModelTest: 250,
    examFee2ndSemester: 350,
    examFee3rdModelTest: 250,
    examFee3rdSemester: 400,
    examFee1stTest: 250,
    examFeeModelTest: 250,
    examFeeHalfYearly: 350,
    examFeeAnnual: 400,
  },
  {
    className: 'Class 4',
    classNameBn: '4র্থ শ্রেণি',
    tuitionFee: 650,
    sessionFee: 2800,
    examFee1stModelTest: 300,
    examFee1stSemester: 400,
    examFee2ndModelTest: 300,
    examFee2ndSemester: 400,
    examFee3rdModelTest: 300,
    examFee3rdSemester: 450,
    examFee1stTest: 300,
    examFeeModelTest: 300,
    examFeeHalfYearly: 400,
    examFeeAnnual: 450,
  },
  {
    className: 'Class 5',
    classNameBn: '5ম শ্রেণি',
    tuitionFee: 700,
    sessionFee: 3000,
    examFee1stModelTest: 350,
    examFee1stSemester: 450,
    examFee2ndModelTest: 350,
    examFee2ndSemester: 450,
    examFee3rdModelTest: 350,
    examFee3rdSemester: 500,
    examFee1stTest: 350,
    examFeeModelTest: 350,
    examFeeHalfYearly: 450,
    examFeeAnnual: 500,
  },
  {
    className: 'Class 6',
    classNameBn: '6ষ্ঠ শ্রেণি',
    tuitionFee: 800,
    sessionFee: 3500,
    examFee1stModelTest: 400,
    examFee1stSemester: 500,
    examFee2ndModelTest: 400,
    examFee2ndSemester: 500,
    examFee3rdModelTest: 400,
    examFee3rdSemester: 600,
    examFee1stTest: 400,
    examFeeModelTest: 400,
    examFeeHalfYearly: 500,
    examFeeAnnual: 600,
  },
  {
    className: 'Class 7',
    classNameBn: '7ম শ্রেণি',
    tuitionFee: 900,
    sessionFee: 3500,
    examFee1stModelTest: 450,
    examFee1stSemester: 550,
    examFee2ndModelTest: 450,
    examFee2ndSemester: 550,
    examFee3rdModelTest: 450,
    examFee3rdSemester: 650,
    examFee1stTest: 450,
    examFeeModelTest: 450,
    examFeeHalfYearly: 550,
    examFeeAnnual: 650,
  },
  {
    className: 'Class 8',
    classNameBn: '8ম শ্রেণি',
    tuitionFee: 1000,
    sessionFee: 4000,
    examFee1stModelTest: 500,
    examFee1stSemester: 600,
    examFee2ndModelTest: 500,
    examFee2ndSemester: 600,
    examFee3rdModelTest: 500,
    examFee3rdSemester: 700,
    examFee1stTest: 500,
    examFeeModelTest: 500,
    examFeeHalfYearly: 600,
    examFeeAnnual: 700,
  },
  {
    className: 'Class 9',
    classNameBn: '9ম শ্রেণি',
    tuitionFee: 1100,
    sessionFee: 4500,
    examFee1stModelTest: 600,
    examFee1stSemester: 700,
    examFee2ndModelTest: 600,
    examFee2ndSemester: 700,
    examFee3rdModelTest: 600,
    examFee3rdSemester: 800,
    examFee1stTest: 600,
    examFeeModelTest: 600,
    examFeeHalfYearly: 700,
    examFeeAnnual: 800,
  },
  {
    className: 'Class 10',
    classNameBn: '10ম শ্রেণি',
    tuitionFee: 1200,
    sessionFee: 5000,
    examFee1stModelTest: 700,
    examFee1stSemester: 800,
    examFee2ndModelTest: 700,
    examFee2ndSemester: 800,
    examFee3rdModelTest: 700,
    examFee3rdSemester: 900,
    examFee1stTest: 700,
    examFeeModelTest: 700,
    examFeeHalfYearly: 800,
    examFeeAnnual: 900,
  },
];

export const initialScheduledFees: ScheduledFee[] = [];

export const initialStudentTransports: StudentTransport[] = [];

export const initialStudentCoachings: StudentCoaching[] = [];

export const initialWebsiteMessages: WebsiteMessage[] = [];

export const initialBlogPosts: BlogPost[] = [];

