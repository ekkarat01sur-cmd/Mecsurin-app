import { useState } from 'react';
import { Lock, LogOut, ShieldCheck } from 'lucide-react';
import { AuthUserProfile } from '../types/medicalSchool';
import { loginAccount } from '../utils/authClient';

interface IdleAutoLockOverlayProps {
  isLocked: boolean;
  lockReason?: 'idle' | 'manual';
  timeoutMinutes: number;
  authUser: AuthUserProfile | null;
  siteName: string;
  onUnlock: () => void;
  onLogout: () => void;
}

export function IdleAutoLockOverlay({
  isLocked,
  lockReason = 'idle',
  timeoutMinutes,
  authUser,
  siteName,
  onUnlock,
  onLogout,
}: IdleAutoLockOverlayProps) {
  const [password, setPassword] = useState('');
  const [checking, setChecking] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  if (!isLocked || !authUser) return null;

  const handleUnlockSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) {
      setErrorMsg('กรุณากรอกรหัสผ่านบัญชีของท่านเพื่อปลดล็อกหน้าจอ');
      return;
    }
    setChecking(true);
    setErrorMsg(null);
    const res = await loginAccount(authUser.username, password);
    setChecking(false);
    if (res.ok) {
      setPassword('');
      setErrorMsg(null);
      onUnlock();
      return;
    }
    setErrorMsg(res.error || 'รหัสผ่านไม่ถูกต้อง กรุณาตรวจสอบอีกครั้ง');
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#04183B]/92 backdrop-blur-md p-4"
      role="dialog"
      aria-modal="true"
      aria-label="หน้าจอถูกล็อกเพื่อความปลอดภัยข้อมูล PDPA"
    >
      <div className="bg-white rounded-2xl border border-sky-200 shadow-2xl w-full max-w-md p-6 sm:p-8 space-y-5 animate-med-fade-up">
        <div className="flex items-start gap-3.5 pb-4 border-b border-slate-200">
          <div className="w-11 h-11 rounded-xl bg-[#04183B] text-[#38BDF8] flex items-center justify-center shrink-0">
            <Lock className="w-5 h-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <div className="text-xs font-semibold text-[#0284C7] truncate">{siteName}</div>
            <h2 className="font-serif text-lg font-bold text-[#091E42] mt-0.5">
              ล็อกหน้าจอเครื่องปฏิบัติงานคลินิก (Terminal Lock)
            </h2>
          </div>
        </div>

        <div className="bg-sky-50/70 border border-sky-200 rounded-xl p-4 space-y-1 text-xs text-slate-700">
          <div className="flex items-center gap-1.5 font-semibold text-[#08347A]">
            <ShieldCheck className="w-4 h-4 text-[#0284C7]" aria-hidden="true" />
            <span>
              {lockReason === 'manual'
                ? 'ท่านได้กดล็อกหน้าจอชั่วคราวด้วยตนเอง'
                : `หน้าจอถูกล็อกอัตโนมัติหลังไม่มีการใช้งานครบ ${timeoutMinutes} นาที`}
            </span>
          </div>
          <p className="text-slate-600 leading-relaxed">
            ข้อมูลแบบประเมิน E-Logbook และเอกสารที่เปิดค้างไว้ยังคงปลอดภัยบนเครื่องนี้
            กรุณายืนยันรหัสผ่านบัญชี <span className="font-mono font-semibold">@{authUser.username}</span> เพื่อใช้งานต่อ
          </p>
        </div>

        <form onSubmit={handleUnlockSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="idle-unlock-password"
              className="block text-xs font-semibold text-slate-700 mb-1.5"
            >
              รหัสผ่านของ {authUser.displayName} (@{authUser.username})
            </label>
            <input
              id="idle-unlock-password"
              type="password"
              autoFocus
              value={password}
              onChange={(e) => {
                setPassword(e.target.value);
                setErrorMsg(null);
              }}
              placeholder="กรอกรหัสผ่านของบัญชีนี้..."
              className="w-full px-3.5 py-2.5 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-[#0284C7]/40"
            />
          </div>

          {errorMsg && (
            <div className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
              {errorMsg}
            </div>
          )}

          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
            <button
              type="button"
              onClick={() => {
                setPassword('');
                setErrorMsg(null);
                onLogout();
              }}
              className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2.5 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <LogOut className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ออกจากระบบทั้งหมด</span>
            </button>

            <button
              type="submit"
              disabled={checking}
              className="inline-flex items-center justify-center gap-1.5 px-5 py-2.5 text-xs font-semibold text-white bg-[#08347A] hover:bg-[#0D47A1] rounded-lg cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              <Lock className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{checking ? 'กำลังตรวจสอบ...' : 'ปลดล็อกใช้งานต่อ'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
