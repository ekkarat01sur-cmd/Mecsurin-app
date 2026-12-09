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
  const source =
    Array.isArray(coveredSlots) && coveredSlots.length > 0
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
    `SUMMARY:${escapeIcsText(`[ศพค. รพ.สุรินทร์] ${booking.title}`)}`,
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
    text: `[ศพค. รพ.สุรินทร์] ${booking.title}`,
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
}): { subject: string; lineText: string; emailBody: string; stageTitle: string } {
  const { stage, booking, roomName, targetDateIso, actorName, note, lineGroupName } = params;
  const dateSpan = formatBookingDateSpan(booking as RoomBooking);
  const durationLabel = booking.durationMode
    ? DURATION_MODE_LABELS[booking.durationMode]
    : 'รายช่วงเวลา';
  const focusDateThai = targetDateIso ? formatThaiDateShort(targetDateIso) : dateSpan;
  const groupTag = lineGroupName?.trim() || 'LINE กลุ่มประสานงานห้องประชุม ศพค.';

  let stageTitle = 'แจ้งผลการจองห้อง';
  let subject = `[ศพค. รพ.สุรินทร์] ${booking.status}: ${booking.title}`;
  if (stage === 'request_day') {
    stageTitle = 'แจ้งเตือนคำขอจองห้องใหม่ (วันที่ขอจอง)';
    subject = `[ศพค. รพ.สุรินทร์] แจ้งเตือนวันที่ขอจองห้อง (${booking.status}): ${booking.title}`;
  } else if (stage === 'day_before') {
    stageTitle = `แจ้งเตือนล่วงหน้า 1 วันก่อนถึงวันจอง (ใช้งานพรุ่งนี้ ${focusDateThai})`;
    subject = `[ศพค. รพ.สุรินทร์] แจ้งเตือนล่วงหน้า 1 วัน (${focusDateThai}): ${booking.title}`;
  } else if (stage === 'booking_day') {
    stageTitle = `แจ้งเตือนการใช้งานห้องวันนี้ (วันที่จอง ${focusDateThai})`;
    subject = `[ศพค. รพ.สุรินทร์] แจ้งเตือนใช้งานห้องวันนี้ (${focusDateThai}): ${booking.title}`;
  } else {
    stageTitle = `แจ้งผลการพิจารณาคำขอจองห้อง (${booking.status})`;
    subject = `[ศพค. รพ.สุรินทร์] ${booking.status}: ${booking.title}`;
  }

  const lines = [
    `[${stageTitle}]`,
    `ระบบจองห้องเรียน/ห้องประชุม ศูนย์แพทยฯ รพ.สุรินทร์`,
    `ปลายทาง LINE กลุ่ม: ${groupTag}`,
    `สถานะรายการ: ${booking.status}`,
    `หัวข้อกิจกรรม: ${booking.title}`,
    `ห้องที่ใช้: ${roomName}`,
    targetDateIso && stage !== 'request_day'
      ? `รอบวันที่แจ้งเตือน: ${focusDateThai} (ช่วงจองทั้งหมด: ${dateSpan})`
      : `วันที่ใช้งาน: ${dateSpan}${booking.recurrenceLabel ? ` (${booking.recurrenceLabel})` : ''}`,
    `ช่วงเวลา: ${booking.timeSlot} [${durationLabel}]`,
    `เหตุผลในการจอง: ${booking.bookingReason || booking.purpose}`,
    `ผู้ขอจอง: ${booking.bookedBy} (${booking.attendeesCount} คน)`,
    ...(booking.requesterLineId ? [`LINE ผู้ติดต่อ: ${booking.requesterLineId}`] : []),
    `ผู้ดำเนินการ: ${actorName}`,
    ...(note ? [`หมายเหตุ: ${note}`] : []),
    `รหัสอ้างอิง: ${booking.id}`,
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
  const groupTag = lineGroupName?.trim() || 'LINE กลุ่มประสานงานห้องประชุม ศพค.';
  const todayLabel = formatThaiDateShort(getBangkokTodayIso());
  const subject = `[ศพค. รพ.สุรินทร์] สรุปแจ้งเตือนห้องประชุม (${todayLabel}) จำนวน ${items.length} รายการ`;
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
