export type UserRole =
  | 'master_admin'
  | 'super_admin'
  | 'admin'
  | 'teacher'
  | 'accountant'
  | 'student'
  | 'guardian'
  | 'librarian'
  | 'receptionist'
  | 'gatekeeper';

export type DraftApprovalStatus = 'draft' | 'pending_approval' | 'published' | 'rejected';

export interface SystemAccessControl {
  isSystemLocked: boolean;
  disabledRoles: UserRole[];
  disabledMessage: string;
  updatedAt: string;
  updatedBy: string;
}

export interface UserProfile {
  id: string;
  authUid?: string;
  email: string;
  name: string;
  nameBn: string;
  role: UserRole;
  phone?: string;
  schoolId?: string;
  isMasterAdmin?: boolean;
  linkedStudentId?: string;
  linkedStaffId?: string;
  avatar?: string;
  username?: string;
  isDisabled?: boolean;
  permissions?: StaffRBACPermissions;
}

export interface SchoolProfile {
  id: string;
  nameEn: string;
  nameBn: string;
  eiin: string;
  schoolCode: string;
  addressEn: string;
  addressBn: string;
  phone: string;
  email: string;
  website: string;
  principalNameEn: string;
  principalNameBn: string;
  principalSignatureUrl?: string;
  classTeacherSignatureUrl?: string;
  classTeacherName?: string;
  classTeacherSignatures?: Record<string, { name?: string; signatureUrl?: string }>;
  establishedYear: string;
  currentSession: string;
  logoUrl?: string;
  superAdminAvatarUrl?: string;
  heroImageUrl?: string;
  aboutImageUrl?: string;
  heroTaglineBn?: string;
  heroTaglineEn?: string;
  heroWelcomeTitleBn?: string;
  heroWelcomeTitleEn?: string;
  heroSubtitleBn?: string;
  heroSubtitleEn?: string;
  mottoBn?: string;
  mottoEn?: string;
  statsStudents?: string;
  statsTeachers?: string;
  statsClassrooms?: string;
  statsExperience?: string;
  currencySymbol: string;
  timezone: string;
  isSaturdayOff?: boolean; // true = Saturday Weekly Holiday (School), false = Saturday Open (Madrasha / Open School)
}

export type ClassLevel =
  | 'Play'
  | 'Nurany'
  | 'Nursery'
  | 'KG'
  | 'Class 1'
  | 'Class 2'
  | 'Class 3'
  | 'Class 4'
  | 'Class 5'
  | 'Class 6'
  | 'Class 7'
  | 'Class 8'
  | 'Class 9'
  | 'Class 10'
  | (string & {});

export type ShiftType = 'Morning' | 'Day';

export type GroupType = 'General' | 'Science' | 'Business Studies' | 'Commerce' | 'Arts' | 'Humanities' | 'Vocational';

export interface ClassInfo {
  id: string;
  name: ClassLevel;
  nameBn: string;
  order: number;
  sections: string[];
  shifts: ShiftType[];
  hasGroups: boolean;
  isActive: boolean;
}

export interface Subject {
  id: string;
  code: string;
  nameEn: string;
  nameBn: string;
  className: ClassLevel;
  group?: GroupType;
  fullMarks: number;
  passMarks: number;
  writtenMarks: number;
  mcqMarks?: number;
  practicalMarks?: number;
  oralMarks?: number;
  writtenPassMarks?: number;
  mcqPassMarks?: number;
  practicalPassMarks?: number;
  teacherId?: string;
  isOptional?: boolean; // Optional / Additional / 4th Subject (ঐচ্ছিক / ৪র্থ বিষয়)
}

export type FeeConcessionType =
  | 'regular'
  | 'free'
  | 'half'
  | 'percentage'
  | 'fixed_amount'
  | 'fixed_discount';

export interface StudentFeeConcession {
  type: FeeConcessionType;
  value?: number; // % for 'percentage', monthly Taka for 'fixed_amount', discount Taka for 'fixed_discount'
  categoryLabel?: string; // e.g. 'উপবৃত্তি', 'মেধা বৃত্তি', 'হাফ ফ্রি', 'ভাই-বোন ছাড়', 'দরিদ্র তহবিল'
  note?: string;
  updatedAt?: string;
}

