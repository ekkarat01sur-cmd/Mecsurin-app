import {
  ActivityCalendarEvent,
  ConferenceEvent,
  DutyShift,
  OsceExam,
  RoomBooking,
  RoomResource,
} from '../types/medicalSchool';
import { getBookingCoveredDates, getBookingCoveredSlots } from './roomBookingUtils';

const DEFAULT_SLOTS = [
  '08:00 - 10:00',
  '10:00 - 12:00',
  '13:00 - 15:00',
  '15:00 - 17:00',
  '17:00 - 20:00',
];

function escapeIcsText(raw: string): string {
  return raw
    .replace(/\\/g, '\\\\')
    .replace(/\r?\n/g, '\\n')
    .replace(/,/g, '\\,')
    .replace(/;/g, '\\;');
}

function toIcsUtcStamp(date: Date = new Date()): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return (
    `${date.getUTCFullYear()}${pad(date.getUTCMonth() + 1)}${pad(date.getUTCDate())}` +
    `T${pad(date.getUTCHours())}${pad(date.getUTCMinutes())}${pad(date.getUTCSeconds())}Z`
  );
}

function parseTimeRange(rangeStr: string): { startHHMM: string; endHHMM: string } {
  const matches = rangeStr.match(/\d{1,2}[:.]\d{2}/g);
  if (matches && matches.length >= 2) {
    const normalize = (t: string) => {
      const [h, m] = t.replace('.', ':').split(':');
      return `${h.padStart(2, '0')}${m.padStart(2, '0')}00`;
    };
    return {
      startHHMM: normalize(matches[0]),
      endHHMM: normalize(matches[1]),
    };
  }
  if (matches && matches.length === 1) {
    const [h, m] = matches[0].replace('.', ':').split(':');
    const endHour = String((Number(h) + 1) % 24).padStart(2, '0');
    return {
      startHHMM: `${h.padStart(2, '0')}${m.padStart(2, '0')}00`,
      endHHMM: `${endHour}${m.padStart(2, '0')}00`,
    };
  }
  return { startHHMM: '080000', endHHMM: '160000' };
}

function isoDateCompact(isoDate: string): string {
  return isoDate.replace(/[^0-9]/g, '').slice(0, 8) || toIcsUtcStamp().slice(0, 8);
}

export interface IcsEventInput {
  uid: string;
  title: string;
  dateIso: string;
  timeRange: string;
  location?: string;
  description?: string;
}

export function buildIcsCalendarText(
  calendarTitle: string,
  events: IcsEventInput[]
): string {
  const stamp = toIcsUtcStamp();
  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Surin Hospital MEC//Clinical Education Portal//TH',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(calendarTitle)}`,
    'X-WR-TIMEZONE:Asia/Bangkok',
  ];

  for (const ev of events) {
    const compactDate = isoDateCompact(ev.dateIso);
    const { startHHMM, endHHMM } = parseTimeRange(ev.timeRange);
    lines.push('BEGIN:VEVENT');
    lines.push(`UID:${escapeIcsText(ev.uid)}@surin-mec.local`);
    lines.push(`DTSTAMP:${stamp}`);
    lines.push(`DTSTART;TZID=Asia/Bangkok:${compactDate}T${startHHMM}`);
    lines.push(`DTEND;TZID=Asia/Bangkok:${compactDate}T${endHHMM}`);
    lines.push(`SUMMARY:${escapeIcsText(ev.title)}`);
    if (ev.location) {
      lines.push(`LOCATION:${escapeIcsText(ev.location)}`);
    }
    if (ev.description) {
      lines.push(`DESCRIPTION:${escapeIcsText(ev.description)}`);
    }
    lines.push('END:VEVENT');
  }

  lines.push('END:VCALENDAR');
  return lines.join('\r\n');
}

export function downloadIcsFile(filename: string, icsText: string): void {
  const blob = new Blob([icsText], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.ics') ? filename : `${filename}.ics`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

export function exportRoomBookingToIcs(
  booking: RoomBooking,
  rooms: RoomResource[]
): void {
  const room = rooms.find((r) => r.id === booking.roomId);
  const dates = getBookingCoveredDates(booking);
  const slots = getBookingCoveredSlots(booking, DEFAULT_SLOTS);
  const firstStart = slots[0]?.split('-')[0]?.trim() || '08:00';
  const lastEnd = slots[slots.length - 1]?.split('-')[1]?.trim() || '16:00';
  const events: IcsEventInput[] = dates.map((d: string, idx: number) => ({
    uid: `room-${booking.id}-${idx + 1}`,
    title: `[ศศค.สุรินทร์] ${booking.title}`,
    dateIso: d,
    timeRange: `${firstStart} - ${lastEnd}`,
    location: room ? `${room.name} (${room.location})` : booking.roomId,
    description: `ผู้จอง: ${booking.bookedBy} · เหตุผล: ${booking.bookingReason || booking.purpose} · สถานะ: ${booking.status}`,
  }));
  const ics = buildIcsCalendarText('ตารางจองห้อง ศศค. รพ.สุรินทร์', events);
  downloadIcsFile(`surin-mec-room-${booking.id}.ics`, ics);
}

export function exportDutyShiftsToIcs(shifts: DutyShift[]): void {
  const todayIso = new Date().toISOString().slice(0, 10);
  const events: IcsEventInput[] = shifts.map((s) => ({
    uid: `shift-${s.id}`,
    title: `[เวรคลินิก] ${s.shiftType} · ${s.department}`,
    dateIso: s.isoDate || todayIso,
    timeRange: s.timeRange,
    location: s.wardOrUnit,
    description: `ผู้ปฏิบัติงาน: ${s.assignedStudent} (ชั้นปี ${s.studentYear}) · อาจารย์กำกับ: ${s.supervisingStaff}`,
  }));
  const ics = buildIcsCalendarText('ตารางเวรคลินิก ศศค. รพ.สุรินทร์', events);
  downloadIcsFile('surin-mec-duty-shifts.ics', ics);
}

export function exportAcademicActivitiesToIcs(
  activities: ActivityCalendarEvent[],
  conferences: ConferenceEvent[],
  exams: OsceExam[]
): void {
  const todayIso = new Date().toISOString().slice(0, 10);
  const events: IcsEventInput[] = [
    ...activities.map((a) => ({
      uid: `act-${a.id}`,
      title: `[กิจกรรม ศศค.] ${a.title}`,
      dateIso: a.isoDate || todayIso,
      timeRange: a.timeRange || '08:30 - 16:00',
      location: a.location,
      description: `${a.category} · หน่วยงาน: ${a.organizer} · ${a.description}`,
    })),
    ...conferences.map((c) => ({
      uid: `conf-${c.id}`,
      title: `[ประชุมวิชาการ] ${c.title}`,
      dateIso: todayIso,
      timeRange: c.time,
      location: c.location,
      description: `${c.department} · วิทยากร: ${c.speaker}`,
    })),
    ...exams.map((ex, i) => ({
      uid: `exam-${ex.id}-${i}`,
      title: `[สอบ ${ex.format}] ${ex.title}`,
      dateIso: todayIso,
      timeRange: ex.time,
      location: ex.location,
      description: `${ex.cohort} · ${ex.stations} สถานี (${ex.status})`,
    })),
  ];
  const ics = buildIcsCalendarText('ปฏิทินการศึกษาและวิชาการ ศศค. รพ.สุรินทร์', events);
  downloadIcsFile('surin-mec-academic-calendar.ics', ics);
}
