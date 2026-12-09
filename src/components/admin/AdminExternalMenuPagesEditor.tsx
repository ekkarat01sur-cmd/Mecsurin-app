import { useState } from 'react';
import {
  ArrowDown,
  ArrowUp,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  FilePlus2,
  Globe,
  Link2,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import {
  CustomExternalIconKey,
  CustomExternalPage,
  CustomExternalPageDisplayMode,
  CustomMenuPlacement,
  CustomMenuTargetType,
  CustomNavMenuItem,
} from '../../types/medicalSchool';
import {
  CUSTOM_EXTERNAL_ICON_OPTIONS,
  CUSTOM_PAGE_DISPLAY_MODE_LABELS,
  detectExternalMediaKind,
  normalizeCustomPageSlug,
  sanitizeExternalMenuUrl,
} from '../../utils/externalMenuUtils';
import { CustomExternalIcon } from '../CustomExternalIcon';

interface AdminExternalMenuPagesEditorProps {
  customExternalPages: CustomExternalPage[];
  onSaveCustomExternalPages: (next: CustomExternalPage[]) => void;
  customNavMenus: CustomNavMenuItem[];
  onSaveCustomNavMenus: (next: CustomNavMenuItem[]) => void;
  onPreviewCustomPage?: (pageId: string) => void;
  onNotify: (msg: string) => void;
}

const PLACEMENT_OPTIONS: Array<{
  id: CustomMenuPlacement;
  label: string;
  description: string;
}> = [
  { id: 'header', label: 'แถบเมนูหลักบน (Header)', description: 'แสดงในดรอปดาวน์เมนูลิงก์ภายนอกด้านบนและเมนูมือถือ' },
  { id: 'submenu', label: 'แถบซับเมนูด่วน (Submenu Bar)', description: 'แสดงเป็นปุ่มทางลัดใต้แถบเมนูหลัก' },
  { id: 'hub', label: 'ศูนย์รวมเมนูหน้าหลัก (Menu Hub)', description: 'แสดงในกล่องศูนย์รวมเมนูหน้าแรก' },
  { id: 'footer', label: 'ส่วนท้ายเว็บไซต์ (Footer)', description: 'แสดงในแถบลิงก์ด้านล่างของทุกหน้า' },
];

export function AdminExternalMenuPagesEditor({
  customExternalPages,
  onSaveCustomExternalPages,
  customNavMenus,
  onSaveCustomNavMenus,
  onPreviewCustomPage,
  onNotify,
}: AdminExternalMenuPagesEditorProps) {
  const [activeSubTab, setActiveSubTab] = useState<'pages' | 'menus'>('pages');

  // --- Page form state ---
  const [editingPageId, setEditingPageId] = useState<string | null>(null);
  const [showPageForm, setShowPageForm] = useState(false);
  const [pageTitle, setPageTitle] = useState('');
  const [pageSlug, setPageSlug] = useState('');
  const [pageUrl, setPageUrl] = useState('');
  const [pageMode, setPageMode] = useState<CustomExternalPageDisplayMode>('embed_iframe');
  const [pageSubtitle, setPageSubtitle] = useState('');
  const [pageDescription, setPageDescription] = useState('');
  const [pageOpenLabel, setPageOpenLabel] = useState('เปิดเว็บไซต์ต้นทางในแท็บใหม่');
  const [pageIcon, setPageIcon] = useState<CustomExternalIconKey>('globe');
  const [pageActive, setPageActive] = useState(true);
  const [autoCreateMenuForPage, setAutoCreateMenuForPage] = useState(true);
  const [pageFormError, setPageFormError] = useState<string | null>(null);

  // --- Menu form state ---
  const [editingMenuId, setEditingMenuId] = useState<string | null>(null);
  const [showMenuForm, setShowMenuForm] = useState(false);
  const [menuLabel, setMenuLabel] = useState('');
  const [menuSubtitle, setMenuSubtitle] = useState('');
  const [menuTargetType, setMenuTargetType] = useState<CustomMenuTargetType>('external_url');
  const [menuUrl, setMenuUrl] = useState('');
  const [menuTargetPageId, setMenuTargetPageId] = useState<string>(
    customExternalPages[0]?.id ?? ''
  );
  const [menuOpenNewTab, setMenuOpenNewTab] = useState(true);
  const [menuPlacements, setMenuPlacements] = useState<CustomMenuPlacement[]>([
    'header',
    'submenu',
    'hub',
  ]);
  const [menuIcon, setMenuIcon] = useState<CustomExternalIconKey>('external_link');
  const [menuActive, setMenuActive] = useState(true);
  const [menuFormError, setMenuFormError] = useState<string | null>(null);

  const resetPageForm = () => {
    setEditingPageId(null);
    setPageTitle('');
    setPageSlug('');
    setPageUrl('');
    setPageMode('embed_iframe');
    setPageSubtitle('');
    setPageDescription('');
    setPageOpenLabel('เปิดเว็บไซต์ต้นทางในแท็บใหม่');
    setPageIcon('globe');
    setPageActive(true);
    setAutoCreateMenuForPage(true);
    setPageFormError(null);
    setShowPageForm(false);
  };

  const openNewPageForm = () => {
    setEditingPageId(null);
    setPageTitle('');
    setPageSlug(`ext-${Date.now().toString().slice(-5)}`);
    setPageUrl('');
    setPageMode('embed_iframe');
    setPageSubtitle('');
    setPageDescription('');
    setPageOpenLabel('เปิดเว็บไซต์ต้นทางในแท็บใหม่');
    setPageIcon('globe');
    setPageActive(true);
    setAutoCreateMenuForPage(true);
    setPageFormError(null);
    setShowPageForm(true);
  };

  const openEditPageForm = (page: CustomExternalPage) => {
    setEditingPageId(page.id);
    setPageTitle(page.title);
    setPageSlug(page.slug);
    setPageUrl(page.externalUrl);
    setPageMode(page.displayMode);
    setPageSubtitle(page.subtitle ?? '');
    setPageDescription(page.description ?? '');
    setPageOpenLabel(page.openLinkLabel ?? 'เปิดเว็บไซต์ต้นทางในแท็บใหม่');
    setPageIcon(page.iconKey ?? 'globe');
    setPageActive(page.isActive);
    setAutoCreateMenuForPage(false);
    setPageFormError(null);
    setShowPageForm(true);
  };

  const handleSavePage = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedTitle = pageTitle.trim();
    const safeUrl = sanitizeExternalMenuUrl(pageUrl);
    if (!trimmedTitle) {
      setPageFormError('กรุณาระบุชื่อหน้าเว็บ');
      return;
    }
    if (!safeUrl) {
      setPageFormError('กรุณาระบุลิงก์ภายนอกที่ถูกต้อง (ขึ้นต้นด้วย https:// หรือ http://)');
      return;
    }

    const newId = editingPageId ?? `ext-page-${Date.now()}`;
    const normalizedSlug = normalizeCustomPageSlug(pageSlug || trimmedTitle, newId);
    const conflictSlug = customExternalPages.some(
      (p) => p.slug === normalizedSlug && p.id !== newId
    );
    const finalSlug = conflictSlug ? `${normalizedSlug}-${Date.now().toString().slice(-3)}` : normalizedSlug;

    const record: CustomExternalPage = {
      id: newId,
      slug: finalSlug,
      title: trimmedTitle,
      subtitle: pageSubtitle.trim() || undefined,
      description: pageDescription.trim() || undefined,
      externalUrl: safeUrl,
      displayMode: pageMode,
      iconKey: pageIcon,
      isActive: pageActive,
      openLinkLabel: pageOpenLabel.trim() || 'เปิดเว็บไซต์ต้นทางในแท็บใหม่',
      updatedAtLabel: new Intl.DateTimeFormat('th-TH', {
        timeZone: 'Asia/Bangkok',
        day: '2-digit',
        month: 'short',
        year: 'numeric',
      }).format(new Date()),
    };

    if (editingPageId) {
      onSaveCustomExternalPages(
        customExternalPages.map((p) => (p.id === editingPageId ? record : p))
      );
      onNotify(`อัปเดตหน้า "${record.title}" เรียบร้อยแล้ว`);
    } else {
      onSaveCustomExternalPages([...customExternalPages, record]);
      if (autoCreateMenuForPage) {
        const autoMenu: CustomNavMenuItem = {
          id: `nav-ext-${Date.now()}`,
          label: record.title.slice(0, 42),
          subtitle: record.subtitle ?? 'เปิดดูหน้าเชื่อมโยงภายนอก',
          targetType: 'custom_page',
          customPageId: record.id,
          openInNewTab: false,
          placements: ['header', 'submenu', 'hub'],
          iconKey: record.iconKey ?? 'globe',
          isActive: record.isActive,
          orderIndex: customNavMenus.length + 1,
        };
        onSaveCustomNavMenus([...customNavMenus, autoMenu]);
        onNotify(`สร้างหน้า "${record.title}" และสร้างเมนูลัดเชื่อมไปยังหน้านี้แล้ว`);
      } else {
        onNotify(`สร้างหน้า "${record.title}" เรียบร้อยแล้ว`);
      }
    }

    resetPageForm();
  };

  const resetMenuForm = () => {
    setEditingMenuId(null);
    setMenuLabel('');
    setMenuSubtitle('');
    setMenuTargetType('external_url');
    setMenuUrl('');
    setMenuTargetPageId(customExternalPages[0]?.id ?? '');
    setMenuOpenNewTab(true);
    setMenuPlacements(['header', 'submenu', 'hub']);
    setMenuIcon('external_link');
    setMenuActive(true);
    setMenuFormError(null);
    setShowMenuForm(false);
  };

  const openNewMenuForm = () => {
    setEditingMenuId(null);
    setMenuLabel('');
    setMenuSubtitle('');
    setMenuTargetType('external_url');
    setMenuUrl('');
    setMenuTargetPageId(customExternalPages[0]?.id ?? '');
    setMenuOpenNewTab(true);
    setMenuPlacements(['header', 'submenu', 'hub']);
    setMenuIcon('external_link');
    setMenuActive(true);
    setMenuFormError(null);
    setShowMenuForm(true);
  };

  const openEditMenuForm = (menu: CustomNavMenuItem) => {
    setEditingMenuId(menu.id);
    setMenuLabel(menu.label);
    setMenuSubtitle(menu.subtitle ?? '');
    setMenuTargetType(menu.targetType);
    setMenuUrl(menu.externalUrl ?? '');
    setMenuTargetPageId(menu.customPageId ?? customExternalPages[0]?.id ?? '');
    setMenuOpenNewTab(menu.openInNewTab !== false);
    setMenuPlacements(menu.placements.length > 0 ? menu.placements : ['submenu']);
    setMenuIcon(menu.iconKey ?? 'external_link');
    setMenuActive(menu.isActive);
    setMenuFormError(null);
    setShowMenuForm(true);
  };

  const toggleMenuPlacement = (placement: CustomMenuPlacement) => {
    setMenuPlacements((prev) =>
      prev.includes(placement)
        ? prev.filter((p) => p !== placement)
        : [...prev, placement]
    );
  };

  const handleSaveMenu = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmedLabel = menuLabel.trim();
    if (!trimmedLabel) {
      setMenuFormError('กรุณาระบุชื่อเมนู');
      return;
    }
    if (menuPlacements.length === 0) {
      setMenuFormError('กรุณาเลือกตำแหน่งที่ต้องการให้แสดงเมนูอย่างน้อย 1 ตำแหน่ง');
      return;
    }

    let resolvedExternalUrl: string | undefined;
    let resolvedPageId: string | undefined;

    if (menuTargetType === 'external_url') {
      resolvedExternalUrl = sanitizeExternalMenuUrl(menuUrl);
      if (!resolvedExternalUrl) {
        setMenuFormError('กรุณาระบุ URL ปลายทางภายนอกที่ถูกต้อง (https:// หรือ http://)');
        return;
      }
    } else {
      const targetPage = customExternalPages.find((p) => p.id === menuTargetPageId);
      if (!targetPage) {
        setMenuFormError('กรุณาเลือกหน้าเว็บที่สร้างไว้ (หรือไปสร้างหน้าเว็บก่อนในแท็บแรก)');
        return;
      }
      resolvedPageId = targetPage.id;
    }

    const existing = editingMenuId
      ? customNavMenus.find((m) => m.id === editingMenuId)
      : undefined;

    const record: CustomNavMenuItem = {
      id: editingMenuId ?? `nav-ext-${Date.now()}`,
      label: trimmedLabel,
      subtitle: menuSubtitle.trim() || undefined,
      targetType: menuTargetType,
      externalUrl: resolvedExternalUrl,
      customPageId: resolvedPageId,
      openInNewTab: menuTargetType === 'external_url' ? menuOpenNewTab : false,
      placements: menuPlacements,
      iconKey: menuIcon,
      isActive: menuActive,
      orderIndex: existing?.orderIndex ?? customNavMenus.length + 1,
    };

    if (editingMenuId) {
      onSaveCustomNavMenus(
        customNavMenus.map((m) => (m.id === editingMenuId ? record : m))
      );
      onNotify(`อัปเดตเมนู "${record.label}" เรียบร้อยแล้ว`);
    } else {
      onSaveCustomNavMenus([...customNavMenus, record]);
      onNotify(`เพิ่มเมนู "${record.label}" เรียบร้อยแล้ว`);
    }

    resetMenuForm();
  };

  const movePage = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= customExternalPages.length) return;
    const next = [...customExternalPages];
    const [moved] = next.splice(index, 1);
    next.splice(targetIdx, 0, moved);
    onSaveCustomExternalPages(next);
  };

  const moveMenu = (index: number, direction: -1 | 1) => {
    const targetIdx = index + direction;
    if (targetIdx < 0 || targetIdx >= customNavMenus.length) return;
    const next = [...customNavMenus];
    const [moved] = next.splice(index, 1);
    next.splice(targetIdx, 0, moved);
    onSaveCustomNavMenus(
      next.map((m, idx) => ({ ...m, orderIndex: idx + 1 }))
    );
  };

  const detectedUrlMedia = pageUrl.trim() ? detectExternalMediaKind(pageUrl) : null;

  return (
    <div className="space-y-5">
      {/* Sub-tab Switcher */}
      <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b med-border-soft">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveSubTab('pages')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeSubTab === 'pages'
                ? 'med-submenu-active shadow-xs'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Globe className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>หน้าเว็บจากลิงก์ภายนอก ({customExternalPages.length})</span>
          </button>

          <button
            type="button"
            onClick={() => setActiveSubTab('menus')}
            className={`inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeSubTab === 'menus'
                ? 'med-submenu-active shadow-xs'
                : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
            }`}
          >
            <Link2 className="w-4 h-4 shrink-0" aria-hidden="true" />
            <span>เมนูเชื่อมโยงภายนอก ({customNavMenus.length})</span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {activeSubTab === 'pages' ? (
            <button
              type="button"
              onClick={openNewPageForm}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold med-btn-primary rounded-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              <FilePlus2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>+ เพิ่มหน้าจากลิงก์ภายนอก</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={openNewMenuForm}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold med-btn-primary rounded-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>+ สร้างเมนูใหม่</span>
            </button>
          )}
        </div>
      </div>

      {/* ==================== TAB 1: CUSTOM EXTERNAL PAGES ==================== */}
      {activeSubTab === 'pages' && (
        <div className="space-y-4">
          {showPageForm && (
            <form
              onSubmit={handleSavePage}
              className="bg-white border med-border-soft rounded-xl p-5 space-y-4 shadow-xs"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 pb-2 border-b med-soft-divider">
                <h4 className="text-sm font-bold med-text-deep">
                  {editingPageId
                    ? 'แก้ไขหน้าเว็บจากลิงก์ภายนอก'
                    : 'เพิ่มหน้าเว็บใหม่จากลิงก์ภายนอก'}
                </h4>
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => {
                      setPageTitle('แบบประเมินความพึงพอใจภายนอก (Google Form)');
                      setPageUrl('https://docs.google.com/forms/d/e/1FAIpQLSe_EXAMPLE/viewform');
                      setPageMode('embed_iframe');
                      setPageIcon('clipboard');
                      setPageSubtitle('กรอกแบบสอบถามออนไลน์ผ่านระบบ Google Forms');
                    }}
                    className="px-2.5 py-1 text-[11px] font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md cursor-pointer whitespace-nowrap"
                  >
                    ตัวอย่าง Google Form
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPageTitle('ภาพประชาสัมพันธ์ภายนอก');
                      setPageUrl('https://upload.wikimedia.org/wikipedia/commons/thumb/3/3a/Cat03.jpg/1200px-Cat03.jpg');
                      setPageMode('embed_media');
                      setPageIcon('image');
                      setPageSubtitle('แสดงรูปภาพความละเอียดสูงจากลิงก์ภายนอก');
                    }}
                    className="px-2.5 py-1 text-[11px] font-medium bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-md cursor-pointer whitespace-nowrap"
                  >
                    ตัวอย่างลิงก์รูปภาพภายนอก
                  </button>
                </div>
              </div>

              {pageFormError && (
                <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                  {pageFormError}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    ชื่อหน้าเว็บ (Title) *
                  </label>
                  <input
                    type="text"
                    required
                    value={pageTitle}
                    onChange={(e) => setPageTitle(e.target.value)}
                    placeholder="เช่น แบบฟอร์มประเมิน, ระบบ E-Learning ภายนอก, โปสเตอร์ประชาสัมพันธ์"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    รหัสลิงก์หน้า (Slug สำหรับ ?page=...)
                  </label>
                  <input
                    type="text"
                    value={pageSlug}
                    onChange={(e) => setPageSlug(e.target.value)}
                    placeholder="เช่น cpird-portal หรือ external-form"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                  />
                </div>

                <div className="md:col-span-2 space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    URL ลิงก์ภายนอก (https://... สำหรับเว็บ / รูปภาพ / วิดีโอ YouTube / PDF) *
                  </label>
                  <input
                    type="url"
                    required
                    value={pageUrl}
                    onChange={(e) => setPageUrl(e.target.value)}
                    placeholder="https://..."
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                  />
                  {detectedUrlMedia && (
                    <div className="text-[11px] med-text-primary">
                      ระบบตรวจพบชนิดลิงก์:{' '}
                      <strong>
                        {detectedUrlMedia === 'image'
                          ? 'ไฟล์รูปภาพภายนอก (แนะนำเลือกโหมดแสดงภาพ/วิดีโอ/PDF)'
                          : detectedUrlMedia === 'youtube'
                            ? 'วิดีโอ YouTube (แนะนำเลือกโหมดแสดงภาพ/วิดีโอ/PDF)'
                            : detectedUrlMedia === 'pdf'
                              ? 'ไฟล์เอกสาร PDF (แนะนำเลือกโหมดแสดงภาพ/วิดีโอ/PDF)'
                              : detectedUrlMedia === 'video'
                                ? 'ไฟล์วิดีโอ MP4/WebM'
                                : 'หน้าเว็บไซต์ / แบบฟอร์มออนไลน์'}
                      </strong>
                    </div>
                  )}
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    รูปแบบการแสดงผลภายในหน้า
                  </label>
                  <select
                    value={pageMode}
                    onChange={(e) => setPageMode(e.target.value as CustomExternalPageDisplayMode)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                  >
                    {(Object.keys(CUSTOM_PAGE_DISPLAY_MODE_LABELS) as CustomExternalPageDisplayMode[]).map(
                      (modeKey) => (
                        <option key={modeKey} value={modeKey}>
                          {CUSTOM_PAGE_DISPLAY_MODE_LABELS[modeKey].title}
                        </option>
                      )
                    )}
                  </select>
                  <p className="text-[11px] text-slate-500">
                    {CUSTOM_PAGE_DISPLAY_MODE_LABELS[pageMode].subtitle}
                  </p>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    ไอคอนประจำหน้า
                  </label>
                  <select
                    value={pageIcon}
                    onChange={(e) => setPageIcon(e.target.value as CustomExternalIconKey)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                  >
                    {CUSTOM_EXTERNAL_ICON_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    คำอธิบายสั้นใต้หัวข้อ (Subtitle)
                  </label>
                  <input
                    type="text"
                    value={pageSubtitle}
                    onChange={(e) => setPageSubtitle(e.target.value)}
                    placeholder="เช่น ระบบสารสนเทศภายนอกสำหรับนักศึกษาแพทย์"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    ข้อความปุ่มเปิดลิงก์ต้นทาง
                  </label>
                  <input
                    type="text"
                    value={pageOpenLabel}
                    onChange={(e) => setPageOpenLabel(e.target.value)}
                    placeholder="เปิดเว็บไซต์ต้นทางในแท็บใหม่"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                  />
                </div>

                <div className="md:col-span-2 space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    คำอธิบายเพิ่มเติม / คำแนะนำการใช้งานหน้านี้
                  </label>
                  <textarea
                    rows={2}
                    value={pageDescription}
                    onChange={(e) => setPageDescription(e.target.value)}
                    placeholder="คำแนะนำเพิ่มเติมที่จะแสดงด้านบนของหน้า..."
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                  />
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={pageActive}
                    onChange={(e) => setPageActive(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                  />
                  <span>เปิดแสดงผลหน้านี้ให้ผู้ใช้เข้าชมได้</span>
                </label>

                {!editingPageId && (
                  <label className="inline-flex items-center gap-2 text-xs font-medium med-text-primary cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoCreateMenuForPage}
                      onChange={(e) => setAutoCreateMenuForPage(e.target.checked)}
                      className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                    />
                    <span>สร้างเมนูลัด (Header + ซับเมนู + หน้าหลัก) เชื่อมมาที่หน้านี้ให้อัตโนมัติ</span>
                  </label>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t med-soft-divider">
                <button
                  type="button"
                  onClick={resetPageForm}
                  className="px-4 py-2 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold med-btn-primary rounded-lg cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{editingPageId ? 'บันทึกการแก้ไขหน้า' : 'สร้างหน้าเชื่อมโยงภายนอก'}</span>
                </button>
              </div>
            </form>
          )}

          {customExternalPages.length === 0 ? (
            <div className="bg-white border med-border-soft rounded-xl p-6 text-center space-y-2">
              <div className="text-sm font-semibold med-text-deep">
                ยังไม่มีหน้าเว็บจากลิงก์ภายนอก
              </div>
              <p className="text-xs text-slate-500">
                กดปุ่ม "+ เพิ่มหน้าจากลิงก์ภายนอก" ด้านบนเพื่อฝังเว็บไซต์ภายนอก รูปภาพ วิดีโอ หรือแบบฟอร์มไว้ในพอร์ทัล
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {customExternalPages.map((page, idx) => (
                <div
                  key={page.id}
                  className={`bg-white border rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-colors ${
                    page.isActive ? 'med-border-soft' : 'border-slate-200 opacity-75'
                  }`}
                >
                  <div className="flex items-start gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-lg med-soft-chip border flex items-center justify-center shrink-0 mt-0.5">
                      <CustomExternalIcon iconKey={page.iconKey} className="w-4 h-4" />
                    </div>
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="text-sm font-bold med-text-deep">{page.title}</span>
                        <span className="text-[11px] font-medium px-2 py-0.5 rounded bg-slate-100 text-slate-600">
                          ?page={page.slug}
                        </span>
                        <span
                          className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                            page.isActive
                              ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                              : 'bg-slate-100 text-slate-500'
                          }`}
                        >
                          {page.isActive ? 'เปิดแสดงผล' : 'ซ่อนชั่วคราว'}
                        </span>
                      </div>
                      <div className="text-xs text-slate-500 break-all">
                        {CUSTOM_PAGE_DISPLAY_MODE_LABELS[page.displayMode].title} ·{' '}
                        <span className="med-text-primary">{page.externalUrl}</span>
                      </div>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {onPreviewCustomPage && (
                      <button
                        type="button"
                        onClick={() => onPreviewCustomPage(page.id)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold med-soft-chip border rounded-lg hover:brightness-95 cursor-pointer whitespace-nowrap"
                      >
                        <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>เปิดดูหน้านี้</span>
                      </button>
                    )}

                    <button
                      type="button"
                      onClick={() =>
                        onSaveCustomExternalPages(
                          customExternalPages.map((p) =>
                            p.id === page.id ? { ...p, isActive: !p.isActive } : p
                          )
                        )
                      }
                      title={page.isActive ? 'ซ่อนหน้านี้ชั่วคราว' : 'เปิดแสดงผลหน้านี้'}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      {page.isActive ? (
                        <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>{page.isActive ? 'เปิดอยู่' : 'ซ่อนอยู่'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => movePage(idx, -1)}
                      disabled={idx === 0}
                      aria-label="เลื่อนขึ้น"
                      className="p-1.5 text-slate-600 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded-lg cursor-pointer"
                    >
                      <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>
                    <button
                      type="button"
                      onClick={() => movePage(idx, 1)}
                      disabled={idx === customExternalPages.length - 1}
                      aria-label="เลื่อนลง"
                      className="p-1.5 text-slate-600 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded-lg cursor-pointer"
                    >
                      <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => openEditPageForm(page)}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-amber-300 rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>แก้ไข</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        onSaveCustomExternalPages(
                          customExternalPages.filter((p) => p.id !== page.id)
                        );
                        onSaveCustomNavMenus(
                          customNavMenus.filter(
                            (m) => !(m.targetType === 'custom_page' && m.customPageId === page.id)
                          )
                        );
                        onNotify(`ลบหน้า "${page.title}" และเมนูที่เชื่อมไว้เรียบร้อยแล้ว`);
                      }}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg cursor-pointer whitespace-nowrap"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>ลบ</span>
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* ==================== TAB 2: CUSTOM NAVIGATION MENUS ==================== */}
      {activeSubTab === 'menus' && (
        <div className="space-y-4">
          {showMenuForm && (
            <form
              onSubmit={handleSaveMenu}
              className="bg-white border med-border-soft rounded-xl p-5 space-y-4 shadow-xs"
            >
              <div className="pb-2 border-b med-soft-divider">
                <h4 className="text-sm font-bold med-text-deep">
                  {editingMenuId ? 'แก้ไขเมนูเชื่อมโยงภายนอก' : 'สร้างเมนูเชื่อมโยงภายนอกใหม่'}
                </h4>
              </div>

              {menuFormError && (
                <div className="px-3.5 py-2.5 rounded-lg bg-rose-50 border border-rose-200 text-xs text-rose-700 font-medium">
                  {menuFormError}
                </div>
              )}

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    ชื่อเมนูที่แสดงให้ผู้ใช้คลิก *
                  </label>
                  <input
                    type="text"
                    required
                    value={menuLabel}
                    onChange={(e) => setMenuLabel(e.target.value)}
                    placeholder="เช่น เว็บไซต์ รพ.สุรินทร์, แบบประเมินความพึงพอใจ"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    ไอคอนเมนู
                  </label>
                  <select
                    value={menuIcon}
                    onChange={(e) => setMenuIcon(e.target.value as CustomExternalIconKey)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                  >
                    {CUSTOM_EXTERNAL_ICON_OPTIONS.map((opt) => (
                      <option key={opt.value} value={opt.value}>
                        {opt.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="md:col-span-2 space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    คำอธิบายสั้น (แสดงใน Mega-Menu)
                  </label>
                  <input
                    type="text"
                    value={menuSubtitle}
                    onChange={(e) => setMenuSubtitle(e.target.value)}
                    placeholder="เช่น เข้าสู่เว็บไซต์หลักหรือบริการภายนอกของหน่วยงาน"
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                  />
                </div>

                <div className="space-y-1">
                  <label className="block text-xs font-semibold text-slate-700">
                    ประเภทปลายทางของเมนู
                  </label>
                  <select
                    value={menuTargetType}
                    onChange={(e) =>
                      setMenuTargetType(e.target.value as CustomMenuTargetType)
                    }
                    className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                  >
                    <option value="external_url">เปิดลิงก์ภายนอกโดยตรง (External URL)</option>
                    <option value="custom_page">เปิดหน้าเว็บจากลิงก์ภายนอกที่สร้างไว้ในระบบ</option>
                  </select>
                </div>

                {menuTargetType === 'external_url' ? (
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-700">
                      URL ปลายทางภายนอก *
                    </label>
                    <input
                      type="url"
                      required
                      value={menuUrl}
                      onChange={(e) => setMenuUrl(e.target.value)}
                      placeholder="https://..."
                      className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                    />
                  </div>
                ) : (
                  <div className="space-y-1">
                    <label className="block text-xs font-semibold text-slate-700">
                      เลือกหน้าเว็บปลายทาง *
                    </label>
                    {customExternalPages.length === 0 ? (
                      <div className="px-3 py-2 text-xs text-amber-800 bg-amber-50 border border-amber-200 rounded-lg">
                        ยังไม่มีหน้าเว็บที่สร้างไว้ กรุณาสร้างหน้าในแท็บ "หน้าเว็บจากลิงก์ภายนอก" ก่อน
                      </div>
                    ) : (
                      <select
                        value={menuTargetPageId}
                        onChange={(e) => setMenuTargetPageId(e.target.value)}
                        className="w-full px-3 py-2 text-xs rounded-lg border border-slate-300 bg-white focus:outline-none focus:ring-2 focus:ring-emerald-600/30"
                      >
                        {customExternalPages.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.title} (?page={p.slug})
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                )}
              </div>

              {/* Placement Checkboxes */}
              <div className="space-y-2 pt-1">
                <div className="text-xs font-semibold text-slate-700">
                  ตำแหน่งที่ต้องการให้แสดงเมนูนี้ (เลือกได้หลายตำแหน่ง) *
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {PLACEMENT_OPTIONS.map((opt) => {
                    const checked = menuPlacements.includes(opt.id);
                    return (
                      <label
                        key={opt.id}
                        className={`p-3 rounded-lg border flex items-start gap-2.5 cursor-pointer transition-colors ${
                          checked
                            ? 'med-soft-chip border-emerald-300'
                            : 'bg-slate-50/70 border-slate-200 hover:bg-slate-100/70'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() => toggleMenuPlacement(opt.id)}
                          className="mt-0.5 rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold med-text-deep">{opt.label}</div>
                          <div className="text-[11px] text-slate-500">{opt.description}</div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-5 pt-1">
                {menuTargetType === 'external_url' && (
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={menuOpenNewTab}
                      onChange={(e) => setMenuOpenNewTab(e.target.checked)}
                      className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                    />
                    <span>เปิดลิงก์ภายนอกในแท็บใหม่ (แนะนำ)</span>
                  </label>
                )}
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={menuActive}
                    onChange={(e) => setMenuActive(e.target.checked)}
                    className="rounded border-slate-300 text-emerald-700 focus:ring-emerald-600"
                  />
                  <span>เปิดใช้งานเมนูนี้ (Active)</span>
                </label>
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t med-soft-divider">
                <button
                  type="button"
                  onClick={resetMenuForm}
                  className="px-4 py-2 text-xs font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold med-btn-primary rounded-lg cursor-pointer"
                >
                  <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>{editingMenuId ? 'บันทึกการแก้ไขเมนู' : 'สร้างเมนูเชื่อมลิงก์'}</span>
                </button>
              </div>
            </form>
          )}

          {customNavMenus.length === 0 ? (
            <div className="bg-white border med-border-soft rounded-xl p-6 text-center space-y-2">
              <div className="text-sm font-semibold med-text-deep">
                ยังไม่มีเมนูเชื่อมโยงภายนอกที่สร้างเอง
              </div>
              <p className="text-xs text-slate-500">
                กดปุ่ม "+ สร้างเมนูใหม่" เพื่อเพิ่มปุ่มเมนูใน Header, แถบซับเมนู, ศูนย์รวมเมนูหน้าหลัก หรือส่วนท้ายเว็บ
              </p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {customNavMenus.map((menu, idx) => {
                const targetPage =
                  menu.targetType === 'custom_page'
                    ? customExternalPages.find((p) => p.id === menu.customPageId)
                    : undefined;
                return (
                  <div
                    key={menu.id}
                    className={`bg-white border rounded-xl p-4 flex flex-col lg:flex-row lg:items-center justify-between gap-4 transition-colors ${
                      menu.isActive ? 'med-border-soft' : 'border-slate-200 opacity-75'
                    }`}
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <div className="w-9 h-9 rounded-lg med-soft-chip border flex items-center justify-center shrink-0 mt-0.5">
                        <CustomExternalIcon iconKey={menu.iconKey} className="w-4 h-4" />
                      </div>
                      <div className="min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-xs font-semibold text-slate-400 tabular-nums">
                            #{idx + 1}
                          </span>
                          <span className="text-sm font-bold med-text-deep">{menu.label}</span>
                          <span
                            className={`text-[11px] font-semibold px-2 py-0.5 rounded ${
                              menu.isActive
                                ? 'bg-emerald-50 text-emerald-800 border border-emerald-200'
                                : 'bg-slate-100 text-slate-500'
                            }`}
                          >
                            {menu.isActive ? 'แสดงผลอยู่' : 'ซ่อนชั่วคราว'}
                          </span>
                        </div>
                        <div className="text-xs text-slate-500 break-all">
                          {menu.targetType === 'custom_page' ? (
                            <span>
                              ปลายทาง: หน้าภายใน “{targetPage?.title ?? 'ไม่พบหน้าปลายทาง'}”
                            </span>
                          ) : (
                            <span>
                              ปลายทาง: ลิงก์ภายนอก{' '}
                              <span className="med-text-primary">{menu.externalUrl}</span>
                            </span>
                          )}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          ตำแหน่งแสดง:{' '}
                          {menu.placements
                            .map((pl) => PLACEMENT_OPTIONS.find((o) => o.id === pl)?.label ?? pl)
                            .join(' · ')}
                        </div>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                      <button
                        type="button"
                        onClick={() =>
                          onSaveCustomNavMenus(
                            customNavMenus.map((m) =>
                              m.id === menu.id ? { ...m, isActive: !m.isActive } : m
                            )
                          )
                        }
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer whitespace-nowrap"
                      >
                        {menu.isActive ? (
                          <Eye className="w-3.5 h-3.5" aria-hidden="true" />
                        ) : (
                          <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                        )}
                        <span>{menu.isActive ? 'เปิดอยู่' : 'ซ่อนอยู่'}</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => moveMenu(idx, -1)}
                        disabled={idx === 0}
                        aria-label="เลื่อนขึ้น"
                        className="p-1.5 text-slate-600 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded-lg cursor-pointer"
                      >
                        <ArrowUp className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                      <button
                        type="button"
                        onClick={() => moveMenu(idx, 1)}
                        disabled={idx === customNavMenus.length - 1}
                        aria-label="เลื่อนลง"
                        className="p-1.5 text-slate-600 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded-lg cursor-pointer"
                      >
                        <ArrowDown className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>

                      <button
                        type="button"
                        onClick={() => openEditMenuForm(menu)}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-amber-300 rounded-lg cursor-pointer whitespace-nowrap"
                      >
                        <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>แก้ไข</span>
                      </button>

                      <button
                        type="button"
                        onClick={() => {
                          onSaveCustomNavMenus(
                            customNavMenus.filter((m) => m.id !== menu.id)
                          );
                          onNotify(`ลบเมนู "${menu.label}" เรียบร้อยแล้ว`);
                        }}
                        className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg cursor-pointer whitespace-nowrap"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>ลบ</span>
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