export interface Student {
  id: string;
  studentId: string; // e.g. "S-2026-001"
  admissionNo?: string;
  nameEn: string;
  nameBn: string;
  gender: 'Male' | 'Female' | 'Other';
  dob: string; // YYYY-MM-DD
  bloodGroup: string;
  religion: string;
  className: ClassLevel;
  section: string;
  shift: ShiftType;
  group?: GroupType;
  optionalSubjectId?: string; // Assigned Class 9-10 Optional / 4th Subject ID
  roll: string;
  session: string;
  fatherNameEn: string;
  fatherNameBn: string;
  fatherPhone?: string;
  fatherNid?: string;
  motherNameEn: string;
  motherNameBn: string;
  motherPhone?: string;
  guardianName: string;
  guardianPhone: string;
  guardianRelation: string;
  presentAddress: string;
  permanentAddress: string;
  previousSchool?: string;
  photoUrl?: string;
  medicalNotes?: string;
  status: 'active' | 'transferred' | 'graduated' | 'inactive';
  admissionType?: 'new' | 'old';
  admissionDate: string;
  billingStartDate?: string; // YYYY-MM-DD: Earliest date from which automatic dues accrue (prevents backdated dues for old students)
  feeConcession?: StudentFeeConcession; // Scholarship, stipend, half-free, full-free, or custom monthly tuition
  email?: string;
  username?: string;
  phone?: string;
  authUid?: string;
  password?: string; // Legacy local fallback field; new logins use Firebase Auth
  // Digital Document Vault & Hard Copies
  birthCertificateNo?: string;
  birthCertificateUrl?: string;
  fatherNidUrl?: string;
  motherNid?: string;
  motherNidUrl?: string;
  guardianNid?: string;
  guardianNidUrl?: string;
  transferCertificateUrl?: string;
  documents?: StudentDocument[];
}

export interface StudentDocument {
  id: string;
  title: string; // e.g. "জন্ম নিবন্ধন সনদ", "পিতার এনআইডি", "ছাড়পত্র (TC)"
  type: 'birth_certificate' | 'father_nid' | 'mother_nid' | 'guardian_nid' | 'transfer_certificate' | 'medical' | 'other';
  category?: 'birth_certificate' | 'father_nid' | 'mother_nid' | 'guardian_nid' | 'transfer_certificate' | 'medical' | 'other';
  documentNumber?: string;
  fileUrl: string; // Base64 data URL or external image/pdf URL
  fileName?: string;
  fileSize?: string;
  uploadedAt: string;
  uploadDate?: string;
  verified?: boolean;
}

export interface StaffRBACPermissions {
  manageStudents: boolean;
  manageAttendance: boolean;
  manageExams: boolean;
  manageFees: boolean;
  manageRoutine: boolean;
  manageHomework: boolean;
  manageLibrary: boolean;
  manageHrDocuments?: boolean;
  viewSalaryDocuments?: boolean;
  onlyQrAttendanceKiosk?: boolean;
}

export interface Staff {
  id: string;
  employeeId: string; // e.g. "T-101"
  nameEn: string;
  nameBn: string;
  gender: 'Male' | 'Female';
  designation: string;
  department: string;
  role: UserRole;
  email: string;
  phone: string;
  nid?: string;
  qualification: string;
  joiningDate: string;
  basicSalary: number;
  houseRentAllowance: number;
  medicalAllowance: number;
  otherAllowance: number;
  providentFundDeduction: number;
  assignedClasses?: string[];
  signatureUrl?: string;
  assignedSubjects?: string[];
  subject?: string;
  permanentAddress?: string;
  status: 'active' | 'on_leave' | 'resigned';
  photoUrl?: string;
  username?: string;
  password?: string;
  authUid?: string;
  schoolId?: string;
  authProvisionStatus?: 'provisioned' | 'pending_provisioning';
  permissions?: StaffRBACPermissions;
  bloodGroup?: string;
  emergencyContact?: string;
  transactionPinHash?: string;
}

export type AttendanceStatus = 'Present' | 'Absent' | 'Late' | 'Excused';

export interface AttendanceRecord {
  id: string;
  targetType: 'student' | 'staff';
  targetId: string;
  targetName: string;
  rollOrEmpId: string;
  className?: string;
  section?: string;
  date: string; // YYYY-MM-DD
  status: AttendanceStatus;
  remarks?: string;
  recordedBy?: string;
  scanTime?: string;
  inTime?: string; // Check-In time (e.g. "08:15:30 AM")
  outTime?: string; // Check-Out time (e.g. "02:30:15 PM")
  inTimestamp?: number; // Check-In epoch milliseconds
  outTimestamp?: number; // Check-Out epoch milliseconds
  stayDuration?: string; // e.g. "৪ ঘণ্টা ৩০ মিনিট"
  stayMinutes?: number;
  checkInRecordedBy?: string;
  checkOutRecordedBy?: string;
  method?: 'manual' | 'qr_scanner' | 'face_scan';
  deviceInfo?: string;
}

export type ExamTerm = '1st_term' | 'half_yearly' | 'annual' | 'model_test' | 'class_test';

