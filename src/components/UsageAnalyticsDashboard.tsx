import { useMemo, useState } from 'react';
import {
  Activity,
  BarChart3,
  Calendar,
  Clock,
  Download,
  TrendingUp,
  Users,
} from 'lucide-react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Legend,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { PortalUsageEvent, UserRole } from '../types/medicalSchool';
import {
  aggregateDailyUsageForMonth,
  aggregateHourlyUsageForDate,
  aggregateMonthlyUsage,
  aggregateYearlyUsage,
  exportUsageAnalyticsCsv,
  getBangkokParts,
  isClinicalActionEvent,
  ROLE_THAI_LABELS,
  THAI_MONTH_SHORT,
} from '../utils/usageAnalytics';

interface UsageAnalyticsDashboardProps {
  isAuthenticated?: boolean;
  usageEvents: PortalUsageEvent[];
  onNotify?: (msg: string) => void;
  onRequireLogin?: () => void;
}

type TimeGranularity = 'yearly' | 'monthly' | 'daily';
type DailyDisplayMode = 'days_in_month' | 'hourly_of_day';
type RoleFilter = 'all' | UserRole;

function formatThaiDateLabel(dateKey: string): string {
  const [y, m, d] = dateKey.split('-').map(Number);
  if (!y || !m || !d) return dateKey;
  return `${d} ${THAI_MONTH_SHORT[m - 1] ?? ''} ${y + 543}`;
}

