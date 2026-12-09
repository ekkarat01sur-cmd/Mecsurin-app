import {
  ActiveTab,
  PortalUsageCategory,
  PortalUsageEvent,
  UserRole,
} from '../types/medicalSchool';

export const THAI_MONTH_SHORT = [
  'ม.ค.',
  'ก.พ.',
  'มี.ค.',
  'เม.ย.',
  'พ.ค.',
  'มิ.ย.',
  'ก.ค.',
  'ส.ค.',
  'ก.ย.',
  'ต.ค.',
  'พ.ย.',
  'ธ.ค.',
] as const;

export const ROLE_THAI_LABELS: Record<UserRole, string> = {
  student: 'นักศึกษาแพทย์',
  faculty: 'อาจารย์แพทย์',
  course_officer: 'นักวิชาการรายวิชา',
  admin: 'แอดมิน / ประธานฯ',
};

export const MODULE_THAI_LABELS: Record<ActiveTab | 'auth' | 'admin', string> = {
  overview: 'หน้าหลักและภาพรวม',
  curriculum: 'หลักสูตรและตารางเวร',
  logbook: 'E-Logbook',
  assessment: 'ประเมินผล OSCE / EPA',
  library: 'คลังความรู้และวิจัย',
  custom_page: 'หน้าเชื่อมโยงภายนอก',
  auth: 'ระบบยืนยันตัวตน',
  admin: 'ระบบหลังบ้าน (Admin)',
};

export function getBangkokParts(dateInput: Date | number = Date.now()): {
  isoTimestamp: string;
  dateKey: string;
  monthKey: string;
  yearCe: number;
  yearBe: number;
  monthIndex: number;
  dayOfMonth: number;
  hour: number;
} {
  const date = typeof dateInput === 'number' ? new Date(dateInput) : dateInput;
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    hour12: false,
  });
  const parts = formatter.formatToParts(date);
  const get = (type: string) =>
    Number(parts.find((p) => p.type === type)?.value ?? '0');

  const yearCe = get('year');
  const monthNum = get('month');
  const dayOfMonth = get('day');
  const rawHour = get('hour');
  const hour = rawHour === 24 ? 0 : rawHour;

  const monthStr = String(monthNum).padStart(2, '0');
  const dayStr = String(dayOfMonth).padStart(2, '0');

  return {
    isoTimestamp: date.toISOString(),
    dateKey: `${yearCe}-${monthStr}-${dayStr}`,
    monthKey: `${yearCe}-${monthStr}`,
    yearCe,
    yearBe: yearCe + 543,
    monthIndex: monthNum - 1,
    dayOfMonth,
    hour,
  };
}