export interface Exam {
  id: string;
  nameEn: string;
  nameBn: string;
  term: ExamTerm;
  session: string;
  startDate: string;
  endDate: string;
  isPublished: boolean;
  applicableClasses: ClassLevel[];
}

export interface ClassFeeConfig {
  className: ClassLevel;
  classNameBn: string;
  tuitionFee: number; // e.g. Nursery: 400, Class 5: 700, Class 10: 1200
  sessionFee: number; // সেশন ফি / চার্জ
  admissionFee?: number; // নতুন ভর্তি ফি (Admission Fee)
  customFees?: Record<string, number>; // যেকোনো কাস্টম ফি আইটেম { [feeKey: string]: number }
  examFee1stModelTest?: number; // 1st Model Test Exam Fee (১ম মডেল টেস্ট)
  examFee1stSemester?: number; // 1st Semester Exam Fee (১ম সেমিস্টার পরীক্ষা)
  examFee2ndModelTest?: number; // 2nd Model Test Exam Fee (২য় মডেল টেস্ট)
  examFee2ndSemester?: number; // 2nd Semester Exam Fee (২য় সেমিস্টার পরীক্ষা)
  examFee3rdModelTest?: number; // 3rd Model Test Exam Fee (৩য় মডেল টেস্ট)
  examFee3rdSemester?: number; // 3rd Semester Exam Fee (৩য় সেমিস্টার পরীক্ষা)
  // Legacy / alternative names for backward compatibility
  examFee1stTest?: number;
  examFeeModelTest?: number;
  examFeeHalfYearly?: number;
  examFeeAnnual?: number;
}

export interface ScheduledFee {
  id: string;
  titleEn: string;
  titleBn: string;
  category: 'Tuition Fee' | 'Exam Fee' | 'Session Fee' | 'Transport Fee' | 'Study Tour' | 'Sports Fee' | 'Other';
  amount: number;
  classAmounts?: Record<string, number>;
  applicableClasses: ClassLevel[] | 'all';
  dueDate: string; // Last date of fee submission (শেষ তারিখ)
  session: string;
  month?: string;
  description?: string;
  isCompulsory: boolean;
  status: 'active' | 'closed';
}

export interface StudentTransport {
  id: string;
  studentId: string;
  studentName: string;
  studentNameBn: string;
  className: ClassLevel;
  section: string;
  roll: string;
  guardianPhone: string;
  routeId: string;
  routeName: string;
  pickupPoint: string;
  monthlyFare: number;
  startMonth?: string; // YYYY-MM (prevents unwanted backdated transport dues)
  assignedDate: string;
  status: 'active' | 'inactive';
}

export interface StudentCoaching {
  id: string;
  studentId: string;
  studentName: string;
  studentNameBn: string;
  className: ClassLevel;
  section: string;
  roll: string;
  guardianPhone: string;
  batchName?: string;
  subjects?: string;
  schedule?: string;
  teacherName?: string;
  monthlyFee: number;
  startMonth: string; // YYYY-MM (prevents unwanted backdated coaching dues)
  assignedDate: string; // YYYY-MM-DD
  status: 'active' | 'inactive';
  notes?: string;
}

export interface ExamScheduleItem {
  id: string;
  examId: string;
  className: ClassLevel;
  group?: GroupType; // Group specific schedule (Science, Commerce, Humanities, Vocational)
  subjectCode: string;
  subjectNameEn: string;
  subjectNameBn: string;
  examDate: string; // YYYY-MM-DD
  dayOfWeek?: string; // Sunday, Monday, etc.
  startTime: string; // e.g. "10:00 AM"
  endTime: string;   // e.g. "01:00 PM"
  roomNo?: string;   // e.g. "Room 204"
  approvalStatus?: DraftApprovalStatus;
  submittedBy?: string;
  submittedById?: string;
  submittedAt?: string;
  approvedBy?: string;
  approvedAt?: string;
  rejectionNote?: string;
}

export interface ExamSeatRoom {
  id: string;
  roomNo: string;
  building?: string;
  columns: number;
  benchesPerColumn: number;
  seatsPerBench: 1 | 2 | 3;
  invigilatorName?: string;
  notes?: string;
}

export interface ExamSeatAssignment {
  id: string;
  examId: string;
  roomId: string;
  roomNo: string;
  columnIndex: number;
  benchNumber: number;
  seatPosition: number;
  seatLabel: string;
  studentId: string;
  studentCode: string;
  studentNameEn: string;
  studentNameBn: string;
  className: ClassLevel;
  section: string;
  shift: string;
  group?: string;
  roll: string;
}

