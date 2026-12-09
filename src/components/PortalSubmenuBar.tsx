import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  Award,
  BarChart3,
  BookOpen,
  Building2,
  CalendarDays,
  Camera,
  Compass,
  DoorOpen,
  ExternalLink,
  FileText,
  Globe,
  History,
  Image as ImageIcon,
  LayoutGrid,
  Link2,
  MapPin,
  Megaphone,
  Network,
  Shield,
  Stethoscope,
  UserCheck,
  Users,
} from 'lucide-react';
import {
  ActiveTab,
  CustomExternalPage,
  CustomNavMenuItem,
  HomeSubSection,
  PortalLanguage,
} from '../types/medicalSchool';
import { sanitizeExternalMenuUrl } from '../utils/externalMenuUtils';
import { CustomExternalIcon } from './CustomExternalIcon';

interface PortalSubmenuBarProps {
  activeTab: ActiveTab;
  homeSubSection: HomeSubSection;
  customNavMenus?: CustomNavMenuItem[];
  customExternalPages?: CustomExternalPage[];
  activeCustomPageId?: string | null;
  onSelectHomeSubSection: (sub: HomeSubSection) => void;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenCustomPage?: (pageId: string) => void;
  onOpenAdminSection?: (domain: string, subEntity: string) => void;
  isAdmin?: boolean;
  language?: PortalLanguage;
  onChangeLanguage?: (lang: PortalLanguage) => void;
}

type HomeCategoryGroupId = 'featured' | 'org' | 'media' | 'people';

interface HomeSubmenuItem {
  id: HomeSubSection;
  label: string;
  group: Exclude<HomeCategoryGroupId, 'featured'>;
  featured?: boolean;
  icon: typeof LayoutGrid;
}

const HOME_CATEGORY_GROUPS: Array<{
  id: HomeCategoryGroupId;
  label: string;
  shortLabel: string;
  icon: typeof LayoutGrid;
}> = [
  { id: 'featured', label: 'เมนูแนะนำ', shortLabel: 'แนะนำ', icon: LayoutGrid },
  { id: 'org', label: '01. องค์กรและคณาจารย์', shortLabel: '01. องค์กร', icon: Building2 },
  { id: 'media', label: '02. ข่าว · กิจกรรม · จองห้อง', shortLabel: '02. กิจกรรม', icon: CalendarDays },
  { id: 'people', label: '03. บุคลากร & สถิติ', shortLabel: '03. บุคลากร', icon: Users },
];

const HOME_SUBMENUS: HomeSubmenuItem[] = [
  { id: 'all', label: 'หน้าหลักทั้งหมด', group: 'org', featured: true, icon: LayoutGrid },
  { id: 'history', label: 'ประวัติความเป็นมา', group: 'org', icon: History },
  { id: 'vision', label: 'วิสัยทัศน์·ค่านิยม', group: 'org', icon: Compass },
  { id: 'executives', label: 'ผังผู้บริหาร', group: 'org', featured: true, icon: Network },
  { id: 'faculty', label: 'อาจารย์แพทย์', group: 'org', featured: true, icon: Stethoscope },
  { id: 'staff', label: 'เจ้าหน้าที่', group: 'org', icon: UserCheck },
  { id: 'news', label: 'ข่าวประกาศ', group: 'media', featured: true, icon: Megaphone },
  { id: 'documents', label: 'เอกสาร/แบบฟอร์ม', group: 'media', featured: true, icon: FileText },
  { id: 'calendar', label: 'ปฏิทินกิจกรรม', group: 'media', featured: true, icon: CalendarDays },
  { id: 'rooms', label: 'จองห้องออนไลน์', group: 'media', featured: true, icon: DoorOpen },
  { id: 'gallery', label: 'ภาพกิจกรรม', group: 'media', featured: true, icon: Camera },
  { id: 'directory', label: 'รายชื่อ & ค้นหา', group: 'people', featured: true, icon: Users },
  { id: 'usage', label: 'สถิติใช้งาน', group: 'people', featured: true, icon: BarChart3 },
  { id: 'contact', label: 'ติดต่อ/แผนที่', group: 'org', featured: true, icon: MapPin },
];

