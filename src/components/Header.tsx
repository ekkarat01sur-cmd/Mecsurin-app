import { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  Camera,
  ChevronDown,
  Compass,
  DoorOpen,
  ExternalLink,
  History,
  LayoutGrid,
  Link2,
  Lock,
  LogOut,
  Megaphone,
  Menu,
  Network,
  Stethoscope,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  ActiveTab,
  CustomExternalPage,
  CustomNavMenuItem,
  HomeSubSection,
} from '../types/medicalSchool';
import { sanitizeExternalMenuUrl } from '../utils/externalMenuUtils';
import { AgencyLogo } from './AgencyLogo';
import { CustomExternalIcon } from './CustomExternalIcon';

interface HeaderProps {
  activeTab: ActiveTab;
  homeSubSection?: HomeSubSection;
  isAuthenticated?: boolean;
  siteName?: string;
  siteShortName?: string;
  logoUrl?: string;
  customNavMenus?: CustomNavMenuItem[];
  customExternalPages?: CustomExternalPage[];
  activeCustomPageId?: string | null;
  onSelectTab: (tab: ActiveTab) => void;
  onSelectHomeSubSection?: (sub: HomeSubSection) => void;
  onOpenCustomPage?: (pageId: string) => void;
  onOpenNewLogbook: () => void;
  onOpenAuthLogin?: () => void;
  onLogout?: () => void;
}

const NAV_ITEMS: { id: ActiveTab; label: string }[] = [
  { id: 'overview', label: 'หน้าหลัก' },
  { id: 'curriculum', label: 'หลักสูตรและเวร' },
  { id: 'logbook', label: 'E-Logbook' },
  { id: 'assessment', label: 'ประเมินผล OSCE' },
  { id: 'library', label: 'คลังความรู้' },
];

interface MegaMenuGroup {
  groupTitle: string;
  items: Array<{
    id: HomeSubSection;
    label: string;
    subtitle: string;
    icon: typeof LayoutGrid;
  }>;
}

const HOME_MEGA_MENU_GROUPS: MegaMenuGroup[] = [
  {
    groupTitle: '01. องค์กรและคณาจารย์',
    items: [
      {
        id: 'all',
        label: 'ภาพรวมหน้าหลักทั้งหมด',
        subtitle: 'เข้าถึงทุกหมวดหมู่ในหน้าเดียว',
        icon: LayoutGrid,
      },
      {
        id: 'history',
        label: 'ประวัติความเป็นมา',
        subtitle: 'พัฒนาการ ศศค. รพ.สุรินทร์',
        icon: History,
      },
      {
        id: 'vision',
        label: 'วิสัยทัศน์ · พันธกิจ · ค่านิยม',
        subtitle: 'อัตลักษณ์และวัฒนธรรมองค์กร',
        icon: Compass,
      },
      {
        id: 'executives',
        label: 'ผังทำเนียบผู้บริหาร',
        subtitle: 'โครงสร้างผู้อำนวยการและรองฯ',
        icon: Network,
      },
      {
        id: 'faculty',
        label: 'อาจารย์แพทย์แยกกลุ่มงาน',
        subtitle: 'ทำเนียบคณาจารย์ 12 สาขาวิชา',
        icon: Stethoscope,
      },
      {
        id: 'staff',
        label: 'เจ้าหน้าที่ศูนย์แพทยฯ',
        subtitle: 'ฝ่ายวิชาการ กิจการ นศ. และโสตฯ',
        icon: UserCheck,
      },
    ],
  },
  {
    groupTitle: '02. ข่าวสาร กิจกรรม และบริการ',
    items: [
      {
        id: 'news',
        label: 'ข่าวประชาสัมพันธ์',
        subtitle: 'ประกาศวิชาการ ตารางสอบ หอพัก',
        icon: Megaphone,
      },
      {
        id: 'calendar',
        label: 'ปฏิทินกิจกรรมและเวร',
        subtitle: 'ตารางกิจกรรมและหมุนเวียนวอร์ด',
        icon: CalendarDays,
      },
      {
        id: 'rooms',
        label: 'จองห้องเรียน/ประชุมออนไลน์',
        subtitle: 'ตรวจสอบห้องว่างและลงเวลาจอง',
        icon: DoorOpen,
      },
      {
        id: 'gallery',
        label: 'ภาพกิจกรรมต่างๆ',
        subtitle: 'คลังภาพและลิงก์อัลบั้มเพิ่มเติม',
        icon: Camera,
      },
    ],
  },
  {
    groupTitle: '03. กำลังคนคลินิกและสถิติ',
    items: [
      {
        id: 'directory',
        label: 'รายชื่อ นศพ. / แพทย์ & ค้นหา',
        subtitle: 'แยกชั้นปี 4-6 · Intern · ประจำบ้าน',
        icon: Users,
      },
      {
        id: 'usage',
        label: 'สถิติเข้าใช้งานระบบ',
        subtitle: 'แดชบอร์ดรอบปี รอบเดือน รอบวัน',
        icon: BarChart3,
      },
    ],
  },
];

