import { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Building2,
  Database,
  Download,
  GraduationCap,
  Lock,
  Search,
  Stethoscope,
  Upload,
  UserCheck,
  Users,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  AcademicYearLevel,
  ClinicalPersonnelCategory,
  ClinicalPersonnelRecord,
  CohortStudentRecord,
  StudentPhotoMap,
  UserRole,
} from '../types/medicalSchool';
import { CsvImportPresetKey } from '../utils/csvImportUtils';
import { DirectoryCategoryTab } from './ClinicalPersonnelDirectoryPanel';
import { StudentAvatar } from './StudentAvatar';

interface WorkforceCohortDashboardProps {
  role: UserRole;
  isAuthenticated?: boolean;
  cohortStudents: CohortStudentRecord[];
  clinicalPersonnel: ClinicalPersonnelRecord[];
  studentPhotos: StudentPhotoMap;
  onOpenPersonnelDirectory: (
    category: DirectoryCategoryTab,
    yearFilter?: string
  ) => void;
  onOpenAdminBackOffice?: () => void;
  onOpenCsvImport?: (presetKey?: CsvImportPresetKey) => void;
  onRequireLogin?: () => void;
}

type HomeDirectoryRoleFilter = 'all' | ClinicalPersonnelCategory | 'student';

interface UnifiedHomeRosterItem {
  key: string;
  roleGroup: Exclude<HomeDirectoryRoleFilter, 'all'>;
  roleLabel: string;
  code: string;
  subCode?: string;
  fullName: string;
  photoUrl?: string;
  studentId?: string;
  yearTag: string;
  departmentOrGroup: string;
  locationOrAdvisor: string;
  institutionOrBoard: string;
  contactInfo: string;
  status: string;
  note?: string;
}

const SHORT_DEPT_LABEL: Record<string, string> = {
  'กลุ่มงานอายุรศาสตร์': 'อายุรฯ',
  'กลุ่มงานศัลยศาสตร์': 'ศัลยฯ',
  'กลุ่มงานกุมารเวชศาสตร์': 'กุมารฯ',
  'กลุ่มงานสูติศาสตร์-นรีเวชวิทยา': 'สูติ-นรีเวช',
  'กลุ่มงานเวชศาสตร์ฉุกเฉิน': 'ฉุกเฉิน (ER)',
  'กลุ่มงานออร์โธปิดิกส์': 'ออร์โธฯ',
  'กลุ่มงานเวชศาสตร์ครอบครัวและชุมชน': 'เวชฯ ชุมชน',
  'กลุ่มงานจิตเวชศาสตร์': 'จิตเวช',
};

const YEAR_META: Array<{
  year: AcademicYearLevel;
  title: string;
  subtitle: string;
  accentText: string;
  barColor: string;
}> = [
  {
    year: '4',
    title: 'ชั้นปีที่ 4',
    subtitle: 'Junior Clinical Clerkship',
    accentText: 'med-text-primary',
    barColor: 'med-bg-primary',
  },
  {
    year: '5',
    title: 'ชั้นปีที่ 5',
    subtitle: 'Senior Clinical Clerkship',
    accentText: 'med-text-accent',
    barColor: 'bg-[var(--portal-accent)]',
  },
  {
    year: '6',
    title: 'ชั้นปีที่ 6 (Extern)',
    subtitle: 'Clinical Externship',
    accentText: 'text-amber-800',
    barColor: 'bg-[linear-gradient(90deg,var(--portal-cta-from),var(--portal-gold-mid))]',
  },
];

const CATEGORY_CONFIG: Array<{
  id: ClinicalPersonnelCategory;
  title: string;
  subtitle: string;
  icon: typeof Stethoscope;
  yearOrder: string[];
}> = [
  {
    id: 'intern',
    title: 'แพทย์ Intern',
    subtitle: 'แพทย์เพิ่มพูนทักษะ / แพทย์ใช้ทุน',
    icon: Stethoscope,
    yearOrder: ['ปี 1', 'ปี 2'],
  },
  {
    id: 'preceptor',
    title: 'อาจารย์แพทย์ / พี่เลี้ยง',
    subtitle: 'อาจารย์แพทย์ประจำกลุ่มงานและวอร์ด',
    icon: UserCheck,
    yearOrder: ['ดูแลปี 4', 'ดูแลปี 5', 'ดูแลปี 6 (Extern)', 'ประจำกลุ่มงาน'],
  },
  {
    id: 'resident',
    title: 'แพทย์ประจำบ้าน',
    subtitle: 'Resident ฝึกอบรมแพทย์เฉพาะทาง',
    icon: Building2,
    yearOrder: ['ปี 1', 'ปี 2', 'ปี 3'],
  },
];

