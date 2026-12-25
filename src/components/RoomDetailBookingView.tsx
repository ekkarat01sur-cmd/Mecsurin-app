import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  Building2,
  Calendar,
  CalendarPlus,
  CalendarRange,
  Check,
  CheckCircle2,
  Clock,
  ExternalLink,
  Lock,
  Mail,
  MapPin,
  MessageSquare,
  Minus,
  Paperclip,
  Plus,
  QrCode,
  Send,
  ShieldAlert,
  Sparkles,
  Upload,
  Users,
  Wrench,
} from 'lucide-react';
import {
  NotificationChannelSettings,
  RoomBooking,
  RoomBookingDurationMode,
  RoomEquipmentItem,
  RoomEquipmentRequestItem,
  RoomResource,
  UserRole,
} from '../types/medicalSchool';
import { sanitizeAttachmentUrl, validatePdfFileAndReadDataUrl } from '../utils/attachmentUtils';
import {
  addDaysIso,
  buildGoogleCalendarUrl,
  buildTimeSlotDisplayLabel,
  computeRoomUsageAnalytics,
  downloadBookingIcs,
  DURATION_MODE_LABELS,
  expandConsecutiveDates,
  expandWeeklyDates,
  findBookingConflicts,
  formatBookingDateSpan,
  formatMinutesDurationThai,
  formatThaiDateShort,
  getBookingCoveredDates,
  getBookingCoveredSlots,
  getEquipmentAvailability,
  isValidTimeHHmm,
  resolveCoveredTimeSlots,
  timeHHmmToMinutes,
} from '../utils/roomBookingUtils';
import { ResilientImage } from './ResilientImage';
import type { NewRoomBookingInput } from './ResourceBookingPanel';

const ROOM_TYPE_LABELS: Record<RoomResource['roomType'], string> = {
  'Conference Room': 'ห้องประชุมวิชาการ',
  'Study Group Room': 'ห้องติวกลุ่มย่อย',
  'Simulation Briefing': 'ห้องเตรียม OSCE / Sim',
};

interface RoomDetailBookingViewProps {
  room: RoomResource;
  role: UserRole;
  isAuthenticated: boolean;
  currentUserName: string;
  defaultUserEmail?: string;
  timeSlots: string[];
  bookings: RoomBooking[];
  equipmentCatalog: RoomEquipmentItem[];
  selectedDate: string;
  initialPresetMode?: RoomBookingDurationMode;
  initialPresetSlot?: string;
  notificationSettings?: NotificationChannelSettings;
  onBack: () => void;
  onBookRoom: (booking: NewRoomBookingInput) => boolean;
  onCancelBooking: (bookingId: string) => void;
  onOpenQrModal: (room: RoomResource) => void;
  onOpenAdminRooms?: () => void;
  onRequireLogin?: () => void;
}