export interface ExamSeatPlanConfig {
  examId: string;
  rooms: ExamSeatRoom[];
  assignments: ExamSeatAssignment[];
  strategy: 'sequential' | 'zigzag_class' | 'zigzag_roll';
  selectedClasses: string[];
  updatedAt: string;
  approvalStatus?: DraftApprovalStatus;
  isPublished?: boolean;
  submittedBy?: string;
  submittedById?: string;
  submittedAt?: string;
  approvedBy?: string;
  approvedAt?: string;
  rejectionNote?: string;
}

export interface MarksEntry {
  id: string;
  examId: string;
  studentId: string;
  studentName?: string;
  roll?: string;
  className?: string;
  section?: string;
  subjectId: string;
  subjectName: string;
  written: number;
  writtenCQ?: number;
  mcq: number;
  practical: number;
  total: number;
  totalMarks?: number;
  grade: string; // 'A+' | 'A' | 'A-' | 'B' | 'C' | 'D' | 'F'
  gpa: number;   // 5.0, 4.0, 3.5, etc.
  gradePoint?: number;
  isPassed?: boolean;
  failReason?: string;
  remarks?: string;
  approvalStatus?: DraftApprovalStatus;
  submittedBy?: string;
  submittedById?: string;
  submittedAt?: string;
  approvedBy?: string;
  approvedAt?: string;
  rejectionNote?: string;
}

export interface FeeHead {
  id: string;
  nameEn: string;
  nameBn: string;
  code: string;
  frequency: 'Monthly' | 'Annual' | 'One-Time' | 'Per-Exam';
  defaultAmount: number;
}

export interface FeeItem {
  id: string;
  headName: string;
  month?: string;
  dueDate?: string;
  isOverdue?: boolean;
  amount: number;
}

export interface FeeInvoice {
  id: string;
  invoiceNo: string;
  studentId: string;
  studentNameEn: string;
  studentNameBn: string;
  studentName?: string;
  className: ClassLevel;
  section: string;
  roll: string;
  session: string;
  year?: string;
  feeType: string;
  month?: string;
  items?: FeeItem[];
  amount: number;
  totalAmount?: number;
  discount: number;
  netAmount: number;
  paidAmount: number;
  dueAmount: number;
  issueDate?: string;
  dueDate: string;
  status: 'Paid' | 'Unpaid' | 'Partial';
  paymentDate?: string;
  paymentMethod?: string;
  authVerifiedAt?: string;
  authMethod?: TransactionAuthMethod;
}

export interface FeePayment {
  id: string;
  receiptNo: string;
  invoiceId: string;
  studentId: string;
  studentName: string;
  className: string;
  roll: string;
  amount: number;
  items?: FeeItem[];
  paidDate: string;
  paymentDate?: string;
  paymentMethod: 'Cash' | 'bKash' | 'Nagad' | 'Rocket' | 'Bank';
  transactionId?: string;
  collectedBy: string;
  collectedById?: string;
  collectedByEmail?: string;
  collectedByRole?: string;
  authVerifiedAt?: string;
  authMethod?: TransactionAuthMethod;
  notes?: string;
  remarks?: string;
}

export interface ExpenseLineItem {
  id: string;
  description: string;
  category?: string;
  unit?: string;
  quantity: number;
  unitPrice: number;
  amount: number;
}

export interface Expense {
  id: string;
  voucherNo: string;
  category: string;
  title: string;
  amount: number;
  items?: ExpenseLineItem[];
  date: string;
  paidTo: string;
  paymentMethod: 'Cash' | 'Bank' | 'Cheque' | 'bKash' | 'Nagad';
  referenceNo?: string;
  approvedBy: string;
  approvedById?: string;
  approvedByEmail?: string;
  approvedByRole?: string;
  authVerifiedAt?: string;
  authMethod?: TransactionAuthMethod;
  notes?: string;
}

export type SaleItemCategory = 'Books' | 'Stationery' | 'Canteen' | 'Uniform' | 'Other';