const SECONDARY_TAB_SUBMENUS: Record<
  Exclude<ActiveTab, 'overview' | 'admin' | 'custom_page'>,
  Array<{
    label: string;
    anchorOrAction: 'home_rooms' | 'home_calendar' | 'home_directory' | 'home_faculty' | 'tab_self';
    icon: typeof LayoutGrid;
  }>
> = {
  curriculum: [
    { label: 'ตารางเวรและปฏิทินวอร์ด', anchorOrAction: 'tab_self', icon: CalendarDays },
    { label: 'อาจารย์แพทย์แยกกลุ่มงาน', anchorOrAction: 'home_faculty', icon: Stethoscope },
    { label: 'รายชื่อ นศพ. / Intern / พี่เลี้ยง', anchorOrAction: 'home_directory', icon: Users },
    { label: 'จองห้องเรียน/ห้องประชุม', anchorOrAction: 'home_rooms', icon: DoorOpen },
  ],
  logbook: [
    { label: 'บันทึกและตรวจรับรอง E-Logbook', anchorOrAction: 'tab_self', icon: BookOpen },
    { label: 'ทำเนียบอาจารย์แพทย์ผู้ตรวจรับรอง', anchorOrAction: 'home_faculty', icon: Stethoscope },
    { label: 'ปฏิทินกิจกรรมวิชาการ', anchorOrAction: 'home_calendar', icon: CalendarDays },
    { label: 'จองห้อง Study Group / Case Review', anchorOrAction: 'home_rooms', icon: DoorOpen },
  ],
  assessment: [
    { label: 'ประเมินผล OSCE / EPA & ตัดเกรด MPL', anchorOrAction: 'tab_self', icon: Award },
    { label: 'อาจารย์แพทย์ผู้ประเมินประจำกลุ่มงาน', anchorOrAction: 'home_faculty', icon: Stethoscope },
    { label: 'ตารางสอบและปฏิทินกิจกรรม', anchorOrAction: 'home_calendar', icon: CalendarDays },
    { label: 'รายชื่อ นศพ. / แพทย์', anchorOrAction: 'home_directory', icon: Users },
  ],
  library: [
    { label: 'แนวทางเวชปฏิบัติ (CPG) & วิจัย R2R', anchorOrAction: 'tab_self', icon: BookOpen },
    { label: 'อาจารย์แพทย์ที่ปรึกษาวิจัย', anchorOrAction: 'home_faculty', icon: Stethoscope },
    { label: 'จองห้องเรียน/ห้องประชุมออนไลน์', anchorOrAction: 'home_rooms', icon: DoorOpen },
    { label: 'ข่าวประชาสัมพันธ์ & ปฏิทิน', anchorOrAction: 'home_calendar', icon: CalendarDays },
  ],
};

function groupForSubSection(sub: HomeSubSection): HomeCategoryGroupId {
  if (sub === 'all') return 'featured';
  const match = HOME_SUBMENUS.find((item) => item.id === sub);
  return match ? match.group : 'featured';
}

