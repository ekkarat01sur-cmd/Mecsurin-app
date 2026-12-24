import { useMemo, useState } from 'react';
import {
  Award,
  Building2,
  ChevronLeft,
  ChevronRight,
  Compass,
  GraduationCap,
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
  department_head: 'หัวหน้ากลุ่มงานคลินิกและคณะกรรมการ ศศค.',
};

const STAFF_DIVISIONS: Array<'ทั้งหมด' | SupportStaffDivision> = [
  'ทั้งหมด',
  'ฝ่ายบริหารทั่วไป',
  'ฝ่ายวิชาการและหลักสูตร',
  'ฝ่ายเทคโนโลยีการศึกษาและ Simulation',
  'ฝ่ายกิจการนักศึกษาและหอพัก',
];

const EXECUTIVE_TIER_FILTERS: Array<{ id: 'all' | 'top' | 'deputy' | 'department_head'; label: string }> = [
  { id: 'all', label: 'ทั้งหมด' },
  { id: 'top', label: 'ผู้บริหารสูงสุด & ผอ.ศศค.' },
  { id: 'deputy', label: 'คณะรองผู้อำนวยการ' },
  { id: 'department_head', label: 'หัวหน้ากลุ่มงาน' },
];

function getExecutiveInitials(name: string): string {
  const clean = name
    .replace(/^(?:ศ\.พญ\.|ศ\.นพ\.|รศ\.พญ\.|รศ\.นพ\.|ผศ\.พญ\.|ผศ\.นพ\.|นพ\.|พญ\.|ดร\.|อ\.)\s*/, '')
    .trim();
  const parts = clean.split(/\s+/);
  if (parts.length >= 2) {
    return `${parts[0].charAt(0)}${parts[1].charAt(0)}`;
  }
  return clean.slice(0, 2) || 'ผบ';
}

