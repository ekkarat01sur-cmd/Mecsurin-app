import {
  RoomBooking,
  RoomBookingDurationMode,
  RoomBookingNotificationStage,
  RoomEquipmentItem,
  RoomResource,
} from '../types/medicalSchool';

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
  custom_time: 'ระบุเวลาเอง',
  half_morning: 'ครึ่งวันเช้า (08:00-12:00)',
  half_afternoon: 'ครึ่งวันบ่าย (13:00-17:00)',
  full_day: 'ทั้งวัน (08:00-20:00)',
  multi_day: 'หลายวัน / ระยะยาว',
};

export function isValidTimeHHmm(val?: string): val is string {
  return Boolean(val && /^([01]\d|2[0-3]):[0-5]\d$/.test(val.trim()));
}

export function timeHHmmToMinutes(val: string): number {
  const [h, m] = val.trim().split(':').map(Number);
  if (!Number.isFinite(h) || !Number.isFinite(m)) return 0;
  return h * 60 + m;
}

export function formatMinutesDurationThai(startTime: string, endTime: string): string {
  if (!isValidTimeHHmm(startTime) || !isValidTimeHHmm(endTime)) return '';
  const diff = timeHHmmToMinutes(endTime) - timeHHmmToMinutes(startTime);
  if (diff <= 0) return '';
  const hrs = Math.floor(diff / 60);
  const mins = diff % 60;
  if (hrs > 0 && mins > 0) return `${hrs} ชม. ${mins} นาที`;
  if (hrs > 0) return `${hrs} ชม.`;
  return `${mins} นาที`;
}

function parseSingleSlotBounds(slot: string): { start: number; end: number } | null {
  const matches = Array.from(slot.matchAll(/(\d{1,2}):(\d{2})/g));
  if (matches.length < 2) return null;
  const start = Number(matches[0][1]) * 60 + Number(matches[0][2]);
  const end = Number(matches[matches.length - 1][1]) * 60 + Number(matches[matches.length - 1][2]);
  if (!Number.isFinite(start) || !Number.isFinite(end) || end <= start) return null;
  return { start, end };
}

export function mapCustomTimeRangeToCoveredSlots(
  startTime: string,
  endTime: string,
  allSlots: string[]
): string[] {
  if (!isValidTimeHHmm(startTime) || !isValidTimeHHmm(endTime)) {
    return allSlots.slice(0, 1);
  }
  const startMin = timeHHmmToMinutes(startTime);
  const endMin = timeHHmmToMinutes(endTime);
  if (endMin <= startMin) return [];
  const overlapping = allSlots.filter((slot) => {
    const b = parseSingleSlotBounds(slot);
    if (!b) return false;
    return startMin < b.end && endMin > b.start;
  });
  return overlapping.length > 0 ? overlapping : [`${startTime} - ${endTime}`];
}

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

export function expandConsecutiveDates(startIso: string, endIso: string, maxDays = 180): string[] {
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
  const safeWeeks = Math.max(1, Math.min(52, Math.round(weeksCount)));
  const dates: string[] = [];
  for (let i = 0; i < safeWeeks; i += 1) {
    dates.push(addDaysIso(startIso, i * 7));
  }
  return dates;
}

