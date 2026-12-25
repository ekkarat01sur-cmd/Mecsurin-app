export type UserRole = 'student' | 'faculty' | 'course_officer' | 'admin';

export type MemberAccountStatus = 'ใช้งานปกติ' | 'ลาศึกษาต่อ/ประชุม' | 'ระงับชั่วคราว';

export interface AuthUserProfile {
  username: string;
  role: UserRole;
  level: RoleAccessLevel;
  displayName: string;
  affiliation: string;
  photoUrl?: string;
  positionTitle?: string;
  department?: string;
  phone?: string;
  email?: string;
  licenseOrCode?: string;
  status?: MemberAccountStatus;
  notes?: string;
  studentId?: string;
  yearLevel?: string;
  studyGroup?: string;
  assignedCourseCodes?: string[];
  hasPasswordSet: boolean;
  mustChangePassword?: boolean;
}

export type ActiveTab =
  | 'overview'
  | 'curriculum'
  | 'logbook'
  | 'assessment'
  | 'library'
  | 'custom_page'
  | 'admin';

export type PortalLanguage = 'th' | 'en';

export type HomeSubSection =
  | 'all'
  | 'history'
  | 'vision'
  | 'executives'
  | 'faculty'
  | 'staff'
  | 'news'
  | 'documents'
  | 'calendar'
  | 'rooms'
  | 'gallery'
  | 'directory'
  | 'usage'
  | 'contact';

export type AcademicYearLevel = '4' | '5' | '6';

export type LogbookStatus = 'pending' | 'approved' | 'revision';

export type ProcedureRole = 'Perform' | 'Assist' | 'Observe';

export type ClinicalSetting = 'IPD' | 'OPD' | 'ER' | 'OR' | 'LR' | 'Community';

export interface ConferenceEvent {
  id: string;
  time: string;
  title: string;
  department: string;
  speaker: string;
  location: string;
  type: string;
  checkedIn: boolean;
  attendeeCount: number;
}

export interface Announcement {
  id: string;
  title: string;
  category: 'วิชาการ' | 'ตารางสอบ' | 'หอพักและสวัสดิการ';
  date: string;
  author: string;
  summary: string;
  fullContent?: string;
  targetAudience?: string;
  urgent?: boolean;
  isPinned?: boolean;
  imageUrl?: string;
  attachmentUrl?: string;
  attachmentName?: string;
}

export type PublicDocumentCategory =
  | 'คู่มือนักศึกษาแพทย์'
  | 'ปฏิทินการศึกษา'
  | 'ระเบียบหอพักและสวัสดิการ'
  | 'แบบฟอร์มคำร้องราชการ';

export interface PublicOfficialDocument {
  id: string;
  code: string;
  title: string;
  category: PublicDocumentCategory;
  yearLabel: string;
  issuerUnit: string;
  description: string;
  fileUrl: string;
  fileName: string;
  updatedAtLabel: string;
  downloadCount: number;
}

export interface ClinicalDepartment {
  id: string;
  code: string;
  nameTh: string;
  nameEn: string;
  yearLevel: AcademicYearLevel;
  weeks: number;
  credits: number;
  headPreceptor: string;
  wards: string;
  requiredProcedures: string[];
  requiredEpAs: string[];
  overview: string;
}

export interface DutyShift {
  id: string;
  isoDate?: string;
  date: string;
  dayLabel: string;
  department: string;
  wardOrUnit: string;
  shiftType: string;
  timeRange: string;
  assignedStudent: string;
  studentYear: AcademicYearLevel;
  supervisingStaff: string;
  checkedInAt?: string;
  checkInMethod?: 'manual' | 'qr_scan';
  checkInWardCode?: string;
  swapStatus?: 'none' | 'requested' | 'approved';
  swapNote?: string;
}

export interface LogbookEntry {
  id: string;
  date: string;
  department: string;
  setting: ClinicalSetting;
  caseCode: string;
  patientSummary: string;
  icd10: string;
  diagnosis: string;
  procedure: string;
  role: ProcedureRole;
  preceptor: string;
  reflection: string;
  status: LogbookStatus;
  feedback?: string;
}