function ExecutivePortraitFrame({
  photoUrl,
  fullName,
  className = '',
}: {
  photoUrl?: string;
  fullName: string;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const src = photoUrl?.trim();

  if (src && !failed) {
    return (
      <img
        src={src}
        alt={`ภาพถ่ายผู้บริหาร ${fullName}`}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className={`object-cover object-top bg-slate-100 select-none ${className}`}
      />
    );
  }

  return (
    <div
      role="img"
      aria-label={`ภาพประจำตัว ${fullName}`}
      className={`med-hero-surface text-white flex flex-col items-center justify-center p-4 text-center select-none ${className}`}
    >
      <span className="font-serif text-3xl font-bold med-text-accent-soft tracking-wide">
        {getExecutiveInitials(fullName)}
      </span>
      <span className="text-[11px] text-white/80 mt-1 line-clamp-1">{fullName}</span>
    </div>
  );
}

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
  const [selectedStaff, setSelectedStaff] = useState<SupportStaffRecord | null>(null);
  const [execSearch, setExecSearch] = useState('');
  const [execTierFilter, setExecTierFilter] = useState<'all' | 'top' | 'deputy' | 'department_head'>('all');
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
      .filter((ex) => {
        const matchTier =
          execTierFilter === 'all' ||
          (execTierFilter === 'top' &&
            (ex.roleTier === 'top_executive' || ex.roleTier === 'director')) ||
          ex.roleTier === execTierFilter;
        const matchQuery =
          !q ||
          ex.fullName.toLowerCase().includes(q) ||
          ex.positionTitle.toLowerCase().includes(q) ||
          ex.department.toLowerCase().includes(q) ||
          (ex.qualifications ?? '').toLowerCase().includes(q) ||
          (ex.bio ?? '').toLowerCase().includes(q);
        return matchTier && matchQuery;
      });
  }, [executives, execSearch, execTierFilter]);

  const topExecutives = filteredExecutives.filter((e) => e.roleTier === 'top_executive');
  const directors = filteredExecutives.filter((e) => e.roleTier === 'director');
  const deputies = filteredExecutives.filter((e) => e.roleTier === 'deputy');
  const deptHeads = filteredExecutives.filter((e) => e.roleTier === 'department_head');
  const leadExecutives = [...topExecutives, ...directors];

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
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b med-soft-divider">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl med-btn-primary med-text-accent-soft flex items-center justify-center shrink-0">
                <History className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <div className="text-xs font-semibold med-text-accent">
                  ประวัติความเป็นมาของหน่วยงาน · ก่อตั้ง {orgProfile.foundingYearBe}
                </div>
                <h2 className="font-serif text-xl sm:text-2xl font-bold med-text-deep mt-0.5">
                  ประวัติความเป็นมาและพัฒนาการ {orgProfile.institutionName}
                </h2>
              </div>
            </div>

            {isAdmin && onOpenAdminSection && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => onOpenAdminSection('institutional', 'orgProfile')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold med-soft-chip border hover:brightness-95 rounded-lg cursor-pointer"
                >
                  <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>แก้ไขประวัติหน่วยงาน</span>
                </button>
                <button
                  type="button"
                  onClick={() => onOpenAdminSection('institutional', 'historyMilestones')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold med-soft-chip border hover:brightness-95 rounded-lg cursor-pointer"
                >
                  <span>จัดการไทม์ไลน์ ({historyMilestones.length})</span>
                </button>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-5 space-y-4">
              <div className="aspect-[16/10] rounded-xl overflow-hidden border med-border-soft bg-[linear-gradient(180deg,#CBEBE0_0%,#E6F6F0_22%,#F4FBF8_36%,#FFFFFF_48%)]">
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
              <div className="rounded-xl med-soft-panel p-4 space-y-2">
                <div className="text-xs font-semibold med-text-primary">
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
                <h3 className="text-sm font-bold med-text-deep">
                  ลำดับพัฒนาการสำคัญของศูนย์แพทยฯ (Timeline)
                </h3>
                <div className="relative pl-5 border-l-2 med-border-soft space-y-4">
                  {sortedMilestones.map((ms) => (
                    <div key={ms.id} className="relative">
                      <span
                        className="absolute -left-[25px] top-1.5 w-3 h-3 rounded-full med-bg-primary ring-4 ring-white"
                        aria-hidden="true"
                      />
                      <div className="rounded-xl border med-border-soft bg-white p-4 space-y-1 hover:border-[var(--portal-surface-hover-border)] transition-colors">
                        <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                          <span className="font-mono font-bold med-text-primary tabular-nums">
                            พ.ศ. {ms.yearBe}
                          </span>
                          {ms.highlight && (
                            <>
                              <span aria-hidden="true" className="text-slate-300">·</span>
                              <span className="font-semibold med-text-accent">{ms.highlight}</span>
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
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-5 border-b med-soft-divider">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl med-btn-primary med-text-accent-soft flex items-center justify-center shrink-0">
                <Compass className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <div className="text-xs font-semibold med-text-accent">
                  เข็มทิศยุทธศาสตร์และวัฒนธรรมสถาบันแพทยศาสตรศึกษา
                </div>
                <h2 className="font-serif text-xl sm:text-2xl font-bold med-text-deep mt-0.5">
                  วิสัยทัศน์ · พันธกิจ · อัตลักษณ์ · วัฒนธรรมและค่านิยมองค์กร
                </h2>
              </div>
            </div>

            {isAdmin && onOpenAdminSection && (
              <button
                type="button"
                onClick={() => onOpenAdminSection('institutional', 'orgProfile')}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold med-soft-chip border hover:brightness-95 rounded-lg cursor-pointer self-start sm:self-auto"
              >
                <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>แก้ไขวิสัยทัศน์/พันธกิจ/ค่านิยม</span>
              </button>
            )}
          </div>

          {/* Vision + Identity & Motto */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            <div className="lg:col-span-7 rounded-2xl med-hero-surface luxe-gloss-sheen p-6 sm:p-7 text-white space-y-3 border border-amber-200/30">
              <div className="flex items-center gap-2 text-xs font-semibold med-text-accent-soft">
                <Target className="w-4 h-4" aria-hidden="true" />
                <span>วิสัยทัศน์ (Vision)</span>
              </div>
              <p className="font-serif text-lg sm:text-xl font-bold leading-relaxed text-white">
                “{orgProfile.vision}”
              </p>
              <div className="pt-2 border-t border-white/15 text-xs text-white/85">
                คำขวัญประจำศูนย์แพทยฯ: <span className="font-semibold text-white">{orgProfile.motto}</span>
              </div>
            </div>

            <div className="lg:col-span-5 rounded-2xl med-soft-panel p-6 space-y-4">
              <div>
                <div className="flex items-center gap-2 text-xs font-semibold med-text-primary">
                  <Award className="w-4 h-4 med-text-accent" aria-hidden="true" />
                  <span>อัตลักษณ์บัณฑิตแพทย์ ศศค. รพ.สุรินทร์ (Identity)</span>
                </div>
                <p className="mt-2 font-serif text-base sm:text-lg font-bold med-text-deep leading-snug">
                  {orgProfile.identity}
                </p>
              </div>
              <div className="pt-3 border-t med-soft-divider">
                <div className="flex items-center gap-2 text-xs font-semibold med-text-primary">
                  <HeartHandshake className="w-4 h-4 med-text-accent" aria-hidden="true" />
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
            <h3 className="text-sm sm:text-base font-bold med-text-deep flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 med-text-accent" aria-hidden="true" />
              <span>พันธกิจหลัก 4 ด้าน (Missions)</span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
              {orgProfile.missions.map((mission, idx) => (
                <div
                  key={`${idx}-${mission.slice(0, 12)}`}
                  className="rounded-xl border med-border-soft bg-white p-4 flex items-start gap-3"
                >
                  <span className="w-7 h-7 rounded-lg med-btn-primary text-xs font-bold flex items-center justify-center shrink-0 tabular-nums">
                    {idx + 1}
                  </span>
                  <p className="text-xs sm:text-sm text-slate-700 leading-relaxed">{mission}</p>
                </div>
              ))}
            </div>
          </div>

          {/* Core Values */}
          <div className="space-y-3">
            <h3 className="text-sm sm:text-base font-bold med-text-deep flex items-center gap-2">
              <Sparkles className="w-4 h-4 med-text-accent" aria-hidden="true" />
              <span>ค่านิยมองค์กร (Core Values · SURIN MEC)</span>
            </h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3.5">
              {orgProfile.coreValues.map((val) => (
                <div
                  key={val.id}
                  className="rounded-xl med-soft-panel p-4 space-y-2"
                >
                  <div className="w-9 h-9 rounded-lg med-bg-deep med-text-accent-vivid font-serif text-lg font-bold flex items-center justify-center border border-amber-300/35">
                    {val.code}
                  </div>
                  <div className="text-sm font-bold med-text-deep leading-snug">{val.title}</div>
                  <p className="text-xs text-slate-600 leading-relaxed">{val.description}</p>
                </div>
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 3. ผังทำเนียบผู้บริหาร (Executive Directory & Leadership Showcase) */}
      {showExecutives && (
        <section
          id="home-section-executives"
          className="clinical-surface rounded-2xl p-6 sm:p-8 lg:p-10 space-y-8 animate-med-fade-up"
        >
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-6 border-b med-soft-divider">
            <div className="flex items-start gap-4">
              <div className="w-11 h-11 rounded-xl med-btn-primary med-text-accent-soft flex items-center justify-center shrink-0">
                <Network className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <div className="text-xs sm:text-sm font-medium med-text-accent">
                  โครงสร้างการบริหารและคณะกรรมการประจำศูนย์แพทยฯ · {executives.length} ท่าน
                </div>
                <h2 className="font-serif text-2xl sm:text-3xl font-bold med-text-deep mt-1 text-balance">
                  ทำเนียบผู้บริหารศูนย์แพทยศาสตรศึกษาชั้นคลินิก
                </h2>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <div className="relative">
                <Search
                  className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={execSearch}
                  onChange={(e) => setExecSearch(e.target.value)}
                  placeholder="ค้นหาชื่อ ตำแหน่ง คุณวุฒิ..."
                  className="pl-9 pr-3 py-2 text-xs sm:text-sm bg-white border med-border-soft rounded-lg w-60 sm:w-64"
                />
              </div>
              {isAdmin && onOpenAdminSection && (
                <button
                  type="button"
                  onClick={() => onOpenAdminSection('institutional', 'executives')}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold med-soft-chip border hover:brightness-95 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>จัดการผู้บริหาร</span>
                </button>
              )}
            </div>
          </div>

          {/* Interactive Tier Filter Rail */}
          <div className="flex flex-wrap items-center gap-1.5 p-1 bg-slate-100/90 rounded-lg self-start w-fit">
            {EXECUTIVE_TIER_FILTERS.map((flt) => (
              <button
                key={flt.id}
                type="button"
                onClick={() => setExecTierFilter(flt.id)}
                className={`px-3.5 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  execTierFilter === flt.id
                    ? 'bg-white med-text-deep shadow-sm font-semibold'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {flt.label}
              </button>
            ))}
          </div>

          {filteredExecutives.length === 0 ? (
            <div className="py-12 text-center space-y-2">
              <div className="text-sm font-medium text-slate-700">
                ไม่พบรายชื่อผู้บริหารที่ตรงกับคำค้นหาหรือหมวดหมู่ที่เลือก
              </div>
              <button
                type="button"
                onClick={() => {
                  setExecSearch('');
                  setExecTierFilter('all');
                }}
                className="text-xs font-semibold med-text-primary hover:underline cursor-pointer"
              >
                แสดงผู้บริหารทั้งหมด ({executives.length} ท่าน)
              </button>
            </div>
          ) : (
            <div className="space-y-10">
              {/* Tier 1 & Tier 2: Lead Executive Feature Showcase (2-Column Editorial Portraits) */}
              {leadExecutives.length > 0 && (
                <div className="space-y-4">
                  <div className="text-xs sm:text-sm font-semibold med-text-accent tracking-wide">
                    ผู้บริหารสูงสุดโรงพยาบาลสุรินทร์ และผู้อำนวยการศูนย์แพทยศาสตรศึกษาชั้นคลินิก
                  </div>
                  <div
                    className={`grid grid-cols-1 gap-6 ${
                      leadExecutives.length > 1 ? 'xl:grid-cols-2' : 'max-w-4xl mx-auto'
                    }`}
                  >
                    {leadExecutives.map((exec) => {
                      const isHospitalDirector = exec.roleTier === 'top_executive';
                      return (
                        <article
                          key={exec.id}
                          className={`rounded-2xl overflow-hidden border flex flex-col sm:flex-row items-stretch transition-shadow hover:shadow-lg ${
                            isHospitalDirector
                              ? 'med-hero-surface text-white border-amber-200/35 shadow-md'
                              : 'bg-white med-border-soft text-slate-900 shadow-sm'
                          }`}
                        >
                          <div className="sm:w-52 md:w-56 shrink-0 bg-slate-100 relative overflow-hidden">
                            <ExecutivePortraitFrame
                              photoUrl={exec.photoUrl}
                              fullName={exec.fullName}
                              className="w-full h-72 sm:h-full sm:min-h-[280px]"
                            />
                          </div>

                          <div className="flex-1 p-6 sm:p-7 flex flex-col justify-between gap-4 min-w-0">
                            <div className="space-y-2.5">
                              <div
                                className={`text-xs font-semibold ${
                                  isHospitalDirector ? 'med-text-accent-soft' : 'med-text-accent'
                                }`}
                              >
                                {TIER_LABELS[exec.roleTier]}
                              </div>
                              <h3
                                className={`font-serif text-xl sm:text-2xl font-bold leading-snug ${
                                  isHospitalDirector ? 'text-white' : 'med-text-deep'
                                }`}
                              >
                                {exec.fullName}
                              </h3>
                              <div
                                className={`text-sm sm:text-base font-semibold leading-snug ${
                                  isHospitalDirector ? 'text-white/95' : 'text-slate-800'
                                }`}
                              >
                                {exec.positionTitle}
                              </div>
                              <div
                                className={`text-xs sm:text-sm ${
                                  isHospitalDirector ? 'text-white/80' : 'text-slate-600'
                                }`}
                              >
                                {exec.department}
                              </div>

                              {exec.qualifications && (
                                <div
                                  className={`pt-2 flex items-start gap-2 text-xs sm:text-sm ${
                                    isHospitalDirector ? 'text-white/90' : 'text-slate-700'
                                  }`}
                                >
                                  <GraduationCap
                                    className={`w-4 h-4 mt-0.5 shrink-0 ${
                                      isHospitalDirector ? 'med-text-accent-soft' : 'med-text-primary'
                                    }`}
                                    aria-hidden="true"
                                  />
                                  <span>{exec.qualifications}</span>
                                </div>
                              )}

                              {exec.bio && (
                                <p
                                  className={`text-xs sm:text-sm leading-relaxed pt-1 ${
                                    isHospitalDirector ? 'text-white/85' : 'text-slate-600'
                                  }`}
                                >
                                  {exec.bio}
                                </p>
                              )}
                            </div>

                            <div
                              className={`pt-4 border-t flex flex-wrap items-center justify-between gap-3 text-xs ${
                                isHospitalDirector
                                  ? 'border-white/15 text-white/85'
                                  : 'border-slate-200 text-slate-600'
                              }`}
                            >
                              <div className="space-y-1 min-w-0">
                                {exec.phone && (
                                  <div className="flex items-center gap-1.5 tabular-nums">
                                    <Phone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                    <span>{exec.phone}</span>
                                  </div>
                                )}
                                {exec.email && (
                                  <div className="flex items-center gap-1.5 truncate">
                                    <Mail className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                    <span className="truncate">{exec.email}</span>
                                  </div>
                                )}
                              </div>

                              <button
                                type="button"
                                onClick={() => setSelectedExecutive(exec)}
                                className={`px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                                  isHospitalDirector
                                    ? 'bg-white/15 hover:bg-white/25 text-white border border-white/25'
                                    : 'med-soft-chip border hover:brightness-95'
                                }`}
                              >
                                ดูข้อมูลฉบับเต็ม
                              </button>
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Tier 3: Deputy Directors (Large Editorial Portrait Cards) */}
              {deputies.length > 0 && (
                <div className="space-y-4 pt-6 border-t med-soft-divider">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-serif text-lg sm:text-xl font-bold med-text-deep">
                      {TIER_LABELS.deputy}
                    </h3>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {deputies.length} ท่าน
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                    {deputies.map((exec) => (
                      <article
                        key={exec.id}
                        className="rounded-2xl bg-white border med-border-soft overflow-hidden flex flex-col justify-between transition-shadow hover:shadow-md"
                      >
                        <div>
                          <div className="w-full h-72 sm:h-80 bg-slate-100 overflow-hidden border-b border-slate-100">
                            <ExecutivePortraitFrame
                              photoUrl={exec.photoUrl}
                              fullName={exec.fullName}
                              className="w-full h-full"
                            />
                          </div>

                          <div className="p-6 space-y-2.5">
                            <div className="text-xs font-medium med-text-accent">
                              {exec.department}
                            </div>
                            <h4 className="font-serif text-xl font-bold med-text-deep leading-snug">
                              {exec.fullName}
                            </h4>
                            <div className="text-sm font-semibold text-slate-800 leading-snug">
                              {exec.positionTitle}
                            </div>
                            {exec.qualifications && (
                              <div className="text-xs text-slate-600 flex items-start gap-1.5 pt-0.5">
                                <GraduationCap
                                  className="w-3.5 h-3.5 mt-0.5 med-text-primary shrink-0"
                                  aria-hidden="true"
                                />
                                <span>{exec.qualifications}</span>
                              </div>
                            )}
                            {exec.bio && (
                              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed pt-1">
                                {exec.bio}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="px-6 py-4 bg-slate-50/70 border-t border-slate-200/80 flex items-center justify-between gap-3 text-xs">
                          <div className="space-y-1 text-slate-600 min-w-0">
                            {exec.phone && (
                              <div className="flex items-center gap-1.5 tabular-nums">
                                <Phone className="w-3.5 h-3.5 med-text-accent shrink-0" aria-hidden="true" />
                                <span className="truncate">{exec.phone}</span>
                              </div>
                            )}
                            {exec.email && (
                              <div className="flex items-center gap-1.5 truncate">
                                <Mail className="w-3.5 h-3.5 med-text-accent shrink-0" aria-hidden="true" />
                                <span className="truncate">{exec.email}</span>
                              </div>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => setSelectedExecutive(exec)}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold med-text-deep bg-white border med-border-soft med-hover-soft cursor-pointer whitespace-nowrap shrink-0"
                          >
                            รายละเอียด
                          </button>
                        </div>
                      </article>
                    ))}
                  </div>
                </div>
              )}

              {/* Tier 4: Clinical Department Heads (Spacious Split Portrait Cards) */}
              {deptHeads.length > 0 && (
                <div className="space-y-4 pt-6 border-t med-soft-divider">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <h3 className="font-serif text-lg sm:text-xl font-bold med-text-deep">
                      {TIER_LABELS.department_head}
                    </h3>
                    <span className="text-xs text-slate-500 tabular-nums">
                      {deptHeads.length} ท่าน
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                    {deptHeads.map((exec) => (
                      <article
                        key={exec.id}
                        className="rounded-2xl bg-white border med-border-soft p-5 flex flex-col justify-between gap-4 transition-shadow hover:shadow-md"
                      >
                        <div className="flex items-start gap-4 sm:gap-5">
                          <ExecutivePortraitFrame
                            photoUrl={exec.photoUrl}
                            fullName={exec.fullName}
                            className="w-28 h-36 sm:w-32 sm:h-40 rounded-xl border border-slate-200 shrink-0"
                          />

                          <div className="min-w-0 flex-1 space-y-1.5">
                            <div className="text-xs font-medium med-text-accent">
                              {exec.department}
                            </div>
                            <h4 className="font-serif text-lg font-bold med-text-deep leading-snug">
                              {exec.fullName}
                            </h4>
                            <div className="text-xs sm:text-sm font-semibold text-slate-800 leading-snug">
                              {exec.positionTitle}
                            </div>
                            {exec.qualifications && (
                              <div className="text-xs text-slate-600 pt-0.5">
                                {exec.qualifications}
                              </div>
                            )}
                            {exec.bio && (
                              <p className="text-xs text-slate-600 leading-relaxed line-clamp-3 pt-1">
                                {exec.bio}
                              </p>
                            )}
                          </div>
                        </div>

                        <div className="pt-3.5 border-t border-slate-200/80 flex items-center justify-between gap-3 text-xs">
                          <div className="space-y-0.5 text-slate-600 min-w-0">
                            {exec.phone && (
                              <div className="flex items-center gap-1.5 tabular-nums">
                                <Phone className="w-3.5 h-3.5 med-text-accent shrink-0" aria-hidden="true" />
                                <span className="truncate">{exec.phone}</span>
                              </div>
                            )}
                            {exec.email && (
                              <div className="flex items-center gap-1.5 truncate">
                                <Mail className="w-3.5 h-3.5 med-text-accent shrink-0" aria-hidden="true" />
                                <span className="truncate">{exec.email}</span>
                              </div>
                            )}
                          </div>

                          <button
                            type="button"
                            onClick={() => setSelectedExecutive(exec)}
                            className="px-3 py-1.5 rounded-lg text-xs font-semibold med-text-deep bg-slate-50 border med-border-soft med-hover-soft cursor-pointer whitespace-nowrap shrink-0"
                          >
                            รายละเอียด
                          </button>
                        </div>
                      </article>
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
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b med-soft-divider">
            <div className="flex items-start gap-3.5">
              <div className="w-10 h-10 rounded-xl med-btn-primary med-text-accent-soft flex items-center justify-center shrink-0">
                <UserCheck className="w-5 h-5" aria-hidden="true" />
              </div>
              <div>
                <div className="text-xs font-semibold med-text-accent">
                  บุคลากรสายสนับสนุนวิชาการและบริหาร ({supportStaff.length} ท่าน)
                </div>
                <h2 className="font-serif text-xl sm:text-2xl font-bold med-text-deep mt-0.5">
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
                  className="pl-8 pr-3 py-1.5 text-xs bg-white border med-border-soft rounded-lg w-56"
                />
              </div>
              {isAdmin && onOpenAdminSection && (
                <button
                  type="button"
                  onClick={() => onOpenAdminSection('institutional', 'supportStaff')}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold med-soft-chip border hover:brightness-95 rounded-lg cursor-pointer whitespace-nowrap"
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
                    ? 'med-submenu-active border-transparent'
                    : 'bg-white text-slate-700 med-border-soft med-hover-soft'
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
            <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
              {filteredStaff.map((staff) => (
                <article
                  key={staff.id}
                  className="rounded-xl border med-border-soft bg-white p-4 flex flex-col justify-between gap-3.5 transition-all hover:border-slate-300 hover:shadow-sm group"
                >
                  <div className="flex items-start gap-3.5">
                    <button
                      type="button"
                      onClick={() => setSelectedStaff(staff)}
                      aria-label={`ดูรายละเอียดเจ้าหน้าที่ ${staff.fullName}`}
                      className="w-[84px] h-[104px] sm:w-[92px] sm:h-[112px] rounded-xl bg-slate-100 overflow-hidden border border-slate-200 shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:ring-[var(--portal-primary)]"
                    >
                      <ExecutivePortraitFrame
                        photoUrl={staff.photoUrl}
                        fullName={staff.fullName}
                        className="w-full h-full transition-transform duration-200 group-hover:scale-[1.03]"
                      />
                    </button>

                    <div className="min-w-0 flex-1 space-y-1">
                      <div className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[11px] text-slate-500 tabular-nums">
                        <span className="font-mono font-semibold med-text-accent">
                          {staff.staffCode}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>{staff.status}</span>
                      </div>
                      <h3 className="font-serif text-base font-bold med-text-deep leading-snug">
                        {staff.fullName}
                      </h3>
                      <div className="text-xs font-semibold text-slate-800 leading-snug">
                        {staff.positionTitle}
                      </div>
                      <div className="text-[11px] med-text-primary font-medium">
                        {staff.division}
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed line-clamp-2 pt-0.5">
                        {staff.responsibility}
                      </p>
                    </div>
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-3 text-xs">
                    <div className="space-y-0.5 text-slate-600 min-w-0">
                      {staff.phone && (
                        <div className="flex items-center gap-1.5 tabular-nums">
                          <Phone className="w-3.5 h-3.5 med-text-accent shrink-0" aria-hidden="true" />
                          <span className="truncate">{staff.phone}</span>
                        </div>
                      )}
                      {staff.email && (
                        <div className="flex items-center gap-1.5 truncate">
                          <Mail className="w-3.5 h-3.5 med-text-accent shrink-0" aria-hidden="true" />
                          <span className="truncate">{staff.email}</span>
                        </div>
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => setSelectedStaff(staff)}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold med-text-deep bg-slate-50 border med-border-soft med-hover-soft cursor-pointer whitespace-nowrap shrink-0"
                    >
                      รายละเอียด
                    </button>
                  </div>
                </article>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Executive Detail Modal (Large Editorial Portrait + Complete Profile + Prev/Next Navigation) */}
      {selectedExecutive && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center luxe-modal-backdrop p-4"
          role="dialog"
          aria-modal="true"
          aria-label="รายละเอียดผู้บริหารศูนย์แพทยฯ"
        >
          {(() => {
            const orderedAll = [...executives].sort((a, b) => a.orderIndex - b.orderIndex);
            const currentIdx = orderedAll.findIndex((e) => e.id === selectedExecutive.id);
            const prevExec = currentIdx > 0 ? orderedAll[currentIdx - 1] : null;
            const nextExec =
              currentIdx >= 0 && currentIdx < orderedAll.length - 1
                ? orderedAll[currentIdx + 1]
                : null;
            return (
              <div className="bg-white border med-border-soft rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl animate-med-fade-up">
                <div className="px-6 py-4 med-modal-header flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <Building2 className="w-4 h-4 med-text-accent-soft" aria-hidden="true" />
                    <span>ทำเนียบผู้บริหาร · {TIER_LABELS[selectedExecutive.roleTier]}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedExecutive(null)}
                    className="p-1 text-white/75 hover:text-white rounded cursor-pointer"
                    aria-label="ปิดหน้าต่าง"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-6 sm:p-8 flex flex-col sm:flex-row gap-6 items-start">
                  <ExecutivePortraitFrame
                    photoUrl={selectedExecutive.photoUrl}
                    fullName={selectedExecutive.fullName}
                    className="w-full sm:w-48 h-72 sm:h-64 rounded-xl border border-slate-200 shrink-0"
                  />

                  <div className="flex-1 space-y-4 min-w-0">
                    <div className="space-y-1.5">
                      <div className="text-xs font-semibold med-text-accent">
                        {TIER_LABELS[selectedExecutive.roleTier]}
                      </div>
                      <h3 className="font-serif text-2xl font-bold med-text-deep leading-snug">
                        {selectedExecutive.fullName}
                      </h3>
                      <div className="text-sm sm:text-base font-semibold text-slate-800">
                        {selectedExecutive.positionTitle}
                      </div>
                      <div className="text-xs sm:text-sm text-slate-600">
                        {selectedExecutive.department}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-200 space-y-2.5 text-xs sm:text-sm text-slate-700">
                      {selectedExecutive.qualifications && (
                        <div>
                          <div className="text-xs font-semibold med-text-deep">คุณวุฒิทางการศึกษา</div>
                          <div className="mt-0.5">{selectedExecutive.qualifications}</div>
                        </div>
                      )}
                      {selectedExecutive.bio && (
                        <div>
                          <div className="text-xs font-semibold med-text-deep">บทบาทและภารกิจความรับผิดชอบ</div>
                          <p className="mt-0.5 leading-relaxed text-slate-600">
                            {selectedExecutive.bio}
                          </p>
                        </div>
                      )}
                      {(selectedExecutive.phone || selectedExecutive.email) && (
                        <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-x-6 gap-y-2 text-xs sm:text-sm">
                          {selectedExecutive.phone && (
                            <div className="inline-flex items-center gap-1.5 tabular-nums text-slate-700">
                              <Phone className="w-4 h-4 med-text-primary shrink-0" aria-hidden="true" />
                              <span>{selectedExecutive.phone}</span>
                            </div>
                          )}
                          {selectedExecutive.email && (
                            <a
                              href={`mailto:${selectedExecutive.email}`}
                              className="inline-flex items-center gap-1.5 med-text-primary hover:underline"
                            >
                              <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                              <span>{selectedExecutive.email}</span>
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 text-xs">
                  <button
                    type="button"
                    disabled={!prevExec}
                    onClick={() => prevExec && setSelectedExecutive(prevExec)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border med-border-soft text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>ท่านก่อนหน้า</span>
                  </button>
                  <span className="text-slate-500 tabular-nums">
                    {currentIdx + 1} / {orderedAll.length}
                  </span>
                  <button
                    type="button"
                    disabled={!nextExec}
                    onClick={() => nextExec && setSelectedExecutive(nextExec)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border med-border-soft text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    <span>ท่านถัดไป</span>
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      )}
      {/* Support Staff Detail Modal (Large Editorial Portrait + Prev/Next Navigation) */}
      {selectedStaff && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center luxe-modal-backdrop p-4"
          role="dialog"
          aria-modal="true"
          aria-label="รายละเอียดเจ้าหน้าที่ศูนย์แพทยฯ"
          onClick={() => setSelectedStaff(null)}
        >
          {(() => {
            const currentIdx = filteredStaff.findIndex((s) => s.id === selectedStaff.id);
            const prevStaff = currentIdx > 0 ? filteredStaff[currentIdx - 1] : null;
            const nextStaff =
              currentIdx >= 0 && currentIdx < filteredStaff.length - 1
                ? filteredStaff[currentIdx + 1]
                : null;
            return (
              <div
                className="bg-white border med-border-soft rounded-2xl w-full max-w-2xl overflow-hidden shadow-2xl animate-med-fade-up"
                onClick={(e) => e.stopPropagation()}
              >
                <div className="px-6 py-4 med-modal-header flex items-center justify-between gap-3">
                  <div className="flex items-center gap-2 text-sm font-semibold">
                    <UserCheck className="w-4 h-4 med-text-accent-soft" aria-hidden="true" />
                    <span>ทำเนียบเจ้าหน้าที่ · {selectedStaff.division}</span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedStaff(null)}
                    className="p-1 text-white/75 hover:text-white rounded cursor-pointer"
                    aria-label="ปิดหน้าต่าง"
                  >
                    <X className="w-5 h-5" />
                  </button>
                </div>

                <div className="p-6 sm:p-8 flex flex-col sm:flex-row gap-6 items-start">
                  <ExecutivePortraitFrame
                    photoUrl={selectedStaff.photoUrl}
                    fullName={selectedStaff.fullName}
                    className="w-36 h-44 sm:w-40 sm:h-52 mx-auto sm:mx-0 rounded-xl border border-slate-200 shrink-0"
                  />

                  <div className="flex-1 space-y-4 min-w-0">
                    <div className="space-y-1.5">
                      <div className="text-xs font-mono font-semibold med-text-accent tabular-nums">
                        {selectedStaff.staffCode} · {selectedStaff.status}
                      </div>
                      <h3 className="font-serif text-2xl font-bold med-text-deep leading-snug">
                        {selectedStaff.fullName}
                      </h3>
                      <div className="text-sm sm:text-base font-semibold text-slate-800">
                        {selectedStaff.positionTitle}
                      </div>
                      <div className="text-xs sm:text-sm med-text-primary font-medium">
                        {selectedStaff.division}
                      </div>
                    </div>

                    <div className="pt-3 border-t border-slate-200 space-y-2.5 text-xs sm:text-sm text-slate-700">
                      <div>
                        <div className="text-xs font-semibold med-text-deep">หน้าที่ความรับผิดชอบ</div>
                        <p className="mt-0.5 leading-relaxed text-slate-600">
                          {selectedStaff.responsibility}
                        </p>
                      </div>
                      {(selectedStaff.phone || selectedStaff.email) && (
                        <div className="pt-2 border-t border-slate-100 flex flex-wrap gap-x-6 gap-y-2 text-xs sm:text-sm">
                          {selectedStaff.phone && (
                            <div className="inline-flex items-center gap-1.5 tabular-nums text-slate-700">
                              <Phone className="w-4 h-4 med-text-primary shrink-0" aria-hidden="true" />
                              <span>{selectedStaff.phone}</span>
                            </div>
                          )}
                          {selectedStaff.email && (
                            <a
                              href={`mailto:${selectedStaff.email}`}
                              className="inline-flex items-center gap-1.5 med-text-primary hover:underline"
                            >
                              <Mail className="w-4 h-4 shrink-0" aria-hidden="true" />
                              <span>{selectedStaff.email}</span>
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 text-xs">
                  <button
                    type="button"
                    disabled={!prevStaff}
                    onClick={() => prevStaff && setSelectedStaff(prevStaff)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border med-border-soft text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    <ChevronLeft className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>ท่านก่อนหน้า</span>
                  </button>
                  <span className="text-slate-500 tabular-nums">
                    {currentIdx + 1} / {filteredStaff.length}
                  </span>
                  <button
                    type="button"
                    disabled={!nextStaff}
                    onClick={() => nextStaff && setSelectedStaff(nextStaff)}
                    className="inline-flex items-center gap-1 px-3 py-1.5 rounded-lg bg-white border med-border-soft text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer disabled:cursor-not-allowed whitespace-nowrap"
                  >
                    <span>ท่านถัดไป</span>
                    <ChevronRight className="w-3.5 h-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            );
          })()}
        </div>
      )}
    </div>
  );
}
