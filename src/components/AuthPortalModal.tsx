import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  Check,
  Copy,
  Download,
  FileSpreadsheet,
  HelpCircle,
  KeyRound,
  Lock,
  LogIn,
  Pencil,
  Save,
  Search,
  ShieldCheck,
  Trash2,
  Upload,
  UserPlus,
  Users,
  X,
} from 'lucide-react';
import {
  AuthUserProfile,
  MemberAccountStatus,
  StudentPhotoMap,
  UserRole,
} from '../types/medicalSchool';
import {
  CLINICAL_DEPARTMENTS,
  PRESET_MEMBER_PORTRAITS,
} from '../data/initialMedicalData';
import {
  BootstrapDirectoryEntry,
  CsvAccountImportRow,
  IssuedCredentialSlip,
  PasswordResetRequestItem,
  changeAccountPassword,
  createMemberAccount,
  deleteMemberAccount,
  getBootstrapStatus,
  getManagedUsers,
  getPasswordResetRequests,
  importMemberAccountsCsv,
  issueBatchUserCredentials,
  issueUserCredential,
  loginAccount,
  requestPasswordReset,
  resolvePasswordResetRequest,
  setupAdminAccount,
  updateMemberAccount,
} from '../utils/authClient';
import { downloadSampleCsv, parseCsvContent } from '../utils/csvImportUtils';
import {
  compressAvatarFileToDataUrl,
  sanitizeAvatarUrlInput,
} from '../utils/imageUtils';
import { StudentAvatar } from './StudentAvatar';

interface AuthPortalModalProps {
  isOpen: boolean;
  embedded?: boolean;
  initialTab?: 'login' | 'manage' | 'password' | 'forgot';
  onClose: () => void;
  authToken: string | null;
  authUser: AuthUserProfile | null;
  siteShortName?: string;
  logoUrl?: string;
  studentPhotos?: StudentPhotoMap;
  onSyncStudentPhoto?: (studentId: string, photoUrl: string) => void;
  onAuthenticated: (token: string, user: AuthUserProfile) => void;
  onUpdatedProfile: (user: AuthUserProfile) => void;
}

const ROLE_LABELS: Record<UserRole, string> = {
  student: 'ระดับ 1: นักศึกษาแพทย์',
  faculty: 'ระดับ 2: อาจารย์แพทย์',
  course_officer: 'ระดับ 3A: นักวิชาการประจำรายวิชา',
  admin: 'ระดับ 3B: แอดมิน / ประธานหลักสูตร',
};

const DEPARTMENT_SUGGESTIONS: string[] = [
  'สำนักงานศูนย์แพทยศาสตรศึกษาชั้นคลินิก',
  ...CLINICAL_DEPARTMENTS.map((d) => d.nameTh),
];

const STATUS_BADGE_CLASS: Record<MemberAccountStatus, string> = {
  ใช้งานปกติ: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  'ลาศึกษาต่อ/ประชุม': 'bg-amber-50 text-amber-800 border-amber-200',
  ระงับชั่วคราว: 'bg-rose-50 text-rose-700 border-rose-200',
};

interface MemberPhotoEditorProps {
  label: string;
  displayName: string;
  studentId?: string;
  photoUrl: string;
  onChange: (nextUrl: string) => void;
}

function MemberPhotoEditor({
  label,
  displayName,
  studentId,
  photoUrl,
  onChange,
}: MemberPhotoEditorProps) {
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [photoError, setPhotoError] = useState<string | null>(null);

  const handleFileChange = async (file: File) => {
    setPhotoError(null);
    try {
      const compressed = await compressAvatarFileToDataUrl(file, 320, 0.84);
      onChange(compressed);
    } catch (err) {
      setPhotoError(
        err instanceof Error ? err.message : 'ไม่สามารถอัปโหลดรูปภาพได้'
      );
    }
  };

  return (
    <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-3 min-w-0">
          <StudentAvatar
            photoUrl={photoUrl}
            studentId={studentId}
            studentName={displayName || 'สมาชิกใหม่'}
            size="md"
          />
          <div className="min-w-0">
            <div className="text-xs font-semibold text-slate-800 flex items-center gap-1.5">
              <Camera className="w-3.5 h-3.5 text-[#08347A]" aria-hidden="true" />
              <span>{label}</span>
            </div>
            <div className="text-[11px] text-slate-500">
              อัปโหลดรูปจากเครื่อง วางลิงก์ URL หรือเลือกรูปมาตรฐานด้านล่าง
            </div>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <input
            ref={fileRef}
            type="file"
            accept="image/png,image/jpeg,image/webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void handleFileChange(file);
              e.target.value = '';
            }}
          />
          <button
            type="button"
            onClick={() => fileRef.current?.click()}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-white bg-[#08347A] hover:bg-[#0D58CF] rounded-md cursor-pointer"
          >
            <Upload className="w-3 h-3" aria-hidden="true" />
            <span>อัปโหลดรูป</span>
          </button>
          {photoUrl.trim() && (
            <button
              type="button"
              onClick={() => {
                setPhotoError(null);
                onChange('');
              }}
              className="inline-flex items-center gap-1 px-2 py-1.5 text-[11px] font-medium text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded-md cursor-pointer"
            >
              <Trash2 className="w-3 h-3" aria-hidden="true" />
              <span>ลบรูป</span>
            </button>
          )}
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center gap-2">
        <input
          type="text"
          value={photoUrl}
          onChange={(e) => {
            setPhotoError(null);
            onChange(e.target.value);
          }}
          placeholder="หรือวาง URL รูปภาพ (https://... หรือ ./src/assets/...)"
          className="flex-1 px-2.5 py-1.5 text-[11px] font-mono bg-white border border-slate-300 rounded-md"
        />
        <div className="flex flex-wrap items-center gap-1">
          {PRESET_MEMBER_PORTRAITS.map((preset) => (
            <button
              key={preset.url}
              type="button"
              onClick={() => {
                setPhotoError(null);
                onChange(preset.url);
              }}
              className={`inline-flex items-center gap-1 px-2 py-1 text-[10px] font-medium rounded-md border cursor-pointer transition-colors ${
                photoUrl === preset.url
                  ? 'bg-[#08347A] text-white border-[#08347A]'
                  : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
              }`}
              title={preset.label}
            >
              <img
                src={preset.url}
                alt={preset.label}
                className="w-4 h-4 rounded-sm object-cover object-top"
              />
              <span>{preset.label.replace('แพทย์/นักศึกษา', '')}</span>
            </button>
          ))}
        </div>
      </div>

      {photoError && (
        <div className="text-[11px] font-medium text-rose-700">{photoError}</div>
      )}
    </div>
  );
}