export interface ProcedureQuota {
  id: string;
  name: string;
  department: string;
  completed: number;
  target: number;
  roleRequirement: ProcedureRole;
}

export interface EpaMilestone {
  id: string;
  code: string;
  title: string;
  description: string;
  currentLevel: number;
  targetLevel: number;
  lastAssessedBy: string;
  lastAssessedDate: string;
}

export interface OsceExam {
  id: string;
  title: string;
  cohort: string;
  date: string;
  time: string;
  location: string;
  stations: number;
  format: 'OSCE' | 'MEQ' | 'MCQ' | 'Long Case';
  status: 'กำลังจะมาถึง' | 'เปิดลงทะเบียน' | 'ประกาศผลแล้ว';
}

export interface OsceEvaluationRecord {
  id: string;
  stationName: string;
  studentName: string;
  evaluatorName: string;
  date: string;
  scores: {
    historyTaking: number;
    physicalExam: number;
    clinicalReasoning: number;
    communication: number;
    professionalism: number;
  };
  totalScore: number;
  passed: boolean;
  comments: string;
}

export interface CourseGrade {
  id: string;
  courseCode: string;
  courseName: string;
  yearLevel: AcademicYearLevel;
  credits: number;
  grade: string;
  gradePoint: number;
  status: 'ผ่านเกณฑ์' | 'กำลังศึกษา';
}

export interface CpgProtocol {
  id: string;
  code: string;
  title: string;
  department: string;
  updatedAt: string;
  summary: string;
  keyCriteria: string[];
  immediateOrders: string[];
  referralOrEscalation: string;
}

export interface ResearchProject {
  id: string;
  title: string;
  leadInvestigator: string;
  advisor: string;
  department: string;
  year: string;
  status: 'กำลังเก็บข้อมูล' | 'ผ่านจริยธรรมการวิจัย (IRB)' | 'ตีพิมพ์/นำเสนอแล้ว';
  abstract: string;
}

export interface WelfareRequest {
  id: string;
  type: 'แจ้งซ่อมหอพัก' | 'นัดพบอาจารย์ที่ปรึกษา';
  subject: string;
  detail: string;
  preferredDateOrRoom: string;
  submittedAt: string;
  status: 'รอดำเนินการ' | 'นัดหมายแล้ว';
}

export type EvaluationFormType =
  | 'well_baby'
  | 'form_a'
  | 'form_b'
  | 'form_c'
  | 'form_e';

export type RoleAccessLevel = 1 | 2 | 3;

export interface RolePermissionProfile {
  role: UserRole;
  level: RoleAccessLevel;
  title: string;
  displayName: string;
  affiliation: string;
  canViewOwnScores: boolean;
  canViewCohortScores: boolean;
  canSubmitFacultyForms: boolean;
  canApproveLogbook: boolean;
  canConfigureGradingAndMpl: boolean;
  canPublishAnnouncements: boolean;
  canManageCourseBlueprints: boolean;
  canManageAccounts: boolean;
}

export interface FacultyFormSubmission {
  id: string;
  formType: EvaluationFormType;
  customFormId?: string;
  formTitle: string;
  courseCode: string;
  courseName: string;
  wardOrSubrotation: string;
  rotationStartDate: string;
  rotationEndDate: string;
  studentId: string;
  studentName: string;
  evaluatorName: string;
  date: string;
  rawScore: number;
  maxScore: number;
  percentage: number;
  ratingLabel: string;
  passedAttitudeGate: boolean;
  feedback: string;
  detailsSummary: string;
  itemPercentages?: Record<string, number>;
}

export interface CourseWeightConfig {
  formA: number;
  formB: number;
  formC: number;
  wellBaby: number;
  formE: number;
  osce: number;
  writtenExam: number;
}

export type BuiltInGradeTarget = keyof CourseWeightConfig;

export type TqfDomainCategory = 'knowledge' | 'skill' | 'attitude';

export interface TqfBucketMeta {
  domainCategory: TqfDomainCategory;
  subGroupLabel?: string;
  assessmentMethod: string;
  instrumentType: string;
  passingCriterion: string;
  displayName?: string;
}

