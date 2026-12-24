import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Building2,
  CalendarDays,
  Camera,
  CheckCircle2,
  ClipboardList,
  Clock,
  ExternalLink,
  LayoutGrid,
  Link2,
  Lock,
  Megaphone,
  Paperclip,
  Pin,
  Plus,
  Search,
  Settings2,
  Upload,
  Users,
} from 'lucide-react';
import {
  ActiveTab,
  ActivityCalendarEvent,
  ActivityGalleryItem,
  Announcement,
  BedsideCheckInRecord,
  ClinicalDepartment,
  ClinicalMilestoneBadge,
  ClinicalPersonnelRecord,
  ClinicalReferenceMaterial,
  CohortStudentRecord,
  ConferenceEvent,
  CourseGrade,
  CourseGradingConfig,
  CustomExternalPage,
  CustomNavMenuItem,
  DutyShift,
  ExecutiveLeaderRecord,
  HistoryMilestone,
  HomeSubSection,
  LearningStreakState,
  LogbookEntry,
  NotificationChannelSettings,
  OrganizationProfileConfig,
  OsceEvaluationRecord,
  OsceExam,
  PortalLanguage,
  PortalUsageEvent,
  ProcedureQuota,
  PublicOfficialDocument,
  QuizCompletionRecord,
  ReferenceCheckoutRecord,
  RoomBooking,
  RoomBookingNotificationStage,
  RoomEquipmentItem,
  RoomResource,
  SiteBrandingConfig,
  StudentCourseScore,
  StudentPhotoMap,
  SupportStaffRecord,
  UserRole,
} from '../types/medicalSchool';
import { sanitizeExternalMenuUrl } from '../utils/externalMenuUtils';
import { CustomExternalIcon } from './CustomExternalIcon';
import { sanitizeAttachmentUrl, validatePdfFileAndReadDataUrl } from '../utils/attachmentUtils';
import { IMAGE_ASSETS } from '../data/initialMedicalData';
import { AcademicPortfolioSnapshot } from './AcademicPortfolioSnapshot';
import { ActivityCalendarPanel } from './ActivityCalendarPanel';
import { ActivityGalleryPanel } from './ActivityGalleryPanel';
import { AgencyLogo } from './AgencyLogo';
import { CampusContactSection } from './CampusContactSection';
import { CsvImportPresetKey } from '../utils/csvImportUtils';
import { DirectoryCategoryTab } from './ClinicalPersonnelDirectoryPanel';
import { BadgeGlyph } from './ClinicalMilestoneBadgesPanel';
import { ClinicalCaseDensityMap } from './ClinicalCaseDensityMap';
import { ClinicalCaseDiversityPanel } from './ClinicalCaseDiversityPanel';
import { ClinicalKnowledgeCheckPanel } from './ClinicalKnowledgeCheckPanel';
import { DailyMedicalDigestPanel } from './DailyMedicalDigestPanel';
import { DepartmentFacultyDirectoryPanel } from './DepartmentFacultyDirectoryPanel';
import { HeroCoverShowcase } from './HeroCoverShowcase';
import { HomeInstitutionalSections } from './HomeInstitutionalSections';
import { NotificationsPanel } from './NotificationsPanel';
import { PublicDocumentCenter } from './PublicDocumentCenter';
import { PublicNewsDetailModal } from './PublicNewsDetailModal';
import { ResilientImage } from './ResilientImage';
import {
  NewRoomBookingInput,
  ResourceBookingPanel,
  RoomBookingReviewOptions,
} from './ResourceBookingPanel';
import {
  RoomBookingDispatchResult,
  RoomBookingReminderSweepResult,
} from '../utils/portalSyncClient';
import { StudentAvatar } from './StudentAvatar';
import { UsageAnalyticsDashboard } from './UsageAnalyticsDashboard';
import { WardRotationCalendar } from './WardRotationCalendar';
import { WorkforceCohortDashboard } from './WorkforceCohortDashboard';

interface OverviewSectionProps {
  role: UserRole;
  isAuthenticated?: boolean;
  homeSubSection: HomeSubSection;
  onSelectHomeSubSection: (sub: HomeSubSection) => void;
  currentStudentId: string;
  currentStudentName?: string;
  authenticatedDisplayName?: string;
  cohortStudents: CohortStudentRecord[];
  clinicalPersonnel: ClinicalPersonnelRecord[];
  departments: ClinicalDepartment[];
  studentPhotos: StudentPhotoMap;
  usageEvents: PortalUsageEvent[];
  orgProfile: OrganizationProfileConfig;
  siteBranding?: SiteBrandingConfig;
  historyMilestones: HistoryMilestone[];
  executives: ExecutiveLeaderRecord[];
  supportStaff: SupportStaffRecord[];
  activityEvents: ActivityCalendarEvent[];
  activityGallery: ActivityGalleryItem[];
  onSaveActivityGallery?: (next: ActivityGalleryItem[]) => void;
  rooms: RoomResource[];
  roomTimeSlots: string[];
  roomBookings: RoomBooking[];
  roomEquipment?: RoomEquipmentItem[];
  defaultUserEmail?: string;
  notificationSettings?: NotificationChannelSettings;
  onBookRoom: (booking: NewRoomBookingInput) => boolean;
  onCancelRoomBooking: (bookingId: string) => void;
  onCheckInRoomBooking?: (bookingId: string, method: 'qr_scan' | 'manual') => void;
  onAutoReleaseRoomNoShows?: () => number;
  onReviewRoomBooking?: (
    bookingId: string,
    decision: 'ยืนยันการจอง' | 'ไม่อนุมัติ',
    options?: RoomBookingReviewOptions
  ) => Promise<RoomBookingDispatchResult | void> | void;
  onRunRoomRemindersSweep?: (options?: {
    manual?: boolean;
  }) => Promise<RoomBookingReminderSweepResult | void> | void;
  onSendRoomStageReminder?: (
    bookingId: string,
    stage: RoomBookingNotificationStage
  ) => Promise<RoomBookingDispatchResult | void> | void;
  referenceMaterials: ClinicalReferenceMaterial[];
  referenceCheckouts: ReferenceCheckoutRecord[];
  onCheckoutMaterial: (materialId: string) => void;
  onReturnMaterial: (checkoutId: string) => void;
  onOpenStudentDirectory: () => void;
  onOpenPersonnelDirectory: (category: DirectoryCategoryTab, yearFilter?: string) => void;
  onOpenAdminBackOffice?: () => void;
  onOpenAdminSection?: (domain: string, subEntity: string) => void;
  onOpenCsvImport?: (presetKey?: CsvImportPresetKey) => void;
  conferences: ConferenceEvent[];
  onToggleConferenceCheckIn: (id: string) => void;
  announcements: Announcement[];
  onAddAnnouncement: (ann: Omit<Announcement, 'id' | 'date'>) => void;
  exams: OsceExam[];
  evaluations: OsceEvaluationRecord[];
  courseGrades: CourseGrade[];
  studentScores: StudentCourseScore[];
  gradingConfigs: CourseGradingConfig[];
  bedsideCheckIns: BedsideCheckInRecord[];
  logbookEntries: LogbookEntry[];
  quotas?: ProcedureQuota[];
  shifts: DutyShift[];
  badges: ClinicalMilestoneBadge[];
  learningStreak: LearningStreakState;
  onCompleteClinicalQuiz: (result: {
    department: string;
    score: number;
    total: number;
  }) => QuizCompletionRecord;
  onNavigateTab: (tab: ActiveTab) => void;
  onOpenNewLogbook: () => void;
  onSubmitLogbookToDoctor?: (doctor: ClinicalPersonnelRecord) => void;
  onRequireLogin?: () => void;
  onNotify?: (msg: string) => void;
  language?: PortalLanguage;
  publicDocuments?: PublicOfficialDocument[];
  onIncrementDocumentDownload?: (docId: string) => void;
  onOpenPortfolioVerifyModal?: () => void;
  customNavMenus?: CustomNavMenuItem[];
  customExternalPages?: CustomExternalPage[];
  onOpenCustomPage?: (pageId: string) => void;
}

