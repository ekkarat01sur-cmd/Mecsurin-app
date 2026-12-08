import { useMemo, useState } from 'react';
import {
  CalendarDays,
  CalendarPlus,
  ChevronLeft,
  ChevronRight,
  Clock,
  MapPin,
  Settings2,
  Users,
} from 'lucide-react';
import {
  ActivityCalendarCategory,
  ActivityCalendarEvent,
  OsceExam,
  UserRole,
} from '../types/medicalSchool';
import { exportAcademicActivitiesToIcs } from '../utils/icsCalendar';

interface ActivityCalendarPanelProps {
  role: UserRole;
  events: ActivityCalendarEvent[];
  exams?: OsceExam[];
  onOpenAdminCalendar?: () => void;
}

const THAI_MONTHS_FULL = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

const WEEKDAYS_TH = ['อา.', 'จ.', 'อ.', 'พ.', 'พฤ.', 'ศ.', 'ส.'];

const CATEGORIES: Array<'ทั้งหมด' | ActivityCalendarCategory> = [
  'ทั้งหมด',
  'วิชาการ',
  'ประชุม/อบรม',
  'สอบ/ประเมินผล',
  'พิธีการ/องค์กร',
  'กิจการนักศึกษา',
];

function getCategoryAccent(category: ActivityCalendarCategory): string {
  switch (category) {
    case 'วิชาการ':
      return 'text-[#08347A] bg-sky-100/90 border-sky-200';
    case 'ประชุม/อบรม':
      return 'text-teal-800 bg-teal-50 border-teal-200';
    case 'สอบ/ประเมินผล':
      return 'text-amber-900 bg-amber-50 border-amber-200';
    case 'พิธีการ/องค์กร':
      return 'text-indigo-900 bg-indigo-50 border-indigo-200';
    case 'กิจการนักศึกษา':
      return 'text-emerald-800 bg-emerald-50 border-emerald-200';
  }
}

