import { useEffect, useRef, useState } from 'react';
import {
  Camera,
  Check,
  ChevronDown,
  Cloud,
  Database,
  FileSpreadsheet,
  KeyRound,
  Lock,
  LogIn,
  LogOut,
  Search,
  Settings2,
  Shield,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import {
  ActiveTab,
  AuthUserProfile,
  NotificationChannelSettings,
  PortalNotificationItem,
  StudentPhotoMap,
  UserRole,
} from '../types/medicalSchool';
import { ROLE_PERMISSION_PROFILES } from '../data/initialMedicalData';
import { NotificationCenterPopover } from './NotificationCenterPopover';
import { PWAInstallButton } from './PWAInstallButton';
import { ADMIN_OFFICER_ROLES, hasRoleAccess } from './RoleAccessGuard';
import { StudentAvatar } from './StudentAvatar';

interface WorkspaceBarProps {
  role: UserRole;
  isAuthenticated: boolean;
  pendingCount: number;
  currentStudentId: string;
  currentStudentName?: string;
  authUser: AuthUserProfile | null;
  onOpenAuthModal: (tab: 'login' | 'manage' | 'password' | 'forgot') => void;
  onLogout: () => void;
  studentPhotos: StudentPhotoMap;
  onOpenStudentDirectory: () => void;
  onOpenQuickSearch: () => void;
  onOpenSheetsSync: () => void;
  onOpenAdminBackOffice?: () => void;
  authToken?: string | null;
  serverSyncMode?: 'server' | 'local';
  notifications?: PortalNotificationItem[];
  onMarkNotificationRead?: (id: string) => void;
  onMarkAllNotificationsRead?: () => void;
  onNavigateTab?: (tab: ActiveTab) => void;
  notificationSettings?: NotificationChannelSettings;
  onSaveNotificationSettings?: (next: NotificationChannelSettings) => void;
  onNotify?: (msg: string) => void;
  firebaseCloudEmail?: string | null;
  onFirebaseGoogleConnect?: () => void;
  onFirebaseSyncNow?: () => void;
  idleTimeoutMinutes?: number;
  onChangeIdleTimeout?: (minutes: number) => void;
  onLockScreen?: () => void;
}

export function WorkspaceBar({
  role,
  isAuthenticated,
  pendingCount,
  currentStudentId,
  currentStudentName,
  authUser,
  onOpenAuthModal,
  onLogout,
  studentPhotos,
  onOpenStudentDirectory,
  onOpenQuickSearch,
  onOpenSheetsSync,
  onOpenAdminBackOffice,
  authToken = null,
  serverSyncMode = 'local',
  notifications = [],
  onMarkNotificationRead,
  onMarkAllNotificationsRead,
  onNavigateTab,
  notificationSettings,
  onSaveNotificationSettings,
  onNotify,
  firebaseCloudEmail = null,
  onFirebaseGoogleConnect,
  onFirebaseSyncNow,
  idleTimeoutMinutes = 10,
  onChangeIdleTimeout,
  onLockScreen,
}: WorkspaceBarProps) {
  const [showMatrix, setShowMatrix] = useState(false);
  const [manageMenuOpen, setManageMenuOpen] = useState(false);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const manageMenuRef = useRef<HTMLDivElement | null>(null);
  const accountMenuRef = useRef<HTMLDivElement | null>(null);

  const profile = ROLE_PERMISSION_PROFILES[role];
  const displayName = authUser ? authUser.displayName : profile.displayName;
  const affiliation = authUser ? authUser.affiliation : profile.affiliation;
  const isBackOfficeManager = hasRoleAccess(role, isAuthenticated, ADMIN_OFFICER_ROLES);
  const isStrictAdmin = isAuthenticated && role === 'admin';
  const canSyncSheets = hasRoleAccess(role, isAuthenticated, ADMIN_OFFICER_ROLES);
  const hasManagementTools = isAuthenticated && role !== 'student';

  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (manageMenuRef.current && !manageMenuRef.current.contains(target)) {
        setManageMenuOpen(false);
      }
      if (accountMenuRef.current && !accountMenuRef.current.contains(target)) {
        setAccountMenuOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setManageMenuOpen(false);
        setAccountMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, []);

  return (
    <div className="bg-white/95 backdrop-blur-md border-b med-border-soft relative z-30">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-1.5 flex flex-col gap-1.5">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-2">
          {isAuthenticated && authUser ? (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
              <StudentAvatar
                photoUrl={authUser.photoUrl}
                studentId={authUser.studentId ?? (role === 'student' ? currentStudentId : undefined)}
                studentName={role === 'student' ? (currentStudentName ?? displayName) : displayName}
                studentPhotos={studentPhotos}
                size="xs"
              />
              <span className="inline-flex items-center gap-1 font-semibold med-text-primary">
                <Shield className="w-3.5 h-3.5 med-text-accent" aria-hidden="true" />
                สิทธิ์ {profile.level}
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="font-semibold text-slate-900 truncate max-w-[200px] sm:max-w-none">{displayName}</span>
              <span className="font-mono text-[11px] med-text-accent">
                @{authUser.username}
              </span>
              <span aria-hidden="true" className="text-slate-300 hidden md:inline">·</span>
              <span className="hidden md:inline text-[11px] text-slate-500 truncate max-w-[220px]">
                {authUser.positionTitle ? `${authUser.positionTitle} · ${affiliation}` : affiliation}
              </span>
              {authUser.role === 'course_officer' &&
                authUser.assignedCourseCodes &&
                authUser.assignedCourseCodes.length > 0 && (
                  <>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="font-mono text-[11px] font-medium med-text-primary">
                      {authUser.assignedCourseCodes.join(', ')}
                    </span>
                  </>
                )}
              {(role === 'faculty' || role === 'course_officer') && pendingCount > 0 && (
                <>
                  <span aria-hidden="true" className="text-slate-300">·</span>
                  <span className="text-amber-700 font-medium tabular-nums text-[11px]">
                    รอตรวจ {pendingCount}
                  </span>
                </>
              )}
              <span aria-hidden="true" className="text-slate-300">·</span>
              <span className="inline-flex items-center gap-1 text-[11px] text-slate-500">
                <Cloud className={`w-3.5 h-3.5 ${firebaseCloudEmail ? 'text-emerald-600' : 'med-text-accent'}`} aria-hidden="true" />
                {firebaseCloudEmail
                  ? 'Cloud Firestore'
                  : serverSyncMode === 'server'
                    ? 'ฐานข้อมูลกลาง'
                    : 'บันทึกในเครื่อง'}
              </span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-600">
              <span className="inline-flex items-center gap-1 font-semibold med-text-primary">
                <Lock className="w-3.5 h-3.5 med-text-accent" aria-hidden="true" />
                เข้าชมสาธารณะ (หน้าหลัก · หลักสูตรและเวร · คลังความรู้)
              </span>
              <span aria-hidden="true" className="text-slate-300 hidden md:inline">·</span>
              <span className="hidden md:inline text-[11px] text-slate-500">
                E-Logbook, แบบประเมิน และข้อมูล PDPA สงวนสิทธิ์เฉพาะสมาชิก
              </span>
              <span aria-hidden="true" className="text-slate-300">·</span>
              <button
                type="button"
                onClick={() => setShowMatrix((prev) => !prev)}
                className="text-[11px] font-medium med-text-primary hover:underline cursor-pointer"
              >
                {showMatrix ? 'ซ่อนตารางสิทธิ์' : 'ดูระดับสิทธิ์'}
              </button>
            </div>
          )}

          {/* Categorized Action Groups */}
          <div className="flex flex-wrap items-center gap-1.5 self-start lg:self-auto">
            {isAuthenticated && authUser ? (
              <>
                {/* Group 1: Search & Notifications */}
                <div className="flex items-center gap-1.5">
                  {notificationSettings &&
                    onMarkNotificationRead &&
                    onMarkAllNotificationsRead &&
                    onNavigateTab &&
                    onSaveNotificationSettings &&
                    onNotify && (
                      <NotificationCenterPopover
                        role={role}
                        authToken={authToken}
                        notifications={notifications}
                        onMarkRead={onMarkNotificationRead}
                        onMarkAllRead={onMarkAllNotificationsRead}
                        onNavigateTab={onNavigateTab}
                        settings={notificationSettings}
                        onSaveSettings={onSaveNotificationSettings}
                        onNotify={onNotify}
                      />
                    )}

                  <button
                    type="button"
                    onClick={onOpenQuickSearch}
                    className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[34px] text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200/80 border border-slate-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Search className="w-3.5 h-3.5 text-slate-500" aria-hidden="true" />
                    <span>ค้นหาด่วน</span>
                  </button>
                </div>

                {/* Direct 1-Click All-in-One Admin Console Button */}
                {isStrictAdmin && onOpenAdminBackOffice && (
                  <button
                    type="button"
                    onClick={onOpenAdminBackOffice}
                    className="inline-flex items-center gap-1.5 px-3 py-1 min-h-[34px] text-xs font-semibold med-cta-primary rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
                  >
                    <Database className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>จัดการแอดมิน (หน้าเดียว)</span>
                  </button>
                )}

                {/* Group 2: Categorized Staff / Admin Management Dropdown */}
                {hasManagementTools && (
                  <div className="relative" ref={manageMenuRef}>
                    <button
                      type="button"
                      onClick={() => {
                        setManageMenuOpen((prev) => !prev);
                        setAccountMenuOpen(false);
                      }}
                      aria-expanded={manageMenuOpen}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 min-h-[34px] text-xs font-semibold med-btn-primary rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
                    >
                      <Settings2 className="w-3.5 h-3.5 med-text-accent-soft" aria-hidden="true" />
                      <span>จัดการระบบและบุคลากร</span>
                      <ChevronDown
                        className={`w-3.5 h-3.5 transition-transform ${
                          manageMenuOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    {manageMenuOpen && (
                      <div className="absolute right-0 mt-2 w-72 bg-white rounded-xl border med-border-soft shadow-xl py-2 z-50 animate-med-fade-up">
                        <div className="px-3.5 py-1.5 text-[11px] font-semibold text-slate-400">
                          หมวดบุคลากรและรูปถ่าย
                        </div>
                        <button
                          type="button"
                          onClick={() => {
                            setManageMenuOpen(false);
                            onOpenStudentDirectory();
                          }}
                          className="w-full px-3.5 py-2.5 text-left text-xs font-medium text-slate-700 med-hover-soft med-hover-text-primary flex items-center gap-2.5 cursor-pointer"
                        >
                          {isBackOfficeManager ? (
                            <Camera className="w-4 h-4 med-text-accent shrink-0" aria-hidden="true" />
                          ) : (
                            <Users className="w-4 h-4 med-text-accent shrink-0" aria-hidden="true" />
                          )}
                          <span>
                            {isBackOfficeManager
                              ? 'ทำเนียบนักศึกษาและอัปโหลดรูป'
                              : 'ดูทำเนียบนักศึกษาทั้งหมด'}
                          </span>
                        </button>

                        {isBackOfficeManager && (
                          <button
                            type="button"
                            onClick={() => {
                              setManageMenuOpen(false);
                              onOpenAuthModal('manage');
                            }}
                            className="w-full px-3.5 py-2.5 text-left text-xs font-medium text-slate-700 med-hover-soft med-hover-text-primary flex items-center gap-2.5 cursor-pointer"
                          >
                            <UserCog className="w-4 h-4 med-text-accent shrink-0" aria-hidden="true" />
                            <span>จัดการบัญชีสมาชิก (CRUD)</span>
                          </button>
                        )}

                        {(canSyncSheets || (isStrictAdmin && onOpenAdminBackOffice)) && (
                          <>
                            <div className="my-1.5 border-t border-slate-100" />
                            <div className="px-3.5 py-1.5 text-[11px] font-semibold text-slate-400">
                              หมวดฐานข้อมูลและหลังบ้าน
                            </div>
                          </>
                        )}

                        {canSyncSheets && (
                          <button
                            type="button"
                            onClick={() => {
                              setManageMenuOpen(false);
                              onOpenSheetsSync();
                            }}
                            className="w-full px-3.5 py-2.5 text-left text-xs font-medium text-slate-700 med-hover-soft med-hover-text-primary flex items-center gap-2.5 cursor-pointer"
                          >
                            <FileSpreadsheet className="w-4 h-4 med-text-accent shrink-0" aria-hidden="true" />
                            <span>ซิงค์ข้อมูล Google Sheets</span>
                          </button>
                        )}

                        {isStrictAdmin && (onFirebaseGoogleConnect || onFirebaseSyncNow) && (
                          <button
                            type="button"
                            onClick={() => {
                              setManageMenuOpen(false);
                              if (firebaseCloudEmail) {
                                onFirebaseSyncNow?.();
                              } else {
                                onFirebaseGoogleConnect?.();
                              }
                            }}
                            className="w-full px-3.5 py-2.5 text-left text-xs font-medium text-slate-700 med-hover-soft med-hover-text-primary flex items-center gap-2.5 cursor-pointer"
                          >
                            <Cloud className="w-4 h-4 text-emerald-600 shrink-0" aria-hidden="true" />
                            <span>
                              {firebaseCloudEmail
                                ? 'ซิงค์ขึ้น Cloud Firestore ทันที'
                                : 'เชื่อมต่อ Google Cloud Firestore (Admin)'}
                            </span>
                          </button>
                        )}

                        {isStrictAdmin && onOpenAdminBackOffice && (
                          <button
                            type="button"
                            onClick={() => {
                              setManageMenuOpen(false);
                              onOpenAdminBackOffice();
                            }}
                            className="w-full px-3.5 py-2.5 text-left text-xs font-semibold med-text-deep med-hover-soft flex items-center gap-2.5 cursor-pointer"
                          >
                            <Database className="w-4 h-4 med-text-primary shrink-0" aria-hidden="true" />
                            <span>ระบบหลังบ้านทั้งหมด (Admin)</span>
                          </button>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {/* Group 3: App Install & User Account Dropdown */}
                <PWAInstallButton />

                <div className="relative" ref={accountMenuRef}>
                  <button
                    type="button"
                    onClick={() => {
                      setAccountMenuOpen((prev) => !prev);
                      setManageMenuOpen(false);
                    }}
                    aria-expanded={accountMenuOpen}
                    className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[34px] text-xs font-medium text-slate-700 bg-white hover:bg-slate-50 border border-slate-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Shield className="w-3.5 h-3.5 med-text-primary" aria-hidden="true" />
                    <span>บัญชีและสิทธิ์</span>
                    <ChevronDown
                      className={`w-3.5 h-3.5 text-slate-500 transition-transform ${
                        accountMenuOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  {accountMenuOpen && (
                    <div className="absolute right-0 mt-2 w-60 bg-white rounded-xl border med-border-soft shadow-xl py-2 z-50 animate-med-fade-up">
                      <div className="px-3.5 py-2 border-b border-slate-100">
                        <div className="text-xs font-semibold text-slate-900 truncate">
                          {displayName}
                        </div>
                        <div className="text-[11px] font-mono med-text-accent truncate">
                          @{authUser.username} · {profile.title}
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          setShowMatrix((prev) => !prev);
                        }}
                        className="w-full px-3.5 py-2.5 text-left text-xs font-medium text-slate-700 med-hover-soft med-hover-text-primary flex items-center gap-2.5 cursor-pointer"
                      >
                        <Shield className="w-4 h-4 med-text-accent shrink-0" aria-hidden="true" />
                        <span>{showMatrix ? 'ซ่อนตารางระดับสิทธิ์' : 'ดูตารางระดับสิทธิ์ (RBAC)'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          onOpenAuthModal('password');
                        }}
                        className="w-full px-3.5 py-2.5 text-left text-xs font-medium text-slate-700 med-hover-soft med-hover-text-primary flex items-center gap-2.5 cursor-pointer"
                      >
                        <KeyRound className="w-4 h-4 text-slate-500 shrink-0" aria-hidden="true" />
                        <span>เปลี่ยนรหัสผ่าน</span>
                      </button>

                      {onChangeIdleTimeout && (
                        <div className="px-3.5 py-2 border-t border-slate-100 space-y-1.5">
                          <div className="text-[11px] font-medium text-slate-500">
                            ล็อกหน้าจออัตโนมัติ (Ward Security)
                          </div>
                          <div className="grid grid-cols-4 gap-1">
                            {[5, 10, 15, 0].map((mins) => (
                              <button
                                key={mins}
                                type="button"
                                onClick={() => onChangeIdleTimeout(mins)}
                                className={`py-1 text-[11px] font-medium rounded border cursor-pointer ${
                                  idleTimeoutMinutes === mins
                                    ? 'med-bg-primary med-border-primary text-white'
                                    : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                                }`}
                              >
                                {mins === 0 ? 'ปิด' : `${mins}น.`}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {onLockScreen && (
                        <button
                          type="button"
                          onClick={() => {
                            setAccountMenuOpen(false);
                            onLockScreen();
                          }}
                          className="w-full px-3.5 py-2.5 text-left text-xs font-medium med-text-primary med-hover-soft flex items-center gap-2.5 cursor-pointer"
                        >
                          <Lock className="w-4 h-4 med-text-accent shrink-0" aria-hidden="true" />
                          <span>ล็อกหน้าจอชั่วคราวทันที</span>
                        </button>
                      )}

                      <div className="my-1 border-t border-slate-100" />

                      <button
                        type="button"
                        onClick={() => {
                          setAccountMenuOpen(false);
                          onLogout();
                        }}
                        className="w-full px-3.5 py-2.5 text-left text-xs font-medium text-rose-700 hover:bg-rose-50 flex items-center gap-2.5 cursor-pointer"
                      >
                        <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                        <span>ออกจากระบบ</span>
                      </button>
                    </div>
                  )}
                </div>

                <button
                  type="button"
                  onClick={onLogout}
                  className="inline-flex items-center gap-1.5 px-3 py-1 min-h-[34px] text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-300 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer shadow-xs"
                >
                  <LogOut className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>ออกจากระบบ</span>
                </button>
              </>
            ) : (
              <>
                <PWAInstallButton />
                <button
                  type="button"
                  onClick={() => onOpenAuthModal('login')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold med-btn-primary rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>เข้าสู่ระบบ (Username/Password)</span>
                </button>
              </>
            )}
          </div>
        </div>
      </div>

      {showMatrix && (
        <div className="border-t border-slate-200 bg-white">
          <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-4 space-y-3">
            <div className="flex items-center justify-between">
              <div className="text-xs font-semibold text-slate-900">
                ตารางกำหนดระดับการเข้าถึงข้อมูลและสิทธิ์การใช้งาน (Role-Based Access Control)
              </div>
              <button
                type="button"
                onClick={() => setShowMatrix(false)}
                className="text-slate-500 hover:text-slate-900 cursor-pointer"
                aria-label="ปิดตารางสิทธิ์"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-4 font-medium">สิทธิ์การเข้าถึงข้อมูล</th>
                    <th className="py-2 px-3 text-center font-medium">ระดับ 1: นักศึกษาแพทย์</th>
                    <th className="py-2 px-3 text-center font-medium">ระดับ 2: อาจารย์แพทย์</th>
                    <th className="py-2 px-3 text-center font-medium">ระดับ 3A: นักวิชาการรายวิชา</th>
                    <th className="py-2 px-3 text-center font-medium">ระดับ 3B: แอดมิน/ประธานฯ</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {(
                    [
                      { label: 'ดูคะแนนและผลประเมินของตนเอง / บันทึก E-Logbook', key: 'canViewOwnScores' },
                      { label: 'ดูคะแนนรายบุคคลของนักศึกษาทั้งรุ่น (Cohort)', key: 'canViewCohortScores' },
                      { label: 'กรอกแบบประเมินอาจารย์ (Form A, B, C, E, Well Baby)', key: 'canSubmitFacultyForms' },
                      { label: 'ตรวจรับรอง E-Logbook และอนุมัติแลกเวร / ใบลา', key: 'canApproveLogbook' },
                      { label: 'ติ๊กเลือกแบบประเมิน/หัวข้อรายข้อ และตั้งค่า Ward รายวิชา', key: 'canManageCourseBlueprints' },
                      { label: 'กำหนดสัดส่วน % รายวิชา และคำนวณตัดเกรด MPL', key: 'canConfigureGradingAndMpl' },
                      { label: 'เพิ่ม/แก้ไข/ลบ สมาชิก และออก Username / Password (CRUD)', key: 'canManageAccounts' },
                    ] as const
                  ).map((row) => (
                    <tr key={row.key}>
                      <td className="py-2 pr-4 text-slate-700">{row.label}</td>
                      {(['student', 'faculty', 'course_officer', 'admin'] as const).map((r) => {
                        const allowed = ROLE_PERMISSION_PROFILES[r][row.key];
                        return (
                          <td key={r} className="py-2 px-3 text-center">
                            {allowed ? (
                              <span className="inline-flex items-center gap-1 text-emerald-700 font-medium">
                                <Check className="w-3.5 h-3.5" aria-hidden="true" />
                                อนุญาต
                              </span>
                            ) : (
                              <span className="inline-flex items-center gap-1 text-slate-400">
                                <Lock className="w-3 h-3" aria-hidden="true" />
                                จำกัดสิทธิ์
                              </span>
                            )}
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