const HOME_SUBSECTION_TITLES: Record<HomeSubSection, string> = {
  all: 'หน้าหลักทั้งหมด',
  history: 'ประวัติความเป็นมาของหน่วยงาน',
  vision: 'วิสัยทัศน์ · พันธกิจ · อัตลักษณ์ · วัฒนธรรมและค่านิยมองค์กร',
  executives: 'ผังทำเนียบผู้บริหาร',
  faculty: 'ทำเนียบอาจารย์แพทย์แต่ละสาขา แยกตามกลุ่มงาน',
  staff: 'เจ้าหน้าที่ศูนย์แพทยศาสตรศึกษาชั้นคลินิก',
  news: 'ข่าวประชาสัมพันธ์และประกาศศูนย์แพทยฯ',
  documents: 'ศูนย์รวมเอกสารราชการและแบบฟอร์ม ศศค.',
  calendar: 'ปฏิทินกิจกรรมและตารางเวรวิชาการ',
  rooms: 'ระบบจองห้องเรียนและห้องประชุมออนไลน์',
  gallery: 'ภาพกิจกรรมต่างๆ ศูนย์แพทยฯ',
  directory: 'รายชื่อ นศพ. / แพทย์ Intern / พี่เลี้ยง / ประจำบ้าน',
  usage: 'แดชบอร์ดสถิติการเข้าใช้งานระบบ',
  contact: 'แผนที่อาคาร ศศค. และช่องทางติดต่อแยกฝ่าย',
};