export interface SaleItem {
  id: string;
  nameBn: string;
  nameEn: string;
  category: SaleItemCategory;
  unitPrice: number;
  costPrice?: number;
  unit?: string;
  stockQty: number;
  trackStock: boolean;
  isActive: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface IncomeVoucherLineItem {
  id: string;
  saleItemId?: string;
  name: string;
  category: SaleItemCategory;
  quantity: number;
  unitPrice: number;
  total: number;
}

export interface IncomeVoucher {
  id: string;
  voucherNo: string;
  category: SaleItemCategory | 'Mixed';
  title: string;
  items: IncomeVoucherLineItem[];
  subtotal: number;
  discount: number;
  amount: number;
  date: string;
  receivedFrom: string;
  buyerPhone?: string;
  studentId?: string;
  paymentMethod: 'Cash' | 'bKash' | 'Nagad' | 'Bank';
  transactionId?: string;
  receivedBy: string;
  receivedById?: string;
  receivedByEmail?: string;
  receivedByRole?: string;
  authVerifiedAt?: string;
  authMethod?: TransactionAuthMethod;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export type DayOfWeek = 'Saturday' | 'Sunday' | 'Monday' | 'Tuesday' | 'Wednesday' | 'Thursday';

export interface RoutinePeriod {
  id: string;
  day: DayOfWeek;
  periodNumber: number;
  startTime: string; // e.g. "09:00 AM"
  endTime: string;   // e.g. "09:45 AM"
  className: ClassLevel;
  section: string;
  shift: ShiftType;
  subjectName: string;
  teacherId: string;
  teacherName: string;
  roomNo: string;
  approvalStatus?: DraftApprovalStatus;
  submittedBy?: string;
  submittedById?: string;
  submittedAt?: string;
  approvedBy?: string;
  approvedAt?: string;
  rejectionNote?: string;
}

export interface Homework {
  id: string;
  className: ClassLevel;
  section: string;
  subjectName: string;
  subject?: string;
  teacherName: string;
  title: string;
  description: string;
  assignedDate: string;
  dueDate: string;
  attachmentName?: string;
  totalMarks?: number;
  instructions?: string;
  // Extended AI Smart Evaluation properties
  fullMarks?: number; // 5, 10, 20, 50, 100 or custom
  referenceAnswer?: string;
  referenceAnswerAttachment?: string;
  optionalInstructions?: string;
  homeworkDate?: string;
  questionAttachment?: string; // Photo of Question Paper, Textbook page, or problem sheet
  questionImages?: string[]; // Multiple photos of questions/problems
}

export interface AIEvaluationResult {
  status: 'evaluated' | 'review_required' | 'failed';
  suggestedMarks: number;
  fullMarks: number;
  confidence: number;
  correctAnswers: number;
  partialAnswers: number;
  incorrectAnswers: number;
  missingAnswers?: number;
  mathematicalAccuracy?: string;
  spellingQuality?: string;
  feedback: string;
  requiresTeacherReview: boolean;
  reviewReason?: string;
  alternativeAnswerAccepted?: boolean;
  evaluatedAt: string;
}

export interface HomeworkSubmission {
  id: string;
  homeworkId: string;
  studentId: string;
  studentCode?: string;
  studentName: string;
  studentRoll: string;
  className: ClassLevel;
  section: string;
  submissionDate: string;
  submissionType: 'handwritten_image' | 'text' | 'pdf' | 'mixed';
  imageUrls: string[];
  textAnswer?: string;
  attachmentName?: string;
  status: 'submitted' | 'ai_evaluated' | 'approved' | 'rejected' | 'resubmission_requested' | 'review_required' | 'pending';
  version: number;
  aiEvaluation?: AIEvaluationResult;
  teacherMarks?: number;
  teacherFeedback?: string;
  reviewedBy?: string;
  reviewedAt?: string;
}

export interface ClassAttendanceSchedule {
  className: string;
  shift?: 'Morning' | 'Day' | 'All';
  startTime: string; // e.g. "08:00"
  lateThresholdTime: string; // e.g. "08:15"
  dismissalTime?: string; // e.g. "10:00", "11:30", "13:00", "16:00"
  closingTime?: string; // e.g. "10:00"
  enabled: boolean;
}

export interface AttendanceRuleConfig {
  schoolStartTime: string; // e.g. "08:30"
  lateThresholdTime: string; // e.g. "09:00"
  attendanceClosingTime: string; // e.g. "10:30"
  workingDays: DayOfWeek[]; // e.g. ['Saturday', 'Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday']
  holidayDays: ('Friday' | 'Saturday')[]; // e.g. ['Friday']
  allowManualCorrection: boolean;
  session: string;
  isSaturdayOff?: boolean;
  // Shift-wise timing rules
  staffStartTime?: string; // e.g. "08:15"
  staffLateThresholdTime?: string; // e.g. "08:30"
  morningShiftStartTime?: string; // e.g. "07:30"
  morningShiftLateThresholdTime?: string; // e.g. "08:00"
  dayShiftStartTime?: string; // e.g. "11:30"
  dayShiftLateThresholdTime?: string; // e.g. "12:00"
  // Dismissal and smart cooldown timing rules
  schoolDismissalTime?: string; // e.g. "13:30" (১:৩০ PM)
  morningShiftDismissalTime?: string; // e.g. "11:30"
  dayShiftDismissalTime?: string; // e.g. "16:00"
  duplicateCooldownMinutes?: number; // e.g. 10 minutes buffer to prevent duplicate rescans
  duplicateCooldownConfigured?: boolean;
  minStayMinutesForCheckout?: number; // e.g. 15 minutes minimum stay before departure
  // Per-Class Custom Schedule Mapping
  classSchedules?: Record<string, ClassAttendanceSchedule>;
}

export interface AttendanceAuditLog {
  id: string;
  studentId: string;
  studentName: string;
  roll: string;
  className: string;
  action: 'qr_scanned' | 'check_in' | 'check_out' | 'manual_update' | 'late_marked' | 'rescan_blocked';
  scanType?: 'in' | 'out';
  timestamp: string;
  operatorName: string;
  details: string;
  photoUrl?: string;
}

export interface SubjectPerformanceItem {
  subjectName: string;
  marks: number;
  fullMarks: number;
  percentage: number;
  grade: string;
  status: 'strong' | 'average' | 'weak';
}

export interface StudentPerformanceAnalytics {
  studentId: string;
  studentName: string;
  studentNameBn: string;
  className: ClassLevel;
  section: string;
  roll: string;
  photoUrl?: string;
  attendancePercentage: number;
  totalSchoolDays: number;
  presentDays: number;
  lateDays: number;
  absentDays: number;
  homeworkSubmissionRate: number;
  totalHomeworkCount: number;
  submittedHomeworkCount: number;
  missingHomeworkCount: number;
  homeworkAverageMarks: number;
  examAverageMarks: number;
  overallScore: number;
  subjectPerformance: SubjectPerformanceItem[];
  weakSubjects: string[];
  strongSubjects: string[];
  attendanceWarning: boolean;
  improvementPercentage: number;
  aiSummary: string;
  aiRecommendations: string[];
  generatedAt: string;
}

export interface AdmissionEnquiry {
  id: string;
  applicationNo?: string;
  photoUrl?: string;
  applicantNameEn: string;
  applicantNameBn: string;
  applyingClass: ClassLevel;
  gender: 'Male' | 'Female';
  dob: string;
  bloodGroup?: string;
  guardianName: string;
  phone: string;
  email?: string;
  address: string;
  permanentAddress?: string;
  previousSchool?: string;
  gpa?: string;
  status: 'Pending' | 'Approved' | 'Rejected' | 'Enrolled';
  appliedDate: string;
  remarks?: string;
}

export interface WebsiteMessage {
  id: string;
  senderName: string;
  phone: string;
  email?: string;
  subject?: string;
  message: string;
  sentAt: string;
  isRead: boolean;
  repliedNotes?: string;
}

export interface Book {
  id: string;
  isbn: string;
  title: string;
  author: string;
  category: string;
  rack: string;
  quantity: number;
  available: number;
  price: number;
}

export interface BookIssue {
  id: string;
  bookId: string;
  bookTitle: string;
  borrowerType: 'student' | 'staff';
  borrowerId: string;
  borrowerName: string;
  issueDate: string;
  dueDate: string;
  returnDate?: string;
  fine: number;
  status: 'Issued' | 'Returned' | 'Overdue';
}

export interface TransportRoute {
  id: string;
  routeName: string;
  vehicleNo: string;
  driverName: string;
  driverPhone: string;
  monthlyFare: number;
  stops: string[];
  assignedStudentsCount: number;
}

export interface InventoryItem {
  id: string;
  itemCode: string;
  name: string;
  category: 'Furniture' | 'Science Lab' | 'IT & Computer' | 'Sports' | 'Stationery' | 'Electrical';
  quantity: number;
  unit: string;
  location: string;
  condition: 'Good' | 'Needs Repair' | 'Damaged';
  purchaseDate: string;
  cost: number;
}

export interface Notice {
  id: string;
  title: string;
  content: string;
  date: string;
  publishedAt?: string;
  category: 'General' | 'Academic' | 'Exam' | 'Holiday' | 'Emergency';
  targetAudience: 'All' | 'Teachers' | 'Guardians' | 'Class';
  targetClass?: ClassLevel;
  author: string;
  isImportant?: boolean;
  isPinned?: boolean;
  showAsPopup?: boolean;
  bannerImageUrl?: string;
  expiresAt?: string;
}

export interface NotificationLog {
  id: string;
  type: 'SMS' | 'InApp';
  recipientPhone?: string;
  recipientName: string;
  title: string;
  message: string;
  status: 'Delivered' | 'Pending' | 'Failed';
  sentAt: string;
}

export interface CertificateTemplateData {
  student: Student;
  school: SchoolProfile;
  type: 'id_card' | 'admit_card' | 'testimonial' | 'transfer' | 'character' | 'bonafide';
  serialNo: string;
  issueDate: string;
  examName?: string;
  gpaResult?: string;
  remarks?: string;
}

export interface SchoolHoliday {
  id: string;
  titleEn: string;
  titleBn: string;
  startDate: string; // YYYY-MM-DD
  endDate: string;   // YYYY-MM-DD
  totalDays: number;
  category: 'national' | 'religious' | 'vacation' | 'emergency' | 'local';
  description?: string;
  createdAt: string;
}

export interface SuperAdminCredentials {
  username: string;
  password: string;
  email: string;
  name: string;
  nameBn?: string;
  phone?: string;
  updatedAt: string;
}

export interface BlogPost {
  id: string;
  titleEn: string;
  titleBn: string;
  slug?: string;
  category: 'Academic' | 'Co-Curricular' | 'Science & Tech' | 'Events' | 'Sports' | 'Moral & Values';
  categoryBn: string;
  content: string;
  excerpt: string;
  coverImage?: string;
  authorName: string;
  authorRole: string;
  published: boolean;
  publishedAt: string;
  views?: number;
  featured?: boolean;
}

export interface MfsPaymentSettings {
  bkashNumber: string;
  bkashType: 'Personal' | 'Merchant' | 'Agent';
  bkashQrUrl?: string;
  nagadNumber: string;
  nagadType: 'Personal' | 'Merchant' | 'Agent';
  nagadQrUrl?: string;
  rocketNumber?: string;
  rocketType?: 'Personal' | 'Merchant' | 'Agent';
  rocketQrUrl?: string;
  instructionsBn?: string;
  instructionsEn?: string;
}

export interface OnlinePaymentRequest {
  id: string;
  receiptNo: string;
  studentId: string;
  studentName: string;
  studentRoll: string;
  className: string;
  section: string;
  feeTitle: string;
  amount: number;
  items?: FeeItem[];
  isPayAll?: boolean;
  paymentMethod: 'bKash' | 'Nagad' | 'Rocket';
  senderPhone: string;
  transactionId: string;
  requestDate: string; // YYYY-MM-DD
  status: 'pending' | 'approved' | 'rejected';
  approvedAt?: string;
  approvedBy?: string;
  rejectedReason?: string;
  rejectedAt?: string;
  rejectedBy?: string;
  notes?: string;
}

export type SalaryPaymentMethod = 'Cash' | 'Bank' | 'bKash' | 'Nagad' | 'Rocket' | 'Cheque';

export interface StaffSalaryPayment {
  id: string;
  voucherNo: string;
  staffId: string;
  employeeId: string;
  staffNameEn: string;
  staffNameBn: string;
  designation: string;
  department: string;
  month: string; // "YYYY-MM" e.g. "2026-11"
  basicSalary: number;
  houseRentAllowance: number;
  medicalAllowance: number;
  otherAllowance: number;
  bonus: number;
  grossSalary: number;
  providentFundDeduction: number;
  otherDeduction: number;
  deductionNote?: string;
  netPayable: number;
  paidAmount: number;
  dueAmount: number;
  status: 'Paid' | 'Partial' | 'Unpaid';
  paymentDate: string; // "YYYY-MM-DD"
  paymentMethod: SalaryPaymentMethod;
  referenceNo?: string;
  paidBy: string;
  authVerifiedAt?: string;
  authMethod?: TransactionAuthMethod;
  remarks?: string;
  expenseId?: string;
  createdAt: string;
  updatedAt?: string;
}

export type TransactionAuthMethod = 'login_password' | 'transaction_pin' | 'google_reauth';

export interface TransactionSecurityConfig {
  requireTransactionPassword: boolean;
  promptFrequency: 'always' | 'timed_15m';
  allowDedicatedPin: boolean;
  userPinHashes?: Record<string, string>;
  updatedAt?: string;
  updatedBy?: string;
}

export type HRDocumentType =
  | 'appointment_letter'
  | 'joining_letter'
  | 'resignation_letter'
  | 'resignation_acceptance'
  | 'release_letter'
  | 'experience_certificate'
  | 'promotion_letter'
  | 'transfer_letter'
  | 'salary_increment_letter'
  | 'warning_letter'
  | 'show_cause_notice';

export type HRApprovalStatus = 'Pending' | 'Approved' | 'Rejected' | 'Issued';

export type HRTemplateAlignment = 'left' | 'center' | 'right';

export type HRTemplateStyle =
  | 'classic_navy_gold'
  | 'modern_institutional'
  | 'minimal_official'
  | 'bordered_certificate';

export interface StaffDocumentTemplate {
  id: string;
  schoolId: string;
  name: string;
  styleTheme: HRTemplateStyle;
  language: 'bn' | 'en';
  fontFamily: string;
  logoPosition: HRTemplateAlignment;
  showLogo: boolean;
  showHeader: boolean;
  headerSubtitle?: string;
  showFooter: boolean;
  footerText: string;
  signaturePosition: HRTemplateAlignment;
  sealPosition: HRTemplateAlignment;
  showSeal: boolean;
  sealLabel?: string;
  primaryColor: string;
  accentColor: string;
  marginTopMm: number;
  marginRightMm: number;
  marginBottomMm: number;
  marginLeftMm: number;
  isDefault?: boolean;
  createdByUid?: string;
  createdAt: string;
  updatedAt: string;
}

export interface HRDocumentAuditEntry {
  id: string;
  action: 'created' | 'updated' | 'submitted' | 'approved' | 'rejected' | 'printed' | 'downloaded';
  actorUid: string;
  actorName: string;
  actorRole: string;
  note?: string;
  timestamp: string;
}

export interface HRDocumentSalaryBreakdown {
  basicSalary: number;
  houseRentAllowance: number;
  medicalAllowance: number;
  otherAllowance: number;
  providentFundDeduction: number;
  grossSalary: number;
  netSalary: number;
}

export interface HRDocumentPayload {
  // Common employee snapshot
  employeeNameEn: string;
  employeeNameBn?: string;
  employeeCode: string;
  employeePhotoUrl?: string;
  includeEmployeePhoto?: boolean;
  designation: string;
  department: string;
  subject?: string;
  phone?: string;
  email?: string;
  permanentAddress?: string;
  qualification?: string;

