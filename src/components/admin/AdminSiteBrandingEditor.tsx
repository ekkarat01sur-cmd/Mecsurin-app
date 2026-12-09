import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Globe,
  Image as ImageIcon,
  Palette,
  RotateCcw,
  Sparkles,
  Type,
  Upload,
} from 'lucide-react';
import { PortalTemplateId, SiteBrandingConfig } from '../../types/medicalSchool';
import {
  compressBrandLogoToDataUrl,
  compressFaviconFileToPngDataUrl,
  sanitizeAvatarUrlInput,
  sanitizeFaviconUrlInput,
} from '../../utils/imageUtils';
import {
  DEFAULT_SITE_BRANDING,
  getPortalTemplateMeta,
  PORTAL_TEMPLATE_CATALOG,
  sanitizeSiteBrandingConfig,
} from '../../utils/siteBranding';
import { AgencyLogo } from '../AgencyLogo';

interface AdminSiteBrandingEditorProps {
  branding: SiteBrandingConfig;
  onSaveBranding: (next: SiteBrandingConfig) => void;
  onNotify: (msg: string) => void;
}

export function AdminSiteBrandingEditor({
  branding,
  onSaveBranding,
  onNotify,
}: AdminSiteBrandingEditorProps) {
  const [draft, setDraft] = useState<SiteBrandingConfig>(branding);
  const [logoError, setLogoError] = useState<string | null>(null);
  const [faviconError, setFaviconError] = useState<string | null>(null);
  const logoInputRef = useRef<HTMLInputElement | null>(null);
  const faviconInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraft(branding);
  }, [branding]);

  const activeMeta = getPortalTemplateMeta(draft.templateId);
  const hasUnsavedChanges = JSON.stringify(draft) !== JSON.stringify(branding);

  const safePreviewLogo =
    sanitizeAvatarUrlInput(draft.logoUrl) ?? DEFAULT_SITE_BRANDING.logoUrl;
  const safePreviewFavicon =
    sanitizeFaviconUrlInput(draft.faviconUrl) ?? DEFAULT_SITE_BRANDING.faviconUrl;

  const handleLogoUpload = async (file: File) => {
    setLogoError(null);
    try {
      const compressed = await compressBrandLogoToDataUrl(file, 360);
      setDraft((prev) => ({ ...prev, logoUrl: compressed }));
      onNotify('อัปโหลดภาพโลโก้เข้าตัวอย่างแล้ว กด "บันทึกการตั้งค่าแบรนด์และเทมเพลต" เพื่อใช้งาน');
    } catch (err) {
      setLogoError(err instanceof Error ? err.message : 'ไม่สามารถอัปโหลดไฟล์โลโก้ได้');
    }
  };

  const handleFaviconUpload = async (file: File) => {
    setFaviconError(null);
    try {
      const pngDataUrl = await compressFaviconFileToPngDataUrl(file, 128);
      setDraft((prev) => ({ ...prev, faviconUrl: pngDataUrl }));
      onNotify('แปลงไฟล์ไอคอนเบราว์เซอร์สำเร็จ กด "บันทึกการตั้งค่าแบรนด์และเทมเพลต" เพื่ออัปเดตแท็บเว็บ');
    } catch (err) {
      setFaviconError(
        err instanceof Error ? err.message : 'ไม่สามารถแปลงไฟล์ไอคอนเบราว์เซอร์ได้'
      );
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setLogoError(null);
    setFaviconError(null);

    if (draft.logoUrl.trim() && !sanitizeAvatarUrlInput(draft.logoUrl)) {
      setLogoError('URL โลโก้ไม่ถูกต้อง (รองรับเฉพาะ https://, http://, ./, / หรือไฟล์รูปที่อัปโหลด)');
      return;
    }
    if (draft.faviconUrl.trim() && !sanitizeFaviconUrlInput(draft.faviconUrl)) {
      setFaviconError('URL ไอคอนไม่ถูกต้อง (รองรับเฉพาะ https://, http://, ./, / หรือไฟล์ .png/.ico/.webp)');
      return;
    }

    const sanitized = sanitizeSiteBrandingConfig(draft);
    setDraft(sanitized);
    onSaveBranding(sanitized);
    onNotify('อัปเดตเทมเพลต ชื่อเว็บไซต์ โลโก้ และไอคอนเบราว์เซอร์เรียบร้อยแล้ว');
  };

  const handleResetDefaults = () => {
    setLogoError(null);
    setFaviconError(null);
    const reset = { ...DEFAULT_SITE_BRANDING };
    setDraft(reset);
    onSaveBranding(reset);
    onNotify('คืนค่าเทมเพลต ชื่อเว็บ โลโก้ และไอคอนกลับเป็นค่าเริ่มต้นเรียบร้อยแล้ว');
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-6">
      {/* Top Header Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3.5">
        <div>
          <h3 className="text-sm sm:text-base font-semibold text-slate-900">
            ปรับแต่งเทมเพลตเว็บไซต์ · ชื่อเว็บ · โลโก้ · ไอคอนเว็บบราว์เซอร์ (White-Label Branding)
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            เปลี่ยนธีมสีทั้งระบบ ชื่อเว็บ ชื่อแท็บ โลโก้หน่วยงาน และ Favicon บนแถบบราว์เซอร์ได้ทันที
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {hasUnsavedChanges && (
            <span className="text-[11px] font-semibold text-amber-800 bg-amber-50 border border-amber-200 px-2.5 py-1 rounded-md">
              มีการแก้ไขที่ยังไม่บันทึก
            </span>
          )}
          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>คืนค่าเริ่มต้น</span>
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#091A32] hover:bg-[#0F2A4A] rounded-lg cursor-pointer whitespace-nowrap"
          >
            <Check className="w-3.5 h-3.5" aria-hidden="true" />
            <span>บันทึกการตั้งค่าแบรนด์และเทมเพลต</span>
          </button>
        </div>
      </div>

      {/* Live Browser Tab + Portal Header Preview */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden shadow-xs">
        <div className="px-4 py-2.5 bg-slate-100 border-b border-slate-200 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 rounded-sm bg-rose-400 inline-block" aria-hidden="true" />
            <span className="w-2.5 h-2.5 rounded-sm bg-amber-400 inline-block" aria-hidden="true" />
            <span className="w-2.5 h-2.5 rounded-sm bg-emerald-400 inline-block" aria-hidden="true" />
            {/* Simulated Browser Tab */}
            <div className="ml-2 px-3 py-1 bg-white border border-slate-200 rounded-t-md flex items-center gap-2 max-w-[260px] sm:max-w-[380px] shadow-2xs">
              <img
                src={safePreviewFavicon}
                alt="ตัวอย่างไอคอนแท็บเบราว์เซอร์"
                className="w-4 h-4 rounded-xs object-contain shrink-0"
              />
              <span className="text-[11px] font-medium text-slate-800 truncate">
                {draft.siteName || DEFAULT_SITE_BRANDING.siteName}
              </span>
            </div>
          </div>
          <div className="text-[11px] text-slate-500 hidden sm:block">
            ตัวอย่างแสดงผล: <span className="font-semibold text-slate-800">{activeMeta.nameTh}</span>
          </div>
        </div>

        <div data-template-preview={draft.templateId} className="p-4 med-swatch-canvas">
          <div className="rounded-lg overflow-hidden border border-slate-200/80 shadow-sm">
            <div className="med-swatch-header px-4 py-3 flex items-center justify-between gap-4 text-white">
              <div className="flex items-center gap-2.5 min-w-0">
                <AgencyLogo
                  size="sm"
                  logoUrl={safePreviewLogo}
                  alt={draft.siteShortName || draft.siteName}
                />
                <div className="min-w-0">
                  <div className="font-serif text-sm font-bold truncate">
                    {draft.siteShortName || draft.siteName}
                  </div>
                  <div className="text-[10px] text-white/75 truncate">
                    {draft.siteSubtitle}
                  </div>
                </div>
              </div>
              <div className="px-3 py-1.5 rounded-md text-[11px] font-semibold med-swatch-cta shrink-0">
                บันทึกหัตถการ
              </div>
            </div>
            <div className="h-[2px] med-swatch-accent-bar" aria-hidden="true" />
            <div className="bg-white/95 px-4 py-2.5 flex items-center justify-between text-[11px] text-slate-600">
              <span className="truncate font-medium">
                {draft.siteName || DEFAULT_SITE_BRANDING.siteName}
              </span>
              <span className="text-[10px] text-slate-400 shrink-0">{activeMeta.nameEn}</span>
            </div>
          </div>
        </div>
      </div>

      {/* 1. Template Picker */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
          <h4 className="text-xs sm:text-sm font-bold text-[#091A32] flex items-center gap-2">
            <Palette className="w-4 h-4 text-[#0284C7]" aria-hidden="true" />
            <span>1. เลือกเทมเพลตสีและบรรยากาศเว็บไซต์ ({PORTAL_TEMPLATE_CATALOG.length} เทมเพลต)</span>
          </h4>
          <span className="text-[11px] text-slate-500">
            เปลี่ยนสีแถบนำทาง หน้าปกHero ปุ่มหลัก พื้นหลัง และส่วนท้ายเว็บอัตโนมัติ
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {PORTAL_TEMPLATE_CATALOG.map((tpl) => {
            const selected = draft.templateId === tpl.id;
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() =>
                  setDraft((prev) => ({
                    ...prev,
                    templateId: tpl.id as PortalTemplateId,
                  }))
                }
                className={`text-left rounded-xl border p-3 transition-all cursor-pointer space-y-2.5 ${
                  selected
                    ? 'border-[#08347A] ring-2 ring-[#0284C7]/25 bg-sky-50/40 shadow-sm'
                    : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50/70'
                }`}
              >
                {/* Mini Theme Preview Strip */}
                <div
                  data-template-preview={tpl.id}
                  className="rounded-lg border border-slate-200/80 overflow-hidden med-swatch-canvas shadow-xs"
                >
                  <div className="med-swatch-header px-2.5 py-2 flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span className="w-3 h-3 rounded-xs bg-white/90 inline-block" />
                      <span className="w-14 h-2 rounded-xs bg-white/80 inline-block" />
                    </div>
                    <span className="px-1.5 py-0.5 rounded-xs text-[9px] font-bold med-swatch-cta">
                      CTA
                    </span>
                  </div>
                  <div className="h-[2px] med-swatch-accent-bar" />
                  <div className="p-2 grid grid-cols-3 gap-1.5">
                    <div className="h-5 rounded bg-white border border-slate-200/70 shadow-2xs" />
                    <div className="h-5 rounded bg-white border border-slate-200/70 shadow-2xs" />
                    <div className="h-5 rounded bg-white border border-slate-200/70 shadow-2xs" />
                  </div>
                </div>

                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900">{tpl.nameTh}</span>
                    {selected && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-bold text-[#08347A] bg-sky-100 px-1.5 py-0.5 rounded shrink-0">
                        <Check className="w-3 h-3" aria-hidden="true" />
                        <span>ใช้งานอยู่</span>
                      </span>
                    )}
                  </div>
                  <div className="text-[11px] font-mono text-slate-400">{tpl.nameEn}</div>
                  <p className="text-[11px] text-slate-600 leading-relaxed">{tpl.description}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. Website Name & Subtitle */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <h4 className="text-xs sm:text-sm font-bold text-[#091A32] border-b border-slate-100 pb-2.5 flex items-center gap-2">
          <Type className="w-4 h-4 text-[#0284C7]" aria-hidden="true" />
          <span>2. ชื่อเว็บไซต์และข้อความส่วนหัว-ท้าย (Website Title & Wordmark)</span>
        </h4>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              ชื่อเว็บไซต์หลัก (แสดงบนแท็บบราวเซอร์, แบนเนอร์หน้าหลัก และส่วนท้ายเว็บ)
            </label>
            <input
              type="text"
              required
              maxLength={140}
              value={draft.siteName}
              onChange={(e) => setDraft((p) => ({ ...p, siteName: e.target.value }))}
              placeholder="เช่น ศูนย์แพทยศาสตรศึกษาชั้นคลินิก โรงพยาบาลสุรินทร์"
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              ชื่อย่อบนแถบเมนูบน (Header) และชื่อแอป PWA
            </label>
            <input
              type="text"
              required
              maxLength={64}
              value={draft.siteShortName}
              onChange={(e) => setDraft((p) => ({ ...p, siteShortName: e.target.value }))}
              placeholder="เช่น ศพค. โรงพยาบาลสุรินทร์"
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              คำบรรยายหน่วยงานใต้โลโก้หน้าหลัก (Subtitle)
            </label>
            <input
              type="text"
              maxLength={160}
              value={draft.siteSubtitle}
              onChange={(e) => setDraft((p) => ({ ...p, siteSubtitle: e.target.value }))}
              placeholder="เช่น โครงการผลิตแพทย์เพิ่มเพื่อชาวชนบท (CPIRD) · โรงพยาบาลสุรินทร์"
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              ที่อยู่และเบอร์ติดต่อส่วนท้ายเว็บไซต์ (Footer Address)
            </label>
            <input
              type="text"
              maxLength={220}
              value={draft.footerAddress}
              onChange={(e) => setDraft((p) => ({ ...p, footerAddress: e.target.value }))}
              placeholder="เช่น เลขที่ 68 ถนนหลักเมือง ต.ในเมือง อ.เมืองสุรินทร์ จ.สุรินทร์ 32000 · โทร 044-511-006"
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg"
            />
          </div>
        </div>
      </div>

      {/* 3. Website Logo & 4. Browser Favicon */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Website Logo */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3.5">
          <h4 className="text-xs sm:text-sm font-bold text-[#091A32] border-b border-slate-100 pb-2.5 flex items-center gap-2">
            <ImageIcon className="w-4 h-4 text-[#0284C7]" aria-hidden="true" />
            <span>3. โลโก้เว็บไซต์ (Header · หน้าปก · Footer)</span>
          </h4>

          <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center gap-3">
              <AgencyLogo size="lg" logoUrl={safePreviewLogo} alt="ตัวอย่างโลโก้เว็บ" />
              <div className="text-xs text-slate-600 space-y-0.5">
                <div className="font-semibold text-slate-900">ตัวอย่างโลโก้ปัจจุบัน</div>
                <div className="text-[11px] text-slate-500">
                  แนะนำไฟล์ .png พื้นหลังโปร่งใส หรือสี่เหลี่ยมจัตุรัส
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-1.5 shrink-0">
              <input
                ref={logoInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) void handleLogoUpload(file);
                }}
              />
              <button
                type="button"
                onClick={() => logoInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#08347A] hover:bg-[#0D58CF] rounded-lg cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>อัปโหลดโลโก้</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setLogoError(null);
                  setDraft((p) => ({ ...p, logoUrl: DEFAULT_SITE_BRANDING.logoUrl }));
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer whitespace-nowrap"
              >
                <RotateCcw className="w-3 h-3" aria-hidden="true" />
                <span>ค่าเดิม</span>
              </button>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              หรือวางลิงก์ URL รูปโลโก้ (https://... หรือ ./src/assets/...)
            </label>
            <input
              type="text"
              value={draft.logoUrl}
              onChange={(e) => {
                setLogoError(null);
                setDraft((p) => ({ ...p, logoUrl: e.target.value }));
              }}
              placeholder="https://example.org/logo.png"
              className="w-full px-3 py-1.5 text-[11px] font-mono bg-white border border-slate-300 rounded-lg"
            />
          </div>

          {logoError && (
            <div className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 px-3 py-2 rounded-lg">
              {logoError}
            </div>
          )}
        </div>

        {/* Browser Favicon Icon */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3.5">
          <h4 className="text-xs sm:text-sm font-bold text-[#091A32] border-b border-slate-100 pb-2.5 flex items-center gap-2">
            <Globe className="w-4 h-4 text-[#0284C7]" aria-hidden="true" />
            <span>4. ไอคอนบนแถบเว็บบราวเซอร์ (Browser Favicon)</span>
          </h4>

          <div className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3">
            <div className="flex items-center gap-3">
              <div className="flex items-end gap-2 shrink-0">
                <div className="w-12 h-12 rounded-xl bg-white border border-slate-200 p-1.5 flex items-center justify-center shadow-xs">
                  <img
                    src={safePreviewFavicon}
                    alt="ตัวอย่างไอคอน 48px"
                    className="w-full h-full object-contain"
                  />
                </div>
                <div className="w-7 h-7 rounded-md bg-white border border-slate-200 p-1 flex items-center justify-center">
                  <img
                    src={safePreviewFavicon}
                    alt="ตัวอย่างไอคอนแท็บ 16px"
                    className="w-4 h-4 object-contain"
                  />
                </div>
              </div>
              <div className="text-xs text-slate-600 space-y-0.5">
                <div className="font-semibold text-slate-900">ไอคอนแท็บ & Bookmark</div>
                <div className="text-[11px] text-slate-500">
                  รองรับ .png, .ico, .jpg, .webp (ปรับสี่เหลี่ยมจัตุรัส 128×128 px อัตโนมัติ)
                </div>
              </div>
            </div>

            <div className="flex flex-col sm:flex-row gap-1.5 shrink-0">
              <input
                ref={faviconInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif,image/x-icon,.ico"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) void handleFaviconUpload(file);
                }}
              />
              <button
                type="button"
                onClick={() => faviconInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#0F766E] hover:bg-[#0D625C] rounded-lg cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>อัปโหลดไอคอน</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setFaviconError(null);
                  setDraft((p) => ({ ...p, faviconUrl: draft.logoUrl }));
                }}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-[#08347A] bg-sky-50 border border-sky-200 hover:bg-sky-100 rounded-lg cursor-pointer whitespace-nowrap"
                title="คัดลอกภาพโลโก้มาใช้เป็นไอคอนเบราว์เซอร์ด้วย"
              >
                <Sparkles className="w-3 h-3" aria-hidden="true" />
                <span>ใช้ตามโลโก้</span>
              </button>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              หรือวางลิงก์ URL ไอคอน (https://.../favicon.png หรือ /favicon.ico)
            </label>
            <input
              type="text"
              value={draft.faviconUrl}
              onChange={(e) => {
                setFaviconError(null);
                setDraft((p) => ({ ...p, faviconUrl: e.target.value }));
              }}
              placeholder="https://example.org/favicon.png"
              className="w-full px-3 py-1.5 text-[11px] font-mono bg-white border border-slate-300 rounded-lg"
            />
          </div>

          {faviconError && (
            <div className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 px-3 py-2 rounded-lg">
              {faviconError}
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={handleResetDefaults}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer"
        >
          <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
          <span>รีเซ็ตแบรนด์กลับค่าเริ่มต้น</span>
        </button>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#091A32] hover:bg-[#0F2A4A] rounded-lg cursor-pointer"
        >
          <Check className="w-4 h-4" aria-hidden="true" />
          <span>บันทึกการตั้งค่าแบรนด์และเทมเพลต</span>
        </button>
      </div>
    </form>
  );
}
