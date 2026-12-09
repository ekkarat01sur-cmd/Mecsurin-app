import { useEffect, useRef, useState } from 'react';
import {
  Check,
  Eye,
  Film,
  Image as ImageIcon,
  Megaphone,
  RotateCcw,
  Sparkles,
  Trash2,
  Type,
  Upload,
} from 'lucide-react';
import { HERO_COVER_SLIDES } from '../../data/initialInstitutionalData';
import {
  ActiveTab,
  EntryPromoFrequency,
  EntryPromoMediaMode,
  EntryPromoPopupConfig,
  EntryPromoThemeVariant,
  HomeSubSection,
} from '../../types/medicalSchool';
import {
  compressAvatarFileToDataUrl,
  sanitizeAvatarUrlInput,
  sanitizeExternalLinkUrl,
} from '../../utils/imageUtils';
import {
  DEFAULT_ENTRY_PROMO_POPUP,
  isValidPromoVideoUrl,
  loadVideoBlobFromIdb,
  parsePromoVideoSource,
  sanitizeEntryPromoPopupConfig,
  uploadPromoVideoFile,
} from '../../utils/promoVideoStorage';

interface AdminEntryPromoEditorProps {
  config: EntryPromoPopupConfig;
  authToken?: string | null;
  onSaveConfig: (next: EntryPromoPopupConfig) => void;
  onPreviewPopup: (previewConfig: EntryPromoPopupConfig) => void;
  onNotify: (msg: string) => void;
}

const MEDIA_MODE_OPTIONS: Array<{
  id: EntryPromoMediaMode;
  label: string;
  desc: string;
}> = [
  { id: 'both', label: 'วีดีโอ + รูปภาพ + ข้อความ', desc: 'แสดงครบทุกสื่อในหน้าเดียว' },
  { id: 'video', label: 'วีดีโอ + ข้อความ', desc: 'เน้นวีดีทัศน์และข้อความประชาสัมพันธ์' },
  { id: 'image', label: 'รูปภาพ + ข้อความ', desc: 'เน้นโปสเตอร์/ภาพอาคารและข้อความ' },
  { id: 'text_only', label: 'เฉพาะข้อความหรูหรา', desc: 'ประกาศสำคัญแบบข้อความล้วน' },
];

const FREQUENCY_OPTIONS: Array<{ id: EntryPromoFrequency; label: string }> = [
  { id: 'once_per_session', label: 'แสดงทุกครั้งที่เปิดเบราว์เซอร์ใหม่ (แนะนำ)' },
  { id: 'once_per_day', label: 'แสดงวันละ 1 ครั้งต่อเครื่อง' },
  { id: 'every_visit', label: 'แสดงทุกครั้งที่โหลดหน้าแรก' },
];

const THEME_VARIANT_OPTIONS: Array<{
  id: EntryPromoThemeVariant;
  label: string;
  swatchClass: string;
}> = [
  {
    id: 'jade_gold',
    label: 'เขียวหยก · ขาว · ทอง (สธ.)',
    swatchClass: 'bg-gradient-to-r from-[#02261D] via-[#007056] to-[#E5BE53]',
  },
  {
    id: 'pearl_glass',
    label: 'ขาวมุกหยกบริสุทธิ์',
    swatchClass: 'bg-gradient-to-r from-white via-emerald-100 to-amber-200 border border-slate-300',
  },
  {
    id: 'sapphire_gold',
    label: 'รอยัลแซฟไฟร์ & ทอง',
    swatchClass: 'bg-gradient-to-r from-[#031026] via-[#0B295E] to-[#E5BE53]',
  },
  {
    id: 'obsidian_luxe',
    label: 'ออบซิเดียนดำหรูขลิบทอง',
    swatchClass: 'bg-gradient-to-r from-[#070B14] via-[#1E293B] to-[#D4AF37]',
  },
];

