import { useMemo, useState } from 'react';
import {
  ArrowRight,
  BarChart3,
  Calendar,
  Clock,
  Download,
  TrendingUp,
  Users,
} from 'lucide-react';
import { RoomBooking, RoomResource } from '../types/medicalSchool';
import {
  computeRoomUsageAnalytics,
  formatThaiDateShort,
} from '../utils/roomBookingUtils';

const ROOM_TYPE_LABELS: Record<RoomResource['roomType'], string> = {
  'Conference Room': 'ห้องประชุมวิชาการ',
  'Study Group Room': 'ห้องติวกลุ่มย่อย',
  'Simulation Briefing': 'ห้องเตรียม OSCE / Sim',
};

interface RoomUsageDashboardPanelProps {
  rooms: RoomResource[];
  bookings: RoomBooking[];
  timeSlots: string[];
  onSelectRoomDetail: (roomId: string) => void;
}

type RangePreset = 'all' | 'week_nov24' | 'month_nov' | 'custom';

export function RoomUsageDashboardPanel({
  rooms,
  bookings,
  timeSlots,
  onSelectRoomDetail,
}: RoomUsageDashboardPanelProps) {
  const [rangePreset, setRangePreset] = useState<RangePreset>('all');
  const [customStartIso, setCustomStartIso] = useState<string>('2026-11-24');
  const [customEndIso, setCustomEndIso] = useState<string>('2026-11-30');
  const [roomTypeFilter, setRoomTypeFilter] = useState<'all' | RoomResource['roomType']>('all');

  const visibleRooms = useMemo(
    () =>
      roomTypeFilter === 'all'
        ? rooms
        : rooms.filter((r) => r.roomType === roomTypeFilter),
    [rooms, roomTypeFilter]
  );

  const { filterStartIso, filterEndIso, rangeLabel } = useMemo(() => {
    if (rangePreset === 'week_nov24') {
      return {
        filterStartIso: '2026-11-24',
        filterEndIso: '2026-11-30',
        rangeLabel: '24 – 30 พ.ย. 2569 (7 วัน)',
      };
    }
    if (rangePreset === 'month_nov') {
      return {
        filterStartIso: '2026-11-01',
        filterEndIso: '2026-11-30',
        rangeLabel: 'ตลอดเดือน พ.ย. 2569 (30 วัน)',
      };
    }
    if (rangePreset === 'custom') {
      const start = customStartIso <= customEndIso ? customStartIso : customEndIso;
      const end = customEndIso >= customStartIso ? customEndIso : customStartIso;
      return {
        filterStartIso: start,
        filterEndIso: end,
        rangeLabel: `${formatThaiDateShort(start)} – ${formatThaiDateShort(end)}`,
      };
    }
    return {
      filterStartIso: undefined,
      filterEndIso: undefined,
      rangeLabel: 'ข้อมูลทั้งหมดในระบบ',
    };
  }, [rangePreset, customStartIso, customEndIso]);

  const analytics = useMemo(
    () =>
      computeRoomUsageAnalytics({
        rooms: visibleRooms,
        bookings,
        allSlots: timeSlots,
        filterStartIso,
        filterEndIso,
      }),
    [visibleRooms, bookings, timeSlots, filterStartIso, filterEndIso]
  );

  const maxRoomHours = Math.max(
    1,
    ...analytics.roomStats.map((s) => s.totalHours)
  );
  const maxSlotDemand = Math.max(
    1,
    ...analytics.slotDemand.map((s) => s.count)
  );
  const totalPurposeAll =
    analytics.purposeTotals.study +
    analytics.purposeTotals.conference +
    analytics.purposeTotals.osce;

  const handleExportCsv = () => {
    const header = [
      'รหัสห้อง',
      'ชื่อห้อง',
      'ประเภทห้อง',
      'สถานที่',
      'ความจุ',
      'ยืนยันแล้ว(ครั้ง)',
      'รออนุมัติ(ครั้ง)',
      'ยกเลิก/ไม่อนุมัติ(ครั้ง)',
      'วันที่มีการใช้งาน(วัน)',
      'ชั่วโมงใช้งานรวม(ชม.)',
      'อัตราใช้ห้อง(%)',
      'ผู้เข้าร่วมสะสม(คน)',
      'ช่วงเวลายอดนิยม',
    ];
    const rows = analytics.roomStats.map((item) => [
      item.room.roomCode || item.room.id,
      item.room.name,
      ROOM_TYPE_LABELS[item.room.roomType],
      item.room.location,
      String(item.room.capacity),
      String(item.confirmedCount),
      String(item.pendingCount),
      String(item.cancelledOrRejectedCount),
      String(item.uniqueBookedDays),
      String(item.totalHours),
      `${item.occupancyPercent}%`,
      String(item.totalAttendees),
      item.peakSlot ?? '-',
    ]);

    const csvText =
      '\uFEFF' +
      [header, ...rows]
        .map((cols) =>
          cols.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')
        )
        .join('\n');

    const blob = new Blob([csvText], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `surin-mec-room-usage-stats.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5 animate-med-fade-up">
      {/* Filter & Export Controls */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4">
        <div>
          <h3 className="font-serif text-base font-bold med-text-deep flex items-center gap-2">
            <BarChart3 className="w-4 h-4 med-text-primary" aria-hidden="true" />
            <span>แดชบอร์ดสรุปสถิติการใช้งานรายห้อง ({visibleRooms.length} ห้อง)</span>
          </h3>
          <p className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
            ขอบเขตข้อมูล: <strong className="text-slate-700">{rangeLabel}</strong> · เกณฑ์ประเมินอัตราใช้ห้อง {analytics.benchmarkDays} วัน ({analytics.benchmarkDays * timeSlots.length} ช่วงเวลา/ห้อง)
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex items-center p-0.5 bg-white border border-slate-200 rounded-lg">
            {(
              [
                { id: 'all', label: 'ทั้งหมด' },
                { id: 'week_nov24', label: '7 วันหลัก' },
                { id: 'month_nov', label: 'เดือน พ.ย.' },
                { id: 'custom', label: 'กำหนดเอง' },
              ] as const
            ).map((opt) => (
              <button
                key={opt.id}
                type="button"
                onClick={() => setRangePreset(opt.id)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                  rangePreset === opt.id
                    ? 'med-submenu-active'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          {rangePreset === 'custom' && (
            <div className="flex items-center gap-1.5 text-xs">
              <input
                type="date"
                value={customStartIso}
                onChange={(e) => setCustomStartIso(e.target.value)}
                aria-label="วันเริ่มต้นสถิติ"
                className="px-2 py-1 text-[11px] bg-white border border-slate-300 rounded-lg tabular-nums"
              />
              <span className="text-slate-400">–</span>
              <input
                type="date"
                value={customEndIso}
                onChange={(e) => setCustomEndIso(e.target.value)}
                aria-label="วันสิ้นสุดสถิติ"
                className="px-2 py-1 text-[11px] bg-white border border-slate-300 rounded-lg tabular-nums"
              />
            </div>
          )}

          <select
            value={roomTypeFilter}
            onChange={(e) =>
              setRoomTypeFilter(e.target.value as 'all' | RoomResource['roomType'])
            }
            aria-label="กรองประเภทห้องในแดชบอร์ด"
            className="px-2.5 py-1.5 text-[11px] bg-white border border-slate-300 rounded-lg text-slate-700"
          >
            <option value="all">ทุกประเภทห้อง</option>
            <option value="Conference Room">ห้องประชุมวิชาการ</option>
            <option value="Study Group Room">ห้องติวกลุ่มย่อย</option>
            <option value="Simulation Briefing">ห้องเตรียม OSCE / Sim</option>
          </select>

          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold med-soft-chip border rounded-lg hover:brightness-95 cursor-pointer whitespace-nowrap shrink-0"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>ส่งออก CSV</span>
          </button>
        </div>
      </div>

      {/* 4-Column Flat KPI Summary Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-xl bg-white divide-y lg:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-4 space-y-1">
          <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5">
            <Calendar className="w-3.5 h-3.5 med-text-primary" aria-hidden="true" />
            <span>รายการจองที่ใช้งาน</span>
          </div>
          <div className="text-2xl font-bold med-text-deep tabular-nums">
            {analytics.totalBookings} <span className="text-xs font-normal text-slate-500">รายการ</span>
          </div>
          <div className="text-[11px] text-slate-500 tabular-nums">
            ยืนยัน {analytics.confirmedCount} · รออนุมัติ {analytics.pendingCount}
          </div>
        </div>

        <div className="p-4 space-y-1">
          <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5">
            <Clock className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
            <span>ชั่วโมงใช้งานรวมทุกห้อง</span>
          </div>
          <div className="text-2xl font-bold text-emerald-700 tabular-nums">
            {analytics.totalHours} <span className="text-xs font-normal text-slate-500">ชม.</span>
          </div>
          <div className="text-[11px] text-slate-500 tabular-nums">
            ครอบคลุม {analytics.totalSlotSessions} ช่วงเวลา
          </div>
        </div>

        <div className="p-4 space-y-1">
          <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5">
            <TrendingUp className="w-3.5 h-3.5 text-amber-600" aria-hidden="true" />
            <span>ห้องที่มีอัตราใช้งานสูงสุด</span>
          </div>
          <div className="text-sm sm:text-base font-bold text-slate-900 truncate">
            {analytics.topUtilizedRoom ? analytics.topUtilizedRoom.room.name : 'ยังไม่มีการใช้งาน'}
          </div>
          <div className="text-[11px] text-slate-500 tabular-nums">
            {analytics.topUtilizedRoom
              ? `${analytics.topUtilizedRoom.totalHours} ชม. · อัตราใช้ ${analytics.topUtilizedRoom.occupancyPercent}%`
              : `ค่าเฉลี่ยรวม ${analytics.avgOccupancyPercent}%`}
          </div>
        </div>

        <div className="p-4 space-y-1">
          <div className="text-[11px] font-medium text-slate-500 flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 med-text-primary" aria-hidden="true" />
            <span>ผู้เข้าร่วมใช้งานสะสม</span>
          </div>
          <div className="text-2xl font-bold text-slate-900 tabular-nums">
            {analytics.totalAttendees} <span className="text-xs font-normal text-slate-500">คน</span>
          </div>
          <div className="text-[11px] text-slate-500 tabular-nums">
            อัตราใช้ห้องเฉลี่ย {analytics.avgOccupancyPercent}%
          </div>
        </div>
      </div>

      {/* Per-Room Visual Comparison Bars */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold med-text-deep">
              เปรียบเทียบชั่วโมงและอัตราการใช้งานแยกตามห้อง
            </h4>
            <p className="text-[11px] text-slate-500">
              กดเลือกห้องเพื่อเข้าสู่หน้ารายละเอียดห้องและปฏิทินการจองโดยตรง
            </p>
          </div>
        </div>

        {analytics.roomStats.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg">
            ไม่พบข้อมูลห้องในตัวกรองที่เลือก
          </div>
        ) : (
          <div className="space-y-3">
            {analytics.roomStats.map((stat) => {
              const barWidth = Math.max(
                stat.totalHours > 0 ? 4 : 0,
                Math.round((stat.totalHours / maxRoomHours) * 100)
              );
              return (
                <button
                  key={stat.room.id}
                  type="button"
                  onClick={() => onSelectRoomDetail(stat.room.id)}
                  className="w-full text-left group p-3 rounded-xl border border-slate-200 hover:border-[var(--portal-primary)] hover:bg-slate-50/70 transition-colors cursor-pointer space-y-2"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs">
                    <div className="flex flex-wrap items-center gap-2 min-w-0">
                      {stat.room.roomCode && (
                        <span className="font-mono text-[11px] font-semibold med-text-primary">
                          {stat.room.roomCode}
                        </span>
                      )}
                      <span className="font-semibold text-slate-900 group-hover:med-text-deep truncate">
                        {stat.room.name}
                      </span>
                      <span className="text-[11px] text-slate-500">
                        ({stat.room.location} · {stat.room.capacity} ที่นั่ง)
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-[11px] tabular-nums shrink-0">
                      <span className="text-slate-600">
                        จอง <strong className="text-slate-900">{stat.totalBookings}</strong> ครั้ง (
                        {stat.uniqueBookedDays} วัน)
                      </span>
                      <span className="font-semibold text-emerald-700">
                        {stat.totalHours} ชม.
                      </span>
                      <span className="font-semibold med-text-deep">
                        {stat.occupancyPercent}%
                      </span>
                    </div>
                  </div>

                  <div className="h-2.5 w-full rounded-sm bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-sm transition-all duration-300"
                      style={{
                        width: `${barWidth}%`,
                        background:
                          'linear-gradient(90deg, var(--portal-primary-deep), var(--portal-primary))',
                      }}
                    />
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Detailed Per-Room Matrix Table */}
      <div className="overflow-x-auto border border-slate-200 rounded-xl bg-white">
        <table className="w-full text-left border-collapse min-w-[920px]">
          <thead>
            <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
              <th className="py-3 px-4">ห้องประชุม / ห้องติว</th>
              <th className="py-3 px-3 text-right">ความจุ</th>
              <th className="py-3 px-3 text-right">ยืนยัน / รอ / ยกเลิก</th>
              <th className="py-3 px-3 text-right">วันใช้งาน</th>
              <th className="py-3 px-3 text-right">ชั่วโมงรวม</th>
              <th className="py-3 px-3 text-right">อัตราใช้ห้อง</th>
              <th className="py-3 px-3">ช่วงเวลายอดนิยม</th>
              <th className="py-3 px-3 text-right">ผู้เข้าร่วมสะสม</th>
              <th className="py-3 px-4 text-right">ดำเนินการ</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-200 text-xs">
            {analytics.roomStats.map((stat) => (
              <tr key={stat.room.id} className="hover:bg-slate-50/70">
                <td className="py-3 px-4">
                  <div className="font-semibold text-slate-900">{stat.room.name}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    {ROOM_TYPE_LABELS[stat.room.roomType]} · {stat.room.location}
                  </div>
                </td>
                <td className="py-3 px-3 text-right tabular-nums text-slate-700">
                  {stat.room.capacity} ที่นั่ง
                </td>
                <td className="py-3 px-3 text-right tabular-nums">
                  <span className="font-semibold text-emerald-700">{stat.confirmedCount}</span>
                  <span className="text-slate-400"> / </span>
                  <span className="font-semibold text-amber-700">{stat.pendingCount}</span>
                  <span className="text-slate-400"> / </span>
                  <span className="text-slate-500">{stat.cancelledOrRejectedCount}</span>
                </td>
                <td className="py-3 px-3 text-right tabular-nums text-slate-700">
                  {stat.uniqueBookedDays} วัน
                  {stat.multiDayBookingsCount > 0 && (
                    <div className="text-[10px] med-text-primary">
                      (ระยะยาว {stat.multiDayBookingsCount})
                    </div>
                  )}
                </td>
                <td className="py-3 px-3 text-right tabular-nums font-semibold text-slate-900">
                  {stat.totalHours} ชม.
                </td>
                <td className="py-3 px-3 text-right tabular-nums font-semibold med-text-deep">
                  {stat.occupancyPercent}%
                </td>
                <td className="py-3 px-3 text-xs text-slate-600 tabular-nums">
                  {stat.peakSlot ? (
                    <span>
                      {stat.peakSlot}{' '}
                      <span className="text-[11px] text-slate-400">({stat.peakSlotCount})</span>
                    </span>
                  ) : (
                    <span className="text-slate-400">-</span>
                  )}
                </td>
                <td className="py-3 px-3 text-right tabular-nums text-slate-700">
                  <div>{stat.totalAttendees} คน</div>
                  {stat.totalBookings > 0 && (
                    <div className="text-[10px] text-slate-500">
                      เฉลี่ย {stat.avgAttendees} ({stat.capacityFillPercent}%)
                    </div>
                  )}
                </td>
                <td className="py-3 px-4 text-right">
                  <button
                    type="button"
                    onClick={() => onSelectRoomDetail(stat.room.id)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold med-soft-chip border rounded-md hover:brightness-95 cursor-pointer whitespace-nowrap"
                  >
                    <span>ดูห้องและจอง</span>
                    <ArrowRight className="w-3 h-3" aria-hidden="true" />
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* 2-Column Purpose & Time Slot Demand Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <h4 className="text-xs font-semibold med-text-deep uppercase tracking-wider">
            สัดส่วนวัตถุประสงค์การใช้ห้องทั้งหมด
          </h4>
          <div className="space-y-2.5 text-xs">
            {[
              {
                label: 'กลุ่มติว / Study Group',
                count: analytics.purposeTotals.study,
                color: '#0D9488',
              },
              {
                label: 'ประชุมวิชาการ / Journal Club',
                count: analytics.purposeTotals.conference,
                color: '#065F46',
              },
              {
                label: 'เตรียมสอบ OSCE / Case Review',
                count: analytics.purposeTotals.osce,
                color: '#B45309',
              },
            ].map((row) => {
              const pct =
                totalPurposeAll > 0 ? Math.round((row.count / totalPurposeAll) * 100) : 0;
              return (
                <div key={row.label} className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-slate-700 font-medium">{row.label}</span>
                    <span className="tabular-nums font-semibold text-slate-900">
                      {row.count} รายการ ({pct}%)
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-sm bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-sm"
                      style={{ width: `${pct}%`, backgroundColor: row.color }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3">
          <h4 className="text-xs font-semibold med-text-deep uppercase tracking-wider">
            ความหนาแน่นการใช้งานตามช่วงเวลา
          </h4>
          <div className="space-y-2 text-xs">
            {analytics.slotDemand.map((item) => {
              const pct = Math.round((item.count / maxSlotDemand) * 100);
              return (
                <div key={item.slot} className="grid grid-cols-12 items-center gap-2">
                  <div className="col-span-4 sm:col-span-3 font-mono text-[11px] text-slate-700 tabular-nums">
                    {item.slot}
                  </div>
                  <div className="col-span-6 sm:col-span-7 h-2 rounded-sm bg-slate-100 overflow-hidden">
                    <div
                      className="h-full rounded-sm med-bg-primary"
                      style={{ width: `${item.count > 0 ? Math.max(6, pct) : 0}%` }}
                    />
                  </div>
                  <div className="col-span-2 text-right tabular-nums font-semibold text-slate-800">
                    {item.count} รอบ
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
