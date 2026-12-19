import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  KeyRound,
  Lock,
  LogIn,
  Search,
  ShieldCheck,
  UserCheck,
} from 'lucide-react';
import { AuthUserProfile, UserRole } from '../types/medicalSchool';
import {
  BootstrapDirectoryEntry,
  getBootstrapStatus,
  loginAccount,
  loginWithGoogleFirebaseToken,
  setupAdminAccount,
} from '../utils/authClient';
import { signInWithGoogleFirebase } from '../lib/firebase';
import { upsertUserProfileFirestore } from '../utils/firestorePortalSync';
import { AgencyLogo } from './AgencyLogo';
import { StudentAvatar } from './StudentAvatar';

interface PortalAuthGateProps {
  gatedSection?: 'logbook' | 'assessment' | null;
  siteName?: string;
  logoUrl?: string;
  onAuthenticated: (token: string, user: AuthUserProfile) => void;
  onBackToPublic?: () => void;
}

const ROLE_LABELS: Record<UserRole, string> = {
  student: 'ระดับ 1: นักศึกษาแพทย์',
  faculty: 'ระดับ 2: อาจารย์แพทย์',
  course_officer: 'ระดับ 3A: นักวิชาการประจำรายวิชา',
  admin: 'ระดับ 3B: แอดมิน / ประธานหลักสูตร',
};

const ACCESS_TIERS: Array<{
  role: UserRole;
  level: string;
  title: string;
  scope: string;
}> = [
  {
    role: 'student',
    level: 'ระดับ 1',
    title: 'นักศึกษาแพทย์ (ปี 4–6)',
    scope: 'เข้าถึงตารางเวร คะแนนประเมิน และบันทึก E-Logbook เฉพาะของตนเองเท่านั้น',
  },
  {
    role: 'faculty',
    level: 'ระดับ 2',
    title: 'อาจารย์แพทย์',
    scope: 'กรอกแบบประเมิน Form A–E ตรวจรับรอง E-Logbook และอนุมัติแลกเวร/ใบลา',
  },
  {
    role: 'course_officer',
    level: 'ระดับ 3A',
    title: 'นักวิชาการประจำรายวิชา',
    scope: 'ตั้งค่าหัวข้อประเมิน จัดการรายชื่อนักศึกษา-อาจารย์ในรายวิชาที่รับผิดชอบ',
  },
  {
    role: 'admin',
    level: 'ระดับ 3B',
    title: 'แอดมิน / ประธานหลักสูตร',
    scope: 'กำหนดสัดส่วนเกรด MPL ควบคุมสิทธิ์ทั้งศูนย์ฯ และจัดการสมาชิก (CRUD) ทุกระดับ',
  },
];