export function resolveCoveredTimeSlots(
  durationMode: RoomBookingDurationMode,
  selectedSlots: string[],
  allSlots: string[],
  customStartTime?: string,
  customEndTime?: string
): string[] {
  if (durationMode === 'custom_time') {
    return mapCustomTimeRangeToCoveredSlots(
      customStartTime ?? '',
      customEndTime ?? '',
      allSlots
    );
  }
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
  coveredSlots: string[],
  customStartTime?: string,
  customEndTime?: string
): string {
  if (durationMode === 'custom_time') {
    if (isValidTimeHHmm(customStartTime) && isValidTimeHHmm(customEndTime)) {
      const dur = formatMinutesDurationThai(customStartTime, customEndTime);
      return dur
        ? `${customStartTime} - ${customEndTime} น. (${dur})`
        : `${customStartTime} - ${customEndTime} น.`;
    }
    return 'ระบุเวลาเริ่มต้น–สิ้นสุด';
  }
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
    return expandConsecutiveDates(booking.dateIso, booking.endDateIso, 180);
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
  customStartTime?: string;
  customEndTime?: string;
}): BookingConflictHit[] {
  const active = params.existingBookings.filter(
    (b) =>
      b.id !== params.excludeBookingId &&
      b.roomId === params.roomId &&
      (b.status === 'ยืนยันการจอง' || b.status === 'รออนุมัติ')
  );
  const targetDateSet = new Set(params.dates);
  const targetSlotSet = new Set(params.slots);
  const hasCandidateCustom =
    isValidTimeHHmm(params.customStartTime) &&
    isValidTimeHHmm(params.customEndTime) &&
    timeHHmmToMinutes(params.customEndTime) > timeHHmmToMinutes(params.customStartTime);
  const candRange = hasCandidateCustom
    ? {
        start: timeHHmmToMinutes(params.customStartTime!),
        end: timeHHmmToMinutes(params.customEndTime!),
      }
    : null;
  const hits: BookingConflictHit[] = [];

  for (const existing of active) {
    const existingDates = getBookingCoveredDates(existing);
    const existingHasCustom =
      isValidTimeHHmm(existing.customStartTime) &&
      isValidTimeHHmm(existing.customEndTime) &&
      timeHHmmToMinutes(existing.customEndTime) > timeHHmmToMinutes(existing.customStartTime);

    for (const d of existingDates) {
      if (!targetDateSet.has(d)) continue;

      if (candRange || existingHasCustom) {
        const exRange = existingHasCustom
          ? {
              start: timeHHmmToMinutes(existing.customStartTime!),
              end: timeHHmmToMinutes(existing.customEndTime!),
            }
          : (() => {
              const exSlots = getBookingCoveredSlots(existing, params.allSlots);
              const parsed = parseSlotStartEndMinutes(existing.timeSlot, exSlots);
              return { start: parsed.startMinutes, end: parsed.endMinutes };
            })();
        const candidateRanges = candRange
          ? [candRange]
          : params.slots
              .map((s) => parseSingleSlotBounds(s))
              .filter((b): b is { start: number; end: number } => Boolean(b));

        const overlappingRange = candidateRanges.find(
          (r) => r.start < exRange.end && r.end > exRange.start
        );
        if (overlappingRange) {
          hits.push({
            dateIso: d,
            slot: existing.timeSlot,
            booking: existing,
          });
        }
        continue;
      }

      const existingSlots = getBookingCoveredSlots(existing, params.allSlots);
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
  const subject = `[ศศค. รพ.สุรินทร์] แจ้งผลการจองห้อง: ${decisionLabel} - ${booking.title}`;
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

export interface EquipmentAvailabilityInfo {
  item: RoomEquipmentItem;
  reservedCount: number;
  remainingCount: number;
}

export function getEquipmentAvailability(params: {
  equipmentCatalog: RoomEquipmentItem[];
  existingBookings: RoomBooking[];
  dates: string[];
  slots: string[];
  allSlots: string[];
  excludeBookingId?: string;
}): EquipmentAvailabilityInfo[] {
  const {
    equipmentCatalog,
    existingBookings,
    dates,
    slots,
    allSlots,
    excludeBookingId,
  } = params;
  const targetDateSet = new Set(dates);
  const targetSlotSet = new Set(slots);

  const overlappingBookings = existingBookings.filter((b) => {
    if (b.id === excludeBookingId) return false;
    if (b.status !== 'ยืนยันการจอง' && b.status !== 'รออนุมัติ') return false;
    if (!Array.isArray(b.requestedEquipment) || b.requestedEquipment.length === 0) return false;
    const bDates = getBookingCoveredDates(b);
    if (!bDates.some((d) => targetDateSet.has(d))) return false;
    const bSlots = getBookingCoveredSlots(b, allSlots);
    return bSlots.some((s) => targetSlotSet.has(s));
  });

  return equipmentCatalog.map((item) => {
    // Sum max concurrent reserved units across overlapping date+slot pairs
    let peakReserved = 0;
    for (const d of dates) {
      for (const s of slots) {
        let countForSlot = 0;
        for (const b of overlappingBookings) {
          const bDates = getBookingCoveredDates(b);
          const bSlots = getBookingCoveredSlots(b, allSlots);
          if (bDates.includes(d) && bSlots.includes(s)) {
            const req = b.requestedEquipment?.find((e) => e.equipmentId === item.id);
            if (req) countForSlot += Math.max(0, req.quantity);
          }
        }
        if (countForSlot > peakReserved) peakReserved = countForSlot;
      }
    }
    if (dates.length === 0 || slots.length === 0) {
      peakReserved = 0;
    }
    return {
      item,
      reservedCount: peakReserved,
      remainingCount: Math.max(0, item.totalUnits - peakReserved),
    };
  });
}

function getBangkokDateTimeParts(now = new Date()): { dateIso: string; minutesOfDay: number } {
  const bkkStr = now.toLocaleString('sv-SE', { timeZone: 'Asia/Bangkok' });
  const [datePart, timePart] = bkkStr.split(' ');
  const [hh, mm] = (timePart ?? '00:00:00').split(':').map(Number);
  return {
    dateIso: datePart ?? '',
    minutesOfDay: (Number.isFinite(hh) ? hh : 0) * 60 + (Number.isFinite(mm) ? mm : 0),
  };
}

export function parseSlotStartEndMinutes(
  timeSlot: string,
  coveredSlots?: string[]
): { startMinutes: number; endMinutes: number } {
  // Prefer explicit timeSlot if it clearly contains HH:mm - HH:mm
  const directMatches = Array.from(timeSlot.matchAll(/(\d{1,2}):(\d{2})/g));
  const source =
    directMatches.length >= 2
      ? timeSlot
      : Array.isArray(coveredSlots) && coveredSlots.length > 0
        ? `${coveredSlots[0]} | ${coveredSlots[coveredSlots.length - 1]}`
        : timeSlot;
  const matches = Array.from(source.matchAll(/(\d{1,2}):(\d{2})/g));
  if (matches.length >= 2) {
    const first = matches[0];
    const last = matches[matches.length - 1];
    const startMinutes = Number(first[1]) * 60 + Number(first[2]);
    const endMinutes = Number(last[1]) * 60 + Number(last[2]);
    return {
      startMinutes: Number.isFinite(startMinutes) ? startMinutes : 8 * 60,
      endMinutes: Number.isFinite(endMinutes) && endMinutes > startMinutes ? endMinutes : startMinutes + 120,
    };
  }
  return { startMinutes: 8 * 60, endMinutes: 10 * 60 };
}

export function isBookingNoShowOverdue(
  booking: RoomBooking,
  now = new Date(),
  graceMinutes = 20
): boolean {
  if (booking.status !== 'ยืนยันการจอง') return false;
  if (booking.checkedInAt || booking.autoReleasedAt) return false;
  const dates = getBookingCoveredDates(booking);
  const firstDate = dates[0] ?? booking.dateIso;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(firstDate)) return false;

  const { dateIso: todayBkk, minutesOfDay } = getBangkokDateTimeParts(now);
  if (firstDate < todayBkk) return true;
  if (firstDate > todayBkk) return false;
  const { startMinutes } = parseSlotStartEndMinutes(booking.timeSlot, booking.coveredTimeSlots);
  return minutesOfDay >= startMinutes + graceMinutes;
}

function escapeIcsText(raw: string): string {
  return raw
    .replace(/\\/g, '\\\\')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,')
    .replace(/\r?\n/g, '\\n');
}

function toUtcIcsTimestamp(dateIso: string, minutesOfDay: number): string {
  const [y, m, d] = dateIso.split('-').map(Number);
  // Asia/Bangkok is UTC+7
  const utcMs = Date.UTC(y, m - 1, d, 0, minutesOfDay - 7 * 60, 0);
  const dt = new Date(utcMs);
  const yyyy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  const hh = String(dt.getUTCHours()).padStart(2, '0');
  const min = String(dt.getUTCMinutes()).padStart(2, '0');
  return `${yyyy}${mm}${dd}T${hh}${min}00Z`;
}

export function generateRoomBookingIcs(
  booking: RoomBooking,
  roomName: string,
  location = 'ศูนย์แพทยศาสตรศึกษาชั้นคลินิก โรงพยาบาลสุรินทร์'
): string {
  const dates = getBookingCoveredDates(booking);
  const targetDate = dates[0] ?? booking.dateIso;
  const { startMinutes, endMinutes } = parseSlotStartEndMinutes(
    booking.timeSlot,
    booking.coveredTimeSlots
  );
  const dtStamp = toUtcIcsTimestamp(targetDate, startMinutes);
  const dtStart = toUtcIcsTimestamp(targetDate, startMinutes);
  const dtEnd = toUtcIcsTimestamp(targetDate, endMinutes);

  const equipmentLine =
    booking.requestedEquipment && booking.requestedEquipment.length > 0
      ? `อุปกรณ์โสต/คลินิก: ${booking.requestedEquipment
          .map((eq) => `${eq.equipmentName} (${eq.quantity})`)
          .join(', ')}`
      : '';
  const descriptionParts = [
    `วัตถุประสงค์: ${booking.purpose}`,
    booking.bookingReason ? `เหตุผล: ${booking.bookingReason}` : '',
    `ผู้ขอจอง: ${booking.bookedBy} (${booking.attendeesCount} คน)`,
    equipmentLine,
    dates.length > 1 ? `ครอบคลุมวันที่: ${dates.join(', ')}` : '',
    `รหัสอ้างอิง: ${booking.id}`,
  ].filter(Boolean);

  return [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//SurinMEC//RoomBookingPortal//TH',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${booking.id}@surinmec.hospital`,
    `DTSTAMP:${dtStamp}`,
    `DTSTART:${dtStart}`,
    `DTEND:${dtEnd}`,
    `SUMMARY:${escapeIcsText(`[ศศค. รพ.สุรินทร์] ${booking.title}`)}`,
    `LOCATION:${escapeIcsText(`${roomName} · ${location}`)}`,
    `DESCRIPTION:${escapeIcsText(descriptionParts.join('\n'))}`,
    'STATUS:CONFIRMED',
    'END:VEVENT',
    'END:VCALENDAR',
  ].join('\r\n');
}

export function downloadBookingIcs(
  booking: RoomBooking,
  roomName: string,
  location?: string
): void {
  const ics = generateRoomBookingIcs(booking, roomName, location);
  const blob = new Blob([ics], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `SurinMEC_Room_${booking.dateIso}_${booking.id}.ics`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function buildGoogleCalendarUrl(
  booking: RoomBooking,
  roomName: string,
  location = 'ศูนย์แพทยศาสตรศึกษาชั้นคลินิก โรงพยาบาลสุรินทร์'
): string {
  const dates = getBookingCoveredDates(booking);
  const targetDate = dates[0] ?? booking.dateIso;
  const { startMinutes, endMinutes } = parseSlotStartEndMinutes(
    booking.timeSlot,
    booking.coveredTimeSlots
  );
  const dtStart = toUtcIcsTimestamp(targetDate, startMinutes);
  const dtEnd = toUtcIcsTimestamp(targetDate, endMinutes);
  const details = [
    `ห้อง: ${roomName}`,
    `วัตถุประสงค์: ${booking.purpose}`,
    booking.bookingReason ? `เหตุผล: ${booking.bookingReason}` : '',
    `ผู้ขอจอง: ${booking.bookedBy} (${booking.attendeesCount} คน)`,
    `รหัสการจอง: ${booking.id}`,
  ]
    .filter(Boolean)
    .join('\n');

  const params = new URLSearchParams({
    action: 'TEMPLATE',
    text: `[ศศค. รพ.สุรินทร์] ${booking.title}`,
    dates: `${dtStart}/${dtEnd}`,
    details,
    location: `${roomName} · ${location}`,
  });
  return `https://calendar.google.com/calendar/render?${params.toString()}`;
}

export const ROOM_BOOKING_STAGE_LABELS: Record<RoomBookingNotificationStage, string> = {
  request_day: 'แจ้งเตือนในวันที่ขอจอง',
  day_before: 'แจ้งเตือนล่วงหน้า 1 วันก่อนถึงวันจอง',
  booking_day: 'แจ้งเตือนในวันที่จอง (วันใช้งานจริง)',
  approval_decision: 'แจ้งผลการพิจารณาคำขอจอง',
  booking_cancelled: 'แจ้งเตือนการยกเลิกการจองห้อง',
};

export function getBangkokTodayIso(now = new Date()): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Bangkok',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);
}

export function formatRoomBookingStageMessage(params: {
  stage: RoomBookingNotificationStage;
  booking: Pick<
    RoomBooking,
    | 'id'
    | 'title'
    | 'dateIso'
    | 'endDateIso'
    | 'bookingDates'
    | 'timeSlot'
    | 'durationMode'
    | 'purpose'
    | 'bookingReason'
    | 'bookedBy'
    | 'attendeesCount'
    | 'status'
    | 'recurrenceLabel'
    | 'requesterLineId'
  >;
  roomName: string;
  targetDateIso?: string;
  actorName: string;
  note?: string;
  lineGroupName?: string;
  customHeaderPrefix?: string;
  customFooterNote?: string;
}): { subject: string; lineText: string; emailBody: string; stageTitle: string } {
  const {
    stage,
    booking,
    roomName,
    targetDateIso,
    actorName,
    note,
    lineGroupName,
    customHeaderPrefix,
    customFooterNote,
  } = params;
  const dateSpan = formatBookingDateSpan(booking as RoomBooking);
  const durationLabel = booking.durationMode
    ? DURATION_MODE_LABELS[booking.durationMode]
    : 'รายช่วงเวลา';
  const focusDateThai = targetDateIso ? formatThaiDateShort(targetDateIso) : dateSpan;
  const groupTag = lineGroupName?.trim() || 'LINE กลุ่มประสานงานห้องประชุม ศศค.';
  const subjectPrefix = customHeaderPrefix?.trim() || 'ศศค. รพ.สุรินทร์';

  let stageTitle = 'แจ้งผลการจองห้อง';
  let subject = `[${subjectPrefix}] ${booking.status}: ${booking.title}`;
  if (stage === 'request_day') {
    stageTitle = 'แจ้งเตือนคำขอจองห้องใหม่ (วันที่ขอจอง)';
    subject = `[${subjectPrefix}] แจ้งเตือนวันที่ขอจองห้อง (${booking.status}): ${booking.title}`;
  } else if (stage === 'day_before') {
    stageTitle = `แจ้งเตือนล่วงหน้า 1 วันก่อนถึงวันจอง (ใช้งานพรุ่งนี้ ${focusDateThai})`;
    subject = `[${subjectPrefix}] แจ้งเตือนล่วงหน้า 1 วัน (${focusDateThai}): ${booking.title}`;
  } else if (stage === 'booking_day') {
    stageTitle = `แจ้งเตือนการใช้งานห้องวันนี้ (วันที่จอง ${focusDateThai})`;
    subject = `[${subjectPrefix}] แจ้งเตือนใช้งานห้องวันนี้ (${focusDateThai}): ${booking.title}`;
  } else if (stage === 'booking_cancelled') {
    stageTitle = 'แจ้งเตือนการยกเลิกการจองห้องประชุม (คืนช่วงเวลาว่างแล้ว)';
    subject = `[${subjectPrefix}] ยกเลิกการจองห้อง: ${booking.title}`;
  } else {
    stageTitle = `แจ้งผลการพิจารณาคำขอจองห้อง (${booking.status})`;
    subject = `[${subjectPrefix}] ${booking.status}: ${booking.title}`;
  }

  const lines = [
    `[${stageTitle}]`,
    `ระบบจองห้องเรียน/ห้องประชุม ${subjectPrefix}`,
    `ปลายทาง LINE กลุ่ม: ${groupTag}`,
    `สถานะรายการ: ${booking.status}`,
    `หัวข้อกิจกรรม: ${booking.title}`,
    `ห้องที่ใช้: ${roomName}`,
    targetDateIso && stage !== 'request_day' && stage !== 'booking_cancelled'
      ? `รอบวันที่แจ้งเตือน: ${focusDateThai} (ช่วงจองทั้งหมด: ${dateSpan})`
      : `วันที่ใช้งาน: ${dateSpan}${booking.recurrenceLabel ? ` (${booking.recurrenceLabel})` : ''}`,
    `ช่วงเวลา: ${booking.timeSlot} [${durationLabel}]`,
    `เหตุผลในการจอง: ${booking.bookingReason || booking.purpose}`,
    `ผู้ขอจอง: ${booking.bookedBy} (${booking.attendeesCount} คน)`,
    ...(booking.requesterLineId ? [`LINE ผู้ติดต่อ: ${booking.requesterLineId}`] : []),
    `${stage === 'booking_cancelled' ? 'ผู้ยกเลิกรายการ' : 'ผู้ดำเนินการ'}: ${actorName}`,
    ...(note ? [`หมายเหตุ: ${note}`] : []),
    `รหัสอ้างอิง: ${booking.id}`,
    ...(customFooterNote?.trim() ? [customFooterNote.trim()] : []),
  ];

  const text = lines.join('\n');
  return { subject, lineText: text, emailBody: text, stageTitle };
}

export interface PendingBookingReminderItem {
  booking: RoomBooking;
  stage: 'day_before' | 'booking_day';
  targetDateIso: string;
  dedupeKey: string;
}

export function findPendingBookingReminders(
  bookings: RoomBooking[],
  todayBangkokIso: string,
  options: { includeDayBefore: boolean; includeBookingDay: boolean }
): PendingBookingReminderItem[] {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(todayBangkokIso)) return [];
  const tomorrowIso = addDaysIso(todayBangkokIso, 1);
  const results: PendingBookingReminderItem[] = [];

  for (const booking of bookings) {
    if (booking.status !== 'ยืนยันการจอง' && booking.status !== 'รออนุมัติ') continue;
    const coveredDates = getBookingCoveredDates(booking);
    const sentKeys = new Set(Array.isArray(booking.reminderSentKeys) ? booking.reminderSentKeys : []);

    if (options.includeBookingDay && coveredDates.includes(todayBangkokIso)) {
      const dedupeKey = `booking_day:${todayBangkokIso}`;
      if (!sentKeys.has(dedupeKey)) {
        results.push({
          booking,
          stage: 'booking_day',
          targetDateIso: todayBangkokIso,
          dedupeKey,
        });
      }
    }

    if (options.includeDayBefore && coveredDates.includes(tomorrowIso)) {
      const dedupeKey = `day_before:${tomorrowIso}`;
      if (!sentKeys.has(dedupeKey)) {
        results.push({
          booking,
          stage: 'day_before',
          targetDateIso: tomorrowIso,
          dedupeKey,
        });
      }
    }
  }

  return results;
}

export function buildBatchRoomBookingReminderDigest(
  items: PendingBookingReminderItem[],
  rooms: RoomResource[],
  lineGroupName?: string
): { subject: string; body: string } {
  const groupTag = lineGroupName?.trim() || 'LINE กลุ่มประสานงานห้องประชุม ศศค.';
  const todayLabel = formatThaiDateShort(getBangkokTodayIso());
  const subject = `[ศศค. รพ.สุรินทร์] สรุปแจ้งเตือนห้องประชุม (${todayLabel}) จำนวน ${items.length} รายการ`;
  const lines: string[] = [
    `แจ้งเตือนการใช้ห้องเรียน/ห้องประชุม ศูนย์แพทยฯ รพ.สุรินทร์`,
    `กลุ่มปลายทาง: ${groupTag} · วันที่สรุป: ${todayLabel}`,
    `----------------------------------------`,
  ];
  items.forEach((item, idx) => {
    const roomName = rooms.find((r) => r.id === item.booking.roomId)?.name ?? item.booking.roomId;
    const stageTag =
      item.stage === 'booking_day'
        ? `วันนี้ (${formatThaiDateShort(item.targetDateIso)})`
        : `พรุ่งนี้ - ล่วงหน้า 1 วัน (${formatThaiDateShort(item.targetDateIso)})`;
    lines.push(
      `${idx + 1}. [${stageTag}] ${item.booking.title}`,
      `   ห้อง: ${roomName} · เวลา ${item.booking.timeSlot} · สถานะ: ${item.booking.status}`,
      `   ผู้ขอจอง: ${item.booking.bookedBy} (${item.booking.attendeesCount} คน) · เหตุผล: ${
        item.booking.bookingReason || item.booking.purpose
      }`
    );
  });
  return { subject, body: lines.join('\n') };
}

export function parseTimeSlotDurationHours(slot: string): number {
  const m = slot.match(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/);
  if (!m) return 2;
  const startMin = Number(m[1]) * 60 + Number(m[2]);
  const endMin = Number(m[3]) * 60 + Number(m[4]);
  const diff = (endMin - startMin) / 60;
  return diff > 0 && diff <= 14 ? diff : 2;
}

export interface RoomUsageStatItem {
  room: RoomResource;
  totalBookings: number;
  confirmedCount: number;
  pendingCount: number;
  cancelledOrRejectedCount: number;
  checkedInCount: number;
  multiDayBookingsCount: number;
  uniqueBookedDays: number;
  totalSlotSessions: number;
  totalHours: number;
  occupancyPercent: number;
  totalAttendees: number;
  avgAttendees: number;
  capacityFillPercent: number;
  peakSlot: string | null;
  peakSlotCount: number;
  purposeCounts: {
    study: number;
    conference: number;
    osce: number;
  };
}

export interface RoomUsageAnalyticsSummary {
  roomStats: RoomUsageStatItem[];
  totalBookings: number;
  confirmedCount: number;
  pendingCount: number;
  totalHours: number;
  totalSlotSessions: number;
  totalAttendees: number;
  avgOccupancyPercent: number;
  topUtilizedRoom: RoomUsageStatItem | null;
  slotDemand: Array<{ slot: string; count: number }>;
  purposeTotals: { study: number; conference: number; osce: number };
  benchmarkDays: number;
}

export function computeRoomUsageAnalytics(params: {
  rooms: RoomResource[];
  bookings: RoomBooking[];
  allSlots: string[];
  filterStartIso?: string;
  filterEndIso?: string;
}): RoomUsageAnalyticsSummary {
  const { rooms, bookings, allSlots, filterStartIso, filterEndIso } = params;
  const hasRange = Boolean(filterStartIso && filterEndIso && filterEndIso >= filterStartIso);

  const inRangeDate = (d: string) => {
    if (!hasRange) return true;
    return d >= (filterStartIso as string) && d <= (filterEndIso as string);
  };

  let benchmarkDays = 14;
  if (hasRange && filterStartIso && filterEndIso) {
    const span = expandConsecutiveDates(filterStartIso, filterEndIso, 365).length;
    benchmarkDays = Math.max(1, span);
  } else {
    const uniqueAllDates = new Set<string>();
    for (const b of bookings) {
      if (b.status === 'ยกเลิกแล้ว' || b.status === 'ไม่อนุมัติ') continue;
      for (const d of getBookingCoveredDates(b)) uniqueAllDates.add(d);
    }
    benchmarkDays = Math.max(7, uniqueAllDates.size);
  }

  const globalSlotMap = new Map<string, number>();
  allSlots.forEach((s) => globalSlotMap.set(s, 0));

  const roomStats: RoomUsageStatItem[] = rooms.map((room) => {
    const roomBookings = bookings.filter((b) => b.roomId === room.id);
    let confirmedCount = 0;
    let pendingCount = 0;
    let cancelledOrRejectedCount = 0;
    let checkedInCount = 0;
    let multiDayBookingsCount = 0;
    let totalSlotSessions = 0;
    let totalHours = 0;
    let totalAttendees = 0;
    let activeAttendeeCountDivisor = 0;
    const uniqueDaySet = new Set<string>();
    const slotCountMap = new Map<string, number>();
    const purposeCounts = { study: 0, conference: 0, osce: 0 };

    for (const booking of roomBookings) {
      const coveredDates = getBookingCoveredDates(booking).filter(inRangeDate);
      if (coveredDates.length === 0) continue;

      if (booking.status === 'ยกเลิกแล้ว' || booking.status === 'ไม่อนุมัติ') {
        cancelledOrRejectedCount += 1;
        continue;
      }

      if (booking.status === 'ยืนยันการจอง') confirmedCount += 1;
      else if (booking.status === 'รออนุมัติ') pendingCount += 1;

      if (booking.checkedInAt) checkedInCount += 1;
      if (coveredDates.length > 1 || booking.durationMode === 'multi_day') {
        multiDayBookingsCount += 1;
      }

      totalAttendees += Math.max(0, Number(booking.attendeesCount) || 0);
      activeAttendeeCountDivisor += 1;

      if (booking.purpose === 'กลุ่มติว / Study Group') purposeCounts.study += 1;
      else if (booking.purpose === 'ประชุมวิชาการ / Journal Club') purposeCounts.conference += 1;
      else purposeCounts.osce += 1;

      const slots = getBookingCoveredSlots(booking, allSlots);
      for (const d of coveredDates) {
        uniqueDaySet.add(d);
      }

      const dayWeight = coveredDates.length;
      for (const slot of slots) {
        totalSlotSessions += dayWeight;
        totalHours += parseTimeSlotDurationHours(slot) * dayWeight;
        slotCountMap.set(slot, (slotCountMap.get(slot) ?? 0) + dayWeight);
        globalSlotMap.set(slot, (globalSlotMap.get(slot) ?? 0) + dayWeight);
      }
    }

    let peakSlot: string | null = null;
    let peakSlotCount = 0;
    for (const [slot, cnt] of slotCountMap.entries()) {
      if (cnt > peakSlotCount) {
        peakSlot = slot;
        peakSlotCount = cnt;
      }
    }

    const totalPossibleSlots = Math.max(1, benchmarkDays * Math.max(1, allSlots.length));
    const occupancyPercent = Math.min(
      100,
      Math.round((totalSlotSessions / totalPossibleSlots) * 1000) / 10
    );
    const avgAttendees =
      activeAttendeeCountDivisor > 0
        ? Math.round(totalAttendees / activeAttendeeCountDivisor)
        : 0;
    const capacityFillPercent =
      room.capacity > 0 ? Math.min(100, Math.round((avgAttendees / room.capacity) * 100)) : 0;

    return {
      room,
      totalBookings: confirmedCount + pendingCount,
      confirmedCount,
      pendingCount,
      cancelledOrRejectedCount,
      checkedInCount,
      multiDayBookingsCount,
      uniqueBookedDays: uniqueDaySet.size,
      totalSlotSessions,
      totalHours: Math.round(totalHours * 10) / 10,
      occupancyPercent,
      totalAttendees,
      avgAttendees,
      capacityFillPercent,
      peakSlot,
      peakSlotCount,
      purposeCounts,
    };
  });

  const sortedByUsage = [...roomStats].sort(
    (a, b) => b.totalHours - a.totalHours || b.totalBookings - a.totalBookings
  );
  const topUtilizedRoom =
    sortedByUsage.length > 0 && sortedByUsage[0].totalSlotSessions > 0
      ? sortedByUsage[0]
      : null;

  const totalBookings = roomStats.reduce((sum, r) => sum + r.totalBookings, 0);
  const confirmedCount = roomStats.reduce((sum, r) => sum + r.confirmedCount, 0);
  const pendingCount = roomStats.reduce((sum, r) => sum + r.pendingCount, 0);
  const totalHours = Math.round(roomStats.reduce((sum, r) => sum + r.totalHours, 0) * 10) / 10;
  const totalSlotSessions = roomStats.reduce((sum, r) => sum + r.totalSlotSessions, 0);
  const totalAttendees = roomStats.reduce((sum, r) => sum + r.totalAttendees, 0);
  const avgOccupancyPercent =
    roomStats.length > 0
      ? Math.round(
          (roomStats.reduce((sum, r) => sum + r.occupancyPercent, 0) / roomStats.length) * 10
        ) / 10
      : 0;

  const slotDemand = allSlots.map((slot) => ({
    slot,
    count: globalSlotMap.get(slot) ?? 0,
  }));

  const purposeTotals = roomStats.reduce(
    (acc, r) => ({
      study: acc.study + r.purposeCounts.study,
      conference: acc.conference + r.purposeCounts.conference,
      osce: acc.osce + r.purposeCounts.osce,
    }),
    { study: 0, conference: 0, osce: 0 }
  );

  return {
    roomStats,
    totalBookings,
    confirmedCount,
    pendingCount,
    totalHours,
    totalSlotSessions,
    totalAttendees,
    avgOccupancyPercent,
    topUtilizedRoom,
    slotDemand,
    purposeTotals,
    benchmarkDays,
  };
}