export function RoomDetailBookingView({
  room,
  role,
  isAuthenticated,
  currentUserName,
  defaultUserEmail = '',
  timeSlots,
  bookings,
  equipmentCatalog,
  selectedDate,
  initialPresetMode = 'single_slot',
  initialPresetSlot,
  notificationSettings,
  onBack,
  onBookRoom,
  onCancelBooking,
  onOpenQrModal,
  onOpenAdminRooms,
  onRequireLogin,
}: RoomDetailBookingViewProps) {
  const galleryImages = useMemo(() => {
    const raw = [
      ...(room.photoUrl ? [room.photoUrl] : []),
      ...(Array.isArray(room.galleryUrls) ? room.galleryUrls : []),
    ]
      .map((u) => u.trim())
      .filter(Boolean);
    return Array.from(new Set(raw));
  }, [room.photoUrl, room.galleryUrls]);

  const [activePhotoIndex, setActivePhotoIndex] = useState(0);
  const [horizonStartDate, setHorizonStartDate] = useState<string>(selectedDate);

  // Direct Inline Booking Form state
  const [draftDurationMode, setDraftDurationMode] =
    useState<RoomBookingDurationMode>(initialPresetMode);
  const [draftDateIso, setDraftDateIso] = useState<string>(selectedDate);
  const [draftEndDateIso, setDraftEndDateIso] = useState<string>(addDaysIso(selectedDate, 2));
  const [draftMultiPattern, setDraftMultiPattern] = useState<'consecutive' | 'weekly'>('consecutive');
  const [draftMultiDailyScope, setDraftMultiDailyScope] = useState<
    'full_day' | 'half_morning' | 'half_afternoon' | 'single_slot' | 'custom_time'
  >('full_day');
  const [draftCustomStartTime, setDraftCustomStartTime] = useState<string>('09:00');
  const [draftCustomEndTime, setDraftCustomEndTime] = useState<string>('11:00');
  const [draftWeeklyCount, setDraftWeeklyCount] = useState<number>(4);
  const [draftSelectedSlots, setDraftSelectedSlots] = useState<string[]>([
    initialPresetSlot || timeSlots[0] || '08:00 - 10:00',
  ]);
  const [draftTitle, setDraftTitle] = useState<string>('');
  const [draftBookingReason, setDraftBookingReason] = useState<string>('');
  const [draftPurpose, setDraftPurpose] = useState<RoomBooking['purpose']>(
    role === 'faculty' ? 'ประชุมวิชาการ / Journal Club' : 'กลุ่มติว / Study Group'
  );
  const [draftAttendees, setDraftAttendees] = useState<number>(Math.min(8, room.capacity));
  const [draftRequesterEmail, setDraftRequesterEmail] = useState<string>(defaultUserEmail);
  const [draftRequesterLineId, setDraftRequesterLineId] = useState<string>('');
  const [draftRequesterTelegramChatId, setDraftRequesterTelegramChatId] = useState<string>('');
  const [draftEquipmentQty, setDraftEquipmentQty] = useState<Record<string, number>>({});
  const [draftAttachmentUrl, setDraftAttachmentUrl] = useState<string>('');
  const [draftAttachmentName, setDraftAttachmentName] = useState<string>('');
  const [draftAttachmentError, setDraftAttachmentError] = useState<string>('');
  const [bookingError, setBookingError] = useState<string>('');
  const [justBookedSnapshot, setJustBookedSnapshot] = useState<RoomBooking | null>(null);

  const inlinePdfRef = useRef<HTMLInputElement | null>(null);
  const formPanelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setActivePhotoIndex(0);
    setDraftAttendees((prev) => Math.min(Math.max(1, prev), room.capacity));
    setBookingError('');
  }, [room.id, room.capacity]);

  const isMaintenance = room.roomStatus === 'ปิดปรับปรุง';
  const canManageAllBookings =
    isAuthenticated && (role === 'faculty' || role === 'course_officer' || role === 'admin');

  const activeBookingsForRoom = useMemo(
    () =>
      bookings
        .filter(
          (b) =>
            b.roomId === room.id &&
            (b.status === 'ยืนยันการจอง' || b.status === 'รออนุมัติ')
        )
        .sort((a, b) => a.dateIso.localeCompare(b.dateIso)),
    [bookings, room.id]
  );

  const roomAnalytics = useMemo(() => {
    const summary = computeRoomUsageAnalytics({
      rooms: [room],
      bookings,
      allSlots: timeSlots,
    });
    return summary.roomStats[0];
  }, [room, bookings, timeSlots]);

  const horizonDates = useMemo(
    () => Array.from({ length: 7 }, (_, i) => addDaysIso(horizonStartDate, i)),
    [horizonStartDate]
  );

  const findSlotBooking = (dateIso: string, slot: string) =>
    activeBookingsForRoom.find(
      (b) =>
        getBookingCoveredDates(b).includes(dateIso) &&
        getBookingCoveredSlots(b, timeSlots).includes(slot)
    );

  // Live candidate computation for non-double-booking validation
  const computedDraftDates = useMemo(() => {
    if (draftDurationMode !== 'multi_day') {
      return draftDateIso ? [draftDateIso] : [];
    }
    if (draftMultiPattern === 'weekly') {
      return expandWeeklyDates(draftDateIso, draftWeeklyCount);
    }
    return expandConsecutiveDates(draftDateIso, draftEndDateIso, 180);
  }, [draftDurationMode, draftDateIso, draftEndDateIso, draftMultiPattern, draftWeeklyCount]);

  const effectiveDraftMode =
    draftDurationMode === 'multi_day' ? draftMultiDailyScope : draftDurationMode;
  const isCustomTimeDraft = effectiveDraftMode === 'custom_time';
  const customTimeInvalid =
    isCustomTimeDraft &&
    (!isValidTimeHHmm(draftCustomStartTime) ||
      !isValidTimeHHmm(draftCustomEndTime) ||
      timeHHmmToMinutes(draftCustomEndTime) <= timeHHmmToMinutes(draftCustomStartTime));
  const customTimeDurationLabel =
    isCustomTimeDraft && !customTimeInvalid
      ? formatMinutesDurationThai(draftCustomStartTime, draftCustomEndTime)
      : '';

  const computedDraftSlots = useMemo(() => {
    return resolveCoveredTimeSlots(
      effectiveDraftMode,
      draftSelectedSlots,
      timeSlots,
      isCustomTimeDraft ? draftCustomStartTime : undefined,
      isCustomTimeDraft ? draftCustomEndTime : undefined
    );
  }, [
    effectiveDraftMode,
    draftSelectedSlots,
    timeSlots,
    isCustomTimeDraft,
    draftCustomStartTime,
    draftCustomEndTime,
  ]);

  const draftConflicts = useMemo(() => {
    if (computedDraftDates.length === 0 || computedDraftSlots.length === 0) return [];
    if (customTimeInvalid) return [];
    return findBookingConflicts({
      roomId: room.id,
      dates: computedDraftDates,
      slots: computedDraftSlots,
      existingBookings: bookings,
      allSlots: timeSlots,
      customStartTime: isCustomTimeDraft ? draftCustomStartTime : undefined,
      customEndTime: isCustomTimeDraft ? draftCustomEndTime : undefined,
    });
  }, [
    room.id,
    computedDraftDates,
    computedDraftSlots,
    bookings,
    timeSlots,
    customTimeInvalid,
    isCustomTimeDraft,
    draftCustomStartTime,
    draftCustomEndTime,
  ]);

  const draftEquipmentAvailability = useMemo(() => {
    if (equipmentCatalog.length === 0) return [];
    return getEquipmentAvailability({
      equipmentCatalog,
      existingBookings: bookings,
      dates: computedDraftDates,
      slots: computedDraftSlots,
      allSlots: timeSlots,
    });
  }, [equipmentCatalog, bookings, computedDraftDates, computedDraftSlots, timeSlots]);

  const toggleDraftSlot = (slot: string) => {
    setBookingError('');
    setJustBookedSnapshot(null);
    setDraftSelectedSlots((prev) => {
      if (prev.includes(slot)) {
        return prev.length > 1 ? prev.filter((s) => s !== slot) : prev;
      }
      return timeSlots.filter((s) => prev.includes(s) || s === slot);
    });
  };

  const handleSelectMatrixFreeSlot = (dateIso: string, slot: string) => {
    setDraftDurationMode('single_slot');
    setDraftDateIso(dateIso);
    setDraftSelectedSlots([slot]);
    setBookingError('');
    setJustBookedSnapshot(null);
    formPanelRef.current?.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  const handleSubmitDirectBooking = (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated) {
      onRequireLogin?.();
      return;
    }
    if (isMaintenance) {
      setBookingError('ห้องนี้กำลังปิดปรับปรุงชั่วคราว ไม่สามารถทำรายการจองได้');
      return;
    }

    const trimmedTitle = draftTitle.trim();
    const trimmedReason = draftBookingReason.trim();
    if (!trimmedTitle) {
      setBookingError('กรุณาระบุหัวข้อกิจกรรม / รายวิชา / ชื่อกลุ่มติว');
      return;
    }
    if (trimmedReason.length < 6) {
      setBookingError('กรุณาระบุเหตุผลและความจำเป็นในการขอใช้ห้อง (อย่างน้อย 6 ตัวอักษร)');
      return;
    }
    if (computedDraftDates.length === 0) {
      setBookingError('กรุณาเลือกวันที่ใช้งานให้ถูกต้อง');
      return;
    }
    if (
      draftDurationMode === 'multi_day' &&
      draftMultiPattern === 'consecutive' &&
      draftEndDateIso < draftDateIso
    ) {
      setBookingError('วันที่สิ้นสุดต้องไม่น้อยกว่าวันที่เริ่มต้น');
      return;
    }
    if (draftAttendees > room.capacity) {
      setBookingError(`จำนวนผู้เข้าร่วมเกินความจุของห้อง (${room.capacity} ที่นั่ง)`);
      return;
    }

    const cleanEmail = draftRequesterEmail.trim();
    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) {
      setBookingError('รูปแบบอีเมลรับผลแจ้งเตือนไม่ถูกต้อง');
      return;
    }

    const cleanTelegram = draftRequesterTelegramChatId.trim();
    if (cleanTelegram && !/^(?:@[a-zA-Z0-9_]{5,32}|-?\d{5,20})$/.test(cleanTelegram)) {
      setBookingError('รูปแบบ Telegram Chat ID ไม่ถูกต้อง (ระบุเป็นตัวเลข เช่น 123456789 หรือ @username)');
      return;
    }

    if (customTimeInvalid) {
      setBookingError('กรุณาระบุเวลาเริ่มต้นและเวลาสิ้นสุดให้ถูกต้อง (เวลาสิ้นสุดต้องมากกว่าเวลาเริ่มต้น)');
      return;
    }

    if (draftConflicts.length > 0) {
      const firstHit = draftConflicts[0];
      setBookingError(
        `ไม่สามารถจองซ้ำได้: พบช่วงเวลาทับซ้อน ${draftConflicts.length} ช่วงเวลา เช่น ${formatThaiDateShort(
          firstHit.dateIso
        )} เวลา ${firstHit.slot} น. (${firstHit.booking.title})`
      );
      return;
    }

    const requestedEquipment: RoomEquipmentRequestItem[] = [];
    for (const info of draftEquipmentAvailability) {
      const qty = draftEquipmentQty[info.item.id] ?? 0;
      if (qty > 0) {
        if (qty > info.remainingCount) {
          setBookingError(
            `อุปกรณ์ "${info.item.name}" คงเหลือไม่เพียงพอในช่วงเวลาที่เลือก (เหลือ ${info.remainingCount} ชุด)`
          );
          return;
        }
        requestedEquipment.push({
          equipmentId: info.item.id,
          equipmentName: info.item.name,
          quantity: qty,
        });
      }
    }

    const trimmedAttach = draftAttachmentUrl.trim();
    const safeAttachUrl = trimmedAttach ? sanitizeAttachmentUrl(trimmedAttach) : '';
    if (trimmedAttach && !safeAttachUrl) {
      setBookingError('ลิงก์เอกสารแนบไม่ถูกต้อง (รองรับเฉพาะ https://, http:// หรือไฟล์ .pdf)');
      return;
    }

    const displayTimeLabel = buildTimeSlotDisplayLabel(
      effectiveDraftMode,
      computedDraftSlots,
      isCustomTimeDraft ? draftCustomStartTime : undefined,
      isCustomTimeDraft ? draftCustomEndTime : undefined
    );
    const endDateIso = computedDraftDates[computedDraftDates.length - 1] ?? draftDateIso;
    const recurrenceLabel =
      draftDurationMode === 'multi_day'
        ? draftMultiPattern === 'weekly'
          ? `ระยะยาวรายสัปดาห์ (${computedDraftDates.length} สัปดาห์)`
          : `ต่อเนื่องหลายวัน (${computedDraftDates.length} วัน)`
        : DURATION_MODE_LABELS[draftDurationMode];

    const payload: NewRoomBookingInput = {
      roomId: room.id,
      dateIso: draftDateIso,
      endDateIso,
      timeSlot: displayTimeLabel,
      customStartTime: isCustomTimeDraft ? draftCustomStartTime : undefined,
      customEndTime: isCustomTimeDraft ? draftCustomEndTime : undefined,
      coveredTimeSlots: computedDraftSlots,
      durationMode: draftDurationMode,
      bookingDates: computedDraftDates,
      recurrenceLabel,
      title: trimmedTitle,
      bookingReason: trimmedReason,
      attendeesCount: Math.max(1, draftAttendees),
      purpose: draftPurpose,
      requesterEmail: cleanEmail || undefined,
      requesterLineId: draftRequesterLineId.trim() || undefined,
      requesterTelegramChatId: cleanTelegram || undefined,
      requestedEquipment: requestedEquipment.length > 0 ? requestedEquipment : undefined,
      attachmentUrl: safeAttachUrl || undefined,
      attachmentName:
        safeAttachUrl && draftAttachmentName.trim()
          ? draftAttachmentName.trim().slice(0, 140)
          : safeAttachUrl
            ? 'เอกสารประกอบการจอง.pdf'
            : undefined,
    };

    const ok = onBookRoom(payload);
    if (ok) {
      setJustBookedSnapshot({
        ...payload,
        id: `preview-${Date.now()}`,
        bookedBy: currentUserName,
        bookedByRole: role,
        status: 'รออนุมัติ',
      });
      setDraftTitle('');
      setDraftBookingReason('');
      setDraftEquipmentQty({});
      setDraftAttachmentUrl('');
      setDraftAttachmentName('');
      setBookingError('');
      setHorizonStartDate(draftDateIso);
    }
  };

  const formatPublicBooker = (name?: string) => {
    if (!name) return isAuthenticated ? 'ไม่ระบุผู้จอง' : 'สมาชิก ศศค. (สงวนนาม PDPA)';
    if (isAuthenticated) return name;
    if (name.includes('นศพ.')) return 'นักศึกษาแพทย์ (สงวนนาม PDPA)';
    return name;
  };

  const activePhotoUrl = galleryImages[activePhotoIndex] ?? galleryImages[0] ?? '';

  return (
    <div className="space-y-6 animate-med-fade-up">
      {/* Top Breadcrumb & Action Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex flex-wrap items-center gap-3 min-w-0">
          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold med-text-deep bg-white border med-border-soft hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
            <span>กลับหน้ารายการห้องทั้งหมด</span>
          </button>

          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-[11px] font-medium text-slate-500">
              {room.roomCode && (
                <span className="font-mono font-semibold med-text-primary">{room.roomCode}</span>
              )}
              {room.roomCode && <span aria-hidden="true">·</span>}
              <span>{ROOM_TYPE_LABELS[room.roomType]}</span>
              <span aria-hidden="true">·</span>
              <span
                className={`font-semibold ${
                  isMaintenance ? 'text-rose-700' : 'text-emerald-700'
                }`}
              >
                {isMaintenance ? 'ปิดปรับปรุงชั่วคราว' : 'พร้อมเปิดให้บริการ'}
              </span>
            </div>
            <h3 className="font-serif text-lg sm:text-2xl font-bold med-text-deep truncate">
              {room.name}
            </h3>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onOpenQrModal(room)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium med-soft-chip border rounded-lg hover:brightness-95 cursor-pointer whitespace-nowrap shrink-0"
          >
            <QrCode className="w-3.5 h-3.5" aria-hidden="true" />
            <span>QR Check-in หน้าห้อง</span>
          </button>
          {role === 'admin' && onOpenAdminRooms && (
            <button
              type="button"
              onClick={onOpenAdminRooms}
              className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              <Wrench className="w-3.5 h-3.5" aria-hidden="true" />
              <span>แก้ไขข้อมูลห้องนี้</span>
            </button>
          )}
        </div>
      </div>

      {/* Main 2-Column Hotel Detail & Direct Booking Layout */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: Gallery, Specifications, Highlights & Live Room Schedule */}
        <div className="xl:col-span-7 space-y-6">
          {/* Hotel-Style Hero Gallery */}
          <div className="rounded-2xl border border-slate-200 bg-white overflow-hidden">
            <div className="relative aspect-[4/3] w-full bg-slate-100 overflow-hidden">
              {activePhotoUrl ? (
                <ResilientImage
                  src={activePhotoUrl}
                  alt={room.name}
                  fallbackTitle={room.name}
                  className="w-full h-full object-cover"
                />
              ) : (
                <div className="w-full h-full flex flex-col items-center justify-center med-hero-surface text-white/90 p-6 text-center">
                  <Building2 className="w-12 h-12 mb-3 med-text-accent-soft" aria-hidden="true" />
                  <p className="font-serif text-lg font-semibold">{room.name}</p>
                  <p className="text-xs text-white/80 mt-1">{room.location}</p>
                </div>
              )}

              <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-slate-950/80 via-slate-950/35 to-transparent p-4 sm:p-5 text-white flex flex-wrap items-end justify-between gap-2">
                <div>
                  <div className="text-[11px] font-medium text-amber-200 flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>{room.location}</span>
                  </div>
                  <div className="font-serif text-base sm:text-lg font-bold leading-snug mt-0.5">
                    {room.name}
                  </div>
                </div>
                <div className="text-right tabular-nums text-xs bg-black/45 backdrop-blur-xs border border-white/20 rounded-lg px-3 py-1.5">
                  <div className="text-[10px] text-white/75">ความจุมาตรฐาน</div>
                  <div className="font-bold text-white">{room.capacity} ที่นั่ง</div>
                </div>
              </div>
            </div>

            {galleryImages.length > 1 && (
              <div className="p-3 bg-slate-50 border-t border-slate-200 flex items-center gap-2 overflow-x-auto">
                {galleryImages.map((imgUrl, idx) => (
                  <button
                    key={`${imgUrl}-${idx}`}
                    type="button"
                    onClick={() => setActivePhotoIndex(idx)}
                    className={`relative w-20 h-14 rounded-lg overflow-hidden border-2 transition-all shrink-0 cursor-pointer ${
                      activePhotoIndex === idx
                        ? 'border-[var(--portal-primary)] ring-2 ring-emerald-500/20'
                        : 'border-transparent opacity-75 hover:opacity-100'
                    }`}
                    aria-label={`ดูภาพตัวอย่างห้อง ${idx + 1}`}
                  >
                    <ResilientImage
                      src={imgUrl}
                      alt={`${room.name} ภาพที่ ${idx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Key Usage Metrics for This Room */}
          {roomAnalytics && (
            <div className="grid grid-cols-2 sm:grid-cols-4 border border-slate-200 rounded-xl bg-white divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
              <div className="p-3.5">
                <div className="text-[11px] text-slate-500">การจองทั้งหมด</div>
                <div className="text-lg font-bold med-text-deep tabular-nums mt-0.5">
                  {roomAnalytics.totalBookings} <span className="text-xs font-normal text-slate-500">ครั้ง</span>
                </div>
              </div>
              <div className="p-3.5">
                <div className="text-[11px] text-slate-500">ชั่วโมงใช้งานรวม</div>
                <div className="text-lg font-bold text-emerald-700 tabular-nums mt-0.5">
                  {roomAnalytics.totalHours} <span className="text-xs font-normal text-slate-500">ชม.</span>
                </div>
              </div>
              <div className="p-3.5">
                <div className="text-[11px] text-slate-500">อัตราการใช้ห้อง</div>
                <div className="text-lg font-bold med-text-primary tabular-nums mt-0.5">
                  {roomAnalytics.occupancyPercent}%
                </div>
              </div>
              <div className="p-3.5">
                <div className="text-[11px] text-slate-500">ผู้ใช้งานสะสม</div>
                <div className="text-lg font-bold text-slate-900 tabular-nums mt-0.5">
                  {roomAnalytics.totalAttendees} <span className="text-xs font-normal text-slate-500">คน</span>
                </div>
              </div>
            </div>
          )}

          {/* Room Description, Highlights & Equipment */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-5">
            <div className="space-y-2">
              <h4 className="font-serif text-base font-bold med-text-deep">
                รายละเอียดและสิ่งอำนวยความสะดวกภายในห้อง
              </h4>
              <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                {room.description ||
                  `ห้องสำหรับการเรียนการสอนชั้นคลินิกและการประชุมวิชาการ ตั้งอยู่ ณ ${room.location} รองรับผู้เข้าร่วมสูงสุด ${room.capacity} ที่นั่ง พร้อมอุปกรณ์มาตรฐานครบครัน`}
              </p>
              {room.recommendedFor && (
                <div className="text-xs bg-slate-50 border border-slate-200 rounded-lg px-3.5 py-2.5 text-slate-700">
                  <strong className="med-text-deep">เหมาะสำหรับกิจกรรม:</strong>{' '}
                  {room.recommendedFor}
                </div>
              )}
            </div>

            {room.highlights && room.highlights.length > 0 && (
              <div className="space-y-2 border-t border-slate-100 pt-4">
                <div className="text-xs font-semibold text-slate-700 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 med-text-accent" aria-hidden="true" />
                  <span>จุดเด่นและมาตรฐานห้อง</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {room.highlights.map((hl, idx) => (
                    <div
                      key={`${hl}-${idx}`}
                      className="flex items-start gap-2 text-xs text-slate-700"
                    >
                      <CheckCircle2
                        className="w-3.5 h-3.5 text-emerald-600 shrink-0 mt-0.5"
                        aria-hidden="true"
                      />
                      <span>{hl}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="space-y-2 border-t border-slate-100 pt-4">
              <div className="text-xs font-semibold text-slate-700">
                อุปกรณ์มาตรฐานประจำห้อง ({room.equipment.length} รายการ)
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
                {room.equipment.map((eq) => (
                  <div
                    key={eq}
                    className="px-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-lg text-slate-800 flex items-center gap-2"
                  >
                    <Check className="w-3.5 h-3.5 med-text-primary shrink-0" aria-hidden="true" />
                    <span className="truncate">{eq}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* 7-Day Availability Matrix Specific to This Room */}
          <div className="rounded-2xl border border-slate-200 bg-white p-5 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div>
                <h4 className="font-serif text-base font-bold med-text-deep">
                  ตารางว่างรายวันเฉพาะห้องนี้ (คลิกช่วงว่างเพื่อเลือกจองทันที)
                </h4>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  ระบบป้องกันการจองซ้ำอัตโนมัติ — ช่วงเวลาที่ถูกจองแล้วจะไม่สามารถเลือกจองทับซ้อนได้
                </p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setHorizonStartDate(addDaysIso(horizonStartDate, -7))}
                  className="px-2.5 py-1.5 text-[11px] font-medium bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  ← 7 วันก่อนหน้า
                </button>
                <input
                  type="date"
                  value={horizonStartDate}
                  onChange={(e) => setHorizonStartDate(e.target.value)}
                  aria-label="เริ่มต้นปฏิทินตารางว่างของห้อง"
                  className="px-2.5 py-1 text-xs bg-white border border-slate-300 rounded-lg tabular-nums"
                />
                <button
                  type="button"
                  onClick={() => setHorizonStartDate(addDaysIso(horizonStartDate, 7))}
                  className="px-2.5 py-1.5 text-[11px] font-medium bg-white border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  7 วันถัดไป →
                </button>
              </div>
            </div>

            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left border-collapse min-w-[640px]">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[11px] font-semibold text-slate-600">
                    <th className="py-2.5 px-3 w-32">ช่วงเวลา</th>
                    {horizonDates.map((dIso) => (
                      <th key={dIso} className="py-2.5 px-2 text-center tabular-nums">
                        {formatThaiDateShort(dIso)}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-[11px]">
                  {timeSlots.map((slot) => (
                    <tr key={slot}>
                      <td className="py-2.5 px-3 font-mono font-semibold text-slate-700 bg-slate-50/50 tabular-nums whitespace-nowrap">
                        {slot}
                      </td>
                      {horizonDates.map((dIso) => {
                        const hit = findSlotBooking(dIso, slot);
                        if (!hit) {
                          const isSelectedInForm =
                            computedDraftDates.includes(dIso) && computedDraftSlots.includes(slot);
                          return (
                            <td key={dIso} className="p-1.5 text-center">
                              <button
                                type="button"
                                disabled={isMaintenance}
                                onClick={() => handleSelectMatrixFreeSlot(dIso, slot)}
                                className={`w-full py-2 px-1 rounded-md border font-medium transition-colors cursor-pointer disabled:opacity-40 disabled:cursor-not-allowed ${
                                  isSelectedInForm
                                    ? 'med-btn-primary border-transparent'
                                    : 'border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100'
                                }`}
                              >
                                {isSelectedInForm ? 'เลือกอยู่' : 'ว่าง'}
                              </button>
                            </td>
                          );
                        }
                        return (
                          <td key={dIso} className="p-1.5 text-center">
                            <div
                              title={`${hit.title} (${formatPublicBooker(hit.bookedBy)})`}
                              className={`w-full py-2 px-1 rounded-md border font-medium truncate ${
                                hit.status === 'รออนุมัติ'
                                  ? 'border-amber-200 bg-amber-50 text-amber-800'
                                  : 'border-slate-200 bg-slate-100 text-slate-600'
                              }`}
                            >
                              {hit.status === 'รออนุมัติ' ? 'รออนุมัติ' : 'จองแล้ว'}
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Upcoming Reservations on This Room */}
            <div className="space-y-2 pt-1">
              <div className="text-xs font-semibold text-slate-700">
                กำหนดการที่จองไว้แล้วในห้องนี้ ({activeBookingsForRoom.length} รายการ)
              </div>
              {activeBookingsForRoom.length === 0 ? (
                <div className="text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg py-4 text-center">
                  ยังไม่มีรายการจองล่วงหน้าสำหรับห้องนี้ — สามารถเลือกวันและเวลาเพื่อจองได้ทันที
                </div>
              ) : (
                <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl px-3.5 max-h-72 overflow-y-auto">
                  {activeBookingsForRoom.map((b) => {
                    const canCancel =
                      isAuthenticated &&
                      (canManageAllBookings || b.bookedBy === currentUserName);
                    return (
                      <div
                        key={b.id}
                        className="py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 truncate">{b.title}</div>
                          <div className="text-[11px] text-slate-500 tabular-nums mt-0.5">
                            {formatBookingDateSpan(b)} · {b.timeSlot} ·{' '}
                            {formatPublicBooker(b.bookedBy)} ({b.attendeesCount} คน)
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span
                            className={`text-[11px] font-semibold ${
                              b.status === 'รออนุมัติ' ? 'text-amber-700' : 'text-emerald-700'
                            }`}
                          >
                            {b.status}
                          </span>
                          {canCancel && (
                            <button
                              type="button"
                              onClick={() => onCancelBooking(b.id)}
                              className="text-[11px] text-rose-700 hover:underline font-medium cursor-pointer"
                            >
                              ยกเลิก
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN: Contiguous Hotel-Style Direct Booking Panel */}
        <div
          ref={formPanelRef}
          className="xl:col-span-5 xl:sticky xl:top-24 rounded-2xl border med-border-soft bg-white shadow-sm overflow-hidden"
        >
          <div className="px-5 py-4 med-modal-header flex items-center justify-between gap-3">
            <div>
              <h4 className="font-serif text-base font-bold">
                จองห้องนี้ทันที (ระบุวันเดียว / หลายวัน / ระยะยาว)
              </h4>
              <p className="text-[11px] med-text-accent-soft mt-0.5">
                {room.name} · สูงสุด {room.capacity} ที่นั่ง
              </p>
            </div>
            <CalendarRange className="w-5 h-5 text-amber-200 shrink-0" aria-hidden="true" />
          </div>

          <form onSubmit={handleSubmitDirectBooking} className="p-5 space-y-4 text-xs">
            {isMaintenance && (
              <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 flex items-start gap-2.5">
                <ShieldAlert className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                <div>
                  <div className="font-semibold">ห้องปิดปรับปรุงชั่วคราว</div>
                  <p className="text-[11px] mt-0.5">
                    ขณะนี้ผู้ดูแลระบบตั้งสถานะห้องเป็นปิดปรับปรุง กรุณาเลือกห้องอื่นที่เปิดให้บริการ
                  </p>
                </div>
              </div>
            )}

            {!isAuthenticated && (
              <div className="p-3.5 rounded-xl med-soft-panel flex items-center justify-between gap-3">
                <div className="space-y-0.5">
                  <div className="font-semibold med-text-deep flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 med-text-primary" aria-hidden="true" />
                    <span>กรุณาเข้าสู่ระบบเพื่อยืนยันการจอง</span>
                  </div>
                  <p className="text-[11px] text-slate-600">
                    คุณสามารถตรวจสอบวันเวลาว่างด้านซ้ายได้ทันที และเข้าสู่ระบบเพื่อส่งคำขอจอง
                  </p>
                </div>
                {onRequireLogin && (
                  <button
                    type="button"
                    onClick={onRequireLogin}
                    className="px-3 py-1.5 text-xs font-semibold med-btn-primary rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                  >
                    เข้าสู่ระบบ
                  </button>
                )}
              </div>
            )}

            {justBookedSnapshot && (
              <div className="p-3.5 rounded-xl bg-emerald-50 border border-emerald-200 space-y-2.5">
                <div className="flex items-start gap-2 text-emerald-900">
                  <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <div className="font-semibold">
                      บันทึกคำขอจองห้องเรียบร้อยแล้ว ({justBookedSnapshot.status})
                    </div>
                    <div className="text-[11px] text-emerald-800 mt-0.5 tabular-nums">
                      {justBookedSnapshot.title} · {formatBookingDateSpan(justBookedSnapshot)} (
                      {justBookedSnapshot.timeSlot})
                    </div>
                  </div>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => downloadBookingIcs(justBookedSnapshot, room.name, room.location)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium bg-white border border-emerald-300 text-emerald-800 rounded-md hover:bg-emerald-100 cursor-pointer"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>เพิ่มลงปฏิทิน (.ics)</span>
                  </button>
                  <a
                    href={buildGoogleCalendarUrl(justBookedSnapshot, room.name, room.location)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium bg-white border border-emerald-300 text-emerald-800 rounded-md hover:bg-emerald-100"
                  >
                    <ExternalLink className="w-3 h-3" aria-hidden="true" />
                    <span>Google Calendar</span>
                  </a>
                </div>
              </div>
            )}

            {/* 1. Duration Mode Selector */}
            <div className="space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/75 p-3.5">
              <div className="font-semibold med-text-deep">1. รูปแบบระยะเวลาการจอง</div>
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                {(
                  [
                    { id: 'single_slot', label: 'รายช่วงเวลา' },
                    { id: 'custom_time', label: 'ระบุเวลาเอง' },
                    { id: 'half_morning', label: 'ครึ่งวันเช้า' },
                    { id: 'half_afternoon', label: 'ครึ่งวันบ่าย' },
                    { id: 'full_day', label: 'ทั้งวัน' },
                    { id: 'multi_day', label: 'หลายวัน / ระยะยาว' },
                  ] as const
                ).map((mode) => (
                  <button
                    key={mode.id}
                    type="button"
                    onClick={() => {
                      setDraftDurationMode(mode.id);
                      setBookingError('');
                    }}
                    className={`px-2.5 py-2 text-[11px] font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                      draftDurationMode === mode.id
                        ? 'med-submenu-active border-transparent'
                        : 'bg-white text-slate-700 border-slate-300 hover:border-[var(--portal-primary)]'
                    }`}
                  >
                    {mode.label}
                  </button>
                ))}
              </div>

              {draftDurationMode !== 'multi_day' ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      วันที่ใช้งาน
                    </label>
                    <input
                      type="date"
                      value={draftDateIso}
                      onChange={(e) => {
                        setDraftDateIso(e.target.value);
                        setBookingError('');
                      }}
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      ช่วงเวลาที่เลือก
                    </label>
                    <div className="px-2.5 py-1.5 text-xs bg-white border border-slate-200 rounded-lg font-medium med-text-primary tabular-nums truncate">
                      {buildTimeSlotDisplayLabel(
                        effectiveDraftMode,
                        computedDraftSlots,
                        isCustomTimeDraft ? draftCustomStartTime : undefined,
                        isCustomTimeDraft ? draftCustomEndTime : undefined
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="space-y-2.5 pt-1">
                  <div className="grid grid-cols-2 gap-1.5">
                    <button
                      type="button"
                      onClick={() => setDraftMultiPattern('consecutive')}
                      className={`px-2.5 py-1.5 text-[11px] font-medium rounded-md border cursor-pointer ${
                        draftMultiPattern === 'consecutive'
                          ? 'med-btn-primary border-transparent'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      ต่อเนื่องหลายวัน (ถึง 180 วัน)
                    </button>
                    <button
                      type="button"
                      onClick={() => setDraftMultiPattern('weekly')}
                      className={`px-2.5 py-1.5 text-[11px] font-medium rounded-md border cursor-pointer ${
                        draftMultiPattern === 'weekly'
                          ? 'med-btn-primary border-transparent'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      รายสัปดาห์ระยะยาว (ถึง 52 สัปดาห์)
                    </button>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        วันที่เริ่มต้น
                      </label>
                      <input
                        type="date"
                        value={draftDateIso}
                        onChange={(e) => {
                          setDraftDateIso(e.target.value);
                          setBookingError('');
                        }}
                        className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg tabular-nums"
                      />
                    </div>

                    {draftMultiPattern === 'consecutive' ? (
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">
                          วันที่สิ้นสุด (สูงสุด 180 วัน)
                        </label>
                        <input
                          type="date"
                          min={draftDateIso}
                          value={draftEndDateIso}
                          onChange={(e) => {
                            setDraftEndDateIso(e.target.value);
                            setBookingError('');
                          }}
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg tabular-nums"
                        />
                      </div>
                    ) : (
                      <div>
                        <label className="block text-[11px] font-medium text-slate-700 mb-1">
                          จำนวนสัปดาห์ต่อเนื่อง
                        </label>
                        <select
                          value={draftWeeklyCount}
                          onChange={(e) => setDraftWeeklyCount(Number(e.target.value))}
                          className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg tabular-nums"
                        >
                          {[2, 4, 6, 8, 10, 12, 16, 24, 36, 52].map((w) => (
                            <option key={w} value={w}>
                              ต่อเนื่อง {w} สัปดาห์
                            </option>
                          ))}
                        </select>
                      </div>
                    )}
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      ช่วงเวลาที่ใช้ในแต่ละวัน
                    </label>
                    <select
                      value={draftMultiDailyScope}
                      onChange={(e) =>
                        setDraftMultiDailyScope(
                          e.target.value as
                            | 'full_day'
                            | 'half_morning'
                            | 'half_afternoon'
                            | 'single_slot'
                            | 'custom_time'
                        )
                      }
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                    >
                      <option value="full_day">ทั้งวัน (08:00 - 20:00)</option>
                      <option value="half_morning">ครึ่งวันเช้า (08:00 - 12:00)</option>
                      <option value="half_afternoon">ครึ่งวันบ่าย (13:00 - 17:00)</option>
                      <option value="single_slot">เลือกเฉพาะบางช่วงเวลา</option>
                      <option value="custom_time">ระบุเวลาเริ่ม–สิ้นสุดเอง</option>
                    </select>
                  </div>
                </div>
              )}

              {isCustomTimeDraft && (
                <div className="grid grid-cols-2 gap-2.5 pt-1 rounded-lg bg-white border border-slate-200 p-2.5">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      เวลาเริ่มต้น
                    </label>
                    <input
                      type="time"
                      value={draftCustomStartTime}
                      onChange={(e) => {
                        setDraftCustomStartTime(e.target.value);
                        setBookingError('');
                      }}
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg tabular-nums"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      เวลาสิ้นสุด
                    </label>
                    <input
                      type="time"
                      value={draftCustomEndTime}
                      onChange={(e) => {
                        setDraftCustomEndTime(e.target.value);
                        setBookingError('');
                      }}
                      className="w-full px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg tabular-nums"
                    />
                  </div>
                  <div className="col-span-2">
                    <div
                      className={`px-2.5 py-1.5 text-[11px] rounded-lg border font-medium tabular-nums ${
                        customTimeInvalid
                          ? 'bg-rose-50 border-rose-200 text-rose-700'
                          : 'bg-slate-50 border-slate-200 med-text-primary'
                      }`}
                    >
                      {customTimeInvalid
                        ? 'เวลาสิ้นสุดต้องมากกว่าเวลาเริ่มต้น'
                        : `รวมระยะเวลา: ${draftCustomStartTime}–${draftCustomEndTime} น. (${customTimeDurationLabel})`}
                    </div>
                  </div>
                </div>
              )}

              {(draftDurationMode === 'single_slot' ||
                (draftDurationMode === 'multi_day' && draftMultiDailyScope === 'single_slot')) && (
                <div className="space-y-1.5 pt-1">
                  <div className="text-[11px] font-medium text-slate-600">
                    เลือกช่วงเวลา (กดเลือกได้หลายช่วงพร้อมกัน):
                  </div>
                  <div className="grid grid-cols-2 gap-1.5">
                    {timeSlots.map((slot) => {
                      const isChecked = draftSelectedSlots.includes(slot);
                      const occupiedOnSingleDate =
                        computedDraftDates.length === 1 &&
                        Boolean(findSlotBooking(computedDraftDates[0], slot));
                      return (
                        <button
                          key={slot}
                          type="button"
                          onClick={() => toggleDraftSlot(slot)}
                          className={`px-2.5 py-1.5 text-[11px] rounded-lg border text-left transition-colors cursor-pointer tabular-nums ${
                            isChecked
                              ? 'med-soft-chip border-[var(--portal-primary)] font-semibold'
                              : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span>{slot}</span>
                            <Clock className="w-3 h-3 opacity-60 shrink-0" aria-hidden="true" />
                          </div>
                          {occupiedOnSingleDate && (
                            <div className="text-[10px] text-rose-700 font-medium">
                              มีผู้จองแล้ว
                            </div>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              {/* Live Non-Double-Booking Verification Banner */}
              <div
                className={`rounded-lg px-3 py-2 text-[11px] flex items-start gap-2 border ${
                  draftConflicts.length > 0
                    ? 'bg-rose-50 border-rose-200 text-rose-800'
                    : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                }`}
              >
                {draftConflicts.length > 0 ? (
                  <AlertTriangle className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                ) : (
                  <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" aria-hidden="true" />
                )}
                <div className="space-y-0.5">
                  {draftConflicts.length > 0 ? (
                    <>
                      <div className="font-semibold">
                        ไม่สามารถจองซ้ำได้ — พบช่วงเวลาทับซ้อน {draftConflicts.length} ช่วง
                      </div>
                      <div>
                        ตัวอย่าง: {formatThaiDateShort(draftConflicts[0].dateIso)} เวลา{' '}
                        {draftConflicts[0].slot} ({draftConflicts[0].booking.title})
                      </div>
                    </>
                  ) : (
                    <div className="font-medium tabular-nums">
                      พร้อมจอง {computedDraftDates.length} วัน · รวม{' '}
                      {computedDraftDates.length * computedDraftSlots.length} ช่วงเวลา (ไม่ซ้ำซ้อน)
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* 2. Activity Details */}
            <div className="space-y-3">
              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  2. หัวข้อกิจกรรม / รายวิชา / การประชุม *
                </label>
                <input
                  type="text"
                  value={draftTitle}
                  onChange={(e) => {
                    setDraftTitle(e.target.value);
                    setBookingError('');
                  }}
                  placeholder="เช่น ติวกลุ่มย่อย Case Review อายุรศาสตร์ หรือ อบรมต่อเนื่อง"
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    วัตถุประสงค์หลัก
                  </label>
                  <select
                    value={draftPurpose}
                    onChange={(e) => setDraftPurpose(e.target.value as RoomBooking['purpose'])}
                    className="w-full px-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                  >
                    <option value="กลุ่มติว / Study Group">กลุ่มติว / Study Group</option>
                    <option value="เตรียมสอบ OSCE / Case Review">
                      เตรียมสอบ OSCE / Case Review
                    </option>
                    <option value="ประชุมวิชาการ / Journal Club">
                      ประชุมวิชาการ / Journal Club
                    </option>
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                    จำนวนผู้เข้าร่วม (ไม่เกิน {room.capacity} คน)
                  </label>
                  <div className="relative">
                    <Users
                      className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2"
                      aria-hidden="true"
                    />
                    <input
                      type="number"
                      min={1}
                      max={room.capacity}
                      value={draftAttendees}
                      onChange={(e) => {
                        setDraftAttendees(Number(e.target.value));
                        setBookingError('');
                      }}
                      className="w-full pl-8 pr-2.5 py-2 text-xs bg-white border border-slate-300 rounded-lg tabular-nums"
                    />
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-[11px] font-semibold text-slate-700 mb-1">
                  เหตุผลและความจำเป็นในการขอใช้ห้อง *
                </label>
                <textarea
                  rows={2}
                  value={draftBookingReason}
                  onChange={(e) => {
                    setDraftBookingReason(e.target.value);
                    setBookingError('');
                  }}
                  placeholder="ระบุเหตุผลการขอใช้ห้องและรายละเอียดผู้เข้าร่วม..."
                  className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                />
              </div>
            </div>

            {/* 3. Optional Equipment Add-Ons */}
            {draftEquipmentAvailability.length > 0 && (
              <div className="rounded-xl border border-slate-200 bg-slate-50/75 p-3 space-y-2">
                <div className="text-[11px] font-semibold med-text-deep">
                  จองอุปกรณ์โสตฯ / หุ่นจำลองเพิ่มเติม (ตรวจสอบสต็อกตามวันที่เลือก)
                </div>
                <div className="space-y-1.5 max-h-44 overflow-y-auto pr-0.5">
                  {draftEquipmentAvailability.map((info) => {
                    const currentQty = draftEquipmentQty[info.item.id] ?? 0;
                    const outOfStock = info.remainingCount <= 0;
                    return (
                      <div
                        key={info.item.id}
                        className="bg-white border border-slate-200 rounded-lg px-2.5 py-1.5 flex items-center justify-between gap-2 text-[11px]"
                      >
                        <div className="min-w-0">
                          <div className="font-medium text-slate-900 truncate">{info.item.name}</div>
                          <div className="text-[10px] text-slate-500 tabular-nums">
                            ว่าง{' '}
                            <span
                              className={
                                outOfStock
                                  ? 'text-rose-700 font-semibold'
                                  : 'text-emerald-700 font-semibold'
                              }
                            >
                              {info.remainingCount}
                            </span>
                            /{info.item.totalUnits} ชุด
                          </div>
                        </div>
                        <div className="inline-flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            disabled={currentQty <= 0}
                            onClick={() =>
                              setDraftEquipmentQty((prev) => ({
                                ...prev,
                                [info.item.id]: Math.max(0, (prev[info.item.id] ?? 0) - 1),
                              }))
                            }
                            aria-label={`ลด ${info.item.name}`}
                            className="w-6 h-6 inline-flex items-center justify-center rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                          >
                            <Minus className="w-3 h-3" />
                          </button>
                          <span className="w-5 text-center font-mono font-semibold tabular-nums">
                            {currentQty}
                          </span>
                          <button
                            type="button"
                            disabled={currentQty >= info.remainingCount}
                            onClick={() =>
                              setDraftEquipmentQty((prev) => ({
                                ...prev,
                                [info.item.id]: Math.min(
                                  info.remainingCount,
                                  (prev[info.item.id] ?? 0) + 1
                                ),
                              }))
                            }
                            aria-label={`เพิ่ม ${info.item.name}`}
                            className="w-6 h-6 inline-flex items-center justify-center rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                          >
                            <Plus className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* 4. Optional PDF Attachment & Notifications */}
            <div className="rounded-xl border border-slate-200 p-3 space-y-2">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-semibold med-text-deep flex items-center gap-1">
                  <Paperclip className="w-3 h-3 med-text-primary" aria-hidden="true" />
                  กำหนดการ / เอกสารแนบ (ไม่บังคับ)
                </span>
                <input
                  ref={inlinePdfRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={async (e) => {
                    const file = e.target.files?.[0];
                    e.target.value = '';
                    if (!file) return;
                    setDraftAttachmentError('');
                    try {
                      const res = await validatePdfFileAndReadDataUrl(file);
                      if (!res.ok) {
                        setDraftAttachmentError(res.error);
                        return;
                      }
                      setDraftAttachmentUrl(res.dataUrl);
                      setDraftAttachmentName(res.fileName);
                    } catch (err) {
                      setDraftAttachmentError(
                        err instanceof Error ? err.message : 'ไม่สามารถอ่านไฟล์ PDF ได้'
                      );
                    }
                  }}
                  className="hidden"
                />
                <button
                  type="button"
                  onClick={() => inlinePdfRef.current?.click()}
                  className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium med-soft-chip border rounded-md hover:brightness-95 cursor-pointer"
                >
                  <Upload className="w-3 h-3" aria-hidden="true" />
                  <span>อัปโหลด PDF</span>
                </button>
              </div>
              {draftAttachmentUrl && (
                <div className="flex items-center justify-between text-[11px] text-emerald-700">
                  <span className="truncate">
                    แนบแล้ว: {draftAttachmentName || 'document.pdf'}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setDraftAttachmentUrl('');
                      setDraftAttachmentName('');
                    }}
                    className="text-rose-700 hover:underline shrink-0 cursor-pointer"
                  >
                    ลบไฟล์
                  </button>
                </div>
              )}
              {draftAttachmentError && (
                <div className="text-[11px] text-rose-700">{draftAttachmentError}</div>
              )}
            </div>

            <div className="rounded-xl med-soft-panel p-3 space-y-2">
              <div className="text-[11px] font-semibold med-text-deep">
                ช่องทางแจ้งผลหลังแอดมินอนุมัติ (Email · LINE · Telegram)
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <div className="relative">
                  <Mail
                    className="w-3 h-3 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="email"
                    value={draftRequesterEmail}
                    onChange={(e) => setDraftRequesterEmail(e.target.value)}
                    placeholder="อีเมลรับผลอนุมัติ"
                    className="w-full pl-7 pr-2.5 py-1.5 text-[11px] bg-white border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="relative">
                  <MessageSquare
                    className="w-3 h-3 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={draftRequesterLineId}
                    onChange={(e) => setDraftRequesterLineId(e.target.value)}
                    placeholder="LINE ID / ชื่อติดต่อ"
                    className="w-full pl-7 pr-2.5 py-1.5 text-[11px] bg-white border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="relative sm:col-span-2">
                  <Send
                    className="w-3 h-3 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={draftRequesterTelegramChatId}
                    onChange={(e) => setDraftRequesterTelegramChatId(e.target.value)}
                    placeholder="Telegram Chat ID หรือ @username (ไม่บังคับ)"
                    className="w-full pl-7 pr-2.5 py-1.5 text-[11px] bg-white border border-slate-300 rounded-lg"
                  />
                </div>
              </div>
              <p className="text-[10px] text-slate-500">
                คำขอจะรอแอดมินอนุมัติก่อน แล้วระบบจะแจ้งเตือนผู้ขอผ่านช่องทางที่กรอกหลังอนุมัติแล้ว
              </p>
            </div>

            {bookingError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-[11px] text-rose-700 font-medium">
                {bookingError}
              </div>
            )}

            <button
              type="submit"
              disabled={isMaintenance || (isAuthenticated && (draftConflicts.length > 0 || customTimeInvalid))}
              className="w-full py-2.5 px-4 text-xs sm:text-sm font-semibold med-btn-primary disabled:opacity-50 disabled:cursor-not-allowed rounded-xl transition-all cursor-pointer flex items-center justify-center gap-2"
            >
              <Calendar className="w-4 h-4" aria-hidden="true" />
              <span>
                {!isAuthenticated
                  ? 'เข้าสู่ระบบเพื่อจองห้องนี้'
                  : draftConflicts.length > 0
                    ? 'พบช่วงเวลาทับซ้อน — โปรดเลือกวัน/เวลาใหม่'
                    : 'ส่งคำขอจองห้องนี้ (รอแอดมินอนุมัติ)'}
              </span>
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}
