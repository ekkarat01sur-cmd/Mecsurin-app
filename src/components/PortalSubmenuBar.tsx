import {
  Award,
  BarChart3,
  BookOpen,
  Building2,
  CalendarDays,
  Camera,
  Compass,
  DoorOpen,
  History,
  LayoutGrid,
  Megaphone,
  Network,
  Stethoscope,
  UserCheck,
  Users,
} from 'lucide-react';
import { ActiveTab, HomeSubSection } from '../types/medicalSchool';

interface PortalSubmenuBarProps {
  activeTab: ActiveTab;
  homeSubSection: HomeSubSection;
  onSelectHomeSubSection: (sub: HomeSubSection) => void;
  onSelectTab: (tab: ActiveTab) => void;
  onOpenAdminSection?: (domain: string, subEntity: string) => void;
  isAdmin?: boolean;
}

const HOME_SUBMENUS: Array<{
  id: HomeSubSection;
  label: string;
  icon: typeof LayoutGrid;
}> = [
  { id: 'all', label: 'ภาพรวมทั้งหมด', icon: LayoutGrid },
  { id: 'history', label: 'ประวัติความเป็นมา', icon: History },
  { id: 'vision', label: 'วิสัยทัศน์ · พันธกิจ · อัตลักษณ์', icon: Compass },
  { id: 'executives', label: 'ผังทำเนียบผู้บริหาร', icon: Network },
  { id: 'staff', label: 'เจ้าหน้าที่', icon: UserCheck },
  { id: 'news', label: 'ข่าวประชาสัมพันธ์', icon: Megaphone },
  { id: 'calendar', label: 'ปฏิทินกิจกรรม', icon: CalendarDays },
  { id: 'rooms', label: 'จองห้องเรียน/ประชุม', icon: DoorOpen },
  { id: 'gallery', label: 'ภาพกิจกรรมต่างๆ', icon: Camera },
  { id: 'directory', label: 'รายชื่อ นศพ. & แพทย์', icon: Users },
  { id: 'usage', label: 'สถิติเข้าใช้งาน', icon: BarChart3 },
];

const SECONDARY_TAB_SUBMENUS: Record<
  Exclude<ActiveTab, 'overview'>,
  Array<{ label: string; anchorOrAction: 'home_rooms' | 'home_calendar' | 'home_directory' | 'tab_self'; targetTab?: ActiveTab }>
> = {
  curriculum: [
    { label: 'ตารางเวรและปฏิทินวอร์ด', anchorOrAction: 'tab_self' },
    { label: 'ปฏิทินกิจกรรม ศพค.', anchorOrAction: 'home_calendar' },
    { label: 'รายชื่อ นศพ. / Intern / พี่เลี้ยง', anchorOrAction: 'home_directory' },
    { label: 'จองห้องเรียน/ห้องประชุม', anchorOrAction: 'home_rooms' },
  ],
  logbook: [
    { label: 'บันทึกและตรวจรับรอง E-Logbook', anchorOrAction: 'tab_self' },
    { label: 'ปฏิทินกิจกรรมวิชาการ', anchorOrAction: 'home_calendar' },
    { label: 'จองห้อง Study Group / Case Review', anchorOrAction: 'home_rooms' },
  ],
  assessment: [
    { label: 'ประเมินผล OSCE / EPA & ตัดเกรด MPL', anchorOrAction: 'tab_self' },
    { label: 'ตารางสอบและปฏิทินกิจกรรม', anchorOrAction: 'home_calendar' },
    { label: 'ทำเนียบผู้บริหารวิชาการ', anchorOrAction: 'home_directory' },
  ],
  library: [
    { label: 'แนวทางเวชปฏิบัติ (CPG) & วิจัย R2R', anchorOrAction: 'tab_self' },
    { label: 'จองห้องเรียน/ห้องประชุมออนไลน์', anchorOrAction: 'home_rooms' },
    { label: 'ข่าวประชาสัมพันธ์ & ภาพกิจกรรม', anchorOrAction: 'home_calendar' },
  ],
};

export function PortalSubmenuBar({
  activeTab,
  homeSubSection,
  onSelectHomeSubSection,
  onSelectTab,
  onOpenAdminSection,
  isAdmin = false,
}: PortalSubmenuBarProps) {
  return (
    <div
      className="bg-sky-50/85 border-b border-sky-200/80"
      aria-label="ซับเมนูนำทางด่วน"
    >
      <div className="max-w-[1280px] mx-auto px-4 sm:px-6 py-2">
        {activeTab === 'overview' ? (
          <div className="flex items-center justify-between gap-3">
            <div
              className="flex items-center gap-1.5 overflow-x-auto pb-0.5 no-scrollbar"
              role="tablist"
              aria-label="ซับเมนูหน้าหลักศูนย์แพทยฯ"
            >
              {HOME_SUBMENUS.map((item) => {
                const Icon = item.icon;
                const active = homeSubSection === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => onSelectHomeSubSection(item.id)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] text-xs font-medium rounded-lg transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? 'bg-[#08347A] text-white shadow-xs'
                        : 'bg-white/90 text-slate-700 border border-sky-200/80 hover:border-[#0284C7] hover:text-[#08347A]'
                    }`}
                  >
                    <Icon
                      className={`w-3.5 h-3.5 shrink-0 ${
                        active ? 'text-[#38BDF8]' : 'text-[#0284C7]'
                      }`}
                      aria-hidden="true"
                    />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </div>

            {isAdmin && onOpenAdminSection && (
              <button
                type="button"
                onClick={() => onOpenAdminSection('institutional', 'orgProfile')}
                className="hidden xl:inline-flex items-center gap-1.5 px-3 py-1.5 min-h-[34px] text-xs font-semibold text-[#04183B] bg-amber-100/90 hover:bg-amber-200 border border-amber-300/80 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Building2 className="w-3.5 h-3.5 text-amber-800" aria-hidden="true" />
                <span>จัดการเนื้อหาหน้าหลัก (Admin)</span>
              </button>
            )}
          </div>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 text-xs font-semibold text-[#08347A] whitespace-nowrap shrink-0">
                {activeTab === 'curriculum' && <Stethoscope className="w-3.5 h-3.5" aria-hidden="true" />}
                {activeTab === 'logbook' && <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />}
                {activeTab === 'assessment' && <Award className="w-3.5 h-3.5" aria-hidden="true" />}
                {activeTab === 'library' && <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />}
                <span>ทางลัดซับเมนู:</span>
              </span>
              {SECONDARY_TAB_SUBMENUS[activeTab].map((sub) => (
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
                    } else {
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }
                  }}
                  className="inline-flex items-center px-3 py-1.5 min-h-[34px] text-xs font-medium text-slate-700 bg-white border border-sky-200/80 hover:border-[#0284C7] hover:text-[#08347A] rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  {sub.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => {
                onSelectTab('overview');
                onSelectHomeSubSection('all');
              }}
              className="text-xs font-semibold text-[#08347A] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
            >
              กลับหน้าหลักศูนย์แพทยฯ →
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