export interface CustomEvaluationItem {
  id: string;
  formType: EvaluationFormType | string;
  section?: string;
  label: string;
  maxScore: number;
  allowNa?: boolean;
  createdBy?: string;
}

export interface CustomEvaluationFormDef {
  id: string;
  shortName: string;
  fullName: string;
  description?: string;
  scoringMode: 'numeric' | 'rubric_10';
  defaultGradeTarget: string; // BuiltInGradeTarget | CustomGradeGroup.id
  items: CustomEvaluationItem[];
  enabledItemIds?: string[];
  isActive: boolean;
  createdBy?: string;
}

export interface CustomGradeGroup {
  id: string;
  name: string;
  weightPercent: number;
  description?: string;
  includedItemIds: string[]; // keyed as `${formTypeOrCustomFormId}:${itemId}`
  domainCategory?: TqfDomainCategory;
  subGroupLabel?: string;
  assessmentMethod?: string;
  instrumentType?: string;
  passingCriterion?: string;
  minPassPercent?: number;
}

export interface CourseGradingConfig {
  courseCode: string;
  courseName: string;
  credits: number;
  creditStructureLabel?: string;
  enabledForms: EvaluationFormType[];
  enabledItems: Record<EvaluationFormType, string[]>;
  customItems?: Partial<Record<EvaluationFormType, CustomEvaluationItem[]>>;
  customForms?: CustomEvaluationFormDef[];
  itemGradeMapping?: Record<string, string>; // `${formTypeOrCustomFormId}:${itemId}` -> BuiltInGradeTarget | CustomGradeGroup.id
  customGradeGroups?: CustomGradeGroup[];
  builtInBucketTqfMeta?: Partial<Record<BuiltInGradeTarget, TqfBucketMeta>>;
  subrotations: string[];
  weights: CourseWeightConfig;
  mplPercent: number;
  formEMinPercent: number;
  writtenMinPercent: number;
  osceMinPercent: number;
  strictMedicalMpl: boolean; // If true: < MPL => F; else C starts at MPL with D+/D below
  enforceAttitudeGate: boolean; // Form E / Form C Ethics fail => F
}

export interface StudentCourseScore {
  id: string;
  studentId: string;
  studentName: string;
  yearLevel: AcademicYearLevel;
  courseCode: string;
  formA: number | null; // 0-100%
  formB: number | null; // 0-100%
  formC: number | null; // 0-100%
  wellBaby: number | null; // 0-100%
  formE: number | null; // 0-100%
  osce: number | null; // 0-100%
  writtenExam: number | null; // 0-100%
  customGroupScores?: Record<string, number | null>;
  attitudeGatePassed: boolean;
  absenceDays: number;
}

export interface LeaveRequest {
  id: string;
  studentId: string;
  studentName: string;
  leaveType: 'ลาป่วย' | 'ลากิจ' | 'ลาประชุมวิชาการ';
  dateRange: string;
  daysCount: number;
  department: string;
  reason: string;
  status: 'รออนุมัติ' | 'อนุมัติแล้ว' | 'ไม่อนุมัติ';
  submittedAt: string;
}

export interface PreceptorFeedback {
  id: string;
  department: string;
  courseCode?: string;
  preceptorName: string;
  rotationPeriod: string;
  teachingScore: number; // 1-5
  feedbackScore: number; // 1-5
  atmosphereScore: number; // 1-5
  safetyCultureScore?: number; // 1-5
  comment: string;
  submittedAt: string;
}

export type StudentPhotoMap = Record<string, string>;

export interface ClinicalSkillMasteryItem {
  id: string;
  code: string;
  procedureName: string;
  procedureNameEn: string;
  department: string;
  yearLevel: AcademicYearLevel;
  requiredLevel: 'Perform Independently' | 'Perform under Supervision' | 'Assist';
  studentPracticed: boolean;
  studentSelfNote?: string;
  studentMarkedAt?: string;
  facultyValidated: boolean;
  facultySignerName?: string;
  facultySignatureRef?: string;
  facultySignatureImage?: string;
  validatedAt?: string;
}

export type RoomAvailabilityStatus = 'พร้อมใช้งาน' | 'ปิดปรับปรุง';