export function createUsageEvent(params: {
  actorName: string;
  actorUsername: string;
  role: UserRole;
  category: PortalUsageCategory;
  moduleId: ActiveTab | 'auth' | 'admin';
  actionLabel: string;
  timestampMs?: number;
}): PortalUsageEvent {
  const p = getBangkokParts(params.timestampMs ?? Date.now());
  return {
    id: `use-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    isoTimestamp: p.isoTimestamp,
    dateKey: p.dateKey,
    monthKey: p.monthKey,
    yearBe: p.yearBe,
    hour: p.hour,
    actorName: params.actorName,
    actorUsername: params.actorUsername,
    role: params.role,
    category: params.category,
    moduleId: params.moduleId,
    moduleLabel: MODULE_THAI_LABELS[params.moduleId],
    actionLabel: params.actionLabel,
  };
}

const SAMPLE_ACTORS: Array<{
  actorName: string;
  actorUsername: string;
  role: UserRole;
}> = [
  { actorName: 'นศพ. ธนภัทร ศรีสุรินทร์', actorUsername: 'std_64104218', role: 'student' },
  { actorName: 'นศพ. พิมพ์ชนก รักชาติ', actorUsername: 'std_64104221', role: 'student' },
  { actorName: 'นศพ. กวินทัต สุขสมบูรณ์', actorUsername: 'std_65104102', role: 'student' },
  { actorName: 'นศพ. ณิชาภัทร เจริญศรี', actorUsername: 'std_65104105', role: 'student' },
  { actorName: 'นศพ. กิตติคุณ แสงสุริยา', actorUsername: 'std_66104011', role: 'student' },
  { actorName: 'นศพ. ชนิกานต์ วงศ์ทอง', actorUsername: 'std_66104015', role: 'student' },
  { actorName: 'นพ. เอกรัตน์ วัฒนสุรินทร์', actorUsername: 'dr_ekarat', role: 'faculty' },
  { actorName: 'อ.ภิญญดา แก้วปลั่ง', actorUsername: 'dr_pinyada', role: 'faculty' },
  { actorName: 'พญ. นภัสสร สุขเจริญ', actorUsername: 'dr_napassorn', role: 'faculty' },
  { actorName: 'นพ. กิตติพงษ์ จันทรา', actorUsername: 'dr_kittipong', role: 'faculty' },
  { actorName: 'นางสาวณัฐริกา ใจซื่อ', actorUsername: 'off_ped', role: 'course_officer' },
  { actorName: 'นายธีระวัฒน์ สุริยา', actorUsername: 'off_med', role: 'course_officer' },
  { actorName: 'ประธานคณะกรรมการบริหารหลักสูตรฯ', actorUsername: 'admin', role: 'admin' },
];

const SAMPLE_ACTIONS: Array<{
  category: PortalUsageCategory;
  moduleId: ActiveTab | 'auth' | 'admin';
  actionLabel: string;
  allowedRoles?: UserRole[];
}> = [
  { category: 'login', moduleId: 'auth', actionLabel: 'เข้าสู่ระบบพอร์ทัลสำเร็จ' },
  { category: 'navigation', moduleId: 'overview', actionLabel: 'เปิดดูหน้าหลักและแดชบอร์ดภาพรวม' },
  { category: 'roster', moduleId: 'curriculum', actionLabel: 'สแกน QR เช็กอินขึ้นเวรหอผู้ป่วย' },
  { category: 'roster', moduleId: 'curriculum', actionLabel: 'ตรวจสอบตารางหมุนเวียนและจองเวร' },
  { category: 'logbook', moduleId: 'logbook', actionLabel: 'บันทึกเคสผู้ป่วยและหัตถการ E-Logbook' },
  { category: 'assessment', moduleId: 'assessment', actionLabel: 'บันทึกผลประเมิน OSCE / EPA' },
  { category: 'library', moduleId: 'library', actionLabel: 'เปิดอ่านแนวทางเวชปฏิบัติ CPG' },
  { category: 'library', moduleId: 'library', actionLabel: 'จองห้องประชุม / Study Group' },
  {
    category: 'admin',
    moduleId: 'admin',
    actionLabel: 'ปรับปรุงข้อมูลสมาชิกและเกณฑ์รายวิชา',
    allowedRoles: ['admin', 'course_officer'],
  },
];

export function buildInitialUsageEvents(nowMs = Date.now()): PortalUsageEvent[] {
  const nowParts = getBangkokParts(nowMs);
  const currentYearCe = nowParts.yearCe;
  const events: PortalUsageEvent[] = [];
  let seq = 1;

  const pushSyntheticEvent = (
    yearCe: number,
    monthIndex: number,
    day: number,
    hour: number,
    minute: number,
    seedIdx: number
  ) => {
    const actor = SAMPLE_ACTORS[seedIdx % SAMPLE_ACTORS.length];
    let action = SAMPLE_ACTIONS[(seedIdx * 3 + hour) % SAMPLE_ACTIONS.length];
    if (action.allowedRoles && !action.allowedRoles.includes(actor.role)) {
      action = SAMPLE_ACTIONS[seedIdx % 7];
    }

    const utcDate = new Date(Date.UTC(yearCe, monthIndex, day, hour - 7, minute, 0));
    if (utcDate.getTime() > nowMs) return;

    const p = getBangkokParts(utcDate);
    events.push({
      id: `use-seed-${seq++}`,
      isoTimestamp: p.isoTimestamp,
      dateKey: p.dateKey,
      monthKey: p.monthKey,
      yearBe: p.yearBe,
      hour: p.hour,
      actorName: actor.actorName,
      actorUsername: actor.actorUsername,
      role: actor.role,
      category: action.category,
      moduleId: action.moduleId,
      moduleLabel: MODULE_THAI_LABELS[action.moduleId],
      actionLabel: action.actionLabel,
    });
  };

  // 1. Multi-year baseline across previous 2 years and current year (months 0..11)
  const years = [currentYearCe - 2, currentYearCe - 1, currentYearCe];
  const clinicalHours = [7, 8, 9, 10, 11, 13, 14, 15, 16, 17, 19, 20, 21];

  years.forEach((yr, yearOffset) => {
    const baseMonthlyCount = yearOffset === 0 ? 7 : yearOffset === 1 ? 10 : 14;
    for (let m = 0; m < 12; m++) {
      const monthCount = baseMonthlyCount + ((m % 4 === 1 || m === 10) ? 3 : m % 3);
      for (let i = 0; i < monthCount; i++) {
        const day = 1 + ((i * 3 + m * 2) % 27);
        const hour = clinicalHours[(i + m + yearOffset) % clinicalHours.length];
        const minute = (i * 11) % 60;
        pushSyntheticEvent(yr, m, day, hour, minute, yr + m * 7 + i);
      }
    }
  });

  // 2. Dense recent 30-day activity anchored to Today (in Asia/Bangkok)
  for (let daysAgo = 29; daysAgo >= 0; daysAgo--) {
    const targetMs = nowMs - daysAgo * 86_400_000;
    const targetParts = getBangkokParts(targetMs);
    const isToday = daysAgo === 0;
    const isYesterday = daysAgo === 1;
    const dailyCount = isToday ? 14 : isYesterday ? 16 : 6 + ((daysAgo * 5) % 7);

    for (let i = 0; i < dailyCount; i++) {
      const hourCandidate = clinicalHours[(i + daysAgo) % clinicalHours.length];
      const maxHour = isToday ? Math.max(7, nowParts.hour) : 22;
      const hour = isToday ? Math.min(hourCandidate, maxHour) : hourCandidate;
      const minute = (i * 9 + daysAgo * 3) % 60;
      pushSyntheticEvent(
        targetParts.yearCe,
        targetParts.monthIndex,
        targetParts.dayOfMonth,
        hour,
        minute,
        daysAgo * 13 + i
      );
    }
  }

  return events.sort((a, b) => b.isoTimestamp.localeCompare(a.isoTimestamp));
}

export function isClinicalActionEvent(ev: PortalUsageEvent): boolean {
  return (
    ev.category === 'logbook' ||
    ev.category === 'roster' ||
    ev.category === 'assessment' ||
    ev.category === 'library'
  );
}

export interface YearlyChartRow {
  yearBe: number;
  label: string;
  total: number;
  student: number;
  faculty: number;
  officerAdmin: number;
  clinicalActions: number;
}

export function aggregateYearlyUsage(events: PortalUsageEvent[]): YearlyChartRow[] {
  const map = new Map<number, YearlyChartRow>();
  for (const ev of events) {
    let row = map.get(ev.yearBe);
    if (!row) {
      row = {
        yearBe: ev.yearBe,
        label: `พ.ศ. ${ev.yearBe}`,
        total: 0,
        student: 0,
        faculty: 0,
        officerAdmin: 0,
        clinicalActions: 0,
      };
      map.set(ev.yearBe, row);
    }
    row.total += 1;
    if (ev.role === 'student') row.student += 1;
    else if (ev.role === 'faculty') row.faculty += 1;
    else row.officerAdmin += 1;
    if (isClinicalActionEvent(ev)) row.clinicalActions += 1;
  }
  return Array.from(map.values()).sort((a, b) => a.yearBe - b.yearBe);
}

export interface MonthlyChartRow {
  monthIndex: number;
  monthKey: string;
  label: string;
  total: number;
  sessionsAndNav: number;
  clinicalActions: number;
  uniqueUsers: number;
}

export function aggregateMonthlyUsage(
  events: PortalUsageEvent[],
  yearBe: number
): MonthlyChartRow[] {
  const yearCe = yearBe - 543;
  const rows: MonthlyChartRow[] = THAI_MONTH_SHORT.map((label, idx) => ({
    monthIndex: idx,
    monthKey: `${yearCe}-${String(idx + 1).padStart(2, '0')}`,
    label,
    total: 0,
    sessionsAndNav: 0,
    clinicalActions: 0,
    uniqueUsers: 0,
  }));
  const uniqueSets = rows.map(() => new Set<string>());

  for (const ev of events) {
    if (ev.yearBe !== yearBe) continue;
    const monthNum = Number(ev.monthKey.split('-')[1] ?? '0');
    const idx = monthNum - 1;
    if (idx < 0 || idx > 11) continue;
    rows[idx].total += 1;
    if (isClinicalActionEvent(ev)) {
      rows[idx].clinicalActions += 1;
    } else {
      rows[idx].sessionsAndNav += 1;
    }
    uniqueSets[idx].add(ev.actorUsername);
  }

  rows.forEach((row, idx) => {
    row.uniqueUsers = uniqueSets[idx].size;
  });

  return rows;
}

export interface DailyChartRow {
  dateKey: string;
  dayLabel: string;
  total: number;
  sessionsAndNav: number;
  clinicalActions: number;
}

export function aggregateDailyUsageForMonth(
  events: PortalUsageEvent[],
  monthKey: string
): DailyChartRow[] {
  const [yrStr, moStr] = monthKey.split('-');
  const yr = Number(yrStr);
  const mo = Number(moStr);
  const daysInMonth = yr && mo ? new Date(yr, mo, 0).getDate() : 30;

  const rows: DailyChartRow[] = Array.from({ length: daysInMonth }, (_, i) => {
    const day = i + 1;
    return {
      dateKey: `${monthKey}-${String(day).padStart(2, '0')}`,
      dayLabel: String(day),
      total: 0,
      sessionsAndNav: 0,
      clinicalActions: 0,
    };
  });

  for (const ev of events) {
    if (ev.monthKey !== monthKey) continue;
    const dayNum = Number(ev.dateKey.split('-')[2] ?? '0');
    const idx = dayNum - 1;
    if (idx < 0 || idx >= rows.length) continue;
    rows[idx].total += 1;
    if (isClinicalActionEvent(ev)) rows[idx].clinicalActions += 1;
    else rows[idx].sessionsAndNav += 1;
  }

  return rows;
}

export interface HourlyChartRow {
  hour: number;
  hourLabel: string;
  total: number;
  clinicalActions: number;
  sessionsAndNav: number;
}

export function aggregateHourlyUsageForDate(
  events: PortalUsageEvent[],
  dateKey: string
): HourlyChartRow[] {
  const rows: HourlyChartRow[] = Array.from({ length: 24 }, (_, h) => ({
    hour: h,
    hourLabel: `${String(h).padStart(2, '0')}:00`,
    total: 0,
    clinicalActions: 0,
    sessionsAndNav: 0,
  }));

  for (const ev of events) {
    if (ev.dateKey !== dateKey) continue;
    if (ev.hour >= 0 && ev.hour < 24) {
      rows[ev.hour].total += 1;
      if (isClinicalActionEvent(ev)) rows[ev.hour].clinicalActions += 1;
      else rows[ev.hour].sessionsAndNav += 1;
    }
  }

  return rows;
}

export function exportUsageAnalyticsCsv(
  events: PortalUsageEvent[],
  filenamePrefix: string
): void {
  const headers = [
    'เวลา (ISO)',
    'วันที่',
    'ชั่วโมง',
    'ผู้ใช้งาน',
    'Username',
    'บทบาท',
    'โมดูล',
    'กิจกรรม',
  ];
  const escape = (val: string | number) => {
    const str = String(val);
    return `"${str.replace(/"/g, '""')}"`;
  };
  const lines = [
    headers.map(escape).join(','),
    ...events.slice(0, 500).map((ev) =>
      [
        ev.isoTimestamp,
        ev.dateKey,
        `${String(ev.hour).padStart(2, '0')}:00`,
        ev.actorName,
        ev.actorUsername,
        ROLE_THAI_LABELS[ev.role],
        ev.moduleLabel,
        ev.actionLabel,
      ]
        .map(escape)
        .join(',')
    ),
  ];

  const bom = '\uFEFF';
  const blob = new Blob([bom + lines.join('\n')], {
    type: 'text/csv;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${filenamePrefix}-${getBangkokParts().dateKey}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}