export function AdminEntryPromoEditor({
  config,
  authToken = null,
  onSaveConfig,
  onPreviewPopup,
  onNotify,
}: AdminEntryPromoEditorProps) {
  const [draft, setDraft] = useState<EntryPromoPopupConfig>(config);
  const [imageError, setImageError] = useState<string | null>(null);
  const [videoError, setVideoError] = useState<string | null>(null);
  const [uploadingVideo, setUploadingVideo] = useState(false);
  const [idbPreviewUrl, setIdbPreviewUrl] = useState<string | null>(null);

  const imageInputRef = useRef<HTMLInputElement | null>(null);
  const videoInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraft(config);
  }, [config]);

  const parsedVideo = parsePromoVideoSource(draft.videoUrl);
  const idbKey = parsedVideo.kind === 'idb' ? parsedVideo.id : '';

  useEffect(() => {
    let active = true;
    let objUrl: string | null = null;
    if (!idbKey) {
      setIdbPreviewUrl(null);
      return;
    }
    void loadVideoBlobFromIdb(idbKey).then((blob) => {
      if (!active || !blob) return;
      objUrl = URL.createObjectURL(blob);
      setIdbPreviewUrl(objUrl);
    });
    return () => {
      active = false;
      if (objUrl) URL.revokeObjectURL(objUrl);
    };
  }, [idbKey]);

  const hasUnsavedChanges = JSON.stringify(draft) !== JSON.stringify(config);
  const safePreviewImage = sanitizeAvatarUrlInput(draft.imageUrl);

  const handleImageFileChange = async (file: File) => {
    setImageError(null);
    try {
      const compressed = await compressAvatarFileToDataUrl(file, 1280, 0.86);
      setDraft((prev) => ({
        ...prev,
        imageUrl: compressed,
        mediaMode: prev.mediaMode === 'text_only' ? 'image' : prev.mediaMode,
      }));
      onNotify('อัปโหลดภาพสำหรับ Popup หน้าแรกแล้ว กด "บันทึก Popup ประชาสัมพันธ์" เพื่อเผยแพร่');
    } catch (err) {
      setImageError(err instanceof Error ? err.message : 'ไม่สามารถอัปโหลดรูปภาพได้');
    }
  };

  const handleVideoFileChange = async (file: File) => {
    setVideoError(null);
    setUploadingVideo(true);
    try {
      const uploaded = await uploadPromoVideoFile(authToken, file);
      setDraft((prev) => ({
        ...prev,
        videoUrl: uploaded.url,
        mediaMode: prev.imageUrl.trim() ? 'both' : 'video',
      }));
      onNotify(
        uploaded.storedOn === 'server'
          ? 'อัปโหลดไฟล์วิดีโอขึ้นเซิร์ฟเวอร์สำเร็จ กด "บันทึก Popup ประชาสัมพันธ์" เพื่อใช้งาน'
          : 'บันทึกวิดีโอลงคลังในเครื่องสำเร็จ (สำหรับเผยแพร่ออนไลน์หลายอุปกรณ์ แนะนำลิงก์ YouTube หรือเซิร์ฟเวอร์หลัก)'
      );
    } catch (err) {
      setVideoError(err instanceof Error ? err.message : 'ไม่สามารถอัปโหลดไฟล์วิดีโอได้');
    } finally {
      setUploadingVideo(false);
    }
  };

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault();
    setImageError(null);
    setVideoError(null);

    if (draft.imageUrl.trim() && !sanitizeAvatarUrlInput(draft.imageUrl)) {
      setImageError('URL รูปภาพไม่ถูกต้อง (รองรับเฉพาะ https://, http://, ./, / หรือไฟล์ภาพที่อัปโหลด)');
      return;
    }
    if (draft.videoUrl.trim() && !isValidPromoVideoUrl(draft.videoUrl)) {
      setVideoError('URL วิดีโอไม่ถูกต้อง (รองรับ YouTube, Vimeo, .mp4/.webm หรือไฟล์วิดีโอที่อัปโหลด)');
      return;
    }
    if (
      draft.ctaActionType === 'external_url' &&
      draft.ctaExternalUrl?.trim() &&
      !sanitizeExternalLinkUrl(draft.ctaExternalUrl)
    ) {
      onNotify('ลิงก์ปลายทางของปุ่ม CTA ไม่ถูกต้อง (ต้องขึ้นต้นด้วย https://, http:// หรือ /)');
      return;
    }

    const sanitized = sanitizeEntryPromoPopupConfig({
      ...draft,
      updatedAtLabel: new Date().toLocaleDateString('th-TH'),
    });
    setDraft(sanitized);
    onSaveConfig(sanitized);
    onNotify('บันทึกการตั้งค่า Popup ประชาสัมพันธ์ก่อนเข้าหน้าแรกเรียบร้อยแล้ว');
  };

  const handleReset = () => {
    const reset = { ...DEFAULT_ENTRY_PROMO_POPUP };
    setDraft(reset);
    onSaveConfig(reset);
    onNotify('คืนค่าเริ่มต้น Popup ประชาสัมพันธ์หน้าแรกแล้ว');
  };

  return (
    <form onSubmit={handleSave} className="space-y-5">
      {/* Header Control Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3.5">
        <div>
          <h3 className="text-sm sm:text-base font-semibold med-text-deep flex items-center gap-2">
            <Megaphone className="w-4 h-4 med-text-primary" aria-hidden="true" />
            <span>จัดการ Popup ประชาสัมพันธ์ก่อนเข้าหน้าแรก (วีดีโอ · รูปภาพ · ข้อความ)</span>
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            แสดงทันทีเมื่อผู้เข้าชมเปิดเว็บไซต์ รองรับการอัปโหลดไฟล์วิดีโอ MP4/WebM ลิงก์ YouTube/Vimeo รูปภาพ และข้อความ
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
            onClick={() => onPreviewPopup(sanitizeEntryPromoPopupConfig(draft))}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold med-soft-chip border med-hover-soft rounded-lg cursor-pointer whitespace-nowrap"
          >
            <Eye className="w-3.5 h-3.5" aria-hidden="true" />
            <span>ดูตัวอย่าง Popup ทันที</span>
          </button>
          <button
            type="button"
            onClick={handleReset}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer whitespace-nowrap"
          >
            <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
            <span>ค่าเริ่มต้น</span>
          </button>
          <button
            type="submit"
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold med-btn-primary rounded-lg cursor-pointer whitespace-nowrap"
          >
            <Check className="w-3.5 h-3.5" aria-hidden="true" />
            <span>บันทึก Popup ประชาสัมพันธ์</span>
          </button>
        </div>
      </div>

      {/* 1. Enable Status, Mode & Style */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3">
          <div>
            <div className="text-xs sm:text-sm font-bold text-slate-900">
              1. สถานะการแสดงผลและรูปแบบสื่อใน Popup
            </div>
            <div className="text-[11px] text-slate-500">
              เลือกเปิด/ปิด ความถี่ในการแสดง โทนสีกรอบหรูหรา และชนิดสื่อที่จะแสดง
            </div>
          </div>

          <label className="inline-flex items-center gap-2.5 px-3.5 py-2 rounded-lg border border-slate-200 bg-slate-50 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={draft.enabled}
              onChange={(e) => setDraft((p) => ({ ...p, enabled: e.target.checked }))}
              className="w-4 h-4 med-accent-input"
            />
            <span className="text-xs font-semibold text-slate-800">
              {draft.enabled ? 'เปิดแสดง Popup ก่อนเข้าหน้าแรก' : 'ปิดการแสดง Popup ชั่วคราว'}
            </span>
          </label>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {MEDIA_MODE_OPTIONS.map((opt) => {
            const active = draft.mediaMode === opt.id;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => setDraft((p) => ({ ...p, mediaMode: opt.id }))}
                className={`text-left p-3 rounded-xl border transition-all cursor-pointer ${
                  active
                    ? 'border-[var(--portal-primary)] med-bg-soft ring-1 ring-[var(--portal-primary)]'
                    : 'border-slate-200 bg-white hover:bg-slate-50'
                }`}
              >
                <div className="text-xs font-bold text-slate-900">{opt.label}</div>
                <div className="text-[11px] text-slate-500 mt-0.5">{opt.desc}</div>
              </button>
            );
          })}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-1">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              ความถี่ในการแสดงหน้าต่างต้อนรับ
            </label>
            <select
              value={draft.displayFrequency}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  displayFrequency: e.target.value as EntryPromoFrequency,
                }))
              }
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg"
            >
              {FREQUENCY_OPTIONS.map((f) => (
                <option key={f.id} value={f.id}>
                  {f.label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              โทนสีหรูหราของหน้าต่าง Popup
            </label>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {THEME_VARIANT_OPTIONS.map((v) => {
                const selected = draft.themeVariant === v.id;
                return (
                  <button
                    key={v.id}
                    type="button"
                    onClick={() => setDraft((p) => ({ ...p, themeVariant: v.id }))}
                    className={`p-2 rounded-lg border text-left transition-all cursor-pointer ${
                      selected
                        ? 'border-[var(--portal-primary)] med-bg-soft ring-1 ring-[var(--portal-primary)]'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className={`h-3 w-full rounded-sm mb-1.5 ${v.swatchClass}`} />
                    <div className="text-[10px] font-semibold text-slate-800 line-clamp-1">
                      {v.label}
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* 2. Video & Image Media Uploads */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Video Section */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
            <h4 className="text-xs sm:text-sm font-bold med-text-deep flex items-center gap-2">
              <Film className="w-4 h-4 med-text-primary" aria-hidden="true" />
              <span>2. วีดีโอประชาสัมพันธ์ (อัปโหลด MP4/WebM หรือวางลิงก์)</span>
            </h4>
            {draft.videoUrl && (
              <button
                type="button"
                onClick={() => setDraft((p) => ({ ...p, videoUrl: '' }))}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-700 hover:underline cursor-pointer"
              >
                <Trash2 className="w-3 h-3" aria-hidden="true" />
                <span>ลบวีดีโอ</span>
              </button>
            )}
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-slate-600 space-y-0.5">
              <div className="font-semibold text-slate-900">
                อัปโหลดไฟล์วิดีโอจากเครื่อง (.mp4, .webm, .mov)
              </div>
              <div className="text-[11px] text-slate-500">
                ขนาดไม่เกิน 15 MB หรือวางลิงก์ YouTube / Vimeo ด้านล่าง
              </div>
            </div>

            <div>
              <input
                ref={videoInputRef}
                type="file"
                accept="video/mp4,video/webm,video/quicktime"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) void handleVideoFileChange(file);
                }}
              />
              <button
                type="button"
                disabled={uploadingVideo}
                onClick={() => videoInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium med-btn-primary disabled:opacity-60 rounded-lg cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{uploadingVideo ? 'กำลังอัปโหลด...' : 'อัปโหลดวิดีโอ'}</span>
              </button>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              หรือวางลิงก์ YouTube / Vimeo / ไฟล์ .mp4 URL (https://...)
            </label>
            <input
              type="text"
              value={draft.videoUrl}
              onChange={(e) => {
                setVideoError(null);
                setDraft((p) => ({ ...p, videoUrl: e.target.value }));
              }}
              placeholder="https://www.youtube.com/watch?v=... หรือ https://.../promo.mp4"
              className="w-full px-3 py-1.5 text-[11px] font-mono bg-white border border-slate-300 rounded-lg"
            />
          </div>

          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-700">
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(draft.videoAutoplay)}
                onChange={(e) => setDraft((p) => ({ ...p, videoAutoplay: e.target.checked }))}
                className="w-4 h-4 med-accent-input"
              />
              <span>เล่นอัตโนมัติเมื่อเปิดหน้าเว็บ</span>
            </label>
            <label className="inline-flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={draft.videoMuted !== false}
                onChange={(e) => setDraft((p) => ({ ...p, videoMuted: e.target.checked }))}
                className="w-4 h-4 med-accent-input"
              />
              <span>ปิดเสียงเริ่มต้น (Muted) เพื่อรองรับ Autoplay</span>
            </label>
          </div>

          {/* Live Video Preview */}
          {parsedVideo.kind !== 'none' && (
            <div className="rounded-lg overflow-hidden border border-slate-200 bg-black">
              {parsedVideo.kind === 'youtube' || parsedVideo.kind === 'vimeo' ? (
                <div className="aspect-video w-full">
                  <iframe
                    src={parsedVideo.embedUrl}
                    title="ตัวอย่างวิดีโอ Popup"
                    className="w-full h-full border-0"
                    allowFullScreen
                  />
                </div>
              ) : (
                <video
                  src={parsedVideo.kind === 'idb' ? idbPreviewUrl ?? undefined : parsedVideo.srcUrl}
                  controls
                  playsInline
                  muted
                  className="w-full max-h-[180px] object-contain bg-black"
                />
              )}
            </div>
          )}

          {videoError && (
            <div className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 px-3 py-2 rounded-lg">
              {videoError}
            </div>
          )}
        </div>

        {/* Image Section */}
        <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3.5">
          <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2.5">
            <h4 className="text-xs sm:text-sm font-bold med-text-deep flex items-center gap-2">
              <ImageIcon className="w-4 h-4 med-text-primary" aria-hidden="true" />
              <span>3. รูปภาพโปสเตอร์ / ภาพประชาสัมพันธ์</span>
            </h4>
            {draft.imageUrl && (
              <button
                type="button"
                onClick={() => setDraft((p) => ({ ...p, imageUrl: '', imageCaption: '' }))}
                className="inline-flex items-center gap-1 text-[11px] font-medium text-rose-700 hover:underline cursor-pointer"
              >
                <Trash2 className="w-3 h-3" aria-hidden="true" />
                <span>ลบรูปภาพ</span>
              </button>
            )}
          </div>

          <div className="rounded-lg border border-slate-200 bg-slate-50 p-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="text-xs text-slate-600 space-y-0.5">
              <div className="font-semibold text-slate-900">
                อัปโหลดรูปภาพ (.jpg, .png, .webp)
              </div>
              <div className="text-[11px] text-slate-500">
                ปรับขนาดและบีบอัดอัตโนมัติเพื่อโหลดหน้าแรกได้รวดเร็ว
              </div>
            </div>

            <div>
              <input
                ref={imageInputRef}
                type="file"
                accept="image/png,image/jpeg,image/webp,image/gif"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (file) void handleImageFileChange(file);
                }}
              />
              <button
                type="button"
                onClick={() => imageInputRef.current?.click()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium med-btn-primary rounded-lg cursor-pointer whitespace-nowrap"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>อัปโหลดรูปภาพ</span>
              </button>
            </div>
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              หรือวางลิงก์ URL รูปภาพ (https://... หรือ ./assets/...)
            </label>
            <input
              type="text"
              value={draft.imageUrl}
              onChange={(e) => {
                setImageError(null);
                setDraft((p) => ({ ...p, imageUrl: e.target.value }));
              }}
              placeholder="https://example.org/banner.jpg"
              className="w-full px-3 py-1.5 text-[11px] font-mono bg-white border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-[11px] font-medium text-slate-600 mb-1">
              คำบรรยายใต้รูปภาพ (ไม่บังคับ)
            </label>
            <input
              type="text"
              maxLength={180}
              value={draft.imageCaption ?? ''}
              onChange={(e) => setDraft((p) => ({ ...p, imageCaption: e.target.value }))}
              placeholder="เช่น อาคารศูนย์แพทยศาสตรศึกษาชั้นคลินิก โรงพยาบาลสุรินทร์"
              className="w-full px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
            />
          </div>

          {/* Quick Campus Photo Picker */}
          <div className="space-y-1.5">
            <div className="text-[11px] font-medium text-slate-500">
              เลือกจากภาพศูนย์แพทยฯ ที่มีในระบบ:
            </div>
            <div className="flex items-center gap-2 overflow-x-auto pb-1">
              {HERO_COVER_SLIDES.map((slide) => (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() =>
                    setDraft((p) => ({
                      ...p,
                      imageUrl: slide.url,
                      imageCaption: slide.title,
                    }))
                  }
                  className={`w-16 h-11 rounded-md overflow-hidden border-2 shrink-0 cursor-pointer transition-all ${
                    draft.imageUrl === slide.url
                      ? 'border-[var(--portal-primary)] ring-1 ring-[var(--portal-primary)]'
                      : 'border-slate-200 hover:border-slate-400'
                  }`}
                  title={slide.title}
                >
                  <img
                    src={slide.url}
                    alt={slide.title}
                    className="w-full h-full object-cover bg-slate-100"
                  />
                </button>
              ))}
            </div>
          </div>

          {safePreviewImage && (
            <div className="rounded-lg overflow-hidden border border-slate-200 bg-slate-100">
              <img
                src={safePreviewImage}
                alt="ตัวอย่างรูปภาพ Popup"
                className="w-full max-h-[165px] object-contain mx-auto block"
              />
            </div>
          )}

          {imageError && (
            <div className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 px-3 py-2 rounded-lg">
              {imageError}
            </div>
          )}
        </div>
      </div>

      {/* 4. Text & Call-to-Action Button */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <h4 className="text-xs sm:text-sm font-bold med-text-deep border-b border-slate-100 pb-2.5 flex items-center gap-2">
          <Type className="w-4 h-4 med-text-primary" aria-hidden="true" />
          <span>4. ข้อความประชาสัมพันธ์และปุ่มดำเนินการ (Text & CTA)</span>
        </h4>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              ข้อความเกริ่นนำด้านบน (Kicker)
            </label>
            <input
              type="text"
              maxLength={120}
              value={draft.kicker}
              onChange={(e) => setDraft((p) => ({ ...p, kicker: e.target.value }))}
              placeholder="เช่น ประชาสัมพันธ์ · ศูนย์แพทยศาสตรศึกษาชั้นคลินิก รพ.สุรินทร์"
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              หัวข้อหลักประชาสัมพันธ์ (Headline)
            </label>
            <input
              type="text"
              required
              maxLength={180}
              value={draft.headline}
              onChange={(e) => setDraft((p) => ({ ...p, headline: e.target.value }))}
              placeholder="เช่น ขอเชิญคณาจารย์และนักศึกษาแพทย์เข้าร่วมกิจกรรม..."
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              เนื้อหาข้อความประชาสัมพันธ์ (รองรับหลายบรรทัด)
            </label>
            <textarea
              rows={4}
              maxLength={1600}
              value={draft.bodyText}
              onChange={(e) => setDraft((p) => ({ ...p, bodyText: e.target.value }))}
              placeholder="ระบุรายละเอียดข่าวประกาศ วันเวลา สถานที่ หรือข้อมูลต้อนรับผู้เข้าชมเว็บไซต์..."
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              ข้อความบนปุ่มหลัก (CTA Label)
            </label>
            <input
              type="text"
              maxLength={64}
              value={draft.ctaLabel}
              onChange={(e) => setDraft((p) => ({ ...p, ctaLabel: e.target.value }))}
              placeholder="เช่น เข้าสู่หน้าแรกเว็บไซต์"
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              การทำงานเมื่อกดปุ่มหลัก
            </label>
            <select
              value={draft.ctaActionType}
              onChange={(e) =>
                setDraft((p) => ({
                  ...p,
                  ctaActionType: e.target.value as EntryPromoPopupConfig['ctaActionType'],
                }))
              }
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg"
            >
              <option value="enter_site">ปิด Popup เพื่อเข้าสู่หน้าแรกเว็บไซต์</option>
              <option value="navigate_tab">พาไปยังหน้า/หมวดบริการในพอร์ทัล</option>
              <option value="external_url">เปิดลิงก์ข่าว/แบบฟอร์มภายนอก (HTTPS)</option>
            </select>
          </div>

          {draft.ctaActionType === 'navigate_tab' && (
            <>
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  หน้าเป้าหมายในพอร์ทัล
                </label>
                <select
                  value={draft.ctaTargetTab ?? 'overview'}
                  onChange={(e) =>
                    setDraft((p) => ({
                      ...p,
                      ctaTargetTab: e.target.value as ActiveTab,
                    }))
                  }
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg"
                >
                  <option value="overview">หน้าหลัก (Overview)</option>
                  <option value="curriculum">หลักสูตรและตารางเวร</option>
                  <option value="library">คลังความรู้และวิจัย R2R</option>
                  <option value="logbook">ระบบ E-Logbook</option>
                  <option value="assessment">ระบบประเมินผล OSCE/EPA</option>
                </select>
              </div>
              {draft.ctaTargetTab === 'overview' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    หมวดย่อยในหน้าหลัก
                  </label>
                  <select
                    value={draft.ctaTargetSubSection ?? 'rooms'}
                    onChange={(e) =>
                      setDraft((p) => ({
                        ...p,
                        ctaTargetSubSection: e.target.value as HomeSubSection,
                      }))
                    }
                    className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="news">ข่าวประชาสัมพันธ์</option>
                    <option value="rooms">ระบบจองห้องประชุมออนไลน์</option>
                    <option value="calendar">ปฏิทินกิจกรรม</option>
                    <option value="gallery">ภาพกิจกรรม</option>
                    <option value="documents">เอกสารและแบบฟอร์ม</option>
                    <option value="all">หน้าหลักทั้งหมด</option>
                  </select>
                </div>
              )}
            </>
          )}

          {draft.ctaActionType === 'external_url' && (
            <div className="md:col-span-2">
              <label className="block text-xs font-medium text-slate-700 mb-1">
                ลิงก์ปลายทางภายนอก (https://...)
              </label>
              <input
                type="url"
                value={draft.ctaExternalUrl ?? ''}
                onChange={(e) => setDraft((p) => ({ ...p, ctaExternalUrl: e.target.value }))}
                placeholder="https://..."
                className="w-full px-3 py-2 text-xs sm:text-sm font-mono bg-white border border-slate-300 rounded-lg"
              />
            </div>
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-end gap-2.5">
        <button
          type="button"
          onClick={() => onPreviewPopup(sanitizeEntryPromoPopupConfig(draft))}
          className="inline-flex items-center gap-1.5 px-4 py-2.5 text-xs font-semibold med-soft-chip border med-hover-soft rounded-lg cursor-pointer"
        >
          <Sparkles className="w-3.5 h-3.5" aria-hidden="true" />
          <span>ทดลองเปิดดู Popup หน้าแรก</span>
        </button>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs sm:text-sm font-semibold med-btn-primary rounded-lg cursor-pointer"
        >
          <Check className="w-4 h-4" aria-hidden="true" />
          <span>บันทึก Popup ประชาสัมพันธ์</span>
        </button>
      </div>
    </form>
  );
}