export interface RoomResource {
  id: string;
  roomCode?: string;
  name: string;
  location: string;
  capacity: number;
  roomType: 'Conference Room' | 'Study Group Room' | 'Simulation Briefing';
  equipment: string[];
  photoUrl?: string;
  galleryUrls?: string[];
  description?: string;
  highlights?: string[];
  recommendedFor?: string;
  roomStatus?: RoomAvailabilityStatus;
}

export type RoomBookingDurationMode =
  | 'single_slot'
  | 'custom_time'
  | 'half_morning'
  | 'half_afternoon'
  | 'full_day'
  | 'multi_day';

export interface RoomEquipmentItem {
  id: string;
  name: string;
  category: 'โสตทัศนูปกรณ์' | 'อุปกรณ์ฝึกทักษะคลินิก' | 'การประชุมทางไกล';
  totalUnits: number;
  note?: string;
}

export interface RoomEquipmentRequestItem {
  equipmentId: string;
  equipmentName: string;
  quantity: number;
}

export type RoomBookingNotificationStage =
  | 'request_day'
  | 'day_before'
  | 'booking_day'
  | 'approval_decision'
  | 'booking_cancelled';

export interface RoomBooking {
  id: string;
  roomId: string;
  dateIso: string;
  endDateIso?: string;
  timeSlot: string;
  customStartTime?: string;
  customEndTime?: string;
  coveredTimeSlots?: string[];
  durationMode?: RoomBookingDurationMode;
  bookingDates?: string[];
  recurrenceLabel?: string;
  title: string;
  bookingReason?: string;
  bookedBy: string;
  bookedByRole: UserRole;
  attendeesCount: number;
  purpose: 'กลุ่มติว / Study Group' | 'ประชุมวิชาการ / Journal Club' | 'เตรียมสอบ OSCE / Case Review';
  status: 'รออนุมัติ' | 'ยืนยันการจอง' | 'ไม่อนุมัติ' | 'ยกเลิกแล้ว';
  requesterEmail?: string;
  requesterLineId?: string;
  requesterTelegramChatId?: string;
  approvedBy?: string;
  rejectionNote?: string;
  notificationLog?: string;
  requestedAtIso?: string;
  requestedDateIso?: string;
  reminderSentKeys?: string[];
  lastReminderLabel?: string;
  requestedEquipment?: RoomEquipmentRequestItem[];
  checkedInAt?: string;
  checkInMethod?: 'qr_scan' | 'manual';
  autoReleasedAt?: string;
  attachmentUrl?: string;
  attachmentName?: string;
}

export interface ClinicalReferenceMaterial {
  id: string;
  callNumber: string;
  title: string;
  category: 'ตำราแพทย์มาตรฐาน' | 'คู่มือแนวทางเวชปฏิบัติ' | 'อุปกรณ์ฝึกทักษะ / ชุดตรวจ';
  department: string;
  totalCopies: number;
  availableCopies: number;
  shelfLocation: string;
  loanDays: number;
}

export interface ReferenceCheckoutRecord {
  id: string;
  materialId: string;
  materialTitle: string;
  callNumber: string;
  borrowerName: string;
  borrowerRole: UserRole;
  checkedOutDate: string;
  dueDate: string;
  returnedDate?: string;
  status: 'กำลังยืม' | 'คืนแล้ว';
}

export interface SbarHandoffRecord {
  situation: string;
  background: string;
  assessment: string;
  recommendation: string;
  handoffRecipient: string;
  shiftWindow: string;
  savedAt: string;
}

export interface BedsideCheckInRecord {
  id: string;
  bedsideCode: string;
  scanKind: 'patient_case' | 'ward_round';
  department: string;
  wardOrUnit: string;
  bedOrRoom: string;
  caseCode: string;
  patientSummary: string;
  diagnosis: string;
  icd10: string;
  supervisingStaff: string;
  studentName: string;
  checkedInAt: string;
  checkedInDate: string;
  reflectionNote?: string;
  clinicalTakeaway?: string;
  roleInEncounter?: ProcedureRole;
  syncedToLogbookId?: string;
  reflectionSavedAt?: string;
  roundingNote?: string;
  roundingKeyVitalsOrLabs?: string;
  roundingTodo?: string;
  roundingPriority?: 'normal' | 'watch';
  roundingUpdatedAt?: string;
  sbarHandoff?: SbarHandoffRecord;
}

