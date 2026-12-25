import { useEffect, useMemo, useRef, useState } from 'react';
import { onAuthStateChanged } from 'firebase/auth';
import {
  AcademicAdvisingNote,
  AcademicYearLevel,
  ActiveTab,
  ActivityCalendarEvent,
  ActivityGalleryItem,
  Announcement,
  AuditLogCategory,
  AuditLogEntry,
  AuthUserProfile,
  BedsideCheckInRecord,
  ClinicalDepartment,
  ClinicalPersonnelRecord,
  ClinicalReferenceMaterial,
  ClinicalSkillMasteryItem,
  CohortStudentRecord,
  ConferenceEvent,
  CourseGrade,
  CourseGradeSignOff,
  CourseGradingConfig,
  CpgProtocol,
  CustomExternalPage,
  CustomNavMenuItem,
  DutyShift,
  EntryPromoPopupConfig,
  EpaMilestone,
  ExecutiveLeaderRecord,
  FacultyFormSubmission,
  FacultyGeneratedQrStation,
  HistoryMilestone,
  HomeSubSection,
  LearningStreakState,
  LeaveRequest,
  LogbookEntry,
  LogbookStatus,
  NotificationChannelSettings,
  OrganizationProfileConfig,
  OsceEvaluationRecord,
  OsceExam,
  PdpaConsentRecord,
  PdpaDataRequest,
  PdpaRightRequestStatus,
  PdpaRightRequestType,
  PeerReviewComment,
  PeerReviewEntry,
  PeerReviewFeedbackInput,
  PortalLanguage,
  PortalNotificationItem,
  PortalUsageCategory,
  PortalUsageEvent,
  PreceptorFeedback,
  ProcedureQuota,
  PublicOfficialDocument,
  QuizCompletionRecord,
  ReferenceCheckoutRecord,
  ResearchProject,
  RoomBooking,
  RoomBookingNotificationStage,
  RoomEquipmentItem,
  RoomResource,
  RotationScheduleBlock,
  SbarHandoffRecord,
  SiteBrandingConfig,
  StudentCourseScore,
  StudentPhotoMap,
  SupportStaffRecord,
  UserRole,
  WelfareRequest,
} from './types/medicalSchool';
import {
  CLINICAL_DEPARTMENTS,
  CLINICAL_ROOMS,
  COHORT_STUDENTS,
  INITIAL_ADVISING_NOTES,
  INITIAL_ANNOUNCEMENTS,
  INITIAL_APPROVED_PEER_REVIEW_DOMAINS,
  INITIAL_BEDSIDE_CHECKINS,
  INITIAL_CLINICAL_PERSONNEL,
  INITIAL_CLINICAL_SKILLS_MASTERY,
  INITIAL_CONFERENCES,
  INITIAL_COURSE_GRADES,
  INITIAL_COURSE_GRADING_CONFIGS,
  INITIAL_DUTY_SHIFTS,
  INITIAL_EPA_MILESTONES,
  INITIAL_FACULTY_SUBMISSIONS,
  INITIAL_LEAVE_REQUESTS,
  INITIAL_LOGBOOK_ENTRIES,
  INITIAL_OSCE_EVALUATIONS,
  INITIAL_OSCE_EXAMS,
  INITIAL_PEER_REVIEW_ENTRIES,
  INITIAL_PRECEPTOR_FEEDBACKS,
  INITIAL_PROCEDURE_QUOTAS,
  INITIAL_PUBLIC_DOCUMENTS,
  INITIAL_REFERENCE_CHECKOUTS,
  INITIAL_REFERENCE_MATERIALS,
  INITIAL_RESEARCH_PROJECTS,
  INITIAL_ROOM_BOOKINGS,
  INITIAL_ROOM_EQUIPMENT,
  INITIAL_STUDENT_PHOTOS,
  INITIAL_STUDENT_SCORES,
  INITIAL_WELFARE_REQUESTS,
  ROOM_TIME_SLOTS,
  SURIN_CPG_PROTOCOLS,
} from './data/initialMedicalData';
import {
  INITIAL_ACTIVITY_EVENTS,
  INITIAL_ACTIVITY_GALLERY,
  INITIAL_EXECUTIVES,
  INITIAL_HISTORY_MILESTONES,
  INITIAL_ORG_PROFILE,
  INITIAL_SUPPORT_STAFF,
  normalizeOrgProfile,
} from './data/initialInstitutionalData';
import { createDefaultEnabledItemsMap } from './data/evaluationFormsSchema';
import { recomputeRowScoresWithConfig } from './utils/gradeEvaluation';
import { Header } from './components/Header';
import { WorkspaceBar } from './components/WorkspaceBar';
import { PortalSubmenuBar } from './components/PortalSubmenuBar';
import { OverviewSection } from './components/OverviewSection';
import { CurriculumRosterSection } from './components/CurriculumRosterSection';
import { LogbookSection } from './components/LogbookSection';
import { AssessmentSection } from './components/AssessmentSection';
import { LibraryResearchSection } from './components/LibraryResearchSection';
import { LogbookModal } from './components/LogbookModal';
import { QuickSearchModal } from './components/QuickSearchModal';
import { StudentDirectoryModal } from './components/StudentDirectoryModal';
import { PersonnelDirectoryModal } from './components/PersonnelDirectoryModal';
import { DirectoryCategoryTab } from './components/ClinicalPersonnelDirectoryPanel';
import { AuthPortalModal } from './components/AuthPortalModal';
import { PortalAuthGate } from './components/PortalAuthGate';
import {
  ADMIN_OFFICER_ROLES,
  RoleAccessGuard,
  hasRoleAccess,
} from './components/RoleAccessGuard';
import {
  GoogleSheetsSyncModal,
  PortalSyncPayload,
} from './components/GoogleSheetsSyncModal';
import {
  BedsideQrPayload,
  BedsideReflectionInput,
  EvaluationFormQrPayload,
  ProcedureCheckInResult,
  ProcedureQrPayload,
  QrCheckInResult,
  WardQrPayload,
  WardQrScannerModal,
} from './components/WardQrScannerModal';
import { FacultyQrGeneratorModal } from './components/FacultyQrGeneratorModal';
import {
  AdminBackOfficeModal,
  BackOfficeDomain,
} from './components/AdminBackOfficeModal';
import { CsvImportModal } from './components/admin/CsvImportModal';
import { CsvImportPresetKey } from './utils/csvImportUtils';
import { serializeFacultyStationQr } from './utils/qrPayloads';
import { logoutAccount } from './utils/authClient';
import {
  dispatchClinicalAlertNotification,
  dispatchEventNotificationWebhook,
  dispatchRoomBookingNotification,
  fetchPublicServerPortalState,
  fetchServerPdpaRequests,
  fetchServerPortalState,
  pushServerPortalPatch,
  recordServerAuditLog,
  resolveServerPdpaRequest,
  RoomBookingDispatchResult,
  RoomBookingReminderSweepResult,
  runRoomBookingRemindersSweep,
  submitServerPdpaRequest,
} from './utils/portalSyncClient';
import type { StudentRiskSummary } from './components/EarlyWarningAdvisingPanel';
import {
  addDaysIso,
  buildBatchRoomBookingReminderDigest,
  DURATION_MODE_LABELS,
  findBookingConflicts,
  findPendingBookingReminders,
  formatBookingDateSpan,
  formatThaiDateShort,
  getBangkokTodayIso,
  getBookingCoveredDates,
  getBookingCoveredSlots,
  isBookingNoShowOverdue,
  ROOM_BOOKING_STAGE_LABELS,
} from './utils/roomBookingUtils';
import {
  NewRoomBookingInput,
  RoomBookingReviewOptions,
} from './components/ResourceBookingPanel';
import {
  auth,
  signInWithGoogleFirebase,
  signOutFirebase,
  verifyFirestoreConnection,
} from './lib/firebase';
import {
  AcademicSyncSliceId,
  BOOTSTRAP_ADMIN_EMAIL,
  fetchAcademicSlicesFromFirestore,
  fetchPdpaRequestsFirestore,
  fetchPublicPortalFromFirestore,
  fetchRoomBookingsFromFirestore,
  fetchScopedLogbookEntriesFirestore,
  isFirebaseBootstrapAdminSignedIn,
  sanitizePublicSlicesForFirestore,
  savePdpaConsentToFirestore,
  STAFF_ACADEMIC_SYNC_SLICES,
  STUDENT_READABLE_ACADEMIC_SLICES,
  subscribeAcademicSliceFirestore,
  subscribePublicPortalFirestore,
  subscribeRoomBookingsFirestore,
  syncAcademicSlicesToFirestore,
  syncPublicSlicesToFirestore,
  upsertLogbookEntryFirestore,
  upsertPdpaRequestFirestore,
  upsertRoomBookingFirestore,
  upsertUserProfileFirestore,
} from './utils/firestorePortalSync';
import { PdpaConsentModal, PDPA_POLICY_VERSION } from './components/PdpaConsentModal';
import { DocumentVerifyModal } from './components/DocumentVerifyModal';
import { IdleAutoLockOverlay } from './components/IdleAutoLockOverlay';
import { Footer } from './components/Footer';
import { MobileBottomNav } from './components/MobileBottomNav';
import { OfflineBanner } from './components/OfflineBanner';
import { computeActiveStudentBadges } from './utils/clinicalBadges';
import {
  buildInitialUsageEvents,
  createUsageEvent,
  MODULE_THAI_LABELS,
} from './utils/usageAnalytics';
import {
  applySiteBrandingToDocument,
  DEFAULT_SITE_BRANDING,
  sanitizeSiteBrandingConfig,
} from './utils/siteBranding';
import { EntryPromoPopupModal } from './components/EntryPromoPopupModal';
import {
  DEFAULT_ENTRY_PROMO_POPUP,
  sanitizeEntryPromoPopupConfig,
} from './utils/promoVideoStorage';
import { CustomExternalPageView } from './components/CustomExternalPageView';
import {
  INITIAL_CUSTOM_EXTERNAL_PAGES,
  INITIAL_CUSTOM_NAV_MENUS,
  sanitizeCustomExternalPages,
  sanitizeCustomNavMenus,
} from './utils/externalMenuUtils';

const STAFF_QR_ROLES: readonly UserRole[] = ['faculty', 'course_officer', 'admin'];
const ADMIN_ONLY_ROLES: readonly UserRole[] = ['admin'];
const LANG_STORAGE_KEY = 'surin_mec_lang_v1';
const IDLE_MINS_STORAGE_KEY = 'surin_mec_idle_mins_v1';
const LUXE_TEMPLATE_APPLIED_KEY = 'surin_mec_jade_luxe_v3_applied';
const JADE_PROMO_APPLIED_KEY = 'surin_mec_jade_promo_v1_applied';
const PROMO_SESSION_SEEN_KEY = 'surin_mec_promo_seen_session_v1';
const PROMO_DAY_SEEN_KEY = 'surin_mec_promo_seen_day_v1';

const INITIAL_FACULTY_QR_STATIONS: FacultyGeneratedQrStation[] = [
  {
    id: 'fq-seed-ward-1',
    code: 'WARD-SUR1M1',
    kind: 'ward',
    department: 'กลุ่มงานอายุรศาสตร์',
    wardOrUnit: 'หอผู้ป่วยอายุรกรรมชาย 1',
    shiftType: 'Ward Round เช้า',
    note: 'ป้าย QR หน้าเคาน์เตอร์พยาบาล อาคารเฉลิมพระเกียรติ ชั้น 4',
    supervisingStaff: 'นพ.เอกรัตน์ วัฒนสุรินทร์',
    createdBy: 'นพ.เอกรัตน์ วัฒนสุรินทร์',
    createdAt: '08:00 น. · 24 พ.ย. 2569',
    isActive: true,
    checkInCount: 4,
  },
  {
    id: 'fq-seed-proc-1',
    code: 'PROC-LP742A',
    kind: 'procedure',
    department: 'กลุ่มงานอายุรศาสตร์',
    wardOrUnit: 'หอผู้ป่วยอายุรกรรมชาย 1',
    procedureName: 'การเจาะหลัง (Lumbar Puncture)',
    clinicalSetting: 'IPD',
    defaultRole: 'Perform',
    note: 'ห้องหัตถการอายุรกรรม ชั้น 4',
    supervisingStaff: 'นพ.เอกรัตน์ วัฒนสุรินทร์',
    createdBy: 'นพ.เอกรัตน์ วัฒนสุรินทร์',
    createdAt: '09:15 น. · 24 พ.ย. 2569',
    isActive: true,
    checkInCount: 2,
  },
];

const STORAGE_KEY = 'surin_mec_portal_v1';
const PDPA_STORAGE_KEY = 'surin_mec_pdpa_consent_v1';

function hydrateClinicalPersonnel(
  rawList: ClinicalPersonnelRecord[],
  maskContacts = false
): ClinicalPersonnelRecord[] {
  const seedById = new Map(INITIAL_CLINICAL_PERSONNEL.map((p) => [p.id, p]));
  const existingIds = new Set(rawList.map((p) => p.id));
  const hydrated = rawList.map((p) => {
    const seed = seedById.get(p.id);
    const resolvedPhoto =
      p.photoUrl !== undefined ? p.photoUrl : seed?.photoUrl;
    if (!maskContacts) {
      return { ...p, photoUrl: resolvedPhoto };
    }
    return {
      ...p,
      photoUrl: resolvedPhoto,
      phoneOrPager: 'ติดต่อผ่านสำนักงาน ศศค.',
      email: undefined,
    };
  });

  const missingFacultySeeds = INITIAL_CLINICAL_PERSONNEL.filter(
    (seed) => seed.id.startsWith('pers-pre-') && !existingIds.has(seed.id)
  ).map((seed) =>
    maskContacts
      ? {
          ...seed,
          phoneOrPager: 'ติดต่อผ่านสำนักงาน ศศค.',
          email: undefined,
        }
      : seed
  );

  return [...hydrated, ...missingFacultySeeds];
}

function loadSavedState<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw) as Record<string, unknown>;
    return (parsed[key] as T) ?? fallback;
  } catch {
    return fallback;
  }
}

function getBangkokDateKey(timestamp = Date.now()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(timestamp));
}

function buildInitialLearningStreak(): LearningStreakState {
  const yesterday = getBangkokDateKey(Date.now() - 86_400_000);
  const twoDaysAgo = getBangkokDateKey(Date.now() - 2 * 86_400_000);
  const threeDaysAgo = getBangkokDateKey(Date.now() - 3 * 86_400_000);

  return {
    totalPoints: 120,
    currentStreakDays: 3,
    bestStreakDays: 3,
    lastCompletedDate: yesterday,
    completedDates: [threeDaysAgo, twoDaysAgo, yesterday],
    recentHistory: [
      {
        id: 'quiz-seed-1',
        dateKey: yesterday,
        department: 'กลุ่มงานอายุรศาสตร์',
        score: 3,
        total: 3,
        pointsEarned: 60,
        isDailyStreakAwarded: true,
        completedAt: 'เมื่อวาน · 18:15 น.',
      },
      {
        id: 'quiz-seed-2',
        dateKey: twoDaysAgo,
        department: 'กลุ่มงานเวชศาสตร์ฉุกเฉิน',
        score: 2,
        total: 3,
        pointsEarned: 40,
        isDailyStreakAwarded: true,
        completedAt: '2 วันก่อน · 17:40 น.',
      },
    ],
  };
}

const ALLOWED_TABS: readonly ActiveTab[] = [
  'overview',
  'curriculum',
  'logbook',
  'assessment',
  'library',
  'custom_page',
];

function getRequestedShortcutTab(): ActiveTab {
  if (typeof window === 'undefined') return 'overview';
  const params = new URLSearchParams(window.location.search);
  const pageParam = params.get('page');
  if (pageParam && pageParam.trim().length > 0) {
    return 'custom_page';
  }
  const param = params.get('tab');
  if (param && (ALLOWED_TABS as readonly string[]).includes(param)) {
    return param as ActiveTab;
  }
  return 'overview';
}

