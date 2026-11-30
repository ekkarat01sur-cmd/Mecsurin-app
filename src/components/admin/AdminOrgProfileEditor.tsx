import { useEffect, useRef, useState } from 'react';
import { Check, Plus, Trash2, Upload } from 'lucide-react';
import { PRESET_INSTITUTIONAL_IMAGES } from '../../data/initialInstitutionalData';
import { CoreValueItem, OrganizationProfileConfig } from '../../types/medicalSchool';
import { compressAvatarFileToDataUrl, sanitizeAvatarUrlInput } from '../../utils/imageUtils';
import { ResilientImage } from '../ResilientImage';

interface AdminOrgProfileEditorProps {
  profile: OrganizationProfileConfig;
  onSaveProfile: (next: OrganizationProfileConfig) => void;
  onNotify: (msg: string) => void;
}

export function AdminOrgProfileEditor({
  profile,
  onSaveProfile,
  onNotify,
}: AdminOrgProfileEditorProps) {
  const [draft, setDraft] = useState<OrganizationProfileConfig>(profile);
  const [missionsText, setMissionsText] = useState(profile.missions.join('\n'));
  const [imageError, setImageError] = useState<string | null>(null);
  const heroInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setDraft(profile);
    setMissionsText(profile.missions.join('\n'));
  }, [profile]);

  const handleUpdateCoreValue = (
    idx: number,
    patch: Partial<CoreValueItem>
  ) => {
    setDraft((prev) => ({
      ...prev,
      coreValues: prev.coreValues.map((cv, i) => (i === idx ? { ...cv, ...patch } : cv)),
    }));
  };

  const handleAddCoreValue = () => {
    setDraft((prev) => ({
      ...prev,
      coreValues: [
        ...prev.coreValues,
        {
          id: `val-${Date.now()}`,
          code: 'M',
          title: 'ค่านิยมใหม่',
          description: 'คำอธิบายค่านิยมองค์กร...',
        },
      ],
    }));
  };

  const handleRemoveCoreValue = (idx: number) => {
    setDraft((prev) => ({
      ...prev,
      coreValues: prev.coreValues.filter((_, i) => i !== idx),
    }));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setImageError(null);
    const cleanedHero = sanitizeAvatarUrlInput(draft.heroImageUrl) ?? profile.heroImageUrl;
    const parsedMissions = missionsText
      .split('\n')
      .map((s) => s.trim())
      .filter(Boolean);

    onSaveProfile({
      ...draft,
      institutionName: draft.institutionName.trim() || profile.institutionName,
      institutionNameEn: draft.institutionNameEn.trim(),
      parentAffiliation: draft.parentAffiliation.trim(),
      foundingYearBe: draft.foundingYearBe.trim(),
      historyIntro: draft.historyIntro.trim(),
      vision: draft.vision.trim(),
      missions: parsedMissions.length > 0 ? parsedMissions : profile.missions,
      identity: draft.identity.trim(),
      motto: draft.motto.trim(),
      cultureSummary: draft.cultureSummary.trim(),
      heroImageUrl: cleanedHero,
    });
    onNotify('บันทึกข้อมูลประวัติ วิสัยทัศน์ พันธกิจ อัตลักษณ์ และค่านิยมองค์กรเรียบร้อยแล้ว');
  };

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl px-4 py-3.5">
        <div>
          <h3 className="text-sm sm:text-base font-semibold text-slate-900">
            ข้อมูลหน่วยงาน · ประวัติความเป็นมา · วิสัยทัศน์ · พันธกิจ · อัตลักษณ์ · ค่านิยม
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            ปรับแก้ข้อความและภาพปกหน้าหลักของศูนย์แพทยฯ ได้ทั้งหมด (อัปเดตหน้าหลักทันที)
          </p>
        </div>
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#091A32] hover:bg-[#0F2A4A] rounded-lg cursor-pointer whitespace-nowrap shrink-0"
        >
          <Check className="w-3.5 h-3.5" aria-hidden="true" />
          <span>บันทึกข้อมูลหน่วยงานทั้งหมด</span>
        </button>
      </div>

      {/* Institutional Identity & Hero Banner */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <h4 className="text-xs sm:text-sm font-bold text-[#091A32] border-b border-slate-100 pb-2">
          1. ข้อมูลพื้นฐานและภาพปกหน่วยงาน
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              ชื่อหน่วยงาน (ภาษาไทย)
            </label>
            <input
              type="text"
              required
              value={draft.institutionName}
              onChange={(e) => setDraft((p) => ({ ...p, institutionName: e.target.value }))}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              ชื่อภาษาอังกฤษ
            </label>
            <input
              type="text"
              value={draft.institutionNameEn}
              onChange={(e) => setDraft((p) => ({ ...p, institutionNameEn: e.target.value }))}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              ปีที่ก่อตั้ง (เช่น พ.ศ. 2551)
            </label>
            <input
              type="text"
              value={draft.foundingYearBe}
              onChange={(e) => setDraft((p) => ({ ...p, foundingYearBe: e.target.value }))}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              สังกัดและความร่วมมือทางวิชาการ
            </label>
            <input
              type="text"
              value={draft.parentAffiliation}
              onChange={(e) => setDraft((p) => ({ ...p, parentAffiliation: e.target.value }))}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg"
            />
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1.5">
              ภาพปกอาคารและประวัติหน่วยงาน
            </label>
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-3">
                  <div className="w-28 h-18 rounded-lg overflow-hidden border border-slate-300 bg-slate-200 shrink-0">
                    <ResilientImage
                      src={draft.heroImageUrl}
                      alt={draft.institutionName}
                      className="w-full h-full object-cover"
                    />
                  </div>
                  <div className="text-[11px] text-slate-600">
                    <div className="font-semibold text-slate-800">ภาพปกหน้าหลัก</div>
                    <div>อัปโหลดไฟล์ วางลิงก์ URL หรือเลือกรูปมาตรฐานด้านล่าง</div>
                  </div>
                </div>
                <input
                  ref={heroInputRef}
                  type="file"
                  accept="image/png,image/jpeg,image/webp"
                  className="hidden"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    try {
                      setImageError(null);
                      const compressed = await compressAvatarFileToDataUrl(file, 960, 0.85);
                      setDraft((p) => ({ ...p, heroImageUrl: compressed }));
                    } catch (err) {
                      setImageError(
                        err instanceof Error ? err.message : 'ไม่สามารถอัปโหลดรูปได้'
                      );
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={() => heroInputRef.current?.click()}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-white bg-[#08347A] hover:bg-[#0D58CF] rounded-md cursor-pointer"
                >
                  <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>อัปโหลดภาพปก</span>
                </button>
              </div>
              <input
                type="text"
                value={draft.heroImageUrl}
                onChange={(e) => setDraft((p) => ({ ...p, heroImageUrl: e.target.value }))}
                className="w-full px-2.5 py-1.5 text-[11px] font-mono bg-white border border-slate-300 rounded-md"
              />
              <div className="flex flex-wrap gap-1.5">
                {PRESET_INSTITUTIONAL_IMAGES.map((preset) => (
                  <button
                    key={preset.url}
                    type="button"
                    onClick={() => setDraft((p) => ({ ...p, heroImageUrl: preset.url }))}
                    className={`px-2 py-1 text-[10px] font-medium rounded border cursor-pointer ${
                      draft.heroImageUrl === preset.url
                        ? 'bg-[#08347A] text-white border-[#08347A]'
                        : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
              {imageError && <div className="text-xs text-rose-700">{imageError}</div>}
            </div>
          </div>

          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              ประวัติความเป็นมาของหน่วยงาน (History Summary)
            </label>
            <textarea
              rows={4}
              required
              value={draft.historyIntro}
              onChange={(e) => setDraft((p) => ({ ...p, historyIntro: e.target.value }))}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg"
            />
          </div>
        </div>
      </div>

      {/* Vision, Mission, Identity, Culture */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-4">
        <h4 className="text-xs sm:text-sm font-bold text-[#091A32] border-b border-slate-100 pb-2">
          2. วิสัยทัศน์ · พันธกิจ · อัตลักษณ์ · วัฒนธรรมองค์กร
        </h4>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              วิสัยทัศน์ (Vision)
            </label>
            <textarea
              rows={2}
              required
              value={draft.vision}
              onChange={(e) => setDraft((p) => ({ ...p, vision: e.target.value }))}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              พันธกิจ (Missions — ขึ้นบรรทัดใหม่เพื่อแยกข้อ)
            </label>
            <textarea
              rows={4}
              required
              value={missionsText}
              onChange={(e) => setMissionsText(e.target.value)}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              อัตลักษณ์บัณฑิตแพทย์ (Identity)
            </label>
            <input
              type="text"
              required
              value={draft.identity}
              onChange={(e) => setDraft((p) => ({ ...p, identity: e.target.value }))}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg"
            />
          </div>
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              คำขวัญประจำหน่วยงาน (Motto)
            </label>
            <input
              type="text"
              value={draft.motto}
              onChange={(e) => setDraft((p) => ({ ...p, motto: e.target.value }))}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="block text-xs font-medium text-slate-700 mb-1">
              วัฒนธรรมองค์กร (Organizational Culture)
            </label>
            <textarea
              rows={3}
              required
              value={draft.cultureSummary}
              onChange={(e) => setDraft((p) => ({ ...p, cultureSummary: e.target.value }))}
              className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg"
            />
          </div>
        </div>
      </div>

      {/* Core Values Editor */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 sm:p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-2 border-b border-slate-100 pb-2">
          <h4 className="text-xs sm:text-sm font-bold text-[#091A32]">
            3. ค่านิยมองค์กร (Core Values · {draft.coreValues.length} ข้อ)
          </h4>
          <button
            type="button"
            onClick={handleAddCoreValue}
            className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625C] rounded-lg cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>เพิ่มค่านิยม</span>
          </button>
        </div>

        <div className="space-y-2.5">
          {draft.coreValues.map((cv, idx) => (
            <div
              key={cv.id}
              className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 p-3 rounded-lg border border-slate-200 bg-slate-50/70 items-center"
            >
              <div className="sm:col-span-2">
                <label className="block text-[10px] font-medium text-slate-500 mb-0.5">อักษรย่อ</label>
                <input
                  type="text"
                  value={cv.code}
                  onChange={(e) => handleUpdateCoreValue(idx, { code: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs font-bold bg-white border border-slate-300 rounded-md"
                />
              </div>
              <div className="sm:col-span-4">
                <label className="block text-[10px] font-medium text-slate-500 mb-0.5">ชื่อค่านิยม</label>
                <input
                  type="text"
                  value={cv.title}
                  onChange={(e) => handleUpdateCoreValue(idx, { title: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                />
              </div>
              <div className="sm:col-span-5">
                <label className="block text-[10px] font-medium text-slate-500 mb-0.5">คำอธิบาย</label>
                <input
                  type="text"
                  value={cv.description}
                  onChange={(e) => handleUpdateCoreValue(idx, { description: e.target.value })}
                  className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-md"
                />
              </div>
              <div className="sm:col-span-1 flex justify-end pt-3 sm:pt-4">
                <button
                  type="button"
                  onClick={() => handleRemoveCoreValue(idx)}
                  aria-label="ลบค่านิยม"
                  className="p-1.5 text-rose-700 bg-rose-50 border border-rose-200 hover:bg-rose-100 rounded-md cursor-pointer"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="flex justify-end">
        <button
          type="submit"
          className="inline-flex items-center gap-1.5 px-5 py-2.5 text-xs sm:text-sm font-semibold text-white bg-[#091A32] hover:bg-[#0F2A4A] rounded-lg cursor-pointer"
        >
          <Check className="w-4 h-4" aria-hidden="true" />
          <span>บันทึกข้อมูลหน่วยงานทั้งหมด</span>
        </button>
      </div>
    </form>
  );
}