export interface MedicalDigestSource {
  title: string;
  uri: string;
  hostname: string;
}

export interface MedicalDigestResponse {
  department: string;
  focusTopic?: string;
  digestTitle: string;
  summaryPoints: string[];
  bedsideTakeaways: string[];
  guidelineReferences: string[];
  rawMarkdown: string;
  sources: MedicalDigestSource[];
  searchQueries: string[];
  generatedAt: string;
  model: string;
}

export type ClinicalBadgeCategory =
  | 'สมรรถนะ EPA'
  | 'หัตถการคลินิก'
  | 'การมีส่วนร่วมทางคลินิก';

export interface ClinicalMilestoneBadge {
  id: string;
  title: string;
  shortTitle: string;
  category: ClinicalBadgeCategory;
  description: string;
  criteriaText: string;
  earned: boolean;
  progressCurrent: number;
  progressTarget: number;
  progressUnit: string;
  tier: 'gold' | 'teal' | 'navy';
  iconKey: 'shield' | 'award' | 'stethoscope' | 'clipboard' | 'users' | 'sparkles';
}

export interface ClinicalQuizQuestion {
  id: string;
  question: string;
  clinicalContext: string;
  options: [string, string, string, string];
  correctIndex: number;
  explanation: string;
  guidelineRef: string;
}

export interface ClinicalQuizResponse {
  quizInstanceId: string;
  department: string;
  dateKey: string;
  quizTitle: string;
  questions: ClinicalQuizQuestion[];
  sources: MedicalDigestSource[];
  searchQueries: string[];
  generatedAt: string;
  model: string;
}

export interface QuizCompletionRecord {
  id: string;
  dateKey: string;
  department: string;
  score: number;
  total: number;
  pointsEarned: number;
  isDailyStreakAwarded: boolean;
  completedAt: string;
}

export interface LearningStreakState {
  totalPoints: number;
  currentStreakDays: number;
  bestStreakDays: number;
  lastCompletedDate: string | null;
  completedDates: string[];
  recentHistory: QuizCompletionRecord[];
}

export interface PeerReviewComment {
  id: string;
  reviewerAlias: string;
  submittedAt: string;
  clinicalReasoningScore: number;
  reflectionDepthScore: number;
  strengths: string;
  suggestions: string;
  helpfulCount: number;
  markedHelpfulByMe?: boolean;
}

export interface PeerReviewEntry {
  id: string;
  anonymizedPeerCode: string;
  cohortYear: AcademicYearLevel;
  date: string;
  department: string;
  setting: ClinicalSetting;
  icd10: string;
  diagnosis: string;
  procedure: string;
  role: ProcedureRole;
  anonymizedPatientSummary: string;
  reflection: string;
  status: LogbookStatus;
  reviews: PeerReviewComment[];
}

export interface PeerReviewFeedbackInput {
  clinicalReasoningScore: number;
  reflectionDepthScore: number;
  strengths: string;
  suggestions: string;
}

export interface FacultyGeneratedQrStation {
  id: string;
  code: string;
  kind: 'ward' | 'procedure';
  department: string;
  wardOrUnit: string;
  procedureName?: string;
  clinicalSetting?: ClinicalSetting;
  defaultRole?: ProcedureRole;
  shiftType?: string;
  note?: string;
  supervisingStaff: string;
  createdBy: string;
  createdAt: string;
  isActive: boolean;
  checkInCount: number;
}

export type AuditLogCategory =
  | 'grading'
  | 'logbook'
  | 'roster'
  | 'rotation'
  | 'admin_crud'
  | 'auth';

export interface AuditLogEntry {
  id: string;
  isoTimestamp: string;
  timestampLabel: string;
  actorName: string;
  actorUsername: string;
  actorRole: UserRole;
  category: AuditLogCategory;
  action: string;
  targetLabel: string;
  detail: string;
}

export interface CourseGradeSignOff {
  courseCode: string;
  courseName: string;
  status: 'draft' | 'officer_verified' | 'chair_signed';
  verifiedBy?: string;
  verifiedAt?: string;
  signedBy?: string;
  signedAt?: string;
  verificationCode?: string;
  note?: string;
}