export function PortalSubmenuBar({
  activeTab,
  homeSubSection,
  customNavMenus = [],
  customExternalPages = [],
  activeCustomPageId = null,
  onSelectHomeSubSection,
  onSelectTab,
  onOpenCustomPage,
  onOpenAdminSection,
  isAdmin = false,
  language = 'th',
  onChangeLanguage,
}: PortalSubmenuBarProps) {
  const [activeGroup, setActiveGroup] = useState<HomeCategoryGroupId>(() =>
    groupForSubSection(homeSubSection)
  );

  useEffect(() => {
    if (homeSubSection !== 'all') {
      setActiveGroup(groupForSubSection(homeSubSection));
    }
  }, [homeSubSection]);

  const activeCustomPages = customExternalPages.filter((p) => p.isActive);
  const activePagesById = new Map(activeCustomPages.map((p) => [p.id, p]));

  const submenuExternalItems = customNavMenus
    .filter((m) => {
      if (!m.isActive || !m.placements.includes('submenu')) return false;
      if (m.targetType === 'custom_page') {
        return Boolean(m.customPageId && activePagesById.has(m.customPageId));
      }
      return Boolean(sanitizeExternalMenuUrl(m.externalUrl));
    })
    .sort((a, b) => a.orderIndex - b.orderIndex);

  const visibleHomeItems =
    activeGroup === 'featured'
      ? HOME_SUBMENUS.filter((item) => item.featured)
      : HOME_SUBMENUS.filter((item) => item.group === activeGroup);

  return (
    <div
      className="med-submenu-surface"
      aria-label="ซับเมนูนำทางด่วน"
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-1.5">
        {activeTab === 'overview' ? (
          <div className="flex items-center justify-between gap-2.5 overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-2 min-w-0">
              {/* Compact Inline Category Switcher */}
              <div
                className="flex items-center gap-0.5 p-0.5 med-submenu-rail rounded-lg shrink-0"
                role="tablist"
                aria-label="หมวดหมู่เมนูหน้าหลัก"
              >
                {HOME_CATEGORY_GROUPS.map((grp) => {
                  const Icon = grp.icon;
                  const selected = activeGroup === grp.id;
                  return (
                    <button
                      key={grp.id}
                      type="button"
                      role="tab"
                      aria-selected={selected}
                      onClick={() => {
                        setActiveGroup(grp.id);
                        if (grp.id === 'featured') {
                          onSelectHomeSubSection('all');
                        }
                      }}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 min-h-[28px] text-[11px] font-semibold rounded-md transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                        selected
                          ? 'med-submenu-active shadow-xs'
                          : 'text-slate-600 hover:text-slate-900'
                      }`}
                    >
                      <Icon
                        className={`w-3 h-3 shrink-0 ${
                          selected ? 'med-text-accent-vivid' : 'text-slate-500'
                        }`}
                        aria-hidden="true"
                      />
                      <span>{grp.shortLabel}</span>
                    </button>
                  );
                })}
              </div>

              <span className="h-5 w-px bg-slate-300/70 shrink-0" aria-hidden="true" />

              {/* Inline Compact Submenus */}
              <div
                className="flex items-center gap-1 overflow-x-auto no-scrollbar"
                role="tablist"
                aria-label="ซับเมนูในหมวดที่เลือก"
              >
                {activeGroup !== 'featured' && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveGroup('featured');
                      onSelectHomeSubSection('all');
                    }}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 min-h-[30px] text-xs font-medium rounded-md transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                      homeSubSection === 'all'
                        ? 'med-submenu-active shadow-xs'
                        : 'bg-white med-text-primary border border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <LayoutGrid className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>ทั้งหมด</span>
                  </button>
                )}

                {visibleHomeItems.map((item) => {
                  const Icon = item.icon;
                  const active = homeSubSection === item.id;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      role="tab"
                      aria-selected={active}
                      onClick={() => onSelectHomeSubSection(item.id)}
                      className={`inline-flex items-center gap-1 px-2.5 py-1 min-h-[30px] text-xs font-medium rounded-md transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                        active
                          ? 'med-submenu-active shadow-xs'
                          : 'bg-white text-slate-700 border border-slate-200/90 hover:border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      <Icon
                        className={`w-3.5 h-3.5 shrink-0 ${
                          active ? 'med-text-accent-vivid' : 'med-text-accent'
                        }`}
                        aria-hidden="true"
                      />
                      <span>{item.label}</span>
                    </button>
                  );
                })}

                {submenuExternalItems.map((ext) => {
                  if (ext.targetType === 'custom_page' && ext.customPageId) {
                    return (
                      <button
                        key={ext.id}
                        type="button"
                        onClick={() => onOpenCustomPage?.(ext.customPageId!)}
                        className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[30px] text-xs font-medium text-emerald-950 bg-emerald-50/80 border border-emerald-200 hover:border-amber-300 hover:bg-emerald-50 rounded-md transition-all whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <CustomExternalIcon iconKey={ext.iconKey} className="w-3.5 h-3.5 med-text-accent shrink-0" />
                        <span>{ext.label}</span>
                      </button>
                    );
                  }
                  const safeUrl = sanitizeExternalMenuUrl(ext.externalUrl);
                  if (!safeUrl) return null;
                  return (
                    <a
                      key={ext.id}
                      href={safeUrl}
                      target={ext.openInNewTab !== false ? '_blank' : undefined}
                      rel={ext.openInNewTab !== false ? 'noopener noreferrer' : undefined}
                      className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[30px] text-xs font-medium text-slate-700 bg-white border border-slate-200/90 hover:border-amber-300 hover:bg-slate-50 rounded-md transition-all whitespace-nowrap shrink-0"
                    >
                      <CustomExternalIcon iconKey={ext.iconKey} className="w-3.5 h-3.5 med-text-accent shrink-0" />
                      <span>{ext.label}</span>
                      <ExternalLink className="w-3 h-3 text-slate-400 shrink-0" aria-hidden="true" />
                    </a>
                  );
                })}
              </div>
            </div>

            <div className="flex items-center gap-1.5 shrink-0">
              {onChangeLanguage && (
                <div
                  className="flex items-center gap-0.5 p-0.5 bg-slate-100 rounded-lg border border-slate-200 shrink-0"
                  role="group"
                  aria-label="สลับภาษาหน้าเว็บไซต์"
                >
                  <Globe className="w-3 h-3 text-slate-500 ml-1.5 mr-0.5" aria-hidden="true" />
                  <button
                    type="button"
                    onClick={() => onChangeLanguage('th')}
                    className={`px-2 py-0.5 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      language === 'th'
                        ? 'bg-white med-text-primary shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    TH
                  </button>
                  <button
                    type="button"
                    onClick={() => onChangeLanguage('en')}
                    className={`px-2 py-0.5 text-[11px] font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                      language === 'en'
                        ? 'bg-white med-text-primary shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    EN
                  </button>
                </div>
              )}

              {isAdmin && onOpenAdminSection && (
                <div className="hidden 2xl:flex items-center gap-1.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => onOpenAdminSection('institutional', 'heroCovers')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[30px] text-[11px] font-semibold med-cta-primary rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ImageIcon className="w-3 h-3" aria-hidden="true" />
                    <span>จัดการภาพหน้าปก</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAdminSection('institutional', 'entryPromoPopup')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[30px] text-[11px] font-semibold med-soft-chip border rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer hover:brightness-95"
                  >
                    <Megaphone className="w-3 h-3 med-text-primary" aria-hidden="true" />
                    <span>Popup หน้าแรก</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAdminSection('institutional', 'siteBranding')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[30px] text-[11px] font-semibold text-amber-950 bg-amber-100/90 hover:bg-amber-200 border border-amber-300/80 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Building2 className="w-3 h-3 text-amber-800" aria-hidden="true" />
                    <span>แต่งธีม · โลโก้เว็บ</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        ) : activeTab === 'admin' ? (
          <div className="flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1.5 px-2 py-1 text-xs font-semibold med-text-primary whitespace-nowrap shrink-0">
                <Shield className="w-3.5 h-3.5 med-text-accent" aria-hidden="true" />
                <span>ศูนย์จัดการแอดมินครบวงจร (หน้าเดียวทั้งหมด):</span>
              </span>
              {onOpenAdminSection && (
                <>
                  <button
                    type="button"
                    onClick={() => onOpenAdminSection('institutional', 'heroCovers')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[30px] text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-amber-300 hover:text-slate-900 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <ImageIcon className="w-3.5 h-3.5 med-text-accent" aria-hidden="true" />
                    <span>ภาพหน้าปกเว็บ</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAdminSection('institutional', 'entryPromoPopup')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[30px] text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-amber-300 hover:text-slate-900 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Megaphone className="w-3.5 h-3.5 med-text-accent" aria-hidden="true" />
                    <span>Popup ประชาสัมพันธ์</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAdminSection('institutional', 'siteBranding')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[30px] text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-amber-300 hover:text-slate-900 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Building2 className="w-3.5 h-3.5 med-text-accent" aria-hidden="true" />
                    <span>แบรนด์ · โลโก้ · ธีม</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAdminSection('institutional', 'externalMenuPages')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[30px] text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-amber-300 hover:text-slate-900 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Link2 className="w-3.5 h-3.5 med-text-accent" aria-hidden="true" />
                    <span>เมนู & หน้าลิงก์ภายนอก</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAdminSection('shifts', 'roomBookings')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[30px] text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-amber-300 hover:text-slate-900 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <DoorOpen className="w-3.5 h-3.5 med-text-accent" aria-hidden="true" />
                    <span>อนุมัติห้องประชุม</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenAdminSection('system', 'authManage')}
                    className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[30px] text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-amber-300 hover:text-slate-900 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Users className="w-3.5 h-3.5 med-text-accent" aria-hidden="true" />
                    <span>จัดการสมาชิก · QR · Cloud</span>
                  </button>
                </>
              )}
            </div>

            <button
              type="button"
              onClick={() => {
                onSelectTab('overview');
                onSelectHomeSubSection('all');
              }}
              className="inline-flex items-center gap-1 text-xs font-semibold med-text-primary hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
              <span>กลับหน้าหลักเว็บไซต์</span>
            </button>
          </div>
        ) : activeTab === 'custom_page' ? (
          <div className="flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold med-text-primary whitespace-nowrap shrink-0">
                <Globe className="w-3.5 h-3.5 med-text-accent" aria-hidden="true" />
                <span>หน้าเชื่อมโยงภายนอก:</span>
              </span>
              {activeCustomPages.map((pg) => {
                const selected = pg.id === activeCustomPageId;
                return (
                  <button
                    key={pg.id}
                    type="button"
                    onClick={() => onOpenCustomPage?.(pg.id)}
                    className={`inline-flex items-center gap-1 px-2.5 py-1 min-h-[30px] text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      selected
                        ? 'med-submenu-active shadow-xs'
                        : 'bg-white text-slate-700 border border-slate-200 hover:border-amber-300'
                    }`}
                  >
                    <CustomExternalIcon iconKey={pg.iconKey} className="w-3.5 h-3.5 shrink-0" />
                    <span>{pg.title}</span>
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-2 shrink-0">
              {isAdmin && onOpenAdminSection && (
                <button
                  type="button"
                  onClick={() => onOpenAdminSection('institutional', 'externalMenuPages')}
                  className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[30px] text-xs font-semibold med-soft-chip border rounded-md whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>จัดการเมนู/หน้าภายนอก</span>
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  onSelectTab('overview');
                  onSelectHomeSubSection('all');
                }}
                className="inline-flex items-center gap-1 text-xs font-semibold med-text-primary hover:underline whitespace-nowrap shrink-0 cursor-pointer"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>กลับหน้าหลัก</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="flex items-center justify-between gap-2 overflow-x-auto no-scrollbar">
            <div className="flex items-center gap-1.5">
              <span className="inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold med-text-primary whitespace-nowrap shrink-0">
                {activeTab === 'curriculum' && <Stethoscope className="w-3.5 h-3.5" aria-hidden="true" />}
                {activeTab === 'logbook' && <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />}
                {activeTab === 'assessment' && <Award className="w-3.5 h-3.5" aria-hidden="true" />}
                {activeTab === 'library' && <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />}
                <span>ทางลัด:</span>
              </span>
              {SECONDARY_TAB_SUBMENUS[activeTab].map((sub) => {
                const Icon = sub.icon;
                return (
                  <button
                    key={sub.label}
                    type="button"
                    onClick={() => {
                      if (sub.anchorOrAction === 'home_rooms') {
                        onSelectTab('overview');
                        onSelectHomeSubSection('rooms');
                      } else if (sub.anchorOrAction === 'home_calendar') {
                        onSelectTab('overview');
                        onSelectHomeSubSection('calendar');
                      } else if (sub.anchorOrAction === 'home_directory') {
                        onSelectTab('overview');
                        onSelectHomeSubSection('directory');
                      } else if (sub.anchorOrAction === 'home_faculty') {
                        onSelectTab('overview');
                        onSelectHomeSubSection('faculty');
                      } else {
                        window.scrollTo({ top: 0, behavior: 'smooth' });
                      }
                    }}
                    className="inline-flex items-center gap-1 px-2.5 py-1 min-h-[30px] text-xs font-medium text-slate-700 bg-white border border-slate-200 hover:border-amber-300 hover:text-slate-900 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Icon className="w-3.5 h-3.5 med-text-accent shrink-0" aria-hidden="true" />
                    <span>{sub.label}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={() => {
                onSelectTab('overview');
                onSelectHomeSubSection('all');
              }}
              className="text-xs font-semibold med-text-primary hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              กลับหน้าหลัก →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