export function AuthPortalModal({
  isOpen,
  embedded = false,
  initialTab = 'login',
  onClose,
  authToken,
  authUser,
  siteShortName = 'ศพค. รพ.สุรินทร์',
  logoUrl,
  studentPhotos = {},
  onSyncStudentPhoto,
  onAuthenticated,
  onUpdatedProfile,
}: AuthPortalModalProps) {
  const [activeTab, setActiveTab] = useState<'login' | 'manage' | 'password' | 'forgot'>(initialTab);
  const [adminConfigured, setAdminConfigured] = useState(true);
  const [requiresBootstrapPasscode, setRequiresBootstrapPasscode] = useState(false);
  const [directory, setDirectory] = useState<BootstrapDirectoryEntry[]>([]);
  const [managedUsers, setManagedUsers] = useState<AuthUserProfile[]>([]);
  const [resetRequests, setResetRequests] = useState<PasswordResetRequestItem[]>([]);

  // Login form
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [roleQuickFilter, setRoleQuickFilter] = useState<'all' | UserRole>('all');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Forgot password form
  const [forgotUsername, setForgotUsername] = useState('');
  const [forgotContactNote, setForgotContactNote] = useState('');
  const [forgotMessage, setForgotMessage] = useState<string | null>(null);
  const [forgotError, setForgotError] = useState<string | null>(null);
  const [forgotSubmitting, setForgotSubmitting] = useState(false);

  // First-run Admin Setup
  const [bootstrapPasscode, setBootstrapPasscode] = useState('');
  const [adminNewPassword, setAdminNewPassword] = useState('');
  const [setupError, setSetupError] = useState<string | null>(null);

  // Account & Credential Issuance (Admin / Course Officer)
  const [manageRoleFilter, setManageRoleFilter] = useState<'all' | UserRole>('all');
  const [manageSearch, setManageSearch] = useState('');
  const [issuedSlips, setIssuedSlips] = useState<IssuedCredentialSlip[]>([]);
  const [customIssueUsername, setCustomIssueUsername] = useState('');
  const [customIssuePassword, setCustomIssuePassword] = useState('');
  const [newUserDisplayName, setNewUserDisplayName] = useState('');
  const [newUserRole, setNewUserRole] = useState<UserRole>('student');
  const [newUserAffiliation, setNewUserAffiliation] = useState('');
  const [newUserStudentId, setNewUserStudentId] = useState('');
  const [newUserCourseCodes, setNewUserCourseCodes] = useState('');
  const [newUserPhotoUrl, setNewUserPhotoUrl] = useState<string>(
    PRESET_MEMBER_PORTRAITS[0]?.url ?? ''
  );
  const [newUserPositionTitle, setNewUserPositionTitle] = useState('');
  const [newUserDepartment, setNewUserDepartment] = useState('');
  const [newUserPhone, setNewUserPhone] = useState('');
  const [newUserEmail, setNewUserEmail] = useState('');
  const [newUserLicenseOrCode, setNewUserLicenseOrCode] = useState('');
  const [newUserStatus, setNewUserStatus] = useState<MemberAccountStatus>('ใช้งานปกติ');
  const [newUserNotes, setNewUserNotes] = useState('');
  const [manageMessage, setManageMessage] = useState<string | null>(null);
  const [manageError, setManageError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  // Bulk CSV member import state
  const [showCsvPanel, setShowCsvPanel] = useState(false);
  const [csvImportRows, setCsvImportRows] = useState<CsvAccountImportRow[]>([]);
  const [csvParseWarnings, setCsvParseWarnings] = useState<string[]>([]);
  const [csvFilename, setCsvFilename] = useState<string | null>(null);
  const [csvImporting, setCsvImporting] = useState(false);
  const csvAccountFileRef = useRef<HTMLInputElement | null>(null);

  // Edit / Delete Member (CRUD)
  const [editingUsername, setEditingUsername] = useState<string | null>(null);
  const [editDisplayName, setEditDisplayName] = useState('');
  const [editRole, setEditRole] = useState<UserRole>('student');
  const [editAffiliation, setEditAffiliation] = useState('');
  const [editStudentId, setEditStudentId] = useState('');
  const [editCourseCodes, setEditCourseCodes] = useState('');
  const [editPhotoUrl, setEditPhotoUrl] = useState('');
  const [editPositionTitle, setEditPositionTitle] = useState('');
  const [editDepartment, setEditDepartment] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editLicenseOrCode, setEditLicenseOrCode] = useState('');
  const [editStatus, setEditStatus] = useState<MemberAccountStatus>('ใช้งานปกติ');
  const [editNotes, setEditNotes] = useState('');
  const [editNewPassword, setEditNewPassword] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);
  const [confirmDeleteUsername, setConfirmDeleteUsername] = useState<string | null>(null);
  const [deletingUsername, setDeletingUsername] = useState<string | null>(null);

  // Change own password
  const [currentPassword, setCurrentPassword] = useState('');
  const [newOwnPassword, setNewOwnPassword] = useState('');
  const [pwMessage, setPwMessage] = useState<string | null>(null);
  const [pwError, setPwError] = useState<string | null>(null);

  const canManageAccounts =
    authUser?.role === 'admin' || authUser?.role === 'course_officer';

  useEffect(() => {
    if (!isOpen) return;
    setActiveTab(initialTab);
    setLoginError(null);
    setSetupError(null);
    setManageError(null);
    setPwError(null);
    setPwMessage(null);
    setForgotError(null);
    setForgotMessage(null);
    void loadBootstrapStatus();
    if (authToken && canManageAccounts) {
      void loadManagedUsers(authToken);
      void loadResetRequests(authToken);
    }
  }, [isOpen, initialTab, authToken, canManageAccounts]);

  const loadBootstrapStatus = async () => {
    try {
      const data = await getBootstrapStatus();
      setAdminConfigured(data.adminConfigured);
      setRequiresBootstrapPasscode(data.requiresBootstrapPasscode);
      setDirectory(data.accounts);
    } catch {
      // Ignore transient network errors
    }
  };

  const loadManagedUsers = async (token: string) => {
    try {
      const data = await getManagedUsers(token);
      if (!data.ok || !data.users) return;
      setManagedUsers(data.users);
    } catch {
      // Ignore transient errors
    }
  };

  const loadResetRequests = async (token: string) => {
    try {
      const data = await getPasswordResetRequests(token);
      if (data.ok && data.requests) {
        setResetRequests(data.requests);
      }
    } catch {
      // Ignore transient errors
    }
  };

  const handleRequestPasswordReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setForgotError(null);
    setForgotMessage(null);
    setForgotSubmitting(true);
    try {
      const data = await requestPasswordReset(forgotUsername, forgotContactNote);
      if (!data.ok) {
        setForgotError(data.error ?? 'ไม่สามารถส่งคำขอรีเซ็ตรหัสผ่านได้');
        return;
      }
      setForgotMessage(
        data.message ??
          'ระบบบันทึกคำขอรีเซ็ตรหัสผ่านเรียบร้อยแล้ว กรุณาติดต่อผู้ดูแลระบบหรือนักวิชาการประจำรายวิชาเพื่อรับรหัสผ่านใหม่'
      );
      setForgotContactNote('');
      if (authToken && canManageAccounts) {
        await loadResetRequests(authToken);
      }
    } catch {
      setForgotError('เกิดข้อผิดพลาดในการส่งคำขอรีเซ็ตรหัสผ่าน');
    } finally {
      setForgotSubmitting(false);
    }
  };

  const handleIssueAndResolveReset = async (reqItem: PasswordResetRequestItem) => {
    if (!authToken) return;
    await handleIssueCredential(reqItem.username);
    await resolvePasswordResetRequest(authToken, reqItem.id);
    await loadResetRequests(authToken);
  };

  const handleFirstRunAdminSetup = async (e: React.FormEvent) => {
    e.preventDefault();
    setSetupError(null);
    setSubmitting(true);
    try {
      const data = await setupAdminAccount(
        adminNewPassword,
        bootstrapPasscode || undefined
      );
      if (!data.ok || !data.token || !data.user) {
        setSetupError(data.error ?? 'ไม่สามารถตั้งค่ารหัสผ่านผู้ดูแลระบบได้');
        return;
      }
      setAdminNewPassword('');
      setBootstrapPasscode('');
      onAuthenticated(data.token, data.user);
      await loadBootstrapStatus();
      await loadManagedUsers(data.token);
      setActiveTab('manage');
    } catch {
      setSetupError('เกิดข้อผิดพลาดในการตั้งค่ารหัสผ่านผู้ดูแลระบบ');
    } finally {
      setSubmitting(false);
    }
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setSubmitting(true);
    try {
      const data = await loginAccount(username, password);
      if (!data.ok || !data.token || !data.user) {
        setLoginError(data.error ?? 'เข้าสู่ระบบไม่สำเร็จ');
        return;
      }
      setPassword('');
      onAuthenticated(data.token, data.user);
      onClose();
    } catch {
      setLoginError('เกิดข้อผิดพลาดในการเข้าสู่ระบบ');
    } finally {
      setSubmitting(false);
    }
  };

  const handleIssueCredential = async (
    targetUsername: string,
    optionalCustomPassword?: string,
    extraUser?: {
      displayName?: string;
      role?: UserRole;
      affiliation?: string;
    }
  ) => {
    if (!authToken) return;
    setManageError(null);
    setManageMessage(null);
    try {
      const data = await issueUserCredential(authToken, {
        username: targetUsername,
        customPassword: optionalCustomPassword || undefined,
        displayName: extraUser?.displayName || undefined,
        role: extraUser?.role || undefined,
        affiliation: extraUser?.affiliation || undefined,
      });
      if (!data.ok || !data.issuedCredentials) {
        setManageError(data.error ?? 'ไม่สามารถออกรหัสผ่านได้');
        return;
      }
      setIssuedSlips((prev) => [
        data.issuedCredentials!,
        ...prev.filter((s) => s.username !== data.issuedCredentials!.username),
      ]);
      setManageMessage(
        `ออก Username / Password สำหรับ ${data.issuedCredentials.displayName} เรียบร้อยแล้ว`
      );
      await loadManagedUsers(authToken);
      await loadBootstrapStatus();
    } catch {
      setManageError('เกิดข้อผิดพลาดในการออกรหัสผ่าน');
    }
  };

  const handleBatchIssue = async (targetRole: 'student' | 'faculty' | 'course_officer') => {
    if (!authToken) return;
    setManageError(null);
    setManageMessage(null);
    try {
      const data = await issueBatchUserCredentials(authToken, targetRole, true);
      if (!data.ok || !data.credentials) {
        setManageError(data.error ?? 'ไม่สามารถออกรหัสผ่านแบบกลุ่มได้');
        return;
      }
      if (data.credentials.length === 0) {
        setManageMessage('บัญชีทั้งหมดในกลุ่มนี้มีรหัสผ่านเรียบร้อยแล้ว (สามารถกดรีเซ็ตรายบุคคลได้)');
        return;
      }
      setIssuedSlips((prev) => {
        const byUsername = new Map(prev.map((p) => [p.username, p]));
        data.credentials!.forEach((c) => byUsername.set(c.username, c));
        return Array.from(byUsername.values());
      });
      setManageMessage(`ออกรหัสผ่านเริ่มต้นเรียบร้อยแล้ว ${data.count} บัญชี`);
      await loadManagedUsers(authToken);
      await loadBootstrapStatus();
    } catch {
      setManageError('เกิดข้อผิดพลาดในการออกรหัสผ่านแบบกลุ่ม');
    }
  };

  const handleCreateCustomAccount = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken || !customIssueUsername.trim()) return;
    setManageError(null);
    setManageMessage(null);
    const parsedCourses = newUserCourseCodes
      .split(',')
      .map((c) => c.trim().toUpperCase())
      .filter(Boolean);

    const trimmedPhoto = newUserPhotoUrl.trim();
    const cleanedPhoto = trimmedPhoto ? sanitizeAvatarUrlInput(trimmedPhoto) : undefined;
    if (trimmedPhoto && !cleanedPhoto) {
      setManageError(
        'ลิงก์รูปภาพไม่ถูกต้อง (รองรับเฉพาะ https://, http://, ./, / หรือไฟล์รูปภาพที่อัปโหลด)'
      );
      return;
    }

    try {
      const data = await createMemberAccount(authToken, {
        username: customIssueUsername.trim(),
        customPassword: customIssuePassword.trim() || undefined,
        displayName: newUserDisplayName.trim() || customIssueUsername.trim(),
        role: newUserRole,
        affiliation: newUserAffiliation.trim() || undefined,
        photoUrl: cleanedPhoto,
        positionTitle: newUserPositionTitle.trim() || undefined,
        department: newUserDepartment.trim() || undefined,
        phone: newUserPhone.trim() || undefined,
        email: newUserEmail.trim() || undefined,
        licenseOrCode: newUserLicenseOrCode.trim() || undefined,
        status: newUserStatus,
        notes: newUserNotes.trim() || undefined,
        studentId: newUserRole === 'student' ? newUserStudentId.trim() || undefined : undefined,
        assignedCourseCodes: parsedCourses.length > 0 ? parsedCourses : undefined,
      });
      if (!data.ok || !data.issuedCredentials) {
        setManageError(data.error ?? 'ไม่สามารถสร้างบัญชีสมาชิกได้');
        return;
      }
      if (
        data.user?.role === 'student' &&
        data.user.studentId &&
        data.user.photoUrl !== undefined
      ) {
        onSyncStudentPhoto?.(data.user.studentId, data.user.photoUrl);
      }
      setIssuedSlips((prev) => [
        data.issuedCredentials!,
        ...prev.filter((s) => s.username !== data.issuedCredentials!.username),
      ]);
      setManageMessage(
        `สร้างบัญชีสมาชิก ${data.issuedCredentials.displayName} (@${data.issuedCredentials.username}) เรียบร้อยแล้ว`
      );
      setCustomIssueUsername('');
      setCustomIssuePassword('');
      setNewUserDisplayName('');
      setNewUserAffiliation('');
      setNewUserStudentId('');
      setNewUserCourseCodes('');
      setNewUserPositionTitle('');
      setNewUserDepartment('');
      setNewUserPhone('');
      setNewUserEmail('');
      setNewUserLicenseOrCode('');
      setNewUserStatus('ใช้งานปกติ');
      setNewUserNotes('');
      await loadManagedUsers(authToken);
      await loadBootstrapStatus();
    } catch {
      setManageError('เกิดข้อผิดพลาดในการสร้างบัญชีสมาชิก');
    }
  };

  const handleStartEditUser = (u: AuthUserProfile) => {
    setConfirmDeleteUsername(null);
    setManageError(null);
    setManageMessage(null);
    setEditingUsername(u.username);
    setEditDisplayName(u.displayName);
    setEditRole(u.role);
    setEditAffiliation(u.affiliation);
    setEditStudentId(u.studentId ?? '');
    setEditCourseCodes((u.assignedCourseCodes ?? []).join(', '));
    setEditPhotoUrl(
      u.photoUrl !== undefined
        ? u.photoUrl
        : u.studentId
          ? studentPhotos[u.studentId] ?? ''
          : ''
    );
    setEditPositionTitle(u.positionTitle ?? '');
    setEditDepartment(u.department ?? '');
    setEditPhone(u.phone ?? '');
    setEditEmail(u.email ?? '');
    setEditLicenseOrCode(u.licenseOrCode ?? '');
    setEditStatus(u.status ?? 'ใช้งานปกติ');
    setEditNotes(u.notes ?? '');
    setEditNewPassword('');
  };

  const handleSaveEditUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken || !editingUsername) return;
    setSavingEdit(true);
    setManageError(null);
    setManageMessage(null);
    const parsedCourses = editCourseCodes
      .split(',')
      .map((c) => c.trim().toUpperCase())
      .filter(Boolean);

    const trimmedPhoto = editPhotoUrl.trim();
    const cleanedPhoto = trimmedPhoto ? sanitizeAvatarUrlInput(trimmedPhoto) : '';
    if (trimmedPhoto && !cleanedPhoto) {
      setSavingEdit(false);
      setManageError(
        'ลิงก์รูปภาพไม่ถูกต้อง (รองรับเฉพาะ https://, http://, ./, / หรือไฟล์รูปภาพที่อัปโหลด)'
      );
      return;
    }

    const trimmedNewPassword = editNewPassword.trim();
    if (trimmedNewPassword && (trimmedNewPassword.length < 8 || trimmedNewPassword.length > 72)) {
      setSavingEdit(false);
      setManageError('รหัสผ่านใหม่ต้องมีความยาว 8–72 ตัวอักษร');
      return;
    }

    try {
      const data = await updateMemberAccount(authToken, editingUsername, {
        displayName: editDisplayName.trim(),
        role: editRole,
        affiliation: editAffiliation.trim(),
        photoUrl: cleanedPhoto,
        positionTitle: editPositionTitle.trim(),
        department: editDepartment.trim(),
        phone: editPhone.trim(),
        email: editEmail.trim(),
        licenseOrCode: editLicenseOrCode.trim(),
        status: editStatus,
        notes: editNotes.trim(),
        studentId: editRole === 'student' ? editStudentId.trim() : '',
        assignedCourseCodes: parsedCourses,
        newPassword: trimmedNewPassword || undefined,
      });
      if (!data.ok || !data.user) {
        setManageError(data.error ?? 'ไม่สามารถอัปเดตข้อมูลสมาชิกได้');
        return;
      }
      if (
        data.user.role === 'student' &&
        data.user.studentId &&
        data.user.photoUrl !== undefined
      ) {
        onSyncStudentPhoto?.(data.user.studentId, data.user.photoUrl);
      }
      if (authUser && data.user.username === authUser.username) {
        onUpdatedProfile(data.user);
      }
      setManageMessage(
        `อัปเดตข้อมูลสมาชิก ${data.user.displayName} (@${data.user.username}) เรียบร้อยแล้ว`
      );
      setEditingUsername(null);
      setEditNewPassword('');
      await loadManagedUsers(authToken);
      await loadBootstrapStatus();
    } catch {
      setManageError('เกิดข้อผิดพลาดในการอัปเดตข้อมูลสมาชิก');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteUser = async (targetUsername: string) => {
    if (!authToken) return;
    setDeletingUsername(targetUsername);
    setManageError(null);
    setManageMessage(null);
    try {
      const data = await deleteMemberAccount(authToken, targetUsername);
      if (!data.ok) {
        setManageError(data.error ?? 'ไม่สามารถลบสมาชิกได้');
        return;
      }
      setConfirmDeleteUsername(null);
      if (editingUsername === targetUsername) {
        setEditingUsername(null);
      }
      setIssuedSlips((prev) => prev.filter((s) => s.username !== targetUsername));
      setManageMessage(`ลบบัญชีสมาชิก @${targetUsername} ออกจากระบบแล้ว`);
      await loadManagedUsers(authToken);
      await loadBootstrapStatus();
    } catch {
      setManageError('เกิดข้อผิดพลาดในการลบสมาชิก');
    } finally {
      setDeletingUsername(null);
    }
  };

  const handleChangeOwnPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!authToken) return;
    setPwError(null);
    setPwMessage(null);
    try {
      const data = await changeAccountPassword(authToken, currentPassword, newOwnPassword);
      if (!data.ok || !data.user) {
        setPwError(data.error ?? 'เปลี่ยนรหัสผ่านไม่สำเร็จ');
        return;
      }
      setCurrentPassword('');
      setNewOwnPassword('');
      setPwMessage('อัปเดตรหัสผ่านส่วนตัวเรียบร้อยแล้ว');
      onUpdatedProfile(data.user);
    } catch {
      setPwError('เกิดข้อผิดพลาดในการเปลี่ยนรหัสผ่าน');
    }
  };

  const handleCopySlip = (slip: IssuedCredentialSlip) => {
    const text = `บัญชีผู้ใช้งาน ศพค. รพ.สุรินทร์\nชื่อ: ${slip.displayName}\nUsername: ${slip.username}\nPassword: ${slip.temporaryPassword}`;
    void navigator.clipboard?.writeText(text);
    setCopiedKey(slip.username);
    window.setTimeout(() => setCopiedKey(null), 2000);
  };

  const handleExportSlipsCsv = () => {
    if (issuedSlips.length === 0) return;
    const headers = ['Username', 'Password', 'ชื่อ-สกุล', 'บทบาท', 'สังกัด'];
    const rows = issuedSlips.map((s) => [
      s.username,
      s.temporaryPassword,
      `"${s.displayName.replace(/"/g, '""')}"`,
      ROLE_LABELS[s.role],
      `"${(s.affiliation ?? '').replace(/"/g, '""')}"`,
    ]);
    const csv = '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'surin_mec_credentials.csv';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleDownloadSampleAccountCsv = () => {
    downloadSampleCsv(
      'surin_mec_accounts_sample.csv',
      [
        'username',
        'displayName',
        'role',
        'studentId',
        'department',
        'positionTitle',
        'email',
        'phone',
        'customPassword',
      ],
      [
        [
          'std_69104901',
          'นศพ. ธีรภัทร สุรินทร์',
          'student',
          '69104901',
          'ศูนย์แพทยศาสตรศึกษาชั้นคลินิก รพ.สุรินทร์',
          'นักศึกษาแพทย์ชั้นปีที่ 4',
          '69104901@student.surinmec.ac.th',
          '081-234-5601',
          '',
        ],
        [
          'dr_somchai_p',
          'นพ. สมชาย พิทักษ์ชน',
          'faculty',
          '',
          'กลุ่มงานศัลยศาสตร์',
          'อาจารย์แพทย์ศัลยศาสตร์',
          'somchai.p@surinhospital.go.th',
          'ภายใน 1420',
          'Surin#2026Med',
        ],
      ]
    );
  };

  const handleUploadAccountCsv = (file: File) => {
    setManageError(null);
    setManageMessage(null);
    const reader = new FileReader();
    reader.onload = () => {
      const text = typeof reader.result === 'string' ? reader.result : '';
      const sheet = parseCsvContent(text);
      const parsed: CsvAccountImportRow[] = [];
      const warnings: string[] = [];

      sheet.rows.forEach(({ rowNumber, data }) => {
        const rawUsername = (data.username || data['ชื่อผู้ใช้'] || '').trim();
        const displayName = (data.displayName || data['ชื่อ-สกุล'] || rawUsername).trim();
        const roleRaw = (data.role || data['บทบาท'] || 'student').trim().toLowerCase();
        const role: UserRole =
          roleRaw === 'faculty' || roleRaw === 'อาจารย์แพทย์'
            ? 'faculty'
            : roleRaw === 'course_officer' || roleRaw === 'นักวิชาการ'
              ? 'course_officer'
              : roleRaw === 'admin' || roleRaw === 'แอดมิน'
                ? 'admin'
                : 'student';

        if (!rawUsername) {
          warnings.push(`แถวที่ ${rowNumber}: ไม่มี username จึงข้ามรายการนี้`);
          return;
        }
        parsed.push({
          username: rawUsername,
          displayName,
          role,
          studentId: (data.studentId || data['รหัสนักศึกษา'] || '').trim() || undefined,
          department: (data.department || data['กลุ่มงาน'] || '').trim() || undefined,
          positionTitle: (data.positionTitle || data['ตำแหน่ง'] || '').trim() || undefined,
          email: (data.email || data['อีเมล'] || '').trim() || undefined,
          phone: (data.phone || data['เบอร์โทร'] || '').trim() || undefined,
          customPassword: (data.customPassword || data['รหัสผ่าน'] || '').trim() || undefined,
        });
      });

      setCsvFilename(file.name);
      setCsvImportRows(parsed);
      setCsvParseWarnings(warnings);
    };
    reader.readAsText(file, 'utf-8');
  };

  const handleExecuteCsvAccountImport = async () => {
    if (!authToken || csvImportRows.length === 0) return;
    setCsvImporting(true);
    setManageError(null);
    setManageMessage(null);
    try {
      const result = await importMemberAccountsCsv(authToken, csvImportRows);
      if (!result.ok) {
        setManageError(result.error ?? 'นำเข้าบัญชีจาก CSV ไม่สำเร็จ');
        return;
      }
      if (result.credentials.length > 0) {
        setIssuedSlips((prev) => {
          const map = new Map(prev.map((s) => [s.username, s]));
          result.credentials.forEach((c) => map.set(c.username, c));
          return Array.from(map.values());
        });
      }
      setManageMessage(
        `นำเข้าบัญชีสำเร็จ ${result.createdCount} บัญชี` +
          (result.skippedErrors.length > 0
            ? ` (ข้าม/มีอยู่แล้ว ${result.skippedErrors.length} รายการ)`
            : '')
      );
      if (result.skippedErrors.length > 0) {
        setCsvParseWarnings(result.skippedErrors.slice(0, 8));
      } else {
        setCsvImportRows([]);
        setCsvFilename(null);
      }
      await loadManagedUsers(authToken);
      await loadBootstrapStatus();
    } catch {
      setManageError('เกิดข้อผิดพลาดในการสร้างบัญชีจาก CSV');
    } finally {
      setCsvImporting(false);
    }
  };

  const filteredDirectory = useMemo(() => {
    return directory.filter((item) =>
      roleQuickFilter === 'all' ? true : item.role === roleQuickFilter
    );
  }, [directory, roleQuickFilter]);

  const filteredManagedUsers = useMemo(() => {
    const q = manageSearch.trim().toLowerCase();
    return managedUsers.filter((u) => {
      const matchRole = manageRoleFilter === 'all' || u.role === manageRoleFilter;
      const matchQuery =
        !q ||
        u.username.toLowerCase().includes(q) ||
        u.displayName.toLowerCase().includes(q) ||
        (u.studentId && u.studentId.toLowerCase().includes(q)) ||
        (u.department && u.department.toLowerCase().includes(q)) ||
        (u.positionTitle && u.positionTitle.toLowerCase().includes(q)) ||
        (u.phone && u.phone.toLowerCase().includes(q)) ||
        (u.email && u.email.toLowerCase().includes(q)) ||
        (u.licenseOrCode && u.licenseOrCode.toLowerCase().includes(q));
      return matchRole && matchQuery;
    });
  }, [managedUsers, manageRoleFilter, manageSearch]);

  if (!isOpen) return null;

  const cardBody = (
      <div className={embedded ? 'bg-white border border-slate-200 rounded-xl w-full flex flex-col overflow-hidden' : 'bg-white border border-slate-200 rounded-xl w-full max-w-5xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden'}>
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4 bg-slate-50">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center shrink-0 overflow-hidden p-0.5">
              {logoUrl ? (
                <img src={logoUrl} alt={siteShortName} className="w-full h-full object-contain" />
              ) : (
                <div className="w-full h-full rounded-md med-bg-deep text-white flex items-center justify-center">
                  <KeyRound className="w-5 h-5" aria-hidden="true" />
                </div>
              )}
            </div>
            <div className="min-w-0">
              <h2 className="text-lg font-semibold text-slate-900 truncate">
                ระบบบัญชีผู้ใช้งานรายบุคคล (Username / Password) · {siteShortName}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {authUser
                  ? `เข้าสู่ระบบในนาม ${authUser.displayName} (${authUser.username})`
                  : 'เข้าสู่ระบบด้วย Username และ Password รายบุคคลสำหรับนักศึกษาแพทย์ อาจารย์แพทย์ นักวิชาการรายวิชา และแอดมิน'}
              </p>
            </div>
          </div>

          {!embedded && (
            <button
              type="button"
              onClick={onClose}
              aria-label="ปิดหน้าต่าง"
              className="w-9 h-9 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-200/70 cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          )}
        </div>

        {/* Sub-nav tabs */}
        <div className="px-6 py-2.5 border-b border-slate-200 bg-white flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('login')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
              activeTab === 'login'
                ? 'bg-[#0F2A4A] text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <LogIn className="w-3.5 h-3.5" aria-hidden="true" />
            เข้าสู่ระบบ / ตั้งค่าเริ่มต้น
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('forgot')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
              activeTab === 'forgot'
                ? 'bg-[#0F2A4A] text-white'
                : 'text-slate-700 hover:bg-slate-100'
            }`}
          >
            <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
            ลืมรหัสผ่าน / ขอรหัสใหม่
          </button>

          {canManageAccounts && (
            <button
              type="button"
              onClick={() => setActiveTab('manage')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
                activeTab === 'manage'
                  ? 'bg-[#0F2A4A] text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Users className="w-3.5 h-3.5" aria-hidden="true" />
              จัดการบัญชี & ออก Username/Password
              {resetRequests.length > 0 && (
                <span className="px-1.5 py-0.5 text-[10px] font-bold rounded bg-amber-500 text-slate-950 tabular-nums">
                  {resetRequests.length}
                </span>
              )}
            </button>
          )}

          {authUser && (
            <button
              type="button"
              onClick={() => setActiveTab('password')}
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg cursor-pointer ${
                activeTab === 'password'
                  ? 'bg-[#0F2A4A] text-white'
                  : 'text-slate-700 hover:bg-slate-100'
              }`}
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              เปลี่ยนรหัสผ่านของฉัน
            </button>
          )}
        </div>

        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {activeTab === 'login' && (
            <div className="space-y-6">
              {!adminConfigured && (
                <form
                  onSubmit={handleFirstRunAdminSetup}
                  className="p-5 bg-teal-50/70 border border-teal-200 rounded-xl space-y-4"
                >
                  <div>
                    <div className="text-xs font-semibold text-[#0F766E]">
                      ตั้งค่าความปลอดภัยเริ่มต้น (First-Run Administrator Setup)
                    </div>
                    <h3 className="text-base font-semibold text-slate-900 mt-0.5">
                      กำหนดรหัสผ่านผู้ดูแลระบบ (Username: admin) เพื่อเปิดใช้งานระบบออกบัญชีรายบุคคล
                    </h3>
                    <p className="text-xs text-slate-600 mt-1">
                      เมื่อกำหนดรหัสผ่านของ <span className="font-mono font-semibold">admin</span> เรียบร้อยแล้ว ท่านสามารถออก Username / Password ให้กับนักศึกษาแพทย์ อาจารย์แพทย์ และนักวิชาการประจำรายวิชาทั้งศูนย์ฯ ได้ทันที
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {requiresBootstrapPasscode && (
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          รหัสยืนยันเริ่มต้น (Bootstrap Passcode)
                        </label>
                        <input
                          type="password"
                          required
                          value={bootstrapPasscode}
                          onChange={(e) => setBootstrapPasscode(e.target.value)}
                          className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                        />
                      </div>
                    )}
                    <div className={requiresBootstrapPasscode ? '' : 'sm:col-span-2'}>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        กำหนดรหัสผ่านสำหรับ admin (อย่างน้อย 8 ตัวอักษร)
                      </label>
                      <input
                        type="password"
                        required
                        minLength={8}
                        value={adminNewPassword}
                        onChange={(e) => setAdminNewPassword(e.target.value)}
                        placeholder="ตั้งรหัสผ่านผู้ดูแลระบบ..."
                        className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                      />
                    </div>
                  </div>

                  {setupError && (
                    <div className="text-xs text-rose-700 font-medium">{setupError}</div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-4 py-2 text-xs sm:text-sm font-medium text-white bg-[#0F766E] rounded-lg hover:bg-[#0D625B] cursor-pointer disabled:opacity-60"
                  >
                    {submitting ? 'กำลังตั้งค่า...' : 'เปิดใช้งาน admin และเข้าสู่ระบบทันที'}
                  </button>
                </form>
              )}

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <form
                  onSubmit={handleLogin}
                  className="lg:col-span-5 bg-slate-50 border border-slate-200 rounded-xl p-5 space-y-4"
                >
                  <h3 className="text-base font-semibold text-slate-900">
                    ลงชื่อเข้าใช้งาน (Sign In)
                  </h3>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      ชื่อผู้ใช้ (Username)
                    </label>
                    <input
                      type="text"
                      required
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="เช่น std_64104218, dr_pinyada, off_ped, admin"
                      className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-medium text-slate-700 mb-1">
                      รหัสผ่าน (Password)
                    </label>
                    <input
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="กรอกรหัสผ่านของท่าน..."
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                    />
                  </div>

                  {loginError && (
                    <div className="text-xs text-rose-700 font-medium">{loginError}</div>
                  )}

                  <button
                    type="submit"
                    disabled={submitting}
                    className="w-full py-2.5 text-sm font-medium text-white bg-[#0F2A4A] rounded-lg hover:bg-[#163B66] cursor-pointer disabled:opacity-60"
                  >
                    {submitting ? 'กำลังตรวจสอบ...' : 'เข้าสู่ระบบ'}
                  </button>

                  <div className="pt-1 flex items-center justify-between text-xs">
                    <span className="text-slate-500">ลืมรหัสผ่านหรือยังไม่ได้รับรหัส?</span>
                    <button
                      type="button"
                      onClick={() => {
                        if (username.trim()) setForgotUsername(username.trim());
                        setActiveTab('forgot');
                      }}
                      className="font-semibold text-[#0D58CF] hover:underline cursor-pointer"
                    >
                      แจ้งขอรีเซ็ตรหัสผ่าน →
                    </button>
                  </div>
                </form>

                {/* Directory Username Lookup */}
                <div className="lg:col-span-7 border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-slate-800">
                      ทำเนียบ Username ประจำบุคคล (คลิกเพื่อกรอก Username)
                    </div>
                    <select
                      value={roleQuickFilter}
                      onChange={(e) => setRoleQuickFilter(e.target.value as 'all' | UserRole)}
                      className="px-2.5 py-1 text-xs bg-white border border-slate-300 rounded-md"
                    >
                      <option value="all">ทุกบทบาท ({directory.length})</option>
                      <option value="student">นักศึกษาแพทย์</option>
                      <option value="faculty">อาจารย์แพทย์</option>
                      <option value="course_officer">นักวิชาการประจำรายวิชา</option>
                      <option value="admin">แอดมิน / ประธานฯ</option>
                    </select>
                  </div>
                  <div className="divide-y divide-slate-200 max-h-[300px] overflow-y-auto">
                    {filteredDirectory.map((item) => (
                      <button
                        key={item.username}
                        type="button"
                        onClick={() => setUsername(item.username)}
                        className="w-full px-4 py-2.5 text-left hover:bg-slate-50 flex items-center justify-between gap-3 cursor-pointer"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <StudentAvatar
                            photoUrl={item.photoUrl}
                            studentId={item.studentId}
                            studentName={item.displayName}
                            studentPhotos={studentPhotos}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="text-xs font-semibold text-slate-900 truncate">
                              {item.displayName}
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              {item.positionTitle ? `${item.positionTitle} · ` : ''}
                              {item.affiliation}
                            </div>
                          </div>
                        </div>
                        <div className="text-right shrink-0">
                          <div className="font-mono text-xs font-semibold text-[#0F2A4A]">
                            {item.username}
                          </div>
                          <div className="text-[11px]">
                            {item.hasPasswordSet ? (
                              <span className="text-emerald-700">ตั้งรหัสแล้ว</span>
                            ) : (
                              <span className="text-amber-700">รอออกรหัส</span>
                            )}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )}

          {activeTab === 'forgot' && (
            <form
              onSubmit={handleRequestPasswordReset}
              className="max-w-lg mx-auto bg-slate-50 border border-slate-200 rounded-xl p-6 space-y-4"
            >
              <div className="space-y-1">
                <div className="text-xs font-semibold text-[#0284C7]">
                  Self-Service Password Reset Request
                </div>
                <h3 className="text-base font-semibold text-slate-900">
                  ยื่นคำขอรีเซ็ตรหัสผ่านผู้ใช้งาน ศพค. รพ.สุรินทร์
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  ระบุ Username ของท่านและช่องทางติดต่อ (เช่น เบอร์โทรภายใน หรืออีเมล) เพื่อให้ผู้ดูแลระบบหรือนักวิชาการประจำรายวิชาออกรหัสผ่านชั่วคราวชุดใหม่ให้
                </p>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  ชื่อผู้ใช้งาน (Username) *
                </label>
                <input
                  type="text"
                  required
                  value={forgotUsername}
                  onChange={(e) => setForgotUsername(e.target.value)}
                  placeholder="เช่น std_64104218, dr_pinyada"
                  className="w-full px-3 py-2 text-sm font-mono bg-white border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  ข้อมูลติดต่อกลับ / หมายเหตุเพิ่มเติม
                </label>
                <input
                  type="text"
                  value={forgotContactNote}
                  onChange={(e) => setForgotContactNote(e.target.value)}
                  placeholder="เช่น เบอร์โทรศัพท์, LINE ID หรือหอผู้ป่วยที่ปฏิบัติงานอยู่"
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                />
              </div>

              {forgotError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700 font-medium">
                  {forgotError}
                </div>
              )}

              {forgotMessage && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs text-emerald-800 font-medium">
                  {forgotMessage}
                </div>
              )}

              <div className="flex items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  onClick={() => setActiveTab('login')}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer"
                >
                  กลับไปหน้าเข้าสู่ระบบ
                </button>
                <button
                  type="submit"
                  disabled={forgotSubmitting}
                  className="px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#0F2A4A] rounded-lg hover:bg-[#163B66] cursor-pointer disabled:opacity-60"
                >
                  {forgotSubmitting ? 'กำลังส่งคำขอ...' : 'ส่งคำขอรีเซ็ตรหัสผ่าน'}
                </button>
              </div>
            </form>
          )}

          {activeTab === 'manage' && canManageAccounts && (
            <div className="space-y-6">
              {resetRequests.length > 0 && (
                <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl space-y-2.5">
                  <div className="text-xs font-semibold text-amber-950 flex items-center justify-between gap-2">
                    <span>คำขอรีเซ็ตรหัสผ่านจากสมาชิก ({resetRequests.length} รายการ)</span>
                  </div>
                  <div className="space-y-2">
                    {resetRequests.map((reqItem) => (
                      <div
                        key={reqItem.id}
                        className="bg-white border border-amber-200 rounded-lg px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="font-semibold text-slate-900">
                            {reqItem.displayName}{' '}
                            <span className="font-mono text-[#08347A]">@{reqItem.username}</span>
                          </div>
                          <div className="text-[11px] text-slate-600">
                            ช่องทางติดต่อ: {reqItem.contactNote}
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <button
                            type="button"
                            onClick={() => void handleIssueAndResolveReset(reqItem)}
                            className="px-3 py-1.5 text-[11px] font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-md cursor-pointer whitespace-nowrap"
                          >
                            ออกรหัสใหม่ + ปิดคำขอ
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              if (!authToken) return;
                              await resolvePasswordResetRequest(authToken, reqItem.id);
                              await loadResetRequests(authToken);
                            }}
                            className="px-2.5 py-1.5 text-[11px] font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer whitespace-nowrap"
                          >
                            ปิดคำขอ
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Batch Issuance Strip */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-xl flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div>
                  <div className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-[#0F766E]" aria-hidden="true" />
                    ออก Username / Password ทั้งกลุ่ม (Batch Credential Generator)
                  </div>
                  <p className="text-xs text-slate-500 mt-0.5">
                    สร้างรหัสผ่านเริ่มต้นแบบสุ่มที่ปลอดภัยให้ผู้ที่ยังไม่มีรหัสผ่าน พร้อมใบแจ้งรหัสผ่านสำหรับแจกจ่าย
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleBatchIssue('student')}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-[#0F2A4A] rounded-lg hover:bg-[#163B66] cursor-pointer whitespace-nowrap shrink-0"
                  >
                    ออกรหัสให้นักศึกษาที่ยังไม่มีรหัส
                  </button>
                  <button
                    type="button"
                    onClick={() => void handleBatchIssue('faculty')}
                    className="px-3 py-1.5 text-xs font-medium text-[#0F2A4A] bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    ออกรหัสให้อาจารย์แพทย์
                  </button>
                  {authUser?.role === 'admin' && (
                    <button
                      type="button"
                      onClick={() => void handleBatchIssue('course_officer')}
                      className="px-3 py-1.5 text-xs font-medium text-[#0F766E] bg-white border border-teal-300 rounded-lg hover:bg-teal-50 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      ออกรหัสให้นักวิชาการรายวิชา
                    </button>
                  )}
                </div>
              </div>

              {manageMessage && (
                <div className="p-3 bg-emerald-50 border border-emerald-200 rounded-lg text-xs font-medium text-emerald-800">
                  {manageMessage}
                </div>
              )}
              {manageError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs font-medium text-rose-800">
                  {manageError}
                </div>
              )}

              {/* Issued Credentials Slips */}
              {issuedSlips.length > 0 && (
                <div className="border border-teal-200 bg-teal-50/40 rounded-xl p-4 space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="text-xs font-semibold text-slate-900">
                      ใบแจ้ง Username / Password ที่ออกล่าสุด ({issuedSlips.length} บัญชี — แสดงครั้งเดียวเพื่อความปลอดภัย)
                    </div>
                    <button
                      type="button"
                      onClick={handleExportSlipsCsv}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F2A4A] bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      ส่งออก CSV แจกจ่าย
                    </button>
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-2.5 max-h-[220px] overflow-y-auto">
                    {issuedSlips.map((slip) => (
                      <div
                        key={slip.username}
                        className="bg-white border border-slate-200 rounded-lg p-3 flex items-start justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0 space-y-0.5">
                          <div className="font-semibold text-slate-900 truncate">
                            {slip.displayName}
                          </div>
                          <div className="font-mono text-slate-700">
                            User: <span className="font-bold">{slip.username}</span>
                          </div>
                          <div className="font-mono text-[#0F766E]">
                            Pass: <span className="font-bold">{slip.temporaryPassword}</span>
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={() => handleCopySlip(slip)}
                          aria-label={`คัดลอกรหัสผ่านของ ${slip.username}`}
                          className="p-1.5 text-slate-500 hover:text-[#0F2A4A] cursor-pointer shrink-0"
                        >
                          {copiedKey === slip.username ? (
                            <Check className="w-4 h-4 text-emerald-700" />
                          ) : (
                            <Copy className="w-4 h-4" />
                          )}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {/* Bulk CSV Account Import Card */}
              <div className="border border-sky-200 bg-sky-50/40 rounded-xl p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-sm font-semibold text-slate-900 flex items-center gap-1.5">
                      <FileSpreadsheet className="w-4 h-4 text-[#08347A]" aria-hidden="true" />
                      นำเข้าบัญชีผู้ใช้และออกรหัสผ่านจาก CSV (Bulk Member Import)
                    </div>
                    <p className="text-xs text-slate-500 mt-0.5">
                      อัปโหลดรายชื่อนักศึกษาแพทย์หรืออาจารย์แพทย์จากไฟล์ .csv เพื่อสร้างบัญชีและรับใบแจ้งรหัสผ่านทีเดียวทั้งรุ่น
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={handleDownloadSampleAccountCsv}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#0F2A4A] bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      ดาวน์โหลด CSV ตัวอย่าง
                    </button>
                    <button
                      type="button"
                      onClick={() => setShowCsvPanel((v) => !v)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#08347A] hover:bg-[#0D58CF] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      {showCsvPanel ? 'ซ่อนแผงนำเข้า CSV' : 'เลือกไฟล์ CSV นำเข้า'}
                    </button>
                  </div>
                </div>

                {showCsvPanel && (
                  <div className="pt-2 border-t border-sky-200/80 space-y-3">
                    <input
                      ref={csvAccountFileRef}
                      type="file"
                      accept=".csv,text/csv"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleUploadAccountCsv(file);
                        e.target.value = '';
                      }}
                      className="hidden"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2 bg-white border border-slate-200 rounded-lg p-3">
                      <div className="text-xs text-slate-600">
                        {csvFilename ? (
                          <span>
                            ไฟล์ที่เลือก: <strong className="text-slate-900">{csvFilename}</strong>{' '}
                            (<span className="tabular-nums">{csvImportRows.length}</span> แถวพร้อมนำเข้า)
                          </span>
                        ) : (
                          'รองรับคอลัมน์ username, displayName, role (student/faculty/course_officer), studentId, department, positionTitle, email, phone, customPassword'
                        )}
                      </div>
                      <button
                        type="button"
                        onClick={() => csvAccountFileRef.current?.click()}
                        className="px-3 py-1.5 text-xs font-medium text-[#08347A] bg-sky-50 border border-sky-200 rounded-md hover:bg-sky-100 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        อัปโหลดไฟล์ .csv
                      </button>
                    </div>

                    {csvParseWarnings.length > 0 && (
                      <div className="p-2.5 bg-amber-50 border border-amber-200 rounded-lg text-[11px] text-amber-900 space-y-0.5">
                        {csvParseWarnings.map((w, idx) => (
                          <div key={idx}>{w}</div>
                        ))}
                      </div>
                    )}

                    {csvImportRows.length > 0 && (
                      <div className="space-y-2.5">
                        <div className="max-h-44 overflow-auto border border-slate-200 rounded-lg bg-white">
                          <table className="w-full text-left border-collapse text-xs">
                            <thead>
                              <tr className="bg-slate-50 border-b border-slate-200 text-slate-600">
                                <th className="py-2 px-3">Username</th>
                                <th className="py-2 px-3">ชื่อ-สกุล</th>
                                <th className="py-2 px-3">บทบาท</th>
                                <th className="py-2 px-3">กลุ่มงาน / รหัส</th>
                                <th className="py-2 px-3">รหัสผ่าน</th>
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200">
                              {csvImportRows.slice(0, 20).map((row, idx) => (
                                <tr key={`${row.username}-${idx}`}>
                                  <td className="py-1.5 px-3 font-mono font-semibold text-[#0F2A4A]">
                                    {row.username}
                                  </td>
                                  <td className="py-1.5 px-3 text-slate-900">{row.displayName}</td>
                                  <td className="py-1.5 px-3 text-slate-600">{ROLE_LABELS[row.role]}</td>
                                  <td className="py-1.5 px-3 text-slate-500">
                                    {row.studentId || row.department || '-'}
                                  </td>
                                  <td className="py-1.5 px-3 font-mono text-[#0F766E]">
                                    {row.customPassword ? 'กำหนดเอง' : 'สุ่มอัตโนมัติ'}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                        <div className="flex justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setCsvImportRows([]);
                              setCsvFilename(null);
                              setCsvParseWarnings([]);
                            }}
                            className="px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                          >
                            ล้างรายการ
                          </button>
                          <button
                            type="button"
                            disabled={csvImporting}
                            onClick={() => void handleExecuteCsvAccountImport()}
                            className="px-4 py-1.5 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625B] rounded-lg cursor-pointer disabled:opacity-60"
                          >
                            {csvImporting
                              ? 'กำลังสร้างบัญชี...'
                              : `ยืนยันสร้างบัญชี ${csvImportRows.length} รายการ & ออกใบแจ้งรหัสผ่าน`}
                          </button>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>

              {/* Create New Member Form (CRUD: Create) */}
              <form
                onSubmit={handleCreateCustomAccount}
                className="border border-slate-200 rounded-xl p-4 space-y-3 bg-white"
              >
                <div className="text-xs font-semibold text-slate-900 flex items-center gap-1.5">
                  <UserPlus className="w-4 h-4 text-[#0F2A4A]" aria-hidden="true" />
                  เพิ่มสมาชิกใหม่และข้อมูลส่วนตัวครบถ้วน (Create Member)
                </div>

                <MemberPhotoEditor
                  label="รูปประจำตัวสมาชิกใหม่"
                  displayName={newUserDisplayName || customIssueUsername || 'สมาชิกใหม่'}
                  studentId={newUserRole === 'student' ? newUserStudentId : undefined}
                  photoUrl={newUserPhotoUrl}
                  onChange={setNewUserPhotoUrl}
                />

                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                  <input
                    type="text"
                    required
                    value={customIssueUsername}
                    onChange={(e) => setCustomIssueUsername(e.target.value)}
                    placeholder="Username * (เช่น dr_wichai)"
                    className="px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                  />
                  <input
                    type="text"
                    required
                    value={newUserDisplayName}
                    onChange={(e) => setNewUserDisplayName(e.target.value)}
                    placeholder="ชื่อ-สกุล * (เช่น นพ. วิชัย สุขใจ)"
                    className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  />
                  <select
                    value={newUserRole}
                    onChange={(e) => setNewUserRole(e.target.value as UserRole)}
                    className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="student">ระดับ 1: นักศึกษาแพทย์</option>
                    <option value="faculty">ระดับ 2: อาจารย์แพทย์</option>
                    {authUser?.role === 'admin' && (
                      <>
                        <option value="course_officer">ระดับ 3A: นักวิชาการประจำรายวิชา</option>
                        <option value="admin">ระดับ 3B: แอดมิน / ประธานฯ</option>
                      </>
                    )}
                  </select>
                  <input
                    type="text"
                    value={newUserPositionTitle}
                    onChange={(e) => setNewUserPositionTitle(e.target.value)}
                    placeholder="ตำแหน่ง (เช่น อาจารย์แพทย์, นศพ.ปี 6)"
                    className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  />
                  <input
                    type="text"
                    list="surin-mec-dept-list"
                    value={newUserDepartment}
                    onChange={(e) => setNewUserDepartment(e.target.value)}
                    placeholder="กลุ่มงาน / หน่วยงาน"
                    className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  />
                  <input
                    type="text"
                    value={newUserAffiliation}
                    onChange={(e) => setNewUserAffiliation(e.target.value)}
                    placeholder="สังกัด / รายละเอียดชั้นปี"
                    className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  />
                  <input
                    type="text"
                    value={newUserPhone}
                    onChange={(e) => setNewUserPhone(e.target.value)}
                    placeholder="เบอร์โทรศัพท์ / ภายใน"
                    className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  />
                  <input
                    type="email"
                    value={newUserEmail}
                    onChange={(e) => setNewUserEmail(e.target.value)}
                    placeholder="อีเมลติดต่อ (ถ้ามี)"
                    className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  />
                  <input
                    type="text"
                    value={newUserLicenseOrCode}
                    onChange={(e) => setNewUserLicenseOrCode(e.target.value)}
                    placeholder="เลข ว. / รหัสพนักงาน"
                    className="px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                  />
                  {newUserRole === 'student' ? (
                    <input
                      type="text"
                      value={newUserStudentId}
                      onChange={(e) => setNewUserStudentId(e.target.value)}
                      placeholder="รหัสนักศึกษา (เช่น 66104099)"
                      className="px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                    />
                  ) : (
                    <input
                      type="text"
                      value={newUserCourseCodes}
                      onChange={(e) => setNewUserCourseCodes(e.target.value)}
                      placeholder="รหัสวิชาที่รับผิดชอบ (คั่นด้วย ,)"
                      className="px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                    />
                  )}
                  <select
                    value={newUserStatus}
                    onChange={(e) => setNewUserStatus(e.target.value as MemberAccountStatus)}
                    className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="ใช้งานปกติ">สถานะ: ใช้งานปกติ</option>
                    <option value="ลาศึกษาต่อ/ประชุม">สถานะ: ลาศึกษาต่อ/ประชุม</option>
                  </select>
                  <input
                    type="text"
                    value={customIssuePassword}
                    onChange={(e) => setCustomIssuePassword(e.target.value)}
                    placeholder="รหัสผ่าน (>=8 ตัว หรือเว้นว่างเพื่อสุ่ม)"
                    className="px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                  />
                  <input
                    type="text"
                    value={newUserNotes}
                    onChange={(e) => setNewUserNotes(e.target.value)}
                    placeholder="หมายเหตุเพิ่มเติมเกี่ยวกับสมาชิก (ถ้ามี)"
                    className="px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg sm:col-span-2 lg:col-span-3"
                  />
                  <button
                    type="submit"
                    className="px-3 py-2 text-xs font-semibold text-white bg-[#0F2A4A] rounded-lg hover:bg-[#163B66] cursor-pointer whitespace-nowrap"
                  >
                    เพิ่มสมาชิกและออกรหัส
                  </button>
                </div>

                <datalist id="surin-mec-dept-list">
                  {DEPARTMENT_SUGGESTIONS.map((dept) => (
                    <option key={dept} value={dept} />
                  ))}
                </datalist>
              </form>

              {/* Existing User Directory */}
              <div className="border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-4 py-3 bg-slate-50 border-b border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="relative flex-1 max-w-xs">
                    <Search
                      className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      type="text"
                      value={manageSearch}
                      onChange={(e) => setManageSearch(e.target.value)}
                      placeholder="ค้นหาชื่อ หรือ Username..."
                      className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                  <select
                    value={manageRoleFilter}
                    onChange={(e) => setManageRoleFilter(e.target.value as 'all' | UserRole)}
                    className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="all">ทุกบทบาท ({managedUsers.length})</option>
                    <option value="student">นักศึกษาแพทย์</option>
                    <option value="faculty">อาจารย์แพทย์</option>
                    <option value="course_officer">นักวิชาการประจำรายวิชา</option>
                    <option value="admin">แอดมิน</option>
                  </select>
                </div>

                <div className="divide-y divide-slate-200 max-h-[420px] overflow-y-auto">
                  {filteredManagedUsers.map((u) => {
                    const isEditing = editingUsername === u.username;
                    const isConfirmingDelete = confirmDeleteUsername === u.username;
                    const isSelf = authUser?.username === u.username;
                    const statusLabel: MemberAccountStatus = u.status ?? 'ใช้งานปกติ';

                    return (
                      <div key={u.username} className="px-4 py-3 text-xs space-y-2.5">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                          <div className="flex items-start gap-3 min-w-0">
                            <StudentAvatar
                              photoUrl={u.photoUrl}
                              studentId={u.studentId}
                              studentName={u.displayName}
                              studentPhotos={studentPhotos}
                              size="md"
                            />
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span className="font-semibold text-slate-900">
                                  {u.displayName}
                                </span>
                                <span className="font-mono text-[#0F766E]">@{u.username}</span>
                                {u.studentId && (
                                  <span className="font-mono text-[11px] text-slate-500">
                                    รหัส {u.studentId}
                                  </span>
                                )}
                                {u.licenseOrCode && (
                                  <span className="font-mono text-[11px] text-[#08347A]">
                                    [{u.licenseOrCode}]
                                  </span>
                                )}
                                <span
                                  className={`px-1.5 py-0.5 text-[10px] font-medium rounded-md border ${STATUS_BADGE_CLASS[statusLabel]}`}
                                >
                                  {statusLabel}
                                </span>
                              </div>
                              <div className="text-[11px] text-slate-500 truncate mt-0.5">
                                {ROLE_LABELS[u.role]}
                                {u.positionTitle ? ` · ${u.positionTitle}` : ''}
                                {u.department ? ` · ${u.department}` : ''}
                                {u.affiliation ? ` · ${u.affiliation}` : ''}
                                {u.assignedCourseCodes && u.assignedCourseCodes.length > 0 && (
                                  <span className="font-mono text-[#0F2A4A]">
                                    {' '}· วิชา: {u.assignedCourseCodes.join(', ')}
                                  </span>
                                )}
                              </div>
                              {(u.phone || u.email || u.notes) && (
                                <div className="text-[11px] text-slate-500 truncate mt-0.5">
                                  {u.phone ? `โทร: ${u.phone}` : ''}
                                  {u.phone && u.email ? ' · ' : ''}
                                  {u.email ? `อีเมล: ${u.email}` : ''}
                                  {(u.phone || u.email) && u.notes ? ' · ' : ''}
                                  {u.notes ? `หมายเหตุ: ${u.notes}` : ''}
                                </div>
                              )}
                            </div>
                          </div>

                          <div className="flex flex-wrap items-center gap-2 shrink-0">
                            <span
                              className={`text-[11px] font-medium ${
                                u.hasPasswordSet ? 'text-emerald-700' : 'text-amber-700'
                              }`}
                            >
                              {u.hasPasswordSet ? 'มีรหัสผ่านแล้ว' : 'ยังไม่ตั้งรหัส'}
                            </span>

                            <button
                              type="button"
                              onClick={() =>
                                isEditing ? setEditingUsername(null) : handleStartEditUser(u)
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer whitespace-nowrap"
                            >
                              <Pencil className="w-3 h-3" aria-hidden="true" />
                              <span>{isEditing ? 'ปิดแก้ไข' : 'แก้ไขข้อมูล'}</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => void handleIssueCredential(u.username)}
                              className="px-2.5 py-1 text-xs font-medium text-[#0F2A4A] bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer whitespace-nowrap"
                            >
                              {u.hasPasswordSet ? 'รีเซ็ตรหัสผ่าน' : 'ออกรหัสผ่าน'}
                            </button>

                            {!isSelf && (
                              isConfirmingDelete ? (
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    disabled={deletingUsername === u.username}
                                    onClick={() => void handleDeleteUser(u.username)}
                                    className="px-2.5 py-1 text-xs font-semibold text-white bg-rose-600 hover:bg-rose-700 rounded-md cursor-pointer whitespace-nowrap disabled:opacity-60"
                                  >
                                    {deletingUsername === u.username ? 'กำลังลบ...' : 'ยืนยันลบ'}
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteUsername(null)}
                                    className="px-2 py-1 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-md cursor-pointer whitespace-nowrap"
                                  >
                                    ยกเลิก
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setEditingUsername(null);
                                    setConfirmDeleteUsername(u.username);
                                  }}
                                  className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded-md cursor-pointer whitespace-nowrap"
                                >
                                  <Trash2 className="w-3 h-3" aria-hidden="true" />
                                  <span>ลบ</span>
                                </button>
                              )
                            )}
                          </div>
                        </div>

                        {isEditing && (
                          <form
                            onSubmit={handleSaveEditUser}
                            className="p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-3"
                          >
                            <MemberPhotoEditor
                              label={`รูปประจำตัวของ ${u.displayName}`}
                              displayName={editDisplayName || u.displayName}
                              studentId={editRole === 'student' ? editStudentId : undefined}
                              photoUrl={editPhotoUrl}
                              onChange={setEditPhotoUrl}
                            />

                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
                              <div>
                                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                                  ชื่อ-สกุล *
                                </label>
                                <input
                                  type="text"
                                  required
                                  value={editDisplayName}
                                  onChange={(e) => setEditDisplayName(e.target.value)}
                                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                                  บทบาท / ระดับสิทธิ์
                                </label>
                                <select
                                  value={editRole}
                                  disabled={isSelf}
                                  onChange={(e) => setEditRole(e.target.value as UserRole)}
                                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md disabled:opacity-60"
                                >
                                  <option value="student">ระดับ 1: นักศึกษาแพทย์</option>
                                  <option value="faculty">ระดับ 2: อาจารย์แพทย์</option>
                                  {authUser?.role === 'admin' && (
                                    <>
                                      <option value="course_officer">ระดับ 3A: นักวิชาการรายวิชา</option>
                                      <option value="admin">ระดับ 3B: แอดมิน / ประธานฯ</option>
                                    </>
                                  )}
                                </select>
                              </div>
                              <div>
                                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                                  ตำแหน่ง
                                </label>
                                <input
                                  type="text"
                                  value={editPositionTitle}
                                  onChange={(e) => setEditPositionTitle(e.target.value)}
                                  placeholder="เช่น อาจารย์แพทย์, นศพ.ปี 6"
                                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                                  กลุ่มงาน / หน่วยงาน
                                </label>
                                <input
                                  type="text"
                                  list="surin-mec-dept-list"
                                  value={editDepartment}
                                  onChange={(e) => setEditDepartment(e.target.value)}
                                  placeholder="เช่น กลุ่มงานอายุรศาสตร์"
                                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                                  สังกัด / ชั้นปี
                                </label>
                                <input
                                  type="text"
                                  value={editAffiliation}
                                  onChange={(e) => setEditAffiliation(e.target.value)}
                                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                                  เบอร์โทรศัพท์ / ภายใน
                                </label>
                                <input
                                  type="text"
                                  value={editPhone}
                                  onChange={(e) => setEditPhone(e.target.value)}
                                  placeholder="เช่น ภายใน 2101"
                                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                                  อีเมล
                                </label>
                                <input
                                  type="email"
                                  value={editEmail}
                                  onChange={(e) => setEditEmail(e.target.value)}
                                  placeholder="example@surinhospital.go.th"
                                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                                  เลข ว. / รหัสประจำตัว
                                </label>
                                <input
                                  type="text"
                                  value={editLicenseOrCode}
                                  onChange={(e) => setEditLicenseOrCode(e.target.value)}
                                  placeholder="เช่น ว.41208"
                                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                                  {editRole === 'student' ? 'รหัสนักศึกษา' : 'รหัสวิชาที่รับผิดชอบ'}
                                </label>
                                {editRole === 'student' ? (
                                  <input
                                    type="text"
                                    value={editStudentId}
                                    onChange={(e) => setEditStudentId(e.target.value)}
                                    placeholder="เช่น 64104218"
                                    className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                                  />
                                ) : (
                                  <input
                                    type="text"
                                    value={editCourseCodes}
                                    onChange={(e) => setEditCourseCodes(e.target.value)}
                                    placeholder="เช่น SUR-MED-401"
                                    className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                                  />
                                )}
                              </div>
                              <div>
                                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                                  สถานะบัญชี
                                </label>
                                <select
                                  value={editStatus}
                                  onChange={(e) =>
                                    setEditStatus(e.target.value as MemberAccountStatus)
                                  }
                                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                                >
                                  <option value="ใช้งานปกติ">ใช้งานปกติ</option>
                                  <option value="ลาศึกษาต่อ/ประชุม">ลาศึกษาต่อ/ประชุม</option>
                                  {!isSelf && (
                                    <option value="ระงับชั่วคราว">ระงับชั่วคราว</option>
                                  )}
                                </select>
                              </div>
                              <div>
                                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                                  กำหนดรหัสผ่านใหม่ (ถ้าต้องการเปลี่ยน)
                                </label>
                                <input
                                  type="text"
                                  value={editNewPassword}
                                  onChange={(e) => setEditNewPassword(e.target.value)}
                                  placeholder="เว้นว่างถ้าไม่เปลี่ยน (>=8 ตัว)"
                                  className="w-full px-2.5 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-md"
                                />
                              </div>
                              <div>
                                <label className="block text-[11px] font-medium text-slate-600 mb-1">
                                  หมายเหตุ
                                </label>
                                <input
                                  type="text"
                                  value={editNotes}
                                  onChange={(e) => setEditNotes(e.target.value)}
                                  placeholder="บันทึกเพิ่มเติม..."
                                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                                />
                              </div>
                            </div>

                            <div className="flex items-center justify-end gap-2 pt-1">
                              <button
                                type="button"
                                onClick={() => setEditingUsername(null)}
                                className="px-3 py-1.5 text-xs font-medium text-slate-600 bg-white border border-slate-300 hover:bg-slate-100 rounded-md cursor-pointer"
                              >
                                ยกเลิก
                              </button>
                              <button
                                type="submit"
                                disabled={savingEdit}
                                className="inline-flex items-center justify-center gap-1 px-4 py-1.5 text-xs font-semibold text-white bg-[#0D9488] hover:bg-[#0F766E] rounded-md cursor-pointer whitespace-nowrap disabled:opacity-60"
                              >
                                <Save className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{savingEdit ? 'กำลังบันทึก...' : 'บันทึกการแก้ไขทั้งหมด'}</span>
                              </button>
                            </div>
                          </form>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {activeTab === 'password' && authUser && (
            <form
              onSubmit={handleChangeOwnPassword}
              className="max-w-md mx-auto bg-slate-50 border border-slate-200 rounded-xl p-6 space-y-4"
            >
              <h3 className="text-base font-semibold text-slate-900">
                เปลี่ยนรหัสผ่านส่วนตัว ({authUser.username})
              </h3>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  รหัสผ่านปัจจุบัน
                </label>
                <input
                  type="password"
                  required
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  รหัสผ่านใหม่ (อย่างน้อย 8 ตัวอักษร)
                </label>
                <input
                  type="password"
                  required
                  minLength={8}
                  value={newOwnPassword}
                  onChange={(e) => setNewOwnPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                />
              </div>
              {pwError && <div className="text-xs text-rose-700 font-medium">{pwError}</div>}
              {pwMessage && (
                <div className="text-xs text-emerald-700 font-medium">{pwMessage}</div>
              )}
              <button
                type="submit"
                className="w-full py-2.5 text-sm font-medium text-white bg-[#0F2A4A] rounded-lg hover:bg-[#163B66] cursor-pointer"
              >
                บันทึกรหัสผ่านใหม่
              </button>
            </form>
          )}
        </div>
      </div>
  );

  if (embedded) {
    return cardBody;
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="ระบบเข้าสู่ระบบและจัดการบัญชีผู้ใช้ ศพค. รพ.สุรินทร์"
    >
      {cardBody}
    </div>
  );
}