export type NotificationCategory =
  | 'shift'
  | 'leave'
  | 'logbook'
  | 'exam'
  | 'announcement';

export interface PortalNotificationItem {
  id: string;
  category: NotificationCategory;
  title: string;
  detail: string;
  timeLabel: string;
  urgent?: boolean;
  targetTab: ActiveTab;
  read: boolean;
}

export interface NotificationChannelSettings {
  enableInAppAlerts: boolean;
  enableBrowserPush: boolean;
  webhookEnabled: boolean;
  webhookUrl: string;
  enableEmailNotifications?: boolean;
  approverEmails?: string;
  lineNotifyEnabled?: boolean;
  lineWebhookUrl?: string;
  lineGroupName?: string;
  lineGroupTargetId?: string;
  telegramNotifyEnabled?: boolean;
  telegramChatId?: string;
  telegramWebhookUrl?: string;
  notifyOnBookingRequest?: boolean;
  notifyOnBookingApproval?: boolean;
  notifyOnBookingCancel?: boolean;
  notifyDayBeforeBooking?: boolean;
  notifyOnBookingDay?: boolean;
  notifyOnLogbookReview?: boolean;
  notifyOnLeaveOrSwap?: boolean;
  notifyOnEarlyWarning?: boolean;
  notifyOnOsceExam?: boolean;
  messageHeaderPrefix?: string;
  messageFooterNote?: string;
  alertBeforeShiftHours: number;
}

export interface RotationScheduleBlock {
  id: string;
  academicYear: AcademicYearLevel;
  groupName: string;
  departmentCode: string;
  departmentName: string;
  blockIndex: number;
  startDateIso: string;
  endDateIso: string;
  weeks: number;
  supervisingStaff: string;
  studentNames: string[];
  hasHolidayOverlap?: boolean;
  holidayNote?: string;
}

export interface CohortStudentRecord {
  studentId: string;
  studentName: string;
  yearLevel: AcademicYearLevel;
  group: string;
  photoUrl?: string;
  advisorName?: string;
  contactInfo?: string;
  status?: 'กำลังศึกษา' | 'ฝึกปฏิบัติคลินิก' | 'พักการศึกษา';
}

export type ClinicalPersonnelCategory = 'intern' | 'preceptor' | 'resident';

export type PersonnelYearTag =
  | 'ปี 1'
  | 'ปี 2'
  | 'ปี 3'
  | 'ดูแลปี 4'
  | 'ดูแลปี 5'
  | 'ดูแลปี 6 (Extern)'
  | 'ประจำกลุ่มงาน';

export interface ClinicalPersonnelRecord {
  id: string;
  personnelCode: string;
  fullName: string;
  photoUrl?: string;
  category: ClinicalPersonnelCategory;
  yearLevel: PersonnelYearTag;
  department: string;
  currentWard: string;
  medicalLicenseNo: string;
  institutionOrBoard: string;
  phoneOrPager: string;
  email?: string;
  clinicSchedule?: string;
  advisoryTopics?: string[];
  supervisingNote: string;
  status:
    | 'ปฏิบัติงานปกติ'
    | 'หมุนเวียน รพ.ชุมชน'
    | 'ออกตรวจ OPD / OR'
    | 'ลาศึกษาต่อ/ประชุม';
}

export type PortalUsageCategory =
  | 'login'
  | 'navigation'
  | 'logbook'
  | 'roster'
  | 'assessment'
  | 'library'
  | 'admin';

export interface PortalUsageEvent {
  id: string;
  isoTimestamp: string;
  dateKey: string; // YYYY-MM-DD (Asia/Bangkok)
  monthKey: string; // YYYY-MM
  yearBe: number; // e.g., 2569
  hour: number; // 0-23 (Asia/Bangkok)
  actorName: string;
  actorUsername: string;
  role: UserRole;
  category: PortalUsageCategory;
  moduleId: ActiveTab | 'auth' | 'admin';
  moduleLabel: string;
  actionLabel: string;
}

export interface CoreValueItem {
  id: string;
  code: string;
  title: string;
  description: string;
}

