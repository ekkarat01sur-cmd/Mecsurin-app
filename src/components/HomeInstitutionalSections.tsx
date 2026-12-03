import { useMemo, useState } from 'react';
import {
  Award,
  Building2,
  Compass,
  HeartHandshake,
  History,
  Mail,
  Network,
  Phone,
  Search,
  Settings2,
  ShieldCheck,
  Sparkles,
  Target,
  UserCheck,
  X,
} from 'lucide-react';
import {
  ExecutiveLeaderRecord,
  ExecutiveTier,
  HistoryMilestone,
  OrganizationProfileConfig,
  SupportStaffDivision,
  SupportStaffRecord,
  UserRole,
} from '../types/medicalSchool';
import { ResilientImage } from './ResilientImage';
import { StudentAvatar } from './StudentAvatar';

interface HomeInstitutionalSectionsProps {
  role: UserRole;
  orgProfile: OrganizationProfileConfig;
  historyMilestones: HistoryMilestone[];
  executives: ExecutiveLeaderRecord[];
  supportStaff: SupportStaffRecord[];
  showHistory: boolean;
  showVision: boolean;
  showExecutives: boolean;
  showStaff: boolean;
  onOpenAdminSection?: (domain: string, subEntity: string) => void;
}

const TIER_LABELS: Record<ExecutiveTier, string> = {
  top_executive: 'ผู้บริหารสูงสุดโรงพยาบาลสุรินทร์',
  director: 'ผู้อำนวยการศูนย์แพทยศาสตรศึกษาชั้นคลินิก',
  deputy: 'คณะรองผู้อำนวยการศูนย์แพทยศาสตรศึกษาชั้นคลินิก',
  department_head: 'หัวหน้ากลุ่มงานคลินิกและคณะกรรมการ ศพค.',
};

const STAFF_DIVISIONS: Array<'ทั้งหมด' | SupportStaffDivision> = [
  'ทั้งหมด',
  'ฝ่ายบริหารทั่วไป',
  'ฝ่ายวิชาการและหลักสูตร',
  'ฝ่ายเทคโนโลยีการศึกษาและ Simulation',
  'ฝ่ายกิจการนักศึกษาและหอพัก',
];