export function PortalAuthGate({
  gatedSection = null,
  siteName = 'ศูนย์แพทยศาสตรศึกษาชั้นคลินิก โรงพยาบาลสุรินทร์',
  logoUrl,
  onAuthenticated,
  onBackToPublic,
}: PortalAuthGateProps) {
  const [adminConfigured, setAdminConfigured] = useState(true);
  const [requiresBootstrapPasscode, setRequiresBootstrapPasscode] = useState(false);
  const [directory, setDirectory] = useState<BootstrapDirectoryEntry[]>([]);
  const [staticHostMode, setStaticHostMode] = useState(false);
  const [loadingStatus, setLoadingStatus] = useState(true);

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [loginError, setLoginError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  const [bootstrapPasscode, setBootstrapPasscode] = useState('');
  const [adminNewPassword, setAdminNewPassword] = useState('');
  const [setupError, setSetupError] = useState<string | null>(null);

  const [roleFilter, setRoleFilter] = useState<'all' | UserRole>('all');
  const [directorySearch, setDirectorySearch] = useState('');

  useEffect(() => {
    let active = true;
    const loadStatus = async () => {
      setLoadingStatus(true);
      try {
        const data = await getBootstrapStatus();
        if (!active) return;
        setStaticHostMode(data.mode === 'static');
        setAdminConfigured(data.adminConfigured);
        setRequiresBootstrapPasscode(data.requiresBootstrapPasscode);
        setDirectory(data.accounts);
      } catch {
        if (active) setStaticHostMode(true);
      } finally {
        if (active) setLoadingStatus(false);
      }
    };
    void loadStatus();
    return () => {
      active = false;
    };
  }, []);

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
        setLoginError(data.error ?? 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง');
        return;
      }
      setPassword('');
      onAuthenticated(data.token, data.user);
    } catch {
      setLoginError('เกิดข้อผิดพลาดในการเข้าสู่ระบบ');
    } finally {
      setSubmitting(false);
    }
  };

  const handleGoogleSsoLogin = async () => {
    setLoginError(null);
    setGoogleLoading(true);
    try {
      const fbUser = await signInWithGoogleFirebase();
      if (!fbUser) {
        setLoginError('ยกเลิกการเข้าสู่ระบบด้วย Google หรือเบราว์เซอร์บล็อกป๊อปอัป');
        return;
      }
      const idToken = await fbUser.getIdToken();
      const res = await loginWithGoogleFirebaseToken(idToken);
      if (!res.ok || !res.token || !res.user) {
        setLoginError(
          res.error ??
            'ไม่พบอีเมล Google นี้ในทำเนียบสมาชิก ศศค. กรุณาให้แอดมินผูกอีเมลในบัญชีสมาชิกก่อน'
        );
        return;
      }
      void upsertUserProfileFirestore(res.user);
      onAuthenticated(res.token, res.user);
    } catch {
      setLoginError('ไม่สามารถยืนยันตัวตนผ่าน Google Account ได้ในขณะนี้');
    } finally {
      setGoogleLoading(false);
    }
  };

  const filteredDirectory = useMemo(() => {
    const q = directorySearch.trim().toLowerCase();
    return directory.filter((item) => {
      const matchRole = roleFilter === 'all' ? true : item.role === roleFilter;
      const matchQuery =
        !q ||
        item.username.toLowerCase().includes(q) ||
        item.displayName.toLowerCase().includes(q) ||
        item.affiliation.toLowerCase().includes(q);
      return matchRole && matchQuery;
    });
  }, [directory, roleFilter, directorySearch]);

  const gatedTitle =
    gatedSection === 'logbook'
      ? 'E-Logbook สงวนสิทธิ์เฉพาะสมาชิกที่เข้าสู่ระบบ (PDPA)'
      : gatedSection === 'assessment'
      ? 'ระบบประเมินผล OSCE / EPA สงวนสิทธิ์เฉพาะสมาชิก (PDPA)'
      : siteName;

  const gatedDescription =
    gatedSection === 'logbook'
      ? 'ข้อมูลการบันทึกหัตถการ เคสผู้ป่วยข้างเตียง และลายเซ็นอาจารย์รับรองเป็นข้อมูลส่วนบุคคลและข้อมูลทางคลินิกตาม พ.ร.บ. คุ้มครองข้อมูลส่วนบุคคล (PDPA) กรุณาเข้าสู่ระบบเพื่อใช้งาน E-Logbook'
      : gatedSection === 'assessment'
      ? 'ข้อมูลคะแนนประเมิน OSCE / EPA เกรดรายวิชา (MPL) และบันทึกการสอนทางคลินิกเป็นความลับส่วนบุคคลตาม PDPA กรุณาเข้าสู่ระบบด้วยบัญชีของท่าน'
      : 'ข้อมูลผลประเมิน คะแนนเกรด E-Logbook และข้อมูลส่วนบุคคลถูกแยกตามระดับสิทธิ์อย่างเคร่งครัด กรุณาลงชื่อเข้าสู่ระบบด้วย Username และ Password ประจำบุคคล';

  return (
    <div className="space-y-8 animate-med-fade-up">
      {/* Institutional Auth Banner */}
      <section className="rounded-2xl overflow-hidden luxe-hero-frame">
        <div className="med-hero-surface text-white p-6 sm:p-8 relative overflow-hidden">
          <div className="absolute inset-0 med-hex-grid opacity-55 pointer-events-none" aria-hidden="true" />
          <div
            className="absolute inset-y-0 left-0 w-36 bg-gradient-to-r from-transparent via-white/15 to-transparent pointer-events-none animate-med-scan"
            aria-hidden="true"
          />

          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6 relative z-10">
            <div className="flex items-start gap-4 sm:gap-5 max-w-2xl">
              <AgencyLogo size="lg" logoUrl={logoUrl} alt={`โลโก้ ${siteName}`} className="mt-0.5 animate-med-float" />
              <div className="space-y-2.5">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="inline-flex items-center gap-2 text-xs font-semibold tracking-wide med-text-accent-soft">
                    <Lock className="w-4 h-4" aria-hidden="true" />
                    <span>{siteName} · คุ้มครองข้อมูล PDPA</span>
                  </div>
                  <svg
                    viewBox="0 0 120 24"
                    className="w-20 h-4 med-text-accent-vivid shrink-0"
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
                <h1 className="font-serif text-2xl sm:text-3xl font-bold tracking-tight text-white">
                  {gatedTitle}
                </h1>
                <p className="text-sm text-white/90 leading-relaxed">
                  {gatedDescription}
                </p>
                {onBackToPublic && (
                  <div className="pt-1">
                    <button
                      type="button"
                      onClick={onBackToPublic}
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/25 rounded-lg transition-colors cursor-pointer"
                    >
                      ← กลับไปชมหน้าหลัก / หลักสูตรและเวร / คลังความรู้ (ไม่ต้องล็อกอิน)
                    </button>
                  </div>
                )}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 shrink-0 lg:w-[340px]">
              <div className="rounded-xl luxe-glass-card p-3.5">
                <div className="text-[11px] text-white/80">การแยกสิทธิ์</div>
                <div className="text-base font-bold text-white mt-0.5 tabular-nums">4 ระดับ</div>
                <div className="text-[11px] med-text-accent-soft mt-0.5">ระดับ 1 – 3B</div>
              </div>
              <div className="rounded-xl luxe-glass-card p-3.5">
                <div className="text-[11px] text-white/80">บัญชีในระบบ</div>
                <div className="text-base font-bold text-white mt-0.5 tabular-nums">
                  {loadingStatus ? '...' : `${directory.length} บัญชี`}
                </div>
                <div className="text-[11px] med-text-accent-soft mt-0.5">ยืนยันตัวตนก่อนใช้งาน</div>
              </div>
            </div>
          </div>
        </div>
        <div className="med-gold-hairline" aria-hidden="true" />
      </section>

      {/* Static Host Info Banner (GitHub Pages / Static Hosting local Web Crypto mode) */}
      {staticHostMode && (
        <div className="rounded-xl med-soft-panel p-4 flex items-start gap-3">
          <AlertTriangle className="w-4 h-4 med-text-primary shrink-0 mt-0.5" aria-hidden="true" />
          <div className="space-y-0.5 text-xs med-text-deep">
            <div className="font-semibold">
              กำลังทำงานในโหมดเบราว์เซอร์สำหรับโฮสต์ Static (เช่น GitHub Pages)
            </div>
            <p className="med-text-primary leading-relaxed">
              ระบบได้เปิดใช้งานการยืนยันตัวตนและจัดการสมาชิก (CRUD) ผ่าน Web Crypto (PBKDF2) บนเบราว์เซอร์ให้โดยอัตโนมัติ
              ท่านสามารถตั้งรหัสผ่าน <span className="font-mono font-semibold">admin</span> และเข้าสู่ระบบได้ทันที
            </p>
          </div>
        </div>
      )}

      {/* First-Run Admin Setup (shown only when admin has not been initialized yet) */}
      {!adminConfigured && (
        <form
          onSubmit={handleFirstRunAdminSetup}
          className="clinical-surface rounded-2xl p-6 med-soft-panel space-y-4"
        >
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl med-bg-deep med-text-accent-soft flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <div>
              <div className="text-xs font-semibold med-text-primary">
                ตั้งค่าความปลอดภัยเริ่มต้น (First-Run Administrator Setup)
              </div>
              <h2 className="text-base sm:text-lg font-semibold med-text-deep mt-0.5">
                กำหนดรหัสผ่านแรกเข้าสำหรับผู้ดูแลระบบ (Username: <span className="font-mono">admin</span>)
              </h2>
              <p className="text-xs text-slate-600 mt-1">
                เมื่อตั้งรหัสผ่าน <span className="font-mono font-semibold">admin</span> เสร็จสิ้น ระบบจะเข้าสู่ระบบในระดับ 3B ทันที เพื่อให้ท่านเพิ่ม/แก้ไข/ลบสมาชิกและออกรหัสผ่านให้บุคลากรในศูนย์ฯ ได้
              </p>
            </div>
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
                กำหนดรหัสผ่านใหม่สำหรับ admin (อย่างน้อย 8 ตัวอักษร)
              </label>
              <input
                type="password"
                required
                minLength={8}
                value={adminNewPassword}
                onChange={(e) => setAdminNewPassword(e.target.value)}
                placeholder="ตั้งรหัสผ่านผู้ดูแลระบบอย่างน้อย 8 ตัวอักษร..."
                className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          {setupError && <div className="text-xs text-rose-700 font-medium">{setupError}</div>}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold med-btn-primary rounded-lg transition-colors cursor-pointer disabled:opacity-60"
          >
            <KeyRound className="w-4 h-4 med-text-accent-soft" aria-hidden="true" />
            <span>{submitting ? 'กำลังตั้งค่า...' : 'ตั้งรหัส admin และเข้าสู่ระบบ'}</span>
          </button>
        </form>
      )}

      {/* Main Sign-In Card + Username Directory Lookup */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleLogin}
          className="lg:col-span-5 clinical-surface clinical-surface-interactive rounded-2xl p-6 space-y-4"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg med-bg-deep med-text-accent-soft flex items-center justify-center shrink-0 shadow-xs">
              <LogIn className="w-4 h-4" aria-hidden="true" />
            </div>
            <div>
              <h2 className="text-base font-semibold med-text-deep">
                เข้าสู่ระบบ (Sign In)
              </h2>
              <p className="text-xs text-slate-500">
                สิทธิ์การเข้าถึงข้อมูลจะเปิดตามบัญชีที่เข้าสู่ระบบเท่านั้น
              </p>
            </div>
          </div>

          <div>
            <label
              htmlFor="gate-username"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              ชื่อผู้ใช้ (Username)
            </label>
            <input
              id="gate-username"
              type="text"
              required
              autoComplete="username"
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              placeholder="เช่น admin, off_ped, dr_ekkarat, std_64104218"
              className="w-full px-3 py-2.5 text-sm font-mono bg-white border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label
              htmlFor="gate-password"
              className="block text-xs font-medium text-slate-700 mb-1"
            >
              รหัสผ่าน (Password)
            </label>
            <input
              id="gate-password"
              type="password"
              required
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="กรอกรหัสผ่านของท่าน..."
              className="w-full px-3 py-2.5 text-sm bg-white border border-slate-300 rounded-lg"
            />
          </div>

          {loginError && (
            <div className="p-3 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
              {loginError}
            </div>
          )}

          <button
            type="submit"
            disabled={submitting || googleLoading}
            className="w-full py-2.5 text-sm font-semibold med-btn-primary rounded-lg transition-all duration-200 cursor-pointer disabled:opacity-50"
          >
            {submitting ? 'กำลังตรวจสอบสิทธิ์...' : 'เข้าสู่ระบบ'}
          </button>

          <div className="relative flex items-center py-0.5">
            <div className="flex-grow border-t border-slate-200" />
            <span className="shrink-0 mx-2.5 text-[11px] font-medium text-slate-400">
              หรือเชื่อมโยงสิทธิ์ด้วย Google SSO
            </span>
            <div className="flex-grow border-t border-slate-200" />
          </div>

          <button
            type="button"
            disabled={submitting || googleLoading}
            onClick={() => void handleGoogleSsoLogin()}
            className="w-full py-2.5 px-3 text-xs sm:text-sm font-semibold text-slate-800 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 transition-colors"
          >
            <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
              <path
                fill="#4285F4"
                d="M23.745 12.27c0-.79-.07-1.54-.19-2.27H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-8.97Z"
              />
              <path
                fill="#34A853"
                d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
              />
              <path
                fill="#FBBC05"
                d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
              />
              <path
                fill="#EA4335"
                d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
              />
            </svg>
            <span className="whitespace-nowrap">
              {googleLoading
                ? 'กำลังยืนยัน Google Account...'
                : 'เข้าสู่ระบบด้วย Google Account (SSO)'}
            </span>
          </button>
        </form>

        {/* Public Username Directory (no clinical/score data exposed) */}
        <div className="lg:col-span-7 clinical-surface rounded-2xl overflow-hidden">
          <div className="px-5 py-4 med-bg-soft border-b med-soft-divider flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-semibold med-text-deep flex items-center gap-1.5">
                <UserCheck className="w-4 h-4 med-text-primary" aria-hidden="true" />
                <span>รายชื่อ Username ในระบบ (คลิกเพื่อกรอกชื่อผู้ใช้)</span>
              </h3>
              <p className="text-[11px] text-slate-500 mt-0.5">
                แสดงเฉพาะชื่อผู้ใช้และบทบาทเพื่อช่วยกรอก Username (ไม่แสดงข้อมูลคลินิกหรือผลคะแนน)
              </p>
            </div>
            <div className="flex items-center gap-2">
              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={directorySearch}
                  onChange={(e) => setDirectorySearch(e.target.value)}
                  placeholder="ค้นหาชื่อ..."
                  className="pl-8 pr-2.5 py-1.5 text-xs bg-white border med-border-soft rounded-lg w-36 sm:w-44"
                />
              </div>
              <select
                value={roleFilter}
                onChange={(e) => setRoleFilter(e.target.value as 'all' | UserRole)}
                className="px-2.5 py-1.5 text-xs bg-white border med-border-soft rounded-lg"
              >
                <option value="all">ทุกบทบาท</option>
                <option value="admin">แอดมิน (3B)</option>
                <option value="course_officer">นักวิชาการ (3A)</option>
                <option value="faculty">อาจารย์แพทย์ (2)</option>
                <option value="student">นักศึกษาแพทย์ (1)</option>
              </select>
            </div>
          </div>

          <div className="divide-y med-soft-divider max-h-[300px] overflow-y-auto">
            {filteredDirectory.length === 0 ? (
              <div className="px-5 py-8 text-center text-xs text-slate-500">
                {loadingStatus
                  ? 'กำลังโหลดรายชื่อบัญชี...'
                  : 'ไม่พบบัญชีที่ตรงกับคำค้นหา'}
              </div>
            ) : (
              filteredDirectory.map((item) => (
                <button
                  key={item.username}
                  type="button"
                  onClick={() => setUsername(item.username)}
                  className="w-full px-5 py-2.5 text-left med-hover-soft transition-colors flex items-center justify-between gap-3 cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <StudentAvatar
                      photoUrl={item.photoUrl}
                      studentId={item.studentId}
                      studentName={item.displayName}
                      studentPhotos={{}}
                      size="sm"
                    />
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 truncate">
                        {item.displayName}
                      </div>
                      <div className="text-[11px] text-slate-500 truncate">
                        {ROLE_LABELS[item.role]}
                        {item.positionTitle ? ` · ${item.positionTitle}` : ''} · {item.affiliation}
                      </div>
                    </div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="font-mono text-xs font-semibold med-text-deep">
                      {item.username}
                    </div>
                    <div className="text-[11px]">
                      {item.hasPasswordSet ? (
                        <span className="med-text-primary font-medium">ตั้งรหัสแล้ว</span>
                      ) : (
                        <span className="text-amber-700 font-medium">รอออกรหัส</span>
                      )}
                    </div>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </div>

      {/* 4 Access Levels Overview */}
      <section className="clinical-surface rounded-2xl p-6 space-y-4">
        <div className="text-sm font-semibold med-text-deep">
          โครงสร้างการแบ่งระดับการเข้าถึงข้อมูลหลังเข้าสู่ระบบ (Role-Based Access Control)
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {ACCESS_TIERS.map((tier) => (
            <div
              key={tier.role}
              className="rounded-xl med-soft-panel p-4 space-y-1.5 clinical-surface-interactive"
            >
              <div className="text-xs font-semibold med-text-primary">{tier.level}</div>
              <div className="text-sm font-semibold med-text-deep">{tier.title}</div>
              <p className="text-xs text-slate-600 leading-relaxed">{tier.scope}</p>
            </div>
          ))}
        </div>
      </section>
    </div>
  );
}