export interface HeroCoverSlide {
  id: string;
  title: string;
  subtitle: string;
  category: string;
  url: string;
  objectPositionClass: string;
  isArchitecturalCutout?: boolean;
  isActive?: boolean;
  orderIndex?: number;
}

export interface OrganizationProfileConfig {
  institutionName: string;
  institutionNameEn: string;
  parentAffiliation: string;
  foundingYearBe: string;
  historyIntro: string;
  vision: string;
  missions: string[];
  identity: string;
  motto: string;
  cultureSummary: string;
  coreValues: CoreValueItem[];
  heroImageUrl: string;
  heroCoverSlides?: HeroCoverSlide[];
}

export interface HistoryMilestone {
  id: string;
  yearBe: string;
  title: string;
  description: string;
  highlight?: string;
  orderIndex: number;
}

export type ExecutiveTier = 'top_executive' | 'director' | 'deputy' | 'department_head';

export interface ExecutiveLeaderRecord {
  id: string;
  fullName: string;
  positionTitle: string;
  roleTier: ExecutiveTier;
  department: string;
  qualifications?: string;
  phone?: string;
  email?: string;
  photoUrl?: string;
  bio?: string;
  orderIndex: number;
}

export type SupportStaffDivision =
  | 'ฝ่ายบริหารทั่วไป'
  | 'ฝ่ายวิชาการและหลักสูตร'
  | 'ฝ่ายเทคโนโลยีการศึกษาและ Simulation'
  | 'ฝ่ายกิจการนักศึกษาและหอพัก';

export interface SupportStaffRecord {
  id: string;
  staffCode: string;
  fullName: string;
  positionTitle: string;
  division: SupportStaffDivision;
  responsibility: string;
  phone?: string;
  email?: string;
  photoUrl?: string;
  status: 'ปฏิบัติงานปกติ' | 'ลาศึกษาต่อ/อบรม';
}

export type ActivityCalendarCategory =
  | 'วิชาการ'
  | 'พิธีการ/องค์กร'
  | 'กิจการนักศึกษา'
  | 'ประชุม/อบรม'
  | 'สอบ/ประเมินผล';

export interface ActivityCalendarEvent {
  id: string;
  title: string;
  category: ActivityCalendarCategory;
  isoDate: string;
  endDateIso?: string;
  timeRange: string;
  location: string;
  organizer: string;
  targetAudience: string;
  description: string;
  status: 'เปิดรับลงทะเบียน' | 'กำลังจะมาถึง' | 'เสร็จสิ้น';
}

export type ActivityGalleryCategory =
  | 'อบรม Simulation'
  | 'กิจกรรมวิชาการ'
  | 'บริการชุมชน/ปฐมนิเทศ'
  | 'ผลงานและรางวัล';

export interface ActivityGalleryLink {
  label: string;
  url: string;
}

export interface ActivityGalleryItem {
  id: string;
  title: string;
  category: ActivityGalleryCategory;
  dateLabel: string;
  location: string;
  caption: string;
  imageUrl: string;
  extraImageUrls?: string[];
  externalLinks?: ActivityGalleryLink[];
  organizerUnit: string;
  featured?: boolean;
}

export interface PdpaConsentRecord {
  policyVersion: string;
  analyticsAccepted: boolean;
  clinicalDataAccepted: boolean;
  consentedAtIso: string;
  displayName: string;
  role: UserRole | 'visitor';
}

export type PdpaRightRequestType =
  | 'access_copy'
  | 'rectification'
  | 'erasure_restrict';

export type PdpaRightRequestStatus =
  | 'รอดำเนินการ'
  | 'กำลังตรวจสอบ'
  | 'ดำเนินการแล้ว'
  | 'ปฏิเสธคำร้อง';

export interface PdpaDataRequest {
  id: string;
  requesterUsername: string;
  requesterName: string;
  requesterRole: UserRole | 'visitor';
  requestType: PdpaRightRequestType;
  targetSection?: string;
  detail: string;
  submittedAtIso?: string;
  submittedAtLabel: string;
  status: PdpaRightRequestStatus;
  resolutionNote?: string;
  resolvedBy?: string;
  resolvedAtLabel?: string;
}