function formatThaiTime(isoTimestamp: string): string {
  try {
    return new Intl.DateTimeFormat('th-TH', {
      timeZone: 'Asia/Bangkok',
      day: '2-digit',
      month: 'short',
      year: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(isoTimestamp));
  } catch {
    return isoTimestamp.slice(0, 16);
  }
}

export function UsageAnalyticsDashboard({
  isAuthenticated = true,
  usageEvents,
  onNotify,
  onRequireLogin,
}: UsageAnalyticsDashboardProps) {
  const nowParts = useMemo(() => getBangkokParts(), []);
  const yesterdayParts = useMemo(
    () => getBangkokParts(Date.now() - 86_400_000),
    []
  );

  const [granularity, setGranularity] = useState<TimeGranularity>('monthly');
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [selectedYearBe, setSelectedYearBe] = useState<number>(nowParts.yearBe);
  const [selectedMonthKey, setSelectedMonthKey] = useState<string>(nowParts.monthKey);
  const [selectedDateKey, setSelectedDateKey] = useState<string>(nowParts.dateKey);
  const [dailyMode, setDailyMode] = useState<DailyDisplayMode>('days_in_month');

  const availableYears = useMemo(() => {
    const set = new Set<number>([nowParts.yearBe]);
    for (const ev of usageEvents) set.add(ev.yearBe);
    return Array.from(set).sort((a, b) => b - a);
  }, [usageEvents, nowParts.yearBe]);

  const availableMonths = useMemo(() => {
    const set = new Set<string>([nowParts.monthKey]);
    for (const ev of usageEvents) set.add(ev.monthKey);
    return Array.from(set).sort((a, b) => b.localeCompare(a)).slice(0, 18);
  }, [usageEvents, nowParts.monthKey]);

  const roleFilteredEvents = useMemo(() => {
    if (roleFilter === 'all') return usageEvents;
    return usageEvents.filter((ev) => ev.role === roleFilter);
  }, [usageEvents, roleFilter]);

  const periodEvents = useMemo(() => {
    if (granularity === 'yearly') {
      return roleFilteredEvents;
    }
    if (granularity === 'monthly') {
      return roleFilteredEvents.filter((ev) => ev.yearBe === selectedYearBe);
    }
    if (dailyMode === 'days_in_month') {
      return roleFilteredEvents.filter((ev) => ev.monthKey === selectedMonthKey);
    }
    return roleFilteredEvents.filter((ev) => ev.dateKey === selectedDateKey);
  }, [
    roleFilteredEvents,
    granularity,
    selectedYearBe,
    dailyMode,
    selectedMonthKey,
    selectedDateKey,
  ]);

  const yearlyData = useMemo(
    () => aggregateYearlyUsage(roleFilteredEvents),
    [roleFilteredEvents]
  );

  const monthlyData = useMemo(
    () => aggregateMonthlyUsage(roleFilteredEvents, selectedYearBe),
    [roleFilteredEvents, selectedYearBe]
  );

  const dailyMonthData = useMemo(
    () => aggregateDailyUsageForMonth(roleFilteredEvents, selectedMonthKey),
    [roleFilteredEvents, selectedMonthKey]
  );

  const hourlyDayData = useMemo(
    () => aggregateHourlyUsageForDate(roleFilteredEvents, selectedDateKey),
    [roleFilteredEvents, selectedDateKey]
  );

  const kpiStats = useMemo(() => {
    const totalCount = periodEvents.length;
    const uniqueUsers = new Set(periodEvents.map((e) => e.actorUsername)).size;
    const clinicalCount = periodEvents.filter(isClinicalActionEvent).length;

    let peakLabel = '—';
    let peakCount = 0;

    if (granularity === 'yearly') {
      const top = [...yearlyData].sort((a, b) => b.total - a.total)[0];
      if (top && top.total > 0) {
        peakLabel = top.label;
        peakCount = top.total;
      }
    } else if (granularity === 'monthly') {
      const top = [...monthlyData].sort((a, b) => b.total - a.total)[0];
      if (top && top.total > 0) {
        peakLabel = `${top.label} ${selectedYearBe}`;
        peakCount = top.total;
      }
    } else if (dailyMode === 'days_in_month') {
      const top = [...dailyMonthData].sort((a, b) => b.total - a.total)[0];
      if (top && top.total > 0) {
        peakLabel = formatThaiDateLabel(top.dateKey);
        peakCount = top.total;
      }
    } else {
      const top = [...hourlyDayData].sort((a, b) => b.total - a.total)[0];
      if (top && top.total > 0) {
        peakLabel = `${top.hourLabel} น.`;
        peakCount = top.total;
      }
    }

    const yoyDelta = (() => {
      if (yearlyData.length < 2) return null;
      const latest = yearlyData[yearlyData.length - 1];
      const prev = yearlyData[yearlyData.length - 2];
      if (!prev || prev.total === 0) return null;
      return Math.round(((latest.total - prev.total) / prev.total) * 100);
    })();

    return {
      totalCount,
      uniqueUsers,
      clinicalCount,
      peakLabel,
      peakCount,
      yoyDelta,
    };
  }, [
    periodEvents,
    granularity,
    yearlyData,
    monthlyData,
    dailyMode,
    dailyMonthData,
    hourlyDayData,
    selectedYearBe,
  ]);

  const moduleBreakdown = useMemo(() => {
    const counts = new Map<string, { label: string; count: number }>();
    for (const ev of periodEvents) {
      const existing = counts.get(ev.moduleId);
      if (existing) existing.count += 1;
      else counts.set(ev.moduleId, { label: ev.moduleLabel, count: 1 });
    }
    const total = periodEvents.length || 1;
    return Array.from(counts.entries())
      .map(([id, item]) => ({
        id,
        label: item.label,
        count: item.count,
        pct: Math.round((item.count / total) * 100),
      }))
      .sort((a, b) => b.count - a.count);
  }, [periodEvents]);

  const recentEvents = useMemo(
    () => periodEvents.slice(0, 8),
    [periodEvents]
  );

  const periodTitle = useMemo(() => {
    if (granularity === 'yearly') {
      return `ภาพรวมสถิติการเข้าใช้งานรายปี (${availableYears[availableYears.length - 1] ?? nowParts.yearBe}–${availableYears[0] ?? nowParts.yearBe})`;
    }
    if (granularity === 'monthly') {
      return `สถิติการเข้าใช้งานรายเดือน ประจำปี พ.ศ. ${selectedYearBe}`;
    }
    if (dailyMode === 'days_in_month') {
      const [y, m] = selectedMonthKey.split('-').map(Number);
      const monthName = y && m ? `${THAI_MONTH_SHORT[m - 1]} ${y + 543}` : selectedMonthKey;
      return `สถิติการเข้าใช้งานรายวัน ประจำเดือน ${monthName}`;
    }
    return `สถิติการเข้าใช้งานรายชั่วโมง วันที่ ${formatThaiDateLabel(selectedDateKey)}`;
  }, [
    granularity,
    availableYears,
    nowParts.yearBe,
    selectedYearBe,
    dailyMode,
    selectedMonthKey,
    selectedDateKey,
  ]);

  return (
    <section className="clinical-surface rounded-2xl p-6 sm:p-7 space-y-6 animate-med-fade-up-delay-1">
      {/* Header & Primary Controls */}
      <div className="flex flex-col xl:flex-row xl:items-end justify-between gap-4 pb-5 border-b med-soft-divider">
        <div>
          <div className="text-xs font-semibold med-text-accent">
            แดชบอร์ดวิเคราะห์การเข้าใช้งานพอร์ทัล (Portal Usage Analytics)
          </div>
          <h2 className="font-serif text-xl sm:text-2xl font-bold med-text-deep mt-1">
            สถิติการเข้าใช้งานระบบแบบรอบปี · รอบเดือน · รอบวัน
          </h2>
          <p className="text-sm text-slate-600 mt-1">
            ติดตามแนวโน้มการเข้าสู่ระบบและบันทึกกิจกรรมทางคลินิกแบบเรียลไทม์ แยกตามช่วงเวลาและบทบาทผู้ใช้งาน
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          {/* Granularity Segmented Switch */}
          <div
            className="inline-flex items-center p-1 med-submenu-rail rounded-lg"
            role="tablist"
            aria-label="เลือกรอบเวลาสถิติการเข้าใช้งาน"
          >
            {(
              [
                { id: 'yearly', label: 'รอบปี' },
                { id: 'monthly', label: 'รอบเดือน' },
                { id: 'daily', label: 'รอบวัน' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={granularity === tab.id}
                onClick={() => setGranularity(tab.id)}
                className={`px-3.5 py-1.5 min-h-[36px] text-xs font-semibold rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  granularity === tab.id
                    ? 'med-submenu-active'
                    : 'text-slate-600 med-hover-text-primary'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() => {
              if (!isAuthenticated) {
                onRequireLogin?.();
                return;
              }
              exportUsageAnalyticsCsv(
                periodEvents,
                `surin-mec-usage-${granularity}`
              );
              onNotify?.(`ส่งออกสถิติการเข้าใช้งาน (${periodEvents.length} รายการ) เป็น CSV แล้ว`);
            }}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 min-h-[38px] text-xs font-semibold med-text-primary bg-white med-hover-soft border med-border-soft rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5 med-text-accent" aria-hidden="true" />
            <span>ส่งออก CSV</span>
          </button>
        </div>
      </div>

      {/* Filter Bar: Role Filter + Period Selector */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 med-soft-panel rounded-xl p-3.5">
        {/* Role Filter */}
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="text-xs font-medium text-slate-600 mr-1">บทบาท:</span>
          {(
            [
              { id: 'all', label: 'ทุกบทบาท' },
              { id: 'student', label: 'นักศึกษาแพทย์' },
              { id: 'faculty', label: 'อาจารย์แพทย์' },
              { id: 'course_officer', label: 'นักวิชาการ' },
              { id: 'admin', label: 'แอดมิน' },
            ] as const
          ).map((r) => (
            <button
              key={r.id}
              type="button"
              onClick={() => setRoleFilter(r.id)}
              className={`px-2.5 py-1.5 text-xs font-medium rounded-md border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                roleFilter === r.id
                  ? 'med-submenu-active border-transparent'
                  : 'bg-white text-slate-600 med-border-soft hover:border-[var(--portal-surface-hover-border)]'
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>

        {/* Context-Sensitive Timeframe Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {granularity === 'yearly' && (
            <div className="text-xs text-slate-600 tabular-nums">
              เปรียบเทียบข้อมูลสะสม {yearlyData.length} ปีการศึกษา
              {kpiStats.yoyDelta !== null && (
                <span className="ml-2 font-semibold med-text-accent">
                  ({kpiStats.yoyDelta >= 0 ? '+' : ''}
                  {kpiStats.yoyDelta}% เทียบปีก่อนหน้า)
                </span>
              )}
            </div>
          )}

          {granularity === 'monthly' && (
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-medium text-slate-600">เลือกปี พ.ศ.:</span>
              {availableYears.map((yr) => (
                <button
                  key={yr}
                  type="button"
                  onClick={() => setSelectedYearBe(yr)}
                  className={`px-3 py-1 text-xs font-semibold rounded-md border transition-colors cursor-pointer tabular-nums whitespace-nowrap shrink-0 ${
                    selectedYearBe === yr
                      ? 'med-bg-primary med-border-primary text-white'
                      : 'bg-white text-slate-700 med-border-soft hover:border-[var(--portal-surface-hover-border)]'
                  }`}
                >
                  {yr}
                </button>
              ))}
            </div>
          )}

          {granularity === 'daily' && (
            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center p-0.5 bg-white border med-border-soft rounded-md">
                <button
                  type="button"
                  onClick={() => setDailyMode('days_in_month')}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                    dailyMode === 'days_in_month'
                      ? 'med-bg-primary text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  รายวันในเดือน
                </button>
                <button
                  type="button"
                  onClick={() => setDailyMode('hourly_of_day')}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer whitespace-nowrap ${
                    dailyMode === 'hourly_of_day'
                      ? 'med-bg-primary text-white'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  รายชั่วโมง (24 ชม.)
                </button>
              </div>

              {dailyMode === 'days_in_month' ? (
                <select
                  aria-label="เลือกเดือนที่ต้องการดูสถิติรายวัน"
                  value={selectedMonthKey}
                  onChange={(e) => setSelectedMonthKey(e.target.value)}
                  className="px-2.5 py-1.5 text-xs font-medium bg-white border med-border-soft rounded-md text-slate-800 cursor-pointer"
                >
                  {availableMonths.map((mk) => {
                    const [y, m] = mk.split('-').map(Number);
                    return (
                      <option key={mk} value={mk}>
                        {THAI_MONTH_SHORT[(m || 1) - 1]} พ.ศ. {(y || 2026) + 543}
                      </option>
                    );
                  })}
                </select>
              ) : (
                <div className="flex flex-wrap items-center gap-1.5">
                  <button
                    type="button"
                    onClick={() => setSelectedDateKey(nowParts.dateKey)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md border cursor-pointer whitespace-nowrap ${
                      selectedDateKey === nowParts.dateKey
                        ? 'med-bg-primary med-border-primary text-white'
                        : 'bg-white text-slate-700 med-border-soft med-hover-soft'
                    }`}
                  >
                    วันนี้
                  </button>
                  <button
                    type="button"
                    onClick={() => setSelectedDateKey(yesterdayParts.dateKey)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md border cursor-pointer whitespace-nowrap ${
                      selectedDateKey === yesterdayParts.dateKey
                        ? 'med-bg-primary med-border-primary text-white'
                        : 'bg-white text-slate-700 med-border-soft med-hover-soft'
                    }`}
                  >
                    เมื่อวาน
                  </button>
                  <input
                    type="date"
                    aria-label="เลือกวันที่เพื่อดูสถิติรายชั่วโมง"
                    value={selectedDateKey}
                    max={nowParts.dateKey}
                    onChange={(e) => {
                      if (e.target.value) setSelectedDateKey(e.target.value);
                    }}
                    className="px-2 py-1 text-xs font-mono bg-white border med-border-soft rounded-md text-slate-800"
                  />
                </div>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 4-Column Tabular KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-xl border med-border-soft bg-white p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>จำนวนการเข้าใช้งานรวม</span>
            <Activity className="w-4 h-4 med-text-accent" aria-hidden="true" />
          </div>
          <div className="text-2xl font-bold med-text-deep tabular-nums">
            {kpiStats.totalCount.toLocaleString('th-TH')}{' '}
            <span className="text-xs font-normal text-slate-500">ครั้ง</span>
          </div>
          <div className="text-[11px] text-slate-500">
            {granularity === 'yearly'
              ? 'สะสมทุกปีในระบบ'
              : granularity === 'monthly'
                ? `ตลอดปี พ.ศ. ${selectedYearBe}`
                : dailyMode === 'days_in_month'
                  ? 'ตลอดเดือนที่เลือก'
                  : formatThaiDateLabel(selectedDateKey)}
          </div>
        </div>

        <div className="rounded-xl border med-border-soft bg-white p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>ผู้ใช้งานที่มีความเคลื่อนไหว</span>
            <Users className="w-4 h-4 med-text-primary" aria-hidden="true" />
          </div>
          <div className="text-2xl font-bold med-text-primary tabular-nums">
            {kpiStats.uniqueUsers.toLocaleString('th-TH')}{' '}
            <span className="text-xs font-normal text-slate-500">บัญชี</span>
          </div>
          <div className="text-[11px] text-slate-500">
            นศพ. · อาจารย์แพทย์ · นักวิชาการ · แอดมิน
          </div>
        </div>

        <div className="rounded-xl border med-border-soft bg-white p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>กิจกรรมทางคลินิกและวิชาการ</span>
            <TrendingUp className="w-4 h-4 med-text-accent" aria-hidden="true" />
          </div>
          <div className="text-2xl font-bold med-text-accent tabular-nums">
            {kpiStats.clinicalCount.toLocaleString('th-TH')}{' '}
            <span className="text-xs font-normal text-slate-500">รายการ</span>
          </div>
          <div className="text-[11px] text-slate-500 tabular-nums">
            {kpiStats.totalCount > 0
              ? `คิดเป็น ${Math.round((kpiStats.clinicalCount / kpiStats.totalCount) * 100)}% ของการใช้งานทั้งหมด`
              : 'E-Logbook · เวร QR · OSCE · คลังความรู้'}
          </div>
        </div>

        <div className="rounded-xl border med-border-soft bg-white p-4 space-y-1">
          <div className="flex items-center justify-between text-xs text-slate-500">
            <span>ช่วงที่มีการใช้งานสูงสุด</span>
            {granularity === 'daily' && dailyMode === 'hourly_of_day' ? (
              <Clock className="w-4 h-4 text-amber-600" aria-hidden="true" />
            ) : (
              <Calendar className="w-4 h-4 text-amber-600" aria-hidden="true" />
            )}
          </div>
          <div className="text-lg sm:text-xl font-bold med-text-deep truncate tabular-nums">
            {kpiStats.peakLabel}
          </div>
          <div className="text-[11px] text-slate-500 tabular-nums">
            {kpiStats.peakCount > 0
              ? `สูงสุด ${kpiStats.peakCount.toLocaleString('th-TH')} ครั้งในช่วงนี้`
              : 'ยังไม่มีข้อมูลในช่วงที่เลือก'}
          </div>
        </div>
      </div>

      {/* Main Chart Viewport */}
      <div className="rounded-xl border med-border-soft bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 med-text-primary" aria-hidden="true" />
            <h3 className="text-sm font-semibold med-text-deep">{periodTitle}</h3>
          </div>
          {granularity === 'daily' && dailyMode === 'days_in_month' && (
            <span className="text-xs text-slate-500">
              สลับเป็น &ldquo;รายชั่วโมง (24 ชม.)&rdquo; เพื่อดูความหนาแน่นตามช่วงเวลาในวันนั้น
            </span>
          )}
        </div>

        <div className="h-[290px] w-full">
          {granularity === 'yearly' && (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={yearlyData}
                margin={{ top: 10, right: 16, left: -10, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,107,82,0.12)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#334155' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip
                  contentStyle={{
                    fontSize: '12px',
                    borderRadius: '10px',
                    border: '1px solid var(--portal-soft-border)',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  dataKey="student"
                  name="นักศึกษาแพทย์"
                  stackId="role"
                  fill="var(--portal-primary)"
                  radius={[0, 0, 0, 0]}
                />
                <Bar
                  dataKey="faculty"
                  name="อาจารย์แพทย์"
                  stackId="role"
                  fill="var(--portal-accent)"
                  radius={[0, 0, 0, 0]}
                />
                <Bar
                  dataKey="officerAdmin"
                  name="นักวิชาการและแอดมิน"
                  stackId="role"
                  fill="var(--portal-gold-mid)"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}

          {granularity === 'monthly' && (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={monthlyData}
                margin={{ top: 10, right: 16, left: -10, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,107,82,0.12)" vertical={false} />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#334155' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip
                  contentStyle={{
                    fontSize: '12px',
                    borderRadius: '10px',
                    border: '1px solid var(--portal-soft-border)',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  dataKey="sessionsAndNav"
                  name="การเข้าสู่ระบบและเปิดดูข้อมูล"
                  stackId="m"
                  fill="var(--portal-gold-mid)"
                  radius={[0, 0, 0, 0]}
                />
                <Bar
                  dataKey="clinicalActions"
                  name="บันทึกกิจกรรมคลินิก (Logbook / เวร / OSCE)"
                  stackId="m"
                  fill="var(--portal-primary)"
                  radius={[4, 4, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}

          {granularity === 'daily' && dailyMode === 'days_in_month' && (
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={dailyMonthData}
                margin={{ top: 10, right: 12, left: -12, bottom: 4 }}
              >
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,107,82,0.12)" vertical={false} />
                <XAxis dataKey="dayLabel" tick={{ fontSize: 11, fill: '#334155' }} />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip
                  labelFormatter={(day) => `วันที่ ${day} (${selectedMonthKey})`}
                  contentStyle={{
                    fontSize: '12px',
                    borderRadius: '10px',
                    border: '1px solid var(--portal-soft-border)',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Bar
                  dataKey="sessionsAndNav"
                  name="เข้าสู่ระบบ / เปิดใช้งาน"
                  stackId="d"
                  fill="var(--portal-gold-mid)"
                />
                <Bar
                  dataKey="clinicalActions"
                  name="บันทึกกิจกรรมคลินิก"
                  stackId="d"
                  fill="var(--portal-primary)"
                  radius={[3, 3, 0, 0]}
                />
              </BarChart>
            </ResponsiveContainer>
          )}

          {granularity === 'daily' && dailyMode === 'hourly_of_day' && (
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart
                data={hourlyDayData}
                margin={{ top: 10, right: 16, left: -12, bottom: 4 }}
              >
                <defs>
                  <linearGradient id="hourlyTotalGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--portal-gold-mid)" stopOpacity={0.38} />
                    <stop offset="95%" stopColor="var(--portal-gold-mid)" stopOpacity={0.04} />
                  </linearGradient>
                  <linearGradient id="hourlyClinicalGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="var(--portal-primary)" stopOpacity={0.35} />
                    <stop offset="95%" stopColor="var(--portal-primary)" stopOpacity={0.04} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="rgba(0,107,82,0.12)" vertical={false} />
                <XAxis
                  dataKey="hourLabel"
                  tick={{ fontSize: 10, fill: '#475569' }}
                  interval={2}
                />
                <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: '#64748B' }} />
                <Tooltip
                  contentStyle={{
                    fontSize: '12px',
                    borderRadius: '10px',
                    border: '1px solid var(--portal-soft-border)',
                  }}
                />
                <Legend wrapperStyle={{ fontSize: '12px' }} />
                <Area
                  type="monotone"
                  dataKey="total"
                  name="การใช้งานทั้งหมด"
                  stroke="var(--portal-gold-mid)"
                  strokeWidth={2}
                  fill="url(#hourlyTotalGrad)"
                />
                <Area
                  type="monotone"
                  dataKey="clinicalActions"
                  name="บันทึกกิจกรรมคลินิก"
                  stroke="var(--portal-primary)"
                  strokeWidth={2}
                  fill="url(#hourlyClinicalGrad)"
                />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Module Breakdown & Live Recent Activity Table */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Module Breakdown */}
        <div className="lg:col-span-5 rounded-xl border med-border-soft bg-white p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-semibold med-text-deep">
              สัดส่วนการใช้งานแยกตามหมวดเมนู
            </h3>
            <span className="text-xs text-slate-500 tabular-nums">
              {periodEvents.length.toLocaleString('th-TH')} ครั้ง
            </span>
          </div>

          {moduleBreakdown.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500">
              ไม่มีข้อมูลการใช้งานในช่วงเวลาและบทบาทที่เลือก
            </div>
          ) : (
            <div className="space-y-3">
              {moduleBreakdown.map((item) => (
                <div key={item.id} className="space-y-1">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-800">{item.label}</span>
                    <span className="font-mono text-slate-600 tabular-nums">
                      {item.count.toLocaleString('th-TH')} ({item.pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded med-bg-soft overflow-hidden">
                    <div
                      className="h-full bg-gradient-to-r from-[var(--portal-primary)] to-[var(--portal-gold-mid)] transition-all duration-300"
                      style={{ width: `${Math.max(4, item.pct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Right: Recent Activity Log Table */}
        <div className="lg:col-span-7 rounded-xl border med-border-soft bg-white overflow-hidden">
          <div className="px-5 py-4 border-b med-soft-divider flex items-center justify-between">
            <h3 className="text-sm font-semibold med-text-deep">
              บันทึกการเข้าใช้งานล่าสุดในช่วงเวลาที่เลือก
            </h3>
            <span className="text-xs text-slate-500 tabular-nums">
              แสดง {recentEvents.length} รายการล่าสุด
            </span>
          </div>

          <div className="overflow-x-auto">
            {recentEvents.length === 0 ? (
              <div className="py-10 text-center text-xs text-slate-500">
                ไม่พบบันทึกกิจกรรมในช่วงเวลาที่เลือก ลองเปลี่ยนรอบเวลาหรือล้างตัวกรองบทบาท
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="med-bg-soft border-b med-soft-divider text-slate-600">
                    <th className="py-2.5 px-4 font-medium">วัน-เวลา</th>
                    <th className="py-2.5 px-4 font-medium">ผู้ใช้งาน</th>
                    <th className="py-2.5 px-4 font-medium">หมวดเมนู</th>
                    <th className="py-2.5 px-4 font-medium">กิจกรรม</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {recentEvents.map((ev) => (
                    <tr key={ev.id} className="med-hover-soft transition-colors">
                      <td className="py-2.5 px-4 font-mono text-[11px] text-slate-500 whitespace-nowrap tabular-nums">
                        {formatThaiTime(ev.isoTimestamp)}
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="font-medium text-slate-900">
                          {isAuthenticated ? ev.actorName : `${ROLE_THAI_LABELS[ev.role]} (สงวนนาม PDPA)`}
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {ROLE_THAI_LABELS[ev.role]}
                        </div>
                      </td>
                      <td className="py-2.5 px-4 med-text-primary font-medium whitespace-nowrap">
                        {ev.moduleLabel}
                      </td>
                      <td className="py-2.5 px-4 text-slate-700">{ev.actionLabel}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