const ROLE_FILTER_TABS: Array<{ id: HomeDirectoryRoleFilter; label: string }> = [
  { id: 'all', label: 'ทุกบทบาท' },
  { id: 'student', label: 'นักศึกษาแพทย์' },
  { id: 'intern', label: 'แพทย์ Intern' },
  { id: 'preceptor', label: 'อาจารย์แพทย์ / พี่เลี้ยง' },
  { id: 'resident', label: 'แพทย์ประจำบ้าน' },
];

export function WorkforceCohortDashboard({
  role,
  isAuthenticated = true,
  cohortStudents,
  clinicalPersonnel,
  studentPhotos,
  onOpenPersonnelDirectory,
  onOpenAdminBackOffice,
  onOpenCsvImport,
  onRequireLogin,
}: WorkforceCohortDashboardProps) {
  const [roleFilter, setRoleFilter] = useState<HomeDirectoryRoleFilter>('all');
  const [yearFilter, setYearFilter] = useState<string>('ทั้งหมด');
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [showAllRows, setShowAllRows] = useState<boolean>(false);
  const [selectedPerson, setSelectedPerson] =
    useState<UnifiedHomeRosterItem | null>(null);
  const rosterSectionRef = useRef<HTMLDivElement | null>(null);

  const totalStudents = cohortStudents.length;
  const studentsWithPhoto = cohortStudents.filter((s) =>
    Boolean(studentPhotos[s.studentId] || s.photoUrl)
  ).length;

  const studentByYear = useMemo(() => {
    return YEAR_META.map((meta) => {
      const list = cohortStudents.filter((s) => s.yearLevel === meta.year);
      const count = list.length;
      const pct = totalStudents > 0 ? Math.round((count / totalStudents) * 100) : 0;
      const groupA = list.filter((s) => s.group.includes('A')).length;
      const groupB = list.filter((s) => s.group.includes('B')).length;
      const groupC = list.filter((s) => s.group.includes('C')).length;
      return {
        ...meta,
        count,
        pct,
        groupA,
        groupB,
        groupC,
      };
    });
  }, [cohortStudents, totalStudents]);

  const groupTotals = useMemo(() => {
    return {
      A: cohortStudents.filter((s) => s.group.includes('A')).length,
      B: cohortStudents.filter((s) => s.group.includes('B')).length,
      C: cohortStudents.filter((s) => s.group.includes('C')).length,
    };
  }, [cohortStudents]);

  const personnelByCategory = useMemo(() => {
    return CATEGORY_CONFIG.map((cfg) => {
      const members = clinicalPersonnel.filter((p) => p.category === cfg.id);
      const yearMap = new Map<string, number>();
      for (const y of cfg.yearOrder) yearMap.set(y, 0);
      for (const m of members) {
        yearMap.set(m.yearLevel, (yearMap.get(m.yearLevel) ?? 0) + 1);
      }
      const yearBreakdown = Array.from(yearMap.entries())
        .filter(([, count]) => count > 0)
        .map(([year, count]) => ({ year, count }));
      const activeNormal = members.filter((m) => m.status === 'ปฏิบัติงานปกติ').length;
      return {
        ...cfg,
        total: members.length,
        activeNormal,
        yearBreakdown,
      };
    });
  }, [clinicalPersonnel]);

  const totalPersonnelCount = clinicalPersonnel.length;

  const deptChartData = useMemo(() => {
    const deptSet = new Set<string>();
    for (const p of clinicalPersonnel) {
      deptSet.add(p.department);
    }
    return Array.from(deptSet).map((dept) => {
      const members = clinicalPersonnel.filter((p) => p.department === dept);
      return {
        department: SHORT_DEPT_LABEL[dept] ?? dept.replace('กลุ่มงาน', ''),
        fullDept: dept,
        Intern: members.filter((m) => m.category === 'intern').length,
        'แพทย์พี่เลี้ยง': members.filter((m) => m.category === 'preceptor').length,
        'แพทย์ประจำบ้าน': members.filter((m) => m.category === 'resident').length,
      };
    });
  }, [clinicalPersonnel]);

  const unifiedRoster = useMemo<UnifiedHomeRosterItem[]>(() => {
    const personnelItems: UnifiedHomeRosterItem[] = clinicalPersonnel.map((p) => ({
      key: `pers-${p.id}`,
      roleGroup: p.category,
      roleLabel:
        p.category === 'intern'
          ? 'แพทย์ Intern'
          : p.category === 'preceptor'
            ? 'แพทย์พี่เลี้ยง'
            : 'แพทย์ประจำบ้าน',
      code: p.personnelCode,
      subCode: p.medicalLicenseNo,
      fullName: p.fullName,
      photoUrl: p.photoUrl,
      yearTag: p.yearLevel,
      departmentOrGroup: p.department,
      locationOrAdvisor: p.currentWard,
      institutionOrBoard: p.institutionOrBoard,
      contactInfo: isAuthenticated ? p.phoneOrPager : 'ติดต่อผ่านสำนักงาน ศศค.',
      status: p.status,
      note: p.supervisingNote,
    }));

    const studentItems: UnifiedHomeRosterItem[] = isAuthenticated
      ? cohortStudents.map((s) => ({
          key: `std-${s.studentId}`,
          roleGroup: 'student',
          roleLabel: 'นักศึกษาแพทย์',
          code: s.studentId,
          fullName: s.studentName,
          photoUrl: s.photoUrl,
          studentId: s.studentId,
          yearTag: s.yearLevel === '6' ? 'ชั้นปีที่ 6 (Extern)' : `ชั้นปีที่ ${s.yearLevel}`,
          departmentOrGroup: `นักศึกษาแพทย์ ${s.group}`,
          locationOrAdvisor: s.advisorName ?? 'นพ.เอกรัตน์ วัฒนสุรินทร์',
          institutionOrBoard: 'ศูนย์แพทยศาสตรศึกษาชั้นคลินิก รพ.สุรินทร์',
          contactInfo: s.contactInfo ?? 'หอพักนักศึกษาแพทย์ ศศค.',
          status: s.status ?? 'ฝึกปฏิบัติคลินิก',
        }))
      : [];

    return [...studentItems, ...personnelItems];
  }, [clinicalPersonnel, cohortStudents, isAuthenticated]);

  const yearOptions = useMemo(() => {
    if (roleFilter === 'student') {
      return ['ทั้งหมด', 'ชั้นปีที่ 4', 'ชั้นปีที่ 5', 'ชั้นปีที่ 6 (Extern)'];
    }
    if (roleFilter === 'all') {
      return [
        'ทั้งหมด',
        'ชั้นปีที่ 4',
        'ชั้นปีที่ 5',
        'ชั้นปีที่ 6 (Extern)',
        'ปี 1',
        'ปี 2',
        'ปี 3',
        'ดูแลปี 4',
        'ดูแลปี 5',
        'ดูแลปี 6 (Extern)',
        'ประจำกลุ่มงาน',
      ];
    }
    const cfg = CATEGORY_CONFIG.find((c) => c.id === roleFilter);
    return ['ทั้งหมด', ...(cfg?.yearOrder ?? [])];
  }, [roleFilter]);

  const filteredRoster = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return unifiedRoster.filter((item) => {
      if (roleFilter !== 'all' && item.roleGroup !== roleFilter) {
        return false;
      }
      if (yearFilter !== 'ทั้งหมด' && item.yearTag !== yearFilter) {
        return false;
      }
      if (!q) return true;
      return (
        item.fullName.toLowerCase().includes(q) ||
        item.code.toLowerCase().includes(q) ||
        (item.subCode?.toLowerCase().includes(q) ?? false) ||
        item.roleLabel.toLowerCase().includes(q) ||
        item.yearTag.toLowerCase().includes(q) ||
        item.departmentOrGroup.toLowerCase().includes(q) ||
        item.locationOrAdvisor.toLowerCase().includes(q) ||
        item.institutionOrBoard.toLowerCase().includes(q)
      );
    });
  }, [unifiedRoster, roleFilter, yearFilter, searchQuery]);

  const visibleRows = showAllRows ? filteredRoster : filteredRoster.slice(0, 8);

  const handleRoleFilterChange = (nextRole: HomeDirectoryRoleFilter) => {
    setRoleFilter(nextRole);
    setYearFilter('ทั้งหมด');
    setShowAllRows(false);
  };

  const applyInlineRosterFilter = (
    nextRole: HomeDirectoryRoleFilter,
    nextYear: string
  ) => {
    setRoleFilter(nextRole);
    setYearFilter(nextYear);
    setShowAllRows(true);
    rosterSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  const handleExportHomeRosterCsv = () => {
    if (!isAuthenticated) {
      onRequireLogin?.();
      return;
    }
    const headers = [
      'บทบาท',
      'รหัส/เลขประจำตัว',
      'เลข ว.',
      'ชื่อ-สกุล',
      'ชั้นปี/ระดับ',
      'กลุ่มงาน/กลุ่ม',
      'วอร์ด/อาจารย์ที่ปรึกษา',
      'สถาบัน/วุฒิบัตร',
      'ติดต่อ',
      'สถานะ',
    ];
    const esc = (v: string) => `"${String(v ?? '').replace(/"/g, '""')}"`;
    const rows = filteredRoster.map((r) =>
      [
        r.roleLabel,
        r.code,
        r.subCode ?? '',
        r.fullName,
        r.yearTag,
        r.departmentOrGroup,
        r.locationOrAdvisor,
        r.institutionOrBoard,
        r.contactInfo,
        r.status,
      ]
        .map(esc)
        .join(',')
    );
    const csv = '\uFEFF' + [headers.map(esc).join(','), ...rows].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `surin-mec-directory-${roleFilter}.csv`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="clinical-surface rounded-2xl p-6 sm:p-7 space-y-8 animate-med-fade-up-delay-1">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-4 pb-5 border-b med-soft-divider">
        <div>
          <div className="text-xs font-semibold med-text-accent">
            แดชบอร์ดกำลังคนทางการแพทย์และนักศึกษา · ปีการศึกษา 2569
          </div>
          <h2 className="font-serif text-xl sm:text-2xl font-bold med-text-deep mt-1">
            สรุปยอดนักศึกษาแพทย์และทำเนียบบุคลากร แยกตามชั้นปีและบทบาท
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            เลือกดูรายชื่อแยกตามบทบาท ชั้นปี หรือค้นหาชื่อ-รหัส-กลุ่มงานได้โดยตรงจากหน้าหลัก
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() =>
              onOpenPersonnelDirectory(
                roleFilter === 'all' ? 'student' : roleFilter,
                yearFilter
              )
            }
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold med-btn-primary rounded-lg transition-all duration-200 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Users className="w-3.5 h-3.5 med-text-accent-soft" aria-hidden="true" />
            <span>เปิดหน้าต่างทำเนียบเต็ม</span>
          </button>

          {role === 'admin' && onOpenAdminBackOffice && (
            <button
              type="button"
              onClick={onOpenAdminBackOffice}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium med-soft-chip border rounded-lg hover:brightness-95 transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Database className="w-3.5 h-3.5" aria-hidden="true" />
              <span>จัดการรายชื่อ</span>
            </button>
          )}
        </div>
      </div>

      {/* Part 1: Total Medical Students + Year 4 / 5 / 6 Breakdown */}
      <div className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <h3 className="text-sm font-semibold med-text-deep flex items-center gap-2">
            <GraduationCap className="w-4 h-4 med-text-primary" aria-hidden="true" />
            <span>สรุปยอดนักศึกษาแพทย์ชั้นคลินิกทั้งหมด และแยกตามชั้นปี</span>
          </h3>
          <button
            type="button"
            onClick={() => applyInlineRosterFilter('student', 'ทั้งหมด')}
            className="text-xs font-medium med-text-accent hover:underline cursor-pointer whitespace-nowrap shrink-0"
          >
            กรองรายชื่อ นศพ. ทั้งหมด ({totalStudents} คน) →
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-stretch">
          {/* Total Students Card */}
          <div className="lg:col-span-4 rounded-xl med-hero-surface luxe-gloss-sheen text-white p-5 flex flex-col justify-between gap-4 relative overflow-hidden shadow-[0_14px_30px_-14px_var(--portal-shadow-tint)]">
            <div className="absolute inset-0 med-hex-grid opacity-55 pointer-events-none" aria-hidden="true" />

            <div className="space-y-2 relative z-10">
              <div className="text-xs font-medium med-text-accent-soft">
                นักศึกษาแพทย์ชั้นคลินิกทั้งหมด (ปี 4–6)
              </div>
              <div className="text-3xl sm:text-4xl font-bold tabular-nums">
                {totalStudents} <span className="text-base font-normal text-white/80">คน</span>
              </div>
              <div className="text-xs text-white/90 tabular-nums">
                กลุ่ม A: {groupTotals.A} คน · กลุ่ม B: {groupTotals.B} คน · กลุ่ม C: {groupTotals.C} คน
              </div>
            </div>

            <div className="space-y-2 pt-3 border-t border-white/15 relative z-10">
              <div className="h-2.5 w-full rounded-md bg-white/10 overflow-hidden flex">
                {studentByYear.map((yr) => (
                  <div
                    key={yr.year}
                    style={{ width: `${yr.pct}%` }}
                    className={
                      yr.year === '4'
                        ? 'bg-[var(--portal-cta-from)] transition-all duration-500'
                        : yr.year === '5'
                          ? 'bg-emerald-300 transition-all duration-500'
                          : 'bg-[#FBBF24] transition-all duration-500'
                    }
                    title={`${yr.title}: ${yr.count} คน (${yr.pct}%)`}
                  />
                ))}
              </div>
              <div className="flex items-center justify-between text-[11px] text-white/90 tabular-nums">
                <span>
                  {isAuthenticated
                    ? `มีรูปถ่ายประจำตัว ${studentsWithPhoto}/${totalStudents} คน`
                    : 'รายชื่อและรูปถ่าย นศพ. สงวนสิทธิ์ (PDPA)'}
                </span>
                <button
                  type="button"
                  onClick={() => applyInlineRosterFilter('student', 'ทั้งหมด')}
                  className="med-text-accent-soft hover:text-white hover:underline font-medium cursor-pointer"
                >
                  {isAuthenticated ? 'ดูรายชื่อ →' : 'เข้าสู่ระบบเพื่อดูรายชื่อ →'}
                </button>
              </div>
            </div>
          </div>

          {/* Per-Year Student Cards (Year 4, Year 5, Year 6) */}
          <div className="lg:col-span-8 grid grid-cols-1 sm:grid-cols-3 gap-4">
            {studentByYear.map((yr) => {
              const targetYearLabel =
                yr.year === '6' ? 'ชั้นปีที่ 6 (Extern)' : `ชั้นปีที่ ${yr.year}`;
              return (
                <div
                  key={yr.year}
                  className="rounded-xl border med-border-soft bg-white p-5 flex flex-col justify-between gap-4 clinical-surface-interactive"
                >
                  <div className="space-y-2">
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className={`font-semibold ${yr.accentText}`}>
                        {yr.title}
                      </span>
                      <span className="font-mono font-semibold text-slate-500 tabular-nums">
                        {yr.pct}%
                      </span>
                    </div>
                    <div className="text-2xl sm:text-3xl font-bold med-text-deep tabular-nums">
                      {yr.count} <span className="text-sm font-normal text-slate-500">คน</span>
                    </div>
                    <div className="text-xs text-slate-500">{yr.subtitle}</div>
                  </div>

                  <div className="space-y-2.5 pt-3 border-t med-soft-divider">
                    <div className="h-1.5 w-full rounded bg-slate-100 overflow-hidden">
                      <div
                        className={`h-full ${yr.barColor} transition-all duration-500`}
                        style={{ width: `${yr.pct}%` }}
                      />
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-600 tabular-nums">
                      <span>A: {yr.groupA} · B: {yr.groupB} · C: {yr.groupC}</span>
                      <button
                        type="button"
                        onClick={() =>
                          applyInlineRosterFilter('student', targetYearLabel)
                        }
                        className="inline-flex items-center gap-1 font-medium med-text-primary hover:underline cursor-pointer whitespace-nowrap"
                      >
                        <span>กรองดู</span>
                        <ArrowRight className="w-3 h-3" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Part 2: Intern, Preceptor, Resident Summary + Department Chart */}
      <div className="pt-6 border-t med-soft-divider space-y-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-semibold med-text-deep flex items-center gap-2">
            <Stethoscope className="w-4 h-4 med-text-accent" aria-hidden="true" />
            <span>
              สรุปยอดแพทย์ Intern · แพทย์พี่เลี้ยง · แพทย์ประจำบ้าน ({totalPersonnelCount} ท่าน)
            </span>
          </h3>
          <span className="text-xs text-slate-500">
            คลิกที่ชั้นปีเพื่อกรองรายชื่อและข้อมูลพื้นฐานด้านล่างทันที
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-3 gap-4">
            {personnelByCategory.map((cat) => {
              const Icon = cat.icon;
              return (
                <div
                  key={cat.id}
                  className="rounded-xl med-soft-panel p-4 sm:p-5 flex flex-col justify-between gap-4 clinical-surface-interactive"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-semibold med-text-primary">
                        {cat.title}
                      </span>
                      <Icon className="w-4 h-4 med-text-accent shrink-0" aria-hidden="true" />
                    </div>
                    <div className="text-2xl sm:text-3xl font-bold med-text-deep tabular-nums">
                      {cat.total}{' '}
                      <span className="text-xs font-normal text-slate-500">ท่าน</span>
                    </div>
                    <div className="text-[11px] text-slate-500 leading-snug">
                      {cat.subtitle}
                    </div>
                  </div>

                  <div className="space-y-1.5 pt-3 border-t med-soft-divider">
                    {cat.yearBreakdown.map((yb) => (
                      <button
                        key={yb.year}
                        type="button"
                        onClick={() => applyInlineRosterFilter(cat.id, yb.year)}
                        className="w-full flex items-center justify-between px-2.5 py-1.5 rounded-md bg-white border med-border-soft hover:border-[var(--portal-primary)] med-hover-soft text-xs transition-colors cursor-pointer tabular-nums"
                      >
                        <span className="text-slate-700 font-medium">{yb.year}</span>
                        <span className="font-semibold med-text-accent">
                          {yb.count} ท่าน →
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>

          <div className="lg:col-span-5 rounded-xl border med-border-soft bg-white p-4 sm:p-5 flex flex-col justify-between">
            <div className="flex items-center justify-between gap-2 mb-3">
              <div>
                <h4 className="text-xs font-semibold med-text-deep">
                  สัดส่วนแพทย์ผู้ปฏิบัติงานแยกตามกลุ่มงานคลินิก
                </h4>
                <p className="text-[11px] text-slate-500">
                  แพทย์ Intern · แพทย์พี่เลี้ยง · แพทย์ประจำบ้าน (ท่าน)
                </p>
              </div>
            </div>

            <div className="h-[220px] w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={deptChartData}
                  margin={{ top: 6, right: 8, left: -22, bottom: 8 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,107,82,0.12)" vertical={false} />
                  <XAxis
                    dataKey="department"
                    tick={{ fontSize: 10, fill: '#475569' }}
                    interval={0}
                    angle={-15}
                    textAnchor="end"
                    height={44}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 11, fill: '#64748B' }}
                  />
                  <Tooltip
                    contentStyle={{
                      fontSize: '12px',
                      borderRadius: '8px',
                      border: '1px solid var(--portal-soft-border)',
                    }}
                  />
                  <Legend wrapperStyle={{ fontSize: '11px' }} />
                  <Bar dataKey="Intern" stackId="a" fill="var(--portal-gold-mid)" />
                  <Bar dataKey="แพทย์พี่เลี้ยง" stackId="a" fill="var(--portal-deep)" />
                  <Bar
                    dataKey="แพทย์ประจำบ้าน"
                    stackId="a"
                    fill="var(--portal-primary)"
                    radius={[3, 3, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>
        </div>
      </div>

      {/* Part 3: Interactive Home Directory (Role Filter + Year Filter + Name Search) */}
      <div ref={rosterSectionRef} className="pt-6 border-t med-soft-divider space-y-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold med-text-deep">
              ค้นหาและแสดงรายชื่อบนหน้าหลัก (แยกตามบทบาท · รายชั้นปี · ค้นหาชื่อ)
            </h3>
            <p className="text-xs text-slate-500 mt-0.5 tabular-nums">
              พบทั้งหมด {filteredRoster.length} รายการ จากบุคลากรและนักศึกษาทั้งหมด{' '}
              {unifiedRoster.length} รายการ
            </p>
          </div>

          {/* Search Input + CSV Export */}
          <div className="flex flex-wrap items-center gap-2">
            <div className="relative flex-1 sm:w-72">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setShowAllRows(false);
                }}
                placeholder="ค้นหาชื่อ-สกุล รหัส เลข ว. หรือกลุ่มงาน..."
                aria-label="ค้นหาชื่อบุคลากรและนักศึกษาแพทย์บนหน้าหลัก"
                className="w-full pl-9 pr-8 py-2 text-xs sm:text-sm bg-white border med-border-soft rounded-lg text-slate-900 placeholder:text-slate-400 focus:border-[var(--portal-primary)]"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => setSearchQuery('')}
                  aria-label="ล้างคำค้นหา"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-700 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              )}
            </div>

            <button
              type="button"
              onClick={handleExportHomeRosterCsv}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium med-text-primary bg-white med-hover-soft border med-border-soft rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5 med-text-accent" aria-hidden="true" />
              <span>CSV</span>
            </button>
            {isAuthenticated && role === 'admin' && onOpenCsvImport && (
              <button
                type="button"
                onClick={() =>
                  onOpenCsvImport(
                    roleFilter === 'student' ? 'cohortStudents' : 'clinicalPersonnel'
                  )
                }
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold med-btn-primary rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                <span>นำเข้า CSV / ตัวอย่าง</span>
              </button>
            )}
          </div>
        </div>

        {/* Role & Year Filter Controls */}
        <div className="flex flex-col gap-2.5 med-bg-soft border med-soft-divider rounded-xl p-3.5">
          {/* Role Filter Row */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-slate-600 mr-1">บทบาท:</span>
            {ROLE_FILTER_TABS.map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => handleRoleFilterChange(tab.id)}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  roleFilter === tab.id
                    ? 'med-submenu-active'
                    : 'bg-white text-slate-600 border med-border-soft med-hover-text-primary'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          {/* Year Level Filter Row */}
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-xs font-semibold text-slate-600 mr-1">รายชั้นปี:</span>
            {yearOptions.map((yr) => (
              <button
                key={yr}
                type="button"
                onClick={() => setYearFilter(yr)}
                className={`px-2.5 py-1 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  yearFilter === yr
                    ? 'med-btn-primary border-transparent'
                    : 'bg-white text-slate-600 med-border-soft hover:border-[var(--portal-primary)]'
                }`}
              >
                {yr === 'ทั้งหมด' ? 'ทุกชั้นปี' : yr}
              </button>
            ))}

            {(roleFilter !== 'all' || yearFilter !== 'ทั้งหมด' || searchQuery) && (
              <button
                type="button"
                onClick={() => {
                  setRoleFilter('all');
                  setYearFilter('ทั้งหมด');
                  setSearchQuery('');
                  setShowAllRows(false);
                }}
                className="ml-auto text-xs font-medium text-rose-700 hover:underline cursor-pointer whitespace-nowrap"
              >
                ล้างตัวกรองทั้งหมด
              </button>
            )}
          </div>
        </div>

        {!isAuthenticated && roleFilter === 'all' && (
          <div className="px-4 py-2.5 rounded-lg bg-amber-50/80 border border-amber-200/80 text-xs text-amber-900 flex flex-wrap items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5">
              <Lock className="w-3.5 h-3.5 text-amber-700 shrink-0" aria-hidden="true" />
              <span>
                แสดงเฉพาะทำเนียบแพทย์ผู้สอน · Intern · แพทย์ประจำบ้าน (รายชื่อ รหัส รูปถ่ายนักศึกษาแพทย์ และเบอร์ติดต่อส่วนตัวสงวนสิทธิ์ตาม PDPA)
              </span>
            </span>
            <button
              type="button"
              onClick={() => onRequireLogin?.()}
              className="font-semibold med-text-primary hover:underline cursor-pointer whitespace-nowrap"
            >
              เข้าสู่ระบบเพื่อปลดล็อก →
            </button>
          </div>
        )}

        {/* Unified Directory Table */}
        <div className="border med-border-soft rounded-xl overflow-hidden bg-white">
          <div className="overflow-x-auto">
            {!isAuthenticated && roleFilter === 'student' ? (
              <div className="py-12 px-4 text-center space-y-3">
                <div className="w-11 h-11 rounded-xl med-soft-chip border flex items-center justify-center mx-auto">
                  <Lock className="w-5 h-5" aria-hidden="true" />
                </div>
                <div className="text-sm font-semibold med-text-deep">
                  รายชื่อ รหัสนักศึกษา และรูปถ่ายนักศึกษาแพทย์สงวนสิทธิ์เฉพาะสมาชิก (PDPA)
                </div>
                <p className="text-xs text-slate-600 max-w-md mx-auto leading-relaxed">
                  กรุณาเข้าสู่ระบบเพื่อดูรายชื่อนักศึกษาแพทย์แยกตามชั้นปี ข้อมูลอาจารย์ที่ปรึกษา และส่งออกข้อมูล CSV
                </p>
                <button
                  type="button"
                  onClick={() => onRequireLogin?.()}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold med-btn-primary rounded-lg transition-colors cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5 med-text-accent-soft" aria-hidden="true" />
                  <span>เข้าสู่ระบบเพื่อดูรายชื่อนักศึกษาแพทย์</span>
                </button>
              </div>
            ) : visibleRows.length === 0 ? (
              <div className="py-12 px-4 text-center space-y-2">
                <div className="text-sm font-medium text-slate-700">
                  ไม่พบรายชื่อที่ตรงกับเงื่อนไขการค้นหา
                </div>
                <p className="text-xs text-slate-500">
                  ลองปรับตัวกรองบทบาท ชั้นปี หรือล้างคำค้นหาเพื่อดูรายชื่อทั้งหมด
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setRoleFilter('all');
                    setYearFilter('ทั้งหมด');
                    setSearchQuery('');
                  }}
                  className="mt-2 inline-flex items-center px-3.5 py-1.5 text-xs font-semibold med-btn-primary rounded-lg cursor-pointer"
                >
                  แสดงรายชื่อทั้งหมด
                </button>
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs sm:text-sm">
                <thead>
                  <tr className="med-bg-soft border-b med-soft-divider text-xs font-medium med-text-primary">
                    <th className="py-2.5 px-4">รหัส / เลข ว.</th>
                    <th className="py-2.5 px-4">ชื่อ-สกุล</th>
                    <th className="py-2.5 px-4">บทบาท / ชั้นปี</th>
                    <th className="py-2.5 px-4">กลุ่มงาน / วอร์ด / ที่ปรึกษา</th>
                    <th className="py-2.5 px-4">เบอร์ติดต่อ / สถานะ</th>
                  </tr>
                </thead>
                <tbody className="divide-y med-soft-divider">
                  {visibleRows.map((item) => (
                    <tr
                      key={item.key}
                      onClick={() => setSelectedPerson(item)}
                      className="med-hover-soft transition-colors cursor-pointer"
                    >
                      <td className="py-2.5 px-4 font-mono text-xs text-slate-600 tabular-nums whitespace-nowrap">
                        <div>{item.code}</div>
                        {item.subCode && (
                          <div className="med-text-accent">{item.subCode}</div>
                        )}
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-2.5">
                          <StudentAvatar
                            photoUrl={item.photoUrl}
                            studentId={item.studentId}
                            studentName={item.fullName}
                            studentPhotos={studentPhotos}
                            size="sm"
                          />
                          <div className="min-w-0">
                            <div className="font-medium text-slate-900">
                              {item.fullName}
                            </div>
                            <div className="text-[11px] text-slate-500 line-clamp-1">
                              {item.note ?? item.institutionOrBoard}
                            </div>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-4 text-xs whitespace-nowrap">
                        <div className="font-semibold med-text-primary">
                          {item.roleLabel}
                        </div>
                        <div className="text-slate-600 tabular-nums">{item.yearTag}</div>
                      </td>
                      <td className="py-2.5 px-4 text-xs">
                        <div className="text-slate-800 font-medium">
                          {item.departmentOrGroup}
                        </div>
                        <div className="text-slate-500">{item.locationOrAdvisor}</div>
                      </td>
                      <td className="py-2.5 px-4 text-xs tabular-nums">
                        <div className="text-slate-700">{item.contactInfo}</div>
                        <div
                          className={`font-medium ${
                            item.status === 'ลาศึกษาต่อ/ประชุม'
                              ? 'text-amber-700'
                              : 'med-text-accent'
                          }`}
                        >
                          {item.status}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>

          <div className="px-4 py-3 med-bg-soft border-t med-soft-divider flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
            <span className="tabular-nums">
              กำลังแสดง {visibleRows.length} จาก {filteredRoster.length} รายการ (คลิกที่รายชื่อเพื่อดูข้อมูลพื้นฐาน)
            </span>
            <div className="flex flex-wrap items-center gap-3">
              {filteredRoster.length > 8 && (
                <button
                  type="button"
                  onClick={() => setShowAllRows((prev) => !prev)}
                  className="font-semibold med-text-accent med-hover-text-deep cursor-pointer"
                >
                  {showAllRows
                    ? 'ย่อเหลือ 8 รายการแรก'
                    : `แสดงทั้งหมด (${filteredRoster.length} รายการ)`}
                </button>
              )}
              <button
                type="button"
                onClick={() =>
                  onOpenPersonnelDirectory(
                    roleFilter === 'all' ? 'student' : roleFilter,
                    yearFilter
                  )
                }
                className="inline-flex items-center gap-1 font-semibold med-text-primary hover:underline cursor-pointer"
              >
                <span>เปิดหน้าต่างทำเนียบเต็ม</span>
                <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Quick Inline Profile Modal when clicking a row */}
      {selectedPerson && (
        <div
          className="fixed inset-0 z-50 luxe-modal-backdrop flex items-center justify-center p-4"
          onClick={() => setSelectedPerson(null)}
        >
          <div
            className="bg-white rounded-2xl border med-border-soft shadow-2xl max-w-md w-full p-6 space-y-4 animate-med-fade-up"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-start justify-between gap-4 pb-4 border-b med-soft-divider">
              <div className="flex items-center gap-3.5">
                <StudentAvatar
                  photoUrl={selectedPerson.photoUrl}
                  studentId={selectedPerson.studentId}
                  studentName={selectedPerson.fullName}
                  studentPhotos={studentPhotos}
                  size="2xl"
                />
                <div>
                  <div className="text-xs font-semibold med-text-accent">
                    {selectedPerson.roleLabel} · {selectedPerson.yearTag}
                  </div>
                  <h4 className="text-base font-bold med-text-deep">
                    {selectedPerson.fullName}
                  </h4>
                  <div className="text-xs font-mono text-slate-500 tabular-nums">
                    {selectedPerson.code}
                    {selectedPerson.subCode ? ` · ${selectedPerson.subCode}` : ''}
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedPerson(null)}
                aria-label="ปิดข้อมูลพื้นฐาน"
                className="p-1.5 text-slate-400 hover:text-slate-700 rounded-lg cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <dl className="grid grid-cols-1 gap-2.5 text-xs">
              <div className="flex justify-between gap-3 py-1 border-b border-slate-100">
                <dt className="text-slate-500">กลุ่มงาน / กลุ่มเรียน</dt>
                <dd className="font-medium text-slate-900 text-right">
                  {selectedPerson.departmentOrGroup}
                </dd>
              </div>
              <div className="flex justify-between gap-3 py-1 border-b border-slate-100">
                <dt className="text-slate-500">หอผู้ป่วย / ที่ปรึกษา</dt>
                <dd className="font-medium text-slate-900 text-right">
                  {selectedPerson.locationOrAdvisor}
                </dd>
              </div>
              <div className="flex justify-between gap-3 py-1 border-b border-slate-100">
                <dt className="text-slate-500">สถาบัน / วุฒิบัตร</dt>
                <dd className="font-medium text-slate-900 text-right">
                  {selectedPerson.institutionOrBoard}
                </dd>
              </div>
              <div className="flex justify-between gap-3 py-1 border-b border-slate-100">
                <dt className="text-slate-500">ช่องทางติดต่อ</dt>
                <dd className="font-medium text-slate-900 text-right tabular-nums">
                  {selectedPerson.contactInfo}
                </dd>
              </div>
              <div className="flex justify-between gap-3 py-1">
                <dt className="text-slate-500">สถานะปัจจุบัน</dt>
                <dd className="font-semibold med-text-accent text-right">
                  {selectedPerson.status}
                </dd>
              </div>
              {selectedPerson.note && (
                <div className="pt-2 text-slate-600 med-soft-panel rounded-lg p-3">
                  {selectedPerson.note}
                </div>
              )}
            </dl>
          </div>
        </div>
      )}
    </section>
  );
}
