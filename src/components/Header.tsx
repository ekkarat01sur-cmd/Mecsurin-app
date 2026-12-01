import { useEffect, useRef, useState } from 'react';
import {
  BarChart3,
  BookOpen,
  CalendarDays,
  Camera,
  ChevronDown,
  Compass,
  DoorOpen,
  History,
  LayoutGrid,
  Lock,
  Megaphone,
  Menu,
  Network,
  Stethoscope,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import { ActiveTab, HomeSubSection } from '../types/medicalSchool';
import { AgencyLogo } from './AgencyLogo';

interface HeaderProps {
  activeTab: ActiveTab;
  homeSubSection?: HomeSubSection;
  isAuthenticated?: boolean;
  onSelectTab: (tab: ActiveTab) => void;
  onSelectHomeSubSection?: (sub: HomeSubSection) => void;
  onOpenNewLogbook: () => void;
  onOpenAuthLogin?: () => void;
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
        subtitle: 'พัฒนาการ ศพค. รพ.สุรินทร์',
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
  onSelectTab,
  onSelectHomeSubSection,
  onOpenNewLogbook,
  onOpenAuthLogin,
}: HeaderProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [overviewDropdownOpen, setOverviewDropdownOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const handlePointerDown = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOverviewDropdownOpen(false);
      }
    };
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOverviewDropdownOpen(false);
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
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubNavClick = (sub: HomeSubSection) => {
    onSelectTab('overview');
    onSelectHomeSubSection?.(sub);
    setOverviewDropdownOpen(false);
    setMobileMenuOpen(false);
  };

  return (
    <header className="sticky top-0 z-40 pt-[env(safe-area-inset-top)] bg-gradient-to-r from-[#04193E]/95 via-[#08347A]/95 to-[#0B46A0]/95 backdrop-blur-xl border-b border-sky-300/20 shadow-[0_8px_28px_-10px_rgba(4,25,62,0.55)]">
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 h-14 sm:h-16 flex items-center justify-between gap-4 sm:gap-8">
        {/* Zone 1: Institutional emblem & single-line wordmark */}
        <button
          type="button"
          onClick={() => handleNavClick('overview')}
          className="inline-flex items-center gap-2.5 text-left font-serif text-base sm:text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0 cursor-pointer hover:text-[#7DD3FC] transition-colors group"
        >
          <AgencyLogo
            size="sm"
            className="transition-transform duration-200 group-hover:scale-105"
          />
          <span>ศพค. โรงพยาบาลสุรินทร์</span>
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
                      isActive ? 'text-white font-semibold' : 'text-sky-100/80 hover:text-white'
                    }`}
                  >
                    <span>{item.label}</span>
                    {isActive && (
                      <span
                        className="absolute inset-x-0 -bottom-[1px] h-[2.5px] bg-gradient-to-r from-[#38BDF8] via-[#7DD3FC] to-[#FBBF24] rounded-t-xs shadow-[0_0_10px_rgba(56,189,248,0.7)]"
                        aria-hidden="true"
                      />
                    )}
                  </button>
                  <button
                    type="button"
                    onClick={() => setOverviewDropdownOpen((prev) => !prev)}
                    aria-label="เปิดซับเมนูหน้าหลัก"
                    aria-expanded={overviewDropdownOpen}
                    className="p-1 text-sky-200 hover:text-white cursor-pointer"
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
                      <div className="bg-white rounded-2xl border border-sky-200 shadow-2xl overflow-hidden">
                        <div className="px-5 py-3 bg-gradient-to-r from-[#04183B] to-[#08347A] text-white flex items-center justify-between gap-4">
                          <div className="text-xs font-semibold text-[#7DD3FC]">
                            ศูนย์แพทยศาสตรศึกษาชั้นคลินิก โรงพยาบาลสุรินทร์ · หมวดหมู่เมนูหน้าหลัก
                          </div>
                          <button
                            type="button"
                            onClick={() => handleNavClick('library')}
                            className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-white/90 hover:text-[#7DD3FC] cursor-pointer whitespace-nowrap"
                          >
                            <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                            <span>คลัง CPG & ตำราแพทย์</span>
                          </button>
                        </div>

                        <div className="p-4 grid grid-cols-3 gap-4 max-h-[72vh] overflow-y-auto bg-sky-50/35">
                          {HOME_MEGA_MENU_GROUPS.map((group) => (
                            <div key={group.groupTitle} className="space-y-2">
                              <div className="px-2 pb-1.5 border-b border-sky-200/80 text-[11px] font-bold text-[#08347A]">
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
                                          ? 'bg-[#08347A] text-white shadow-xs'
                                          : 'bg-white/80 text-slate-700 border border-transparent hover:border-sky-200 hover:bg-white hover:text-[#08347A]'
                                      }`}
                                    >
                                      <Icon
                                        className={`w-4 h-4 shrink-0 mt-0.5 ${
                                          subActive ? 'text-[#38BDF8]' : 'text-[#0284C7]'
                                        }`}
                                        aria-hidden="true"
                                      />
                                      <div className="min-w-0">
                                        <div className="text-xs font-semibold leading-snug">
                                          {sub.label}
                                        </div>
                                        <div
                                          className={`text-[11px] leading-tight mt-0.5 ${
                                            subActive ? 'text-sky-100/85' : 'text-slate-500'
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
                  isActive ? 'text-white font-semibold' : 'text-sky-100/80 hover:text-white'
                }`}
              >
                <span>{item.label}</span>
                {requiresLogin && (
                  <Lock className="w-3 h-3 text-amber-300/90 shrink-0" aria-label="ต้องเข้าสู่ระบบ" />
                )}
                {isActive && (
                  <span
                    className="absolute inset-x-0 -bottom-[1px] h-[2.5px] bg-gradient-to-r from-[#38BDF8] via-[#7DD3FC] to-[#FBBF24] rounded-t-xs shadow-[0_0_10px_rgba(56,189,248,0.7)]"
                    aria-hidden="true"
                  />
                )}
              </button>
            );
          })}
        </nav>

        {/* Zone 3: 1 primary action */}
        <div className="flex items-center gap-2.5 shrink-0">
          {isAuthenticated ? (
            <button
              type="button"
              onClick={onOpenNewLogbook}
              className="hidden sm:inline-flex items-center justify-center px-4 py-2 text-sm font-semibold text-[#04183B] bg-gradient-to-r from-[#38BDF8] to-[#22D3EE] rounded-lg hover:from-[#7DD3FC] hover:to-[#67E8F9] transition-all duration-200 shadow-[0_4px_16px_-4px_rgba(56,189,248,0.65)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              บันทึกหัตถการ
            </button>
          ) : (
            <button
              type="button"
              onClick={() => onOpenAuthLogin?.()}
              className="inline-flex items-center justify-center px-3.5 sm:px-4 py-2 text-xs sm:text-sm font-semibold text-[#04183B] bg-gradient-to-r from-[#38BDF8] to-[#22D3EE] rounded-lg hover:from-[#7DD3FC] hover:to-[#67E8F9] transition-all duration-200 shadow-[0_4px_16px_-4px_rgba(56,189,248,0.65)] whitespace-nowrap shrink-0 cursor-pointer"
            >
              เข้าสู่ระบบ
            </button>
          )}

          <button
            type="button"
            onClick={() => setMobileMenuOpen((prev) => !prev)}
            className="lg:hidden inline-flex items-center justify-center w-11 h-11 text-sky-100 hover:text-white hover:bg-white/10 rounded-lg transition-colors cursor-pointer"
            aria-label={mobileMenuOpen ? 'ปิดเมนูนำทาง' : 'เปิดเมนูนำทาง'}
            aria-expanded={mobileMenuOpen}
          >
            {mobileMenuOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
          </button>
        </div>
      </div>

      {/* Mobile Navigation Drawer */}
      {mobileMenuOpen && (
        <div className="lg:hidden border-t border-sky-300/15 bg-[#051F4B] px-4 py-4 space-y-3 animate-med-fade-up max-h-[82vh] overflow-y-auto">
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
                        ? 'bg-[#38BDF8]/15 text-[#7DD3FC] border border-[#38BDF8]/35'
                        : 'text-sky-100/90 hover:bg-white/10'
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
                          <div className="px-1 text-[10px] font-semibold text-sky-300/85">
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
                                        ? 'bg-[#38BDF8]/20 text-white font-semibold border border-[#38BDF8]/40'
                                        : 'bg-white/5 text-sky-100/80 hover:bg-white/10'
                                    }`}
                                  >
                                    <Icon className="w-3.5 h-3.5 text-[#38BDF8] shrink-0" aria-hidden="true" />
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
          </nav>
          <div className="pt-2 border-t border-white/10 sm:hidden">
            {isAuthenticated ? (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenNewLogbook();
                }}
                className="w-full px-4 py-2.5 text-sm font-semibold text-[#04183B] bg-gradient-to-r from-[#38BDF8] to-[#22D3EE] rounded-lg hover:from-[#7DD3FC] hover:to-[#67E8F9] transition-colors cursor-pointer"
              >
                บันทึกหัตถการ
              </button>
            ) : (
              <button
                type="button"
                onClick={() => {
                  setMobileMenuOpen(false);
                  onOpenAuthLogin?.();
                }}
                className="w-full px-4 py-2.5 text-sm font-semibold text-[#04183B] bg-gradient-to-r from-[#38BDF8] to-[#22D3EE] rounded-lg hover:from-[#7DD3FC] hover:to-[#67E8F9] transition-colors cursor-pointer"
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