export type PortalTemplateId =
  | 'moph_jade_luxe'
  | 'royal_sapphire_luxe'
  | 'royal_navy'
  | 'clinical_emerald'
  | 'academic_crimson'
  | 'warm_editorial'
  | 'slate_modern';

export interface SiteBrandingConfig {
  templateId: PortalTemplateId;
  siteName: string;
  siteShortName: string;
  siteSubtitle: string;
  footerAddress: string;
  logoUrl: string;
  faviconUrl: string;
}

export type EntryPromoMediaMode = 'both' | 'video' | 'image' | 'text_only';
export type EntryPromoFrequency = 'every_visit' | 'once_per_session' | 'once_per_day';
export type EntryPromoThemeVariant =
  | 'jade_gold'
  | 'sapphire_gold'
  | 'pearl_glass'
  | 'obsidian_luxe';

export interface EntryPromoPopupConfig {
  enabled: boolean;
  mediaMode: EntryPromoMediaMode;
  themeVariant: EntryPromoThemeVariant;
  displayFrequency: EntryPromoFrequency;
  kicker: string;
  headline: string;
  bodyText: string;
  imageUrl: string;
  imageCaption?: string;
  videoUrl: string;
  videoAutoplay?: boolean;
  videoMuted?: boolean;
  ctaLabel: string;
  ctaActionType: 'enter_site' | 'navigate_tab' | 'external_url';
  ctaTargetTab?: ActiveTab;
  ctaTargetSubSection?: HomeSubSection;
  ctaExternalUrl?: string;
  updatedAtLabel?: string;
}

export interface AcademicAdvisingNote {
  id: string;
  studentId: string;
  studentName: string;
  advisorName: string;
  riskReasons: string[];
  actionPlan: string;
  followUpDate: string;
  status: 'ติดตามต่อเนื่อง' | 'นัดพบด่วน' | 'ดีขึ้นแล้ว';
  createdAtIso: string;
  createdAtLabel: string;
}

export interface NotificationDeliveryRecord {
  id: string;
  bookingId?: string;
  channel: 'email' | 'line' | 'telegram' | 'webhook';
  recipient: string;
  subject: string;
  message: string;
  status: 'sent' | 'queued_relay' | 'unconfigured' | 'failed';
  timestampIso: string;
  timestampLabel: string;
  actorName: string;
  detail?: string;
}

export interface PortalSnapshotSummary {
  id: string;
  createdAtIso: string;
  createdAtLabel: string;
  createdBy: string;
  reason: string;
  keyCount: number;
  sizeKb: number;
}

export interface VerifiableDocumentRecord {
  code: string;
  studentId: string;
  studentName: string;
  yearLevel: AcademicYearLevel;
  issuedBy: string;
  issuedAtLabel: string;
  issuedAtIso: string;
  approvedLogbookCount: number;
  gpaLabel: string;
  quotaPercent: number;
  checksum: string;
}

export type CustomMenuPlacement = 'header' | 'submenu' | 'hub' | 'footer';
export type CustomMenuTargetType = 'external_url' | 'custom_page';
export type CustomExternalPageDisplayMode = 'embed_iframe' | 'embed_media' | 'portal_card';
export type CustomExternalIconKey =
  | 'globe'
  | 'external_link'
  | 'file_text'
  | 'image'
  | 'video'
  | 'book_open'
  | 'calendar'
  | 'award'
  | 'building'
  | 'clipboard';

export interface CustomExternalPage {
  id: string;
  slug: string;
  title: string;
  subtitle?: string;
  description?: string;
  externalUrl: string;
  displayMode: CustomExternalPageDisplayMode;
  iconKey?: CustomExternalIconKey;
  isActive: boolean;
  openLinkLabel?: string;
  updatedAtLabel?: string;
}

export interface CustomNavMenuItem {
  id: string;
  label: string;
  subtitle?: string;
  targetType: CustomMenuTargetType;
  externalUrl?: string;
  customPageId?: string;
  openInNewTab?: boolean;
  placements: CustomMenuPlacement[];
  iconKey?: CustomExternalIconKey;
  isActive: boolean;
  orderIndex: number;
}