export function OverviewSection({
  role,
  isAuthenticated = true,
  homeSubSection,
  onSelectHomeSubSection,
  currentStudentId,
  currentStudentName = 'นศพ.ธนภัทร ศรีสุรินทร์',
  authenticatedDisplayName,
  cohortStudents,
  clinicalPersonnel,
  departments,
  studentPhotos,
  usageEvents,
  orgProfile,
  siteBranding,
  historyMilestones,
  executives,
  supportStaff,
  activityEvents,
  activityGallery,
  onSaveActivityGallery,
  rooms,
  roomTimeSlots,
  roomBookings,
  roomEquipment = [],
  defaultUserEmail,
  notificationSettings,
  onBookRoom,
  onCancelRoomBooking,
  onCheckInRoomBooking,
  onAutoReleaseRoomNoShows,
  onReviewRoomBooking,
  onRunRoomRemindersSweep,
  onSendRoomStageReminder,
  referenceMaterials,
  referenceCheckouts,
  onCheckoutMaterial,
  onReturnMaterial,
  onOpenStudentDirectory,
  onOpenPersonnelDirectory,
  onOpenAdminBackOffice,
  onOpenAdminSection,
  onOpenCsvImport,
  conferences,
  onToggleConferenceCheckIn,
  announcements,
  onAddAnnouncement,
  exams,
  evaluations,
  courseGrades,
  studentScores,
  gradingConfigs,
  bedsideCheckIns,
  logbookEntries,
  quotas = [],
  shifts,
  badges,
  learningStreak,
  onCompleteClinicalQuiz,
  onNavigateTab,
  onOpenNewLogbook,
  onSubmitLogbookToDoctor,
  onRequireLogin,
  onNotify,
  language = 'th',
  publicDocuments = [],
  onIncrementDocumentDownload,
  onOpenPortfolioVerifyModal,
  customNavMenus = [],
  customExternalPages = [],
  onOpenCustomPage,
}: OverviewSectionProps) {
  const [annFilter, setAnnFilter] = useState<'ทั้งหมด' | Announcement['category']>('ทั้งหมด');
  const [annSearch, setAnnSearch] = useState('');
  const [selectedNews, setSelectedNews] = useState<Announcement | null>(null);
  const [deepLinkChecked, setDeepLinkChecked] = useState(false);
  const [showNewAnnForm, setShowNewAnnForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const [newCat, setNewCat] = useState<Announcement['category']>('วิชาการ');
  const [newSummary, setNewSummary] = useState('');
  const [newFullContent, setNewFullContent] = useState('');
  const [newTargetAudience, setNewTargetAudience] = useState('นักศึกษาแพทย์ ปี 4–6 และอาจารย์แพทย์');
  const [newIsPinned, setNewIsPinned] = useState(false);
  const [newAnnAttachmentUrl, setNewAnnAttachmentUrl] = useState('');
  const [newAnnAttachmentName, setNewAnnAttachmentName] = useState('');
  const [newAnnPdfError, setNewAnnPdfError] = useState<string | null>(null);

  useEffect(() => {
    if (deepLinkChecked || announcements.length === 0) return;
    try {
      const params = new URLSearchParams(window.location.search);
      const newsId = params.get('news');
      if (newsId) {
        const matched = announcements.find((a) => a.id === newsId);
        if (matched) {
          setSelectedNews(matched);
        }
      }
    } catch {
      // Ignore URL parse error
    } finally {
      setDeepLinkChecked(true);
    }
  }, [announcements, deepLinkChecked]);

  const filteredAnnouncements = useMemo(() => {
    const q = annSearch.trim().toLowerCase();
    return announcements
      .filter((a) => {
        const matchCat = annFilter === 'ทั้งหมด' || a.category === annFilter;
        const matchQ =
          !q ||
          a.title.toLowerCase().includes(q) ||
          a.summary.toLowerCase().includes(q) ||
          a.author.toLowerCase().includes(q);
        return matchCat && matchQ;
      })
      .sort((a, b) => Number(Boolean(b.isPinned)) - Number(Boolean(a.isPinned)));
  }, [announcements, annFilter, annSearch]);

  const handleCreateAnnouncement = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTitle.trim() || !newSummary.trim()) return;
    const safePdfUrl = sanitizeAttachmentUrl(newAnnAttachmentUrl);
    if (newAnnAttachmentUrl.trim() && !safePdfUrl) {
      setNewAnnPdfError('ลิงก์เอกสาร PDF ไม่ถูกต้อง (รองรับเฉพาะ https://, http:// หรือไฟล์ PDF)');
      return;
    }
    onAddAnnouncement({
      title: newTitle.trim(),
      category: newCat,
      author:
        authenticatedDisplayName ??
        (role === 'faculty'
          ? 'นพ. เอกรัตน์ วัฒนสุรินทร์'
          : role === 'course_officer'
            ? 'นักวิชาการประจำรายวิชา ศศค. รพ.สุรินทร์'
            : 'สำนักงานศูนย์แพทยศาสตรศึกษาชั้นคลินิก รพ.สุรินทร์'),
      summary: newSummary.trim(),
      fullContent: newFullContent.trim() || undefined,
      targetAudience: newTargetAudience.trim() || undefined,
      isPinned: newIsPinned,
      attachmentUrl: safePdfUrl,
      attachmentName: safePdfUrl ? (newAnnAttachmentName.trim() || 'เอกสารแนบประกาศ.pdf') : undefined,
    });
    setNewTitle('');
    setNewSummary('');
    setNewFullContent('');
    setNewTargetAudience('นักศึกษาแพทย์ ปี 4–6 และอาจารย์แพทย์');
    setNewIsPinned(false);
    setNewAnnAttachmentUrl('');
    setNewAnnAttachmentName('');
    setNewAnnPdfError(null);
    setShowNewAnnForm(false);
  };

  const approvedLogbookCount = logbookEntries.filter((e) => e.status === 'approved').length;
  const uploadedPhotoCount = cohortStudents.filter((s) => Boolean(studentPhotos[s.studentId])).length;
  const spotlightStudents = cohortStudents.filter((s) => Boolean(studentPhotos[s.studentId])).slice(0, 6);
  const activeStudent = cohortStudents.find((s) => s.studentId === currentStudentId);
  const isBackOfficeManager =
    isAuthenticated && (role === 'admin' || role === 'course_officer');
  const earnedBadges = badges.filter((b) => b.earned);

  const year4Count = cohortStudents.filter((s) => s.yearLevel === '4').length;
  const year5Count = cohortStudents.filter((s) => s.yearLevel === '5').length;
  const year6Count = cohortStudents.filter((s) => s.yearLevel === '6').length;
  const internCount = clinicalPersonnel.filter((p) => p.category === 'intern').length;
  const preceptorCount = clinicalPersonnel.filter((p) => p.category === 'preceptor').length;
  const residentCount = clinicalPersonnel.filter((p) => p.category === 'resident').length;

  const isAllMode = homeSubSection === 'all';
  const showHistory = isAllMode || homeSubSection === 'history';
  const showVision = isAllMode || homeSubSection === 'vision';
  const showExecutives = isAllMode || homeSubSection === 'executives';
  const showFaculty = isAllMode || homeSubSection === 'faculty';
  const showStaff = isAllMode || homeSubSection === 'staff';
  const showNews = isAllMode || homeSubSection === 'news';
  const showDocuments = isAllMode || homeSubSection === 'documents';
  const showCalendar = isAllMode || homeSubSection === 'calendar';
  const showRooms = isAllMode || homeSubSection === 'rooms';
  const showGallery = isAllMode || homeSubSection === 'gallery';
  const showDirectory = isAllMode || homeSubSection === 'directory';
  const showUsage = isAllMode || homeSubSection === 'usage';
  const showContact = isAllMode || homeSubSection === 'contact';
  const showClinical = isAllMode;

  const menuCategories = [
    {
      id: 'institution',
      title: '01. ข้อมูลองค์กรและคณาจารย์',
      subtitle: 'ประวัติ · วิสัยทัศน์ · ผู้บริหาร · อาจารย์ · เจ้าหน้าที่',
      icon: Building2,
      items: [
        {
          label: 'ประวัติความเป็นมา & วิสัยทัศน์องค์กร',
          onClick: () => onSelectHomeSubSection('history'),
        },
        {
          label: `อาจารย์แพทย์แยกกลุ่มงาน (${preceptorCount} ท่าน / ${departments.length} สาขา)`,
          onClick: () => onSelectHomeSubSection('faculty'),
        },
        {
          label: `ทำเนียบผู้บริหาร (${executives.length}) & เจ้าหน้าที่ (${supportStaff.length})`,
          onClick: () => onSelectHomeSubSection('executives'),
        },
      ],
    },
    {
      id: 'news_facilities',
      title: '02. ข่าวสาร ปฏิทิน & จองห้อง',
      subtitle: 'ประชาสัมพันธ์ · ปฏิทิน · จองห้อง · ภาพกิจกรรม',
      icon: CalendarDays,
      items: [
        {
          label: `ข่าวประชาสัมพันธ์ศูนย์ฯ (${announcements.length})`,
          onClick: () => onSelectHomeSubSection('news'),
        },
        {
          label: `ปฏิทินกิจกรรม (${activityEvents.length}) & ภาพกิจกรรม (${activityGallery.length})`,
          onClick: () => onSelectHomeSubSection('calendar'),
        },
        {
          label: `ระบบจองห้องเรียน/ประชุมออนไลน์ (${rooms.length} ห้อง)`,
          onClick: () => onSelectHomeSubSection('rooms'),
        },
      ],
    },
    {
      id: 'people',
      title: '03. บุคลากรคลินิกและสถิติระบบ',
      subtitle: 'รายชื่อแยกชั้นปี/บทบาท · สถิติเข้าใช้',
      icon: Users,
      items: [
        {
          label: 'ค้นหารายชื่อ นศพ. / Intern / ประจำบ้าน',
          onClick: () => onSelectHomeSubSection('directory'),
        },
        {
          label: 'แดชบอร์ดสถิติ ปี / เดือน / วัน',
          onClick: () => onSelectHomeSubSection('usage'),
        },
        {
          label: isAuthenticated
            ? 'ทำเนียบเต็ม & รูปถ่ายสมาชิกทั้งหมด'
            : 'ทำเนียบแพทย์ Intern · ประจำบ้าน',
          onClick: () =>
            isAuthenticated
              ? onOpenPersonnelDirectory('student', 'ทั้งหมด')
              : onOpenPersonnelDirectory('intern', 'ทั้งหมด'),
        },
      ],
    },
    {
      id: 'clinical',
      title: '04. การเรียนคลินิก ประเมินผล & Admin',
      subtitle: 'ตารางเวร · E-Logbook · OSCE · หลังบ้าน',
      icon: ClipboardList,
      items: [
        {
          label: 'ตารางหมุนเวียนวอร์ด & หลักสูตร',
          onClick: () => onNavigateTab('curriculum'),
        },
        {
          label: isAuthenticated
            ? 'E-Logbook · ประเมิน OSCE/EPA & MPL'
            : 'E-Logbook · ประเมิน OSCE/EPA (ต้องเข้าสู่ระบบ)',
          onClick: () => onNavigateTab('assessment'),
        },
        ...(isAuthenticated && role === 'admin' && onOpenAdminBackOffice
          ? [
              {
                label: 'ระบบหลังบ้านจัดการข้อมูลทั้งหมด (Admin)',
                onClick: onOpenAdminBackOffice,
              },
            ]
          : [
              {
                label: 'คลัง CPG · วิจัย R2R & ยืมตำราแพทย์',
                onClick: () => onNavigateTab('library'),
              },
            ]),
      ],
    },
  ];

  return (
    <div className="space-y-9">
      {/* Focused Submenu Breadcrumb Header when user selects a specific submenu */}
      {!isAllMode && (
        <div className="clinical-surface rounded-xl px-5 py-3.5 flex flex-wrap items-center justify-between gap-3 animate-med-fade-up">
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-semibold med-text-accent">กำลังแสดงหมวด:</span>
            <h2 className="text-sm sm:text-base font-bold med-text-deep">
              {HOME_SUBSECTION_TITLES[homeSubSection]}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            {homeSubSection === 'executives' && (
              <>
                <button
                  type="button"
                  onClick={() => onSelectHomeSubSection('faculty')}
                  className="px-3 py-1.5 text-xs font-medium med-soft-chip border hover:brightness-95 rounded-lg cursor-pointer"
                >
                  อาจารย์แพทย์แยกกลุ่มงาน →
                </button>
                <button
                  type="button"
                  onClick={() => onSelectHomeSubSection('staff')}
                  className="px-3 py-1.5 text-xs font-medium med-soft-chip border hover:brightness-95 rounded-lg cursor-pointer"
                >
                  ดูทำเนียบเจ้าหน้าที่ →
                </button>
              </>
            )}
            {homeSubSection === 'faculty' && (
              <button
                type="button"
                onClick={() => onSelectHomeSubSection('directory')}
                className="px-3 py-1.5 text-xs font-medium med-soft-chip border hover:brightness-95 rounded-lg cursor-pointer"
              >
                รายชื่อ นศพ. / Intern / ประจำบ้าน →
              </button>
            )}
            {homeSubSection === 'calendar' && (
              <button
                type="button"
                onClick={() => onSelectHomeSubSection('gallery')}
                className="px-3 py-1.5 text-xs font-medium med-soft-chip border hover:brightness-95 rounded-lg cursor-pointer"
              >
                ดูภาพกิจกรรมต่างๆ →
              </button>
            )}
            <button
              type="button"
              onClick={() => onSelectHomeSubSection('all')}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold med-btn-primary rounded-lg cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>กลับหน้าหลักทั้งหมด</span>
            </button>
          </div>
        </div>
      )}

      {/* Institutional Hero Split (Visible on All mode) */}
      {isAllMode && (
        <>
          <section className="rounded-2xl overflow-hidden luxe-hero-frame bg-white animate-med-fade-up">
            <div className="med-gold-hairline w-full" aria-hidden="true" />
            <div className="grid grid-cols-1 lg:grid-cols-12 items-stretch med-hero-shell">
              <div className="lg:col-span-5 p-6 sm:p-9 lg:p-10 flex flex-col justify-between med-hero-surface text-white relative overflow-hidden luxe-gloss-sheen">
                <div className="absolute inset-0 med-hex-grid opacity-55 pointer-events-none" aria-hidden="true" />
                <div
                  className="pointer-events-none -top-20 -right-20 w-56 h-56 rounded-full bg-[radial-gradient(circle,rgba(247,223,146,0.22),transparent_68%)] absolute"
                  aria-hidden="true"
                />

                <div className="space-y-5 relative z-10">
                  <div className="flex flex-wrap items-center gap-3.5">
                    <div className="p-1.5 rounded-2xl luxe-glass-card">
                      <AgencyLogo
                        size="lg"
                        logoUrl={siteBranding?.logoUrl}
                        alt={`โลโก้ ${siteBranding?.siteName ?? orgProfile.institutionName}`}
                        className="animate-med-float"
                      />
                    </div>
                    <div className="space-y-1">
                      <div className="text-xs font-semibold med-text-accent-soft tracking-wide">
                        {siteBranding?.siteSubtitle || orgProfile.parentAffiliation}
                      </div>
                      <svg
                        viewBox="0 0 120 24"
                        className="w-24 h-5 med-text-accent-vivid drop-shadow-[0_0_8px_rgba(245,206,93,0.45)]"
                        fill="none"
                        aria-hidden="true"
                      >
                        <path
                          d="M0 12 H28 L34 12 L38 4 L43 20 L48 8 L53 15 L57 12 H88 L93 5 L98 18 L103 12 H120"
                          stroke="currentColor"
                          strokeWidth="1.75"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          className="animate-med-ecg"
                        />
                      </svg>
                    </div>
                  </div>

                  <h1 className="font-serif text-2xl sm:text-3xl lg:text-[2.25rem] font-bold leading-[1.22] text-white [text-wrap:balance] drop-shadow-[0_3px_14px_rgba(3,16,38,0.72)]">
                    {siteBranding?.siteName || orgProfile.institutionName}
                  </h1>

                  <p className="text-sm sm:text-base text-white/90 leading-relaxed max-w-xl">
                    “{orgProfile.vision}”
                  </p>
                </div>

                <div className="pt-8 flex flex-wrap items-center gap-3 relative z-10">
                  <button
                    type="button"
                    onClick={() => onSelectHomeSubSection('rooms')}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold med-cta-primary rounded-lg transition-all duration-200 hover:-translate-y-0.5 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    จองห้องเรียน/ประชุมออนไลน์
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>

                  <button
                    type="button"
                    onClick={isAuthenticated ? onOpenNewLogbook : () => onRequireLogin?.()}
                    className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-medium text-white bg-white/10 backdrop-blur-md border border-white/30 rounded-lg shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] hover:bg-white/20 hover:border-white/50 transition-all duration-200 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    {!isAuthenticated && <Lock className="w-4 h-4 med-text-accent-soft" aria-hidden="true" />}
                    <span>
                      {isAuthenticated ? 'บันทึกเคส E-Logbook' : 'เข้าสู่ระบบ (E-Logbook · ประเมินผล)'}
                    </span>
                  </button>

                  {isAuthenticated && role === 'admin' && onOpenAdminSection && (
                    <button
                      type="button"
                      onClick={() => onOpenAdminSection('institutional', 'heroCovers')}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold med-cta-primary rounded-lg transition-all duration-200 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>จัดการภาพหน้าปก (เพิ่ม/ลบ/แก้ไข)</span>
                    </button>
                  )}
                </div>
              </div>

              <HeroCoverShowcase orgProfile={orgProfile} siteBranding={siteBranding} />
            </div>

            <div className="med-gold-hairline" aria-hidden="true" />

            {/* 4-Column Institutional Metrics Strip */}
            <div className="grid grid-cols-2 lg:grid-cols-4 divide-y lg:divide-y-0 lg:divide-x divide-slate-200/80 bg-white">
              <button
                type="button"
                onClick={() =>
                  isAuthenticated
                    ? onOpenPersonnelDirectory('student', 'ทั้งหมด')
                    : onSelectHomeSubSection('directory')
                }
                className="p-5 sm:p-6 text-left luxe-metric-tile cursor-pointer group"
              >
                <div className="text-xs font-medium text-slate-500">นักศึกษาแพทย์ชั้นคลินิก</div>
                <div className="mt-1 text-2xl sm:text-3xl font-semibold med-text-primary transition-colors tabular-nums">
                  {cohortStudents.length} คน
                </div>
                <div className="mt-1 text-xs text-slate-500 tabular-nums">
                  ปี 4: {year4Count} · ปี 5: {year5Count} · ปี 6: {year6Count}
                </div>
              </button>
              <button
                type="button"
                onClick={() => onSelectHomeSubSection('faculty')}
                className="p-5 sm:p-6 text-left border-l border-slate-200/80 lg:border-l-0 luxe-metric-tile cursor-pointer group"
              >
                <div className="text-xs font-medium text-slate-500">อาจารย์แพทย์ประจำกลุ่มงาน</div>
                <div className="mt-1 text-2xl sm:text-3xl font-semibold med-text-primary transition-colors tabular-nums">
                  {preceptorCount} ท่าน
                </div>
                <div className="mt-1 text-xs text-slate-500 tabular-nums">
                  แยกตาม {departments.length} กลุ่มงานคลินิก →
                </div>
              </button>
              <button
                type="button"
                onClick={() => onOpenPersonnelDirectory('intern', 'ทั้งหมด')}
                className="p-5 sm:p-6 text-left luxe-metric-tile cursor-pointer group"
              >
                <div className="text-xs font-medium text-slate-500">แพทย์ Intern & แพทย์ประจำบ้าน</div>
                <div className="mt-1 text-2xl sm:text-3xl font-semibold med-text-primary transition-colors tabular-nums">
                  {internCount + residentCount} ท่าน
                </div>
                <div className="mt-1 text-xs text-slate-500 tabular-nums">
                  Intern {internCount} ท่าน · ประจำบ้าน {residentCount} ท่าน
                </div>
              </button>
              <button
                type="button"
                onClick={() => onSelectHomeSubSection('usage')}
                className="p-5 sm:p-6 text-left border-l border-slate-200/80 lg:border-l-0 luxe-metric-tile cursor-pointer group"
              >
                <div className="text-xs font-medium text-slate-500">ยอดเข้าใช้งานพอร์ทัลสะสม</div>
                <div className="mt-1 text-2xl sm:text-3xl font-semibold med-text-accent transition-colors tabular-nums">
                  {usageEvents.length.toLocaleString('th-TH')} ครั้ง
                </div>
                <div className="mt-1 text-xs text-slate-500">ดูสถิติรอบปี · รอบเดือน · รอบวัน →</div>
              </button>
            </div>
          </section>

          {/* Mobile-First Quick-Jump Strip (Compact 1-tap navigation on small screens) */}
          <nav
            aria-label="เมนูลัดบนมือถือ"
            className="lg:hidden -mx-1 px-1 flex items-center gap-2 overflow-x-auto pb-1"
          >
            {(
              [
                { id: 'executives', label: `ผู้บริหาร (${executives.length})` },
                { id: 'faculty', label: `อาจารย์แพทย์ (${preceptorCount})` },
                { id: 'news', label: `ข่าวประกาศ (${announcements.length})` },
                { id: 'rooms', label: `จองห้อง (${rooms.length})` },
                { id: 'calendar', label: 'ปฏิทินกิจกรรม' },
                { id: 'documents', label: 'เอกสารราชการ' },
                { id: 'directory', label: 'รายชื่อบุคลากร' },
                { id: 'contact', label: 'ติดต่อ ศศค.' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectHomeSubSection(item.id)}
                className="px-3.5 py-2 text-xs font-semibold bg-white border med-border-soft med-text-deep rounded-lg shadow-xs hover:bg-emerald-50/60 cursor-pointer whitespace-nowrap shrink-0 tabular-nums"
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Categorized Menu Directory Hub */}
          <section className="clinical-surface rounded-2xl p-6 sm:p-7 space-y-5 animate-med-fade-up-delay-1">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-4 border-b med-soft-divider">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg med-soft-chip border flex items-center justify-center shrink-0 mt-0.5">
                  <LayoutGrid className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-serif text-lg sm:text-xl font-bold med-text-deep">
                    ศูนย์รวมเมนูหน้าหลักจัดหมวดหมู่ตามกลุ่มงาน (Menu & Submenu Hub)
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600">
                    เข้าถึงข้อมูลหน่วยงาน ผู้บริหาร เจ้าหน้าที่ ข่าวสาร ปฏิทิน จองห้อง และคลังภาพได้ทันทีจากซับเมนู
                  </p>
                </div>
              </div>
              {isAuthenticated && role === 'admin' && onOpenAdminSection && (
                <button
                  type="button"
                  onClick={() => onOpenAdminSection('institutional', 'externalMenuPages')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold med-soft-chip border rounded-lg hover:brightness-95 cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>+ สร้างเมนู / หน้าลิงก์ภายนอก</span>
                </button>
              )}
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
              {menuCategories.map((cat) => {
                const Icon = cat.icon;
                return (
                  <div
                    key={cat.id}
                    className="rounded-xl med-soft-panel p-4 flex flex-col justify-between gap-3"
                  >
                    <div className="flex items-start justify-between gap-2 pb-2.5 border-b med-soft-divider">
                      <div>
                        <h3 className="text-sm font-bold med-text-deep">{cat.title}</h3>
                        <p className="text-[11px] text-slate-500 mt-0.5">{cat.subtitle}</p>
                      </div>
                      <Icon className="w-4 h-4 med-text-accent shrink-0 mt-0.5" aria-hidden="true" />
                    </div>

                    <div className="space-y-1.5">
                      {cat.items.map((item) => (
                        <button
                          key={item.label}
                          type="button"
                          onClick={item.onClick}
                          className="w-full flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-white border border-slate-200/80 hover:border-amber-300/80 hover:bg-amber-50/30 text-xs font-medium text-slate-700 hover:text-slate-950 transition-colors cursor-pointer text-left"
                        >
                          <span className="truncate">{item.label}</span>
                          <ArrowRight className="w-3.5 h-3.5 med-text-accent shrink-0" aria-hidden="true" />
                        </button>
                      ))}
                    </div>
                  </div>
                );
              })}
            </div>

            {(() => {
              const activePagesMap = new Map(
                customExternalPages.filter((p) => p.isActive).map((p) => [p.id, p])
              );
              const hubExternalMenus = customNavMenus
                .filter((m) => {
                  if (!m.isActive || !m.placements.includes('hub')) return false;
                  if (m.targetType === 'custom_page') {
                    return Boolean(m.customPageId && activePagesMap.has(m.customPageId));
                  }
                  return Boolean(sanitizeExternalMenuUrl(m.externalUrl));
                })
                .sort((a, b) => a.orderIndex - b.orderIndex);

              if (hubExternalMenus.length === 0) return null;
              return (
                <div className="rounded-xl med-soft-panel p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b med-soft-divider">
                    <div className="flex items-center gap-2">
                      <Link2 className="w-4 h-4 med-text-accent shrink-0" aria-hidden="true" />
                      <h3 className="text-sm font-bold med-text-deep">
                        05. เมนูและหน้าเชื่อมโยงภายนอก (External Links & Portal Pages)
                      </h3>
                    </div>
                    <span className="text-[11px] text-slate-500">
                      {hubExternalMenus.length} รายการ
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {hubExternalMenus.map((menu) => {
                      if (menu.targetType === 'custom_page' && menu.customPageId) {
                        return (
                          <button
                            key={menu.id}
                            type="button"
                            onClick={() => onOpenCustomPage?.(menu.customPageId!)}
                            className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg bg-white border border-slate-200/90 hover:border-amber-300 hover:bg-amber-50/30 text-left transition-colors cursor-pointer"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <CustomExternalIcon iconKey={menu.iconKey} className="w-4 h-4 med-text-accent shrink-0" />
                              <div className="min-w-0">
                                <div className="text-xs font-semibold med-text-deep truncate">{menu.label}</div>
                                {menu.subtitle && (
                                  <div className="text-[11px] text-slate-500 truncate">{menu.subtitle}</div>
                                )}
                              </div>
                            </div>
                            <ArrowRight className="w-3.5 h-3.5 med-text-accent shrink-0" aria-hidden="true" />
                          </button>
                        );
                      }
                      const safeUrl = sanitizeExternalMenuUrl(menu.externalUrl);
                      if (!safeUrl) return null;
                      return (
                        <a
                          key={menu.id}
                          href={safeUrl}
                          target={menu.openInNewTab !== false ? '_blank' : undefined}
                          rel={menu.openInNewTab !== false ? 'noopener noreferrer' : undefined}
                          className="flex items-center justify-between gap-2 px-3.5 py-2.5 rounded-lg bg-white border border-slate-200/90 hover:border-amber-300 hover:bg-amber-50/30 text-left transition-colors"
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <CustomExternalIcon iconKey={menu.iconKey} className="w-4 h-4 med-text-accent shrink-0" />
                            <div className="min-w-0">
                              <div className="text-xs font-semibold med-text-deep truncate">{menu.label}</div>
                              {menu.subtitle && (
                                <div className="text-[11px] text-slate-500 truncate">{menu.subtitle}</div>
                              )}
                            </div>
                          </div>
                          <ExternalLink className="w-3.5 h-3.5 med-text-accent shrink-0" aria-hidden="true" />
                        </a>
                      );
                    })}
                  </div>
                </div>
              );
            })()}
          </section>

          {/* Student Profile Card (Authenticated) OR PDPA Member Access Banner (Public Visitor) */}
          {isAuthenticated ? (
            <section className="clinical-surface clinical-surface-interactive rounded-2xl p-6 sm:p-7 animate-med-fade-up-delay-1">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                <div className="flex items-start sm:items-center gap-4 sm:gap-5">
                  <StudentAvatar
                    studentId={currentStudentId}
                    studentName={currentStudentName}
                    studentPhotos={studentPhotos}
                    size="2xl"
                  />
                  <div className="space-y-1">
                    <div className="text-xs font-semibold med-text-accent">
                      {isBackOfficeManager
                        ? 'ฐานข้อมูลทำเนียบนักศึกษาและรูปถ่ายประจำตัว'
                        : 'ข้อมูลนักศึกษาแพทย์ประจำตัว (Clinical Student Profile)'}
                    </div>
                    <h2 className="text-lg sm:text-xl font-semibold med-text-deep">
                      {currentStudentName}
                    </h2>
                    <div className="text-xs sm:text-sm text-slate-600 flex flex-wrap items-center gap-x-2.5 gap-y-1 tabular-nums">
                      <span>รหัสนักศึกษา {currentStudentId}</span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span>
                        {activeStudent
                          ? `ชั้นปีที่ ${activeStudent.yearLevel}${activeStudent.yearLevel === '6' ? ' (Extern)' : ''} ${activeStudent.group}`
                          : 'ชั้นปีที่ 6 (Extern) กลุ่ม A'}
                      </span>
                      <span aria-hidden="true" className="text-slate-300">·</span>
                      <span>อาจารย์ที่ปรึกษา: นพ.เอกรัตน์ วัฒนสุรินทร์</span>
                    </div>
                    <div className="pt-1 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-600 tabular-nums">
                      <span>GPAX สะสม: <strong className="med-text-primary">3.82</strong></span>
                      <span>E-Logbook รับรองแล้ว: <strong className="med-text-accent">{approvedLogbookCount} เคส</strong></span>
                      <span>Learning Streak: <strong className="text-amber-700">{learningStreak.currentStreakDays} วัน ({learningStreak.totalPoints.toLocaleString('th-TH')} คะแนน)</strong></span>
                      <span>รูปถ่ายนักศึกษาในระบบ: <strong className="text-slate-900">{uploadedPhotoCount}/{cohortStudents.length} คน</strong></span>
                    </div>

                    <div className="pt-2.5 flex flex-wrap items-center gap-2">
                      {earnedBadges.map((badge) => (
                        <div
                          key={badge.id}
                          title={`${badge.title} — ${badge.criteriaText}`}
                          className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md border text-xs font-medium ${
                            badge.tier === 'gold'
                              ? 'bg-amber-50 border-amber-200 text-amber-900'
                              : 'med-soft-chip'
                          }`}
                        >
                          <BadgeGlyph iconKey={badge.iconKey} className="w-3.5 h-3.5 shrink-0" />
                          <span>{badge.shortTitle}</span>
                        </div>
                      ))}
                      <button
                        type="button"
                        onClick={() => onNavigateTab('curriculum')}
                        className="inline-flex items-center gap-1 text-xs font-medium med-text-primary underline underline-offset-2 cursor-pointer tabular-nums"
                      >
                        <span>ดูเหรียญความสำเร็จ ({earnedBadges.length}/{badges.length})</span>
                        <ArrowRight className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>

                <div className="flex flex-col sm:flex-row items-start sm:items-center gap-4 shrink-0">
                  <div className="flex items-center -space-x-2">
                    {spotlightStudents.map((st) => (
                      <StudentAvatar
                        key={st.studentId}
                        studentId={st.studentId}
                        studentName={st.studentName}
                        studentPhotos={studentPhotos}
                        size="md"
                        className="ring-2 ring-white"
                      />
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={onOpenStudentDirectory}
                    className={`inline-flex items-center gap-2 px-4 py-2.5 text-xs sm:text-sm font-medium rounded-lg transition-all duration-200 cursor-pointer whitespace-nowrap shrink-0 ${
                      isBackOfficeManager
                        ? 'med-btn-primary'
                        : 'med-soft-chip border hover:brightness-95'
                    }`}
                  >
                    {isBackOfficeManager ? (
                      <Camera className="w-4 h-4" aria-hidden="true" />
                    ) : (
                      <Users className="w-4 h-4" aria-hidden="true" />
                    )}
                    <span>
                      {isBackOfficeManager
                        ? 'อัปโหลดและจัดการรูปนักศึกษา'
                        : 'ดูทำเนียบนักศึกษาทั้งหมด'}
                    </span>
                  </button>
                </div>
              </div>
            </section>
          ) : (
            <section className="clinical-surface med-soft-panel rounded-2xl p-6 sm:p-7 animate-med-fade-up-delay-1">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                <div className="flex items-start gap-4">
                  <div className="w-11 h-11 rounded-xl med-btn-primary med-text-accent-soft flex items-center justify-center shrink-0">
                    <Lock className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="space-y-1">
                    <div className="text-xs font-semibold med-text-accent">
                      มาตรฐานความปลอดภัยข้อมูลและการคุ้มครองข้อมูลส่วนบุคคล (PDPA)
                    </div>
                    <h2 className="text-base sm:text-lg font-bold med-text-deep">
                      พื้นที่สมาชิก: E-Logbook, ระบบประเมินผล OSCE/EPA และข้อมูลส่วนบุคคล
                    </h2>
                    <p className="text-xs sm:text-sm text-slate-600 leading-relaxed max-w-2xl">
                      บุคคลทั่วไปสามารถเข้าชมข้อมูลหน่วยงาน หน้าหลัก หลักสูตรและเวร และคลังความรู้ได้ทันทีโดยไม่ต้องเข้าสู่ระบบ
                      สำหรับระบบ E-Logbook แบบประเมินผล และรายชื่อนักศึกษาแพทย์จะเปิดเฉพาะสมาชิกที่ยืนยันตัวตนเท่านั้น
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onNavigateTab('logbook')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold med-btn-primary rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Lock className="w-3.5 h-3.5 med-text-accent-soft" aria-hidden="true" />
                    <span>เข้าสู่ระบบ E-Logbook</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('assessment')}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold med-text-primary bg-white hover:bg-slate-50 border med-soft-divider rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <Lock className="w-3.5 h-3.5 med-text-accent" aria-hidden="true" />
                    <span>เข้าสู่ระบบแบบประเมิน</span>
                  </button>
                </div>
              </div>
            </section>
          )}
        </>
      )}

      {/* Institutional Sections 1–4: History, Vision/Mission/Culture/CoreValues, Executive Org Chart, Support Staff */}
      {(showHistory || showVision || showExecutives || showStaff) && (
        <HomeInstitutionalSections
          role={role}
          orgProfile={orgProfile}
          historyMilestones={historyMilestones}
          executives={executives}
          supportStaff={supportStaff}
          showHistory={showHistory}
          showVision={showVision}
          showExecutives={showExecutives}
          showStaff={showStaff}
          onOpenAdminSection={onOpenAdminSection}
        />
      )}

      {(showVision || showContact) && (
        <CampusContactSection
          orgProfile={orgProfile}
          footerAddress={
            siteBranding?.footerAddress ??
            'โรงพยาบาลสุรินทร์ เลขที่ 68 ถ.หลักเมือง ต.ในเมือง อ.เมือง จ.สุรินทร์ 32000'
          }
          language={language}
          showWfmeBenchmarks={showVision}
          showContact={showContact}
        />
      )}

      {/* Faculty Directory Grouped by Clinical Department */}
      {showFaculty && (
        <DepartmentFacultyDirectoryPanel
          role={role}
          isAuthenticated={isAuthenticated}
          personnel={clinicalPersonnel}
          departments={departments}
          onOpenAdminSection={onOpenAdminSection}
          onOpenCsvImport={isAuthenticated && role === 'admin' ? onOpenCsvImport : undefined}
          onSubmitLogbookToDoctor={onSubmitLogbookToDoctor}
          onRequireLogin={onRequireLogin}
        />
      )}

      {/* 5. ข่าวประชาสัมพันธ์และกิจกรรมวิชาการประจำวัน */}
      {showNews && (
        <section
          id="home-section-news"
          className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start animate-med-fade-up"
        >
          <div className="lg:col-span-7 clinical-surface rounded-2xl p-6 sm:p-7 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4 border-b med-soft-divider">
              <div className="flex items-start gap-3">
                <div className="w-9 h-9 rounded-lg med-btn-primary med-text-accent-soft flex items-center justify-center shrink-0">
                  <Megaphone className="w-4 h-4" aria-hidden="true" />
                </div>
                <div>
                  <h2 className="font-serif text-xl font-bold med-text-deep">
                    ข่าวประชาสัมพันธ์ศูนย์แพทยฯ ({announcements.length})
                  </h2>
                  <p className="text-xs text-slate-500 mt-0.5">
                    ข่าวสารวิชาการ กำหนดการสอบ และประกาศหอพัก/สวัสดิการ
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {isAuthenticated &&
                  (role === 'faculty' || role === 'course_officer' || role === 'admin') && (
                    <button
                      type="button"
                      onClick={() => setShowNewAnnForm((prev) => !prev)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium med-soft-chip border hover:brightness-95 rounded-lg transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                      เพิ่มข่าว/ประกาศ
                    </button>
                  )}
                {isAuthenticated && role === 'admin' && onOpenAdminSection && (
                  <button
                    type="button"
                    onClick={() => onOpenAdminSection('institutional', 'announcements')}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold med-btn-primary rounded-lg cursor-pointer whitespace-nowrap"
                  >
                    <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>จัดการข่าว (CRUD)</span>
                  </button>
                )}
              </div>
            </div>

            {showNewAnnForm && (
              <form
                onSubmit={handleCreateAnnouncement}
                className="p-4 med-soft-panel rounded-xl space-y-3"
              >
                <input
                  type="text"
                  value={newTitle}
                  onChange={(e) => setNewTitle(e.target.value)}
                  placeholder="หัวข้อข่าวประชาสัมพันธ์ / ประกาศ..."
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                />
                <select
                  value={newCat}
                  onChange={(e) => setNewCat(e.target.value as Announcement['category'])}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                >
                  <option value="วิชาการ">วิชาการ</option>
                  <option value="ตารางสอบ">ตารางสอบ</option>
                  <option value="หอพักและสวัสดิการ">หอพักและสวัสดิการ</option>
                </select>
                <textarea
                  rows={2}
                  value={newSummary}
                  onChange={(e) => setNewSummary(e.target.value)}
                  placeholder="สรุปย่อข่าวประชาสัมพันธ์ (แสดงบนหน้าแรก)..."
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                />
                <textarea
                  rows={3}
                  value={newFullContent}
                  onChange={(e) => setNewFullContent(e.target.value)}
                  placeholder="รายละเอียดฉบับเต็มสำหรับหน้าอ่านประกาศ (ไม่บังคับ)..."
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 items-center">
                  <input
                    type="text"
                    value={newTargetAudience}
                    onChange={(e) => setNewTargetAudience(e.target.value)}
                    placeholder="กลุ่มเป้าหมาย (เช่น นศพ. ปี 4–6)"
                    className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                  />
                  <label className="inline-flex items-center gap-2 text-xs font-medium med-text-primary cursor-pointer">
                    <input
                      type="checkbox"
                      checked={newIsPinned}
                      onChange={(e) => setNewIsPinned(e.target.checked)}
                      className="rounded border-slate-300 med-accent-input"
                    />
                    <span>ปักหมุดข่าวนี้ไว้ด้านบนสุด</span>
                  </label>
                </div>
                <div className="rounded-lg border med-border-soft bg-white p-3 space-y-2">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-medium med-text-primary">
                      <Paperclip className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>แนบเอกสาร PDF ประกาศ / คำสั่ง (ไม่บังคับ · สูงสุด 1.2 MB)</span>
                    </span>
                    <label className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium med-btn-primary rounded-md cursor-pointer">
                      <Upload className="w-3 h-3" aria-hidden="true" />
                      <span>อัปโหลด PDF</span>
                      <input
                        type="file"
                        accept="application/pdf,.pdf"
                        className="hidden"
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          e.target.value = '';
                          if (!file) return;
                          setNewAnnPdfError(null);
                          const res = await validatePdfFileAndReadDataUrl(file);
                          if (!res.ok) {
                            setNewAnnPdfError(res.error);
                            return;
                          }
                          setNewAnnAttachmentUrl(res.dataUrl);
                          setNewAnnAttachmentName(res.fileName);
                        }}
                      />
                    </label>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={newAnnAttachmentName}
                      onChange={(e) => setNewAnnAttachmentName(e.target.value)}
                      placeholder="ชื่อไฟล์ / ชื่อเอกสารแนบ (เช่น กำหนดการสอบ.pdf)"
                      className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                    />
                    <div className="flex items-center gap-1.5">
                      <input
                        type="text"
                        value={newAnnAttachmentUrl.startsWith('data:') ? '' : newAnnAttachmentUrl}
                        onChange={(e) => {
                          setNewAnnPdfError(null);
                          setNewAnnAttachmentUrl(e.target.value);
                        }}
                        placeholder={
                          newAnnAttachmentUrl.startsWith('data:')
                            ? 'แนบไฟล์ PDF แบบฝังแล้ว'
                            : 'หรือวางลิงก์เอกสาร https://...'
                        }
                        className="flex-1 px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                      />
                      {newAnnAttachmentUrl && (
                        <button
                          type="button"
                          onClick={() => {
                            setNewAnnAttachmentUrl('');
                            setNewAnnAttachmentName('');
                            setNewAnnPdfError(null);
                          }}
                          className="px-2 py-1.5 text-[11px] text-rose-700 bg-rose-50 border border-rose-200 rounded-md cursor-pointer"
                        >
                          ล้าง
                        </button>
                      )}
                    </div>
                  </div>
                  {newAnnPdfError && (
                    <div className="text-[11px] font-medium text-rose-700">{newAnnPdfError}</div>
                  )}
                </div>
                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShowNewAnnForm(false);
                      setNewAnnPdfError(null);
                    }}
                    className="px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="submit"
                    className="px-3.5 py-1.5 text-xs font-medium med-btn-primary rounded-lg cursor-pointer"
                  >
                    เผยแพร่ข่าว
                  </button>
                </div>
              </form>
            )}

            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
              <div className="flex flex-wrap gap-1 p-1 med-submenu-rail rounded-lg">
                {(['ทั้งหมด', 'วิชาการ', 'ตารางสอบ', 'หอพักและสวัสดิการ'] as const).map((cat) => (
                  <button
                    key={cat}
                    type="button"
                    onClick={() => setAnnFilter(cat)}
                    className={`px-2.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                      annFilter === cat
                        ? 'bg-white med-text-primary shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {cat}
                  </button>
                ))}
              </div>

              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={annSearch}
                  onChange={(e) => setAnnSearch(e.target.value)}
                  placeholder="ค้นหาข่าว..."
                  className="pl-8 pr-3 py-1.5 text-xs bg-white border med-border-soft rounded-lg w-full sm:w-44"
                />
              </div>
            </div>

            <div className="divide-y divide-slate-200">
              {filteredAnnouncements.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  ไม่พบข่าวประชาสัมพันธ์ที่ตรงกับเงื่อนไข
                </div>
              ) : (
                filteredAnnouncements.map((ann) => (
                  <article key={ann.id} className="py-4 last:pb-1 flex flex-col sm:flex-row gap-4">
                    {ann.imageUrl && (
                      <button
                        type="button"
                        onClick={() => setSelectedNews(ann)}
                        className="w-full sm:w-32 aspect-[4/3] rounded-lg overflow-hidden med-bg-soft border med-border-soft shrink-0 cursor-pointer"
                      >
                        <ResilientImage
                          src={ann.imageUrl}
                          alt={ann.title}
                          className="w-full h-full object-cover"
                        />
                      </button>
                    )}
                    <div className="min-w-0 flex-1 space-y-1.5">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                        <span className={ann.urgent ? 'text-amber-700 font-semibold' : 'font-semibold med-text-accent'}>
                          {ann.category}
                        </span>
                        {ann.isPinned && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="inline-flex items-center gap-1 med-text-primary font-semibold">
                              <Pin className="w-3 h-3 med-text-accent" aria-hidden="true" />
                              ปักหมุด
                            </span>
                          </>
                        )}
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">{ann.date}</span>
                        {ann.urgent && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-amber-700 font-semibold">เร่งด่วน</span>
                          </>
                        )}
                      </div>
                      <h3 className="text-sm sm:text-base font-bold med-text-deep leading-snug">
                        {ann.title}
                      </h3>
                      <p className="text-xs sm:text-sm text-slate-600 leading-relaxed line-clamp-2">
                        {ann.summary}
                      </p>
                      <div className="flex flex-wrap items-center justify-between gap-2 pt-0.5 text-xs">
                        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
                          <span className="text-slate-400">โดย {ann.author}</span>
                          {ann.attachmentUrl && sanitizeAttachmentUrl(ann.attachmentUrl) && (
                            <a
                              href={sanitizeAttachmentUrl(ann.attachmentUrl)}
                              target="_blank"
                              rel="noopener noreferrer"
                              download={ann.attachmentName || 'announcement.pdf'}
                              className="inline-flex items-center gap-1 px-2 py-0.5 text-[11px] font-medium med-soft-chip border hover:brightness-95 rounded-md"
                            >
                              <Paperclip className="w-3 h-3 shrink-0" aria-hidden="true" />
                              <span className="truncate max-w-[160px]">
                                {ann.attachmentName || 'เอกสารแนบ PDF'}
                              </span>
                            </a>
                          )}
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedNews(ann)}
                          className="font-semibold med-text-primary hover:underline cursor-pointer shrink-0"
                        >
                          อ่านรายละเอียด →
                        </button>
                      </div>
                    </div>
                  </article>
                ))
              )}
            </div>
          </div>

          {/* Right column: กิจกรรมวิชาการทางคลินิกประจำวัน */}
          <div className="lg:col-span-5 clinical-surface rounded-2xl p-6 sm:p-7">
            <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-200">
              <div>
                <h2 className="text-lg sm:text-xl font-semibold text-slate-900">
                  กิจกรรมวิชาการทางคลินิกประจำวัน
                </h2>
                <p className="text-xs text-slate-500 mt-1">
                  Morning Report, Grand Round และ M&M Conference
                </p>
              </div>
              {role === 'admin' && onOpenAdminSection ? (
                <button
                  type="button"
                  onClick={() => onOpenAdminSection('calendar', 'conferences')}
                  className="text-xs font-semibold med-text-primary hover:underline cursor-pointer whitespace-nowrap shrink-0"
                >
                  จัดการตารางประชุม
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onNavigateTab('curriculum')}
                  className="text-xs font-medium med-text-accent hover:underline cursor-pointer whitespace-nowrap shrink-0"
                >
                  ดูตารางเวรทั้งหมด
                </button>
              )}
            </div>

            <div className="divide-y divide-slate-200">
              {conferences.map((conf) => (
                <div
                  key={conf.id}
                  className="py-4 first:pt-4 last:pb-1 space-y-2"
                >
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                    <span className="font-mono font-medium text-slate-900 tabular-nums">
                      {conf.time}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{conf.type}</span>
                    <span aria-hidden="true">·</span>
                    <span>{conf.department}</span>
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900 leading-snug">
                    {conf.title}
                  </h3>
                  <div className="text-xs text-slate-600">
                    วิทยากร: {conf.speaker} · {conf.location}
                  </div>
                  <div className="flex items-center justify-between gap-2 pt-1">
                    <span className="text-xs text-slate-500 tabular-nums">
                      ผู้ลงชื่อแล้ว {conf.attendeeCount} คน
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        isAuthenticated ? onToggleConferenceCheckIn(conf.id) : onRequireLogin?.()
                      }
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                        isAuthenticated && conf.checkedIn
                          ? 'med-soft-chip border hover:brightness-95'
                          : 'med-btn-primary'
                      }`}
                    >
                      {!isAuthenticated ? (
                        <>
                          <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                          เข้าสู่ระบบเพื่อ Check-in
                        </>
                      ) : conf.checkedIn ? (
                        <>
                          <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          ลงชื่อเข้าร่วมแล้ว
                        </>
                      ) : (
                        <>
                          <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                          ลงชื่อ Check-in
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* ศูนย์รวมเอกสารราชการและแบบฟอร์ม ศศค. */}
      {showDocuments && (
        <PublicDocumentCenter
          documents={publicDocuments}
          role={role}
          isAuthenticated={isAuthenticated}
          language={language}
          onIncrementDownload={(docId) => onIncrementDocumentDownload?.(docId)}
          onOpenAdminDocuments={
            isAuthenticated && role === 'admin' && onOpenAdminSection
              ? () => onOpenAdminSection('institutional', 'publicDocuments')
              : undefined
          }
        />
      )}

      {/* 6. ปฏิทินกิจกรรมองค์กร และปฏิทินหมุนเวียนวอร์ด */}
      {showCalendar && (
        <div className="space-y-8">
          <ActivityCalendarPanel
            role={role}
            events={activityEvents}
            exams={exams}
            onOpenAdminCalendar={
              isAuthenticated && onOpenAdminSection
                ? () => onOpenAdminSection('institutional', 'activityEvents')
                : undefined
            }
          />

          {isAuthenticated && (
            <NotificationsPanel
              exams={exams}
              logbookEntries={logbookEntries}
              shifts={shifts}
              currentStudentName={currentStudentName}
              onNavigateTab={onNavigateTab}
            />
          )}

          <WardRotationCalendar
            role={role}
            isAuthenticated={isAuthenticated}
            shifts={shifts}
            studentPhotos={studentPhotos}
            currentStudentName={currentStudentName}
            onNavigateCurriculum={() => onNavigateTab('curriculum')}
          />
        </div>
      )}

      {/* 7. ระบบจองห้องเรียนห้องประชุมออนไลน์ */}
      {showRooms && (
        <div id="home-section-rooms" className="animate-med-fade-up">
          <ResourceBookingPanel
            role={role}
            isAuthenticated={isAuthenticated}
            currentUserName={authenticatedDisplayName ?? currentStudentName}
            defaultUserEmail={defaultUserEmail}
            rooms={rooms}
            timeSlots={roomTimeSlots}
            bookings={roomBookings}
            equipmentCatalog={roomEquipment}
            onBookRoom={onBookRoom}
            onCancelBooking={onCancelRoomBooking}
            onCheckInBooking={onCheckInRoomBooking}
            onAutoReleaseNoShows={onAutoReleaseRoomNoShows}
            onReviewBooking={onReviewRoomBooking}
            onRunRemindersSweep={onRunRoomRemindersSweep}
            onSendBookingStageReminder={onSendRoomStageReminder}
            materials={referenceMaterials}
            checkouts={referenceCheckouts}
            onCheckoutMaterial={onCheckoutMaterial}
            onReturnMaterial={onReturnMaterial}
            roomOnlyMode={true}
            notificationSettings={notificationSettings}
            onOpenAdminRooms={
              isAuthenticated && onOpenAdminSection
                ? () => onOpenAdminSection('shifts', 'roomBookings')
                : undefined
            }
            onRequireLogin={onRequireLogin}
          />
        </div>
      )}

      {/* 8. ภาพกิจกรรมต่างๆ */}
      {showGallery && (
        <ActivityGalleryPanel
          role={role}
          isAuthenticated={isAuthenticated}
          galleryItems={activityGallery}
          onSaveGalleryItems={onSaveActivityGallery}
          onOpenAdminGallery={
            isAuthenticated && onOpenAdminSection
              ? () => onOpenAdminSection('institutional', 'activityGallery')
              : undefined
          }
        />
      )}

      {/* Workforce & Home Roster Filterable by Role, Year, and Name Search */}
      {showDirectory && (
        <div id="home-section-directory" className="space-y-4">
          <WorkforceCohortDashboard
            role={role}
            isAuthenticated={isAuthenticated}
            cohortStudents={cohortStudents}
            clinicalPersonnel={clinicalPersonnel}
            studentPhotos={studentPhotos}
            onOpenPersonnelDirectory={onOpenPersonnelDirectory}
            onOpenAdminBackOffice={isAuthenticated ? onOpenAdminBackOffice : undefined}
            onOpenCsvImport={isAuthenticated && role === 'admin' ? onOpenCsvImport : undefined}
            onRequireLogin={onRequireLogin}
          />
        </div>
      )}

      {/* Usage Analytics Dashboard (Yearly / Monthly / Daily) */}
      {showUsage && (
        <div id="home-section-usage" className="space-y-4">
          <UsageAnalyticsDashboard
            isAuthenticated={isAuthenticated}
            usageEvents={usageEvents}
            onNotify={onNotify}
            onRequireLogin={onRequireLogin}
          />
        </div>
      )}

      {/* Clinical Progress, Logbook Analytics, Quiz & Facilities */}
      {showClinical && (
        <div className="space-y-8">
          {isAuthenticated && (
            <>
              <DailyMedicalDigestPanel
                currentStudentName={currentStudentName}
                shifts={shifts}
                logbookEntries={logbookEntries}
              />

              <ClinicalKnowledgeCheckPanel
                currentStudentName={currentStudentName}
                yearLevel={activeStudent?.yearLevel ?? '6'}
                shifts={shifts}
                logbookEntries={logbookEntries}
                learningStreak={learningStreak}
                onCompleteQuiz={onCompleteClinicalQuiz}
              />

              <ClinicalCaseDiversityPanel
                logbookEntries={logbookEntries}
                onOpenNewLogbook={onOpenNewLogbook}
                onNavigateLogbook={() => onNavigateTab('logbook')}
              />

              <ClinicalCaseDensityMap
                currentStudentName={currentStudentName}
                shifts={shifts}
                logbookEntries={logbookEntries}
                bedsideCheckIns={bedsideCheckIns}
                conferences={conferences}
                onOpenNewLogbook={onOpenNewLogbook}
                onNavigateTab={onNavigateTab}
              />

              <AcademicPortfolioSnapshot
                role={role}
                currentStudentId={currentStudentId}
                currentStudentName={currentStudentName}
                courseGrades={courseGrades}
                studentScores={studentScores}
                gradingConfigs={gradingConfigs}
                evaluations={evaluations}
                exams={exams}
                shifts={shifts}
                conferences={conferences}
                bedsideCheckIns={bedsideCheckIns}
                quotas={quotas}
                logbookEntries={logbookEntries}
                onNavigateTab={onNavigateTab}
                onOpenVerifyCertificate={onOpenPortfolioVerifyModal}
              />
            </>
          )}

          <section className="space-y-6 animate-med-fade-up-delay-2">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
              <div>
                <h2 className="font-serif text-2xl font-bold med-text-deep">
                  สภาพแวดล้อมการเรียนรู้และทักษะทางคลินิก
                </h2>
                <p className="text-sm text-slate-600 mt-1">
                  บูรณาการการเรียนรู้จากสถานการณ์จำลองมาตรฐานสูงสู่การดูแลผู้ป่วยจริง ณ หอผู้ป่วยโรงพยาบาลสุรินทร์
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigateTab('assessment')}
                className="text-sm font-medium med-text-primary hover:underline cursor-pointer whitespace-nowrap shrink-0 self-start sm:self-auto"
              >
                เข้าสู่ระบบประเมิน OSCE และ EPA
              </button>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="clinical-surface clinical-surface-interactive rounded-2xl overflow-hidden flex flex-col group">
                <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                  <ResilientImage
                    src={IMAGE_ASSETS.clinicalSkillsSim}
                    alt="ศูนย์ทักษะทางคลินิกและหุ่นจำลองทางการแพทย์ (Simulation Center)"
                    className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />
                </div>
                <div className="p-5 space-y-2 flex-1 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold med-text-accent">ชั้น 3 อาคารศูนย์แพทยฯ · 12 ห้องสถานีสอบ</div>
                    <h3 className="text-base font-semibold med-text-deep">
                      ศูนย์ทักษะทางคลินิกและสถานการณ์จำลอง (Simulation & OSCE Center)
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      ฝึกหัตถการช่วยชีวิตขั้นสูง ACLS, การใส่ท่อช่วยหายใจ, การทำคลอดจำลอง และการสอบ OSCE แบบ Real-time
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('assessment')}
                    className="mt-4 pt-3 border-t med-soft-divider text-left text-xs font-semibold med-text-primary hover:underline transition-colors cursor-pointer"
                  >
                    ดูตารางสอบ OSCE และเกณฑ์ประเมิน →
                  </button>
                </div>
              </div>

              <div className="clinical-surface clinical-surface-interactive rounded-2xl overflow-hidden flex flex-col group">
                <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                  <ResilientImage
                    src={IMAGE_ASSETS.wardRoundTeaching}
                    alt="การสอนข้างเตียงผู้ป่วย (Bedside Teaching) โดยอาจารย์แพทย์โรงพยาบาลสุรินทร์"
                    className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />
                </div>
                <div className="p-5 space-y-2 flex-1 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold med-text-accent">12 กลุ่มงานคลินิก · Bedside Teaching</div>
                    <h3 className="text-base font-semibold med-text-deep">
                      การฝึกปฏิบัติงานบนหอผู้ป่วยและโรงพยาบาลชุมชนเครือข่าย
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      เรียนรู้การดูแลผู้ป่วยจริงอย่างใกล้ชิดภายใต้การกำกับของอาจารย์แพทย์ผู้เชี่ยวชาญ พร้อมระบบบันทึก E-Logbook
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('logbook')}
                    className="mt-4 pt-3 border-t med-soft-divider text-left text-xs font-semibold med-text-primary hover:underline transition-colors cursor-pointer"
                  >
                    เปิดสมุดบันทึกประสบการณ์ E-Logbook →
                  </button>
                </div>
              </div>

              <div className="clinical-surface clinical-surface-interactive rounded-2xl overflow-hidden flex flex-col group">
                <div className="aspect-[4/3] bg-slate-100 overflow-hidden">
                  <ResilientImage
                    src={IMAGE_ASSETS.medicalLibraryStudy}
                    alt="ห้องสมุดทางการแพทย์และศูนย์วิจัยคลินิก รพ.สุรินทร์"
                    className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />
                </div>
                <div className="p-5 space-y-2 flex-1 flex flex-col justify-between">
                  <div className="space-y-1.5">
                    <div className="text-xs font-semibold med-text-accent">เปิดบริการ 24 ชั่วโมง · UpToDate & ClinicalKey</div>
                    <h3 className="text-base font-semibold med-text-deep">
                      ห้องสมุดวิทยาศาสตร์การแพทย์และศูนย์สนับสนุนการวิจัย R2R
                    </h3>
                    <p className="text-sm text-slate-600 leading-relaxed">
                      เข้าถึงฐานข้อมูลวารสารการแพทย์ แนวทางเวชปฏิบัติเฉพาะของ รพ.สุรินทร์ (CPG) และทุนวิจัยนักศึกษาแพทย์
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onNavigateTab('library')}
                    className="mt-4 pt-3 border-t med-soft-divider text-left text-xs font-semibold med-text-primary hover:underline transition-colors cursor-pointer"
                  >
                    เข้าสู่คลังแนวทางเวชปฏิบัติและวิจัย →
                  </button>
                </div>
              </div>
            </div>
          </section>
        </div>
      )}

      <PublicNewsDetailModal
        announcement={selectedNews}
        onClose={() => setSelectedNews(null)}
        onNotify={onNotify}
      />
    </div>
  );
}