export function Header({
  activeTab,
  homeSubSection = 'all',
  isAuthenticated = true,
  siteName = 'ศูนย์แพทยศาสตรศึกษาชั้นคลินิก โรงพยาบาลสุรินทร์',
  siteShortName = 'ศศค. โรงพยาบาลสุรินทร์',
  logoUrl,
  customNavMenus = [],
  customExternalPages = [],
  activeCustomPageId = null,
  onSelectTab,
  onSelectHomeSubSection,
  onOpenCustomPage,
  onOpenNewLogbook,
  onOpenAuthLogin,
  onLogout,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [overviewDropdownOpen, setOverviewDropdownOpen] = useState(false);
  const [externalDropdownOpen, setExternalDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);
  const externalDropdownRef = useRef<HTMLDivElement | null>(null);

  const activePagesById = new Map(
    customExternalPages.filter((p) => p.isActive).map((p) => [p.id, p])
  );

  const headerExternalMenus = customNavMenus
    .filter((m) => {
      if (!m.isActive || !m.placements.includes('header')) return false;
      if (m.targetType === 'custom_page') {
        return Boolean(m.customPageId && activePagesById.has(m.customPageId));
      }
      return Boolean(sanitizeExternalMenuUrl(m.externalUrl));
    })
    .sort((a, b) => a.orderIndex - b.orderIndex);

  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      const target = e.target as Node;
      if (dropdownRef.current && !dropdownRef.current.contains(target)) {
        setOverviewDropdownOpen(false);
      }
      if (externalDropdownRef.current && !externalDropdownRef.current.contains(target)) {
        setExternalDropdownOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOverviewDropdownOpen(false);
        setExternalDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handlePointerDown);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      document.removeEventListener('keydown', handleEsc);
    };
  }, []);

  const handleNavClick = (tab: ActiveTab) => {
    onSelectTab(tab);
    if (tab === 'overview') {
      onSelectHomeSubSection?.('all');
    }
    setOverviewDropdownOpen(false);
    setExternalDropdownOpen(false);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubNavClick = (sub: HomeSubSection) => {
    onSelectTab('overview');
    onSelectHomeSubSection?.(sub);
    setOverviewDropdownOpen(false);
    setExternalDropdownOpen(false);
    setMobileMenuOpen(false);
  };

  const handleCustomPageNavClick = (pageId: string) => {
    onOpenCustomPage?.(pageId);
    setOverviewDropdownOpen(false);
    setExternalDropdownOpen(false);
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <header className="sticky top-0 z-40 pt-[env(safe-area-inset-top)] med-header-surface backdrop-blur-xl">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Institutional emblem & single-line wordmark */}
        <button
          type="button"
          onClick={() => handleNavClick('overview')}
          className="inline-flex items-center gap-2.5 text-left font-serif text-base sm:text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer hover:opacity-90 transition-opacity group max-w-[68vw] sm:max-w-[360px]"
        >
          <AgencyLogo
            size="sm"
            logoUrl={logoUrl}
            alt={`โลโก้ ${siteName}`}
            className="transition-transform duration-200 group-hover:scale-105"
          />
          <span className="truncate">{siteShortName || siteName}</span>
        </button>

        {/* Zone 2: 5 concise single-line text nav links (with Overview categorized mega-menu) */}
        <nav className="hidden lg:flex items-center gap-7" aria-label="เมนูหลัก">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            const requiresLogin =
              !isAuthenticated && (item.id === 'logbook' || item.id === 'assessment');
            if (item.id === 'overview' && onSelectHomeSubSection) {
              return (
                <div
                  key={item.id}
                  ref={dropdownRef}
                  className="relative flex items-center"
                  onMouseEnter={() => setOverviewDropdownOpen(true)}
                  onMouseLeave={() => setOverviewDropdownOpen(false)}
                >
                  <button
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors inline-flex items-center gap-1 ${
                      isActive ? 'text-white font-semibold' : 'text-white/80 hover:text-white'
                    }`}
                  >
                    <span>{item.label}</span>
                    {isActive && (
                      <span
                        className="absolute inset-x-0 -bottom-[1px] h-[2.5px] med-nav-underline rounded-t-xs shadow-[0_0_10px_rgba(247,223,146,0.55)]"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setOverviewDropdownOpen((prev) => !prev)}
                    aria-label="เปิดซับเมนูหน้าหลัก"
                    aria-expanded={overviewDropdownOpen}
                    className="p-1 text-white/75 hover:text-white cursor-pointer"
                  >
                    <ChevronDown
                      className={`w-3.5 h-3.5 transition-transform ${
                        overviewDropdownOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  {overviewDropdownOpen && (
                    <div className="absolute left-0 top-full pt-2 w-[720px] max-w-[92vw] z-50 animate-med-fade-up">
                      <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
                        <div className="px-5 py-3 med-hero-surface text-white flex items-center justify-between gap-4">
                          <div className="text-xs font-semibold med-text-accent-soft truncate">
                            {siteName} · หมวดหมู่เมนูหน้าหลัก
                          </div>
                          <button
                            type="button"
                            onClick={() => handleNavClick('library')}
                            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-white/90 hover:text-white cursor-pointer whitespace-nowrap shrink-0"
                          >
                            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>คลัง CPG & ตำราแพทย์</span>
                          </button>
                        </div>

                        <div className="p-4 grid grid-cols-3 gap-4 max-h-[72vh] overflow-y-auto bg-slate-50/70">
                          {HOME_MEGA_MENU_GROUPS.map((group) => (
                            <div key={group.groupTitle} className="space-y-2">
                              <div className="px-2 pb-1.5 border-b border-slate-200 text-[11px] font-bold med-text-primary">
                                {group.groupTitle}
                              </div>
                              <div className="space-y-1">
                                {group.items.map((sub) => {
                                  const Icon = sub.icon;
                                  const subActive =
                                    activeTab === 'overview' && homeSubSection === sub.id;
                                  return (
                                    <button
                                      key={sub.id}
                                      type="button"
                                      onClick={() => handleSubNavClick(sub.id)}
                                      className={`w-full text-left px-2.5 py-2 rounded-xl transition-colors cursor-pointer flex items-start gap-2.5 ${
                                        subActive
                                          ? 'med-submenu-active shadow-xs'
                                          : 'bg-white/90 text-slate-700 border border-transparent hover:border-slate-200 hover:bg-white'
                                      }`}
                                    >
                                      <Icon
                                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                                          subActive ? 'med-text-accent-soft' : 'med-text-accent'
                                        }`}
                                        aria-hidden="true"
                                      />
                                      <div className="min-w-0">
                                        <div className="text-xs font-semibold leading-snug">
                                          {sub.label}
                                        </div>
                                        <div
                                          className={`text-[11px] leading-tight mt-0.5 ${
                                            subActive ? 'text-white/85' : 'text-slate-500'
                                          }`}
                                        >
                                          {sub.subtitle}
                                        </div>
                                      </div>
                                    </button>
                                  );
                                })}
                              </div>
                            </div>
                          ))}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              );
            }

            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors inline-flex items-center gap-1.5 ${
                  isActive ? 'text-white font-semibold' : 'text-white/80 hover:text-white'
                }`}
              >
                <span>{item.label}</span>
                {requiresLogin && (
                  <Lock className="w-3 h-3 text-amber-300/90 shrink-0" aria-label="ต้องเข้าสู่ระบบ" />
                )}
                {isActive && (
                  <span
                    className="absolute inset-x-0 -bottom-[1px] h-[2.5px] med-nav-underline rounded-t-xs shadow-[0_0_10px_rgba(247,223,146,0.55)]"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}

          {headerExternalMenus.length > 0 && (
            <div
              ref={externalDropdownRef}
              className="relative flex items-center"
              onMouseEnter={() => setExternalDropdownOpen(true)}
              onMouseLeave={() => setExternalDropdownOpen(false)}
            >
              <button
                type="button"
                onClick={() => setExternalDropdownOpen((prev) => !prev)}
                aria-expanded={externalDropdownOpen}
                className={`relative py-2 text-sm font-medium whitespace-nowrap shrink-0 cursor-pointer transition-colors inline-flex items-center gap-1 ${
                  activeTab === 'custom_page'
                    ? 'text-white font-semibold'
                    : 'text-white/85 hover:text-white'
                }`}
              >
                <Link2 className="w-3.5 h-3.5 med-text-accent-soft" aria-hidden="true" />
                <span>ลิงก์ภายนอก</span>
                <ChevronDown
                  className={`w-3.5 h-3.5 transition-transform ${
                    externalDropdownOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
                {activeTab === 'custom_page' && (
                  <span
                    className="absolute inset-x-0 -bottom-[1px] h-[2.5px] med-nav-underline rounded-t-xs shadow-[0_0_10px_rgba(247,223,146,0.55)]"
                    aria-hidden="true"
                  />
                )}
              </button>

              {externalDropdownOpen && (
                <div className="absolute right-0 top-full pt-2 w-80 z-50 animate-med-fade-up">
                  <div className="bg-white rounded-2xl border border-slate-200 shadow-2xl overflow-hidden">
                    <div className="px-4 py-2.5 med-hero-surface text-white text-xs font-semibold med-text-accent-soft">
                      เมนูและหน้าเชื่อมโยงภายนอก ({headerExternalMenus.length})
                    </div>
                    <div className="p-2.5 space-y-1 max-h-[65vh] overflow-y-auto bg-slate-50/70">
                      {headerExternalMenus.map((menu) => {
                        if (menu.targetType === 'custom_page' && menu.customPageId) {
                          const isCurrentPage =
                            activeTab === 'custom_page' && activeCustomPageId === menu.customPageId;
                          return (
                            <button
                              key={menu.id}
                              type="button"
                              onClick={() => handleCustomPageNavClick(menu.customPageId!)}
                              className={`w-full text-left px-3 py-2.5 rounded-xl transition-colors cursor-pointer flex items-start gap-2.5 ${
                                isCurrentPage
                                  ? 'med-submenu-active shadow-xs'
                                  : 'bg-white text-slate-700 border border-transparent hover:border-slate-200'
                              }`}
                            >
                              <CustomExternalIcon
                                iconKey={menu.iconKey}
                                className={`w-4 h-4 shrink-0 mt-0.5 ${
                                  isCurrentPage ? 'med-text-accent-soft' : 'med-text-accent'
                                }`}
                              />
                              <div className="min-w-0">
                                <div className="text-xs font-semibold leading-snug">{menu.label}</div>
                                {menu.subtitle && (
                                  <div
                                    className={`text-[11px] mt-0.5 line-clamp-1 ${
                                      isCurrentPage ? 'text-white/85' : 'text-slate-500'
                                    }`}
                                  >
                                    {menu.subtitle}
                                  </div>
                                )}
                              </div>
                            </button>
                          );
                        }

                        const safeUrl = sanitizeExternalMenuUrl(menu.externalUrl);
                        if (!safeUrl) return null;
                        return (
                          <a
                            key={menu.id}
                            href={safeUrl}
                            target={menu.openInNewTab !== false ? '_blank' : undefined}
                            rel={menu.openInNewTab !== false ? 'noopener noreferrer' : undefined}
                            onClick={() => setExternalDropdownOpen(false)}
                            className="w-full text-left px-3 py-2.5 rounded-xl bg-white text-slate-700 border border-transparent hover:border-slate-200 transition-colors flex items-start justify-between gap-2.5"
                          >
                            <div className="flex items-start gap-2.5 min-w-0">
                              <CustomExternalIcon
                                iconKey={menu.iconKey}
                                className="w-4 h-4 shrink-0 mt-0.5 med-text-accent"
                              />
                              <div className="min-w-0">
                                <div className="text-xs font-semibold leading-snug">{menu.label}</div>
                                {menu.subtitle && (
                                  <div className="text-[11px] text-slate-500 mt-0.5 line-clamp-1">
                                    {menu.subtitle}
                                  </div>
                                )}
                              </div>
                            </div>
                            <ExternalLink className="w-3.5 h-3.5 text-slate-400 shrink-0 mt-0.5" aria-hidden="true" />
                          </a>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </nav>

        {/* Zone 3: Primary actions + clear Logout */}
        <div className="flex items-center gap-2 shrink-0">
          {isAuthenticated ? (
            <>
              <button
                type="button"
                onClick={onOpenNewLogbook}
                className="hidden sm:inline-flex items-center justify-center px-3.5 py-2 text-sm font-semibold med-cta-primary rounded-lg transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer"
              >
                บันทึกหัตถการ
              </button>
              {onLogout && (
                <button
                  type="button"
                  onClick={onLogout}
                  className="hidden sm:inline-flex items-center justify-center gap-1.5 px-3.5 py-2 text-xs sm:text-sm font-semibold text-white bg-rose-600/90 hover:bg-rose-600 border border-rose-300/60 shadow-sm rounded-lg transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>ออกจากระบบ</span>
                </button>
              )}
            </>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuthLogin?.()}
              className="inline-flex items-center justify-center px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold med-cta-primary rounded-lg transition-all duration-200 whitespace-nowrap shrink-0 cursor-pointer"
            >
              เข้าสู่ระบบ
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="lg:hidden inline-flex items-center justify-center w-11 h-11 text-white/85 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
            aria-label={mobileMenuOpen ? 'ปิดเมนูนำทาง' : 'เปิดเมนูนำทาง'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden med-drawer-surface px-4 py-4 space-y-3 animate-med-fade-up max-h-[82vh] overflow-y-auto">
          <nav className="flex flex-col space-y-1.5" aria-label="เมนูหลักมือถือ">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              const requiresLogin =
                !isAuthenticated && (item.id === 'logbook' || item.id === 'assessment');
              return (
                <div key={item.id} className="space-y-1.5">
                  <button
                    type="button"
                    onClick={() => handleNavClick(item.id)}
                    className={`w-full text-left px-3 py-3 min-h-[44px] rounded-lg text-sm font-medium transition-colors cursor-pointer flex items-center justify-between gap-2 ${
                      isActive
                        ? 'bg-white/15 med-text-accent-soft border border-amber-200/40'
                        : 'text-white/90 hover:bg-white/10'
                    }`}
                  >
                    <span>{item.label}</span>
                    {requiresLogin && (
                      <span className="inline-flex items-center gap-1 text-[11px] text-amber-300">
                        <Lock className="w-3 h-3" aria-hidden="true" />
                        <span>ต้องเข้าสู่ระบบ</span>
                      </span>
                    )}
                  </button>
                  {item.id === 'overview' && onSelectHomeSubSection && (
                    <div className="pl-2 space-y-2.5 pt-1 pb-2">
                      {HOME_MEGA_MENU_GROUPS.map((group) => (
                        <div key={group.groupTitle} className="space-y-1">
                          <div className="px-1 text-[10px] font-semibold med-text-accent-soft">
                            {group.groupTitle}
                          </div>
                          <div className="grid grid-cols-2 gap-1.5">
                            {group.items
                              .filter((s) => s.id !== 'all')
                              .map((sub) => {
                                const Icon = sub.icon;
                                const subActive =
                                  activeTab === 'overview' && homeSubSection === sub.id;
                                return (
                                  <button
                                    key={sub.id}
                                    type="button"
                                    onClick={() => handleSubNavClick(sub.id)}
                                    className={`text-left px-2.5 py-2 rounded-md text-[11px] transition-colors cursor-pointer flex items-center gap-1.5 ${
                                      subActive
                                        ? 'bg-white/20 text-white font-semibold border border-amber-200/45'
                                        : 'bg-white/5 text-white/80 hover:bg-white/10'
                                    }`}
                                  >
                                    <Icon className="w-3.5 h-3.5 med-text-accent-vivid shrink-0" aria-hidden="true" />
                                    <span className="truncate">{sub.label}</span>
                                  </button>
                                );
                              })}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            })}

            {headerExternalMenus.length > 0 && (
              <div className="pt-2 border-t border-white/10 space-y-1.5">
                <div className="px-2 text-[10px] font-semibold med-text-accent-soft">
                  เมนูและหน้าเชื่อมโยงภายนอก
                </div>
                <div className="space-y-1">
                  {headerExternalMenus.map((menu) => {
                    if (menu.targetType === 'custom_page' && menu.customPageId) {
                      const isCurrentPage =
                        activeTab === 'custom_page' && activeCustomPageId === menu.customPageId;
                      return (
                        <button
                          key={menu.id}
                          type="button"
                          onClick={() => handleCustomPageNavClick(menu.customPageId!)}
                          className={`w-full text-left px-3 py-2.5 rounded-lg text-xs font-medium flex items-center gap-2 cursor-pointer ${
                            isCurrentPage
                              ? 'bg-white/20 text-white border border-amber-200/45'
                              : 'bg-white/5 text-white/85 hover:bg-white/10'
                          }`}
                        >
                          <CustomExternalIcon iconKey={menu.iconKey} className="w-3.5 h-3.5 med-text-accent-vivid shrink-0" />
                          <span className="truncate">{menu.label}</span>
                        </button>
                      );
                    }
                    const safeUrl = sanitizeExternalMenuUrl(menu.externalUrl);
                    if (!safeUrl) return null;
                    return (
                      <a
                        key={menu.id}
                        href={safeUrl}
                        target={menu.openInNewTab !== false ? '_blank' : undefined}
                        rel={menu.openInNewTab !== false ? 'noopener noreferrer' : undefined}
                        onClick={() => setMobileMenuOpen(false)}
                        className="w-full text-left px-3 py-2.5 rounded-lg text-xs font-medium bg-white/5 text-white/85 hover:bg-white/10 flex items-center justify-between gap-2"
                      >
                        <span className="inline-flex items-center gap-2 min-w-0">
                          <CustomExternalIcon iconKey={menu.iconKey} className="w-3.5 h-3.5 med-text-accent-vivid shrink-0" />
                          <span className="truncate">{menu.label}</span>
                        </span>
                        <ExternalLink className="w-3.5 h-3.5 text-white/60 shrink-0" aria-hidden="true" />
                      </a>
                    );
                  })}
                </div>
              </div>
            )}
          </nav>
          <div className="pt-2 border-t border-white/10 sm:hidden space-y-2">
            {isAuthenticated ? (
              <>
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onOpenNewLogbook();
                  }}
                  className="w-full px-4 py-2.5 text-sm font-semibold med-cta-primary rounded-lg transition-colors cursor-pointer"
                >
                  บันทึกหัตถการ
                </button>
                {onLogout && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onLogout();
                    }}
                    className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-rose-600 hover:bg-rose-700 border border-rose-300/60 rounded-lg transition-colors cursor-pointer"
                  >
                    <LogOut className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>ออกจากระบบ</span>
                  </button>
                )}
              </>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuthLogin?.();
                }}
                className="w-full px-4 py-2.5 text-sm font-semibold med-cta-primary rounded-lg transition-colors cursor-pointer"
              >
                เข้าสู่ระบบ (E-Logbook · แบบประเมิน)
              </button>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
