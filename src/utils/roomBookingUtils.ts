import { RoomBooking, RoomBookingDurationMode } from '../types/medicalSchool';

export const THAI_MONTHS_SHORT = [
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

export const DURATION_MODE_LABELS: Record<RoomBookingDurationMode, string> = {
  single_slot: 'รายช่วงเวลา',
  half_morning: 'ครึ่งวันเช้า (08:00-12:00)',
  half_afternoon: 'ครึ่งวันบ่าย (13:00-17:00)',
  full_day: 'ทั้งวัน (08:00-20:00)',
  multi_day: 'หลายวัน / ระยะยาว',
};

export function formatThaiDateShort(isoDate?: string): string {
  if (!isoDate || typeof isoDate !== 'string') return 'ไม่ระบุวันที่';
  const parts = isoDate.split('-');
  if (parts.length !== 3) return isoDate;
  const year = Number(parts[0]) + 543;
  const monthIdx = Number(parts[1]) - 1;
  const day = Number(parts[2]);
  if (!Number.isFinite(year) || !Number.isFinite(day)) return isoDate;
  return `${day} ${THAI_MONTHS_SHORT[monthIdx] ?? ''} ${year}`;
}

export function addDaysIso(isoDate: string, deltaDays: number): string {
  const parts = isoDate.split('-').map(Number);
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) {
    return isoDate;
  }
  const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + deltaDays));
  const y = dt.getUTCFullYear();
  const m = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const d = String(dt.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function expandConsecutiveDates(startIso: string, endIso: string, maxDays = 30): string[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startIso)) return [];
  if (!/^\d{4}-\d{2}-\d{2}$/.test(endIso) || endIso < startIso) {
    return [startIso];
  }
  const dates: string[] = [];
  let cursor = startIso;
  while (cursor <= endIso && dates.length < maxDays) {
    dates.push(cursor);
    cursor = addDaysIso(cursor, 1);
  }
  return dates;
}

export function expandWeeklyDates(startIso: string, weeksCount: number): string[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startIso)) return [];
  const safeWeeks = Math.max(1, Math.min(24, Math.round(weeksCount)));
  const dates: string[] = [];
  for (let i = 0; i < safeWeeks; i += 1) {
    dates.push(addDaysIso(startIso, i * 7));
  }
  return dates;
}

export function resolveCoveredTimeSlots(
  durationMode: RoomBookingDurationMode,
  selectedSlots: string[],
  allSlots: string[]
): string[] {
  if (durationMode === 'half_morning') {
    const morning = allSlots.filter(
      (s) => s.startsWith('08:') || s.startsWith('10:') || s.startsWith('09:') || s.startsWith('11:')
    );
    return morning.length > 0 ? morning : allSlots.slice(0, 2);
  }
  if (durationMode === 'half_afternoon') {
    const afternoon = allSlots.filter(
      (s) => s.startsWith('13:') || s.startsWith('15:') || s.startsWith('14:') || s.startsWith('16:')
    );
    return afternoon.length > 0 ? afternoon : allSlots.slice(2, 4);
  }
  if (durationMode === 'full_day') {
    return allSlots.length > 0 ? [...allSlots] : ['08:00 - 20:00'];
  }
  return selectedSlots.length > 0 ? selectedSlots : allSlots.slice(0, 1);
}

export function buildTimeSlotDisplayLabel(
  durationMode: RoomBookingDurationMode,
  coveredSlots: string[]
): string {
  if (durationMode === 'half_morning') return '08:00 - 12:00 (ครึ่งวันเช้า)';
  if (durationMode === 'half_afternoon') return '13:00 - 17:00 (ครึ่งวันบ่าย)';
  if (durationMode === 'full_day') return '08:00 - 20:00 (ทั้งวัน)';
  if (coveredSlots.length <= 1) return coveredSlots[0] ?? '08:00 - 10:00';
  const firstStart = coveredSlots[0].split('-')[0]?.trim() ?? '';
  const lastEnd = coveredSlots[coveredSlots.length - 1].split('-')[1]?.trim() ?? '';
  if (firstStart && lastEnd) {
    return `${firstStart} - ${lastEnd} (${coveredSlots.length} ช่วงเวลา)`;
  }
  return `${coveredSlots.length} ช่วงเวลา`;
}