export function ActivityCalendarPanel({
  role,
  events,
  exams = [],
  onOpenAdminCalendar,
}: ActivityCalendarPanelProps) {
  const [viewYear, setViewYear] = useState(2026);
  const [viewMonthIdx, setViewMonthIdx] = useState(10); // 10 = พฤศจิกายน 2569 (Seed window)
  const [categoryFilter, setCategoryFilter] = useState<'ทั้งหมด' | ActivityCalendarCategory>('ทั้งหมด');
  const [selectedIsoDate, setSelectedIsoDate] = useState<string | null>(null);

  const combinedEvents = useMemo<ActivityCalendarEvent[]>(() => {
    // Include OSCE exams cleanly if not duplicated
    const examEvents: ActivityCalendarEvent[] = exams.map((ex, idx) => ({
      id: `exam-cal-${ex.id}`,
      title: `${ex.format}: ${ex.title}`,
      category: 'สอบ/ประเมินผล',
      isoDate: idx === 0 ? '2026-11-27' : idx === 1 ? '2026-12-10' : '2026-12-15',
      timeRange: `${ex.time} น.`,
      location: ex.location,
      organizer: 'ฝ่ายประเมินผลและมาตรฐานการศึกษา ศพค.',
      targetAudience: ex.cohort,
      description: `สอบรูปแบบ ${ex.format} (${ex.stations} สถานี) · ${ex.date}`,
      status: ex.status === 'ประกาศผลแล้ว' ? 'เสร็จสิ้น' : 'กำลังจะมาถึง',
    }));

    const existingTitles = new Set(events.map((e) => e.title.toLowerCase()));
    const extraExams = examEvents.filter(
      (ex) => !existingTitles.has(ex.title.toLowerCase()) && !events.some((e) => e.isoDate === ex.isoDate && e.category === 'สอบ/ประเมินผล')
    );

    return [...events, ...extraExams].sort((a, b) => a.isoDate.localeCompare(b.isoDate));
  }, [events, exams]);

  const filteredEvents = useMemo(
    () =>
      combinedEvents.filter(
        (ev) => categoryFilter === 'ทั้งหมด' || ev.category === categoryFilter
      ),
    [combinedEvents, categoryFilter]
  );

  const monthKey = `${viewYear}-${String(viewMonthIdx + 1).padStart(2, '0')}`;

  const eventsInMonth = useMemo(
    () => filteredEvents.filter((ev) => ev.isoDate.startsWith(monthKey)),
    [filteredEvents, monthKey]
  );

  const eventsByDate = useMemo(() => {
    const map = new Map<string, ActivityCalendarEvent[]>();
    eventsInMonth.forEach((ev) => {
      const list = map.get(ev.isoDate) ?? [];
      list.push(ev);
      map.set(ev.isoDate, list);
    });
    return map;
  }, [eventsInMonth]);

  const calendarCells = useMemo(() => {
    const firstDay = new Date(viewYear, viewMonthIdx, 1).getDay();
    const daysInMonth = new Date(viewYear, viewMonthIdx + 1, 0).getDate();
    const cells: Array<{ day: number | null; iso: string | null }> = [];
    for (let i = 0; i < firstDay; i += 1) {
      cells.push({ day: null, iso: null });
    }
    for (let d = 1; d <= daysInMonth; d += 1) {
      const iso = `${viewYear}-${String(viewMonthIdx + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      cells.push({ day: d, iso });
    }
    return cells;
  }, [viewYear, viewMonthIdx]);

  const displayedAgendaEvents = useMemo(() => {
    if (selectedIsoDate) {
      return filteredEvents.filter((ev) => ev.isoDate === selectedIsoDate);
    }
    return eventsInMonth.length > 0 ? eventsInMonth : filteredEvents.slice(0, 6);
  }, [selectedIsoDate, filteredEvents, eventsInMonth]);

  const goPrevMonth = () => {
    setSelectedIsoDate(null);
    if (viewMonthIdx === 0) {
      setViewYear((y) => y - 1);
      setViewMonthIdx(11);
    } else {
      setViewMonthIdx((m) => m - 1);
    }
  };

  const goNextMonth = () => {
    setSelectedIsoDate(null);
    if (viewMonthIdx === 11) {
      setViewYear((y) => y + 1);
      setViewMonthIdx(0);
    } else {
      setViewMonthIdx((m) => m + 1);
    }
  };

  return (
    <section
      id="home-section-calendar"
      className="clinical-surface rounded-2xl p-6 sm:p-8 space-y-6 animate-med-fade-up"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-sky-100">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#04183B] text-[#38BDF8] flex items-center justify-center shrink-0">
            <CalendarDays className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <div className="text-xs font-semibold text-[#0284C7]">
              ตารางนัดหมายกิจกรรมองค์กร ประชุมวิชาการ อบรม และสอบ ({events.length} กิจกรรมหลัก)
            </div>
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#04183B] mt-0.5">
              ปฏิทินกิจกรรมศูนย์แพทยศาสตรศึกษาชั้นคลินิก
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center gap-1 bg-sky-50 border border-sky-200 rounded-lg p-1">
            <button
              type="button"
              onClick={goPrevMonth}
              aria-label="เดือนก่อนหน้า"
              className="p-1.5 text-[#08347A] hover:bg-white rounded cursor-pointer"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-3 text-xs sm:text-sm font-bold text-[#04183B] tabular-nums min-w-[140px] text-center">
              {THAI_MONTHS_FULL[viewMonthIdx]} {viewYear + 543}
            </span>
            <button
              type="button"
              onClick={goNextMonth}
              aria-label="เดือนถัดไป"
              className="p-1.5 text-[#08347A] hover:bg-white rounded cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <button
            type="button"
            onClick={() => exportAcademicActivitiesToIcs(events, [], exams)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#0F766E] bg-teal-50 hover:bg-teal-100 border border-teal-200 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <CalendarPlus className="w-3.5 h-3.5" aria-hidden="true" />
            <span>ส่งออกปฏิทิน (.ics)</span>
          </button>

          {role === 'admin' && onOpenAdminCalendar && (
            <button
              type="button"
              onClick={onOpenAdminCalendar}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-[#08347A] bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>จัดการปฏิทิน (CRUD)</span>
            </button>
          )}
        </div>
      </div>

      {/* Category Filter Strip */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                categoryFilter === cat
                  ? 'bg-[#08347A] text-white border-[#08347A]'
                  : 'bg-white text-slate-700 border-sky-200 hover:bg-sky-50'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {selectedIsoDate && (
          <button
            type="button"
            onClick={() => setSelectedIsoDate(null)}
            className="text-xs font-semibold text-[#0284C7] hover:underline cursor-pointer"
          >
            แสดงทั้งเดือน {THAI_MONTHS_FULL[viewMonthIdx]} (ล้างการเลือกวันที่)
          </button>
        )}
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Monthly Grid */}
        <div className="lg:col-span-7 rounded-xl border border-sky-200/80 overflow-hidden bg-white">
          <div className="grid grid-cols-7 bg-sky-50/90 border-b border-sky-100 text-center text-xs font-semibold text-[#08347A]">
            {WEEKDAYS_TH.map((day) => (
              <div key={day} className="py-2.5">
                {day}
              </div>
            ))}
          </div>

          <div className="grid grid-cols-7 divide-x divide-y divide-slate-100">
            {calendarCells.map((cell, idx) => {
              if (!cell.iso || cell.day === null) {
                return <div key={`empty-${idx}`} className="min-h-[78px] bg-slate-50/50" />;
              }
              const dayEvents = eventsByDate.get(cell.iso) ?? [];
              const isSelected = selectedIsoDate === cell.iso;
              const hasEvents = dayEvents.length > 0;

              return (
                <button
                  key={cell.iso}
                  type="button"
                  onClick={() =>
                    setSelectedIsoDate((prev) => (prev === cell.iso ? null : cell.iso))
                  }
                  className={`min-h-[78px] p-1.5 text-left flex flex-col justify-between transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-[#08347A]/10 ring-2 ring-inset ring-[#08347A]'
                      : hasEvents
                        ? 'bg-sky-50/50 hover:bg-sky-50'
                        : 'bg-white hover:bg-slate-50'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <span
                      className={`text-xs font-semibold tabular-nums ${
                        isSelected
                          ? 'text-[#08347A]'
                          : hasEvents
                            ? 'text-[#04183B]'
                            : 'text-slate-500'
                      }`}
                    >
                      {cell.day}
                    </span>
                    {dayEvents.length > 0 && (
                      <span className="text-[10px] font-bold text-[#0284C7] tabular-nums">
                        {dayEvents.length}
                      </span>
                    )}
                  </div>

                  <div className="space-y-1 mt-1">
                    {dayEvents.slice(0, 2).map((ev) => (
                      <div
                        key={ev.id}
                        className={`text-[10px] leading-tight px-1 py-0.5 rounded border truncate font-medium ${getCategoryAccent(ev.category)}`}
                        title={ev.title}
                      >
                        {ev.title}
                      </div>
                    ))}
                    {dayEvents.length > 2 && (
                      <div className="text-[10px] text-[#08347A] font-medium pl-0.5">
                        +{dayEvents.length - 2} กิจกรรม
                      </div>
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Agenda List */}
        <div className="lg:col-span-5 rounded-xl border border-sky-100 bg-white divide-y divide-slate-100 max-h-[520px] overflow-y-auto">
          <div className="px-4 py-3 bg-sky-50/75 border-b border-sky-100 flex items-center justify-between">
            <h3 className="text-sm font-bold text-[#04183B]">
              {selectedIsoDate
                ? `กำหนดการวันที่ ${selectedIsoDate}`
                : `กำหนดการเดือน${THAI_MONTHS_FULL[viewMonthIdx]} (${eventsInMonth.length})`}
            </h3>
          </div>

          {displayedAgendaEvents.length === 0 ? (
            <div className="p-8 text-center text-xs sm:text-sm text-slate-500">
              ไม่มีกิจกรรมในวันที่หรือหมวดหมู่ที่เลือก
            </div>
          ) : (
            displayedAgendaEvents.map((ev) => (
              <article key={ev.id} className="p-4 space-y-2 hover:bg-sky-50/35 transition-colors">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                  <span className="font-mono font-semibold text-[#08347A] tabular-nums">
                    {ev.isoDate} · {ev.category}
                  </span>
                  <span className="text-[11px] font-semibold text-[#0284C7]">
                    {ev.status}
                  </span>
                </div>
                <h4 className="text-sm font-bold text-slate-900 leading-snug">{ev.title}</h4>
                <p className="text-xs text-slate-600 leading-relaxed">{ev.description}</p>
                <div className="space-y-1 pt-1 text-[11px] text-slate-500">
                  <div className="flex items-center gap-1.5 tabular-nums">
                    <Clock className="w-3.5 h-3.5 text-[#0284C7] shrink-0" aria-hidden="true" />
                    <span>{ev.timeRange}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5 text-[#0284C7] shrink-0" aria-hidden="true" />
                    <span>{ev.location}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Users className="w-3.5 h-3.5 text-[#0284C7] shrink-0" aria-hidden="true" />
                    <span>กลุ่มเป้าหมาย: {ev.targetAudience}</span>
                  </div>
                </div>
              </article>
            ))
          )}
        </div>
      </div>
    </section>
  );
}