export function HomeInstitutionalSections({
  role,
  orgProfile,
  historyMilestones,
  executives,
  supportStaff,
  showHistory,
  showVision,
  showExecutives,
  showStaff,
  onOpenAdminSection,
}: HomeInstitutionalSectionsProps) {
  const [selectedExecutive, setSelectedExecutive] = useState<ExecutiveLeaderRecord | null>(null);
  const [execSearch, setExecSearch] = useState('');
  const [staffDivisionFilter, setStaffDivisionFilter] = useState<'ทั้งหมด' | SupportStaffDivision>('ทั้งหมด');
  const [staffSearch, setStaffSearch] = useState('');

  const sortedMilestones = useMemo(
    () =>
      [...historyMilestones].sort(
        (a, b) => a.orderIndex - b.orderIndex || a.yearBe.localeCompare(b.yearBe)
      ),
    [historyMilestones]
  );

  const filteredExecutives = useMemo(() => {
    const q = execSearch.trim().toLowerCase();
    return [...executives]
      .sort((a, b) => a.orderIndex - b.orderIndex)
      .filter(
        (ex) =>
          !q ||
          ex.fullName.toLowerCase().includes(q) ||
          ex.positionTitle.toLowerCase().includes(q) ||
          ex.department.toLowerCase().includes(q)
      );
  }, [executives, execSearch]);

  const topExecutives = filteredExecutives.filter((e) => e.roleTier === 'top_executive');
  const directors = filteredExecutives.filter((e) => e.roleTier === 'director');
  const deputies = filteredExecutives.filter((e) => e.roleTier === 'deputy');
  const deptHeads = filteredExecutives.filter((e) => e.roleTier === 'department_head');

  const filteredStaff = useMemo(() => {
    const q = staffSearch.trim().toLowerCase();
    return supportStaff.filter((s) => {
      const matchDiv = staffDivisionFilter === 'ทั้งหมด' || s.division === staffDivisionFilter;
      const matchSearch =
        !q ||
        s.fullName.toLowerCase().includes(q) ||
        s.positionTitle.toLowerCase().includes(q) ||
        s.responsibility.toLowerCase().includes(q) ||
        s.staffCode.toLowerCase().includes(q);
      return matchDiv && matchSearch;
    });
  }, [supportStaff, staffDivisionFilter, staffSearch]);

  const isAdmin = role === 'admin';

  return (
    <div className="space-y-9">
      {/* 1. ประวัติความเป็นมาของหน่วยงาน */}
      {showHistory && (
        <section
          id="home-section-history"
          className="clinical-surface rounded-2xl p-6 sm:p-8 space-y-6 animate-med-fade-up"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-sky-100">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#04183B] text-[#38BDF8] flex items-center justify-center shrink-0">
                <History className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <div className="text-xs font-semibold text-[#0284C7]">
                  ประวัติความเป็นมาของหน่วยงาน · ก่อตั้ง {orgProfile.foundingYearBe}
                </div>
                <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#04183B] mt-0.5">
                  ประวัติความเป็นมาและพัฒนาการ {orgProfile.institutionName}
                </h2>
              </div>
            </div>

            {isAdmin && onOpenAdminSection && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenAdminSection('institutional', 'orgProfile')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#08347A] bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg cursor-pointer"
                >
                  <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>แก้ไขประวัติหน่วยงาน</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAdminSection('institutional', 'historyMilestones')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#08347A] bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg cursor-pointer"
                >
                  <span>จัดการไทม์ไลน์ ({historyMilestones.length})</span>
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 space-y-4">
              <div className="aspect-[16/10] rounded-xl overflow-hidden border border-sky-200/80 bg-[linear-gradient(180deg,#7CBCEB_0%,#C8E7FC_22%,#EFF7FE_36%,#FFFFFF_46%)]">
                <ResilientImage
                  src={orgProfile.heroImageUrl}
                  alt={orgProfile.institutionName}
                  className={`w-full h-full object-cover object-[center_42%] ${
                    orgProfile.heroImageUrl.includes('______________b7e300a8.png')
                      ? 'mix-blend-multiply'
                      : ''
                  }`}
                />
              </div>
              <div className="rounded-xl bg-sky-50/75 border border-sky-200/80 p-4 space-y-2">
                <div className="text-xs font-semibold text-[#08347A]">
                  ความร่วมมือทางวิชาการและการรับรองมาตรฐาน
                </div>
                <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">
                  {orgProfile.parentAffiliation}
                </p>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-5">
              <p className="text-sm sm:text-base text-slate-700 leading-relaxed">
                {orgProfile.historyIntro}
              </p>

              <div className="space-y-3">
                <h3 className="text-sm font-bold text-[#04183B]">
                  ลำดับพัฒนาการสำคัญของศูนย์แพทยฯ (Timeline)
                </h3>
                <div className="relative pl-5 border-l-2 border-sky-200 space-y-4">
                  {sortedMilestones.map((ms) => (
                    <div key={ms.id} className="relative">
                      <span
                        className="absolute -left-[25px] top-1.5 w-3 h-3 rounded-full bg-[#08347A] ring-4 ring-white"
                        aria-hidden="true"
                      />
                      <div className="rounded-xl border border-sky-100 bg-white p-4 space-y-1 hover:border-[#0284C7]/60 transition-colors">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                          <span className="font-mono font-bold text-[#08347A] tabular-nums">
                            พ.ศ. {ms.yearBe}
                          </span>
                          {ms.highlight && (
                            <>
                              <span aria-hidden="true" className="text-slate-300">·</span>
                              <span className="font-semibold text-[#0284C7]">{ms.highlight}</span>
                            </>
                          )}
                        </div>
                        <div className="text-sm font-semibold text-slate-900">{ms.title}</div>
                        <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                          {ms.description}
                        </p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* 2. วิสัยทัศน์ - พันธกิจ - อัตลักษณ์ - วัฒนธรรมและค่านิยมองค์กร */}
      {showVision && (
        <section
          id="home-section-vision"
          className="clinical-surface rounded-2xl p-6 sm:p-8 space-y-6 animate-med-fade-up"
        >
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b border-sky-100">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#08347A] text-[#7DD3FC] flex items-center justify-center shrink-0">
                <Compass className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <div className="text-xs font-semibold text-[#0284C7]">
                  เข็มทิศยุทธศาสตร์และวัฒนธรรมสถาบันแพทยศาสตรศึกษา
                </div>
                <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#04183B] mt-0.5">
                  วิสัยทัศน์ · พันธกิจ · อัตลักษณ์ · วัฒนธรรมและค่านิยมองค์กร
                </h2>
              </div>
            </div>

            {isAdmin && onOpenAdminSection && (
              <button
                type="button"
                onClick={() => onOpenAdminSection('institutional', 'orgProfile')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#08347A] bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg cursor-pointer self-start sm:self-auto"
              >
                <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>แก้ไขวิสัยทัศน์/พันธกิจ/ค่านิยม</span>
              </button>
            )}
          </div>

          {/* Vision + Identity & Motto */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 rounded-2xl bg-gradient-to-br from-[#04183B] via-[#08347A] to-[#0B46A0] p-6 sm:p-7 text-white space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-[#7DD3FC]">
                <Target className="w-4 h-4" aria-hidden="true" />
                <span>วิสัยทัศน์ (Vision)</span>
              </div>
              <p className="font-serif text-lg sm:text-xl font-bold leading-relaxed text-white">
                “{orgProfile.vision}”
              </p>
              <div className="pt-2 border-t border-white/15 text-xs text-sky-100/90">
                คำขวัญประจำศูนย์แพทยฯ: <span className="font-semibold text-white">{orgProfile.motto}</span>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-2xl bg-sky-50/80 border border-sky-200 p-6 space-y-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold text-[#08347A]">
                  <Award className="w-4 h-4 text-[#0284C7]" aria-hidden="true" />
                  <span>อัตลักษณ์บัณฑิตแพทย์ ศพค. รพ.สุรินทร์ (Identity)</span>
                </div>
                <p className="mt-2 font-serif text-base sm:text-lg font-bold text-[#04183B] leading-snug">
                  {orgProfile.identity}
                </p>
              </div>
              <div className="pt-3 border-t border-sky-200/80">
                <div className="flex items-center gap-2 text-xs font-semibold text-[#08347A]">
                  <HeartHandshake className="w-4 h-4 text-[#0284C7]" aria-hidden="true" />
                  <span>วัฒนธรรมองค์กร (Organizational Culture)</span>
                </div>
                <p className="mt-1.5 text-xs sm:text-sm text-slate-700 leading-relaxed">
                  {orgProfile.cultureSummary}
                </p>
              </div>
            </div>
          </div>

          {/* Missions */}
          <div className="space-y-3">
            <h3 className="text-sm sm:text-base font-bold text-[#04183B] flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-[#0284C7]" aria-hidden="true" />
              <span>พันธกิจหลัก 4 ด้าน (Missions)</span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {orgProfile.missions.map((mission, idx) => (
                <div
                  key={`${idx}-${mission.slice(0, 12)}`}
                  className="rounded-xl border border-sky-100 bg-white p-4 flex items-start gap-3"
                >
                  <span className="w-7 h-7 rounded-lg bg-[#08347A] text-white text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                    {idx + 1}
                  </span>
                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{mission}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Core Values */}
          <div className="space-y-3">
            <h3 className="text-sm sm:text-base font-bold text-[#04183B] flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#0284C7]" aria-hidden="true" />
              <span>ค่านิยมองค์กร (Core Values · SURIN MEC)</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
              {orgProfile.coreValues.map((val) => (
                <div
                  key={val.id}
                  className="rounded-xl border border-sky-200/80 bg-gradient-to-b from-sky-50/70 to-white p-4 space-y-2"
                >
                  <div className="w-9 h-9 rounded-lg bg-[#04183B] text-[#38BDF8] font-serif text-lg font-bold flex items-center justify-center">
                    {val.code}
                  </div>
                  <div className="text-sm font-bold text-[#04183B] leading-snug">{val.title}</div>
                  <p className="text-xs text-slate-600 leading-relaxed">{val.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 3. ผังทำเนียบผู้บริหาร (Executive Organization Chart) */}
      {showExecutives && (
        <section
          id="home-section-executives"
          className="clinical-surface rounded-2xl p-6 sm:p-8 space-y-6 animate-med-fade-up"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-sky-100">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#04183B] text-[#38BDF8] flex items-center justify-center shrink-0">
                <Network className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <div className="text-xs font-semibold text-[#0284C7]">
                  โครงสร้างการบริหารและคณะกรรมการประจำศูนย์แพทยฯ ({executives.length} ท่าน)
                </div>
                <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#04183B] mt-0.5">
                  ผังทำเนียบผู้บริหาร (Executive Organization Chart)
                </h2>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={execSearch}
                  onChange={(e) => setExecSearch(e.target.value)}
                  placeholder="ค้นหาชื่อหรือตำแหน่งผู้บริหาร..."
                  className="pl-8 pr-3 py-1.5 text-xs bg-white border border-sky-200 rounded-lg w-56"
                />
              </div>
              {isAdmin && onOpenAdminSection && (
                <button
                  type="button"
                  onClick={() => onOpenAdminSection('institutional', 'executives')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#08347A] bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>จัดการผู้บริหาร (CRUD)</span>
                </button>
              )}
            </div>
          </div>

          {filteredExecutives.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              ไม่พบรายชื่อผู้บริหารที่ตรงกับคำค้นหา
            </div>
          ) : (
            <div className="space-y-6">
              {/* Tier 1: Hospital Director */}
              {topExecutives.length > 0 && (
                <div className="flex flex-col items-center">
                  <div className="text-xs font-semibold text-[#0284C7] mb-2">
                    {TIER_LABELS.top_executive}
                  </div>
                  <div className="grid grid-cols-1 gap-4 w-full max-w-md">
                    {topExecutives.map((exec) => (
                      <button
                        key={exec.id}
                        type="button"
                        onClick={() => setSelectedExecutive(exec)}
                        className="rounded-2xl bg-gradient-to-r from-[#04183B] to-[#08347A] text-white p-5 flex items-center gap-4 text-left shadow-md hover:shadow-lg transition-all cursor-pointer"
                      >
                        <StudentAvatar
                          photoUrl={exec.photoUrl}
                          studentName={exec.fullName}
                          size="lg"
                          className="ring-2 ring-[#38BDF8]"
                        />
                        <div className="min-w-0 space-y-1">
                          <div className="text-xs font-semibold text-[#7DD3FC]">
                            {exec.positionTitle}
                          </div>
                          <div className="text-base font-bold text-white truncate">
                            {exec.fullName}
                          </div>
                          <div className="text-xs text-sky-100/85 truncate">{exec.department}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                  {directors.length > 0 && (
                    <div className="w-px h-6 bg-sky-300" aria-hidden="true" />
                  )}
                </div>
              )}

              {/* Tier 2: MEC Director */}
              {directors.length > 0 && (
                <div className="flex flex-col items-center">
                  <div className="text-xs font-semibold text-[#08347A] mb-2">
                    {TIER_LABELS.director}
                  </div>
                  <div className="grid grid-cols-1 gap-4 w-full max-w-lg">
                    {directors.map((exec) => (
                      <button
                        key={exec.id}
                        type="button"
                        onClick={() => setSelectedExecutive(exec)}
                        className="rounded-2xl bg-white border-2 border-[#08347A]/25 p-5 flex items-center gap-4 text-left hover:border-[#0284C7] shadow-sm transition-all cursor-pointer"
                      >
                        <StudentAvatar
                          photoUrl={exec.photoUrl}
                          studentName={exec.fullName}
                          size="lg"
                        />
                        <div className="min-w-0 space-y-1">
                          <div className="text-xs font-semibold text-[#0284C7]">
                            {exec.positionTitle}
                          </div>
                          <div className="text-base font-bold text-[#04183B] truncate">
                            {exec.fullName}
                          </div>
                          <div className="text-xs text-slate-600 truncate">
                            {exec.qualifications || exec.department}
                          </div>
                        </div>
                      </button>
                    ))}
                  </div>
                  {(deputies.length > 0 || deptHeads.length > 0) && (
                    <div className="w-px h-6 bg-sky-300" aria-hidden="true" />
                  )}
                </div>
              )}

              {/* Tier 3: Deputy Directors */}
              {deputies.length > 0 && (
                <div className="space-y-3 pt-2 border-t border-sky-200/80">
                  <div className="text-center text-xs font-semibold text-[#08347A]">
                    {TIER_LABELS.deputy}
                  </div>
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {deputies.map((exec) => (
                      <button
                        key={exec.id}
                        type="button"
                        onClick={() => setSelectedExecutive(exec)}
                        className="rounded-xl bg-sky-50/70 border border-sky-200 p-4 flex items-start gap-3.5 text-left hover:border-[#0284C7] hover:bg-white transition-all cursor-pointer"
                      >
                        <StudentAvatar
                          photoUrl={exec.photoUrl}
                          studentName={exec.fullName}
                          size="md"
                        />
                        <div className="min-w-0 space-y-1">
                          <div className="text-sm font-bold text-[#04183B]">{exec.fullName}</div>
                          <div className="text-xs font-semibold text-[#0284C7] leading-snug">
                            {exec.positionTitle}
                          </div>
                          <div className="text-[11px] text-slate-600">{exec.department}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Tier 4: Clinical Department Heads */}
              {deptHeads.length > 0 && (
                <div className="space-y-3 pt-4 border-t border-sky-100">
                  <div className="text-center text-xs font-semibold text-slate-600">
                    {TIER_LABELS.department_head}
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                    {deptHeads.map((exec) => (
                      <button
                        key={exec.id}
                        type="button"
                        onClick={() => setSelectedExecutive(exec)}
                        className="rounded-xl bg-white border border-slate-200 p-4 flex items-start gap-3 text-left hover:border-[#0284C7] transition-colors cursor-pointer"
                      >
                        <StudentAvatar
                          photoUrl={exec.photoUrl}
                          studentName={exec.fullName}
                          size="sm"
                        />
                        <div className="min-w-0 space-y-0.5">
                          <div className="text-sm font-semibold text-slate-900">
                            {exec.fullName}
                          </div>
                          <div className="text-xs font-medium text-[#08347A]">
                            {exec.positionTitle}
                          </div>
                          <div className="text-[11px] text-slate-500">{exec.department}</div>
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {/* 4. เจ้าหน้าที่สนับสนุนวิชาการและบริหาร (Support Staff) */}
      {showStaff && (
        <section
          id="home-section-staff"
          className="clinical-surface rounded-2xl p-6 sm:p-8 space-y-6 animate-med-fade-up"
        >
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-sky-100">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl bg-[#08347A] text-[#7DD3FC] flex items-center justify-center shrink-0">
                <UserCheck className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <div className="text-xs font-semibold text-[#0284C7]">
                  บุคลากรสายสนับสนุนวิชาการและบริหาร ({supportStaff.length} ท่าน)
                </div>
                <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#04183B] mt-0.5">
                  ทำเนียบเจ้าหน้าที่ศูนย์แพทยศาสตรศึกษาชั้นคลินิก
                </h2>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={staffSearch}
                  onChange={(e) => setStaffSearch(e.target.value)}
                  placeholder="ค้นหาชื่อ ฝ่าย หรือหน้าที่..."
                  className="pl-8 pr-3 py-1.5 text-xs bg-white border border-sky-200 rounded-lg w-56"
                />
              </div>
              {isAdmin && onOpenAdminSection && (
                <button
                  type="button"
                  onClick={() => onOpenAdminSection('institutional', 'supportStaff')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#08347A] bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg cursor-pointer whitespace-nowrap"
                >
                  <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>จัดการเจ้าหน้าที่ (CRUD)</span>
                </button>
              )}
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {STAFF_DIVISIONS.map((div) => (
              <button
                key={div}
                type="button"
                onClick={() => setStaffDivisionFilter(div)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                  staffDivisionFilter === div
                    ? 'bg-[#08347A] text-white border-[#08347A]'
                    : 'bg-white text-slate-700 border-sky-200 hover:bg-sky-50'
                }`}
              >
                {div}
              </button>
            ))}
          </div>

          {filteredStaff.length === 0 ? (
            <div className="py-10 text-center text-sm text-slate-500">
              ไม่พบข้อมูลเจ้าหน้าที่ในฝ่ายหรือคำค้นหาที่เลือก
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
              {filteredStaff.map((staff) => (
                <article
                  key={staff.id}
                  className="rounded-xl border border-sky-100 bg-white p-4 space-y-3 flex flex-col justify-between"
                >
                  <div className="space-y-3">
                    <div className="flex items-start gap-3">
                      <StudentAvatar
                        photoUrl={staff.photoUrl}
                        studentName={staff.fullName}
                        size="md"
                      />
                      <div className="min-w-0">
                        <div className="text-[11px] font-mono text-[#0284C7] tabular-nums">
                          {staff.staffCode} · {staff.status}
                        </div>
                        <h3 className="text-sm font-bold text-[#04183B] leading-snug">
                          {staff.fullName}
                        </h3>
                        <div className="text-xs font-medium text-slate-700 mt-0.5">
                          {staff.positionTitle}
                        </div>
                      </div>
                    </div>

                    <div className="text-xs text-[#08347A] font-semibold">
                      {staff.division}
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed">
                      {staff.responsibility}
                    </p>
                  </div>

                  <div className="pt-2.5 border-t border-slate-100 space-y-1 text-[11px] text-slate-500">
                    {staff.phone && (
                      <div className="flex items-center gap-1.5 tabular-nums">
                        <Phone className="w-3 h-3 text-[#0284C7] shrink-0" aria-hidden="true" />
                        <span>{staff.phone}</span>
                      </div>
                    )}
                    {staff.email && (
                      <div className="flex items-center gap-1.5 truncate">
                        <Mail className="w-3 h-3 text-[#0284C7] shrink-0" aria-hidden="true" />
                        <span className="truncate">{staff.email}</span>
                      </div>
                    )}
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Executive Detail Modal */}
      {selectedExecutive && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-xs p-4"
          role="dialog"
          aria-modal="true"
          aria-label="รายละเอียดผู้บริหารศูนย์แพทยฯ"
        >
          <div className="bg-white border border-sky-200 rounded-2xl w-full max-w-lg overflow-hidden shadow-2xl animate-med-fade-up">
            <div className="px-6 py-4 bg-[#04183B] text-white flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 text-sm font-semibold">
                <Building2 className="w-4 h-4 text-[#38BDF8]" aria-hidden="true" />
                <span>ข้อมูลผู้บริหารศูนย์แพทยฯ</span>
              </div>
              <button
                type="button"
                onClick={() => setSelectedExecutive(null)}
                className="p-1 text-sky-200 hover:text-white rounded cursor-pointer"
                aria-label="ปิดหน้าต่าง"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4">
              <div className="flex items-center gap-4">
                <StudentAvatar
                  photoUrl={selectedExecutive.photoUrl}
                  studentName={selectedExecutive.fullName}
                  size="xl"
                />
                <div className="space-y-1">
                  <div className="text-xs font-semibold text-[#0284C7]">
                    {TIER_LABELS[selectedExecutive.roleTier]}
                  </div>
                  <h3 className="text-lg font-bold text-[#04183B]">
                    {selectedExecutive.fullName}
                  </h3>
                  <div className="text-sm font-medium text-slate-700">
                    {selectedExecutive.positionTitle}
                  </div>
                </div>
              </div>
              <div className="rounded-xl bg-sky-50/70 border border-sky-100 p-4 space-y-2 text-xs sm:text-sm text-slate-700">
                <div>
                  <span className="font-semibold text-[#04183B]">หน่วยงาน/กลุ่มงาน: </span>
                  {selectedExecutive.department}
                </div>
                {selectedExecutive.qualifications && (
                  <div>
                    <span className="font-semibold text-[#04183B]">คุณวุฒิ: </span>
                    {selectedExecutive.qualifications}
                  </div>
                )}
                {selectedExecutive.bio && (
                  <div>
                    <span className="font-semibold text-[#04183B]">บทบาทความรับผิดชอบ: </span>
                    {selectedExecutive.bio}
                  </div>
                )}
                {selectedExecutive.phone && (
                  <div className="tabular-nums">
                    <span className="font-semibold text-[#04183B]">โทรศัพท์ภายใน: </span>
                    {selectedExecutive.phone}
                  </div>
                )}
                {selectedExecutive.email && (
                  <div>
                    <span className="font-semibold text-[#04183B]">อีเมล: </span>
                    {selectedExecutive.email}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