export default function App() {
  const [activeTab, setActiveTab] = useState<ActiveTab>(() => getRequestedShortcutTab());
  const [homeSubSection, setHomeSubSection] = useState<HomeSubSection>('all');
  const [adminInitialTarget, setAdminInitialTarget] = useState<{
    domain: BackOfficeDomain;
    subEntity: string;
  } | null>(null);
  // Session token stays strictly in React memory (never persisted to localStorage)
  const [authToken, setAuthToken] = useState<string | null>(null);
  const [authUser, setAuthUser] = useState<AuthUserProfile | null>(null);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'login' | 'manage' | 'password' | 'forgot'>('login');
  const [firebaseCloudEmail, setFirebaseCloudEmail] = useState<string | null>(null);
  const [firebaseHydrated, setFirebaseHydrated] = useState(false);

  const [logbookModalOpen, setLogbookModalOpen] = useState(false);
  const [logbookPrefill, setLogbookPrefill] = useState<{
    department?: string;
    preceptor?: string;
  } | null>(null);
  const [pdpaModalOpen, setPdpaModalOpen] = useState(false);
  const [pdpaNoticeDismissed, setPdpaNoticeDismissed] = useState(false);
  const [pdpaConsent, setPdpaConsent] = useState<PdpaConsentRecord | null>(() => {
    try {
      const raw = localStorage.getItem(PDPA_STORAGE_KEY);
      if (!raw) return null;
      const parsed = JSON.parse(raw) as Partial<PdpaConsentRecord>;
      if (parsed && typeof parsed.policyVersion === 'string' && typeof parsed.consentedAtIso === 'string') {
        return parsed as PdpaConsentRecord;
      }
      return null;
    } catch {
      return null;
    }
  });
  const [directoryModalOpen, setDirectoryModalOpen] = useState(false);
  const [personnelModalOpen, setPersonnelModalOpen] = useState(false);
  const [personnelModalCategory, setPersonnelModalCategory] =
    useState<DirectoryCategoryTab>('intern');
  const [personnelModalYear, setPersonnelModalYear] = useState<string>('ทั้งหมด');
  const [quickSearchOpen, setQuickSearchOpen] = useState(false);
  const [sheetsSyncModalOpen, setSheetsSyncModalOpen] = useState(false);
  const [qrGeneratorOpen, setQrGeneratorOpen] = useState(false);
  const [csvImportPresetOpen, setCsvImportPresetOpen] = useState<CsvImportPresetKey | null>(null);
  const [qrGeneratorKind, setQrGeneratorKind] = useState<'ward' | 'procedure'>('ward');
  const [externalScanPayload, setExternalScanPayload] = useState<string | null>(null);
  const [evalQrScannerOpen, setEvalQrScannerOpen] = useState(false);
  const [assessmentDeepLink, setAssessmentDeepLink] = useState<{
    subtab?: string;
    course?: string;
    form?: string;
    year?: AcademicYearLevel;
    group?: string;
    ward?: string;
    studentId?: string;
    nonce: number;
  } | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [language, setLanguage] = useState<PortalLanguage>(() => {
    try {
      return localStorage.getItem(LANG_STORAGE_KEY) === 'en' ? 'en' : 'th';
    } catch {
      return 'th';
    }
  });
  const [idleTimeoutMinutes, setIdleTimeoutMinutes] = useState<number>(() => {
    try {
      const raw = Number(localStorage.getItem(IDLE_MINS_STORAGE_KEY));
      return Number.isFinite(raw) && [0, 5, 10, 15].includes(raw) ? raw : 10;
    } catch {
      return 10;
    }
  });
  const [isScreenLocked, setIsScreenLocked] = useState(false);
  const [lockReason, setLockReason] = useState<'idle' | 'manual'>('idle');
  const [verifyModalOpen, setVerifyModalOpen] = useState(false);
  const [verifyModalCode, setVerifyModalCode] = useState<string | null>(null);
  const [verifyModalMode, setVerifyModalMode] = useState<'issue' | 'verify'>('verify');

  useEffect(() => {
    try {
      localStorage.setItem(LANG_STORAGE_KEY, language);
    } catch {
      // ignore storage errors
    }
  }, [language]);

  useEffect(() => {
    try {
      localStorage.setItem(IDLE_MINS_STORAGE_KEY, String(idleTimeoutMinutes));
    } catch {
      // ignore storage errors
    }
  }, [idleTimeoutMinutes]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const codeParam = new URLSearchParams(window.location.search).get('verify');
    if (codeParam && codeParam.trim().length > 0) {
      setVerifyModalCode(codeParam.trim());
      setVerifyModalMode('verify');
      setVerifyModalOpen(true);
    }
  }, []);

  const [siteBranding, setSiteBranding] = useState<SiteBrandingConfig>(() => {
    const base = sanitizeSiteBrandingConfig(
      loadSavedState<SiteBrandingConfig>('siteBranding', DEFAULT_SITE_BRANDING)
    );
    try {
      if (localStorage.getItem(LUXE_TEMPLATE_APPLIED_KEY) !== '1') {
        localStorage.setItem(LUXE_TEMPLATE_APPLIED_KEY, '1');
        if (base.templateId === 'royal_navy' || base.templateId === 'royal_sapphire_luxe') {
          return { ...base, templateId: 'moph_jade_luxe' };
        }
      }
    } catch {
      // ignore storage access issues
    }
    return base;
  });

  const [entryPromoPopup, setEntryPromoPopup] = useState<EntryPromoPopupConfig>(() => {
    const base = sanitizeEntryPromoPopupConfig(
      loadSavedState<EntryPromoPopupConfig>('entryPromoPopup', DEFAULT_ENTRY_PROMO_POPUP)
    );
    try {
      if (localStorage.getItem(JADE_PROMO_APPLIED_KEY) !== '1') {
        localStorage.setItem(JADE_PROMO_APPLIED_KEY, '1');
        if (base.themeVariant === 'sapphire_gold') {
          return { ...base, themeVariant: 'jade_gold' };
        }
      }
    } catch {
      // ignore storage access issues
    }
    return base;
  });
  const [entryPromoDismissedInMount, setEntryPromoDismissedInMount] = useState(false);
  const [previewPromoConfig, setPreviewPromoConfig] = useState<EntryPromoPopupConfig | null>(null);

  const [customExternalPages, setCustomExternalPages] = useState<CustomExternalPage[]>(() => {
    const saved = loadSavedState<unknown>('customExternalPages', null);
    return Array.isArray(saved)
      ? sanitizeCustomExternalPages(saved)
      : INITIAL_CUSTOM_EXTERNAL_PAGES;
  });

  const [customNavMenus, setCustomNavMenus] = useState<CustomNavMenuItem[]>(() => {
    const saved = loadSavedState<unknown>('customNavMenus', null);
    return Array.isArray(saved)
      ? sanitizeCustomNavMenus(saved)
      : INITIAL_CUSTOM_NAV_MENUS;
  });

  const [activeCustomPageId, setActiveCustomPageId] = useState<string | null>(() => {
    if (typeof window === 'undefined') return null;
    const pageParam = new URLSearchParams(window.location.search).get('page');
    if (!pageParam || !pageParam.trim()) return null;
    const saved = loadSavedState<unknown>('customExternalPages', null);
    const pages = Array.isArray(saved)
      ? sanitizeCustomExternalPages(saved)
      : INITIAL_CUSTOM_EXTERNAL_PAGES;
    const matched = pages.find(
      (p) => p.slug === pageParam.trim() || p.id === pageParam.trim()
    );
    return matched?.id ?? pageParam.trim();
  });

  useEffect(() => {
    applySiteBrandingToDocument(siteBranding);
  }, [siteBranding]);

  const [orgProfile, setOrgProfile] = useState<OrganizationProfileConfig>(() => {
    const saved = loadSavedState<OrganizationProfileConfig>(
      'orgProfile',
      INITIAL_ORG_PROFILE
    );
    return normalizeOrgProfile(saved, INITIAL_ORG_PROFILE);
  });
  const [historyMilestones, setHistoryMilestones] = useState<HistoryMilestone[]>(() => {
    const saved = loadSavedState<HistoryMilestone[]>(
      'historyMilestones',
      INITIAL_HISTORY_MILESTONES
    );
    return Array.isArray(saved) && saved.length > 0 ? saved : INITIAL_HISTORY_MILESTONES;
  });
  const [executives, setExecutives] = useState<ExecutiveLeaderRecord[]>(() => {
    const saved = loadSavedState<ExecutiveLeaderRecord[]>(
      'executives',
      INITIAL_EXECUTIVES
    );
    return Array.isArray(saved) && saved.length > 0 ? saved : INITIAL_EXECUTIVES;
  });
  const [supportStaff, setSupportStaff] = useState<SupportStaffRecord[]>(() => {
    const saved = loadSavedState<SupportStaffRecord[]>(
      'supportStaff',
      INITIAL_SUPPORT_STAFF
    );
    return Array.isArray(saved) && saved.length > 0 ? saved : INITIAL_SUPPORT_STAFF;
  });
  const [activityEvents, setActivityEvents] = useState<ActivityCalendarEvent[]>(() => {
    const saved = loadSavedState<ActivityCalendarEvent[]>(
      'activityEvents',
      INITIAL_ACTIVITY_EVENTS
    );
    return Array.isArray(saved) && saved.length > 0 ? saved : INITIAL_ACTIVITY_EVENTS;
  });
  const [activityGallery, setActivityGallery] = useState<ActivityGalleryItem[]>(() => {
    const saved = loadSavedState<ActivityGalleryItem[]>(
      'activityGallery',
      INITIAL_ACTIVITY_GALLERY
    );
    return Array.isArray(saved) && saved.length > 0 ? saved : INITIAL_ACTIVITY_GALLERY;
  });

  const [clinicalPersonnel, setClinicalPersonnel] = useState<ClinicalPersonnelRecord[]>(() => {
    const saved = loadSavedState<ClinicalPersonnelRecord[]>(
      'clinicalPersonnel',
      INITIAL_CLINICAL_PERSONNEL
    );
    if (!Array.isArray(saved) || saved.length === 0) return INITIAL_CLINICAL_PERSONNEL;
    return hydrateClinicalPersonnel(saved, false);
  });
  const [cohortStudents, setCohortStudents] = useState<CohortStudentRecord[]>(() => {
    const saved = loadSavedState<CohortStudentRecord[]>('cohortStudents', COHORT_STUDENTS);
    if (!Array.isArray(saved) || saved.length === 0) return COHORT_STUDENTS;
    const seedPhotoById = new Map(COHORT_STUDENTS.map((s) => [s.studentId, s.photoUrl]));
    return saved.map((s) => ({
      ...s,
      photoUrl: s.photoUrl !== undefined ? s.photoUrl : seedPhotoById.get(s.studentId),
    }));
  });
  const [departments, setDepartments] = useState<ClinicalDepartment[]>(() => {
    const saved = loadSavedState<ClinicalDepartment[]>('departments', CLINICAL_DEPARTMENTS);
    return Array.isArray(saved) && saved.length > 0 ? saved : CLINICAL_DEPARTMENTS;
  });
  const [exams, setExams] = useState<OsceExam[]>(() => {
    const saved = loadSavedState<OsceExam[]>('exams', INITIAL_OSCE_EXAMS);
    return Array.isArray(saved) && saved.length > 0 ? saved : INITIAL_OSCE_EXAMS;
  });
  const [courseGrades, setCourseGrades] = useState<CourseGrade[]>(() => {
    const saved = loadSavedState<CourseGrade[]>('courseGrades', INITIAL_COURSE_GRADES);
    return Array.isArray(saved) && saved.length > 0 ? saved : INITIAL_COURSE_GRADES;
  });
  const normalizeLegacyRooms = (rawRooms: RoomResource[]): RoomResource[] => {
    const defaultById = new Map(CLINICAL_ROOMS.map((r) => [r.id, r]));
    return rawRooms.map((item) => {
      const def = defaultById.get(item.id);
      if (!def) return item;
      const needsHydrate =
        item.photoUrl === undefined &&
        item.description === undefined &&
        item.roomCode === undefined;
      if (!needsHydrate) return item;
      return {
        ...def,
        ...item,
        roomCode: item.roomCode ?? def.roomCode,
        photoUrl: item.photoUrl ?? def.photoUrl,
        galleryUrls: item.galleryUrls ?? def.galleryUrls,
        description: item.description ?? def.description,
        highlights: item.highlights ?? def.highlights,
        recommendedFor: item.recommendedFor ?? def.recommendedFor,
        roomStatus: item.roomStatus ?? def.roomStatus,
      };
    });
  };
  const [rooms, setRooms] = useState<RoomResource[]>(() => {
    const saved = loadSavedState<RoomResource[]>('rooms', CLINICAL_ROOMS);
    return Array.isArray(saved) && saved.length > 0 ? normalizeLegacyRooms(saved) : CLINICAL_ROOMS;
  });
  const [cpgProtocols, setCpgProtocols] = useState<CpgProtocol[]>(() => {
    const saved = loadSavedState<CpgProtocol[]>('cpgProtocols', SURIN_CPG_PROTOCOLS);
    return Array.isArray(saved) && saved.length > 0 ? saved : SURIN_CPG_PROTOCOLS;
  });
  const [rotationBlocks, setRotationBlocks] = useState<RotationScheduleBlock[]>(() => {
    const saved = loadSavedState<RotationScheduleBlock[]>('rotationBlocks', []);
    return Array.isArray(saved) ? saved : [];
  });
  const [gradeSignOffs, setGradeSignOffs] = useState<CourseGradeSignOff[]>(() => {
    const saved = loadSavedState<CourseGradeSignOff[]>('gradeSignOffs', []);
    return Array.isArray(saved) ? saved : [];
  });
  const [auditLogs, setAuditLogs] = useState<AuditLogEntry[]>(() => {
    const saved = loadSavedState<AuditLogEntry[]>('auditLogs', []);
    return Array.isArray(saved) ? saved : [];
  });
  const [readNotificationIds, setReadNotificationIds] = useState<string[]>(() => {
    const saved = loadSavedState<string[]>('readNotificationIds', []);
    return Array.isArray(saved) ? saved : [];
  });
  const [notificationSettings, setNotificationSettings] =
    useState<NotificationChannelSettings>(() => ({
      enableInAppAlerts: true,
      enableBrowserPush: false,
      webhookEnabled: false,
      webhookUrl: '',
      enableEmailNotifications: true,
      approverEmails: '',
      lineNotifyEnabled: true,
      lineWebhookUrl: '',
      lineGroupName: 'LINE กลุ่มประสานงานห้องประชุม ศศค.',
      lineGroupTargetId: '',
      telegramNotifyEnabled: false,
      telegramChatId: '',
      telegramWebhookUrl: '',
      notifyOnBookingRequest: true,
      notifyOnBookingApproval: true,
      notifyOnBookingCancel: true,
      notifyDayBeforeBooking: true,
      notifyOnBookingDay: true,
      notifyOnLogbookReview: true,
      notifyOnLeaveOrSwap: true,
      notifyOnEarlyWarning: true,
      notifyOnOsceExam: true,
      alertBeforeShiftHours: 4,
      messageHeaderPrefix: '',
      messageFooterNote: '',
      ...loadSavedState<Partial<NotificationChannelSettings>>('notificationSettings', {}),
    }));
  const [serverSyncMode, setServerSyncMode] = useState<'server' | 'local'>('local');

  const [customQrStations, setCustomQrStations] = useState<FacultyGeneratedQrStation[]>(() => {
    const saved = loadSavedState<FacultyGeneratedQrStation[]>(
      'customQrStations',
      INITIAL_FACULTY_QR_STATIONS
    );
    return Array.isArray(saved) && saved.length > 0
      ? saved
      : INITIAL_FACULTY_QR_STATIONS;
  });

  const [conferences, setConferences] = useState<ConferenceEvent[]>(() =>
    loadSavedState('conferences', INITIAL_CONFERENCES)
  );
  const [announcements, setAnnouncements] = useState<Announcement[]>(() =>
    loadSavedState('announcements', INITIAL_ANNOUNCEMENTS)
  );
  const [publicDocuments, setPublicDocuments] = useState<PublicOfficialDocument[]>(() => {
    const saved = loadSavedState<PublicOfficialDocument[]>(
      'publicDocuments',
      INITIAL_PUBLIC_DOCUMENTS
    );
    return Array.isArray(saved) && saved.length > 0 ? saved : INITIAL_PUBLIC_DOCUMENTS;
  });
  const [advisingNotes, setAdvisingNotes] = useState<AcademicAdvisingNote[]>(() => {
    const saved = loadSavedState<AcademicAdvisingNote[]>(
      'advisingNotes',
      INITIAL_ADVISING_NOTES
    );
    return Array.isArray(saved) ? saved : INITIAL_ADVISING_NOTES;
  });
  const [shifts, setShifts] = useState<DutyShift[]>(() => {
    const saved = loadSavedState<DutyShift[]>('shifts', INITIAL_DUTY_SHIFTS);
    const hasIsoDates = saved.some((s) => Boolean(s.isoDate));
    if (hasIsoDates) return saved;
    const savedById = new Map(saved.map((s) => [s.id, s]));
    return INITIAL_DUTY_SHIFTS.map((base) => {
      const prev = savedById.get(base.id);
      if (!prev) return base;
      return {
        ...base,
        checkedInAt: prev.checkedInAt ?? base.checkedInAt,
        swapStatus: prev.swapStatus ?? base.swapStatus,
        swapNote: prev.swapNote ?? base.swapNote,
      };
    });
  });
  const [logbookEntries, setLogbookEntries] = useState<LogbookEntry[]>(() =>
    loadSavedState('logbookEntries', INITIAL_LOGBOOK_ENTRIES)
  );
  const [quotas, setQuotas] = useState<ProcedureQuota[]>(() =>
    loadSavedState('quotas', INITIAL_PROCEDURE_QUOTAS)
  );
  const [epas, setEpas] = useState<EpaMilestone[]>(() =>
    loadSavedState('epas', INITIAL_EPA_MILESTONES)
  );
  const [evaluations, setEvaluations] = useState<OsceEvaluationRecord[]>(() =>
    loadSavedState('evaluations', INITIAL_OSCE_EVALUATIONS)
  );
  const [researchProjects, setResearchProjects] = useState<ResearchProject[]>(() => {
    const saved = loadSavedState<ResearchProject[]>(
      'researchProjects',
      INITIAL_RESEARCH_PROJECTS
    );
    const savedIds = new Set(saved.map((p) => p.id));
    const missingSeeds = INITIAL_RESEARCH_PROJECTS.filter((p) => !savedIds.has(p.id));
    return [...saved, ...missingSeeds];
  });
  const [welfareRequests, setWelfareRequests] = useState<WelfareRequest[]>(() =>
    loadSavedState('welfareRequests', INITIAL_WELFARE_REQUESTS)
  );
  const [gradingConfigs, setGradingConfigs] = useState<CourseGradingConfig[]>(() => {
    const saved = loadSavedState<CourseGradingConfig[]>(
      'gradingConfigs',
      INITIAL_COURSE_GRADING_CONFIGS
    );
    const baseByCode = new Map(
      INITIAL_COURSE_GRADING_CONFIGS.map((c) => [c.courseCode, c])
    );
    const hydrated: CourseGradingConfig[] = saved.map((cfg) => {
      const base = baseByCode.get(cfg.courseCode);
      const fallbackItems = createDefaultEnabledItemsMap();
      return {
        ...cfg,
        creditStructureLabel: cfg.creditStructureLabel ?? base?.creditStructureLabel,
        enabledForms:
          Array.isArray(cfg.enabledForms) && cfg.enabledForms.length > 0
            ? cfg.enabledForms
            : (base?.enabledForms ?? ['form_a', 'form_b', 'form_c', 'form_e']),
        enabledItems: cfg.enabledItems
          ? { ...fallbackItems, ...(base?.enabledItems ?? {}), ...cfg.enabledItems }
          : (base?.enabledItems ?? fallbackItems),
        customItems: cfg.customItems ?? {},
        customForms: Array.isArray(cfg.customForms) ? cfg.customForms : (base?.customForms ?? []),
        itemGradeMapping: cfg.itemGradeMapping ?? (base?.itemGradeMapping ?? {}),
        customGradeGroups: Array.isArray(cfg.customGradeGroups)
          ? cfg.customGradeGroups
          : (base?.customGradeGroups ?? []),
        builtInBucketTqfMeta: cfg.builtInBucketTqfMeta ?? base?.builtInBucketTqfMeta,
        subrotations:
          Array.isArray(cfg.subrotations) && cfg.subrotations.length > 0
            ? cfg.subrotations
            : (base?.subrotations ?? ['OPD / หอผู้ป่วยสามัญ']),
      };
    });
    const obg2 = baseByCode.get('SUR-OBG-504');
    if (
      obg2 &&
      !hydrated.some((c) => c.courseCode === 'SUR-OBG-504') &&
      typeof window !== 'undefined' &&
      !window.localStorage.getItem('mec_surin_seeded_obg504')
    ) {
      window.localStorage.setItem('mec_surin_seeded_obg504', '1');
      hydrated.push(obg2);
    }
    return hydrated;
  });
  const [studentScores, setStudentScores] = useState<StudentCourseScore[]>(() => {
    const saved = loadSavedState('studentScores', INITIAL_STUDENT_SCORES);
    if (!saved.some((s) => s.courseCode === 'SUR-OBG-504')) {
      const obg2Scores = INITIAL_STUDENT_SCORES.filter((s) => s.courseCode === 'SUR-OBG-504');
      return [...saved, ...obg2Scores];
    }
    return saved;
  });
  const [facultySubmissions, setFacultySubmissions] = useState<FacultyFormSubmission[]>(() => {
    const saved = loadSavedState<FacultyFormSubmission[]>(
      'facultySubmissions',
      INITIAL_FACULTY_SUBMISSIONS
    );
    const baseById = new Map(INITIAL_FACULTY_SUBMISSIONS.map((f) => [f.id, f]));
    return saved.map((sub) => {
      const base = baseById.get(sub.id);
      return {
        ...sub,
        wardOrSubrotation:
          sub.wardOrSubrotation || base?.wardOrSubrotation || 'OPD / หอผู้ป่วยใน',
        rotationStartDate:
          sub.rotationStartDate || base?.rotationStartDate || '2026-11-02',
        rotationEndDate:
          sub.rotationEndDate || base?.rotationEndDate || '2026-11-29',
      };
    });
  });
  const [studentPhotos, setStudentPhotos] = useState<StudentPhotoMap>(() => {
    const saved = loadSavedState<StudentPhotoMap>('studentPhotos', INITIAL_STUDENT_PHOTOS);
    return {
      ...INITIAL_STUDENT_PHOTOS,
      ...(saved && typeof saved === 'object' ? saved : {}),
    };
  });
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>(() =>
    loadSavedState('leaveRequests', INITIAL_LEAVE_REQUESTS)
  );
  const [preceptorFeedbacks, setPreceptorFeedbacks] = useState<PreceptorFeedback[]>(() =>
    loadSavedState('preceptorFeedbacks', INITIAL_PRECEPTOR_FEEDBACKS)
  );
  const [clinicalSkills, setClinicalSkills] = useState<ClinicalSkillMasteryItem[]>(() => {
    const saved = loadSavedState<ClinicalSkillMasteryItem[]>(
      'clinicalSkills',
      INITIAL_CLINICAL_SKILLS_MASTERY
    );
    const savedIds = new Set(saved.map((item) => item.id));
    const missingSeeds = INITIAL_CLINICAL_SKILLS_MASTERY.filter(
      (item) => !savedIds.has(item.id)
    );
    return [...saved, ...missingSeeds];
  });
  const [roomBookings, setRoomBookings] = useState<RoomBooking[]>(() => {
    const saved = loadSavedState<RoomBooking[]>('roomBookings', INITIAL_ROOM_BOOKINGS);
    const savedIds = new Set(saved.map((b) => b.id));
    const missingSeeds = INITIAL_ROOM_BOOKINGS.filter((b) => !savedIds.has(b.id));
    return [...saved, ...missingSeeds];
  });
  const [roomEquipment, setRoomEquipment] = useState<RoomEquipmentItem[]>(() =>
    loadSavedState<RoomEquipmentItem[]>('roomEquipment', INITIAL_ROOM_EQUIPMENT)
  );
  const [pdpaRequests, setPdpaRequests] = useState<PdpaDataRequest[]>(() =>
    loadSavedState<PdpaDataRequest[]>('pdpaRequests', [])
  );
  const [referenceMaterials, setReferenceMaterials] = useState<ClinicalReferenceMaterial[]>(
    () => {
      const saved = loadSavedState<ClinicalReferenceMaterial[]>(
        'referenceMaterials',
        INITIAL_REFERENCE_MATERIALS
      );
      const savedIds = new Set(saved.map((m) => m.id));
      const missingSeeds = INITIAL_REFERENCE_MATERIALS.filter(
        (m) => !savedIds.has(m.id)
      );
      return [...saved, ...missingSeeds];
    }
  );
  const [referenceCheckouts, setReferenceCheckouts] = useState<ReferenceCheckoutRecord[]>(
    () => {
      const saved = loadSavedState<ReferenceCheckoutRecord[]>(
        'referenceCheckouts',
        INITIAL_REFERENCE_CHECKOUTS
      );
      const savedIds = new Set(saved.map((c) => c.id));
      const missingSeeds = INITIAL_REFERENCE_CHECKOUTS.filter(
        (c) => !savedIds.has(c.id)
      );
      return [...saved, ...missingSeeds];
    }
  );
  const [bedsideCheckIns, setBedsideCheckIns] = useState<BedsideCheckInRecord[]>(() => {
    const saved = loadSavedState<BedsideCheckInRecord[]>(
      'bedsideCheckIns',
      INITIAL_BEDSIDE_CHECKINS
    );
    const seedById = new Map(INITIAL_BEDSIDE_CHECKINS.map((b) => [b.id, b]));
    const hydrated = saved.map((rec) => {
      const seed = seedById.get(rec.id);
      if (!seed) return rec;
      return {
        ...rec,
        roundingNote: rec.roundingNote ?? seed.roundingNote,
        roundingKeyVitalsOrLabs: rec.roundingKeyVitalsOrLabs ?? seed.roundingKeyVitalsOrLabs,
        roundingTodo: rec.roundingTodo ?? seed.roundingTodo,
        roundingPriority: rec.roundingPriority ?? seed.roundingPriority,
        roundingUpdatedAt: rec.roundingUpdatedAt ?? seed.roundingUpdatedAt,
        sbarHandoff: rec.sbarHandoff ?? seed.sbarHandoff,
      };
    });
    const savedIds = new Set(hydrated.map((b) => b.id));
    const missingSeeds = INITIAL_BEDSIDE_CHECKINS.filter((b) => !savedIds.has(b.id));
    return [...hydrated, ...missingSeeds];
  });
  const [learningStreak, setLearningStreak] = useState<LearningStreakState>(() =>
    loadSavedState<LearningStreakState>('learningStreak', buildInitialLearningStreak())
  );
  const [approvedPeerReviewDomains, setApprovedPeerReviewDomains] = useState<string[]>(
    () =>
      loadSavedState<string[]>(
        'approvedPeerReviewDomains',
        INITIAL_APPROVED_PEER_REVIEW_DOMAINS
      )
  );
  const [peerReviewEntries, setPeerReviewEntries] = useState<PeerReviewEntry[]>(() => {
    const saved = loadSavedState<PeerReviewEntry[]>(
      'peerReviewEntries',
      INITIAL_PEER_REVIEW_ENTRIES
    );
    const savedIds = new Set(saved.map((item) => item.id));
    const missingSeeds = INITIAL_PEER_REVIEW_ENTRIES.filter(
      (item) => !savedIds.has(item.id)
    );
    return [...saved, ...missingSeeds];
  });
  const [usageEvents, setUsageEvents] = useState<PortalUsageEvent[]>(() => {
    const saved = loadSavedState<PortalUsageEvent[]>('usageEvents', []);
    return Array.isArray(saved) && saved.length > 0
      ? saved
      : buildInitialUsageEvents();
  });

  useEffect(() => {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          conferences,
          announcements,
          publicDocuments,
          advisingNotes,
          shifts,
          logbookEntries,
          quotas,
          epas,
          evaluations,
          researchProjects,
          welfareRequests,
          gradingConfigs,
          studentScores,
          facultySubmissions,
          studentPhotos,
          leaveRequests,
          preceptorFeedbacks,
          clinicalSkills,
          roomBookings,
          roomEquipment,
          pdpaRequests,
          referenceMaterials,
          referenceCheckouts,
          bedsideCheckIns,
          learningStreak,
          approvedPeerReviewDomains,
          peerReviewEntries,
          customQrStations,
          clinicalPersonnel,
          cohortStudents,
          departments,
          exams,
          courseGrades,
          rooms,
          cpgProtocols,
          rotationBlocks,
          gradeSignOffs,
          auditLogs,
          readNotificationIds,
          notificationSettings,
          siteBranding,
          entryPromoPopup,
          customExternalPages,
          customNavMenus,
          orgProfile,
          historyMilestones,
          executives,
          supportStaff,
          activityEvents,
          activityGallery,
          usageEvents: usageEvents.slice(0, 1200),
        })
      );
    } catch {
      // Ignore storage quota errors
    }
  }, [
    conferences,
    announcements,
    publicDocuments,
    advisingNotes,
    shifts,
    logbookEntries,
    quotas,
    epas,
    evaluations,
    researchProjects,
    welfareRequests,
    gradingConfigs,
    studentScores,
    facultySubmissions,
    studentPhotos,
    leaveRequests,
    preceptorFeedbacks,
    clinicalSkills,
    roomBookings,
    roomEquipment,
    pdpaRequests,
    referenceMaterials,
    referenceCheckouts,
    bedsideCheckIns,
    learningStreak,
    approvedPeerReviewDomains,
    peerReviewEntries,
    customQrStations,
    clinicalPersonnel,
    cohortStudents,
    departments,
    exams,
    courseGrades,
    rooms,
    cpgProtocols,
    rotationBlocks,
    gradeSignOffs,
    auditLogs,
    readNotificationIds,
    notificationSettings,
    siteBranding,
    entryPromoPopup,
    customExternalPages,
    customNavMenus,
    orgProfile,
    historyMilestones,
    executives,
    supportStaff,
    activityEvents,
    activityGallery,
    usageEvents,
  ]);

  useEffect(() => {
    if (!authToken || !authUser || serverSyncMode !== 'server') return;
    const timer = window.setTimeout(() => {
      void pushServerPortalPatch(authToken, {
        conferences,
        announcements,
        publicDocuments,
        advisingNotes,
        shifts,
        logbookEntries,
        quotas,
        epas,
        evaluations,
        researchProjects,
        welfareRequests,
        gradingConfigs,
        studentScores,
        facultySubmissions,
        leaveRequests,
        preceptorFeedbacks,
        clinicalSkills,
        roomBookings,
        roomEquipment,
        referenceMaterials,
        referenceCheckouts,
        bedsideCheckIns,
        approvedPeerReviewDomains,
        peerReviewEntries,
        customQrStations,
        clinicalPersonnel,
        cohortStudents,
        departments,
        exams,
        courseGrades,
        rooms,
        cpgProtocols,
        rotationBlocks,
        gradeSignOffs,
        notificationSettings,
        siteBranding,
        entryPromoPopup,
        customExternalPages,
        customNavMenus,
        orgProfile,
        historyMilestones,
        executives,
        supportStaff,
        activityEvents,
        activityGallery,
        usageEvents: usageEvents.slice(0, 1200),
      });
    }, 900);
    return () => window.clearTimeout(timer);
  }, [
    authToken,
    authUser,
    serverSyncMode,
    conferences,
    announcements,
    publicDocuments,
    advisingNotes,
    shifts,
    logbookEntries,
    quotas,
    epas,
    evaluations,
    researchProjects,
    welfareRequests,
    gradingConfigs,
    studentScores,
    facultySubmissions,
    leaveRequests,
    preceptorFeedbacks,
    clinicalSkills,
    roomBookings,
    roomEquipment,
    referenceMaterials,
    referenceCheckouts,
    bedsideCheckIns,
    approvedPeerReviewDomains,
    peerReviewEntries,
    customQrStations,
    clinicalPersonnel,
    cohortStudents,
    departments,
    exams,
    courseGrades,
    rooms,
    cpgProtocols,
    rotationBlocks,
    gradeSignOffs,
    notificationSettings,
    siteBranding,
    entryPromoPopup,
    customExternalPages,
    customNavMenus,
    orgProfile,
    historyMilestones,
    executives,
    supportStaff,
    activityEvents,
    activityGallery,
    usageEvents,
  ]);

  useEffect(() => {
    if (authToken || authUser) return;
    let cancelled = false;
    void fetchPublicServerPortalState().then((res) => {
      if (cancelled || !res.supported) return;
      const s = res.state ?? {};
      if (s.siteBranding && typeof s.siteBranding === 'object') {
        setSiteBranding(sanitizeSiteBrandingConfig(s.siteBranding));
      }
      if (s.entryPromoPopup && typeof s.entryPromoPopup === 'object') {
        setEntryPromoPopup(sanitizeEntryPromoPopupConfig(s.entryPromoPopup));
      }
      if (Array.isArray(s.customExternalPages)) {
        setCustomExternalPages(sanitizeCustomExternalPages(s.customExternalPages));
      }
      if (Array.isArray(s.customNavMenus)) {
        setCustomNavMenus(sanitizeCustomNavMenus(s.customNavMenus));
      }
      if (s.orgProfile && typeof s.orgProfile === 'object') {
        setOrgProfile(
          normalizeOrgProfile(s.orgProfile as OrganizationProfileConfig, INITIAL_ORG_PROFILE)
        );
      }
      if (Array.isArray(s.historyMilestones) && s.historyMilestones.length > 0) {
        setHistoryMilestones(s.historyMilestones as HistoryMilestone[]);
      }
      if (Array.isArray(s.executives) && s.executives.length > 0) {
        setExecutives(s.executives as ExecutiveLeaderRecord[]);
      }
      if (Array.isArray(s.supportStaff) && s.supportStaff.length > 0) {
        setSupportStaff(s.supportStaff as SupportStaffRecord[]);
      }
      if (Array.isArray(s.announcements) && s.announcements.length > 0) {
        setAnnouncements(s.announcements as Announcement[]);
      }
      if (Array.isArray(s.publicDocuments) && s.publicDocuments.length > 0) {
        setPublicDocuments(s.publicDocuments as PublicOfficialDocument[]);
      }
      if (Array.isArray(s.activityEvents) && s.activityEvents.length > 0) {
        setActivityEvents(s.activityEvents as ActivityCalendarEvent[]);
      }
      if (Array.isArray(s.activityGallery) && s.activityGallery.length > 0) {
        setActivityGallery(s.activityGallery as ActivityGalleryItem[]);
      }
      if (Array.isArray(s.conferences) && s.conferences.length > 0) {
        setConferences(s.conferences as ConferenceEvent[]);
      }
      if (Array.isArray(s.departments) && s.departments.length > 0) {
        setDepartments(s.departments as ClinicalDepartment[]);
      }
      if (Array.isArray(s.rooms) && s.rooms.length > 0) {
        setRooms(normalizeLegacyRooms(s.rooms as RoomResource[]));
      }
      if (Array.isArray(s.cpgProtocols) && s.cpgProtocols.length > 0) {
        setCpgProtocols(s.cpgProtocols as CpgProtocol[]);
      }
      if (Array.isArray(s.researchProjects) && s.researchProjects.length > 0) {
        setResearchProjects(s.researchProjects as ResearchProject[]);
      }
      if (Array.isArray(s.referenceMaterials) && s.referenceMaterials.length > 0) {
        setReferenceMaterials(s.referenceMaterials as ClinicalReferenceMaterial[]);
      }
      if (Array.isArray(s.rotationBlocks)) {
        setRotationBlocks(s.rotationBlocks as RotationScheduleBlock[]);
      }
      if (Array.isArray(s.clinicalPersonnel) && s.clinicalPersonnel.length > 0) {
        setClinicalPersonnel(
          hydrateClinicalPersonnel(s.clinicalPersonnel as ClinicalPersonnelRecord[], true)
        );
      }
      if (Array.isArray(s.roomBookings) && s.roomBookings.length > 0) {
        setRoomBookings(s.roomBookings as RoomBooking[]);
      }
      if (Array.isArray(s.roomEquipment) && s.roomEquipment.length > 0) {
        setRoomEquipment(s.roomEquipment as RoomEquipmentItem[]);
      }
      if (Array.isArray(s.shifts) && s.shifts.length > 0) {
        setShifts(s.shifts as DutyShift[]);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [authToken, authUser]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setFirebaseCloudEmail(fbUser?.email ?? null);
    });
    void verifyFirestoreConnection();
    return () => unsub();
  }, []);

  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const [publicSlices, cloudBookings] = await Promise.all([
        fetchPublicPortalFromFirestore(),
        fetchRoomBookingsFromFirestore(),
      ]);
      if (cancelled) return;

      if (publicSlices.siteBranding && typeof publicSlices.siteBranding === 'object') {
        setSiteBranding(sanitizeSiteBrandingConfig(publicSlices.siteBranding));
      }
      if (publicSlices.entryPromoPopup && typeof publicSlices.entryPromoPopup === 'object') {
        setEntryPromoPopup(sanitizeEntryPromoPopupConfig(publicSlices.entryPromoPopup));
      }
      if (Array.isArray(publicSlices.customExternalPages)) {
        setCustomExternalPages(sanitizeCustomExternalPages(publicSlices.customExternalPages));
      }
      if (Array.isArray(publicSlices.customNavMenus)) {
        setCustomNavMenus(sanitizeCustomNavMenus(publicSlices.customNavMenus));
      }
      if (publicSlices.orgProfile && typeof publicSlices.orgProfile === 'object') {
        setOrgProfile(
          normalizeOrgProfile(
            publicSlices.orgProfile as OrganizationProfileConfig,
            INITIAL_ORG_PROFILE
          )
        );
      }
      if (Array.isArray(publicSlices.historyMilestones) && publicSlices.historyMilestones.length > 0) {
        setHistoryMilestones(publicSlices.historyMilestones as HistoryMilestone[]);
      }
      if (Array.isArray(publicSlices.executives) && publicSlices.executives.length > 0) {
        setExecutives(publicSlices.executives as ExecutiveLeaderRecord[]);
      }
      if (Array.isArray(publicSlices.supportStaff) && publicSlices.supportStaff.length > 0) {
        setSupportStaff(publicSlices.supportStaff as SupportStaffRecord[]);
      }
      if (Array.isArray(publicSlices.announcements) && publicSlices.announcements.length > 0) {
        setAnnouncements(publicSlices.announcements as Announcement[]);
      }
      if (Array.isArray(publicSlices.publicDocuments) && publicSlices.publicDocuments.length > 0) {
        setPublicDocuments(publicSlices.publicDocuments as PublicOfficialDocument[]);
      }
      if (Array.isArray(publicSlices.activityEvents) && publicSlices.activityEvents.length > 0) {
        setActivityEvents(publicSlices.activityEvents as ActivityCalendarEvent[]);
      }
      if (Array.isArray(publicSlices.activityGallery) && publicSlices.activityGallery.length > 0) {
        setActivityGallery(publicSlices.activityGallery as ActivityGalleryItem[]);
      }
      if (Array.isArray(publicSlices.conferences) && publicSlices.conferences.length > 0) {
        setConferences(publicSlices.conferences as ConferenceEvent[]);
      }
      if (Array.isArray(publicSlices.departments) && publicSlices.departments.length > 0) {
        setDepartments(publicSlices.departments as ClinicalDepartment[]);
      }
      if (Array.isArray(publicSlices.rooms) && publicSlices.rooms.length > 0) {
        setRooms(normalizeLegacyRooms(publicSlices.rooms as RoomResource[]));
      }
      if (Array.isArray(publicSlices.roomEquipment) && publicSlices.roomEquipment.length > 0) {
        setRoomEquipment(publicSlices.roomEquipment as RoomEquipmentItem[]);
      }
      if (Array.isArray(publicSlices.cpgProtocols) && publicSlices.cpgProtocols.length > 0) {
        setCpgProtocols(publicSlices.cpgProtocols as CpgProtocol[]);
      }
      if (Array.isArray(publicSlices.researchProjects) && publicSlices.researchProjects.length > 0) {
        setResearchProjects(publicSlices.researchProjects as ResearchProject[]);
      }
      if (Array.isArray(publicSlices.referenceMaterials) && publicSlices.referenceMaterials.length > 0) {
        setReferenceMaterials(publicSlices.referenceMaterials as ClinicalReferenceMaterial[]);
      }
      if (Array.isArray(publicSlices.clinicalPersonnel) && publicSlices.clinicalPersonnel.length > 0) {
        setClinicalPersonnel((prev) => {
          const cloudList = publicSlices.clinicalPersonnel as ClinicalPersonnelRecord[];
          if (authUser) {
            const localPhoneById = new Map(prev.map((p) => [p.id, p.phoneOrPager]));
            const localEmailById = new Map(prev.map((p) => [p.id, p.email]));
            return cloudList.map((p) => ({
              ...p,
              phoneOrPager:
                p.phoneOrPager && p.phoneOrPager !== 'ติดต่อผ่านสำนักงาน ศศค.'
                  ? p.phoneOrPager
                  : (localPhoneById.get(p.id) ?? p.phoneOrPager),
              email: p.email ?? localEmailById.get(p.id),
            }));
          }
          return hydrateClinicalPersonnel(cloudList, true);
        });
      }
      if (cloudBookings.length > 0) {
        setRoomBookings((prev) => {
          const cloudById = new Map(cloudBookings.map((b) => [b.id, b]));
          const merged = prev.map((item) => cloudById.get(item.id) ?? item);
          const existingIds = new Set(prev.map((item) => item.id));
          const additions = cloudBookings.filter((b) => !existingIds.has(b.id));
          return [...additions, ...merged];
        });
      }
      setFirebaseHydrated(true);
    })();
    return () => {
      cancelled = true;
    };
  }, [authUser]);

  useEffect(() => {
    if (!firebaseCloudEmail) return;
    let cancelled = false;
    void fetchScopedLogbookEntriesFirestore().then((cloudEntries) => {
      if (cancelled || cloudEntries.length === 0) return;
      setLogbookEntries((prev) => {
        const cloudById = new Map(cloudEntries.map((e) => [e.id, e]));
        const updated = prev.map((e) => cloudById.get(e.id) ?? e);
        const existingIds = new Set(prev.map((e) => e.id));
        const additions = cloudEntries.filter((e) => !existingIds.has(e.id));
        return [...additions, ...updated];
      });
    });
    return () => {
      cancelled = true;
    };
  }, [firebaseCloudEmail]);

  useEffect(() => {
    if (!firebaseHydrated || !firebaseCloudEmail || !isFirebaseBootstrapAdminSignedIn()) {
      return;
    }
    const timer = window.setTimeout(() => {
      const slices = sanitizePublicSlicesForFirestore({
        siteBranding,
        entryPromoPopup,
        customExternalPages,
        customNavMenus,
        orgProfile,
        historyMilestones,
        executives,
        supportStaff,
        announcements,
        publicDocuments,
        activityEvents,
        activityGallery,
        conferences,
        departments,
        rooms,
        roomEquipment,
        cpgProtocols,
        researchProjects,
        referenceMaterials,
        clinicalPersonnel,
        rotationBlocks,
      });
      void syncPublicSlicesToFirestore(slices, authUser?.displayName ?? 'Admin');
    }, 1500);
    return () => window.clearTimeout(timer);
  }, [
    firebaseHydrated,
    firebaseCloudEmail,
    authUser?.displayName,
    siteBranding,
    entryPromoPopup,
    customExternalPages,
    customNavMenus,
    orgProfile,
    historyMilestones,
    executives,
    supportStaff,
    announcements,
    publicDocuments,
    activityEvents,
    activityGallery,
    conferences,
    departments,
    rooms,
    roomEquipment,
    cpgProtocols,
    researchProjects,
    referenceMaterials,
    clinicalPersonnel,
    rotationBlocks,
  ]);

  const isApplyingRemoteSnapshotRef = useRef(false);

  const applyPublicPortalSlices = (slices: Record<string, unknown>) => {
    if (slices.siteBranding && typeof slices.siteBranding === 'object') {
      setSiteBranding(sanitizeSiteBrandingConfig(slices.siteBranding));
    }
    if (slices.entryPromoPopup && typeof slices.entryPromoPopup === 'object') {
      setEntryPromoPopup(sanitizeEntryPromoPopupConfig(slices.entryPromoPopup));
    }
    if (Array.isArray(slices.customExternalPages)) {
      setCustomExternalPages(sanitizeCustomExternalPages(slices.customExternalPages));
    }
    if (Array.isArray(slices.customNavMenus)) {
      setCustomNavMenus(sanitizeCustomNavMenus(slices.customNavMenus));
    }
    if (slices.orgProfile && typeof slices.orgProfile === 'object') {
      setOrgProfile(
        normalizeOrgProfile(slices.orgProfile as OrganizationProfileConfig, INITIAL_ORG_PROFILE)
      );
    }
    if (Array.isArray(slices.historyMilestones) && slices.historyMilestones.length > 0) {
      setHistoryMilestones(slices.historyMilestones as HistoryMilestone[]);
    }
    if (Array.isArray(slices.executives) && slices.executives.length > 0) {
      setExecutives(slices.executives as ExecutiveLeaderRecord[]);
    }
    if (Array.isArray(slices.supportStaff) && slices.supportStaff.length > 0) {
      setSupportStaff(slices.supportStaff as SupportStaffRecord[]);
    }
    if (Array.isArray(slices.announcements) && slices.announcements.length > 0) {
      setAnnouncements(slices.announcements as Announcement[]);
    }
    if (Array.isArray(slices.publicDocuments) && slices.publicDocuments.length > 0) {
      setPublicDocuments(slices.publicDocuments as PublicOfficialDocument[]);
    }
    if (Array.isArray(slices.activityEvents) && slices.activityEvents.length > 0) {
      setActivityEvents(slices.activityEvents as ActivityCalendarEvent[]);
    }
    if (Array.isArray(slices.activityGallery) && slices.activityGallery.length > 0) {
      setActivityGallery(slices.activityGallery as ActivityGalleryItem[]);
    }
    if (Array.isArray(slices.conferences) && slices.conferences.length > 0) {
      setConferences(slices.conferences as ConferenceEvent[]);
    }
    if (Array.isArray(slices.departments) && slices.departments.length > 0) {
      setDepartments(slices.departments as ClinicalDepartment[]);
    }
    if (Array.isArray(slices.rooms) && slices.rooms.length > 0) {
      setRooms(normalizeLegacyRooms(slices.rooms as RoomResource[]));
    }
    if (Array.isArray(slices.roomEquipment) && slices.roomEquipment.length > 0) {
      setRoomEquipment(slices.roomEquipment as RoomEquipmentItem[]);
    }
    if (Array.isArray(slices.cpgProtocols) && slices.cpgProtocols.length > 0) {
      setCpgProtocols(slices.cpgProtocols as CpgProtocol[]);
    }
    if (Array.isArray(slices.researchProjects) && slices.researchProjects.length > 0) {
      setResearchProjects(slices.researchProjects as ResearchProject[]);
    }
    if (Array.isArray(slices.referenceMaterials) && slices.referenceMaterials.length > 0) {
      setReferenceMaterials(slices.referenceMaterials as ClinicalReferenceMaterial[]);
    }
  };

  const applyAcademicSliceData = (sliceId: string, data: unknown) => {
    if (!Array.isArray(data)) return;
    isApplyingRemoteSnapshotRef.current = true;
    try {
      switch (sliceId as AcademicSyncSliceId) {
        case 'dutyShifts':
          if (data.length > 0) setShifts(data as DutyShift[]);
          break;
        case 'gradingConfigs':
          if (data.length > 0) setGradingConfigs(data as CourseGradingConfig[]);
          break;
        case 'exams':
          if (data.length > 0) setExams(data as OsceExam[]);
          break;
        case 'customQrStations':
          if (data.length > 0) setCustomQrStations(data as FacultyGeneratedQrStation[]);
          break;
        case 'studentScores':
          if (data.length > 0) setStudentScores(data as StudentCourseScore[]);
          break;
        case 'facultySubmissions':
          if (data.length > 0) setFacultySubmissions(data as FacultyFormSubmission[]);
          break;
        case 'courseGradeSignOffs':
          setGradeSignOffs(data as CourseGradeSignOff[]);
          break;
        case 'leaveRequests':
          if (data.length > 0) setLeaveRequests(data as LeaveRequest[]);
          break;
        case 'advisingNotes':
          if (data.length > 0) setAdvisingNotes(data as AcademicAdvisingNote[]);
          break;
        case 'preceptorFeedbacks':
          if (data.length > 0) setPreceptorFeedbacks(data as PreceptorFeedback[]);
          break;
        case 'clinicalSkills':
          if (data.length > 0) setClinicalSkills(data as ClinicalSkillMasteryItem[]);
          break;
        case 'epas':
          if (data.length > 0) setEpas(data as EpaMilestone[]);
          break;
        case 'evaluations':
          if (data.length > 0) setEvaluations(data as OsceEvaluationRecord[]);
          break;
        case 'cohortStudents':
          if (data.length > 0) setCohortStudents(data as CohortStudentRecord[]);
          break;
        case 'quotas':
          if (data.length > 0) setQuotas(data as ProcedureQuota[]);
          break;
      }
    } finally {
      window.setTimeout(() => {
        isApplyingRemoteSnapshotRef.current = false;
      }, 250);
    }
  };

  useEffect(() => {
    const unsubPublic = subscribePublicPortalFirestore((slices) => {
      applyPublicPortalSlices(slices);
    });
    const unsubBookings = subscribeRoomBookingsFirestore((cloudBookings) => {
      setRoomBookings((prev) => {
        const cloudById = new Map(cloudBookings.map((b) => [b.id, b]));
        const merged = prev.map((item) => cloudById.get(item.id) ?? item);
        const existingIds = new Set(prev.map((item) => item.id));
        const additions = cloudBookings.filter((b) => !existingIds.has(b.id));
        return [...additions, ...merged];
      });
    });
    return () => {
      unsubPublic();
      unsubBookings();
    };
  }, []);

  useEffect(() => {
    const fbUser = auth.currentUser;
    if (!firebaseCloudEmail || !fbUser?.emailVerified) return;

    let cancelled = false;
    const effectiveRole: UserRole =
      authUser?.role ?? (isFirebaseBootstrapAdminSignedIn() ? 'admin' : 'student');

    void fetchAcademicSlicesFromFirestore(effectiveRole).then((slices) => {
      if (cancelled) return;
      for (const [sliceId, val] of Object.entries(slices)) {
        applyAcademicSliceData(sliceId, val);
      }
    });

    const isStaff =
      effectiveRole === 'faculty' ||
      effectiveRole === 'course_officer' ||
      effectiveRole === 'admin';
    const sliceIdsToWatch: readonly AcademicSyncSliceId[] = isStaff
      ? STAFF_ACADEMIC_SYNC_SLICES
      : STUDENT_READABLE_ACADEMIC_SLICES;

    const unsubscribers = sliceIdsToWatch.map((sliceId) =>
      subscribeAcademicSliceFirestore(sliceId, (payload) => {
        if (!cancelled) {
          applyAcademicSliceData(sliceId, payload);
        }
      })
    );

    return () => {
      cancelled = true;
      unsubscribers.forEach((unsub) => unsub());
    };
  }, [firebaseCloudEmail, authUser?.role]);

  useEffect(() => {
    const fbUser = auth.currentUser;
    if (!firebaseHydrated || !firebaseCloudEmail || !fbUser?.emailVerified) return;
    if (isApplyingRemoteSnapshotRef.current) return;
    const isStaff =
      authUser?.role === 'faculty' ||
      authUser?.role === 'course_officer' ||
      authUser?.role === 'admin' ||
      isFirebaseBootstrapAdminSignedIn();
    if (!isStaff) return;

    const timer = window.setTimeout(() => {
      void syncAcademicSlicesToFirestore(
        {
          dutyShifts: shifts,
          gradingConfigs,
          exams,
          customQrStations,
          studentScores,
          facultySubmissions,
          courseGradeSignOffs: gradeSignOffs,
          leaveRequests,
          advisingNotes,
          preceptorFeedbacks,
          clinicalSkills,
          epas,
          evaluations,
          cohortStudents,
          quotas,
        },
        authUser?.displayName ?? firebaseCloudEmail
      );
    }, 1800);
    return () => window.clearTimeout(timer);
  }, [
    firebaseHydrated,
    firebaseCloudEmail,
    authUser?.role,
    authUser?.displayName,
    shifts,
    gradingConfigs,
    exams,
    customQrStations,
    studentScores,
    facultySubmissions,
    gradeSignOffs,
    leaveRequests,
    advisingNotes,
    preceptorFeedbacks,
    clinicalSkills,
    epas,
    evaluations,
    cohortStudents,
    quotas,
  ]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((prev) => (prev === msg ? null : prev));
    }, 3200);
  };

  const isAuthenticated = Boolean(authUser);
  const activeRole: UserRole = authUser ? authUser.role : 'student';
  const activeStudentId = authUser?.studentId ?? '64104218';
  const activeStudentName =
    authUser?.role === 'student'
      ? authUser.displayName
      : (COHORT_STUDENTS.find((s) => s.studentId === activeStudentId)?.studentName ??
        'นศพ.ธนภัทร ศรีสุรินทร์');
  const authenticatedDisplayName = authUser?.displayName;
  const assignedCourseCodes = authUser?.assignedCourseCodes;

  const isStudentRole = authUser?.role === 'student';
  const scopedStudentScores = useMemo(
    () =>
      isStudentRole
        ? studentScores.filter((s) => s.studentId === activeStudentId)
        : studentScores,
    [isStudentRole, studentScores, activeStudentId]
  );
  const scopedEvaluations = useMemo(
    () =>
      isStudentRole
        ? evaluations.filter((e) => e.studentName === activeStudentName)
        : evaluations,
    [isStudentRole, evaluations, activeStudentName]
  );
  const scopedFacultySubmissions = useMemo(
    () =>
      isStudentRole
        ? facultySubmissions.filter((f) => f.studentId === activeStudentId)
        : facultySubmissions,
    [isStudentRole, facultySubmissions, activeStudentId]
  );
  const scopedLeaveRequests = useMemo(
    () =>
      isStudentRole
        ? leaveRequests.filter((l) => l.studentId === activeStudentId)
        : leaveRequests,
    [isStudentRole, leaveRequests, activeStudentId]
  );
  const scopedBedsideCheckIns = useMemo(
    () =>
      isStudentRole
        ? bedsideCheckIns.filter((b) => b.studentName === activeStudentName)
        : bedsideCheckIns,
    [isStudentRole, bedsideCheckIns, activeStudentName]
  );

  const canManageAdminOrCourseOfficer = hasRoleAccess(
    activeRole,
    isAuthenticated,
    ADMIN_OFFICER_ROLES
  );

  const runWithRbac = <Args extends unknown[]>(
    allowedRoles: readonly UserRole[],
    actionLabel: string,
    handler: (...args: Args) => void
  ) => {
    return (...args: Args) => {
      if (!authUser || !hasRoleAccess(authUser.role, true, allowedRoles)) {
        showToast(
          `จำกัดสิทธิ์การเข้าถึง: เฉพาะแอดมิน (ระดับ 3B) หรือนักวิชาการประจำรายวิชา (ระดับ 3A) จึงจะ${actionLabel}ได้`
        );
        return;
      }
      handler(...args);
    };
  };

  const requireAuthenticated = (actionLabel: string): boolean => {
    if (authUser) return true;
    handleOpenAuthModal('login');
    showToast(`กรุณาเข้าสู่ระบบสมาชิก ศศค. ก่อน${actionLabel}`);
    return false;
  };

  const appendAuditEntry = (
    category: AuditLogCategory,
    action: string,
    targetLabel: string,
    detail: string
  ) => {
    if (!authUser) return;
    const actorName = authUser.displayName;
    const actorUsername = authUser.username;
    const actorRole = authUser.role;
    const now = new Date();
    const timestampLabel = new Intl.DateTimeFormat('th-TH', {
      timeZone: 'Asia/Bangkok',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(now);
    const localEntry: AuditLogEntry = {
      id: `aud-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      isoTimestamp: now.toISOString(),
      timestampLabel,
      actorName,
      actorUsername,
      actorRole,
      category,
      action,
      targetLabel,
      detail,
    };
    setAuditLogs((prev) => [localEntry, ...prev].slice(0, 500));
    void recordServerAuditLog(authToken, { category, action, targetLabel, detail });
  };

  const recordUsageEvent = (
    category: PortalUsageCategory,
    moduleId: ActiveTab | 'auth' | 'admin',
    actionLabel: string,
    actorOverride?: AuthUserProfile | null
  ) => {
    const actor = actorOverride ?? authUser;
    if (!actor) return;
    const ev = createUsageEvent({
      actorName: actor.displayName,
      actorUsername: actor.username,
      role: actor.role,
      category,
      moduleId,
      actionLabel,
    });
    setUsageEvents((prev) => [ev, ...prev].slice(0, 1200));
  };

  const handleSelectTab = (tab: ActiveTab) => {
    setActiveTab(tab);
    if (authUser) {
      recordUsageEvent(
        'navigation',
        tab,
        `เปิดใช้งานเมนู ${MODULE_THAI_LABELS[tab]}`
      );
    }
  };

  const handleSelectHomeSubSection = (sub: HomeSubSection) => {
    setActiveTab('overview');
    setHomeSubSection(sub);
    if (authUser) {
      recordUsageEvent('navigation', 'overview', `เปิดหมวดย่อยหน้าหลัก: ${sub}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenCustomPage = (pageIdOrSlug: string) => {
    const matched = customExternalPages.find(
      (p) => p.id === pageIdOrSlug || p.slug === pageIdOrSlug
    );
    const resolvedId = matched?.id ?? pageIdOrSlug;
    setActiveCustomPageId(resolvedId);
    setActiveTab('custom_page');
    if (authUser) {
      recordUsageEvent(
        'navigation',
        'custom_page',
        `เปิดหน้าเชื่อมโยงภายนอก: ${matched?.title ?? resolvedId}`
      );
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleOpenAdminSection = (domain: string, subEntity: string) => {
    if (!authUser || !hasRoleAccess(authUser.role, true, ADMIN_ONLY_ROLES)) {
      showToast('จำกัดสิทธิ์: ระบบหลังบ้านเข้าถึงได้เฉพาะบัญชีแอดมิน (ระดับ 3B) เท่านั้น');
      return;
    }
    setAdminInitialTarget({
      domain: domain as BackOfficeDomain,
      subEntity,
    });
    setActiveTab('admin');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const runAdminOnly = <Args extends unknown[]>(
    actionLabel: string,
    handler: (...args: Args) => void
  ) => {
    return (...args: Args) => {
      if (!authUser || !hasRoleAccess(authUser.role, true, ADMIN_ONLY_ROLES)) {
        showToast(
          `จำกัดสิทธิ์การเข้าถึง: ระบบหลังบ้านแก้ไขได้เฉพาะบัญชีแอดมิน (ระดับ 3B) จึงจะ${actionLabel}ได้`
        );
        return;
      }
      appendAuditEntry('admin_crud', actionLabel, 'Admin Back-Office', `แก้ไขข้อมูลผ่านระบบหลังบ้าน: ${actionLabel}`);
      recordUsageEvent('admin', 'admin', actionLabel);
      handler(...args);
    };
  };

  const handleOpenAuthModal = (tab: 'login' | 'manage' | 'password' | 'forgot') => {
    if (!authUser) {
      setAuthModalTab(tab === 'forgot' ? 'forgot' : 'login');
      setAuthModalOpen(true);
      return;
    }
    if (tab === 'manage') {
      if (!hasRoleAccess(authUser.role, true, ADMIN_OFFICER_ROLES)) {
        showToast('จำกัดสิทธิ์: เฉพาะแอดมินหรือนักวิชาการประจำรายวิชาเท่านั้นที่จัดการสมาชิกได้');
        return;
      }
      if (authUser.role === 'admin') {
        handleOpenAdminSection('system', 'authManage');
        return;
      }
    }
    setAuthModalTab(tab);
    setAuthModalOpen(true);
  };

  const handleAuthenticated = (token: string, user: AuthUserProfile) => {
    setAuthToken(token);
    setAuthUser(user);
    const urlTabParam =
      typeof window !== 'undefined'
        ? new URLSearchParams(window.location.search).get('tab')
        : null;
    if (urlTabParam && (ALLOWED_TABS as readonly string[]).includes(urlTabParam)) {
      setActiveTab(urlTabParam as ActiveTab);
    }
    setAuthModalOpen(false);
    recordUsageEvent('login', 'auth', 'เข้าสู่ระบบพอร์ทัลสำเร็จ', user);
    showToast(`เข้าสู่ระบบในนาม ${user.displayName} (@${user.username}) สำเร็จ`);
    void upsertUserProfileFirestore(user);

    void fetchServerPortalState(token).then((syncRes) => {
      if (!syncRes.supported) {
        setServerSyncMode('local');
        return;
      }
      setServerSyncMode('server');
      const s = syncRes.state ?? {};
      if (Array.isArray(s.departments) && s.departments.length > 0) setDepartments(s.departments as ClinicalDepartment[]);
      if (Array.isArray(s.gradingConfigs) && s.gradingConfigs.length > 0) setGradingConfigs(s.gradingConfigs as CourseGradingConfig[]);
      if (Array.isArray(s.exams) && s.exams.length > 0) setExams(s.exams as OsceExam[]);
      if (Array.isArray(s.evaluations) && s.evaluations.length > 0) setEvaluations(s.evaluations as OsceEvaluationRecord[]);
      if (Array.isArray(s.studentScores) && s.studentScores.length > 0) setStudentScores(s.studentScores as StudentCourseScore[]);
      if (Array.isArray(s.epas) && s.epas.length > 0) setEpas(s.epas as EpaMilestone[]);
      if (Array.isArray(s.courseGrades) && s.courseGrades.length > 0) setCourseGrades(s.courseGrades as CourseGrade[]);
      if (Array.isArray(s.conferences) && s.conferences.length > 0) setConferences(s.conferences as ConferenceEvent[]);
      if (Array.isArray(s.announcements) && s.announcements.length > 0) setAnnouncements(s.announcements as Announcement[]);
      if (Array.isArray(s.publicDocuments) && s.publicDocuments.length > 0) setPublicDocuments(s.publicDocuments as PublicOfficialDocument[]);
      if (Array.isArray(s.advisingNotes) && s.advisingNotes.length > 0) setAdvisingNotes(s.advisingNotes as AcademicAdvisingNote[]);
      if (Array.isArray(s.shifts) && s.shifts.length > 0) setShifts(s.shifts as DutyShift[]);
      if (Array.isArray(s.leaveRequests) && s.leaveRequests.length > 0) setLeaveRequests(s.leaveRequests as LeaveRequest[]);
      if (Array.isArray(s.roomBookings) && s.roomBookings.length > 0) setRoomBookings(s.roomBookings as RoomBooking[]);
      if (Array.isArray(s.roomEquipment) && s.roomEquipment.length > 0) setRoomEquipment(s.roomEquipment as RoomEquipmentItem[]);
      if (Array.isArray(s.rooms) && s.rooms.length > 0) setRooms(normalizeLegacyRooms(s.rooms as RoomResource[]));
      if (Array.isArray(s.quotas) && s.quotas.length > 0) setQuotas(s.quotas as ProcedureQuota[]);
      if (Array.isArray(s.clinicalSkills) && s.clinicalSkills.length > 0) setClinicalSkills(s.clinicalSkills as ClinicalSkillMasteryItem[]);
      if (Array.isArray(s.logbookEntries) && s.logbookEntries.length > 0) setLogbookEntries(s.logbookEntries as LogbookEntry[]);
      if (Array.isArray(s.cpgProtocols) && s.cpgProtocols.length > 0) setCpgProtocols(s.cpgProtocols as CpgProtocol[]);
      if (Array.isArray(s.referenceMaterials) && s.referenceMaterials.length > 0) setReferenceMaterials(s.referenceMaterials as ClinicalReferenceMaterial[]);
      if (Array.isArray(s.researchProjects) && s.researchProjects.length > 0) setResearchProjects(s.researchProjects as ResearchProject[]);
      if (Array.isArray(s.welfareRequests) && s.welfareRequests.length > 0) setWelfareRequests(s.welfareRequests as WelfareRequest[]);
      if (Array.isArray(s.preceptorFeedbacks) && s.preceptorFeedbacks.length > 0) setPreceptorFeedbacks(s.preceptorFeedbacks as PreceptorFeedback[]);
      if (Array.isArray(s.bedsideCheckIns) && s.bedsideCheckIns.length > 0) setBedsideCheckIns(s.bedsideCheckIns as BedsideCheckInRecord[]);
      if (Array.isArray(s.customQrStations) && s.customQrStations.length > 0) setCustomQrStations(s.customQrStations as FacultyGeneratedQrStation[]);
      if (Array.isArray(s.clinicalPersonnel) && s.clinicalPersonnel.length > 0) {
        setClinicalPersonnel(
          hydrateClinicalPersonnel(s.clinicalPersonnel as ClinicalPersonnelRecord[], false)
        );
      }
      if (Array.isArray(s.cohortStudents) && s.cohortStudents.length > 0) {
        const seedPhotoById = new Map(COHORT_STUDENTS.map((st) => [st.studentId, st.photoUrl]));
        setCohortStudents(
          (s.cohortStudents as CohortStudentRecord[]).map((st) => ({
            ...st,
            photoUrl: st.photoUrl !== undefined ? st.photoUrl : seedPhotoById.get(st.studentId),
          }))
        );
      }
      if (s.studentPhotos && typeof s.studentPhotos === 'object') {
        setStudentPhotos({
          ...INITIAL_STUDENT_PHOTOS,
          ...(s.studentPhotos as StudentPhotoMap),
        });
      }
      if (Array.isArray(s.rotationBlocks)) setRotationBlocks(s.rotationBlocks as RotationScheduleBlock[]);
      if (Array.isArray(s.gradeSignOffs)) setGradeSignOffs(s.gradeSignOffs as CourseGradeSignOff[]);
      if (s.siteBranding && typeof s.siteBranding === 'object') {
        setSiteBranding(sanitizeSiteBrandingConfig(s.siteBranding));
      }
      if (s.notificationSettings && typeof s.notificationSettings === 'object') {
        setNotificationSettings((prev) => ({
          ...prev,
          ...(s.notificationSettings as Partial<NotificationChannelSettings>),
        }));
      }
      if (s.entryPromoPopup && typeof s.entryPromoPopup === 'object') {
        setEntryPromoPopup(sanitizeEntryPromoPopupConfig(s.entryPromoPopup));
      }
      if (Array.isArray(s.customExternalPages)) {
        setCustomExternalPages(sanitizeCustomExternalPages(s.customExternalPages));
      }
      if (Array.isArray(s.customNavMenus)) {
        setCustomNavMenus(sanitizeCustomNavMenus(s.customNavMenus));
      }
      if (s.orgProfile && typeof s.orgProfile === 'object') {
        setOrgProfile(
          normalizeOrgProfile(s.orgProfile as OrganizationProfileConfig, INITIAL_ORG_PROFILE)
        );
      }
      if (Array.isArray(s.historyMilestones) && s.historyMilestones.length > 0) {
        setHistoryMilestones(s.historyMilestones as HistoryMilestone[]);
      }
      if (Array.isArray(s.executives) && s.executives.length > 0) {
        setExecutives(s.executives as ExecutiveLeaderRecord[]);
      }
      if (Array.isArray(s.supportStaff) && s.supportStaff.length > 0) {
        setSupportStaff(s.supportStaff as SupportStaffRecord[]);
      }
      if (Array.isArray(s.activityEvents) && s.activityEvents.length > 0) {
        setActivityEvents(s.activityEvents as ActivityCalendarEvent[]);
      }
      if (Array.isArray(s.activityGallery) && s.activityGallery.length > 0) {
        setActivityGallery(s.activityGallery as ActivityGalleryItem[]);
      }
      void fetchServerPdpaRequests(token).then((reqs) => {
        if (Array.isArray(reqs) && reqs.length > 0) {
          setPdpaRequests(reqs);
        }
      });
      if (firebaseCloudEmail) {
        void fetchPdpaRequestsFirestore().then((cloudReqs) => {
          if (cloudReqs.length > 0) {
            setPdpaRequests((prev) => {
              const byId = new Map(cloudReqs.map((r) => [r.id, r]));
              const merged = prev.map((r) => byId.get(r.id) ?? r);
              const existingIds = new Set(prev.map((r) => r.id));
              const additions = cloudReqs.filter((r) => !existingIds.has(r.id));
              return [...additions, ...merged];
            });
          }
        });
      }
      if (Array.isArray(s.usageEvents) && s.usageEvents.length > 0) {
        setUsageEvents(s.usageEvents as PortalUsageEvent[]);
      }
      if (Array.isArray(syncRes.auditLogs) && syncRes.auditLogs.length > 0) {
        setAuditLogs(syncRes.auditLogs);
      }
    });
  };

  const handleOpenPersonnelDirectory = (
    category: DirectoryCategoryTab,
    yearFilter = 'ทั้งหมด'
  ) => {
    if (category === 'student' && !authUser) {
      handleOpenAuthModal('login');
      showToast('ข้อมูลรายชื่อและรูปถ่ายนักศึกษาแพทย์สงวนสิทธิ์เฉพาะสมาชิกที่เข้าสู่ระบบ (PDPA)');
      return;
    }
    setPersonnelModalCategory(category);
    setPersonnelModalYear(yearFilter);
    setPersonnelModalOpen(true);
  };

  const handleLogout = async () => {
    await logoutAccount(authToken);
    await signOutFirebase();
    setAuthToken(null);
    setAuthUser(null);
    setServerSyncMode('local');
    setLogbookModalOpen(false);
    setLogbookPrefill(null);
    setDirectoryModalOpen(false);
    setPersonnelModalOpen(false);
    setQuickSearchOpen(false);
    setSheetsSyncModalOpen(false);
    setQrGeneratorOpen(false);
    setAuthModalOpen(false);
    setIsScreenLocked(false);
    setAdminInitialTarget(null);
    setExternalScanPayload(null);
    setActiveTab('overview');
    setHomeSubSection('all');
    showToast('ออกจากระบบเรียบร้อยแล้ว');
  };

  const handleToggleConferenceCheckIn = (id: string) => {
    if (!requireAuthenticated('ลงชื่อเข้าร่วมประชุมวิชาการ')) return;
    setConferences((prev) =>
      prev.map((c) => {
        if (c.id !== id) return c;
        const nextChecked = !c.checkedIn;
        showToast(
          nextChecked
            ? `ลงชื่อเข้าร่วม ${c.type} เรียบร้อยแล้ว`
            : `ยกเลิกการลงชื่อ ${c.type}`
        );
        return {
          ...c,
          checkedIn: nextChecked,
          attendeeCount: nextChecked ? c.attendeeCount + 1 : Math.max(0, c.attendeeCount - 1),
        };
      })
    );
  };

  const handleAddAnnouncement = (ann: Omit<Announcement, 'id' | 'date'>) => {
    if (!requireAuthenticated('เผยแพร่ประกาศ')) return;
    const newItem: Announcement = {
      ...ann,
      id: `ann-${Date.now()}`,
      date: '24 พ.ย. 2569',
    };
    setAnnouncements((prev) => [newItem, ...prev]);
    showToast('เผยแพร่ประกาศศูนย์แพทยฯ เรียบร้อยแล้ว');
  };

  const handleCheckInShift = (shiftId: string) => {
    if (!requireAuthenticated('ลงเวลาขึ้นเวร')) return;
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')} น.`;
    setShifts((prev) =>
      prev.map((s) =>
        s.id === shiftId ? { ...s, checkedInAt: timeStr, checkInMethod: 'manual' } : s
      )
    );
    recordUsageEvent('roster', 'curriculum', 'ลงเวลาขึ้นเวรหอผู้ป่วย');
    showToast(`บันทึกเวลาขึ้นเวรหอผู้ป่วย (${timeStr}) เรียบร้อยแล้ว`);
  };

  const handleOpenFacultyQrGenerator = (kind: 'ward' | 'procedure' = 'ward') => {
    if (!authUser || !hasRoleAccess(authUser.role, true, STAFF_QR_ROLES)) {
      showToast('จำกัดสิทธิ์: เฉพาะอาจารย์แพทย์ นักวิชาการ และแอดมินจึงจะสร้าง QR Code ได้');
      return;
    }
    setQrGeneratorKind(kind);
    setQrGeneratorOpen(true);
  };

  const handleCreateQrStation = (station: FacultyGeneratedQrStation) => {
    setCustomQrStations((prev) => [station, ...prev]);
    showToast(
      station.kind === 'procedure'
        ? `สร้าง QR หัตถการ ${station.code} เรียบร้อยแล้ว`
        : `สร้าง QR หอผู้ป่วย ${station.code} เรียบร้อยแล้ว`
    );
  };

  const handleToggleQrStationActive = (stationId: string) => {
    setCustomQrStations((prev) =>
      prev.map((st) => {
        if (st.id !== stationId) return st;
        const nextActive = !st.isActive;
        showToast(
          nextActive
            ? `เปิดใช้งาน QR ${st.code} แล้ว`
            : `ปิดใช้งานชั่วคราว QR ${st.code} แล้ว`
        );
        return { ...st, isActive: nextActive };
      })
    );
  };

  const handleDeleteQrStation = (stationId: string) => {
    setCustomQrStations((prev) => prev.filter((st) => st.id !== stationId));
    showToast('ลบรายการ QR Code ออกจากระบบแล้ว');
  };

  const handleQrCheckIn = (payload: WardQrPayload): QrCheckInResult | null => {
    if (!authUser) {
      handleOpenAuthModal('login');
      showToast('กรุณาเข้าสู่ระบบสมาชิก ศศค. ก่อนสแกน QR เข้าเวร');
      return null;
    }
    if (payload.qrId) {
      const station = customQrStations.find((st) => st.id === payload.qrId);
      if (station && !station.isActive) {
        showToast(`QR Code ${station.code} ถูกปิดการใช้งานโดยอาจารย์แพทย์แล้ว`);
        return null;
      }
      if (station) {
        setCustomQrStations((prev) =>
          prev.map((st) =>
            st.id === station.id ? { ...st, checkInCount: st.checkInCount + 1 } : st
          )
        );
      }
    }

    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')} น.`;

    const matchedShift =
      (payload.shiftId
        ? shifts.find((s) => s.id === payload.shiftId && !s.checkedInAt)
        : undefined) ??
      shifts.find(
        (s) =>
          !s.checkedInAt &&
          s.assignedStudent === activeStudentName &&
          (s.wardOrUnit === payload.wardOrUnit || s.department === payload.department)
      ) ??
      shifts.find(
        (s) =>
          !s.checkedInAt &&
          (s.wardOrUnit === payload.wardOrUnit || s.department === payload.department)
      );

    if (matchedShift) {
      const updatedShift: DutyShift = {
        ...matchedShift,
        checkedInAt: timeStr,
        checkInMethod: 'qr_scan',
        checkInWardCode: payload.wardCode,
      };
      setShifts((prev) =>
        prev.map((s) => (s.id === matchedShift.id ? updatedShift : s))
      );
      showToast(
        `สแกน QR ลงเวลาเข้า ${payload.wardOrUnit} (${timeStr}) เรียบร้อยแล้ว`
      );
      return {
        shift: updatedShift,
        matchedExisting: true,
        wardCode: payload.wardCode,
      };
    }

    const activeStudent = COHORT_STUDENTS.find(
      (s) => s.studentId === activeStudentId
    );
    const deptMeta = departments.find(
      (d) => d.nameTh === payload.department
    );
    const thaiMonths = [
      'ม.ค.',
      'ก.พ.',
      'มี.ค.',
      'เม.ย.',
      'พ.ค.',
      'มิ.ย.',
      'ก.ค.',
      'ส.ค.',
      'ก.ย.',
      'ต.ค.',
      'พ.ย.',
      'ธ.ค.',
    ];
    const thaiDays = [
      'อาทิตย์',
      'จันทร์',
      'อังคาร',
      'พุธ',
      'พฤหัสบดี',
      'ศุกร์',
      'เสาร์',
    ];
    const isoDate = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(
      2,
      '0'
    )}-${String(now.getDate()).padStart(2, '0')}`;
    const thaiDate = `${now.getDate()} ${thaiMonths[now.getMonth()]} ${
      now.getFullYear() + 543
    }`;

    const newShift: DutyShift = {
      id: `shift-qr-${Date.now()}`,
      isoDate,
      date: thaiDate,
      dayLabel: thaiDays[now.getDay()],
      department: payload.department,
      wardOrUnit: payload.wardOrUnit,
      shiftType: payload.shiftType || 'ลงเวลาปฏิบัติงานด้วย QR Code',
      timeRange: `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')} - 16:00`,
      assignedStudent: activeStudentName,
      studentYear: activeStudent?.yearLevel ?? '6',
      supervisingStaff:
        payload.supervisingStaff || deptMeta?.headPreceptor || 'อาจารย์แพทย์ประจำหอผู้ป่วย',
      checkedInAt: timeStr,
      checkInMethod: 'qr_scan',
      checkInWardCode: payload.wardCode,
      swapStatus: 'none',
    };

    setShifts((prev) => [newShift, ...prev]);
    showToast(
      `สแกน QR บันทึกการมาถึง ${payload.wardOrUnit} (${timeStr}) เรียบร้อยแล้ว`
    );
    return {
      shift: newShift,
      matchedExisting: false,
      wardCode: payload.wardCode,
    };
  };

  const handleProcedureQrCheckIn = (
    payload: ProcedureQrPayload
  ): ProcedureCheckInResult | null => {
    if (!authUser) {
      handleOpenAuthModal('login');
      showToast('กรุณาเข้าสู่ระบบสมาชิก ศศค. ก่อนเช็กอินหัตถการ');
      return null;
    }
    if (payload.qrId) {
      const station = customQrStations.find((st) => st.id === payload.qrId);
      if (station && !station.isActive) {
        showToast(`QR หัตถการ ${station.code} ถูกปิดการใช้งานโดยอาจารย์แพทย์แล้ว`);
        return null;
      }
      if (station) {
        setCustomQrStations((prev) =>
          prev.map((st) =>
            st.id === station.id ? { ...st, checkInCount: st.checkInCount + 1 } : st
          )
        );
      }
    }

    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')} น.`;
    const logbookId = `log-qrproc-${Date.now()}`;

    const newLogEntry: LogbookEntry = {
      id: logbookId,
      date: '24 พ.ย. 2569',
      department: payload.department,
      setting: payload.setting,
      caseCode: payload.procedureCode,
      patientSummary: `สแกน QR เช็กอินหัตถการ ณ ${payload.wardOrUnit}`,
      icd10: 'Z48.9',
      diagnosis: 'เช็กอินหัตถการอัตโนมัติผ่าน QR Code',
      procedure: payload.procedureName,
      role: payload.defaultRole,
      preceptor: payload.supervisingStaff,
      reflection: `เช็กอินหัตถการอัตโนมัติผ่าน QR Code (${payload.procedureCode}) ณ ${payload.wardOrUnit} เวลา ${timeStr}`,
      status: 'approved',
      feedback: `รับรองอัตโนมัติผ่าน QR Code โดย ${payload.supervisingStaff}`,
    };

    setLogbookEntries((prev) => [newLogEntry, ...prev]);

    const normalizedProcBase = payload.procedureName.split(' (')[0].trim().toLowerCase();
    setQuotas((prev) =>
      prev.map((q) => {
        const qBase = q.name.split(' (')[0].trim().toLowerCase();
        if (q.name === payload.procedureName || qBase === normalizedProcBase) {
          return { ...q, completed: q.completed + 1 };
        }
        return q;
      })
    );

    const matchedSkill = clinicalSkills.find(
      (s) =>
        s.procedureName === payload.procedureName ||
        payload.procedureName.toLowerCase().startsWith(s.procedureName.toLowerCase()) ||
        payload.procedureName.includes(s.code)
    );

    if (matchedSkill) {
      setClinicalSkills((prev) =>
        prev.map((s) =>
          s.id === matchedSkill.id
            ? {
                ...s,
                studentPracticed: true,
                studentMarkedAt: s.studentMarkedAt ?? '24 พ.ย. 2569',
                facultyValidated: true,
                facultySignerName: payload.supervisingStaff,
                facultySignatureRef: payload.procedureCode,
                validatedAt: '24 พ.ย. 2569',
              }
            : s
        )
      );
    }

    showToast(
      `เช็กอินหัตถการ "${payload.procedureName}" เข้า E-Logbook และรับรองผลอัตโนมัติแล้ว`
    );

    return {
      procedureCode: payload.procedureCode,
      procedureName: payload.procedureName,
      department: payload.department,
      wardOrUnit: payload.wardOrUnit,
      setting: payload.setting,
      role: payload.defaultRole,
      supervisingStaff: payload.supervisingStaff,
      checkedInAt: timeStr,
      logbookId,
      matchedSkillValidated: Boolean(matchedSkill),
    };
  };

  const handleBedsideQrCheckIn = (
    payload: BedsideQrPayload
  ): BedsideCheckInRecord => {
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')} น.`;
    const newRecord: BedsideCheckInRecord = {
      id: `bed-chk-${Date.now()}`,
      bedsideCode: payload.bedsideCode,
      scanKind: payload.scanKind,
      department: payload.department,
      wardOrUnit: payload.wardOrUnit,
      bedOrRoom: payload.bedOrRoom,
      caseCode: payload.caseCode,
      patientSummary: payload.patientSummary,
      diagnosis: payload.diagnosis,
      icd10: payload.icd10,
      supervisingStaff: payload.supervisingStaff,
      studentName: activeStudentName,
      checkedInAt: timeStr,
      checkedInDate: '24 พ.ย. 2569',
      roleInEncounter: payload.scanKind === 'ward_round' ? 'Observe' : 'Assist',
    };
    setBedsideCheckIns((prev) => [newRecord, ...prev]);
    showToast(
      `สแกน QR เข้าเคส ${payload.caseCode} (${payload.bedOrRoom}) เวลา ${timeStr} แล้ว`
    );
    return newRecord;
  };

  const handleSaveBedsideReflection = (
    recordId: string,
    input: BedsideReflectionInput
  ) => {
    const target = bedsideCheckIns.find((r) => r.id === recordId);
    if (!target) return;

    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')} น.`;

    let syncedLogbookId = target.syncedToLogbookId;
    if (input.syncToLogbook && !syncedLogbookId) {
      syncedLogbookId = `log-bed-${Date.now()}`;
      const newLogEntry: LogbookEntry = {
        id: syncedLogbookId,
        date: target.checkedInDate,
        department: target.department,
        setting: target.wardOrUnit.includes('ER')
          ? 'ER'
          : target.wardOrUnit.includes('คลอด')
            ? 'LR'
            : 'IPD',
        caseCode: target.caseCode,
        patientSummary: target.patientSummary,
        icd10: target.icd10,
        diagnosis: target.diagnosis,
        procedure:
          input.clinicalTakeaway ||
          (target.scanKind === 'ward_round'
            ? 'Bedside Ward Round Case Discussion'
            : 'Bedside History & Physical Examination'),
        role: input.roleInEncounter,
        preceptor: target.supervisingStaff,
        reflection: input.reflectionNote,
        status: 'pending',
      };
      setLogbookEntries((prev) => [newLogEntry, ...prev]);
    }

    setBedsideCheckIns((prev) =>
      prev.map((rec) =>
        rec.id === recordId
          ? {
              ...rec,
              roleInEncounter: input.roleInEncounter,
              clinicalTakeaway: input.clinicalTakeaway || undefined,
              reflectionNote: input.reflectionNote,
              reflectionSavedAt: timeStr,
              syncedToLogbookId: syncedLogbookId,
            }
          : rec
      )
    );

    showToast(
      input.syncToLogbook && !target.syncedToLogbookId
        ? 'บันทึก Clinical Reflection และส่งเข้า E-Logbook เรียบร้อยแล้ว'
        : 'บันทึก Clinical Reflection / Case Note เรียบร้อยแล้ว'
    );
  };

  const handleSaveBedsideRoundingNote = (
    recordId: string,
    payload: {
      roundingNote: string;
      roundingKeyVitalsOrLabs?: string;
      roundingTodo?: string;
      roundingPriority: 'normal' | 'watch';
    }
  ) => {
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')} น.`;

    setBedsideCheckIns((prev) =>
      prev.map((rec) =>
        rec.id === recordId
          ? {
              ...rec,
              roundingNote: payload.roundingNote.trim() || undefined,
              roundingKeyVitalsOrLabs: payload.roundingKeyVitalsOrLabs?.trim() || undefined,
              roundingTodo: payload.roundingTodo?.trim() || undefined,
              roundingPriority: payload.roundingPriority,
              roundingUpdatedAt: payload.roundingNote.trim() || payload.roundingKeyVitalsOrLabs?.trim() || payload.roundingTodo?.trim()
                ? timeStr
                : undefined,
            }
          : rec
      )
    );

    showToast(
      payload.roundingNote.trim() || payload.roundingKeyVitalsOrLabs?.trim() || payload.roundingTodo?.trim()
        ? 'บันทึก Patient Rounding Note ส่วนตัวเรียบร้อยแล้ว'
        : 'ล้างบันทึก Rounding Note สำหรับเคสนี้แล้ว'
    );
  };

  const handleSaveBedsideSbarHandoff = (
    recordId: string,
    payload: Omit<SbarHandoffRecord, 'savedAt'>
  ) => {
    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')} น.`;

    setBedsideCheckIns((prev) =>
      prev.map((rec) =>
        rec.id === recordId
          ? {
              ...rec,
              sbarHandoff: {
                ...payload,
                savedAt: timeStr,
              },
            }
          : rec
      )
    );

    showToast('บันทึกแบบฟอร์มส่งเวรมาตรฐาน SBAR ลงประวัติเคสเรียบร้อยแล้ว');
  };

  const handleRequestSwap = (shiftId: string, note: string) => {
    if (!requireAuthenticated('ยื่นคำขอแลกเวร')) return;
    const targetShift = shifts.find((s) => s.id === shiftId);
    setShifts((prev) =>
      prev.map((s) =>
        s.id === shiftId ? { ...s, swapStatus: 'requested', swapNote: note } : s
      )
    );
    if (notificationSettings.webhookEnabled && notificationSettings.webhookUrl) {
      void dispatchEventNotificationWebhook(authToken, {
        webhookUrl: notificationSettings.webhookUrl,
        eventType: 'shift_swap',
        title: 'คำขอแลกเวรปฏิบัติงานใหม่',
        message: `${currentActorName} ยื่นคำขอแลกเวร${targetShift ? ` (${targetShift.department} · ${targetShift.dayLabel})` : ''} เหตุผล: ${note}`,
      });
    }
    showToast('ส่งคำขอแลกเวรให้อาจารย์และฝ่ายวิชาการพิจารณาแล้ว');
  };

  const handleApproveSwap = (shiftId: string) => {
    if (!authUser || !hasRoleAccess(authUser.role, true, STAFF_QR_ROLES)) {
      showToast('จำกัดสิทธิ์: เฉพาะอาจารย์แพทย์ นักวิชาการ หรือแอดมินจึงจะอนุมัติแลกเวรได้');
      return;
    }
    const targetShift = shifts.find((s) => s.id === shiftId);
    setShifts((prev) =>
      prev.map((s) => (s.id === shiftId ? { ...s, swapStatus: 'approved' } : s))
    );
    appendAuditEntry('roster', 'อนุมัติคำขอแลกเวร', shiftId, 'อนุมัติคำขอแลกเวรปฏิบัติงานหอผู้ป่วย');
    if (notificationSettings.webhookEnabled && notificationSettings.webhookUrl) {
      void dispatchEventNotificationWebhook(authToken, {
        webhookUrl: notificationSettings.webhookUrl,
        eventType: 'shift_swap',
        title: 'อนุมัติคำขอแลกเวรปฏิบัติงานแล้ว',
        message: `${currentActorName} อนุมัติคำขอแลกเวร${targetShift ? ` (${targetShift.department} · ${targetShift.dayLabel})` : ''}`,
      });
    }
    showToast('อนุมัติคำขอแลกเวรเรียบร้อยแล้ว');
  };

  const handleAddLogbookEntry = (entry: Omit<LogbookEntry, 'id' | 'status'>) => {
    if (!requireAuthenticated('บันทึกเคส E-Logbook')) return;
    const newEntry: LogbookEntry = {
      ...entry,
      id: `log-${Date.now()}`,
      status: 'pending',
    };
    setLogbookEntries((prev) => [newEntry, ...prev]);
    setQuotas((prev) =>
      prev.map((q) =>
        q.name === entry.procedure ? { ...q, completed: q.completed + 1 } : q
      )
    );
    void upsertLogbookEntryFirestore(newEntry);
    if (notificationSettings.notifyOnLogbookReview !== false) {
      void dispatchClinicalAlertNotification(authToken, notificationSettings, {
        eventType: 'logbook_review',
        title: `บันทึก E-Logbook ใหม่รอรับรอง: ${entry.procedure}`,
        message: `${activeStudentName} (${activeStudentId}) · กลุ่มงาน${entry.department} · Dx: ${entry.diagnosis} · อาจารย์ผู้คุม: ${entry.preceptor}`,
        referenceId: newEntry.id,
      });
    }
    setLogbookPrefill(null);
    setActiveTab('logbook');
    recordUsageEvent('logbook', 'logbook', `บันทึกเคส E-Logbook (${entry.procedure})`);
    showToast('บันทึกเคสเข้าสู่ E-Logbook และส่งให้อาจารย์รับรองแล้ว');
  };

  const handleUpdateLogbookStatus = (
    id: string,
    status: LogbookStatus,
    feedback?: string
  ) => {
    const targetEntry = logbookEntries.find((item) => item.id === id);
    setLogbookEntries((prev) =>
      prev.map((item) => (item.id === id ? { ...item, status, feedback } : item))
    );
    if (targetEntry) {
      void upsertLogbookEntryFirestore({ ...targetEntry, status, feedback });
    }
    appendAuditEntry(
      'logbook',
      status === 'approved' ? 'รับรอง E-Logbook' : 'ส่งกลับแก้ไข E-Logbook',
      id,
      feedback || `ปรับสถานะเป็น ${status}`
    );
    if (notificationSettings.notifyOnLogbookReview !== false) {
      void dispatchClinicalAlertNotification(authToken, notificationSettings, {
        eventType: 'logbook_review',
        title: status === 'approved' ? 'รับรองรายการ E-Logbook แล้ว' : 'ส่งกลับแก้ไข E-Logbook',
        message: `${currentActorName} ${status === 'approved' ? 'รับรอง' : 'ส่งกลับแก้ไข'}เคส ${targetEntry?.diagnosis ?? id}${feedback ? ` · ความเห็น: ${feedback}` : ''}`,
        referenceId: id,
      });
    }
    showToast(
      status === 'approved'
        ? 'รับรองรายการ E-Logbook เรียบร้อยแล้ว'
        : 'ส่งรายการกลับให้นักศึกษาแก้ไขเพิ่มเติมแล้ว'
    );
  };

  const handleSubmitPeerReview = (
    entryId: string,
    feedback: PeerReviewFeedbackInput
  ) => {
    const targetEntry = peerReviewEntries.find((e) => e.id === entryId);
    if (!targetEntry || !approvedPeerReviewDomains.includes(targetEntry.department)) {
      showToast('ไม่สามารถส่ง Peer-Review นอกกลุ่มงานคลินิกที่ได้รับอนุมัติได้');
      return;
    }

    const now = new Date();
    const timeStr = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')} น.`;

    const newComment: PeerReviewComment = {
      id: `prc-${Date.now()}`,
      reviewerAlias: 'เพื่อนร่วมรุ่น (ไม่ระบุตัวตน)',
      submittedAt: `24 พ.ย. 2569 · ${timeStr}`,
      clinicalReasoningScore: feedback.clinicalReasoningScore,
      reflectionDepthScore: feedback.reflectionDepthScore,
      strengths: feedback.strengths,
      suggestions: feedback.suggestions,
      helpfulCount: 0,
      markedHelpfulByMe: false,
    };

    setPeerReviewEntries((prev) =>
      prev.map((item) =>
        item.id === entryId
          ? { ...item, reviews: [newComment, ...item.reviews] }
          : item
      )
    );
    showToast(
      `ส่งความเห็น Peer-Review แบบไม่ระบุตัวตนสำหรับ ${targetEntry.anonymizedPeerCode} เรียบร้อยแล้ว`
    );
  };

  const handleTogglePeerReviewHelpful = (entryId: string, commentId: string) => {
    setPeerReviewEntries((prev) =>
      prev.map((entry) => {
        if (entry.id !== entryId) return entry;
        return {
          ...entry,
          reviews: entry.reviews.map((rev) => {
            if (rev.id !== commentId) return rev;
            const nextMarked = !rev.markedHelpfulByMe;
            return {
              ...rev,
              markedHelpfulByMe: nextMarked,
              helpfulCount: nextMarked
                ? rev.helpfulCount + 1
                : Math.max(0, rev.helpfulCount - 1),
            };
          }),
        };
      })
    );
  };

  const handleToggleApprovedPeerDomain = (departmentName: string) => {
    setApprovedPeerReviewDomains((prev) => {
      const exists = prev.includes(departmentName);
      const next = exists
        ? prev.filter((d) => d !== departmentName)
        : [...prev, departmentName];
      showToast(
        exists
          ? `ปิดการทำ Peer-Review ใน ${departmentName} แล้ว`
          : `อนุญาตให้ทำ Peer-Review ใน ${departmentName} แล้ว`
      );
      return next;
    });
  };

  const handleUpdateEpaLevel = (epaId: string, level: number) => {
    setEpas((prev) =>
      prev.map((e) =>
        e.id === epaId
          ? {
              ...e,
              currentLevel: level,
              lastAssessedDate: '24 พ.ย. 2569',
              lastAssessedBy: authenticatedDisplayName ?? 'นพ.เอกรัตน์ วัฒนสุรินทร์',
            }
          : e
      )
    );
    showToast(`อัปเดตสมรรถนะ EPA เป็นระดับ ${level} เรียบร้อยแล้ว`);
  };

  const handleAddEvaluation = (
    record: Omit<OsceEvaluationRecord, 'id' | 'date'>
  ) => {
    const newRecord: OsceEvaluationRecord = {
      ...record,
      id: `eval-${Date.now()}`,
      date: '24 พ.ย. 2569',
    };
    setEvaluations((prev) => [newRecord, ...prev]);
    if (notificationSettings.notifyOnOsceExam !== false) {
      void dispatchClinicalAlertNotification(authToken, notificationSettings, {
        eventType: 'osce_alert',
        title: `บันทึกผลประเมิน ${record.stationName} (${record.passed ? 'ผ่าน' : 'ไม่ผ่าน'})`,
        message: `ผู้รับการประเมิน: ${record.studentName} · คะแนนรวม ${record.totalScore}/20 · ผู้ประเมิน: ${record.evaluatorName}`,
        referenceId: newRecord.id,
      });
    }
    recordUsageEvent('assessment', 'assessment', `บันทึกผลประเมิน ${record.stationName}`);
    showToast('บันทึกผลคะแนนประเมิน OSCE / Mini-CEX เรียบร้อยแล้ว');
  };

  const handleAddResearch = (
    project: Omit<ResearchProject, 'id' | 'year' | 'status'>
  ) => {
    if (!requireAuthenticated('ยื่นข้อเสนอโครงการวิจัย')) return;
    const newProj: ResearchProject = {
      ...project,
      id: `res-${Date.now()}`,
      year: '2569',
      status: 'กำลังเก็บข้อมูล',
    };
    setResearchProjects((prev) => [newProj, ...prev]);
    showToast('ยื่นข้อเสนอโครงการวิจัยเข้าสู่ระบบพิจารณา IRB แล้ว');
  };

  const handleUpdateResearchStatus = (
    id: string,
    status: ResearchProject['status']
  ) => {
    setResearchProjects((prev) =>
      prev.map((p) => (p.id === id ? { ...p, status } : p))
    );
    showToast(`อัปเดตสถานะโครงการวิจัยเป็น “${status}” เรียบร้อยแล้ว`);
  };

  const handleAddWelfareRequest = (
    req: Omit<WelfareRequest, 'id' | 'submittedAt' | 'status'>
  ) => {
    if (!requireAuthenticated('ส่งคำร้องกิจการนักศึกษา')) return;
    const newReq: WelfareRequest = {
      ...req,
      id: `wel-${Date.now()}`,
      submittedAt: '24 พ.ย. 2569',
      status: 'รอดำเนินการ',
    };
    setWelfareRequests((prev) => [newReq, ...prev]);
    showToast(`ส่งคำร้อง${req.type}เรียบร้อยแล้ว`);
  };

  const handleUpdateGradingConfig = (updated: CourseGradingConfig) => {
    setGradingConfigs((prev) =>
      prev.map((c) => (c.courseCode === updated.courseCode ? updated : c))
    );
    setStudentScores((prev) =>
      prev.map((row) =>
        row.courseCode === updated.courseCode
          ? recomputeRowScoresWithConfig(row, updated, facultySubmissions)
          : row
      )
    );
    appendAuditEntry(
      'grading',
      'ปรับโครงสร้างแบบประเมิน/เกณฑ์ตัดเกรด MPL',
      updated.courseCode,
      `MPL ${updated.mplPercent}% · strictMpl=${String(updated.strictMedicalMpl)}`
    );
    showToast(`บันทึกการตั้งค่ารายวิชา ${updated.courseCode} เรียบร้อยแล้ว`);
  };

  const handleUpdateStudentScore = (updated: StudentCourseScore) => {
    setStudentScores((prev) =>
      prev.map((s) => (s.id === updated.id ? updated : s))
    );
    appendAuditEntry(
      'grading',
      'แก้ไขคะแนนนักศึกษา',
      `${updated.studentId} (${updated.courseCode})`,
      `OSCE: ${updated.osce ?? '-'} · Written: ${updated.writtenExam ?? '-'}`
    );
  };

  const handleVerifyCourseGrades = (courseCode: string) => {
    if (!authUser || !hasRoleAccess(authUser.role, true, ADMIN_OFFICER_ROLES)) {
      showToast('จำกัดสิทธิ์: เฉพาะนักวิชาการประจำรายวิชาหรือแอดมินเท่านั้น');
      return;
    }
    const cfg = gradingConfigs.find((c) => c.courseCode === courseCode);
    const nowStr = '26 พ.ย. 2569';
    setGradeSignOffs((prev) => {
      const rest = prev.filter((s) => s.courseCode !== courseCode);
      return [
        {
          courseCode,
          courseName: cfg?.courseName ?? courseCode,
          status: 'officer_verified',
          verifiedBy: authUser.displayName,
          verifiedAt: nowStr,
        },
        ...rest,
      ];
    });
    appendAuditEntry(
      'grading',
      'ยืนยันตรวจสอบความถูกต้องคะแนนรายวิชา',
      courseCode,
      `ตรวจสอบโดย ${authUser.displayName}`
    );
    showToast(`ยืนยันตรวจสอบความถูกต้องคะแนนรายวิชา ${courseCode} แล้ว (รอประธานฯ ลงนาม)`);
  };

  const handleChairSignCourseGrades = (courseCode: string) => {
    if (!authUser || !hasRoleAccess(authUser.role, true, ADMIN_ONLY_ROLES)) {
      showToast('จำกัดสิทธิ์: เฉพาะแอดมิน / ประธานศูนย์แพทยฯ (ระดับ 3B) เท่านั้นที่ลงนามรับรองเกรดได้');
      return;
    }
    const cfg = gradingConfigs.find((c) => c.courseCode === courseCode);
    const nowStr = '26 พ.ย. 2569';
    const refCode = `SURIN-2569-${courseCode.replace(/[^A-Z0-9]/gi, '')}-${Date.now()
      .toString(36)
      .toUpperCase()
      .slice(-4)}`;
    setGradeSignOffs((prev) => {
      const existing = prev.find((s) => s.courseCode === courseCode);
      const rest = prev.filter((s) => s.courseCode !== courseCode);
      return [
        {
          courseCode,
          courseName: cfg?.courseName ?? courseCode,
          status: 'chair_signed',
          verifiedBy: existing?.verifiedBy ?? authUser.displayName,
          verifiedAt: existing?.verifiedAt ?? nowStr,
          signedBy: authUser.displayName,
          signedAt: nowStr,
          verificationCode: refCode,
        },
        ...rest,
      ];
    });
    appendAuditEntry(
      'grading',
      'ลงนามรับรองเกรดฉบับสมบูรณ์ (Final Chair Sign-off)',
      courseCode,
      `รหัสรับรอง ${refCode}`
    );
    if (notificationSettings.notifyOnOsceExam !== false) {
      void dispatchClinicalAlertNotification(authToken, notificationSettings, {
        eventType: 'osce_alert',
        title: `ลงนามรับรองผลการศึกษา ${courseCode} ฉบับสมบูรณ์แล้ว`,
        message: `รายวิชา ${cfg?.courseName ?? courseCode} ได้รับการลงนามรับรองโดย ${authUser.displayName} (รหัสรับรอง ${refCode})`,
        referenceId: refCode,
      });
    }
    showToast(`ลงนามรับรองผลการศึกษา ${courseCode} เรียบร้อยแล้ว (${refCode})`);
  };

  const handleReopenCourseGrades = (courseCode: string) => {
    if (!authUser || !hasRoleAccess(authUser.role, true, ADMIN_ONLY_ROLES)) {
      showToast('จำกัดสิทธิ์: เฉพาะแอดมิน (ระดับ 3B) เท่านั้นที่เปิดแก้ไขเกรดที่รับรองแล้วได้');
      return;
    }
    const cfg = gradingConfigs.find((c) => c.courseCode === courseCode);
    setGradeSignOffs((prev) => {
      const rest = prev.filter((s) => s.courseCode !== courseCode);
      return [
        {
          courseCode,
          courseName: cfg?.courseName ?? courseCode,
          status: 'draft',
        },
        ...rest,
      ];
    });
    appendAuditEntry(
      'grading',
      'เปิดแก้ไขเกรดรายวิชาใหม่อีกครั้ง',
      courseCode,
      'คืนสถานะจากลงนามรับรองแล้วเป็นฉบับร่าง'
    );
    showToast(`คืนสถานะรายวิชา ${courseCode} เป็นฉบับร่างเรียบร้อยแล้ว`);
  };

  const handlePublishBlocksToShifts = (
    newShifts: DutyShift[],
    year: AcademicYearLevel
  ) => {
    setShifts((prev) => [...newShifts, ...prev]);
    appendAuditEntry(
      'rotation',
      'เผยแพร่ตารางหมุนเวียนลงตารางเวรปฏิบัติงาน',
      `ชั้นปีที่ ${year}`,
      `เพิ่มรายการเวรอัตโนมัติ ${newShifts.length} รายการ`
    );
    showToast(
      `เผยแพร่ตารางหมุนเวียนชั้นปีที่ ${year} ลงปฏิทินเวร ${newShifts.length} รายการแล้ว`
    );
  };

  const handleSubmitBatchForms = (
    submissionsList: Omit<FacultyFormSubmission, 'id' | 'date'>[]
  ) => {
    if (submissionsList.length === 0) return;

    const timestamp = Date.now();
    const newSubmissions: FacultyFormSubmission[] = submissionsList.map((sub, i) => ({
      ...sub,
      id: `fsub-${timestamp}-${i}`,
      date: '24 พ.ย. 2569',
    }));

    const combinedSubmissions = [...newSubmissions, ...facultySubmissions];
    setFacultySubmissions(combinedSubmissions);

    const fieldMap = {
      form_a: 'formA',
      form_b: 'formB',
      form_c: 'formC',
      well_baby: 'wellBaby',
      form_e: 'formE',
    } as const;

    setStudentScores((prev) => {
      const next = [...prev];
      newSubmissions.forEach((submission, idx) => {
        const targetField = submission.customFormId
          ? null
          : fieldMap[submission.formType];
        const courseConfig = gradingConfigs.find(
          (c) => c.courseCode === submission.courseCode
        );
        const existingIdx = next.findIndex(
          (s) =>
            s.studentId === submission.studentId &&
            s.courseCode === submission.courseCode
        );

        let updatedRow: StudentCourseScore;
        if (existingIdx >= 0) {
          const row = next[existingIdx];
          const gateStillPassed =
            !submission.customFormId &&
            (submission.formType === 'form_e' || submission.formType === 'form_c')
              ? submission.passedAttitudeGate
              : row.attitudeGatePassed;
          updatedRow = targetField
            ? {
                ...row,
                [targetField]: submission.percentage,
                attitudeGatePassed: gateStillPassed,
              }
            : {
                ...row,
                attitudeGatePassed: gateStillPassed,
              };
        } else {
          const studentInfo =
            COHORT_STUDENTS.find((s) => s.studentId === submission.studentId) ??
            COHORT_STUDENTS[0];
          const isBuiltIn = !submission.customFormId;
          updatedRow = {
            id: `sc-${timestamp}-${idx}`,
            studentId: submission.studentId,
            studentName: submission.studentName,
            yearLevel: studentInfo.yearLevel,
            courseCode: submission.courseCode,
            formA: isBuiltIn && submission.formType === 'form_a' ? submission.percentage : 75,
            formB: isBuiltIn && submission.formType === 'form_b' ? submission.percentage : 75,
            formC: isBuiltIn && submission.formType === 'form_c' ? submission.percentage : 75,
            wellBaby:
              isBuiltIn && submission.formType === 'well_baby' ? submission.percentage : null,
            formE: isBuiltIn && submission.formType === 'form_e' ? submission.percentage : 85,
            osce: 75,
            writtenExam: 72,
            attitudeGatePassed: submission.passedAttitudeGate,
            absenceDays: 0,
          };
        }

        const recomputed = courseConfig
          ? recomputeRowScoresWithConfig(updatedRow, courseConfig, combinedSubmissions)
          : updatedRow;

        if (existingIdx >= 0) {
          next[existingIdx] = recomputed;
        } else {
          next.push(recomputed);
        }
      });
      return next;
    });

    showToast(
      `บันทึกผลประเมิน ${submissionsList[0].formTitle} (${submissionsList[0].wardOrSubrotation}) สำหรับนักศึกษา ${submissionsList.length} คน และอัปเดตตารางเกรด MPL แล้ว`
    );
  };

  const handleSyncStudentPhoto = (studentId: string, photoUrl: string) => {
    const clean = photoUrl.trim();
    setStudentPhotos((prev) => {
      const next = { ...prev };
      if (clean) {
        next[studentId] = clean;
      } else {
        delete next[studentId];
      }
      return next;
    });
    setCohortStudents((prev) =>
      prev.map((s) => (s.studentId === studentId ? { ...s, photoUrl: clean || undefined } : s))
    );
  };

  const handleUploadStudentPhoto = (studentId: string, dataUrl: string) => {
    handleSyncStudentPhoto(studentId, dataUrl);
    const student =
      cohortStudents.find((s) => s.studentId === studentId) ??
      COHORT_STUDENTS.find((s) => s.studentId === studentId);
    showToast(
      `อัปโหลดรูปถ่าย ${student?.studentName ?? studentId} เรียบร้อยแล้ว`
    );
  };

  const handleRemoveStudentPhoto = (studentId: string) => {
    handleSyncStudentPhoto(studentId, '');
    showToast('ลบรูปถ่ายนักศึกษาออกจากระบบแล้ว');
  };

  const handleResetAllPhotos = () => {
    setStudentPhotos(INITIAL_STUDENT_PHOTOS);
    setCohortStudents((prev) =>
      prev.map((s) => ({
        ...s,
        photoUrl: INITIAL_STUDENT_PHOTOS[s.studentId] ?? s.photoUrl,
      }))
    );
    showToast('คืนค่ารูปถ่ายนักศึกษาเริ่มต้นทั้งหมดเรียบร้อยแล้ว');
  };

  const handleAddLeaveRequest = (
    req: Omit<LeaveRequest, 'id' | 'submittedAt' | 'status'>
  ) => {
    if (!requireAuthenticated('ยื่นใบลาปฏิบัติงาน')) return;
    const newReq: LeaveRequest = {
      ...req,
      id: `leave-${Date.now()}`,
      submittedAt: '24 พ.ย. 2569',
      status: 'รออนุมัติ',
    };
    setLeaveRequests((prev) => [newReq, ...prev]);
    if (notificationSettings.notifyOnLeaveOrSwap !== false) {
      void dispatchClinicalAlertNotification(authToken, notificationSettings, {
        eventType: 'shift_swap',
        title: `คำขอ${req.leaveType}คลินิก: ${req.studentName}`,
        message: `กลุ่มงาน${req.department} · วันที่ ${req.dateRange} (${req.daysCount} วัน) · เหตุผล: ${req.reason}`,
        referenceId: newReq.id,
      });
    }
    showToast('ส่งใบลาปฏิบัติงานคลินิกให้อาจารย์พิจารณาแล้ว');
  };

  const handleUpdateLeaveStatus = (
    leaveId: string,
    status: LeaveRequest['status']
  ) => {
    if (!authUser || !hasRoleAccess(authUser.role, true, STAFF_QR_ROLES)) {
      showToast('จำกัดสิทธิ์: เฉพาะอาจารย์แพทย์ นักวิชาการ หรือแอดมินจึงจะพิจารณาใบลาได้');
      return;
    }
    const targetLeave = leaveRequests.find((l) => l.id === leaveId);
    setLeaveRequests((prev) =>
      prev.map((l) => (l.id === leaveId ? { ...l, status } : l))
    );
    appendAuditEntry('roster', `พิจารณาใบลา: ${status}`, leaveId, `ปรับสถานะใบลาเป็น ${status}`);
    if (notificationSettings.notifyOnLeaveOrSwap !== false) {
      void dispatchClinicalAlertNotification(authToken, notificationSettings, {
        eventType: 'shift_swap',
        title: `พิจารณาใบลาคลินิก: ${status}`,
        message: `${targetLeave?.studentName ?? leaveId} (${targetLeave?.leaveType ?? 'ใบลา'} · ${targetLeave?.dateRange ?? ''}) · พิจารณาโดย ${authUser.displayName}`,
        referenceId: leaveId,
      });
    }
    showToast(
      status === 'อนุมัติแล้ว'
        ? 'อนุมัติใบลาปฏิบัติงานเรียบร้อยแล้ว'
        : 'บันทึกสถานะไม่อนุมัติใบลาแล้ว'
    );
  };

  const handleAddPreceptorFeedback = (
    item: Omit<PreceptorFeedback, 'id' | 'submittedAt'>
  ) => {
    if (!requireAuthenticated('บันทึกแบบประเมินอาจารย์')) return;
    const newItem: PreceptorFeedback = {
      ...item,
      id: `pfb-${Date.now()}`,
      submittedAt: '24 พ.ย. 2569',
    };
    setPreceptorFeedbacks((prev) => [newItem, ...prev]);
    showToast('บันทึกแบบประเมินอาจารย์แพทย์และรายวิชาเรียบร้อยแล้ว');
  };

  const handleToggleStudentSkill = (
    skillId: string,
    practiced: boolean,
    note?: string
  ) => {
    if (!requireAuthenticated('บันทึกสถานะทักษะหัตถการ')) return;
    setClinicalSkills((prev) =>
      prev.map((item) => {
        if (item.id !== skillId) return item;
        return {
          ...item,
          studentPracticed: practiced,
          studentSelfNote: note !== undefined ? note : item.studentSelfNote,
          studentMarkedAt: practiced ? '24 พ.ย. 2569' : undefined,
        };
      })
    );
    showToast(
      practiced
        ? 'บันทึกสถานะฝึกปฏิบัติหัตถการแล้ว (รออาจารย์แพทย์ลงนามรับรอง)'
        : 'อัปเดตสถานะหัตถการเป็นยังไม่ฝึกปฏิบัติแล้ว'
    );
  };

  const handleValidateSkillWithSignature = (
    skillId: string,
    payload: {
      signerName: string;
      signatureRef: string;
      signatureImage?: string;
    }
  ) => {
    if (!authUser || !hasRoleAccess(authUser.role, true, STAFF_QR_ROLES)) {
      showToast('จำกัดสิทธิ์: เฉพาะอาจารย์แพทย์ นักวิชาการ หรือแอดมินจึงจะลงนามรับรองได้');
      return;
    }
    setClinicalSkills((prev) =>
      prev.map((item) => {
        if (item.id !== skillId) return item;
        return {
          ...item,
          studentPracticed: true,
          studentMarkedAt: item.studentMarkedAt ?? '24 พ.ย. 2569',
          facultyValidated: true,
          facultySignerName: payload.signerName,
          facultySignatureRef: payload.signatureRef,
          facultySignatureImage: payload.signatureImage,
          validatedAt: '24 พ.ย. 2569',
        };
      })
    );
    showToast(`ลงนามรับรองความชำนาญหัตถการโดย ${payload.signerName} เรียบร้อยแล้ว`);
  };

  const handleRevokeSkillValidation = (skillId: string) => {
    if (!authUser || !hasRoleAccess(authUser.role, true, STAFF_QR_ROLES)) {
      showToast('จำกัดสิทธิ์: เฉพาะอาจารย์แพทย์ นักวิชาการ หรือแอดมินจึงจะยกเลิกการรับรองได้');
      return;
    }
    setClinicalSkills((prev) =>
      prev.map((item) => {
        if (item.id !== skillId) return item;
        return {
          ...item,
          facultyValidated: false,
          facultySignerName: undefined,
          facultySignatureRef: undefined,
          facultySignatureImage: undefined,
          validatedAt: undefined,
        };
      })
    );
    showToast('ยกเลิกการรับรองลายเซ็นอาจารย์สำหรับหัตถการนี้แล้ว');
  };

  const currentActorName =
    authenticatedDisplayName ??
    (activeRole === 'faculty'
      ? 'นพ. เอกรัตน์ วัฒนสุรินทร์'
      : activeRole === 'course_officer'
        ? 'นักวิชาการประจำรายวิชา ศศค. รพ.สุรินทร์'
        : activeRole === 'admin'
          ? 'ผู้บริหารศูนย์แพทยฯ รพ.สุรินทร์'
          : activeStudentName);

  const handleBookRoom = (booking: NewRoomBookingInput): boolean => {
    if (!authUser) {
      handleOpenAuthModal('login');
      showToast('กรุณาเข้าสู่ระบบสมาชิก ศศค. ก่อนจองห้องเรียน/ห้องประชุม');
      return false;
    }
    const targetRoom = rooms.find((r) => r.id === booking.roomId);
    if (targetRoom?.roomStatus === 'ปิดปรับปรุง') {
      showToast(`${targetRoom.name} กำลังปิดปรับปรุงชั่วคราว ไม่สามารถทำรายการจองได้`);
      return false;
    }
    const candidateDates = getBookingCoveredDates(booking);
    const candidateSlots = getBookingCoveredSlots(booking, ROOM_TIME_SLOTS);
    const conflicts = findBookingConflicts({
      roomId: booking.roomId,
      dates: candidateDates,
      slots: candidateSlots,
      existingBookings: roomBookings,
      allSlots: ROOM_TIME_SLOTS,
      customStartTime: booking.customStartTime,
      customEndTime: booking.customEndTime,
    });
    if (conflicts.length > 0) {
      const sample = conflicts[0];
      showToast(
        `ช่วงเวลา ${sample.dateIso} (${sample.slot}) มีการจอง "${sample.booking.title}" แล้ว กรุณาเลือกช่วงเวลาหรือห้องอื่น`
      );
      return false;
    }
    // Always enter pending approval so admin reviews & approves before notifying the requester
    const initialStatus: RoomBooking['status'] = 'รออนุมัติ';
    const todayBkk = getBangkokTodayIso();
    const wantRequestStageNotify =
      notificationSettings.notifyOnBookingRequest !== false &&
      (notificationSettings.enableEmailNotifications !== false ||
        notificationSettings.lineNotifyEnabled !== false ||
        notificationSettings.telegramNotifyEnabled === true ||
        notificationSettings.webhookEnabled);

    const newBooking: RoomBooking = {
      id: `book-${Date.now()}`,
      ...booking,
      bookedBy: currentActorName,
      bookedByRole: activeRole,
      status: initialStatus,
      approvedBy: undefined,
      requesterEmail: booking.requesterEmail?.trim() || authUser.email?.trim() || undefined,
      requesterLineId: booking.requesterLineId?.trim() || undefined,
      requesterTelegramChatId: booking.requesterTelegramChatId?.trim() || undefined,
      requestedAtIso: new Date().toISOString(),
      requestedDateIso: todayBkk,
      reminderSentKeys: wantRequestStageNotify ? [`request_day:${todayBkk}`] : [],
    };
    setRoomBookings((prev) => [newBooking, ...prev]);
    void upsertRoomBookingFirestore(newBooking);

    const roomName =
      rooms.find((r) => r.id === booking.roomId)?.name ?? 'ห้องประชุม';
    const dateSpan = formatBookingDateSpan(newBooking);
    const durationLabel = newBooking.durationMode
      ? DURATION_MODE_LABELS[newBooking.durationMode]
      : 'รายช่วงเวลา';

    // On request_day, only alert admin/approvers — do NOT pass requester contacts yet.
    // The requester is notified only after the admin approves or rejects the booking.
    if (wantRequestStageNotify) {
      void dispatchRoomBookingNotification(authToken, {
        bookingId: newBooking.id,
        roomName,
        title: newBooking.title,
        dateSpan,
        timeSlot: newBooking.timeSlot,
        durationLabel,
        purpose: newBooking.purpose,
        bookingReason: newBooking.bookingReason ?? newBooking.purpose,
        bookedBy: currentActorName,
        attendeesCount: newBooking.attendeesCount,
        decision: initialStatus,
        actorName: currentActorName,
        notificationStage: 'request_day',
        targetDateIso: todayBkk,
        approverEmails: notificationSettings.approverEmails,
        webhookUrl: notificationSettings.webhookEnabled ? notificationSettings.webhookUrl : undefined,
        lineWebhookUrl: notificationSettings.lineWebhookUrl,
        lineGroupName: notificationSettings.lineGroupName,
        lineGroupTargetId: notificationSettings.lineGroupTargetId,
        telegramChatId: notificationSettings.telegramChatId,
        telegramWebhookUrl: notificationSettings.telegramWebhookUrl,
        sendEmail: notificationSettings.enableEmailNotifications !== false,
        sendLine: notificationSettings.lineNotifyEnabled !== false,
        sendTelegram: notificationSettings.telegramNotifyEnabled === true,
        customHeaderPrefix: notificationSettings.messageHeaderPrefix,
        customFooterNote: notificationSettings.messageFooterNote,
      }).then((res) => {
        if (res.summaryLabel) {
          const logLabel = `ส่งคำขอรอแอดมินอนุมัติ (${formatThaiDateShort(todayBkk)}) · ${res.summaryLabel}`;
          setRoomBookings((prev) =>
            prev.map((b) =>
              b.id === newBooking.id
                ? {
                    ...b,
                    notificationLog: logLabel,
                    lastReminderLabel: logLabel,
                    reminderSentKeys: Array.from(
                      new Set([...(b.reminderSentKeys ?? []), `request_day:${todayBkk}`])
                    ),
                  }
                : b
            )
          );
          void upsertRoomBookingFirestore({
            ...newBooking,
            notificationLog: logLabel,
            lastReminderLabel: logLabel,
            reminderSentKeys: [`request_day:${todayBkk}`],
          });
        }
      });
    }

    showToast(
      `ส่งคำขอจอง ${roomName} (${dateSpan} · ${booking.timeSlot}) เรียบร้อยแล้ว รอแอดมินอนุมัติและแจ้งเตือนผลกลับ`
    );
    return true;
  };

  const handleReviewRoomBooking = async (
    bookingId: string,
    decision: 'ยืนยันการจอง' | 'ไม่อนุมัติ',
    options?: RoomBookingReviewOptions
  ): Promise<RoomBookingDispatchResult | void> => {
    if (!authUser || authUser.role !== 'admin') {
      showToast('จำกัดสิทธิ์: เฉพาะแอดมินจึงจะอนุมัติหรือไม่อนุมัติการจองห้องประชุมได้');
      return;
    }
    const targetBooking = roomBookings.find((b) => b.id === bookingId);
    const trimmedNote = options?.note?.trim();
    const cleanRejection =
      decision === 'ไม่อนุมัติ'
        ? trimmedNote || 'ช่วงเวลาดังกล่าวติดภารกิจหลักสูตร'
        : trimmedNote || undefined;

    const updatedBase: RoomBooking | undefined = targetBooking
      ? {
          ...targetBooking,
          status: decision,
          approvedBy: currentActorName,
          rejectionNote: cleanRejection,
        }
      : undefined;

    setRoomBookings((prev) =>
      prev.map((b) =>
        b.id === bookingId
          ? {
              ...b,
              status: decision,
              approvedBy: currentActorName,
              rejectionNote: cleanRejection,
            }
          : b
      )
    );
    if (updatedBase) {
      void upsertRoomBookingFirestore(updatedBase);
    }
    appendAuditEntry(
      'admin_crud',
      decision === 'ยืนยันการจอง' ? 'อนุมัติการจองห้องประชุม' : 'ไม่อนุมัติการจองห้องประชุม',
      targetBooking?.title ?? bookingId,
      cleanRejection ?? `ดำเนินการโดย ${currentActorName}`
    );

    const roomName =
      rooms.find((r) => r.id === targetBooking?.roomId)?.name ?? 'ห้องประชุม';
    const wantEmail =
      options?.sendEmail !== undefined
        ? options.sendEmail
        : notificationSettings.notifyOnBookingApproval !== false &&
          notificationSettings.enableEmailNotifications !== false;
    const wantLine =
      options?.sendLine !== undefined
        ? options.sendLine
        : notificationSettings.notifyOnBookingApproval !== false &&
          notificationSettings.lineNotifyEnabled !== false;
    const wantTelegram =
      options?.sendTelegram !== undefined
        ? options.sendTelegram
        : notificationSettings.notifyOnBookingApproval !== false &&
          notificationSettings.telegramNotifyEnabled === true;

    let dispatchResult: RoomBookingDispatchResult | undefined;
    if (targetBooking && (wantEmail || wantLine || wantTelegram)) {
      const dateSpan = formatBookingDateSpan(targetBooking);
      const durationLabel = targetBooking.durationMode
        ? DURATION_MODE_LABELS[targetBooking.durationMode]
        : 'รายช่วงเวลา';
      dispatchResult = await dispatchRoomBookingNotification(authToken, {
        bookingId: targetBooking.id,
        roomName,
        title: targetBooking.title,
        dateSpan,
        timeSlot: targetBooking.timeSlot,
        durationLabel,
        purpose: targetBooking.purpose,
        bookingReason: targetBooking.bookingReason ?? targetBooking.purpose,
        bookedBy: targetBooking.bookedBy,
        attendeesCount: targetBooking.attendeesCount,
        decision,
        actorName: currentActorName,
        notificationStage: 'approval_decision',
        note: cleanRejection,
        requesterEmail: targetBooking.requesterEmail,
        requesterLineId: targetBooking.requesterLineId,
        requesterTelegramChatId: targetBooking.requesterTelegramChatId,
        approverEmails: notificationSettings.approverEmails,
        webhookUrl: notificationSettings.webhookEnabled ? notificationSettings.webhookUrl : undefined,
        lineWebhookUrl: notificationSettings.lineWebhookUrl,
        lineGroupName: notificationSettings.lineGroupName,
        lineGroupTargetId: notificationSettings.lineGroupTargetId,
        telegramChatId: notificationSettings.telegramChatId,
        telegramWebhookUrl: notificationSettings.telegramWebhookUrl,
        sendEmail: wantEmail,
        sendLine: wantLine,
        sendTelegram: wantTelegram,
        customHeaderPrefix: notificationSettings.messageHeaderPrefix,
        customFooterNote: notificationSettings.messageFooterNote,
      });

      if (dispatchResult.summaryLabel) {
        setRoomBookings((prev) =>
          prev.map((b) =>
            b.id === bookingId
              ? {
                  ...b,
                  notificationLog: dispatchResult?.summaryLabel,
                  lastReminderLabel: dispatchResult?.summaryLabel,
                }
              : b
          )
        );
        if (updatedBase) {
          void upsertRoomBookingFirestore({
            ...updatedBase,
            notificationLog: dispatchResult.summaryLabel,
            lastReminderLabel: dispatchResult.summaryLabel,
          });
        }
      }
    }

    showToast(
      decision === 'ยืนยันการจอง'
        ? `อนุมัติคำขอจองห้องเรียบร้อยแล้ว${dispatchResult ? ` (${dispatchResult.summaryLabel})` : ''}`
        : `บันทึกการไม่อนุมัติคำขอจองห้องเรียบร้อยแล้ว${dispatchResult ? ` (${dispatchResult.summaryLabel})` : ''}`
    );
    return dispatchResult;
  };

  const handleCancelRoomBooking = async (bookingId: string) => {
    if (!requireAuthenticated('ยกเลิกการจองห้อง')) return;
    const targetBooking = roomBookings.find((b) => b.id === bookingId);
    setRoomBookings((prev) =>
      prev.map((b) => (b.id === bookingId ? { ...b, status: 'ยกเลิกแล้ว' } : b))
    );
    const cancelledBase: RoomBooking | undefined = targetBooking
      ? {
          ...targetBooking,
          status: 'ยกเลิกแล้ว',
        }
      : undefined;
    if (cancelledBase) {
      void upsertRoomBookingFirestore(cancelledBase);
    }
    appendAuditEntry(
      'roster',
      'ยกเลิกการจองห้องประชุม',
      targetBooking?.title ?? bookingId,
      `ยกเลิกโดย ${currentActorName}`
    );

    const wantCancelNotify =
      Boolean(targetBooking) &&
      notificationSettings.notifyOnBookingCancel !== false &&
      (notificationSettings.enableEmailNotifications !== false ||
        notificationSettings.lineNotifyEnabled !== false ||
        notificationSettings.telegramNotifyEnabled === true ||
        notificationSettings.webhookEnabled);

    if (targetBooking && wantCancelNotify) {
      const roomName =
        rooms.find((r) => r.id === targetBooking.roomId)?.name ?? 'ห้องประชุม ศศค.';
      const dateSpan = formatBookingDateSpan(targetBooking);
      const durationLabel = targetBooking.durationMode
        ? DURATION_MODE_LABELS[targetBooking.durationMode]
        : 'รายช่วงเวลา';
      const cancelResult = await dispatchRoomBookingNotification(authToken, {
        bookingId: targetBooking.id,
        roomName,
        title: targetBooking.title,
        dateSpan,
        timeSlot: targetBooking.timeSlot,
        durationLabel,
        purpose: targetBooking.purpose,
        bookingReason: targetBooking.bookingReason ?? targetBooking.purpose,
        bookedBy: targetBooking.bookedBy,
        attendeesCount: targetBooking.attendeesCount,
        decision: 'ยกเลิกแล้ว',
        actorName: currentActorName,
        notificationStage: 'booking_cancelled',
        note: `ยกเลิกโดย ${currentActorName}`,
        requesterEmail: targetBooking.requesterEmail,
        requesterLineId: targetBooking.requesterLineId,
        requesterTelegramChatId: targetBooking.requesterTelegramChatId,
        approverEmails: notificationSettings.approverEmails,
        webhookUrl: notificationSettings.webhookEnabled ? notificationSettings.webhookUrl : undefined,
        lineWebhookUrl: notificationSettings.lineWebhookUrl,
        lineGroupName: notificationSettings.lineGroupName,
        lineGroupTargetId: notificationSettings.lineGroupTargetId,
        telegramChatId: notificationSettings.telegramChatId,
        telegramWebhookUrl: notificationSettings.telegramWebhookUrl,
        sendEmail: notificationSettings.enableEmailNotifications !== false,
        sendLine: notificationSettings.lineNotifyEnabled !== false,
        sendTelegram: notificationSettings.telegramNotifyEnabled === true,
        customHeaderPrefix: notificationSettings.messageHeaderPrefix,
        customFooterNote: notificationSettings.messageFooterNote,
      });

      if (cancelResult.summaryLabel) {
        const logLabel = `ยกเลิกการจอง · ${cancelResult.summaryLabel}`;
        setRoomBookings((prev) =>
          prev.map((b) =>
            b.id === bookingId
              ? {
                  ...b,
                  notificationLog: logLabel,
                  lastReminderLabel: logLabel,
                }
              : b
          )
        );
        if (cancelledBase) {
          void upsertRoomBookingFirestore({
            ...cancelledBase,
            notificationLog: logLabel,
            lastReminderLabel: logLabel,
          });
        }
        showToast(`ยกเลิกการจองห้องและคืนช่วงเวลาว่างแล้ว (${cancelResult.summaryLabel})`);
        return;
      }
    }

    showToast('ยกเลิกการจองห้องและคืนช่วงเวลาว่างเรียบร้อยแล้ว');
  };

  const handleCheckInRoomBooking = (bookingId: string, method: 'qr_scan' | 'manual') => {
    if (!requireAuthenticated('เช็กอินเข้าใช้งานห้องประชุม')) return;
    const target = roomBookings.find((b) => b.id === bookingId);
    if (!target) return;
    const timeLabel = new Intl.DateTimeFormat('th-TH', {
      timeZone: 'Asia/Bangkok',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date()) + ' น.';
    const updated: RoomBooking = {
      ...target,
      checkedInAt: timeLabel,
      checkInMethod: method,
    };
    setRoomBookings((prev) => prev.map((b) => (b.id === bookingId ? updated : b)));
    void upsertRoomBookingFirestore(updated);
    appendAuditEntry(
      'roster',
      method === 'qr_scan' ? 'สแกน QR เช็กอินห้องประชุม' : 'เช็กอินเข้าใช้งานห้องประชุม',
      target.title,
      `เวลา ${timeLabel}`
    );
    showToast(`เช็กอินห้อง "${target.title}" เรียบร้อยแล้ว (${timeLabel})`);
  };

  const handleAutoReleaseRoomNoShows = (): number => {
    if (!authUser || !hasRoleAccess(authUser.role, true, STAFF_QR_ROLES)) {
      showToast('จำกัดสิทธิ์: เฉพาะอาจารย์แพทย์ นักวิชาการ หรือแอดมินจึงจะตรวจคืนห้อง No-Show ได้');
      return 0;
    }
    const now = new Date();
    const timeLabel = new Intl.DateTimeFormat('th-TH', {
      timeZone: 'Asia/Bangkok',
      day: '2-digit',
      month: 'short',
      hour: '2-digit',
      minute: '2-digit',
    }).format(now);
    const overdueIds = new Set(
      roomBookings.filter((b) => isBookingNoShowOverdue(b, now, 20)).map((b) => b.id)
    );
    if (overdueIds.size === 0) {
      showToast('ไม่พบรายการจองที่เกินเวลาเช็กอิน 20 นาที (No-Show)');
      return 0;
    }
    const updatedList: RoomBooking[] = [];
    setRoomBookings((prev) =>
      prev.map((b) => {
        if (!overdueIds.has(b.id)) return b;
        const next: RoomBooking = {
          ...b,
          status: 'ยกเลิกแล้ว',
          autoReleasedAt: timeLabel,
          rejectionNote: b.rejectionNote || 'คืนห้องอัตโนมัติ (ไม่เช็กอินเกิน 20 นาที)',
        };
        updatedList.push(next);
        return next;
      })
    );
    updatedList.forEach((b) => void upsertRoomBookingFirestore(b));
    appendAuditEntry(
      'admin_crud',
      'คืนห้องอัตโนมัติ (No-Show >20 นาที)',
      `${overdueIds.size} รายการ`,
      `ดำเนินการโดย ${currentActorName}`
    );
    showToast(`คืนช่วงเวลาห้องว่างอัตโนมัติแล้ว ${overdueIds.size} รายการ (No-Show >20 นาที)`);
    return overdueIds.size;
  };

  const handleSendRoomStageReminder = async (
    bookingId: string,
    stage: RoomBookingNotificationStage
  ): Promise<RoomBookingDispatchResult | void> => {
    if (!authUser || !hasRoleAccess(authUser.role, true, STAFF_QR_ROLES)) {
      showToast('จำกัดสิทธิ์: เฉพาะอาจารย์ นักวิชาการ หรือแอดมินจึงจะส่งแจ้งเตือนเข้ากลุ่มได้');
      return;
    }
    const targetBooking = roomBookings.find((b) => b.id === bookingId);
    if (!targetBooking) return;
    const todayBkk = getBangkokTodayIso();
    const tomorrowBkk = addDaysIso(todayBkk, 1);
    const coveredDates = getBookingCoveredDates(targetBooking);
    const firstDate = coveredDates[0] ?? targetBooking.dateIso ?? todayBkk;
    const targetDateIso =
      stage === 'request_day'
        ? todayBkk
        : stage === 'day_before'
          ? coveredDates.includes(tomorrowBkk)
            ? tomorrowBkk
            : addDaysIso(firstDate, -1)
          : coveredDates.includes(todayBkk)
            ? todayBkk
            : firstDate;
    const dedupeKey = `${stage}:${targetDateIso}`;
    const roomName = rooms.find((r) => r.id === targetBooking.roomId)?.name ?? 'ห้องประชุม ศศค.';
    const dateSpan = formatBookingDateSpan(targetBooking);
    const durationLabel = targetBooking.durationMode
      ? DURATION_MODE_LABELS[targetBooking.durationMode]
      : 'รายช่วงเวลา';

    const result = await dispatchRoomBookingNotification(authToken, {
      bookingId: targetBooking.id,
      roomName,
      title: targetBooking.title,
      dateSpan,
      timeSlot: targetBooking.timeSlot,
      durationLabel,
      purpose: targetBooking.purpose,
      bookingReason: targetBooking.bookingReason ?? targetBooking.purpose,
      bookedBy: targetBooking.bookedBy,
      attendeesCount: targetBooking.attendeesCount,
      decision: targetBooking.status,
      actorName: currentActorName,
      notificationStage: stage,
      targetDateIso,
      requesterEmail: targetBooking.requesterEmail,
      requesterLineId: targetBooking.requesterLineId,
      requesterTelegramChatId: targetBooking.requesterTelegramChatId,
      approverEmails: notificationSettings.approverEmails,
      webhookUrl: notificationSettings.webhookEnabled ? notificationSettings.webhookUrl : undefined,
      lineWebhookUrl: notificationSettings.lineWebhookUrl,
      lineGroupName: notificationSettings.lineGroupName,
      lineGroupTargetId: notificationSettings.lineGroupTargetId,
      telegramChatId: notificationSettings.telegramChatId,
      telegramWebhookUrl: notificationSettings.telegramWebhookUrl,
      sendEmail: notificationSettings.enableEmailNotifications !== false,
      sendLine: notificationSettings.lineNotifyEnabled !== false,
      sendTelegram: notificationSettings.telegramNotifyEnabled === true,
      customHeaderPrefix: notificationSettings.messageHeaderPrefix,
      customFooterNote: notificationSettings.messageFooterNote,
    });

    const stageLabel = `${ROOM_BOOKING_STAGE_LABELS[stage]} (${formatThaiDateShort(targetDateIso)}) · ${result.summaryLabel}`;
    const updatedKeys = Array.from(
      new Set([...(targetBooking.reminderSentKeys ?? []), dedupeKey])
    ).slice(-40);
    const updatedRecord: RoomBooking = {
      ...targetBooking,
      reminderSentKeys: updatedKeys,
      lastReminderLabel: stageLabel,
      notificationLog: stageLabel,
    };
    setRoomBookings((prev) => prev.map((b) => (b.id === bookingId ? updatedRecord : b)));
    void upsertRoomBookingFirestore(updatedRecord);
    appendAuditEntry(
      'admin_crud',
      ROOM_BOOKING_STAGE_LABELS[stage],
      targetBooking.title,
      result.summaryLabel
    );
    showToast(`${ROOM_BOOKING_STAGE_LABELS[stage]}: ${result.summaryLabel}`);
    return result;
  };

  const handleRunRoomRemindersSweep = async (options?: {
    manual?: boolean;
  }): Promise<RoomBookingReminderSweepResult | void> => {
    if (!authUser || !hasRoleAccess(authUser.role, true, STAFF_QR_ROLES)) {
      if (options?.manual) {
        showToast('จำกัดสิทธิ์: เฉพาะอาจารย์ นักวิชาการ หรือแอดมินจึงจะสั่งส่งแจ้งเตือนกลุ่มได้');
      }
      return;
    }

    const includeDayBefore = notificationSettings.notifyDayBeforeBooking !== false;
    const includeBookingDay = notificationSettings.notifyOnBookingDay !== false;
    const sendEmail = notificationSettings.enableEmailNotifications !== false;
    const sendLine = notificationSettings.lineNotifyEnabled !== false;
    const sendTelegram = notificationSettings.telegramNotifyEnabled === true;

    const serverSweep = await runRoomBookingRemindersSweep(authToken, {
      includeDayBefore,
      includeBookingDay,
      bookingsSnapshot: roomBookings,
      approverEmails: notificationSettings.approverEmails,
      webhookUrl: notificationSettings.webhookEnabled ? notificationSettings.webhookUrl : undefined,
      lineWebhookUrl: notificationSettings.lineWebhookUrl,
      lineGroupName: notificationSettings.lineGroupName,
      lineGroupTargetId: notificationSettings.lineGroupTargetId,
      telegramChatId: notificationSettings.telegramChatId,
      telegramWebhookUrl: notificationSettings.telegramWebhookUrl,
      sendEmail,
      sendLine,
      sendTelegram,
    });

    if (serverSweep) {
      if (serverSweep.updatedBookings && serverSweep.updatedBookings.length > 0) {
        const updatedMap = new Map(serverSweep.updatedBookings.map((b) => [b.id, b]));
        setRoomBookings((prev) => prev.map((b) => updatedMap.get(b.id) ?? b));
        serverSweep.updatedBookings.forEach((b) => void upsertRoomBookingFirestore(b));
      }
      if (options?.manual || serverSweep.sentCount > 0) {
        showToast(serverSweep.summaryText);
      }
      return serverSweep;
    }

    // Fallback when running without backend session (local/static mode)
    const todayBkk = getBangkokTodayIso();
    const pendingItems = findPendingBookingReminders(roomBookings, todayBkk, {
      includeDayBefore,
      includeBookingDay,
    });
    if (pendingItems.length === 0) {
      const emptyRes: RoomBookingReminderSweepResult = {
        ok: true,
        todayBangkokIso: todayBkk,
        checkedCount: roomBookings.length,
        sentCount: 0,
        summaryText: 'ไม่มีรายการแจ้งเตือนล่วงหน้า 1 วัน หรือในวันที่จองที่ค้างส่งสำหรับวันนี้',
      };
      if (options?.manual) showToast(emptyRes.summaryText);
      return emptyRes;
    }

    const keysById = new Map<string, { keys: string[]; label: string }>();
    const recipientEmailSet = new Set<string>();
    for (const item of pendingItems) {
      const roomName = rooms.find((r) => r.id === item.booking.roomId)?.name ?? 'ห้องประชุม ศศค.';
      const res = await dispatchRoomBookingNotification(authToken, {
        bookingId: item.booking.id,
        roomName,
        title: item.booking.title,
        dateSpan: formatBookingDateSpan(item.booking),
        timeSlot: item.booking.timeSlot,
        durationLabel: item.booking.durationMode
          ? DURATION_MODE_LABELS[item.booking.durationMode]
          : 'รายช่วงเวลา',
        purpose: item.booking.purpose,
        bookingReason: item.booking.bookingReason ?? item.booking.purpose,
        bookedBy: item.booking.bookedBy,
        attendeesCount: item.booking.attendeesCount,
        decision: item.booking.status,
        actorName: currentActorName,
        notificationStage: item.stage,
        targetDateIso: item.targetDateIso,
        requesterEmail: item.booking.requesterEmail,
        requesterLineId: item.booking.requesterLineId,
        requesterTelegramChatId: item.booking.requesterTelegramChatId,
        approverEmails: notificationSettings.approverEmails,
        webhookUrl: notificationSettings.webhookEnabled ? notificationSettings.webhookUrl : undefined,
        lineWebhookUrl: notificationSettings.lineWebhookUrl,
        lineGroupName: notificationSettings.lineGroupName,
        lineGroupTargetId: notificationSettings.lineGroupTargetId,
        telegramChatId: notificationSettings.telegramChatId,
        telegramWebhookUrl: notificationSettings.telegramWebhookUrl,
        sendEmail,
        sendLine,
        sendTelegram,
        customHeaderPrefix: notificationSettings.messageHeaderPrefix,
        customFooterNote: notificationSettings.messageFooterNote,
      });
      res.recipientEmails.forEach((em) => recipientEmailSet.add(em));
      const existingEntry = keysById.get(item.booking.id) ?? {
        keys: [...(item.booking.reminderSentKeys ?? [])],
        label: '',
      };
      existingEntry.keys.push(item.dedupeKey);
      existingEntry.label = `${ROOM_BOOKING_STAGE_LABELS[item.stage]} (${formatThaiDateShort(
        item.targetDateIso
      )}) · ${res.summaryLabel}`;
      keysById.set(item.booking.id, existingEntry);
    }

    setRoomBookings((prev) =>
      prev.map((b) => {
        const entry = keysById.get(b.id);
        if (!entry) return b;
        const nextBooking: RoomBooking = {
          ...b,
          reminderSentKeys: Array.from(new Set(entry.keys)).slice(-40),
          lastReminderLabel: entry.label,
          notificationLog: entry.label,
        };
        void upsertRoomBookingFirestore(nextBooking);
        return nextBooking;
      })
    );

    const digest = buildBatchRoomBookingReminderDigest(
      pendingItems,
      rooms,
      notificationSettings.lineGroupName
    );
    const localSweepResult: RoomBookingReminderSweepResult = {
      ok: true,
      todayBangkokIso: todayBkk,
      checkedCount: roomBookings.length,
      sentCount: pendingItems.length,
      summaryText: `ประมวลผลแจ้งเตือนล่วงหน้า 1 วัน / วันใช้งานจริงแล้ว ${pendingItems.length} รอบ`,
      digestSubject: digest.subject,
      digestBody: digest.body,
      recipientEmails: Array.from(recipientEmailSet),
    };
    if (options?.manual || pendingItems.length > 0) {
      showToast(localSweepResult.summaryText);
    }
    return localSweepResult;
  };

  const autoSweepRanKeyRef = useRef<string>('');
  useEffect(() => {
    if (!authUser || !hasRoleAccess(authUser.role, true, STAFF_QR_ROLES)) return;
    if (
      notificationSettings.notifyDayBeforeBooking === false &&
      notificationSettings.notifyOnBookingDay === false
    ) {
      return;
    }
    const todayBkk = getBangkokTodayIso();
    const sessionKey = `${authUser.username}:${todayBkk}`;
    if (autoSweepRanKeyRef.current === sessionKey) return;
    autoSweepRanKeyRef.current = sessionKey;
    const timer = window.setTimeout(() => {
      void handleRunRoomRemindersSweep({ manual: false });
    }, 1400);
    return () => window.clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [authUser?.username, authUser?.role, serverSyncMode]);

  const handleSubmitPdpaRequest = async (
    requestType: PdpaRightRequestType,
    detail: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!authUser) {
      return { ok: false, error: 'กรุณาเข้าสู่ระบบก่อนยื่นคำร้องสิทธิ PDPA' };
    }
    const cleanDetail = detail.trim();
    if (cleanDetail.length < 5) {
      return { ok: false, error: 'กรุณาระบุรายละเอียดคำร้องอย่างน้อย 5 ตัวอักษร' };
    }
    const submittedAtLabel = new Intl.DateTimeFormat('th-TH', {
      timeZone: 'Asia/Bangkok',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date());

    const serverRes = await submitServerPdpaRequest(authToken, {
      requestType,
      detail: cleanDetail,
    });
    if (serverRes.ok && serverRes.request) {
      const normalized: PdpaDataRequest = {
        ...serverRes.request,
        submittedAtIso: serverRes.request.submittedAtIso ?? new Date().toISOString(),
        targetSection: serverRes.request.targetSection ?? 'PDPA Rights',
      };
      setPdpaRequests((prev) => [normalized, ...prev]);
      void upsertPdpaRequestFirestore(normalized);
      appendAuditEntry('auth', 'ยื่นคำร้องสิทธิ PDPA', normalized.id, cleanDetail.slice(0, 120));
      showToast('ส่งคำร้องสิทธิ PDPA เรียบร้อยแล้ว');
      return { ok: true };
    }
    if (serverRes.error) {
      return { ok: false, error: serverRes.error };
    }

    const fallbackReq: PdpaDataRequest = {
      id: `pdpa_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      requesterUsername: authUser.username,
      requesterName: authUser.displayName,
      requesterRole: authUser.role,
      requestType,
      targetSection: 'PDPA Rights',
      detail: cleanDetail,
      submittedAtIso: new Date().toISOString(),
      submittedAtLabel,
      status: 'รอดำเนินการ',
    };
    setPdpaRequests((prev) => [fallbackReq, ...prev]);
    void upsertPdpaRequestFirestore(fallbackReq);
    appendAuditEntry('auth', 'ยื่นคำร้องสิทธิ PDPA', fallbackReq.id, cleanDetail.slice(0, 120));
    showToast('ส่งคำร้องสิทธิ PDPA เรียบร้อยแล้ว');
    return { ok: true };
  };

  const handleResolvePdpaRequest = async (
    id: string,
    status: PdpaRightRequestStatus,
    resolutionNote?: string
  ): Promise<{ ok: boolean; error?: string }> => {
    if (!authUser || !hasRoleAccess(authUser.role, true, ADMIN_OFFICER_ROLES)) {
      showToast('จำกัดสิทธิ์: เฉพาะแอดมินหรือเจ้าหน้าที่ที่ได้รับมอบหมาย');
      return { ok: false, error: 'จำกัดสิทธิ์' };
    }
    const existing = pdpaRequests.find((r) => r.id === id);
    if (!existing) return { ok: false, error: 'ไม่พบคำร้องที่ระบุ' };

    const resolvedAtLabel = new Intl.DateTimeFormat('th-TH', {
      timeZone: 'Asia/Bangkok',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date());

    const serverRes = await resolveServerPdpaRequest(authToken, id, {
      status,
      resolutionNote,
    });
    const updated: PdpaDataRequest =
      serverRes.ok && serverRes.request
        ? { ...existing, ...serverRes.request }
        : {
            ...existing,
            status,
            resolutionNote: resolutionNote?.trim() || undefined,
            resolvedBy: currentActorName,
            resolvedAtLabel,
          };

    setPdpaRequests((prev) => prev.map((r) => (r.id === id ? updated : r)));
    void upsertPdpaRequestFirestore(updated);
    appendAuditEntry(
      'admin_crud',
      'อัปเดตสถานะคำร้อง PDPA',
      id,
      `${status}${resolutionNote ? ` · ${resolutionNote}` : ''}`
    );
    showToast(`อัปเดตสถานะคำร้อง PDPA เป็น "${status}" แล้ว`);
    return { ok: true };
  };

  const handleSubmitLogbookToDoctor = (doctor: ClinicalPersonnelRecord) => {
    setLogbookPrefill({
      department: doctor.department,
      preceptor: doctor.fullName,
    });
    if (!isAuthenticated) {
      setActiveTab('logbook');
      handleOpenAuthModal('login');
      showToast(`กรุณาเข้าสู่ระบบเพื่อส่งเคส E-Logbook ให้ ${doctor.fullName}`);
      return;
    }
    setLogbookModalOpen(true);
  };

  const handleSavePdpaConsent = (record: PdpaConsentRecord) => {
    setPdpaConsent(record);
    setPdpaNoticeDismissed(true);
    try {
      localStorage.setItem(PDPA_STORAGE_KEY, JSON.stringify(record));
    } catch {
      // Ignore storage quota errors
    }
    void savePdpaConsentToFirestore(record);
    showToast('บันทึกการตั้งค่าความเป็นส่วนตัวและรับทราบ PDPA เรียบร้อยแล้ว');
  };

  const handleFirebaseGoogleConnect = async () => {
    const fbUser = await signInWithGoogleFirebase();
    if (!fbUser) {
      showToast('ยกเลิกการเชื่อมต่อบัญชี Google Cloud หรือป๊อปอัปถูกปิดกั้น');
      return;
    }
    const email = fbUser.email?.toLowerCase() ?? '';
    setFirebaseCloudEmail(fbUser.email ?? null);
    if (email === BOOTSTRAP_ADMIN_EMAIL && fbUser.emailVerified) {
      const slices = sanitizePublicSlicesForFirestore({
        siteBranding,
        entryPromoPopup,
        customExternalPages,
        customNavMenus,
        orgProfile,
        historyMilestones,
        executives,
        supportStaff,
        announcements,
        publicDocuments,
        activityEvents,
        activityGallery,
        conferences,
        departments,
        rooms,
        roomEquipment,
        cpgProtocols,
        researchProjects,
        referenceMaterials,
        clinicalPersonnel,
        rotationBlocks,
      });
      const res = await syncPublicSlicesToFirestore(
        slices,
        authUser?.displayName ?? fbUser.displayName ?? 'Admin'
      );
      showToast(
        res.ok
          ? `เชื่อมต่อ Firebase Cloud (${fbUser.email}) และซิงค์ ${res.syncedCount} หมวดข้อมูลสำเร็จ`
          : `เชื่อมต่อ Firebase Cloud (${fbUser.email}) สำเร็จ`
      );
      return;
    }
    showToast(
      `เชื่อมต่อ Google (${fbUser.email ?? 'บัญชีผู้ใช้'}) สำเร็จ (สิทธิ์อัปเดตฐานข้อมูลสาธารณะหลักสงวนให้ ${BOOTSTRAP_ADMIN_EMAIL})`
    );
  };

  const handleFirebaseSyncNow = async () => {
    if (!isFirebaseBootstrapAdminSignedIn()) {
      await handleFirebaseGoogleConnect();
      return;
    }
    const slices = sanitizePublicSlicesForFirestore({
      siteBranding,
      entryPromoPopup,
      customExternalPages,
      customNavMenus,
      orgProfile,
      historyMilestones,
      executives,
      supportStaff,
      announcements,
      publicDocuments,
      activityEvents,
      activityGallery,
      conferences,
      departments,
      rooms,
      roomEquipment,
      cpgProtocols,
      researchProjects,
      referenceMaterials,
      clinicalPersonnel,
      rotationBlocks,
    });
    const res = await syncPublicSlicesToFirestore(slices, authUser?.displayName ?? 'Admin');
    showToast(
      res.ok
        ? `ซิงค์ข้อมูลพอร์ทัลขึ้น Firebase Firestore สำเร็จ (${res.syncedCount} หมวด)`
        : 'ไม่สามารถซิงค์ข้อมูลขึ้น Firebase Firestore ได้ในขณะนี้'
    );
  };

  const handleCheckoutMaterial = (materialId: string) => {
    if (!requireAuthenticated('ยืมสื่อการเรียนรู้')) return;
    const mat = referenceMaterials.find((m) => m.id === materialId);
    if (!mat || mat.availableCopies <= 0) {
      showToast('สื่อการเรียนรู้รายการนี้ถูกยืมครบจำนวนแล้ว');
      return;
    }
    const alreadyActive = referenceCheckouts.some(
      (c) =>
        c.materialId === materialId &&
        c.borrowerName === currentActorName &&
        c.status === 'กำลังยืม'
    );
    if (alreadyActive) {
      showToast('คุณกำลังยืมสื่อการเรียนรู้รายการนี้อยู่แล้ว');
      return;
    }

    const baseDate = new Date(2026, 10, 24);
    const due = new Date(baseDate);
    due.setDate(due.getDate() + mat.loanDays);
    const thaiMonths = [
      'ม.ค.',
      'ก.พ.',
      'มี.ค.',
      'เม.ย.',
      'พ.ค.',
      'มิ.ย.',
      'ก.ค.',
      'ส.ค.',
      'ก.ย.',
      'ต.ค.',
      'พ.ย.',
      'ธ.ค.',
    ];
    const dueDateStr = `${due.getDate()} ${thaiMonths[due.getMonth()]} ${due.getFullYear() + 543}`;

    const newRecord: ReferenceCheckoutRecord = {
      id: `chk-${Date.now()}`,
      materialId: mat.id,
      materialTitle: mat.title,
      callNumber: mat.callNumber,
      borrowerName: currentActorName,
      borrowerRole: activeRole,
      checkedOutDate: '24 พ.ย. 2569',
      dueDate: dueDateStr,
      status: 'กำลังยืม',
    };

    setReferenceMaterials((prev) =>
      prev.map((m) =>
        m.id === materialId
          ? { ...m, availableCopies: Math.max(0, m.availableCopies - 1) }
          : m
      )
    );
    setReferenceCheckouts((prev) => [newRecord, ...prev]);
    showToast(`บันทึกรายการยืม "${mat.callNumber}" กำหนดคืน ${dueDateStr}`);
  };

  const handleReturnMaterial = (checkoutId: string) => {
    if (!requireAuthenticated('คืนสื่อการเรียนรู้')) return;
    const target = referenceCheckouts.find((c) => c.id === checkoutId);
    if (!target || target.status === 'คืนแล้ว') return;

    setReferenceCheckouts((prev) =>
      prev.map((c) =>
        c.id === checkoutId
          ? { ...c, status: 'คืนแล้ว', returnedDate: '24 พ.ย. 2569' }
          : c
      )
    );
    setReferenceMaterials((prev) =>
      prev.map((m) =>
        m.id === target.materialId
          ? { ...m, availableCopies: Math.min(m.totalCopies, m.availableCopies + 1) }
          : m
      )
    );
    showToast(`บันทึกการคืน "${target.callNumber}" เรียบร้อยแล้ว`);
  };

  const handleCompleteClinicalQuiz = (result: {
    department: string;
    score: number;
    total: number;
  }): QuizCompletionRecord => {
    const todayKey = getBangkokDateKey();
    const yesterdayKey = getBangkokDateKey(Date.now() - 86_400_000);
    const alreadyCompletedToday = learningStreak.completedDates.includes(todayKey);

    const pointsEarned = alreadyCompletedToday
      ? result.score * 5 + (result.score === result.total ? 5 : 0)
      : result.score * 10 + 20 + (result.score === result.total ? 10 : 0);

    const now = new Date();
    const timeLabel = `${String(now.getHours()).padStart(2, '0')}:${String(
      now.getMinutes()
    ).padStart(2, '0')} น.`;

    const record: QuizCompletionRecord = {
      id: `quiz-rec-${Date.now()}`,
      dateKey: todayKey,
      department: result.department,
      score: result.score,
      total: result.total,
      pointsEarned,
      isDailyStreakAwarded: !alreadyCompletedToday,
      completedAt: `วันนี้ · ${timeLabel}`,
    };

    const nextStreakDays = alreadyCompletedToday
      ? learningStreak.currentStreakDays
      : learningStreak.lastCompletedDate === yesterdayKey
        ? learningStreak.currentStreakDays + 1
        : 1;

    setLearningStreak((prev) => {
      const prevAlreadyDone = prev.completedDates.includes(todayKey);
      const computedStreak = prevAlreadyDone
        ? prev.currentStreakDays
        : prev.lastCompletedDate === yesterdayKey
          ? prev.currentStreakDays + 1
          : 1;

      return {
        totalPoints: prev.totalPoints + pointsEarned,
        currentStreakDays: computedStreak,
        bestStreakDays: Math.max(prev.bestStreakDays, computedStreak),
        lastCompletedDate: prevAlreadyDone ? prev.lastCompletedDate : todayKey,
        completedDates: prevAlreadyDone
          ? prev.completedDates
          : [...prev.completedDates, todayKey],
        recentHistory: [record, ...prev.recentHistory].slice(0, 10),
      };
    });

    if (!alreadyCompletedToday) {
      showToast(
        `ต่อ Learning Streak สำเร็จ (${nextStreakDays} วันต่อเนื่อง) · รับ +${pointsEarned} คะแนน`
      );
    } else {
      showToast(`บันทึกคะแนนชุดฝึกหัดเพิ่มเติม · รับ +${pointsEarned} คะแนน`);
    }

    return record;
  };

  // Idle auto-lock protection for shared ward terminals
  useEffect(() => {
    if (!authUser || isScreenLocked || idleTimeoutMinutes <= 0) return;
    const totalMs = idleTimeoutMinutes * 60_000;
    let warnTimer: number | undefined;
    let lockTimer: number | undefined;

    const resetTimers = () => {
      if (warnTimer) window.clearTimeout(warnTimer);
      if (lockTimer) window.clearTimeout(lockTimer);
      if (totalMs > 60_000) {
        warnTimer = window.setTimeout(() => {
          showToast('ไม่มีการเคลื่อนไหวบนหน้าจอ ระบบจะล็อกอัตโนมัติใน 1 นาทีเพื่อความปลอดภัย');
        }, totalMs - 60_000);
      }
      lockTimer = window.setTimeout(() => {
        setLockReason('idle');
        setIsScreenLocked(true);
      }, totalMs);
    };

    resetTimers();
    const events: Array<keyof WindowEventMap> = ['mousemove', 'keydown', 'click', 'touchstart'];
    events.forEach((ev) => window.addEventListener(ev, resetTimers, { passive: true }));

    return () => {
      if (warnTimer) window.clearTimeout(warnTimer);
      if (lockTimer) window.clearTimeout(lockTimer);
      events.forEach((ev) => window.removeEventListener(ev, resetTimers));
    };
  }, [authUser, isScreenLocked, idleTimeoutMinutes]);

  const handleIncrementDocumentDownload = (docId: string) => {
    setPublicDocuments((prev) =>
      prev.map((d) =>
        d.id === docId ? { ...d, downloadCount: (d.downloadCount ?? 0) + 1 } : d
      )
    );
  };

  const handleAddAdvisingNote = (
    input: Omit<AcademicAdvisingNote, 'id' | 'createdAtIso' | 'createdAtLabel'>
  ) => {
    if (!authUser || !hasRoleAccess(authUser.role, true, STAFF_QR_ROLES)) {
      showToast('จำกัดสิทธิ์: เฉพาะอาจารย์ นักวิชาการ หรือแอดมินเท่านั้นที่บันทึกการให้คำปรึกษาได้');
      return;
    }
    const now = new Date();
    const createdAtLabel = new Intl.DateTimeFormat('th-TH', {
      timeZone: 'Asia/Bangkok',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(now);
    const entry: AcademicAdvisingNote = {
      ...input,
      id: `adv-${Date.now()}`,
      createdAtIso: now.toISOString(),
      createdAtLabel,
    };
    setAdvisingNotes((prev) => [entry, ...prev]);
    appendAuditEntry(
      'grading',
      'บันทึกการให้คำปรึกษาทางวิชาการ',
      `${entry.studentId} ${entry.studentName}`,
      `${entry.riskReasons.join(', ') || 'ติดตามทั่วไป'} · ${entry.status}`
    );
    if (notificationSettings.notifyOnEarlyWarning !== false) {
      void dispatchClinicalAlertNotification(authToken, notificationSettings, {
        eventType: 'early_warning',
        title: `บันทึกแผนติดตาม Early Warning: ${entry.studentName} (${entry.status})`,
        message: `รหัส ${entry.studentId} · ประเด็น: ${entry.riskReasons.join(', ')} · แผนติดตาม: ${entry.actionPlan} · นัดติดตาม ${entry.followUpDate}`,
        referenceId: entry.id,
      });
    }
    showToast(`บันทึกแผนการติดตาม ${entry.studentName} เรียบร้อยแล้ว`);
  };

  const handleSendEarlyWarningAlert = async (summary: StudentRiskSummary) => {
    if (!authUser || !hasRoleAccess(authUser.role, true, STAFF_QR_ROLES)) {
      showToast('จำกัดสิทธิ์: เฉพาะอาจารย์แพทย์ นักวิชาการ หรือแอดมินเท่านั้น');
      return;
    }
    const res = await dispatchClinicalAlertNotification(authToken, notificationSettings, {
      eventType: 'early_warning',
      title: `สัญญาณเตือน Early Warning (${summary.severity === 'high' ? 'เร่งด่วน' : 'ติดตามใกล้ชิด'}): ${summary.studentName}`,
      message: `รหัส ${summary.studentId} · ปี ${summary.yearLevel} (${summary.group}) · ประเด็นความเสี่ยง: ${summary.riskFlags.join(' | ')}`,
      referenceId: `ew-${summary.studentId}`,
    });
    appendAuditEntry(
      'grading',
      'ส่งแจ้งเตือน Early Warning LINE/Email',
      summary.studentId,
      summary.riskFlags.join(', ')
    );
    if (res.ok) {
      showToast(`ส่งแจ้งเตือน LINE / Email สำหรับ ${summary.studentName} แล้ว (${res.summaryLabel ?? 'สำเร็จ'})`);
    } else {
      showToast(`บันทึกแจ้งเตือนสำหรับ ${summary.studentName} แล้ว (เชื่อมต่อโหมดเตรียมข้อความ)`);
    }
  };

  const handleUpdateAdvisingStatus = (
    id: string,
    status: AcademicAdvisingNote['status']
  ) => {
    if (!authUser || !hasRoleAccess(authUser.role, true, STAFF_QR_ROLES)) {
      showToast('จำกัดสิทธิ์เฉพาะคณาจารย์และเจ้าหน้าที่เท่านั้น');
      return;
    }
    setAdvisingNotes((prev) =>
      prev.map((n) => (n.id === id ? { ...n, status } : n))
    );
    appendAuditEntry('grading', 'อัปเดตสถานะการติดตามที่ปรึกษา', id, `เปลี่ยนสถานะเป็น ${status}`);
    showToast(`อัปเดตสถานะการติดตามเป็น "${status}" แล้ว`);
  };

  const handleApplyServerSnapshotState = (
    data: Record<string, unknown>,
    restoredFromLabel?: string
  ) => {
    if (!authUser || !hasRoleAccess(authUser.role, true, ADMIN_ONLY_ROLES)) return;
    const applyArray = <T,>(key: string, setter: (val: T[]) => void) => {
      if (Array.isArray(data[key])) setter(data[key] as T[]);
    };
    applyArray('departments', setDepartments);
    applyArray('gradingConfigs', setGradingConfigs);
    applyArray('exams', setExams);
    applyArray('evaluations', setEvaluations);
    applyArray('studentScores', setStudentScores);
    applyArray('epas', setEpas);
    applyArray('courseGrades', setCourseGrades);
    applyArray('conferences', setConferences);
    applyArray('announcements', setAnnouncements);
    applyArray('publicDocuments', setPublicDocuments);
    applyArray('advisingNotes', setAdvisingNotes);
    applyArray('shifts', setShifts);
    applyArray('leaveRequests', setLeaveRequests);
    applyArray('roomBookings', setRoomBookings);
    applyArray('rooms', setRooms);
    applyArray('roomEquipment', setRoomEquipment);
    applyArray('quotas', setQuotas);
    applyArray('clinicalSkills', setClinicalSkills);
    applyArray('logbookEntries', setLogbookEntries);
    applyArray('cpgProtocols', setCpgProtocols);
    applyArray('referenceMaterials', setReferenceMaterials);
    applyArray('referenceCheckouts', setReferenceCheckouts);
    applyArray('researchProjects', setResearchProjects);
    applyArray('welfareRequests', setWelfareRequests);
    applyArray('preceptorFeedbacks', setPreceptorFeedbacks);
    applyArray('bedsideCheckIns', setBedsideCheckIns);
    applyArray('customQrStations', setCustomQrStations);
    applyArray('clinicalPersonnel', setClinicalPersonnel);
    applyArray('cohortStudents', setCohortStudents);
    applyArray('facultySubmissions', setFacultySubmissions);
    applyArray('approvedPeerReviewDomains', setApprovedPeerReviewDomains);
    applyArray('peerReviewEntries', setPeerReviewEntries);
    applyArray('historyMilestones', setHistoryMilestones);
    applyArray('executives', setExecutives);
    applyArray('supportStaff', setSupportStaff);
    applyArray('activityEvents', setActivityEvents);
    applyArray('activityGallery', setActivityGallery);
    applyArray('rotationBlocks', setRotationBlocks);
    applyArray('gradeSignOffs', setGradeSignOffs);
    if (data.siteBranding && typeof data.siteBranding === 'object') {
      setSiteBranding(sanitizeSiteBrandingConfig(data.siteBranding));
    }
    if (data.entryPromoPopup && typeof data.entryPromoPopup === 'object') {
      setEntryPromoPopup(sanitizeEntryPromoPopupConfig(data.entryPromoPopup));
    }
    if (Array.isArray(data.customExternalPages)) {
      setCustomExternalPages(sanitizeCustomExternalPages(data.customExternalPages));
    }
    if (Array.isArray(data.customNavMenus)) {
      setCustomNavMenus(sanitizeCustomNavMenus(data.customNavMenus));
    }
    if (data.orgProfile && typeof data.orgProfile === 'object') {
      setOrgProfile(
        normalizeOrgProfile(data.orgProfile as OrganizationProfileConfig, INITIAL_ORG_PROFILE)
      );
    }
    appendAuditEntry(
      'admin_crud',
      'กู้คืนข้อมูลจาก Point-in-Time Snapshot',
      restoredFromLabel ?? 'Server Snapshot',
      'Admin กู้คืนสถานะข้อมูลจากจุดสำรองบนเซิร์ฟเวอร์'
    );
  };

  const activeStudentBadges = useMemo(
    () =>
      computeActiveStudentBadges({
        epas,
        quotas,
        clinicalSkills,
        conferences,
        shifts,
        bedsideCheckIns,
        logbookEntries,
        studentName: activeStudentName,
      }),
    [
      epas,
      quotas,
      clinicalSkills,
      conferences,
      shifts,
      bedsideCheckIns,
      logbookEntries,
      activeStudentName,
    ]
  );

  const pendingLogbookCount = logbookEntries.filter(
    (e) => e.status === 'pending'
  ).length;

  const currentSyncPayload: PortalSyncPayload = useMemo(
    () => ({
      conferences,
      announcements,
      shifts,
      logbookEntries,
      quotas,
      epas,
      evaluations,
      researchProjects,
      welfareRequests,
      gradingConfigs,
      studentScores,
      facultySubmissions,
      leaveRequests,
      preceptorFeedbacks,
      clinicalSkills,
      roomBookings,
      referenceMaterials,
      referenceCheckouts,
      bedsideCheckIns,
      approvedPeerReviewDomains,
      peerReviewEntries,
    }),
    [
      conferences,
      announcements,
      shifts,
      logbookEntries,
      quotas,
      epas,
      evaluations,
      researchProjects,
      welfareRequests,
      gradingConfigs,
      studentScores,
      facultySubmissions,
      leaveRequests,
      preceptorFeedbacks,
      clinicalSkills,
      roomBookings,
      referenceMaterials,
      referenceCheckouts,
      bedsideCheckIns,
      approvedPeerReviewDomains,
      peerReviewEntries,
    ]
  );

  const handleApplyPulledSheetsData = (pulled: Partial<PortalSyncPayload>) => {
    if (Array.isArray(pulled.conferences) && pulled.conferences.length > 0) {
      setConferences(pulled.conferences as ConferenceEvent[]);
    }
    if (Array.isArray(pulled.announcements) && pulled.announcements.length > 0) {
      setAnnouncements(pulled.announcements as Announcement[]);
    }
    if (Array.isArray(pulled.shifts) && pulled.shifts.length > 0) {
      setShifts(pulled.shifts as DutyShift[]);
    }
    if (Array.isArray(pulled.logbookEntries) && pulled.logbookEntries.length > 0) {
      setLogbookEntries(pulled.logbookEntries as LogbookEntry[]);
    }
    if (Array.isArray(pulled.quotas) && pulled.quotas.length > 0) {
      setQuotas(pulled.quotas as ProcedureQuota[]);
    }
    if (Array.isArray(pulled.epas) && pulled.epas.length > 0) {
      setEpas(pulled.epas as EpaMilestone[]);
    }
    if (Array.isArray(pulled.evaluations) && pulled.evaluations.length > 0) {
      setEvaluations(pulled.evaluations as OsceEvaluationRecord[]);
    }
    if (Array.isArray(pulled.researchProjects) && pulled.researchProjects.length > 0) {
      setResearchProjects(pulled.researchProjects as ResearchProject[]);
    }
    if (Array.isArray(pulled.welfareRequests) && pulled.welfareRequests.length > 0) {
      setWelfareRequests(pulled.welfareRequests as WelfareRequest[]);
    }
    if (Array.isArray(pulled.gradingConfigs) && pulled.gradingConfigs.length > 0) {
      setGradingConfigs(pulled.gradingConfigs as CourseGradingConfig[]);
    }
    if (Array.isArray(pulled.studentScores) && pulled.studentScores.length > 0) {
      setStudentScores(pulled.studentScores as StudentCourseScore[]);
    }
    if (Array.isArray(pulled.facultySubmissions) && pulled.facultySubmissions.length > 0) {
      setFacultySubmissions(pulled.facultySubmissions as FacultyFormSubmission[]);
    }
    if (Array.isArray(pulled.leaveRequests) && pulled.leaveRequests.length > 0) {
      setLeaveRequests(pulled.leaveRequests as LeaveRequest[]);
    }
    if (Array.isArray(pulled.preceptorFeedbacks) && pulled.preceptorFeedbacks.length > 0) {
      setPreceptorFeedbacks(pulled.preceptorFeedbacks as PreceptorFeedback[]);
    }
    if (Array.isArray(pulled.clinicalSkills) && pulled.clinicalSkills.length > 0) {
      setClinicalSkills(pulled.clinicalSkills as ClinicalSkillMasteryItem[]);
    }
    if (Array.isArray(pulled.roomBookings) && pulled.roomBookings.length > 0) {
      setRoomBookings(pulled.roomBookings as RoomBooking[]);
    }
    if (Array.isArray(pulled.referenceMaterials) && pulled.referenceMaterials.length > 0) {
      setReferenceMaterials(pulled.referenceMaterials as ClinicalReferenceMaterial[]);
    }
    if (Array.isArray(pulled.referenceCheckouts) && pulled.referenceCheckouts.length > 0) {
      setReferenceCheckouts(pulled.referenceCheckouts as ReferenceCheckoutRecord[]);
    }
    if (Array.isArray(pulled.bedsideCheckIns) && pulled.bedsideCheckIns.length > 0) {
      setBedsideCheckIns(pulled.bedsideCheckIns as BedsideCheckInRecord[]);
    }
    if (Array.isArray(pulled.approvedPeerReviewDomains)) {
      setApprovedPeerReviewDomains(pulled.approvedPeerReviewDomains as string[]);
    }
    if (Array.isArray(pulled.peerReviewEntries) && pulled.peerReviewEntries.length > 0) {
      setPeerReviewEntries(pulled.peerReviewEntries as PeerReviewEntry[]);
    }
  };

  const handleExportFullBackup = () => {
    if (!authUser || !hasRoleAccess(authUser.role, true, ADMIN_ONLY_ROLES)) {
      showToast('จำกัดสิทธิ์: เฉพาะบัญชีแอดมิน (ระดับ 3B) เท่านั้นที่ส่งออกข้อมูลระบบได้');
      return;
    }
    const backup = {
      app: 'surin-mec-portal',
      version: '1.0',
      exportedAt: new Date().toISOString(),
      exportedBy: authUser.username,
      data: {
        departments,
        gradingConfigs,
        exams,
        evaluations,
        studentScores,
        epas,
        courseGrades,
        conferences,
        announcements,
        publicDocuments,
        advisingNotes,
        shifts,
        leaveRequests,
        roomBookings,
        rooms,
        roomEquipment,
        quotas,
        clinicalSkills,
        logbookEntries,
        cpgProtocols,
        referenceMaterials,
        referenceCheckouts,
        researchProjects,
        welfareRequests,
        preceptorFeedbacks,
        bedsideCheckIns,
        customQrStations,
        clinicalPersonnel,
        cohortStudents,
        facultySubmissions,
        approvedPeerReviewDomains,
        peerReviewEntries,
        learningStreak,
        studentPhotos,
        siteBranding,
        entryPromoPopup,
        customExternalPages,
        customNavMenus,
        orgProfile,
        historyMilestones,
        executives,
        supportStaff,
        activityEvents,
        activityGallery,
        usageEvents,
      },
    };
    const blob = new Blob([JSON.stringify(backup, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `surin-mec-backup-${getBangkokDateKey()}.json`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
    showToast('ส่งออกไฟล์สำรองข้อมูลระบบทั้งหมด (JSON) เรียบร้อยแล้ว');
  };

  const handleImportFullBackup = (rawJson: string) => {
    if (!authUser || !hasRoleAccess(authUser.role, true, ADMIN_ONLY_ROLES)) {
      showToast('จำกัดสิทธิ์: เฉพาะบัญชีแอดมิน (ระดับ 3B) เท่านั้นที่กู้คืนข้อมูลระบบได้');
      return;
    }
    try {
      const parsed = JSON.parse(rawJson) as Record<string, unknown>;
      const data =
        parsed && typeof parsed.data === 'object' && parsed.data !== null
          ? (parsed.data as Record<string, unknown>)
          : parsed;

      let restoredSections = 0;
      const restoreArray = <T,>(key: string, setter: (val: T[]) => void) => {
        const val = data[key];
        if (Array.isArray(val)) {
          setter(val as T[]);
          restoredSections += 1;
        }
      };

      restoreArray('departments', setDepartments);
      restoreArray('gradingConfigs', setGradingConfigs);
      restoreArray('exams', setExams);
      restoreArray('evaluations', setEvaluations);
      restoreArray('studentScores', setStudentScores);
      restoreArray('epas', setEpas);
      restoreArray('courseGrades', setCourseGrades);
      restoreArray('conferences', setConferences);
      restoreArray('announcements', setAnnouncements);
      restoreArray('publicDocuments', setPublicDocuments);
      restoreArray('advisingNotes', setAdvisingNotes);
      restoreArray('shifts', setShifts);
      restoreArray('leaveRequests', setLeaveRequests);
      restoreArray('roomBookings', setRoomBookings);
      restoreArray('rooms', setRooms);
      restoreArray('roomEquipment', setRoomEquipment);
      restoreArray('quotas', setQuotas);
      restoreArray('clinicalSkills', setClinicalSkills);
      restoreArray('logbookEntries', setLogbookEntries);
      restoreArray('cpgProtocols', setCpgProtocols);
      restoreArray('referenceMaterials', setReferenceMaterials);
      restoreArray('referenceCheckouts', setReferenceCheckouts);
      restoreArray('researchProjects', setResearchProjects);
      restoreArray('welfareRequests', setWelfareRequests);
      restoreArray('preceptorFeedbacks', setPreceptorFeedbacks);
      restoreArray('bedsideCheckIns', setBedsideCheckIns);
      restoreArray('customQrStations', setCustomQrStations);
      restoreArray('clinicalPersonnel', setClinicalPersonnel);
      restoreArray('cohortStudents', setCohortStudents);
      restoreArray('facultySubmissions', setFacultySubmissions);
      restoreArray('approvedPeerReviewDomains', setApprovedPeerReviewDomains);
      restoreArray('peerReviewEntries', setPeerReviewEntries);
      restoreArray('historyMilestones', setHistoryMilestones);
      restoreArray('executives', setExecutives);
      restoreArray('supportStaff', setSupportStaff);
      restoreArray('activityEvents', setActivityEvents);
      restoreArray('activityGallery', setActivityGallery);

      if (data.siteBranding && typeof data.siteBranding === 'object') {
        setSiteBranding(sanitizeSiteBrandingConfig(data.siteBranding));
        restoredSections += 1;
      }
      if (data.entryPromoPopup && typeof data.entryPromoPopup === 'object') {
        setEntryPromoPopup(sanitizeEntryPromoPopupConfig(data.entryPromoPopup));
        restoredSections += 1;
      }
      if (Array.isArray(data.customExternalPages)) {
        setCustomExternalPages(sanitizeCustomExternalPages(data.customExternalPages));
        restoredSections += 1;
      }
      if (Array.isArray(data.customNavMenus)) {
        setCustomNavMenus(sanitizeCustomNavMenus(data.customNavMenus));
        restoredSections += 1;
      }
      if (data.orgProfile && typeof data.orgProfile === 'object') {
        setOrgProfile(
          normalizeOrgProfile(data.orgProfile as OrganizationProfileConfig, INITIAL_ORG_PROFILE)
        );
        restoredSections += 1;
      }
      if (data.learningStreak && typeof data.learningStreak === 'object') {
        setLearningStreak(data.learningStreak as LearningStreakState);
        restoredSections += 1;
      }
      if (data.studentPhotos && typeof data.studentPhotos === 'object') {
        setStudentPhotos(data.studentPhotos as StudentPhotoMap);
        restoredSections += 1;
      }

      if (restoredSections === 0) {
        showToast('ไม่พบโครงสร้างข้อมูลสำรองที่ถูกต้องในไฟล์ JSON นี้');
        return;
      }
      showToast(`กู้คืนข้อมูลระบบสำเร็จ (${restoredSections} หมวดข้อมูล)`);
    } catch {
      showToast('ไม่สามารถอ่านไฟล์ JSON ได้ กรุณาตรวจสอบรูปแบบไฟล์สำรอง');
    }
  };

  const handleResetFactoryDefaults = () => {
    if (!authUser || !hasRoleAccess(authUser.role, true, ADMIN_ONLY_ROLES)) {
      showToast('จำกัดสิทธิ์: เฉพาะบัญชีแอดมิน (ระดับ 3B) เท่านั้นที่รีเซ็ตข้อมูลระบบได้');
      return;
    }
    setDepartments(CLINICAL_DEPARTMENTS);
    setGradingConfigs(INITIAL_COURSE_GRADING_CONFIGS);
    setExams(INITIAL_OSCE_EXAMS);
    setEvaluations(INITIAL_OSCE_EVALUATIONS);
    setStudentScores(INITIAL_STUDENT_SCORES);
    setEpas(INITIAL_EPA_MILESTONES);
    setCourseGrades(INITIAL_COURSE_GRADES);
    setConferences(INITIAL_CONFERENCES);
    setAnnouncements(INITIAL_ANNOUNCEMENTS);
    setPublicDocuments(INITIAL_PUBLIC_DOCUMENTS);
    setAdvisingNotes(INITIAL_ADVISING_NOTES);
    setShifts(INITIAL_DUTY_SHIFTS);
    setLeaveRequests(INITIAL_LEAVE_REQUESTS);
    setRoomBookings(INITIAL_ROOM_BOOKINGS);
    setRooms(CLINICAL_ROOMS);
    setQuotas(INITIAL_PROCEDURE_QUOTAS);
    setClinicalSkills(INITIAL_CLINICAL_SKILLS_MASTERY);
    setLogbookEntries(INITIAL_LOGBOOK_ENTRIES);
    setCpgProtocols(SURIN_CPG_PROTOCOLS);
    setReferenceMaterials(INITIAL_REFERENCE_MATERIALS);
    setReferenceCheckouts(INITIAL_REFERENCE_CHECKOUTS);
    setResearchProjects(INITIAL_RESEARCH_PROJECTS);
    setWelfareRequests(INITIAL_WELFARE_REQUESTS);
    setPreceptorFeedbacks(INITIAL_PRECEPTOR_FEEDBACKS);
    setBedsideCheckIns(INITIAL_BEDSIDE_CHECKINS);
    setCustomQrStations(INITIAL_FACULTY_QR_STATIONS);
    setClinicalPersonnel(INITIAL_CLINICAL_PERSONNEL);
    setCohortStudents(COHORT_STUDENTS);
    setFacultySubmissions(INITIAL_FACULTY_SUBMISSIONS);
    setApprovedPeerReviewDomains(INITIAL_APPROVED_PEER_REVIEW_DOMAINS);
    setPeerReviewEntries(INITIAL_PEER_REVIEW_ENTRIES);
    setSiteBranding(DEFAULT_SITE_BRANDING);
    setEntryPromoPopup(DEFAULT_ENTRY_PROMO_POPUP);
    setCustomExternalPages(INITIAL_CUSTOM_EXTERNAL_PAGES);
    setCustomNavMenus(INITIAL_CUSTOM_NAV_MENUS);
    setOrgProfile(INITIAL_ORG_PROFILE);
    setHistoryMilestones(INITIAL_HISTORY_MILESTONES);
    setExecutives(INITIAL_EXECUTIVES);
    setSupportStaff(INITIAL_SUPPORT_STAFF);
    setActivityEvents(INITIAL_ACTIVITY_EVENTS);
    setActivityGallery(INITIAL_ACTIVITY_GALLERY);
    setLearningStreak(buildInitialLearningStreak());
    setStudentPhotos(INITIAL_STUDENT_PHOTOS);
    setUsageEvents(buildInitialUsageEvents());
    showToast('รีเซ็ตข้อมูลพอร์ทัลทั้งหมดกลับเป็นค่าเริ่มต้นเรียบร้อยแล้ว');
  };

  const portalNotifications = useMemo<PortalNotificationItem[]>(() => {
    if (!notificationSettings.enableInAppAlerts) return [];
    const readSet = new Set(readNotificationIds);
    const list: PortalNotificationItem[] = [];

    const pendingShifts = shifts.filter(
      (s) =>
        !s.checkedInAt &&
        (activeRole === 'student' ? s.assignedStudent === activeStudentName : true)
    );
    if (pendingShifts.length > 0) {
      const first = pendingShifts[0];
      const id = `notif-shift-${first.id}`;
      list.push({
        id,
        category: 'shift',
        title: `มีเวรปฏิบัติงานรอลงเวลา ${pendingShifts.length} รายการ`,
        detail: `${first.department} · ${first.wardOrUnit} (${first.date} ${first.timeRange} น.)`,
        timeLabel: first.date,
        urgent: true,
        targetTab: 'curriculum',
        read: readSet.has(id),
      });
    }

    const pendingSwaps = shifts.filter((s) => s.swapStatus === 'requested');
    if (pendingSwaps.length > 0) {
      const id = `notif-swap-${pendingSwaps.length}`;
      list.push({
        id,
        category: 'leave',
        title: `คำขอแลกเวรรอพิจารณา ${pendingSwaps.length} รายการ`,
        detail: `${pendingSwaps[0].assignedStudent} · ${pendingSwaps[0].wardOrUnit}`,
        timeLabel: pendingSwaps[0].date,
        targetTab: 'curriculum',
        read: readSet.has(id),
      });
    }

    const pendingLeaves = leaveRequests.filter((l) => l.status === 'รออนุมัติ');
    if (pendingLeaves.length > 0 && activeRole !== 'student') {
      const id = `notif-leave-${pendingLeaves.length}`;
      list.push({
        id,
        category: 'leave',
        title: `ใบลาปฏิบัติงานรออนุมัติ ${pendingLeaves.length} ฉบับ`,
        detail: `${pendingLeaves[0].studentName} (${pendingLeaves[0].leaveType} · ${pendingLeaves[0].dateRange})`,
        timeLabel: pendingLeaves[0].submittedAt,
        targetTab: 'curriculum',
        read: readSet.has(id),
      });
    }

    if (pendingLogbookCount > 0) {
      const id = `notif-logbook-${pendingLogbookCount}`;
      list.push({
        id,
        category: 'logbook',
        title:
          activeRole === 'student'
            ? `E-Logbook ของคุณรออาจารย์รับรอง ${pendingLogbookCount} เคส`
            : `มีเคส E-Logbook รอตรวจรับรอง ${pendingLogbookCount} รายการ`,
        detail: 'ตรวจสอบความถูกต้องของ ICD-10 และข้อคิดเห็นเชิงสะท้อน (Reflection)',
        timeLabel: 'ล่าสุด',
        targetTab: 'logbook',
        read: readSet.has(id),
      });
    }

    announcements
      .filter((a) => a.urgent)
      .slice(0, 2)
      .forEach((ann) => {
        const id = `notif-ann-${ann.id}`;
        list.push({
          id,
          category: 'announcement',
          title: `ประกาศด่วน: ${ann.title}`,
          detail: ann.summary,
          timeLabel: ann.date,
          urgent: true,
          targetTab: 'overview',
          read: readSet.has(id),
        });
      });

    exams
      .filter((ex) => ex.status === 'กำลังจะมาถึง')
      .slice(0, 2)
      .forEach((ex) => {
        const id = `notif-exam-${ex.id}`;
        list.push({
          id,
          category: 'exam',
          title: `กำหนดการสอบใกล้ถึง: ${ex.title}`,
          detail: `${ex.date} เวลา ${ex.time} น. · ${ex.location}`,
          timeLabel: ex.date,
          targetTab: 'assessment',
          read: readSet.has(id),
        });
      });

    return list;
  }, [
    notificationSettings.enableInAppAlerts,
    readNotificationIds,
    shifts,
    activeRole,
    activeStudentName,
    leaveRequests,
    pendingLogbookCount,
    announcements,
    exams,
  ]);

  return (
    <div className="min-h-screen flex flex-col bg-clinical-canvas text-[#0F172A]">
      <Header
        activeTab={activeTab}
        homeSubSection={homeSubSection}
        isAuthenticated={isAuthenticated}
        siteName={siteBranding.siteName}
        siteShortName={siteBranding.siteShortName}
        logoUrl={siteBranding.logoUrl}
        customNavMenus={customNavMenus}
        customExternalPages={customExternalPages}
        activeCustomPageId={activeCustomPageId}
        onSelectTab={handleSelectTab}
        onSelectHomeSubSection={handleSelectHomeSubSection}
        onOpenCustomPage={handleOpenCustomPage}
        onOpenNewLogbook={() => {
          if (!isAuthenticated) {
            setActiveTab('logbook');
            handleOpenAuthModal('login');
            return;
          }
          setLogbookModalOpen(true);
        }}
        onOpenAuthLogin={() => handleOpenAuthModal('login')}
        onLogout={() => void handleLogout()}
      />

      <WorkspaceBar
        role={activeRole}
        isAuthenticated={isAuthenticated}
        pendingCount={pendingLogbookCount}
        currentStudentId={activeStudentId}
        currentStudentName={activeStudentName}
        authUser={authUser}
        onOpenAuthModal={handleOpenAuthModal}
        onLogout={() => void handleLogout()}
        studentPhotos={studentPhotos}
        onOpenStudentDirectory={() => {
          if (isAuthenticated && activeRole !== 'student') setDirectoryModalOpen(true);
        }}
        onOpenQuickSearch={() => {
          if (isAuthenticated) setQuickSearchOpen(true);
        }}
        onOpenSheetsSync={() => {
          if (authUser?.role === 'admin') {
            handleOpenAdminSection('system', 'cloudSync');
          } else if (canManageAdminOrCourseOfficer) {
            setSheetsSyncModalOpen(true);
          } else {
            showToast('จำกัดสิทธิ์: เฉพาะแอดมินหรือนักวิชาการประจำรายวิชาเท่านั้นที่ซิงค์ Google Sheets ได้');
          }
        }}
        onOpenAdminBackOffice={() => {
          if (authUser && hasRoleAccess(authUser.role, true, ADMIN_ONLY_ROLES)) {
            setAdminInitialTarget(null);
            setActiveTab('admin');
            window.scrollTo({ top: 0, behavior: 'smooth' });
          } else {
            showToast('จำกัดสิทธิ์: ระบบหลังบ้านเข้าถึงได้เฉพาะบัญชีแอดมิน (ระดับ 3B) เท่านั้น');
          }
        }}
        authToken={authToken}
        serverSyncMode={serverSyncMode}
        notifications={portalNotifications}
        onMarkNotificationRead={(id) =>
          setReadNotificationIds((prev) => (prev.includes(id) ? prev : [...prev, id]))
        }
        onMarkAllNotificationsRead={() =>
          setReadNotificationIds(portalNotifications.map((n) => n.id))
        }
        onNavigateTab={handleSelectTab}
        notificationSettings={notificationSettings}
        onSaveNotificationSettings={setNotificationSettings}
        onNotify={showToast}
        firebaseCloudEmail={firebaseCloudEmail}
        onFirebaseGoogleConnect={() => void handleFirebaseGoogleConnect()}
        onFirebaseSyncNow={() => void handleFirebaseSyncNow()}
        idleTimeoutMinutes={idleTimeoutMinutes}
        onChangeIdleTimeout={(mins) => {
          setIdleTimeoutMinutes(mins);
          showToast(
            mins === 0
              ? 'ปิดการล็อกหน้าจออัตโนมัติชั่วคราวแล้ว'
              : `ตั้งเวลาล็อกหน้าจออัตโนมัติเป็น ${mins} นาทีแล้ว`
          );
        }}
        onLockScreen={() => {
          setLockReason('manual');
          setIsScreenLocked(true);
        }}
      />

      {(isAuthenticated || (activeTab !== 'logbook' && activeTab !== 'assessment' && activeTab !== 'admin')) && (
        <PortalSubmenuBar
          activeTab={activeTab}
          homeSubSection={homeSubSection}
          customNavMenus={customNavMenus}
          customExternalPages={customExternalPages}
          activeCustomPageId={activeCustomPageId}
          onSelectHomeSubSection={handleSelectHomeSubSection}
          onSelectTab={handleSelectTab}
          onOpenCustomPage={handleOpenCustomPage}
          onOpenAdminSection={
            isAuthenticated && activeRole === 'admin' ? handleOpenAdminSection : undefined
          }
          isAdmin={isAuthenticated && activeRole === 'admin'}
          language={language}
          onChangeLanguage={setLanguage}
        />
      )}

      <main className="flex-1 max-w-[1280px] w-full mx-auto px-4 sm:px-6 py-8 sm:py-10">
        {!isAuthenticated && (activeTab === 'logbook' || activeTab === 'assessment' || activeTab === 'admin') ? (
          <PortalAuthGate
            gatedSection={activeTab === 'admin' ? 'assessment' : activeTab}
            siteName={siteBranding.siteName}
            logoUrl={siteBranding.logoUrl}
            onAuthenticated={handleAuthenticated}
            onBackToPublic={() => setActiveTab('overview')}
          />
        ) : (
          <div key={activeTab} className="animate-med-fade-up">
            {activeTab === 'overview' && (
              <OverviewSection
                role={activeRole}
                isAuthenticated={isAuthenticated}
                homeSubSection={homeSubSection}
                onSelectHomeSubSection={handleSelectHomeSubSection}
                currentStudentId={activeStudentId}
                currentStudentName={activeStudentName}
                authenticatedDisplayName={authenticatedDisplayName}
                cohortStudents={cohortStudents}
                clinicalPersonnel={clinicalPersonnel}
                departments={departments}
                studentPhotos={studentPhotos}
                usageEvents={usageEvents}
                orgProfile={orgProfile}
                siteBranding={siteBranding}
                historyMilestones={historyMilestones}
                executives={executives}
                supportStaff={supportStaff}
                activityEvents={activityEvents}
                activityGallery={activityGallery}
                onSaveActivityGallery={
                  isAuthenticated && activeRole === 'admin'
                    ? (next) => {
                        runAdminOnly('อัปเดตภาพกิจกรรมและลิงก์เพิ่มเติม', setActivityGallery)(
                          next
                        );
                        showToast('บันทึกภาพกิจกรรมและลิงก์เพิ่มเติมเรียบร้อยแล้ว');
                      }
                    : undefined
                }
                rooms={rooms}
                roomTimeSlots={ROOM_TIME_SLOTS}
                roomBookings={roomBookings}
                roomEquipment={roomEquipment}
                defaultUserEmail={authUser?.email}
                notificationSettings={notificationSettings}
                onBookRoom={handleBookRoom}
                onCancelRoomBooking={handleCancelRoomBooking}
                onCheckInRoomBooking={handleCheckInRoomBooking}
                onAutoReleaseRoomNoShows={handleAutoReleaseRoomNoShows}
                onReviewRoomBooking={handleReviewRoomBooking}
                onRunRoomRemindersSweep={handleRunRoomRemindersSweep}
                onSendRoomStageReminder={handleSendRoomStageReminder}
                referenceMaterials={referenceMaterials}
                referenceCheckouts={referenceCheckouts}
                onCheckoutMaterial={handleCheckoutMaterial}
                onReturnMaterial={handleReturnMaterial}
                onOpenStudentDirectory={() => {
                  if (isAuthenticated && activeRole !== 'student') setDirectoryModalOpen(true);
                }}
                onOpenPersonnelDirectory={handleOpenPersonnelDirectory}
                onOpenAdminBackOffice={
                  isAuthenticated && activeRole === 'admin'
                    ? () => {
                        setAdminInitialTarget(null);
                        setActiveTab('admin');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }
                    : undefined
                }
                onOpenAdminSection={
                  isAuthenticated && activeRole === 'admin' ? handleOpenAdminSection : undefined
                }
                onOpenCsvImport={
                  isAuthenticated && activeRole === 'admin'
                    ? () => handleOpenAdminSection('system', 'csvImport')
                    : undefined
                }
                conferences={conferences}
                onToggleConferenceCheckIn={handleToggleConferenceCheckIn}
                announcements={announcements}
                onAddAnnouncement={handleAddAnnouncement}
                exams={exams}
                evaluations={scopedEvaluations}
                courseGrades={courseGrades}
                studentScores={scopedStudentScores}
                gradingConfigs={gradingConfigs}
                bedsideCheckIns={scopedBedsideCheckIns}
                logbookEntries={logbookEntries}
                quotas={quotas}
                shifts={shifts}
                badges={activeStudentBadges}
                learningStreak={learningStreak}
                onCompleteClinicalQuiz={handleCompleteClinicalQuiz}
                onNavigateTab={handleSelectTab}
                onOpenNewLogbook={() => {
                  setLogbookPrefill(null);
                  if (!isAuthenticated) {
                    setActiveTab('logbook');
                    handleOpenAuthModal('login');
                    return;
                  }
                  setLogbookModalOpen(true);
                }}
                onSubmitLogbookToDoctor={handleSubmitLogbookToDoctor}
                onRequireLogin={() => handleOpenAuthModal('login')}
                onNotify={showToast}
                language={language}
                publicDocuments={publicDocuments}
                onIncrementDocumentDownload={handleIncrementDocumentDownload}
                onOpenPortfolioVerifyModal={() => {
                  setVerifyModalCode(null);
                  setVerifyModalMode(isAuthenticated ? 'issue' : 'verify');
                  setVerifyModalOpen(true);
                }}
                customNavMenus={customNavMenus}
                customExternalPages={customExternalPages}
                onOpenCustomPage={handleOpenCustomPage}
              />
            )}

            {activeTab === 'curriculum' && (
              <CurriculumRosterSection
                role={activeRole}
                isAuthenticated={isAuthenticated}
                currentStudentId={activeStudentId}
                currentStudentName={activeStudentName}
                currentUserName={
                  authenticatedDisplayName ??
                  (activeRole === 'faculty'
                    ? 'นพ. เอกรัตน์ วัฒนสุรินทร์'
                    : activeRole === 'course_officer'
                      ? 'นักวิชาการประจำรายวิชา ศศค. รพ.สุรินทร์'
                      : activeRole === 'admin'
                        ? 'ผู้บริหารศูนย์แพทยฯ รพ.สุรินทร์'
                        : activeStudentName)
                }
                studentPhotos={studentPhotos}
                departments={departments}
                shifts={shifts}
                onCheckInShift={handleCheckInShift}
                onQrCheckIn={handleQrCheckIn}
                customQrStations={customQrStations}
                externalScanPayload={externalScanPayload}
                onClearExternalScanPayload={() => setExternalScanPayload(null)}
                onOpenFacultyQrGenerator={handleOpenFacultyQrGenerator}
                onOpenEvaluationFormQr={(payload: EvaluationFormQrPayload) => {
                  const yr = payload.yearLevel;
                  setAssessmentDeepLink({
                    subtab: 'forms',
                    course: payload.courseCode,
                    form: payload.formId,
                    year:
                      yr === '4' || yr === '5' || yr === '6'
                        ? (yr as AcademicYearLevel)
                        : undefined,
                    group: payload.group,
                    ward: payload.ward,
                    studentId: payload.studentId,
                    nonce: Date.now(),
                  });
                  setActiveTab('assessment');
                  showToast(
                    `เปิดแบบประเมิน ${payload.courseCode} (${payload.formId}) จาก QR Code แล้ว`
                  );
                }}
                onProcedureQrCheckIn={handleProcedureQrCheckIn}
                bedsideCheckIns={scopedBedsideCheckIns}
                onRecordBedsideCheckIn={handleBedsideQrCheckIn}
                onSaveBedsideReflection={handleSaveBedsideReflection}
                onSaveBedsideRoundingNote={handleSaveBedsideRoundingNote}
                onSaveBedsideSbarHandoff={handleSaveBedsideSbarHandoff}
                onRequestSwap={handleRequestSwap}
                onApproveSwap={handleApproveSwap}
                leaveRequests={scopedLeaveRequests}
                onAddLeaveRequest={handleAddLeaveRequest}
                onUpdateLeaveStatus={handleUpdateLeaveStatus}
                clinicalSkills={clinicalSkills}
                onToggleStudentSkill={handleToggleStudentSkill}
                onValidateSkillWithSignature={handleValidateSkillWithSignature}
                onRevokeSkillValidation={handleRevokeSkillValidation}
                badges={activeStudentBadges}
                onOpenStudentDirectory={() => {
                  if (isAuthenticated && activeRole !== 'student') setDirectoryModalOpen(true);
                }}
                clinicalPersonnel={clinicalPersonnel}
                cohortStudents={cohortStudents}
                onOpenAdminBackOffice={
                  isAuthenticated && activeRole === 'admin'
                    ? () => {
                        setAdminInitialTarget(null);
                        setActiveTab('admin');
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }
                    : undefined
                }
                onOpenCsvImport={
                  isAuthenticated && activeRole === 'admin'
                    ? () => handleOpenAdminSection('system', 'csvImport')
                    : undefined
                }
                rotationBlocks={rotationBlocks}
                onSaveRotationBlocks={(blocks) => {
                  if (!requireAuthenticated('บันทึกตารางหมุนเวียน')) return;
                  setRotationBlocks(blocks);
                  appendAuditEntry(
                    'rotation',
                    'อัปเดตเมทริกซ์ตารางหมุนเวียน',
                    `${blocks.length} บล็อก`,
                    'บันทึกตารางหมุนเวียนกลุ่มงานคลินิก'
                  );
                }}
                onPublishBlocksToShifts={handlePublishBlocksToShifts}
                onRequireLogin={() => handleOpenAuthModal('login')}
                onNotify={showToast}
              />
            )}

            {activeTab === 'logbook' && isAuthenticated && (
              <LogbookSection
                role={activeRole}
                currentUserName={
                  authenticatedDisplayName ??
                  (activeRole === 'faculty'
                    ? 'นพ. เอกรัตน์ วัฒนสุรินทร์'
                    : activeRole === 'course_officer'
                      ? 'นักวิชาการประจำรายวิชา ศศค. รพ.สุรินทร์'
                      : activeRole === 'admin'
                        ? 'ผู้บริหารศูนย์แพทยฯ รพ.สุรินทร์'
                        : activeStudentName)
                }
                entries={logbookEntries}
                quotas={quotas}
                peerReviewEntries={peerReviewEntries}
                approvedPeerReviewDomains={approvedPeerReviewDomains}
                onOpenNewLogbook={() => setLogbookModalOpen(true)}
                onOpenFacultyQrGenerator={() => handleOpenFacultyQrGenerator('procedure')}
                onUpdateStatus={handleUpdateLogbookStatus}
                onSubmitPeerReview={handleSubmitPeerReview}
                onTogglePeerReviewHelpful={handleTogglePeerReviewHelpful}
                onToggleApprovedPeerDomain={runWithRbac(
                  ADMIN_OFFICER_ROLES,
                  'ตั้งค่าสิทธิ์ Peer-Review ประจำกลุ่มงาน',
                  handleToggleApprovedPeerDomain
                )}
                onNotify={showToast}
              />
            )}

            {activeTab === 'assessment' && isAuthenticated && (
              <AssessmentSection
                role={activeRole}
                currentStudentId={activeStudentId}
                currentStudentName={activeStudentName}
                authenticatedDisplayName={authenticatedDisplayName}
                assignedCourseCodes={assignedCourseCodes}
                studentPhotos={studentPhotos}
                epas={epas}
                onUpdateEpaLevel={handleUpdateEpaLevel}
                exams={exams}
                evaluations={scopedEvaluations}
                onAddEvaluation={handleAddEvaluation}
                grades={courseGrades}
                gradingConfigs={gradingConfigs}
                onUpdateGradingConfig={runWithRbac(
                  ADMIN_OFFICER_ROLES,
                  'แก้ไขโครงสร้างแบบประเมินและเกณฑ์ตัดเกรด',
                  handleUpdateGradingConfig
                )}
                studentScores={scopedStudentScores}
                onUpdateStudentScore={runWithRbac(
                  ADMIN_OFFICER_ROLES,
                  'แก้ไขคะแนนหรือข้อมูลผลการเรียนนักศึกษา',
                  handleUpdateStudentScore
                )}
                facultySubmissions={scopedFacultySubmissions}
                onSubmitBatchForms={handleSubmitBatchForms}
                preceptorFeedbacks={preceptorFeedbacks}
                onAddPreceptorFeedback={handleAddPreceptorFeedback}
                gradeSignOffs={gradeSignOffs}
                onVerifyCourseGrades={handleVerifyCourseGrades}
                onChairSignCourseGrades={handleChairSignCourseGrades}
                onReopenCourseGrades={handleReopenCourseGrades}
                auditLogs={auditLogs}
                quotas={quotas}
                logbookEntries={logbookEntries}
                shifts={shifts}
                conferences={conferences}
                bedsideCheckIns={scopedBedsideCheckIns}
                leaveRequests={scopedLeaveRequests}
                cohortStudents={cohortStudents}
                advisingNotes={advisingNotes}
                onAddAdvisingNote={handleAddAdvisingNote}
                onUpdateAdvisingStatus={handleUpdateAdvisingStatus}
                onSendEarlyWarningAlert={handleSendEarlyWarningAlert}
                externalDeepLink={assessmentDeepLink}
                onOpenPaperQrScanner={() => setEvalQrScannerOpen(true)}
                onOpenVerifyCertificate={() => {
                  setVerifyModalCode(null);
                  setVerifyModalMode('issue');
                  setVerifyModalOpen(true);
                }}
                onNotify={showToast}
              />
            )}

            {activeTab === 'library' && (
              <LibraryResearchSection
                role={activeRole}
                isAuthenticated={isAuthenticated}
                currentUserName={currentActorName}
                defaultUserEmail={authUser?.email}
                notificationSettings={notificationSettings}
                cpgProtocols={cpgProtocols}
                researchProjects={researchProjects}
                onAddResearch={handleAddResearch}
                onUpdateResearchStatus={runWithRbac(
                  ADMIN_OFFICER_ROLES,
                  'เปลี่ยนสถานะโครงการวิจัย IRB',
                  handleUpdateResearchStatus
                )}
                welfareRequests={welfareRequests}
                onAddWelfareRequest={handleAddWelfareRequest}
                rooms={rooms}
                timeSlots={ROOM_TIME_SLOTS}
                roomBookings={roomBookings}
                equipmentCatalog={roomEquipment}
                onBookRoom={handleBookRoom}
                onCancelRoomBooking={handleCancelRoomBooking}
                onCheckInBooking={handleCheckInRoomBooking}
                onAutoReleaseNoShows={handleAutoReleaseRoomNoShows}
                onReviewRoomBooking={handleReviewRoomBooking}
                onRunRoomRemindersSweep={handleRunRoomRemindersSweep}
                onSendRoomStageReminder={handleSendRoomStageReminder}
                referenceMaterials={referenceMaterials}
                referenceCheckouts={referenceCheckouts}
                onCheckoutMaterial={handleCheckoutMaterial}
                onReturnMaterial={handleReturnMaterial}
                onRequireLogin={() => handleOpenAuthModal('login')}
              />
            )}

            {activeTab === 'custom_page' && (
              <CustomExternalPageView
                page={
                  customExternalPages.find(
                    (p) => p.id === activeCustomPageId || p.slug === activeCustomPageId
                  ) ?? null
                }
                allPages={customExternalPages}
                isAdmin={isAuthenticated && activeRole === 'admin'}
                onSelectPage={handleOpenCustomPage}
                onBackHome={() => {
                  setActiveTab('overview');
                  setHomeSubSection('all');
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onOpenAdminEditor={
                  isAuthenticated && activeRole === 'admin'
                    ? () => handleOpenAdminSection('institutional', 'externalMenuPages')
                    : undefined
                }
                onNotify={showToast}
              />
            )}

            {activeTab === 'admin' && isAuthenticated && (
              <AdminBackOfficeModal
                isOpen
                displayMode="page"
                onBackToPublic={() => {
                  setActiveTab('overview');
                  setHomeSubSection('all');
                  setAdminInitialTarget(null);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                onClose={() => {
                  setActiveTab('overview');
                  setAdminInitialTarget(null);
                }}
                onLogout={() => void handleLogout()}
                role={activeRole}
                currentUserName={currentActorName}
                initialTarget={adminInitialTarget}
                siteBranding={siteBranding}
                onSaveSiteBranding={runAdminOnly(
                  'ปรับแต่งเทมเพลต ชื่อเว็บ โลโก้ และไอคอนเว็บบราว์เซอร์',
                  (next: SiteBrandingConfig) => setSiteBranding(sanitizeSiteBrandingConfig(next))
                )}
                entryPromoPopup={entryPromoPopup}
                onSaveEntryPromoPopup={runAdminOnly(
                  'ปรับแต่ง Popup ประชาสัมพันธ์ก่อนเข้าหน้าแรก (วีดีโอ · รูปภาพ · ข้อความ)',
                  (next: EntryPromoPopupConfig) =>
                    setEntryPromoPopup(sanitizeEntryPromoPopupConfig(next))
                )}
                onPreviewEntryPromoPopup={(previewCfg) => setPreviewPromoConfig(previewCfg)}
                customExternalPages={customExternalPages}
                onSaveCustomExternalPages={runAdminOnly(
                  'จัดการหน้าเว็บจากลิงก์ภายนอก',
                  (next: CustomExternalPage[]) =>
                    setCustomExternalPages(sanitizeCustomExternalPages(next))
                )}
                customNavMenus={customNavMenus}
                onSaveCustomNavMenus={runAdminOnly(
                  'จัดการเมนูเชื่อมโยงลิงก์ภายนอก',
                  (next: CustomNavMenuItem[]) =>
                    setCustomNavMenus(sanitizeCustomNavMenus(next))
                )}
                onPreviewCustomPage={handleOpenCustomPage}
                orgProfile={orgProfile}
                onSaveOrgProfile={runAdminOnly(
                  'แก้ไขภาพหน้าปก ประวัติ วิสัยทัศน์ พันธกิจ อัตลักษณ์ และค่านิยมองค์กร',
                  setOrgProfile
                )}
                historyMilestones={historyMilestones}
                onSaveHistoryMilestones={runAdminOnly('แก้ไขไทม์ไลน์ประวัติความเป็นมาหน่วยงาน', setHistoryMilestones)}
                executives={executives}
                onSaveExecutives={runAdminOnly('แก้ไขผังทำเนียบผู้บริหาร', setExecutives)}
                supportStaff={supportStaff}
                onSaveSupportStaff={runAdminOnly('แก้ไขรายชื่อเจ้าหน้าที่ศูนย์แพทยฯ', setSupportStaff)}
                activityEvents={activityEvents}
                onSaveActivityEvents={runAdminOnly('แก้ไขปฏิทินกิจกรรมหน่วยงาน', setActivityEvents)}
                activityGallery={activityGallery}
                onSaveActivityGallery={runAdminOnly('แก้ไขคลังภาพกิจกรรม', setActivityGallery)}
                departments={departments}
                onSaveDepartments={runAdminOnly('แก้ไขข้อมูลรายวิชา/กลุ่มงาน', setDepartments)}
                gradingConfigs={gradingConfigs}
                onSaveGradingConfigs={runAdminOnly('แก้ไขโครงสร้างแบบประเมินและเกณฑ์ตัดเกรด', setGradingConfigs)}
                exams={exams}
                onSaveExams={runAdminOnly('แก้ไขตารางสอบ OSCE', setExams)}
                evaluations={evaluations}
                onSaveEvaluations={runAdminOnly('แก้ไขผลประเมิน OSCE/Mini-CEX', setEvaluations)}
                studentScores={studentScores}
                onSaveStudentScores={runAdminOnly('แก้ไขคะแนนรายบุคคลนักศึกษา', setStudentScores)}
                epas={epas}
                onSaveEpas={runAdminOnly('แก้ไขข้อมูลสมรรถนะ EPA', setEpas)}
                courseGrades={courseGrades}
                onSaveCourseGrades={runAdminOnly('แก้ไขผลเกรดรายวิชา', setCourseGrades)}
                conferences={conferences}
                onSaveConferences={runAdminOnly('แก้ไขปฏิทินประชุมวิชาการ', setConferences)}
                announcements={announcements}
                onSaveAnnouncements={runAdminOnly('แก้ไขประกาศศูนย์แพทยฯ', setAnnouncements)}
                shifts={shifts}
                onSaveShifts={runAdminOnly('แก้ไขตารางเวรและการจองเวร', setShifts)}
                leaveRequests={leaveRequests}
                onSaveLeaveRequests={runAdminOnly('แก้ไขใบลาปฏิบัติงาน', setLeaveRequests)}
                roomBookings={roomBookings}
                onSaveRoomBookings={runAdminOnly('แก้ไขรายการจองห้องประชุม', setRoomBookings)}
                rooms={rooms}
                onSaveRooms={runAdminOnly('แก้ไขข้อมูลห้องเรียนและห้องประชุม', setRooms)}
                roomEquipment={roomEquipment}
                onSaveRoomEquipment={runAdminOnly('แก้ไขรายการอุปกรณ์โสตฯ ห้องประชุม', setRoomEquipment)}
                pdpaRequests={pdpaRequests}
                onResolvePdpaRequest={handleResolvePdpaRequest}
                quotas={quotas}
                onSaveQuotas={runAdminOnly('แก้ไขเกณฑ์หัตถการบังคับ', setQuotas)}
                clinicalSkills={clinicalSkills}
                onSaveClinicalSkills={runAdminOnly('แก้ไขรายการทักษะคลินิก', setClinicalSkills)}
                logbookEntries={logbookEntries}
                onSaveLogbookEntries={runAdminOnly('แก้ไขข้อมูล E-Logbook', setLogbookEntries)}
                cpgProtocols={cpgProtocols}
                onSaveCpgProtocols={runAdminOnly('แก้ไขแนวทางเวชปฏิบัติ CPG', setCpgProtocols)}
                referenceMaterials={referenceMaterials}
                onSaveReferenceMaterials={runAdminOnly('แก้ไขรายการสื่อห้องสมุด', setReferenceMaterials)}
                researchProjects={researchProjects}
                onSaveResearchProjects={runAdminOnly('แก้ไขโครงการวิจัย IRB', setResearchProjects)}
                welfareRequests={welfareRequests}
                onSaveWelfareRequests={runAdminOnly('แก้ไขคำร้องสวัสดิการ', setWelfareRequests)}
                preceptorFeedbacks={preceptorFeedbacks}
                onSavePreceptorFeedbacks={runAdminOnly('แก้ไขผลประเมินอาจารย์', setPreceptorFeedbacks)}
                bedsideCheckIns={bedsideCheckIns}
                onSaveBedsideCheckIns={runAdminOnly('แก้ไขบันทึก Bedside Check-In', setBedsideCheckIns)}
                customQrStations={customQrStations}
                onSaveCustomQrStations={runAdminOnly('แก้ไขสถานี QR Code', setCustomQrStations)}
                clinicalPersonnel={clinicalPersonnel}
                onSaveClinicalPersonnel={runAdminOnly('แก้ไขรายชื่อแพทย์ Intern / พี่เลี้ยง / ประจำบ้าน', setClinicalPersonnel)}
                cohortStudents={cohortStudents}
                onSaveCohortStudents={runAdminOnly('แก้ไขรายชื่อนักศึกษาแพทย์ชั้นคลินิก', setCohortStudents)}
                studentPhotos={studentPhotos}
                onSyncStudentPhoto={handleSyncStudentPhoto}
                authToken={authToken}
                authUser={authUser}
                onAuthenticated={handleAuthenticated}
                onUpdatedProfile={(updated) => {
                  setAuthUser(updated);
                  showToast('อัปเดตข้อมูลบัญชีผู้ใช้เรียบร้อยแล้ว');
                }}
                onCreateQrStation={handleCreateQrStation}
                onToggleQrStationActive={handleToggleQrStationActive}
                onDeleteQrStation={handleDeleteQrStation}
                onOpenScannerWithStation={(station) => {
                  setActiveTab('curriculum');
                  setExternalScanPayload(serializeFacultyStationQr(station));
                }}
                syncPayload={currentSyncPayload}
                onApplyPulledSheetsData={runWithRbac(
                  ADMIN_OFFICER_ROLES,
                  'นำเข้าข้อมูลจาก Google Sheets',
                  handleApplyPulledSheetsData
                )}
                firebaseCloudEmail={firebaseCloudEmail}
                onFirebaseGoogleConnect={() => void handleFirebaseGoogleConnect()}
                onFirebaseSyncNow={() => void handleFirebaseSyncNow()}
                onOpenAuthManage={() => handleOpenAuthModal('manage')}
                onOpenQrGenerator={() => handleOpenFacultyQrGenerator('ward')}
                onOpenSheetsSync={() => setSheetsSyncModalOpen(true)}
                publicDocuments={publicDocuments}
                onSavePublicDocuments={runAdminOnly('จัดการศูนย์รวมเอกสารราชการ', setPublicDocuments)}
                notificationSettings={notificationSettings}
                onSaveNotificationSettings={runAdminOnly(
                  'แก้ไขการตั้งค่าแจ้งเตือน LINE และ Email',
                  setNotificationSettings
                )}
                auditLogs={auditLogs}
                onRestoredServerSnapshot={handleApplyServerSnapshotState}
                onExportFullBackup={handleExportFullBackup}
                onImportFullBackup={handleImportFullBackup}
                onResetFactoryDefaults={handleResetFactoryDefaults}
                onNotify={showToast}
              />
            )}
          </div>
        )}
      </main>

      <Footer
        isAuthenticated={isAuthenticated}
        siteName={siteBranding.siteName}
        footerAddress={siteBranding.footerAddress}
        logoUrl={siteBranding.logoUrl}
        customNavMenus={customNavMenus}
        customExternalPages={customExternalPages}
        onSelectTab={handleSelectTab}
        onSelectHomeSubSection={handleSelectHomeSubSection}
        onOpenCustomPage={handleOpenCustomPage}
        onOpenPdpaCenter={() => setPdpaModalOpen(true)}
        onOpenDocumentVerify={() => {
          setVerifyModalCode(null);
          setVerifyModalMode(isAuthenticated ? 'issue' : 'verify');
          setVerifyModalOpen(true);
        }}
      />

      {isAuthenticated && (
        <LogbookModal
          isOpen={logbookModalOpen}
          onClose={() => {
            setLogbookModalOpen(false);
            setLogbookPrefill(null);
          }}
          onAddEntry={handleAddLogbookEntry}
          initialDepartment={logbookPrefill?.department}
          initialPreceptor={logbookPrefill?.preceptor}
          preceptorSuggestions={clinicalPersonnel}
        />
      )}

      <PersonnelDirectoryModal
        isOpen={personnelModalOpen}
        onClose={() => setPersonnelModalOpen(false)}
        role={activeRole}
        isAuthenticated={isAuthenticated}
        personnel={clinicalPersonnel}
        cohortStudents={cohortStudents}
        studentPhotos={studentPhotos}
        initialCategory={personnelModalCategory}
        initialYearFilter={personnelModalYear}
        onOpenAdminBackOffice={
          isAuthenticated && activeRole === 'admin'
            ? () => {
                setPersonnelModalOpen(false);
                setAdminInitialTarget(null);
                setActiveTab('admin');
                window.scrollTo({ top: 0, behavior: 'smooth' });
              }
            : undefined
        }
        onOpenCsvImport={
          isAuthenticated && activeRole === 'admin'
            ? () => {
                setPersonnelModalOpen(false);
                handleOpenAdminSection('system', 'csvImport');
              }
            : undefined
        }
        onOpenStudentPhotoDirectory={
          isAuthenticated && activeRole !== 'student'
            ? () => setDirectoryModalOpen(true)
            : undefined
        }
        onRequireLogin={() => handleOpenAuthModal('login')}
      />

      <RoleAccessGuard
        role={activeRole}
        isAuthenticated={isAuthenticated}
        allowedRoles={['admin', 'course_officer', 'faculty']}
      >
        <StudentDirectoryModal
          isOpen={directoryModalOpen}
          onClose={() => setDirectoryModalOpen(false)}
          role={activeRole}
          activeStudentId={activeStudentId}
          activeBadges={activeStudentBadges}
          cohortStudents={cohortStudents}
          studentScores={scopedStudentScores}
          studentPhotos={studentPhotos}
          onUploadStudentPhoto={runWithRbac(
            ADMIN_OFFICER_ROLES,
            'อัปโหลดรูปนักศึกษา',
            handleUploadStudentPhoto
          )}
          onRemoveStudentPhoto={runWithRbac(
            ADMIN_OFFICER_ROLES,
            'ลบรูปนักศึกษา',
            handleRemoveStudentPhoto
          )}
          onResetAllPhotos={runWithRbac(
            ADMIN_OFFICER_ROLES,
            'คืนค่ารูปถ่ายนักศึกษาทั้งหมด',
            handleResetAllPhotos
          )}
        />
      </RoleAccessGuard>

      {isAuthenticated && (
        <QuickSearchModal
          isOpen={quickSearchOpen}
          onClose={() => setQuickSearchOpen(false)}
          role={activeRole}
          studentPhotos={studentPhotos}
          departments={departments}
          cpgProtocols={cpgProtocols}
          exams={exams}
          onNavigateTab={setActiveTab}
          onOpenStudentDirectory={() => {
            if (activeRole !== 'student') setDirectoryModalOpen(true);
          }}
        />
      )}

      <AuthPortalModal
        isOpen={authModalOpen}
        initialTab={authModalTab}
        onClose={() => setAuthModalOpen(false)}
        authToken={authToken}
        authUser={authUser}
        siteShortName={siteBranding.siteShortName}
        logoUrl={siteBranding.logoUrl}
        studentPhotos={studentPhotos}
        onSyncStudentPhoto={handleSyncStudentPhoto}
        onAuthenticated={handleAuthenticated}
        onUpdatedProfile={(updated) => {
          setAuthUser(updated);
          showToast('อัปเดตข้อมูลบัญชีผู้ใช้เรียบร้อยแล้ว');
        }}
      />

      <RoleAccessGuard
        role={activeRole}
        isAuthenticated={isAuthenticated}
        allowedRoles={ADMIN_OFFICER_ROLES}
      >
        <GoogleSheetsSyncModal
          isOpen={sheetsSyncModalOpen}
          onClose={() => setSheetsSyncModalOpen(false)}
          actorName={currentActorName}
          currentPayload={currentSyncPayload}
          onApplyPulledData={runWithRbac(
            ADMIN_OFFICER_ROLES,
            'นำเข้าข้อมูลจาก Google Sheets',
            handleApplyPulledSheetsData
          )}
          onNotify={showToast}
        />
      </RoleAccessGuard>

      <RoleAccessGuard
        role={activeRole}
        isAuthenticated={isAuthenticated}
        allowedRoles={STAFF_QR_ROLES}
      >
        <FacultyQrGeneratorModal
          isOpen={qrGeneratorOpen}
          onClose={() => setQrGeneratorOpen(false)}
          role={activeRole}
          currentUserName={currentActorName}
          initialKind={qrGeneratorKind}
          departments={departments}
          quotas={quotas}
          clinicalSkills={clinicalSkills}
          customQrStations={customQrStations}
          onCreateQrStation={handleCreateQrStation}
          onToggleQrStationActive={handleToggleQrStationActive}
          onDeleteQrStation={handleDeleteQrStation}
          onOpenScannerWithStation={(station) => {
            setQrGeneratorOpen(false);
            setActiveTab('curriculum');
            setExternalScanPayload(serializeFacultyStationQr(station));
          }}
        />
      </RoleAccessGuard>

      <RoleAccessGuard
        role={activeRole}
        isAuthenticated={isAuthenticated}
        allowedRoles={ADMIN_ONLY_ROLES}
      >

        <CsvImportModal
          isOpen={csvImportPresetOpen !== null}
          onClose={() => setCsvImportPresetOpen(null)}
          initialPresetKey={csvImportPresetOpen ?? 'cohortStudents'}
          datasets={{
            cohortStudents: {
              currentItems: cohortStudents,
              onSave: (next) =>
                runAdminOnly('นำเข้า CSV รายชื่อนักศึกษาแพทย์', setCohortStudents)(
                  next as CohortStudentRecord[]
                ),
            },
            clinicalPersonnel: {
              currentItems: clinicalPersonnel,
              onSave: (next) =>
                runAdminOnly(
                  'นำเข้า CSV รายชื่ออาจารย์/แพทย์พี่เลี้ยง/Intern/ประจำบ้าน',
                  setClinicalPersonnel
                )(next as ClinicalPersonnelRecord[]),
            },
            supportStaff: {
              currentItems: supportStaff,
              onSave: (next) =>
                runAdminOnly('นำเข้า CSV รายชื่อเจ้าหน้าที่', setSupportStaff)(
                  next as SupportStaffRecord[]
                ),
            },
            executives: {
              currentItems: executives,
              onSave: (next) =>
                runAdminOnly('นำเข้า CSV ทำเนียบผู้บริหาร', setExecutives)(
                  next as ExecutiveLeaderRecord[]
                ),
            },
            shifts: {
              currentItems: shifts,
              onSave: (next) =>
                runAdminOnly('นำเข้า CSV ตารางเวรปฏิบัติงาน', setShifts)(next as DutyShift[]),
            },
            departments: {
              currentItems: departments,
              onSave: (next) =>
                runAdminOnly('นำเข้า CSV รายวิชาและกลุ่มงาน', setDepartments)(
                  next as ClinicalDepartment[]
                ),
            },
            activityEvents: {
              currentItems: activityEvents,
              onSave: (next) =>
                runAdminOnly('นำเข้า CSV ปฏิทินกิจกรรม', setActivityEvents)(
                  next as ActivityCalendarEvent[]
                ),
            },
            announcements: {
              currentItems: announcements,
              onSave: (next) =>
                runAdminOnly('นำเข้า CSV ข่าวประชาสัมพันธ์', setAnnouncements)(
                  next as Announcement[]
                ),
            },
            exams: {
              currentItems: exams,
              onSave: (next) =>
                runAdminOnly('นำเข้า CSV ตารางสอบ', setExams)(next as OsceExam[]),
            },
            rooms: {
              currentItems: rooms,
              onSave: (next) =>
                runAdminOnly('นำเข้า CSV ห้องเรียนและห้องประชุม', setRooms)(
                  next as RoomResource[]
                ),
            },
            referenceMaterials: {
              currentItems: referenceMaterials,
              onSave: (next) =>
                runAdminOnly('นำเข้า CSV ตำราและสื่อการเรียนคลินิก', setReferenceMaterials)(
                  next as ClinicalReferenceMaterial[]
                ),
            },
          }}
          onNotify={showToast}
        />
      </RoleAccessGuard>

      <MobileBottomNav
        activeTab={activeTab}
        isAuthenticated={isAuthenticated}
        onSelectTab={handleSelectTab}
      />

      <PdpaConsentModal
        isOpen={pdpaModalOpen}
        onClose={() => setPdpaModalOpen(false)}
        existingConsent={pdpaConsent}
        displayName={authenticatedDisplayName}
        role={authUser ? authUser.role : 'visitor'}
        isAuthenticated={isAuthenticated}
        currentUsername={authUser?.username}
        auditLogs={auditLogs}
        pdpaRequests={pdpaRequests}
        onSaveConsent={handleSavePdpaConsent}
        onSubmitPdpaRequest={handleSubmitPdpaRequest}
      />

      {!pdpaConsent && !pdpaNoticeDismissed && (
        <aside
          aria-label="ประกาศคุ้มครองข้อมูลส่วนบุคคล PDPA"
          className="fixed bottom-20 lg:bottom-4 left-4 right-4 sm:right-auto sm:max-w-lg z-40 rounded-xl bg-white/95 backdrop-blur-md border border-amber-300/60 shadow-[0_14px_30px_-8px_rgba(3,44,34,0.28)] px-4 py-3 flex flex-col sm:flex-row sm:items-center gap-3"
        >
          <div className="min-w-0 flex-1 text-xs text-slate-600 leading-relaxed">
            <span className="font-semibold med-text-deep">คุ้มครองข้อมูลส่วนบุคคล (PDPA):</span>{' '}
            พอร์ทัลแยกสิทธิ์ข้อมูลสาธารณะและข้อมูลการศึกษาอย่างเคร่งครัด
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setPdpaModalOpen(true)}
              className="px-2.5 py-1.5 rounded-lg border med-soft-divider text-[11px] font-medium med-text-primary hover:bg-slate-50 cursor-pointer"
            >
              อ่าน/ตั้งค่า PDPA
            </button>
            <button
              type="button"
              onClick={() =>
                handleSavePdpaConsent({
                  policyVersion: PDPA_POLICY_VERSION,
                  analyticsAccepted: true,
                  clinicalDataAccepted: true,
                  consentedAtIso: new Date().toISOString(),
                  displayName: authenticatedDisplayName ?? 'ผู้เยี่ยมชมระบบทั่วไป',
                  role: authUser ? authUser.role : 'visitor',
                })
              }
              className="px-3 py-1.5 rounded-lg med-btn-primary text-[11px] font-semibold cursor-pointer"
            >
              รับทราบ
            </button>
            <button
              type="button"
              onClick={() => setPdpaNoticeDismissed(true)}
              aria-label="ปิดแถบแจ้งเตือน PDPA ชั่วคราว"
              className="px-1.5 py-1 text-xs text-slate-400 hover:text-slate-700 cursor-pointer"
            >
              ×
            </button>
          </div>
        </aside>
      )}

      <DocumentVerifyModal
        isOpen={verifyModalOpen}
        onClose={() => {
          setVerifyModalOpen(false);
          setVerifyModalCode(null);
        }}
        initialCode={verifyModalCode}
        initialMode={verifyModalMode}
        isAuthenticated={isAuthenticated}
        role={activeRole}
        authToken={authToken}
        currentStudentId={activeStudentId}
        currentStudentName={activeStudentName}
        cohortStudents={cohortStudents}
        logbookEntries={logbookEntries}
        quotas={quotas}
        studentScores={scopedStudentScores}
        gradingConfigs={gradingConfigs}
        siteShortName={siteBranding.siteShortName}
        onNotify={showToast}
      />

      {isAuthenticated && (
        <WardQrScannerModal
          isOpen={evalQrScannerOpen}
          onClose={() => setEvalQrScannerOpen(false)}
          role={activeRole}
          currentStudentName={activeStudentName}
          shifts={shifts}
          customQrStations={customQrStations}
          onOpenEvaluationFormQr={(payload: EvaluationFormQrPayload) => {
            const yr = payload.yearLevel;
            setAssessmentDeepLink({
              subtab: 'forms',
              course: payload.courseCode,
              form: payload.formId,
              year:
                yr === '4' || yr === '5' || yr === '6'
                  ? (yr as AcademicYearLevel)
                  : undefined,
              group: payload.group,
              ward: payload.ward,
              studentId: payload.studentId,
              nonce: Date.now(),
            });
            setActiveTab('assessment');
            showToast(
              `เปิดแบบประเมิน ${payload.courseCode} (${payload.formId}) จาก QR Code แล้ว`
            );
          }}
          onRecordQrCheckIn={handleQrCheckIn}
          onRecordBedsideCheckIn={handleBedsideQrCheckIn}
          onRecordProcedureCheckIn={handleProcedureQrCheckIn}
          onSaveBedsideReflection={handleSaveBedsideReflection}
        />
      )}

      <IdleAutoLockOverlay
        isLocked={isScreenLocked}
        lockReason={lockReason}
        timeoutMinutes={idleTimeoutMinutes}
        authUser={authUser}
        siteName={siteBranding.siteName}
        onUnlock={() => {
          setIsScreenLocked(false);
          showToast('ยืนยันตัวตนและปลดล็อกหน้าจอสำเร็จ');
        }}
        onLogout={() => {
          setIsScreenLocked(false);
          void handleLogout();
        }}
      />

      <EntryPromoPopupModal
        isOpen={Boolean(previewPromoConfig) || (() => {
          if (verifyModalOpen || isScreenLocked || activeTab === 'admin') return false;
          if (!entryPromoPopup.enabled || entryPromoDismissedInMount) return false;
          try {
            if (entryPromoPopup.displayFrequency === 'once_per_session') {
              if (sessionStorage.getItem(PROMO_SESSION_SEEN_KEY) === '1') return false;
            }
            if (entryPromoPopup.displayFrequency === 'once_per_day') {
              if (localStorage.getItem(PROMO_DAY_SEEN_KEY) === getBangkokTodayIso()) return false;
            }
          } catch {
            // ignore storage errors
          }
          return true;
        })()}
        config={previewPromoConfig ?? entryPromoPopup}
        siteName={siteBranding.siteName}
        logoUrl={siteBranding.logoUrl}
        isPreview={Boolean(previewPromoConfig)}
        onDismiss={(suppressToday) => {
          if (previewPromoConfig) {
            setPreviewPromoConfig(null);
            return;
          }
          setEntryPromoDismissedInMount(true);
          try {
            sessionStorage.setItem(PROMO_SESSION_SEEN_KEY, '1');
            if (suppressToday || entryPromoPopup.displayFrequency === 'once_per_day') {
              localStorage.setItem(PROMO_DAY_SEEN_KEY, getBangkokTodayIso());
            }
          } catch {
            // ignore storage errors
          }
        }}
        onActionNavigate={(tab, sub) => {
          setActiveTab(tab);
          if (tab === 'overview' && sub) {
            setHomeSubSection(sub);
          }
        }}
      />

      <OfflineBanner />

      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-20 lg:bottom-5 right-4 lg:right-5 z-50 max-w-[calc(100vw-2rem)] med-bg-deep text-white text-sm font-medium px-4 py-3 rounded-xl shadow-[0_14px_30px_-8px_rgba(3,44,34,0.6)] border border-amber-300/45 animate-med-fade-up"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
