import { useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  Check,
  Eye,
  EyeOff,
  ImagePlus,
  Pencil,
  RotateCcw,
  Star,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import {
  HERO_COVER_SLIDES,
  PRESET_INSTITUTIONAL_IMAGES,
  normalizeHeroCoverSlides,
} from '../../data/initialInstitutionalData';
import { HeroCoverSlide, OrganizationProfileConfig } from '../../types/medicalSchool';
import { compressAvatarFileToDataUrl, sanitizeAvatarUrlInput } from '../../utils/imageUtils';
import { ResilientImage } from '../ResilientImage';

interface AdminHeroCoverEditorProps {
  orgProfile: OrganizationProfileConfig;
  onSaveOrgProfile: (next: OrganizationProfileConfig) => void;
  onNotify: (msg: string) => void;
}

const FOCAL_POSITION_OPTIONS: Array<{ value: string; label: string }> = [
  { value: 'object-center', label: 'กึ่งกลางภาพ (Center)' },
  { value: 'object-[center_26%]', label: 'ค่อนด้านบน — เน้นใบหน้า/บุคคล (26%)' },
  { value: 'object-[center_42%]', label: 'มุมกว้างอาคารศูนย์แพทยฯ (42%)' },
  { value: 'object-top', label: 'ขอบด้านบนสุด (Top)' },
  { value: 'object-bottom', label: 'ขอบด้านล่าง (Bottom)' },
];

function createEmptySlide(nextOrder: number): HeroCoverSlide {
  return {
    id: `cover-${Date.now()}`,
    title: '',
    subtitle: '',
    category: 'ศพค. รพ.สุรินทร์',
    url: '',
    objectPositionClass: 'object-center',
    isArchitecturalCutout: false,
    isActive: true,
    orderIndex: nextOrder,
  };
}

export function AdminHeroCoverEditor({
  orgProfile,
  onSaveOrgProfile,
  onNotify,
}: AdminHeroCoverEditorProps) {
  const [slides, setSlides] = useState<HeroCoverSlide[]>(() =>
    normalizeHeroCoverSlides(orgProfile.heroCoverSlides, HERO_COVER_SLIDES)
  );
  const [formOpen, setFormOpen] = useState(false);
  const [editingSlideId, setEditingSlideId] = useState<string | null>(null);
  const [draft, setDraft] = useState<HeroCoverSlide>(() => createEmptySlide(1));
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setSlides(normalizeHeroCoverSlides(orgProfile.heroCoverSlides, HERO_COVER_SLIDES));
  }, [orgProfile.heroCoverSlides]);

  const commitSlides = (nextRawSlides: HeroCoverSlide[], toastMsg: string) => {
    const reordered = nextRawSlides.map((item, idx) => ({
      ...item,
      orderIndex: idx + 1,
    }));
    const firstActive =
      reordered.find((s) => s.isActive !== false)?.url ??
      reordered[0]?.url ??
      orgProfile.heroImageUrl;

    setSlides(reordered);
    onSaveOrgProfile({
      ...orgProfile,
      heroImageUrl: firstActive,
      heroCoverSlides: reordered,
    });
    onNotify(toastMsg);
  };

  const openCreateForm = () => {
    setEditingSlideId(null);
    setDraft(createEmptySlide(slides.length + 1));
    setUploadError(null);
    setFormOpen(true);
  };

  const openEditForm = (slide: HeroCoverSlide) => {
    setEditingSlideId(slide.id);
    setDraft({ ...slide });
    setUploadError(null);
    setFormOpen(true);
  };

  const handleSaveDraft = (e: React.FormEvent) => {
    e.preventDefault();
    setUploadError(null);
    const cleanedUrl = sanitizeAvatarUrlInput(draft.url) ?? draft.url.trim();
    if (!cleanedUrl) {
      setUploadError('กรุณาอัปโหลดรูปภาพ ใส่ลิงก์ URL หรือเลือกรูปจากคลังมาตรฐาน');
      return;
    }

    const nextSlide: HeroCoverSlide = {
      ...draft,
      id: editingSlideId ?? `cover-${Date.now()}`,
      title: draft.title.trim() || `ภาพหน้าปก ศพค. ลำดับที่ ${slides.length + 1}`,
      subtitle: draft.subtitle.trim(),
      category: draft.category.trim() || 'ศพค. รพ.สุรินทร์',
      url: cleanedUrl,
    };

    if (editingSlideId) {
      commitSlides(
        slides.map((s) => (s.id === editingSlideId ? nextSlide : s)),
        `อัปเดตภาพหน้าปก "${nextSlide.title}" เรียบร้อยแล้ว`
      );
    } else {
      commitSlides(
        [...slides, nextSlide],
        `เพิ่มภาพหน้าปก "${nextSlide.title}" เข้าสู่หน้าแรกแล้ว`
      );
    }
    setFormOpen(false);
    setEditingSlideId(null);
  };

  const handleMove = (index: number, direction: -1 | 1) => {
    const target = index + direction;
    if (target < 0 || target >= slides.length) return;
    const copy = [...slides];
    const [picked] = copy.splice(index, 1);
    copy.splice(target, 0, picked);
    commitSlides(copy, 'จัดเรียงลำดับภาพหน้าปกเว็บไซต์ใหม่แล้ว');
  };

  const handleSetPrimary = (index: number) => {
    if (index <= 0 || index >= slides.length) return;
    const copy = [...slides];
    const [picked] = copy.splice(index, 1);
    picked.isActive = true;
    copy.unshift(picked);
    commitSlides(copy, `ตั้งภาพ "${picked.title}" เป็นภาพหน้าปกแรกสุดแล้ว`);
  };

  const handleToggleActive = (id: string) => {
    const activeCount = slides.filter((s) => s.isActive !== false).length;
    const target = slides.find((s) => s.id === id);
    if (target && target.isActive !== false && activeCount <= 1) {
      onNotify('ต้องมีภาพหน้าปกที่เปิดแสดงผลอย่างน้อย 1 ภาพ');
      return;
    }
    commitSlides(
      slides.map((s) => (s.id === id ? { ...s, isActive: s.isActive === false } : s)),
      target?.isActive === false ? 'เปิดแสดงภาพบนหน้าปกแล้ว' : 'ซ่อนภาพจากหน้าปกชั่วคราวแล้ว'
    );
  };

  const handleDelete = (id: string) => {
    if (slides.length <= 1) {
      onNotify('ต้องเหลือภาพหน้าปกอย่างน้อย 1 ภาพ กรุณาเพิ่มภาพใหม่ก่อนลบภาพสุดท้าย');
      setConfirmDeleteId(null);
      return;
    }
    const target = slides.find((s) => s.id === id);
    commitSlides(
      slides.filter((s) => s.id !== id),
      `ลบภาพหน้าปก "${target?.title ?? ''}" ออกจากหน้าแรกแล้ว`
    );
    setConfirmDeleteId(null);
    if (editingSlideId === id) {
      setFormOpen(false);
      setEditingSlideId(null);
    }
  };

  const handleResetDefaults = () => {
    commitSlides(
      HERO_COVER_SLIDES.map((s, idx) => ({
        ...s,
        isActive: true,
        orderIndex: idx + 1,
      })),
      'คืนค่าชุดภาพหน้าปกมาตรฐาน (อาคาร ศพค. และ Simulation 5 ภาพ) เรียบร้อยแล้ว'
    );
    setConfirmReset(false);
    setFormOpen(false);
  };

  const activeTotal = slides.filter((s) => s.isActive !== false).length;

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3.5">
        <div>
          <div className="text-sm font-semibold text-slate-900">
            จัดการชุดภาพหน้าปกเว็บไซต์ (Hero Cover Slideshow)
          </div>
          <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
            ทั้งหมด {slides.length} ภาพ · เปิดแสดงหน้าปก {activeTotal} ภาพ · เพิ่ม ลบ เปลี่ยนรูป แก้ไขข้อความ และเรียงลำดับได้ทันที
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {!confirmReset ? (
            <button
              type="button"
              onClick={() => setConfirmReset(true)}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>คืนค่า 5 ภาพเริ่มต้น</span>
            </button>
          ) : (
            <div className="inline-flex items-center gap-1.5 bg-amber-50 border border-amber-300 rounded-lg px-2.5 py-1.5">
              <span className="text-[11px] font-medium text-amber-900">คืนค่าภาพจริง 5 ภาพ?</span>
              <button
                type="button"
                onClick={handleResetDefaults}
                className="px-2 py-1 text-[11px] font-semibold text-white bg-amber-700 hover:bg-amber-800 rounded cursor-pointer"
              >
                ยืนยัน
              </button>
              <button
                type="button"
                onClick={() => setConfirmReset(false)}
                className="px-2 py-1 text-[11px] text-slate-700 bg-white border border-slate-300 rounded cursor-pointer"
              >
                ยกเลิก
              </button>
            </div>
          )}

          <button
            type="button"
            onClick={openCreateForm}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#08347A] hover:bg-[#0D58CF] rounded-lg cursor-pointer whitespace-nowrap"
          >
            <ImagePlus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>เพิ่มภาพหน้าปกใหม่</span>
          </button>
        </div>
      </div>

      {/* Add / Edit Form */}
      {formOpen && (
        <form
          onSubmit={handleSaveDraft}
          className="rounded-xl border border-sky-200 bg-sky-50/45 p-4 sm:p-5 space-y-4"
        >
          <div className="flex items-center justify-between gap-3 border-b border-sky-200/80 pb-3">
            <h4 className="text-sm font-bold text-[#091A32]">
              {editingSlideId ? 'แก้ไขภาพหน้าปกที่เลือก' : 'เพิ่มภาพหน้าปกใหม่'}
            </h4>
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                setEditingSlideId(null);
              }}
              aria-label="ปิดฟอร์มภาพหน้าปก"
              className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-white cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
            {/* Preview Box */}
            <div className="lg:col-span-5 space-y-2">
              <div
                className={`aspect-[16/10] rounded-xl overflow-hidden border border-slate-300 relative ${
                  draft.isArchitecturalCutout
                    ? 'bg-[linear-gradient(180deg,#7CBCEB_0%,#C8E7FC_22%,#EFF7FE_36%,#FFFFFF_46%)]'
                    : 'bg-slate-900'
                }`}
              >
                {draft.url ? (
                  <ResilientImage
                    src={draft.url}
                    alt={draft.title || 'ตัวอย่างภาพหน้าปก'}
                    className={`w-full h-full object-cover ${draft.objectPositionClass} ${
                      draft.isArchitecturalCutout ? 'mix-blend-multiply' : ''
                    }`}
                  />
                ) : (
                  <div className="w-full h-full flex items-center justify-center text-xs text-slate-300">
                    ตัวอย่างภาพหน้าปก (อัตราส่วนแนะนำ 16:9 หรือ 3:2)
                  </div>
                )}
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    try {
                      setUploadError(null);
                      const compressed = await compressAvatarFileToDataUrl(file, 1400, 0.85);
                      setDraft((prev) => ({
                        ...prev,
                        url: compressed,
                        isArchitecturalCutout: false,
                      }));
                    } catch (err) {
                      setUploadError(
                        err instanceof Error ? err.message : 'ไม่สามารถอัปโหลดรูปภาพได้'
                      );
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#08347A] hover:bg-[#0D58CF] rounded-lg cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>อัปโหลดรูปจากเครื่อง</span>
                </button>
                <span className="text-[11px] text-slate-500">PNG · JPG · WEBP</span>
              </div>
              {uploadError && <p className="text-xs font-medium text-rose-700">{uploadError}</p>}
            </div>

            {/* Slide Fields */}
            <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  ลิงก์ URL รูปภาพ หรือเลือกจากภาพมาตรฐานด้านล่าง
                </label>
                <input
                  type="text"
                  value={draft.url}
                  onChange={(e) => setDraft((p) => ({ ...p, url: e.target.value }))}
                  placeholder="https://... หรือ assets/aistudio/..."
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                />
                <div className="mt-1.5 flex flex-wrap gap-1.5">
                  {PRESET_INSTITUTIONAL_IMAGES.map((preset) => (
                    <button
                      key={preset.url}
                      type="button"
                      onClick={() =>
                        setDraft((p) => ({
                          ...p,
                          url: preset.url,
                          isArchitecturalCutout: preset.url.includes('______________b7e300a8.png'),
                        }))
                      }
                      className={`px-2 py-1 text-[10px] font-medium rounded border cursor-pointer ${
                        draft.url === preset.url
                          ? 'bg-[#08347A] text-white border-[#08347A]'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                      }`}
                    >
                      {preset.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  หัวข้อหลักที่แสดงบนภาพปก
                </label>
                <input
                  type="text"
                  required
                  value={draft.title}
                  onChange={(e) => setDraft((p) => ({ ...p, title: e.target.value }))}
                  placeholder="เช่น อาคารศูนย์แพทยศาสตรศึกษาชั้นคลินิก โรงพยาบาลสุรินทร์"
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  คำอธิบายย่อยใต้หัวข้อ
                </label>
                <input
                  type="text"
                  value={draft.subtitle}
                  onChange={(e) => setDraft((p) => ({ ...p, subtitle: e.target.value }))}
                  placeholder="เช่น ศูนย์กลางการเรียนการสอนชั้นคลินิกและ Simulation Center..."
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  หมวดหมู่ / ป้ายกำกับภาพ
                </label>
                <input
                  type="text"
                  value={draft.category}
                  onChange={(e) => setDraft((p) => ({ ...p, category: e.target.value }))}
                  placeholder="เช่น Simulation Center"
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  จุดโฟกัสของภาพ (Crop Position)
                </label>
                <select
                  value={draft.objectPositionClass}
                  onChange={(e) =>
                    setDraft((p) => ({ ...p, objectPositionClass: e.target.value }))
                  }
                  className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg"
                >
                  {FOCAL_POSITION_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="sm:col-span-2 flex flex-wrap items-center gap-4 pt-1">
                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draft.isActive !== false}
                    onChange={(e) => setDraft((p) => ({ ...p, isActive: e.target.checked }))}
                    className="rounded border-slate-300"
                  />
                  <span>เปิดแสดงผลบนหน้าปกเว็บไซต์</span>
                </label>

                <label className="inline-flex items-center gap-2 text-xs text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(draft.isArchitecturalCutout)}
                    onChange={(e) =>
                      setDraft((p) => ({ ...p, isArchitecturalCutout: e.target.checked }))
                    }
                    className="rounded border-slate-300"
                  />
                  <span>ใส่พื้นหลังท้องฟ้า (สำหรับภาพอาคารพื้นขาว)</span>
                </label>
              </div>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2 border-t border-sky-200/70">
            <button
              type="button"
              onClick={() => {
                setFormOpen(false);
                setEditingSlideId(null);
              }}
              className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 rounded-lg cursor-pointer"
            >
              ยกเลิก
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D9488] rounded-lg cursor-pointer"
            >
              <Check className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{editingSlideId ? 'บันทึกการแก้ไขภาพปก' : 'เพิ่มภาพเข้าสู่หน้าปก'}</span>
            </button>
          </div>
        </form>
      )}

      {/* Slides List */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
        {slides.map((slide, idx) => {
          const isVisible = slide.isActive !== false;
          const isConfirmingDel = confirmDeleteId === slide.id;
          return (
            <div
              key={slide.id}
              className={`rounded-xl border p-3.5 flex flex-col sm:flex-row gap-3.5 transition-colors ${
                isVisible
                  ? 'bg-white border-slate-200'
                  : 'bg-slate-50 border-slate-200/80 opacity-80'
              }`}
            >
              <div
                className={`w-full sm:w-40 aspect-[16/10] sm:aspect-auto sm:h-28 rounded-lg overflow-hidden border border-slate-200 shrink-0 ${
                  slide.isArchitecturalCutout
                    ? 'bg-[linear-gradient(180deg,#7CBCEB_0%,#C8E7FC_22%,#EFF7FE_36%,#FFFFFF_46%)]'
                    : 'bg-slate-900'
                }`}
              >
                <ResilientImage
                  src={slide.url}
                  alt={slide.title}
                  className={`w-full h-full object-cover ${slide.objectPositionClass} ${
                    slide.isArchitecturalCutout ? 'mix-blend-multiply' : ''
                  }`}
                />
              </div>

              <div className="flex-1 min-w-0 flex flex-col justify-between gap-2">
                <div className="space-y-1">
                  <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-500">
                    <span className="font-mono font-bold text-[#08347A] tabular-nums">
                      ลำดับ #{idx + 1}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span className="font-medium text-slate-700">{slide.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className={isVisible ? 'text-emerald-700 font-medium' : 'text-amber-700 font-medium'}>
                      {isVisible ? 'กำลังแสดงผล' : 'ซ่อนไว้'}
                    </span>
                  </div>
                  <div className="text-sm font-semibold text-slate-900 line-clamp-1">
                    {slide.title}
                  </div>
                  {slide.subtitle && (
                    <p className="text-xs text-slate-600 line-clamp-2">{slide.subtitle}</p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <button
                    type="button"
                    disabled={idx === 0}
                    onClick={() => handleMove(idx, -1)}
                    aria-label="เลื่อนขึ้น"
                    title="เลื่อนลำดับขึ้น"
                    className="inline-flex items-center justify-center w-7 h-7 rounded border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    disabled={idx === slides.length - 1}
                    onClick={() => handleMove(idx, 1)}
                    aria-label="เลื่อนลง"
                    title="เลื่อนลำดับลง"
                    className="inline-flex items-center justify-center w-7 h-7 rounded border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-35 disabled:cursor-not-allowed cursor-pointer"
                  >
                    <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                  {idx > 0 && (
                    <button
                      type="button"
                      onClick={() => handleSetPrimary(idx)}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-amber-800 bg-amber-50 border border-amber-200 hover:bg-amber-100 rounded cursor-pointer"
                    >
                      <Star className="w-3 h-3" aria-hidden="true" />
                      <span>ตั้งเป็นปกแรก</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => handleToggleActive(slide.id)}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-slate-700 bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded cursor-pointer"
                  >
                    {isVisible ? (
                      <>
                        <EyeOff className="w-3 h-3" aria-hidden="true" />
                        <span>ซ่อน</span>
                      </>
                    ) : (
                      <>
                        <Eye className="w-3 h-3" aria-hidden="true" />
                        <span>แสดง</span>
                      </>
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditForm(slide)}
                    className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#08347A] bg-sky-50 border border-sky-200 hover:bg-sky-100 rounded cursor-pointer"
                  >
                    <Pencil className="w-3 h-3" aria-hidden="true" />
                    <span>เปลี่ยน/แก้ไข</span>
                  </button>

                  {!isConfirmingDel ? (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(slide.id)}
                      className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded cursor-pointer"
                    >
                      <Trash2 className="w-3 h-3" aria-hidden="true" />
                      <span>ลบ</span>
                    </button>
                  ) : (
                    <span className="inline-flex items-center gap-1 bg-rose-50 border border-rose-200 rounded px-1.5 py-0.5">
                      <button
                        type="button"
                        onClick={() => handleDelete(slide.id)}
                        className="px-1.5 py-0.5 text-[10px] font-semibold text-white bg-rose-700 rounded cursor-pointer"
                      >
                        ยืนยันลบ
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="px-1.5 py-0.5 text-[10px] text-slate-700 bg-white border border-slate-200 rounded cursor-pointer"
                      >
                        ยกเลิก
                      </button>
                    </span>
                  )}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