export function getBookingCoveredDates(
  booking: Pick<RoomBooking, 'dateIso' | 'endDateIso' | 'bookingDates'>
): string[] {
  if (Array.isArray(booking.bookingDates) && booking.bookingDates.length > 0) {
    return booking.bookingDates;
  }
  if (booking.endDateIso && booking.endDateIso > booking.dateIso) {
    return expandConsecutiveDates(booking.dateIso, booking.endDateIso, 60);
  }
  return booking.dateIso ? [booking.dateIso] : [];
}

export function getBookingCoveredSlots(
  booking: Pick<RoomBooking, 'timeSlot' | 'coveredTimeSlots' | 'durationMode'>,
  allSlots: string[]
): string[] {
  if (Array.isArray(booking.coveredTimeSlots) && booking.coveredTimeSlots.length > 0) {
    return booking.coveredTimeSlots;
  }
  if (booking.durationMode === 'half_morning') {
    return resolveCoveredTimeSlots('half_morning', [], allSlots);
  }
  if (booking.durationMode === 'half_afternoon') {
    return resolveCoveredTimeSlots('half_afternoon', [], allSlots);
  }
  if (booking.durationMode === 'full_day') {
    return resolveCoveredTimeSlots('full_day', [], allSlots);
  }
  return booking.timeSlot ? [booking.timeSlot] : [];
}

export interface BookingConflictHit {
  dateIso: string;
  slot: string;
  booking: RoomBooking;
}

export function findBookingConflicts(params: {
  roomId: string;
  dates: string[];
  slots: string[];
  existingBookings: RoomBooking[];
  allSlots: string[];
  excludeBookingId?: string;
}): BookingConflictHit[] {
  const active = params.existingBookings.filter(
    (b) =>
      b.id !== params.excludeBookingId &&
      b.roomId === params.roomId &&
      (b.status === 'ยืนยันการจอง' || b.status === 'รออนุมัติ')
  );
  const targetDateSet = new Set(params.dates);
  const targetSlotSet = new Set(params.slots);
  const hits: BookingConflictHit[] = [];

  for (const existing of active) {
    const existingDates = getBookingCoveredDates(existing);
    const existingSlots = getBookingCoveredSlots(existing, params.allSlots);
    for (const d of existingDates) {
      if (!targetDateSet.has(d)) continue;
      for (const s of existingSlots) {
        if (targetSlotSet.has(s)) {
          hits.push({ dateIso: d, slot: s, booking: existing });
        }
      }
    }
  }
  return hits;
}

export function formatBookingDateSpan(booking: RoomBooking): string {
  const dates = getBookingCoveredDates(booking);
  if (dates.length <= 1) {
    return formatThaiDateShort(booking.dateIso);
  }
  const first = dates[0];
  const last = dates[dates.length - 1];
  return `${formatThaiDateShort(first)} – ${formatThaiDateShort(last)} (${dates.length} วัน)`;
}

export function buildBookingNotificationContent(params: {
  booking: RoomBooking;
  roomName: string;
  decisionLabel: string;
  actorName: string;
  note?: string;
}) {
  const { booking, roomName, decisionLabel, actorName, note } = params;
  const dateSpan = formatBookingDateSpan(booking);
  const durationLabel = booking.durationMode
    ? DURATION_MODE_LABELS[booking.durationMode]
    : 'รายช่วงเวลา';
  const subject = `[ศพค. รพ.สุรินทร์] แจ้งผลการจองห้อง: ${decisionLabel} - ${booking.title}`;
  const lines = [
    `แจ้งเตือนระบบจองห้องเรียน/ห้องประชุม ศูนย์แพทยฯ รพ.สุรินทร์`,
    `สถานะ: ${decisionLabel}`,
    `หัวข้อ: ${booking.title}`,
    `ห้อง: ${roomName}`,
    `วันที่ใช้งาน: ${dateSpan}${booking.recurrenceLabel ? ` (${booking.recurrenceLabel})` : ''}`,
    `ช่วงเวลา: ${booking.timeSlot} [${durationLabel}]`,
    `เหตุผลในการจอง: ${booking.bookingReason || booking.purpose}`,
    `ผู้ขอจอง: ${booking.bookedBy} (${booking.attendeesCount} คน)`,
    `ผู้ดำเนินการ: ${actorName}`,
    ...(note ? [`หมายเหตุจากผู้อนุมัติ: ${note}`] : []),
    `รหัสอ้างอิง: ${booking.id}`,
  ];
  const textBody = lines.join('\n');
  return {
    subject,
    textBody,
    lineMessage: textBody,
  };
}
