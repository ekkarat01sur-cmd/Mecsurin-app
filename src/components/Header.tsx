import { useEffect, useRef, useState } from 'react';
import { ChevronDown, Lock, Menu, X } from 'lucide-react';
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

const HOME_DROPDOWN_SUBMENUS: Array<{ id: HomeSubSection; label: string }> = [
  { id: 'all', label: 'ภาพรวมหน้าหลักทั้งหมด' },
  { id: 'history', label: 'ประวัติความเป็นมาของหน่วยงาน' },
  { id: 'vision', label: 'วิสัยทัศน์ · พันธกิจ · อัตลักษณ์ · ค่านิยม' },
  { id: 'executives', label: 'ผังทำเนียบผู้บริหาร' },
  { id: 'staff', label: 'เจ้าหน้าที่ศูนย์แพทยฯ' },
  { id: 'news', label: 'ข่าวประชาสัมพันธ์' },
  { id: 'calendar', label: 'ปฏิทินกิจกรรม' },
  { id: 'rooms', label: 'ระบบจองห้องเรียน/ประชุมออนไลน์' },
  { id: 'gallery', label: 'ภาพกิจกรรมต่างๆ' },
  { id: 'directory', label: 'รายชื่อ นศพ. / แพทย์ & ค้นหา' },
  { id: 'usage', label: 'สถิติเข้าใช้งานระบบ' },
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

        {/* Zone 2: 5 concise single-line text nav links (with Overview submenu dropdown) */}
        <nav className="hidden lg:flex items-center gap-7" aria-label="เมนูหลัก">
          {NAV_ITEMS.map((item) => {
            const isActive = activeTab === item.id;
            const requiresLogin = !isAuthenticated && (item.id === 'logbook' || item.id === 'assessment');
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
                        isActive
                          ? 'text-white font-semibold'
                          : 'text-sky-100/80 hover:text-white'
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
                      <div className="absolute left-0 top-full pt-2 w-72 z-50 animate-med-fade-up">
                        <div className="bg-white rounded-xl border border-sky-200 shadow-2xl py-2 overflow-hidden">
                          <div className="px-3.5 py-1.5 text-[11px] font-semibold text-slate-400 border-b border-slate-100">
                            ซับเมนูหน้าหลัก ศพค. รพ.สุรินทร์
                          </div>
                          <div className="max-h-[70vh] overflow-y-auto py-1">
                            {HOME_DROPDOWN_SUBMENUS.map((sub) => {
                              const subActive =
                                activeTab === 'overview' && homeSubSection === sub.id;
                              return (
                                <button
                                  key={sub.id}
                                  type="button"
                                  onClick={() => handleSubNavClick(sub.id)}
                                  className={`w-full text-left px-3.5 py-2 text-xs font-medium transition-colors cursor-pointer ${
                                    subActive
                                      ? 'bg-sky-50 text-[#08347A] font-semibold'
                                      : 'text-slate-700 hover:bg-sky-50/80 hover:text-[#08347A]'
                                  }`}
                                >
                                  {sub.label}
                                </button>
                              );
                            })}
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
                    isActive
                      ? 'text-white font-semibold'
                      : 'text-sky-100/80 hover:text-white'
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
          <nav className="flex flex-col space-y-1" aria-label="เมนูหลักมือถือ">
            {NAV_ITEMS.map((item) => {
              const isActive = activeTab === item.id;
              const requiresLogin = !isAuthenticated && (item.id === 'logbook' || item.id === 'assessment');
              return (
                <div key={item.id} className="space-y-1">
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
                    <div className="pl-3 grid grid-cols-2 gap-1.5 pt-1 pb-2">
                      {HOME_DROPDOWN_SUBMENUS.filter((s) => s.id !== 'all').map((sub) => (
                        <button
                          key={sub.id}
                          type="button"
                          onClick={() => handleSubNavClick(sub.id)}
                          className={`text-left px-2.5 py-2 rounded-md text-[11px] transition-colors cursor-pointer ${
                            activeTab === 'overview' && homeSubSection === sub.id
                              ? 'bg-[#38BDF8]/20 text-white font-semibold border border-[#38BDF8]/40'
                              : 'bg-white/5 text-sky-100/80 hover:bg-white/10'
                          }`}
                        >
                          {sub.label}
                        </button>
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