  // Appointment fields
  joiningDate?: string;
  monthlySalary?: number;
  salaryBreakdown?: HRDocumentSalaryBreakdown;
  employmentType?: 'Full-Time Permanent' | 'Contractual' | 'Part-Time' | 'Probationary';
  probationPeriod?: string;
  workingHours?: string;
  jobResponsibilities?: string;
  noticePeriod?: string;
  termsAndConditions?: string;

  // Signatory & Authority fields
  principalOrChairmanName?: string;
  principalOrChairmanTitle?: string;
  authorizedSignatureUrl?: string;
  includeSchoolSeal?: boolean;

  // Joining letter fields
  appointmentRefNumber?: string;
  joiningRemarks?: string;
  employeeSignature?: string;
  submittedDate?: string;

  // Resignation / Acceptance / Release / Experience fields
  resignationId?: string;
  resignationReason?: string;
  applicationDate?: string;
  proposedLastWorkingDate?: string;
  principalRemarks?: string;
  acceptanceDate?: string;
  employmentStartDate?: string;
  lastWorkingDate?: string;
  employmentDurationEn?: string;
  employmentDurationBn?: string;
  workPerformanceRemarks?: string;

  // Promotion / Transfer / Increment / Warning / Show Cause fields
  previousDesignation?: string;
  newDesignation?: string;
  previousDepartment?: string;
  newDepartment?: string;
  previousBranch?: string;
  newBranch?: string;
  reportingOfficer?: string;
  effectiveDate?: string;
  previousSalary?: number;
  incrementAmount?: number;
  incrementPercentage?: number;
  newSalary?: number;
  incidentDate?: string;
  warningLevel?: 'First Warning' | 'Second Warning' | 'Final Warning';
  reasonOrAllegation?: string;
  correctiveAction?: string;
  responseDeadlineDays?: number;
  responseDeadlineDate?: string;
  customBodyText?: string;
}

export interface StaffHRDocument {
  id: string;
  schoolId: string;
  employeeId: string; // Staff.id or Staff.employeeId
  employeeAuthUid?: string;
  employeeCode: string; // Human-readable Staff ID (e.g. SCH001-EMP-101)
  employeeName: string;
  documentType: HRDocumentType;
  documentNumber: string; // e.g. SSBD/APPT/2026/0001
  issueDate: string; // YYYY-MM-DD
  language: 'bn' | 'en';
  templateId?: string;
  approvalStatus: HRApprovalStatus;
  approvalNote?: string;
  approvedByUid?: string;
  approvedByName?: string;
  approvedAt?: string;
  createdByUid: string;
  createdBy: string;
  createdByRole: string;
  createdAt: string;
  updatedAt: string;
  documentData: HRDocumentPayload;
  auditLogs: HRDocumentAuditEntry[];
}

export interface StaffResignationRequest {
  id: string;
  schoolId: string;
  employeeId: string;
  employeeAuthUid?: string;
  employeeCode: string;
  employeeName: string;
  employeeNameBn?: string;
  designation: string;
  department: string;
  resignationReason: string;
  applicationDate: string;
  proposedLastWorkingDate: string;
  noticePeriod: string;
  employeeSignature: string;
  principalRemarks?: string;
  approvalStatus: 'Pending' | 'Approved' | 'Rejected';
  reviewedByUid?: string;
  reviewedByName?: string;
  reviewedAt?: string;
  linkedDocumentId?: string;
  linkedDocumentNumber?: string;
  createdByUid: string;
  createdAt: string;
  updatedAt: string;
  auditLogs: HRDocumentAuditEntry[];
}

