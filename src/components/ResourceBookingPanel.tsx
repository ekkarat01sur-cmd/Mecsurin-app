import { useEffect, useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import {
  AlertTriangle,
  ArrowRight,
  BarChart3,
  BellRing,
  BookMarked,
  Building2,
  Calendar,
  CalendarPlus,
  CalendarRange,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  DoorOpen,
  ExternalLink,
  FileText,
  LayoutGrid,
  Lock,
  Mail,
  MapPin,
  MessageSquare,
  Minus,
  Paperclip,
  Plus,
  QrCode,
  RotateCcw,
  Search,
  Send,
  Upload,
  Users,
  X,
} from 'lucide-react';
import {
  ClinicalReferenceMaterial,
  NotificationChannelSettings,
  ReferenceCheckoutRecord,
  RoomBooking,
  RoomBookingDurationMode,
  RoomBookingNotificationStage,
  RoomEquipmentItem,
  RoomEquipmentRequestItem,
  RoomResource,
  UserRole,
} from '../types/medicalSchool';
import { sanitizeAttachmentUrl, validatePdfFileAndReadDataUrl } from '../utils/attachmentUtils';
import {
  RoomBookingDispatchResult,
  RoomBookingReminderSweepResult,
} from '../utils/portalSyncClient';
import { buildIcsCalendarText, downloadIcsFile } from '../utils/icsCalendar';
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
  findPendingBookingReminders,
  formatBookingDateSpan,
  formatMinutesDurationThai,
  formatThaiDateShort,
  getBangkokTodayIso,
  getBookingCoveredDates,
  getBookingCoveredSlots,
  getEquipmentAvailability,
  isBookingNoShowOverdue,
  isValidTimeHHmm,
  resolveCoveredTimeSlots,
  ROOM_BOOKING_STAGE_LABELS,
  timeHHmmToMinutes,
} from '../utils/roomBookingUtils';
import { ResilientImage } from './ResilientImage';
import { RoomDetailBookingView } from './RoomDetailBookingView';
import { RoomUsageDashboardPanel } from './RoomUsageDashboardPanel';

export type NewRoomBookingInput = Omit<
  RoomBooking,
  'id' | 'bookedBy' | 'bookedByRole' | 'status' | 'approvedBy' | 'rejectionNote' | 'notificationLog'
>;

export interface RoomBookingReviewOptions {
  note?: string;
  sendEmail?: boolean;
  sendLine?: boolean;
  sendTelegram?: boolean;
}

interface ResourceBookingPanelProps {
  role: UserRole;
  isAuthenticated?: boolean;
  currentUserName: string;
  defaultUserEmail?: string;
  rooms: RoomResource[];
  timeSlots: string[];
  bookings: RoomBooking[];
  equipmentCatalog?: RoomEquipmentItem[];
  onBookRoom: (booking: NewRoomBookingInput) => boolean;
  onCancelBooking: (bookingId: string) => void;
  onCheckInBooking?: (bookingId: string, method: 'qr_scan' | 'manual') => void;
  onAutoReleaseNoShows?: () => number;
  onReviewBooking?: (
    bookingId: string,
    decision: 'ยืนยันการจอง' | 'ไม่อนุมัติ',
    options?: RoomBookingReviewOptions
  ) => Promise<RoomBookingDispatchResult | void> | void;
  onRunRemindersSweep?: (options?: {
    manual?: boolean;
  }) => Promise<RoomBookingReminderSweepResult | void> | void;
  onSendBookingStageReminder?: (
    bookingId: string,
    stage: RoomBookingNotificationStage
  ) => Promise<RoomBookingDispatchResult | void> | void;
  materials: ClinicalReferenceMaterial[];
  checkouts: ReferenceCheckoutRecord[];
  onCheckoutMaterial: (materialId: string) => void;
  onReturnMaterial: (checkoutId: string) => void;
  roomOnlyMode?: boolean;
  notificationSettings?: NotificationChannelSettings;
  onOpenAdminRooms?: () => void;
  onRequireLogin?: () => void;
}

const ROOM_TYPE_LABELS: Record<RoomResource['roomType'], string> = {
  'Conference Room': 'ห้องประชุมวิชาการ',
  'Study Group Room': 'ห้องติวกลุ่มย่อย',
  'Simulation Briefing': 'ห้องเตรียม OSCE / Sim',
};

const QUICK_DATES = [
  { iso: '2026-11-24', label: 'วันนี้ (24 พ.ย. 69)' },
  { iso: '2026-11-25', label: 'พรุ่งนี้ (25 พ.ย. 69)' },
  { iso: '2026-11-26', label: '26 พ.ย. 69' },
];

export function ResourceBookingPanel({
  role,
  isAuthenticated = true,
  currentUserName,
  defaultUserEmail = '',
  rooms,
  timeSlots,
  bookings,
  equipmentCatalog = [],
  onBookRoom,
  onCancelBooking,
  onCheckInBooking,
  onAutoReleaseNoShows,
  onReviewBooking,
  onRunRemindersSweep,
  onSendBookingStageReminder,
  materials,
  checkouts,
  onCheckoutMaterial,
  onReturnMaterial,
  roomOnlyMode = false,
  notificationSettings,
  onOpenAdminRooms,
  onRequireLogin,
}: ResourceBookingPanelProps) {
  const [activeSubTab, setActiveSubTab] = useState<'rooms' | 'materials'>('rooms');
  const [roomViewMode, setRoomViewMode] = useState<
    'cards' | 'daily' | 'weekly' | 'stats' | 'queue'
  >('cards');
  const [selectedDetailRoomId, setSelectedDetailRoomId] = useState<string | null>(null);
  const [detailPresetMode, setDetailPresetMode] =
    useState<RoomBookingDurationMode>('single_slot');
  const [detailPresetSlot, setDetailPresetSlot] = useState<string | undefined>(undefined);
  const [selectedDate, setSelectedDate] = useState<string>('2026-11-24');
  const [roomTypeFilter, setRoomTypeFilter] = useState<'all' | RoomResource['roomType']>('all');
  const [roomSearch, setRoomSearch] = useState<string>('');
  const [bookingListFilter, setBookingListFilter] = useState<'active' | 'pending' | 'all'>('active');
  const [bookingSearch, setBookingSearch] = useState<string>('');

  // Room booking modal state
  const [bookingModalOpen, setBookingModalOpen] = useState(false);
  const [draftRoomId, setDraftRoomId] = useState<string>(rooms[0]?.id ?? '');
  const [draftDurationMode, setDraftDurationMode] =
    useState<RoomBookingDurationMode>('single_slot');
  const [draftDateIso, setDraftDateIso] = useState<string>('2026-11-24');
  const [draftEndDateIso, setDraftEndDateIso] = useState<string>('2026-11-26');
  const [draftMultiPattern, setDraftMultiPattern] = useState<'consecutive' | 'weekly'>('consecutive');
  const [draftMultiDailyScope, setDraftMultiDailyScope] = useState<
    'full_day' | 'half_morning' | 'half_afternoon' | 'single_slot' | 'custom_time'
  >('full_day');
  const [draftCustomStartTime, setDraftCustomStartTime] = useState<string>('09:00');
  const [draftCustomEndTime, setDraftCustomEndTime] = useState<string>('11:00');
  const [draftWeeklyCount, setDraftWeeklyCount] = useState<number>(4);
  const [draftSelectedSlots, setDraftSelectedSlots] = useState<string[]>([
    timeSlots[0] ?? '08:00 - 10:00',
  ]);
  const [draftTitle, setDraftTitle] = useState<string>('');
  const [draftBookingReason, setDraftBookingReason] = useState<string>('');
  const [draftPurpose, setDraftPurpose] = useState<RoomBooking['purpose']>('กลุ่มติว / Study Group');
  const [draftAttendees, setDraftAttendees] = useState<number>(6);
  const [draftRequesterEmail, setDraftRequesterEmail] = useState<string>(defaultUserEmail);
  const [draftRequesterLineId, setDraftRequesterLineId] = useState<string>('');
  const [draftRequesterTelegramChatId, setDraftRequesterTelegramChatId] = useState<string>('');
  const [draftEquipmentQty, setDraftEquipmentQty] = useState<Record<string, number>>({});
  const [draftAttachmentUrl, setDraftAttachmentUrl] = useState<string>('');
  const [draftAttachmentName, setDraftAttachmentName] = useState<string>('');
  const [draftAttachmentError, setDraftAttachmentError] = useState<string>('');
  const bookingPdfRef = useRef<HTMLInputElement | null>(null);
  const [bookingError, setBookingError] = useState<string>('');

  // Room QR & Check-in modal + No-Show status message
  const [qrModalRoom, setQrModalRoom] = useState<RoomResource | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string>('');
  const [noShowBanner, setNoShowBanner] = useState<string | null>(null);

  // Approval / Notification Review Modal
  const [reviewTarget, setReviewTarget] = useState<{
    booking: RoomBooking;
    defaultDecision: 'ยืนยันการจอง' | 'ไม่อนุมัติ';
  } | null>(null);
  const [reviewDecision, setReviewDecision] = useState<'ยืนยันการจอง' | 'ไม่อนุมัติ'>('ยืนยันการจอง');
  const [reviewNote, setReviewNote] = useState<string>('');
  const [reviewSendEmail, setReviewSendEmail] = useState<boolean>(true);
  const [reviewSendLine, setReviewSendLine] = useState<boolean>(true);
  const [reviewSendTelegram, setReviewSendTelegram] = useState<boolean>(true);
  const [reviewSubmitting, setReviewSubmitting] = useState<boolean>(false);
  const [dispatchOutcome, setDispatchOutcome] = useState<RoomBookingDispatchResult | null>(null);
  const [copiedLineFlag, setCopiedLineFlag] = useState<boolean>(false);

  // 3-Stage LINE Group & Email Reminder Sweep state
  const [sweepRunning, setSweepRunning] = useState<boolean>(false);
  const [sweepBanner, setSweepBanner] = useState<RoomBookingReminderSweepResult | null>(null);
  const [stagePreviewModal, setStagePreviewModal] = useState<{
    bookingTitle: string;
    stageLabel: string;
    result: RoomBookingDispatchResult;
  } | null>(null);
  const [stageDispatchingId, setStageDispatchingId] = useState<string | null>(null);

  // Materials filter state
  const [materialSearch, setMaterialSearch] = useState<string>('');
  const [materialCategory, setMaterialCategory] = useState<
    'ทั้งหมด' | ClinicalReferenceMaterial['category']
  >('ทั้งหมด');

  const canManageAllBookings =
    isAuthenticated && (role === 'faculty' || role === 'course_officer' || role === 'admin');
  const canAdminApprove = isAuthenticated && role === 'admin';

  const formatPublicBooker = (name?: string) => {
    if (!name) return isAuthenticated ? 'ไม่ระบุผู้จอง' : 'สมาชิก ศศค. (สงวนนาม PDPA)';
    if (isAuthenticated) return name;
    if (name.includes('นศพ.')) return 'นักศึกษาแพทย์ (สงวนนาม PDPA)';
    return name;
  };

  const formatPublicBorrower = (name?: string) => {
    if (!name) return isAuthenticated ? 'ไม่ระบุผู้ยืม' : 'สมาชิก ศศค. (สงวนนาม PDPA)';
    if (isAuthenticated) return name;
    return 'สมาชิก ศศค. (สงวนนาม PDPA)';
  };

  const activeBookings = useMemo(
    () => bookings.filter((b) => b.status === 'ยืนยันการจอง' || b.status === 'รออนุมัติ'),
    [bookings]
  );

  const pendingBookingsCount = useMemo(
    () => bookings.filter((b) => b.status === 'รออนุมัติ').length,
    [bookings]
  );

  const listedBookings = useMemo(() => {
    const q = bookingSearch.trim().toLowerCase();
    const base =
      bookingListFilter === 'pending'
        ? bookings.filter((b) => b.status === 'รออนุมัติ')
        : bookingListFilter === 'all'
          ? bookings
          : activeBookings;

    if (!q) return base;
    return base.filter((b) => {
      const roomName = rooms.find((r) => r.id === b.roomId)?.name ?? b.roomId;
      return (
        b.title.toLowerCase().includes(q) ||
        roomName.toLowerCase().includes(q) ||
        b.bookedBy.toLowerCase().includes(q) ||
        (b.bookingReason ?? '').toLowerCase().includes(q) ||
        b.purpose.toLowerCase().includes(q)
      );
    });
  }, [bookings, activeBookings, bookingListFilter, bookingSearch, rooms]);

  const filteredRooms = useMemo(() => {
    const q = roomSearch.trim().toLowerCase();
    return rooms.filter((r) => {
      const matchType = roomTypeFilter === 'all' || r.roomType === roomTypeFilter;
      if (!matchType) return false;
      if (!q) return true;
      return (
        r.name.toLowerCase().includes(q) ||
        (r.roomCode ?? '').toLowerCase().includes(q) ||
        r.location.toLowerCase().includes(q) ||
        (r.description ?? '').toLowerCase().includes(q) ||
        r.equipment.some((eq) => eq.toLowerCase().includes(q))
      );
    });
  }, [rooms, roomTypeFilter, roomSearch]);

  const perRoomStatsMap = useMemo(() => {
    const analytics = computeRoomUsageAnalytics({
      rooms,
      bookings,
      allSlots: timeSlots,
    });
    return new Map(analytics.roomStats.map((s) => [s.room.id, s]));
  }, [rooms, bookings, timeSlots]);

  const selectedDetailRoom = useMemo(
    () => (selectedDetailRoomId ? rooms.find((r) => r.id === selectedDetailRoomId) ?? null : null),
    [rooms, selectedDetailRoomId]
  );

  const openRoomDetailPage = (
    roomId: string,
    presetMode: RoomBookingDurationMode = 'single_slot',
    presetSlot?: string
  ) => {
    setDetailPresetMode(presetMode);
    setDetailPresetSlot(presetSlot);
    setSelectedDetailRoomId(roomId);
  };

  const findBookingForSlot = (roomId: string, dateIso: string, slot: string) =>
    activeBookings.find((b) => {
      if (b.roomId !== roomId) return false;
      const dates = getBookingCoveredDates(b);
      if (!dates.includes(dateIso)) return false;
      const slots = getBookingCoveredSlots(b, timeSlots);
      return slots.includes(slot);
    });

  const totalSlotsForDate = filteredRooms.length * timeSlots.length;
  const occupiedSlotsForDate = useMemo(() => {
    let count = 0;
    for (const room of filteredRooms) {
      for (const slot of timeSlots) {
        if (findBookingForSlot(room.id, selectedDate, slot)) {
          count += 1;
        }
      }
    }
    return count;
  }, [filteredRooms, timeSlots, selectedDate, activeBookings]);
  const availableSlotsForDate = Math.max(0, totalSlotsForDate - occupiedSlotsForDate);

  const weeklyHorizonDates = useMemo(
    () => Array.from({ length: 7 }, (_, idx) => addDaysIso(selectedDate, idx)),
    [selectedDate]
  );

  const myActiveBookingsCount = isAuthenticated
    ? activeBookings.filter((b) => b.bookedBy === currentUserName).length
    : 0;

  const activeCheckouts = useMemo(
    () => checkouts.filter((c) => c.status === 'กำลังยืม'),
    [checkouts]
  );

  const filteredMaterials = useMemo(() => {
    const q = materialSearch.trim().toLowerCase();
    return materials.filter((m) => {
      const matchCategory = materialCategory === 'ทั้งหมด' || m.category === materialCategory;
      const matchQuery =
        !q ||
        m.title.toLowerCase().includes(q) ||
        m.callNumber.toLowerCase().includes(q) ||
        m.department.toLowerCase().includes(q);
      return matchCategory && matchQuery;
    });
  }, [materials, materialCategory, materialSearch]);

  // Live computation for draft booking modal
  const computedDraftDates = useMemo(() => {
    if (draftDurationMode !== 'multi_day') {
      return draftDateIso ? [draftDateIso] : [];
    }
    if (draftMultiPattern === 'weekly') {
      return expandWeeklyDates(draftDateIso, draftWeeklyCount);
    }
    return expandConsecutiveDates(draftDateIso, draftEndDateIso, 180);
  }, [
    draftDurationMode,
    draftDateIso,
    draftEndDateIso,
    draftMultiPattern,
    draftWeeklyCount,
  ]);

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
    if (!bookingModalOpen || !draftRoomId || computedDraftDates.length === 0) return [];
    if (customTimeInvalid) return [];
    return findBookingConflicts({
      roomId: draftRoomId,
      dates: computedDraftDates,
      slots: computedDraftSlots,
      existingBookings: bookings,
      allSlots: timeSlots,
      customStartTime: isCustomTimeDraft ? draftCustomStartTime : undefined,
      customEndTime: isCustomTimeDraft ? draftCustomEndTime : undefined,
    });
  }, [
    bookingModalOpen,
    draftRoomId,
    computedDraftDates,
    computedDraftSlots,
    bookings,
    timeSlots,
    customTimeInvalid,
    isCustomTimeDraft,
    draftCustomStartTime,
    draftCustomEndTime,
  ]);

  useEffect(() => {
    if (!qrModalRoom) {
      setQrDataUrl('');
      return;
    }
    const payload = `SURINMEC-ROOM-CHECKIN:${qrModalRoom.id}`;
    void QRCode.toDataURL(payload, {
      width: 220,
      margin: 1,
      color: { dark: '#032C22', light: '#FFFFFF' },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(''));
  }, [qrModalRoom]);

  const draftEquipmentAvailability = useMemo(() => {
    if (!bookingModalOpen || equipmentCatalog.length === 0) return [];
    return getEquipmentAvailability({
      equipmentCatalog,
      existingBookings: bookings,
      dates: computedDraftDates,
      slots: computedDraftSlots,
      allSlots: timeSlots,
    });
  }, [bookingModalOpen, equipmentCatalog, bookings, computedDraftDates, computedDraftSlots, timeSlots]);

  const openBookingModal = (
    roomId: string,
    dateIso: string,
    timeSlot: string,
    presetMode: RoomBookingDurationMode = 'single_slot'
  ) => {
    if (!isAuthenticated) {
      onRequireLogin?.();
      return;
    }
    const room = rooms.find((r) => r.id === roomId);
    if (room?.roomStatus === 'ปิดปรับปรุง') {
      openRoomDetailPage(roomId, presetMode, timeSlot);
      return;
    }
    setDraftRoomId(roomId);
    setDraftDurationMode(presetMode);
    setDraftDateIso(dateIso);
    setDraftEndDateIso(addDaysIso(dateIso, 2));
    setDraftMultiPattern('consecutive');
    setDraftMultiDailyScope('full_day');
    setDraftCustomStartTime('09:00');
    setDraftCustomEndTime('11:00');
    setDraftWeeklyCount(4);
    setDraftSelectedSlots([timeSlot || timeSlots[0] || '08:00 - 10:00']);
    setDraftTitle('');
    setDraftBookingReason('');
    setDraftPurpose(
      role === 'faculty' ? 'ประชุมวิชาการ / Journal Club' : 'กลุ่มติว / Study Group'
    );
    setDraftAttendees(room ? Math.min(6, room.capacity) : 6);
    setDraftRequesterEmail((prev) => prev || defaultUserEmail);
    setDraftEquipmentQty({});
    setDraftAttachmentUrl('');
    setDraftAttachmentName('');
    setDraftAttachmentError('');
    setBookingError('');
    setBookingModalOpen(true);
  };

  const toggleDraftSlot = (slot: string) => {
    setBookingError('');
    setDraftSelectedSlots((prev) => {
      if (prev.includes(slot)) {
        return prev.length > 1 ? prev.filter((s) => s !== slot) : prev;
      }
      return timeSlots.filter((s) => prev.includes(s) || s === slot);
    });
  };

  const handleConfirmBooking = (e: React.FormEvent) => {
    e.preventDefault();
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
    if (draftDurationMode === 'multi_day' && draftMultiPattern === 'consecutive' && draftEndDateIso < draftDateIso) {
      setBookingError('วันที่สิ้นสุดต้องไม่น้อยกว่าวันที่เริ่มต้น');
      return;
    }

    const targetRoom = rooms.find((r) => r.id === draftRoomId);
    if (targetRoom?.roomStatus === 'ปิดปรับปรุง') {
      setBookingError('ห้องนี้กำลังปิดปรับปรุงชั่วคราว ไม่สามารถจองได้');
      return;
    }
    if (targetRoom && draftAttendees > targetRoom.capacity) {
      setBookingError(`จำนวนผู้เข้าร่วมเกินความจุของห้อง (${targetRoom.capacity} ที่นั่ง)`);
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
        `พบช่วงเวลาทับซ้อน (${draftConflicts.length} ช่อง) เช่น วันที่ ${formatThaiDateShort(
          firstHit.dateIso
        )} เวลา ${firstHit.slot} น. โดย ${firstHit.booking.bookedBy}`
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

    const success = onBookRoom({
      roomId: draftRoomId,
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
    });

    if (success) {
      setSelectedDate(draftDateIso);
      setBookingModalOpen(false);
    }
  };

  const openReviewModal = (
    booking: RoomBooking,
    defaultDecision: 'ยืนยันการจอง' | 'ไม่อนุมัติ'
  ) => {
    setReviewTarget({ booking, defaultDecision });
    setReviewDecision(defaultDecision);
    setReviewNote(
      defaultDecision === 'ไม่อนุมัติ'
        ? 'ขออภัย ช่วงเวลาดังกล่าวติดภารกิจสอนหลักสูตรหรือห้องไม่พร้อมใช้งาน'
        : ''
    );
    setReviewSendEmail(true);
    setReviewSendLine(true);
    setReviewSendTelegram(
      Boolean(notificationSettings?.telegramNotifyEnabled || booking.requesterTelegramChatId)
    );
    setDispatchOutcome(null);
    setCopiedLineFlag(false);
  };

  const handleSubmitReview = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reviewTarget || !onReviewBooking) return;
    setReviewSubmitting(true);
    const result = await onReviewBooking(reviewTarget.booking.id, reviewDecision, {
      note: reviewNote.trim() || undefined,
      sendEmail: reviewSendEmail,
      sendLine: reviewSendLine,
      sendTelegram: reviewSendTelegram,
    });
    setReviewSubmitting(false);
    if (result) {
      setDispatchOutcome(result);
    } else {
      setReviewTarget(null);
    }
  };

  const copyTextToClipboard = async (text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedLineFlag(true);
      window.setTimeout(() => setCopiedLineFlag(false), 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const selectedModalRoom = rooms.find((r) => r.id === draftRoomId);
  const channelsReadyCount =
    (notificationSettings?.enableEmailNotifications !== false ? 1 : 0) +
    (notificationSettings?.lineNotifyEnabled !== false || notificationSettings?.webhookEnabled ? 1 : 0) +
    (notificationSettings?.telegramNotifyEnabled ? 1 : 0);

  const todayBangkokIso = getBangkokTodayIso();
  const tomorrowBangkokIso = addDaysIso(todayBangkokIso, 1);

  const {
    todayScheduledCount,
    tomorrowScheduledCount,
    dueDayBeforeCount,
    dueBookingDayCount,
  } = useMemo(() => {
    const todayCount = activeBookings.filter((b) =>
      getBookingCoveredDates(b).includes(todayBangkokIso)
    ).length;
    const tomorrowCount = activeBookings.filter((b) =>
      getBookingCoveredDates(b).includes(tomorrowBangkokIso)
    ).length;
    const pendingItems = findPendingBookingReminders(bookings, todayBangkokIso, {
      includeDayBefore: notificationSettings?.notifyDayBeforeBooking !== false,
      includeBookingDay: notificationSettings?.notifyOnBookingDay !== false,
    });
    return {
      todayScheduledCount: todayCount,
      tomorrowScheduledCount: tomorrowCount,
      dueDayBeforeCount: pendingItems.filter((item) => item.stage === 'day_before').length,
      dueBookingDayCount: pendingItems.filter((item) => item.stage === 'booking_day').length,
    };
  }, [activeBookings, bookings, todayBangkokIso, tomorrowBangkokIso, notificationSettings]);

  const handleTriggerSweepClick = async () => {
    if (!onRunRemindersSweep) return;
    setSweepRunning(true);
    try {
      const res = await onRunRemindersSweep({ manual: true });
      if (res) {
        setSweepBanner(res);
      }
    } finally {
      setSweepRunning(false);
    }
  };

  const handleQuickStageDispatch = async (
    booking: RoomBooking,
    stage: RoomBookingNotificationStage
  ) => {
    if (!onSendBookingStageReminder) return;
    setStageDispatchingId(`${booking.id}:${stage}`);
    setCopiedLineFlag(false);
    try {
      const res = await onSendBookingStageReminder(booking.id, stage);
      if (res) {
        setStagePreviewModal({
          bookingTitle: booking.title,
          stageLabel: ROOM_BOOKING_STAGE_LABELS[stage],
          result: res,
        });
      }
    } finally {
      setStageDispatchingId(null);
    }
  };

  return (
    <section className="clinical-surface rounded-2xl p-6 sm:p-7 space-y-6">
      {/* Header + Sub-tab Switcher */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b med-soft-divider pb-5">
        <div>
          <h2 className="font-serif text-xl sm:text-2xl font-bold med-text-deep flex items-center gap-2.5">
            <DoorOpen className="w-5 h-5 med-text-primary" aria-hidden="true" />
            {roomOnlyMode
              ? 'ระบบจองห้องเรียนและห้องประชุมออนไลน์'
              : 'ระบบจองห้องประชุม ห้องติวกลุ่มย่อย และยืม-คืนสื่อการเรียนทางคลินิก'}
          </h2>
          <p className="text-xs sm:text-sm text-slate-600 mt-1">
            รองรับการจองรายช่วงเวลา ครึ่งวัน ทั้งวัน ต่อเนื่องหลายวัน และระยะยาวรายสัปดาห์ พร้อมเหตุผลการจองและแจ้งเตือนผลอนุมัติทาง Email / LINE
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          {!roomOnlyMode ? (
            <div className="inline-flex items-center p-1 med-submenu-rail rounded-lg">
              <button
                type="button"
                onClick={() => setActiveSubTab('rooms')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeSubTab === 'rooms'
                    ? 'bg-white med-text-deep shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                <span>ตารางว่างและจองห้อง ({availableSlotsForDate})</span>
              </button>
              <button
                type="button"
                onClick={() => setActiveSubTab('materials')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  activeSubTab === 'materials'
                    ? 'bg-white med-text-deep shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <BookMarked className="w-3.5 h-3.5" aria-hidden="true" />
                <span>ยืม-คืนตำราและสื่อคลินิก ({activeCheckouts.length} ยืมอยู่)</span>
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap items-center gap-2.5 text-xs">
              <span className="font-medium med-text-accent tabular-nums">
                ว่างวันที่เลือก {availableSlotsForDate} ช่อง · {rooms.length} ห้อง
                {pendingBookingsCount > 0 ? ` · รออนุมัติ ${pendingBookingsCount}` : ''}
              </span>
              {role === 'admin' && onOpenAdminRooms && (
                <button
                  type="button"
                  onClick={onOpenAdminRooms}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold med-soft-chip border rounded-lg hover:brightness-95 cursor-pointer whitespace-nowrap shrink-0"
                >
                  จัดการห้องและรายการจอง (Admin)
                </button>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Sub-tab 1: Professional Room Availability & Booking */}
      {activeSubTab === 'rooms' && (
        <div className="space-y-5">
          {/* Summary Bar + Quick Controls */}
          <div className="flex flex-col xl:flex-row xl:items-center justify-between gap-4 bg-slate-50 border border-slate-200 rounded-xl p-4">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
              <span>
                วันที่เลือก:{' '}
                <strong className="text-slate-900 tabular-nums">
                  {formatThaiDateShort(selectedDate)}
                </strong>
              </span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span>
                ช่องเวลาว่าง:{' '}
                <strong className="text-emerald-700 tabular-nums">
                  {availableSlotsForDate} / {totalSlotsForDate}
                </strong>
              </span>
              <span aria-hidden="true" className="text-slate-300">
                ·
              </span>
              <span>
                {isAuthenticated ? (
                  <>
                    รายการจองของคุณ:{' '}
                    <strong className="med-text-deep tabular-nums">
                      {myActiveBookingsCount} รายการ
                    </strong>
                  </>
                ) : (
                  <span className="inline-flex items-center gap-1 med-text-primary font-medium">
                    <Lock className="w-3 h-3" aria-hidden="true" />
                    เข้าชมสาธารณะ (ล็อกอินเพื่อจองห้อง)
                  </span>
                )}
              </span>
              {isAuthenticated && (
                <>
                  <span aria-hidden="true" className="text-slate-300">
                    ·
                  </span>
                  <span className="text-slate-500">
                    แจ้งผลอนุมัติ: Email · LINE · Telegram ({channelsReadyCount > 0 ? 'เปิดใช้งาน' : 'พร้อมร่างข้อความ'})
                  </span>
                </>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex items-center p-1 bg-white border border-slate-200 rounded-lg">
                {QUICK_DATES.map((d) => (
                  <button
                    key={d.iso}
                    type="button"
                    onClick={() => setSelectedDate(d.iso)}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      selectedDate === d.iso
                        ? 'med-submenu-active'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {d.label}
                  </button>
                ))}
              </div>

              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                aria-label="เลือกวันที่ต้องการตรวจสอบห้องว่าง"
                className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-700 tabular-nums"
              />

              <select
                value={roomTypeFilter}
                onChange={(e) =>
                  setRoomTypeFilter(e.target.value as 'all' | RoomResource['roomType'])
                }
                aria-label="กรองประเภทห้อง"
                className="px-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg text-slate-700"
              >
                <option value="all">ทุกประเภทห้อง</option>
                <option value="Conference Room">ห้องประชุมวิชาการ</option>
                <option value="Study Group Room">ห้องติวกลุ่มย่อย</option>
                <option value="Simulation Briefing">ห้องเตรียม OSCE / Sim</option>
              </select>

              <div className="relative">
                <Search
                  className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={roomSearch}
                  onChange={(e) => setRoomSearch(e.target.value)}
                  placeholder="ค้นหาชื่อห้อง อาคาร อุปกรณ์..."
                  className="w-44 sm:w-52 pl-8 pr-2.5 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                />
              </div>

              <button
                type="button"
                onClick={() => {
                  const firstAvailableRoom =
                    filteredRooms.find(
                      (r) =>
                        r.roomStatus !== 'ปิดปรับปรุง' &&
                        timeSlots.some((slot) => !findBookingForSlot(r.id, selectedDate, slot))
                    ) ?? filteredRooms[0];
                  const firstFreeSlot =
                    (firstAvailableRoom &&
                      timeSlots.find(
                        (slot) => !findBookingForSlot(firstAvailableRoom.id, selectedDate, slot)
                      )) ??
                    timeSlots[0];
                  if (firstAvailableRoom) {
                    openRoomDetailPage(firstAvailableRoom.id, 'single_slot', firstFreeSlot);
                  }
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-semibold med-btn-primary rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                {isAuthenticated ? (
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                ) : (
                  <Lock className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{isAuthenticated ? 'เลือกห้องเพื่อจอง' : 'เข้าสู่ระบบเพื่อจองห้อง'}</span>
              </button>

              {isAuthenticated && filteredRooms[0] && (
                <button
                  type="button"
                  onClick={() =>
                    openBookingModal(
                      filteredRooms[0].id,
                      selectedDate,
                      timeSlots[0],
                      'multi_day'
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium med-soft-chip border rounded-lg hover:brightness-95 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <CalendarRange className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>จองหลายวัน/ระยะยาว</span>
                </button>
              )}

              {canManageAllBookings && onAutoReleaseNoShows && (
                <button
                  type="button"
                  onClick={() => {
                    const released = onAutoReleaseNoShows();
                    setNoShowBanner(
                      released > 0
                        ? `คืนสิทธิ์ห้องว่างอัตโนมัติแล้ว ${released} รายการ (กรณีไม่เช็กอินภายใน 20 นาที)`
                        : 'ไม่พบรายการที่เลยกำหนดเช็กอิน (>20 นาที) ในขณะนี้'
                    );
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-amber-800 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                >
                  <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>ตรวจคืนห้อง No-Show (&gt;20 นาที)</span>
                </button>
              )}
            </div>
          </div>

          {noShowBanner && (
            <div className="p-3 bg-amber-50 border border-amber-200 rounded-lg text-xs text-amber-900 flex items-center justify-between gap-2">
              <span>{noShowBanner}</span>
              <button
                type="button"
                onClick={() => setNoShowBanner(null)}
                className="text-amber-700 hover:underline cursor-pointer shrink-0"
              >
                ปิด
              </button>
            </div>
          )}

          {/* 3-Stage LINE Group & Email Notification Status + Manual Sweep */}
          {isAuthenticated && (
            <div className="rounded-xl med-soft-panel p-4 space-y-3">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
                <div className="space-y-1">
                  <div className="text-xs sm:text-sm font-semibold med-text-deep flex items-center gap-2">
                    <BellRing className="w-4 h-4 med-text-primary" aria-hidden="true" />
                    <span>ระบบแจ้งเตือนการจองห้อง 3 ระยะ (LINE กลุ่ม & Email)</span>
                  </div>
                  <p className="text-[11px] text-slate-600">
                    ปลายทาง:{' '}
                    <strong className="text-slate-800">
                      {notificationSettings?.lineGroupName || 'LINE กลุ่มประสานงานห้องประชุม ศศค.'}
                    </strong>{' '}
                    และอีเมลผู้ขอจอง/ผู้ประสานงาน · วันนี้อ้างอิง {formatThaiDateShort(todayBangkokIso)}
                  </p>
                </div>

                {canManageAllBookings && onRunRemindersSweep && (
                  <button
                    type="button"
                    disabled={sweepRunning}
                    onClick={() => void handleTriggerSweepClick()}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold med-btn-primary disabled:opacity-60 rounded-lg transition-colors whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {sweepRunning
                        ? 'กำลังส่งแจ้งเตือน...'
                        : dueDayBeforeCount + dueBookingDayCount > 0
                          ? `ส่งแจ้งเตือนล่วงหน้า/วันนี้ (${dueDayBeforeCount + dueBookingDayCount} รอบ)`
                          : 'ตรวจและส่งแจ้งเตือน (ก่อนวันจอง / วันนี้)'}
                    </span>
                  </button>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 text-xs">
                <div className="rounded-lg bg-white border border-slate-200 px-3 py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-slate-900">1. ในวันที่ขอจอง</div>
                    <div className="text-[11px] text-slate-500">แจ้งเตือนทันทีเมื่อส่งคำขอ</div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold whitespace-nowrap ${
                      notificationSettings?.notifyOnBookingRequest !== false
                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                        : 'bg-slate-100 border-slate-200 text-slate-600'
                    }`}
                  >
                    {notificationSettings?.notifyOnBookingRequest !== false ? 'เปิดอัตโนมัติ' : 'ปิด'}
                  </span>
                </div>

                <div className="rounded-lg bg-white border border-slate-200 px-3 py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-slate-900">2. ก่อนถึงวันจอง 1 วัน</div>
                    <div className="text-[11px] text-slate-500 tabular-nums">
                      พรุ่งนี้ ({formatThaiDateShort(tomorrowBangkokIso)}): {tomorrowScheduledCount} รายการ
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold tabular-nums whitespace-nowrap ${
                      dueDayBeforeCount > 0
                        ? 'bg-amber-50 border-amber-200 text-amber-800'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    }`}
                  >
                    {dueDayBeforeCount > 0 ? `รอส่ง ${dueDayBeforeCount}` : 'พร้อม/ส่งแล้ว'}
                  </span>
                </div>

                <div className="rounded-lg bg-white border border-slate-200 px-3 py-2.5 flex items-center justify-between gap-2">
                  <div>
                    <div className="font-semibold text-slate-900">3. ในวันที่จอง (วันนี้)</div>
                    <div className="text-[11px] text-slate-500 tabular-nums">
                      วันนี้ ({formatThaiDateShort(todayBangkokIso)}): {todayScheduledCount} รายการ
                    </div>
                  </div>
                  <span
                    className={`px-2 py-0.5 rounded-md border text-[11px] font-semibold tabular-nums whitespace-nowrap ${
                      dueBookingDayCount > 0
                        ? 'bg-amber-50 border-amber-200 text-amber-800'
                        : 'bg-emerald-50 border-emerald-200 text-emerald-800'
                    }`}
                  >
                    {dueBookingDayCount > 0 ? `รอส่ง ${dueBookingDayCount}` : 'พร้อม/ส่งแล้ว'}
                  </span>
                </div>
              </div>

              {sweepBanner && (
                <div className="rounded-lg bg-white border border-emerald-200 p-3 space-y-2 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-emerald-800">{sweepBanner.summaryText}</span>
                    <button
                      type="button"
                      onClick={() => setSweepBanner(null)}
                      className="text-slate-500 hover:text-slate-800 text-[11px] cursor-pointer"
                    >
                      ซ่อน
                    </button>
                  </div>
                  {sweepBanner.digestBody && (
                    <>
                      <pre className="p-2.5 rounded-md bg-slate-50 border border-slate-200 text-[11px] text-slate-700 whitespace-pre-wrap font-sans leading-relaxed">
                        {sweepBanner.digestBody}
                      </pre>
                      <div className="flex flex-wrap items-center gap-2">
                        <button
                          type="button"
                          onClick={() => void copyTextToClipboard(sweepBanner.digestBody || '')}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold med-btn-primary rounded-md cursor-pointer"
                        >
                          {copiedLineFlag ? (
                            <Check className="w-3 h-3" aria-hidden="true" />
                          ) : (
                            <Copy className="w-3 h-3" aria-hidden="true" />
                          )}
                          <span>{copiedLineFlag ? 'คัดลอกข้อความ LINE กลุ่มแล้ว' : 'คัดลอกส่ง LINE กลุ่ม'}</span>
                        </button>
                        <a
                          href={`mailto:${encodeURIComponent(
                            (sweepBanner.recipientEmails ?? []).join(',')
                          )}?subject=${encodeURIComponent(
                            sweepBanner.digestSubject ?? 'สรุปแจ้งเตือนการใช้ห้องประชุม ศศค.'
                          )}&body=${encodeURIComponent(sweepBanner.digestBody)}`}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-semibold med-soft-chip border rounded-md hover:brightness-95"
                        >
                          <Mail className="w-3 h-3" aria-hidden="true" />
                          <span>เปิดส่ง Email สรุป</span>
                        </a>
                      </div>
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Dedicated Room Detail & Direct Booking View (Hotel-Style Suite Page) */}
          {selectedDetailRoom ? (
            <RoomDetailBookingView
              room={selectedDetailRoom}
              role={role}
              isAuthenticated={isAuthenticated}
              currentUserName={currentUserName}
              defaultUserEmail={defaultUserEmail}
              timeSlots={timeSlots}
              bookings={bookings}
              equipmentCatalog={equipmentCatalog}
              selectedDate={selectedDate}
              initialPresetMode={detailPresetMode}
              initialPresetSlot={detailPresetSlot}
              notificationSettings={notificationSettings}
              onBack={() => setSelectedDetailRoomId(null)}
              onBookRoom={onBookRoom}
              onCancelBooking={onCancelBooking}
              onOpenQrModal={(r) => setQrModalRoom(r)}
              onOpenAdminRooms={onOpenAdminRooms}
              onRequireLogin={onRequireLogin}
            />
          ) : (
          <>
          {/* Room View Switcher */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center p-1 med-submenu-rail rounded-lg gap-1">
              <button
                type="button"
                onClick={() => setRoomViewMode('cards')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  roomViewMode === 'cards'
                    ? 'bg-white med-text-deep shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" aria-hidden="true" />
                <span>เลือกห้องแบบการ์ด ({filteredRooms.length})</span>
              </button>
              <button
                type="button"
                onClick={() => setRoomViewMode('daily')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  roomViewMode === 'daily'
                    ? 'bg-white med-text-deep shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ตารางรายวัน
              </button>
              <button
                type="button"
                onClick={() => setRoomViewMode('weekly')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  roomViewMode === 'weekly'
                    ? 'bg-white med-text-deep shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ปฏิทิน 7 วัน
              </button>
              <button
                type="button"
                onClick={() => setRoomViewMode('stats')}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  roomViewMode === 'stats'
                    ? 'bg-white med-text-deep shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                <BarChart3 className="w-3.5 h-3.5" aria-hidden="true" />
                <span>แดชบอร์ดสถิติการใช้งานห้อง</span>
              </button>
              <button
                type="button"
                onClick={() => setRoomViewMode('queue')}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  roomViewMode === 'queue'
                    ? 'bg-white med-text-deep shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                คิวอนุมัติ ({pendingBookingsCount > 0 ? `รอ ${pendingBookingsCount}` : activeBookings.length})
              </button>
            </div>

            {(roomViewMode === 'daily' || roomViewMode === 'weekly') && (
              <div className="text-[11px] text-slate-500 flex flex-wrap items-center gap-x-3 gap-y-1">
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-emerald-100 border border-emerald-300" />
                  ว่าง (กดจองได้)
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-amber-100 border border-amber-300" />
                  รออนุมัติ
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="w-2.5 h-2.5 rounded-xs bg-slate-200 border border-slate-300" />
                  ยืนยันการจองแล้ว
                </span>
              </div>
            )}
          </div>

          {/* VIEW 0: Hotel-Style Room Cards Showcase */}
          {roomViewMode === 'cards' && (
            <div className="space-y-4">
              {filteredRooms.length === 0 ? (
                <div className="py-10 text-center text-xs text-slate-500 border border-dashed border-slate-300 rounded-xl">
                  ไม่พบห้องที่ตรงกับคำค้นหาหรือตัวกรองที่เลือก
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
                  {filteredRooms.map((room) => {
                    const isMaintenance = room.roomStatus === 'ปิดปรับปรุง';
                    const occupiedCount = timeSlots.filter((slot) =>
                      Boolean(findBookingForSlot(room.id, selectedDate, slot))
                    ).length;
                    const freeCount = Math.max(0, timeSlots.length - occupiedCount);
                    const stat = perRoomStatsMap.get(room.id);

                    return (
                      <article
                        key={room.id}
                        className="group rounded-2xl border border-slate-200 bg-white overflow-hidden flex flex-col hover:border-[var(--portal-primary)] hover:-translate-y-0.5 hover:shadow-md transition-all"
                      >
                        <button
                          type="button"
                          onClick={() => openRoomDetailPage(room.id)}
                          className="relative aspect-[4/3] w-full bg-slate-100 overflow-hidden cursor-pointer text-left"
                        >
                          {room.photoUrl ? (
                            <ResilientImage
                              src={room.photoUrl}
                              alt={room.name}
                              fallbackTitle={room.name}
                              className="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
                            />
                          ) : (
                            <div className="w-full h-full flex flex-col items-center justify-center med-hero-surface text-white/90 p-5 text-center">
                              <Building2
                                className="w-10 h-10 mb-2 med-text-accent-soft"
                                aria-hidden="true"
                              />
                              <span className="font-serif text-sm font-semibold">{room.name}</span>
                            </div>
                          )}

                          <div className="absolute inset-0 bg-gradient-to-t from-slate-950/65 via-transparent to-black/20" />

                          <div className="absolute top-3 left-3 bg-slate-950/75 backdrop-blur-xs text-white text-[11px] font-mono px-2.5 py-1 rounded-md border border-white/15">
                            {room.roomCode || ROOM_TYPE_LABELS[room.roomType]}
                          </div>

                          <div className="absolute bottom-3 left-3 right-3 flex items-end justify-between gap-2 text-white">
                            <span className="text-[11px] font-medium flex items-center gap-1 truncate">
                              <MapPin className="w-3 h-3 text-amber-200 shrink-0" aria-hidden="true" />
                              <span className="truncate">{room.location}</span>
                            </span>
                            <span className="text-[11px] font-semibold tabular-nums bg-black/50 px-2 py-0.5 rounded shrink-0">
                              {room.capacity} ที่นั่ง
                            </span>
                          </div>
                        </button>

                        <div className="p-4 sm:p-5 flex-1 flex flex-col justify-between gap-3">
                          <div className="space-y-1.5">
                            <div className="flex items-center justify-between gap-2 text-[11px] text-slate-500">
                              <span className="font-medium med-text-primary">
                                {ROOM_TYPE_LABELS[room.roomType]}
                              </span>
                              {stat && (
                                <span className="tabular-nums text-slate-500">
                                  ใช้งานแล้ว {stat.totalHours} ชม.
                                </span>
                              )}
                            </div>

                            <h3 className="font-serif text-base font-bold med-text-deep leading-snug line-clamp-1">
                              <button
                                type="button"
                                onClick={() => openRoomDetailPage(room.id)}
                                className="text-left hover:underline cursor-pointer"
                              >
                                {room.name}
                              </button>
                            </h3>

                            <p className="text-xs text-slate-600 line-clamp-2 leading-relaxed">
                              {room.description ||
                                room.recommendedFor ||
                                `รองรับการจัดกิจกรรมและการเรียนการสอนสำหรับ ${room.capacity} ที่นั่ง`}
                            </p>

                            <div className="text-[11px] text-slate-500 line-clamp-1 pt-0.5">
                              <strong className="text-slate-700">อุปกรณ์:</strong>{' '}
                              {(room.equipment ?? []).join(' · ')}
                            </div>
                          </div>

                          <div className="pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                            <div className="text-xs font-semibold tabular-nums">
                              {isMaintenance ? (
                                <span className="text-rose-700">ปิดปรับปรุงชั่วคราว</span>
                              ) : freeCount > 0 ? (
                                <span className="text-emerald-700">
                                  ว่าง {freeCount}/{timeSlots.length} ช่วง
                                </span>
                              ) : (
                                <span className="text-slate-500">เต็มแล้วในวันที่เลือก</span>
                              )}
                            </div>

                            <button
                              type="button"
                              onClick={() => openRoomDetailPage(room.id)}
                              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold med-btn-primary rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <span>ดูรายละเอียดและจอง</span>
                              <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* VIEW 4: Per-Room Usage Statistics Dashboard */}
          {roomViewMode === 'stats' && (
            <RoomUsageDashboardPanel
              rooms={rooms}
              bookings={bookings}
              timeSlots={timeSlots}
              onSelectRoomDetail={(rId) => openRoomDetailPage(rId)}
            />
          )}

          {/* VIEW 1: Daily Matrix Table */}
          {roomViewMode === 'daily' && (
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left border-collapse min-w-[860px]">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4 w-64">ห้องประชุม / ห้องติวกลุ่มย่อย</th>
                    {timeSlots.map((slot) => (
                      <th key={slot} className="py-3 px-3 text-center tabular-nums">
                        <span className="inline-flex items-center gap-1 justify-center whitespace-nowrap">
                          <Clock className="w-3.5 h-3.5 text-slate-400" aria-hidden="true" />
                          {slot}
                        </span>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {filteredRooms.map((room) => (
                    <tr key={room.id} className="align-top">
                      <td className="py-3.5 px-4 bg-white">
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => openRoomDetailPage(room.id)}
                            className="font-semibold text-slate-900 hover:med-text-primary hover:underline text-left leading-snug cursor-pointer"
                          >
                            {room.name}
                          </button>
                          <button
                            type="button"
                            onClick={() => setQrModalRoom(room)}
                            title="ดู QR Check-in หน้าห้อง"
                            className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium med-soft-chip border rounded hover:brightness-95 cursor-pointer shrink-0 whitespace-nowrap"
                          >
                            <QrCode className="w-3 h-3" aria-hidden="true" />
                            <span>QR ห้อง</span>
                          </button>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                          <span className="inline-flex items-center gap-1">
                            <MapPin className="w-3 h-3" aria-hidden="true" />
                            {room.location}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="inline-flex items-center gap-1 tabular-nums">
                            <Users className="w-3 h-3" aria-hidden="true" />
                            {room.capacity} ที่นั่ง
                          </span>
                          <span aria-hidden="true">·</span>
                          <span>{ROOM_TYPE_LABELS[room.roomType]}</span>
                        </div>
                        <div className="text-[11px] text-slate-500 mt-1">
                          อุปกรณ์: {(room.equipment ?? []).join(' · ')}
                        </div>
                      </td>

                      {timeSlots.map((slot) => {
                        const booking = findBookingForSlot(room.id, selectedDate, slot);
                        if (!booking) {
                          return (
                            <td key={slot} className="py-3 px-2.5 text-center align-middle">
                              <button
                                type="button"
                                onClick={() => openBookingModal(room.id, selectedDate, slot)}
                                className="w-full py-2.5 px-2 rounded-lg border border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100 font-medium transition-colors cursor-pointer"
                              >
                                {isAuthenticated ? 'ว่าง · กดจอง' : 'ว่าง · ล็อกอินจอง'}
                              </button>
                            </td>
                          );
                        }

                        const canCancel =
                          isAuthenticated &&
                          (canManageAllBookings || booking.bookedBy === currentUserName);

                        return (
                          <td key={slot} className="py-2.5 px-2.5 align-middle">
                            <div
                              className={`p-2.5 rounded-lg border space-y-1 ${
                                booking.status === 'รออนุมัติ'
                                  ? 'border-amber-200 bg-amber-50/75'
                                  : 'border-slate-200 bg-slate-50'
                              }`}
                            >
                              <div className="font-semibold text-slate-900 line-clamp-2 leading-snug">
                                {booking.title}
                              </div>
                              <div className="text-[11px] text-slate-600 truncate">
                                {formatPublicBooker(booking.bookedBy)}
                              </div>
                              {(booking.durationMode && booking.durationMode !== 'single_slot') && (
                                <div className="text-[10px] font-medium med-text-primary">
                                  {booking.recurrenceLabel || DURATION_MODE_LABELS[booking.durationMode]}
                                </div>
                              )}
                              <div className="flex items-center justify-between gap-1 text-[11px] text-slate-500 pt-0.5">
                                <span
                                  className={`font-semibold ${
                                    booking.status === 'รออนุมัติ'
                                      ? 'text-amber-800'
                                      : 'text-emerald-700'
                                  }`}
                                >
                                  {booking.status === 'รออนุมัติ'
                                    ? 'รออนุมัติ'
                                    : `${booking.attendeesCount} คน`}
                                </span>
                                <div className="flex items-center gap-1.5">
                                  {canAdminApprove &&
                                    booking.status === 'รออนุมัติ' &&
                                    onReviewBooking && (
                                      <button
                                        type="button"
                                        onClick={() => openReviewModal(booking, 'ยืนยันการจอง')}
                                        className="text-emerald-700 hover:underline font-semibold cursor-pointer whitespace-nowrap"
                                      >
                                        พิจารณา
                                      </button>
                                    )}
                                  {canCancel && (
                                    <button
                                      type="button"
                                      onClick={() => onCancelBooking(booking.id)}
                                      className="text-rose-700 hover:underline font-medium cursor-pointer whitespace-nowrap shrink-0"
                                    >
                                      ยกเลิก
                                    </button>
                                  )}
                                </div>
                              </div>
                            </div>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* VIEW 2: 7-Day Multi-Day Overview Grid */}
          {roomViewMode === 'weekly' && (
            <div className="overflow-x-auto border border-slate-200 rounded-xl">
              <table className="w-full text-left border-collapse min-w-[880px]">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                    <th className="py-3 px-4 w-56">ห้องเรียน / ห้องประชุม</th>
                    {weeklyHorizonDates.map((dIso) => (
                      <th key={dIso} className="py-3 px-2.5 text-center tabular-nums">
                        <button
                          type="button"
                          onClick={() => {
                            setSelectedDate(dIso);
                            setRoomViewMode('daily');
                          }}
                          className="med-hover-text-primary hover:underline cursor-pointer"
                        >
                          {formatThaiDateShort(dIso)}
                        </button>
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 text-xs">
                  {filteredRooms.map((room) => (
                    <tr key={room.id} className="align-top">
                      <td className="py-3 px-4 bg-white">
                        <div className="font-semibold text-slate-900">{room.name}</div>
                        <div className="text-[11px] text-slate-500 mt-0.5 tabular-nums">
                          {room.location} · {room.capacity} ที่นั่ง
                        </div>
                      </td>
                      {weeklyHorizonDates.map((dIso) => {
                        const occupiedSlots = timeSlots.filter((s) =>
                          Boolean(findBookingForSlot(room.id, dIso, s))
                        );
                        const dayBookings = activeBookings.filter(
                          (b) => b.roomId === room.id && getBookingCoveredDates(b).includes(dIso)
                        );
                        const freeCount = timeSlots.length - occupiedSlots.length;
                        const hasPending = dayBookings.some((b) => b.status === 'รออนุมัติ');
                        const isFull = freeCount <= 0;

                        return (
                          <td key={dIso} className="py-2.5 px-2 text-center align-middle">
                            <button
                              type="button"
                              onClick={() => {
                                if (isFull || !isAuthenticated) {
                                  setSelectedDate(dIso);
                                  setRoomViewMode('daily');
                                  return;
                                }
                                const nextFreeSlot =
                                  timeSlots.find((s) => !occupiedSlots.includes(s)) ?? timeSlots[0];
                                openBookingModal(room.id, dIso, nextFreeSlot, 'single_slot');
                              }}
                              className={`w-full py-2.5 px-2 rounded-lg border text-[11px] transition-colors cursor-pointer ${
                                isFull
                                  ? 'border-slate-200 bg-slate-100 text-slate-600'
                                  : hasPending
                                    ? 'border-amber-200 bg-amber-50/70 text-amber-900 hover:bg-amber-100'
                                    : occupiedSlots.length > 0
                                      ? 'med-soft-chip hover:brightness-95'
                                      : 'border-emerald-200 bg-emerald-50/70 text-emerald-800 hover:bg-emerald-100'
                              }`}
                            >
                              <div className="font-semibold tabular-nums">
                                {isFull
                                  ? 'เต็มทั้งวัน'
                                  : `ว่าง ${freeCount}/${timeSlots.length} ช่วง`}
                              </div>
                              <div className="text-[10px] opacity-80 truncate mt-0.5">
                                {dayBookings.length > 0
                                  ? `${dayBookings.length} รายการ`
                                  : 'กดเพื่อจอง'}
                              </div>
                            </button>
                          </td>
                        );
                      })}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}

          {/* Reservations & Approval Queue List (Always shown below Matrix or full in queue view) */}
          <div className="space-y-3 pt-1">
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
              <div>
                <h3 className="text-xs font-semibold med-text-deep uppercase tracking-wider">
                  รายการจองห้องและคิวอนุมัติ ({listedBookings.length} รายการ
                  {pendingBookingsCount > 0 ? ` · รออนุมัติ ${pendingBookingsCount}` : ''})
                </h3>
                <p className="text-[11px] text-slate-500 mt-0.5">
                  แสดงช่วงวันที่ ระยะเวลา เหตุผลในการจอง และบันทึกผลการส่งแจ้งเตือน Email / LINE
                </p>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search
                    className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2"
                    aria-hidden="true"
                  />
                  <input
                    type="text"
                    value={bookingSearch}
                    onChange={(e) => setBookingSearch(e.target.value)}
                    placeholder="ค้นหาหัวข้อ ห้อง ผู้จอง หรือเหตุผล..."
                    className="w-56 sm:w-64 pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                  />
                </div>

                <div className="inline-flex items-center p-0.5 med-submenu-rail rounded-lg">
                  <button
                    type="button"
                    onClick={() => setBookingListFilter('active')}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md cursor-pointer ${
                      bookingListFilter === 'active'
                        ? 'bg-white med-text-deep shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    ใช้งาน/รออนุมัติ ({activeBookings.length})
                  </button>
                  <button
                    type="button"
                    onClick={() => setBookingListFilter('pending')}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md cursor-pointer ${
                      bookingListFilter === 'pending'
                        ? 'bg-white text-amber-800 shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    รออนุมัติ ({pendingBookingsCount})
                  </button>
                  <button
                    type="button"
                    onClick={() => setBookingListFilter('all')}
                    className={`px-2.5 py-1 text-[11px] font-medium rounded-md cursor-pointer ${
                      bookingListFilter === 'all'
                        ? 'bg-white med-text-deep shadow-xs'
                        : 'text-slate-600'
                    }`}
                  >
                    ทั้งหมด ({bookings.length})
                  </button>
                </div>

                {activeBookings.some((b) => b.status === 'ยืนยันการจอง') && (
                  <button
                    type="button"
                    onClick={() => {
                      const confirmed = activeBookings.filter((b) => b.status === 'ยืนยันการจอง');
                      const events = confirmed.flatMap((b) => {
                        const r = rooms.find((item) => item.id === b.roomId);
                        const dates = getBookingCoveredDates(b);
                        const slots = getBookingCoveredSlots(b, timeSlots);
                        const startT = slots[0]?.split('-')[0]?.trim() || '08:00';
                        const endT = slots[slots.length - 1]?.split('-')[1]?.trim() || '16:00';
                        return dates.map((d, idx) => ({
                          uid: `room-${b.id}-${idx + 1}`,
                          title: `[ศศค.] ${b.title}`,
                          dateIso: d,
                          timeRange: `${startT} - ${endT}`,
                          location: r ? `${r.name} (${r.location})` : b.roomId,
                          description: `ผู้จอง: ${b.bookedBy} · เหตุผล: ${b.bookingReason || b.purpose}`,
                        }));
                      });
                      const ics = buildIcsCalendarText('ตารางจองห้องประชุม ศศค. รพ.สุรินทร์', events);
                      downloadIcsFile('surin-mec-confirmed-rooms.ics', ics);
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-[11px] font-medium med-soft-chip border rounded-lg hover:brightness-95 cursor-pointer whitespace-nowrap shrink-0"
                  >
                    <CalendarPlus className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>ส่งออกทั้งหมด (.ics)</span>
                  </button>
                )}
              </div>
            </div>

            {listedBookings.length === 0 ? (
              <div className="text-xs text-slate-500 py-5 border border-dashed border-slate-200 rounded-lg text-center">
                ไม่พบรายการจองห้องในเงื่อนไขที่เลือก
              </div>
            ) : (
              <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl px-4">
                {listedBookings.map((booking) => {
                  const room = rooms.find((r) => r.id === booking.roomId);
                  const isActiveOrPending =
                    booking.status === 'ยืนยันการจอง' || booking.status === 'รออนุมัติ';
                  const canCancel =
                    isAuthenticated &&
                    isActiveOrPending &&
                    (canManageAllBookings || booking.bookedBy === currentUserName);
                  const canReview =
                    canAdminApprove &&
                    booking.status === 'รออนุมัติ' &&
                    Boolean(onReviewBooking);
                  const canViewContactDetails =
                    isAuthenticated &&
                    (canManageAllBookings || booking.bookedBy === currentUserName);
                  const durationText = booking.durationMode
                    ? booking.recurrenceLabel || DURATION_MODE_LABELS[booking.durationMode]
                    : 'รายช่วงเวลา';

                  return (
                    <div
                      key={booking.id}
                      className="py-4 flex flex-col lg:flex-row lg:items-center justify-between gap-3 text-xs"
                    >
                      <div className="space-y-1.5 min-w-0">
                        <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-slate-500">
                          <span className="font-semibold med-text-deep tabular-nums">
                            {formatBookingDateSpan(booking)} · {booking.timeSlot}
                          </span>
                          <span aria-hidden="true">·</span>
                          <span className="font-medium med-text-accent">{durationText}</span>
                          <span aria-hidden="true">·</span>
                          <span>{room?.name ?? booking.roomId}</span>
                          <span aria-hidden="true">·</span>
                          <span>{booking.purpose}</span>
                        </div>

                        <div className="text-sm font-semibold text-slate-900">
                          {booking.title}
                        </div>

                        {booking.bookingReason && (
                          <div className="text-xs text-slate-600 leading-relaxed">
                            <span className="font-medium text-slate-700">เหตุผลในการจอง:</span>{' '}
                            {booking.bookingReason}
                          </div>
                        )}

                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-slate-600">
                          <span>
                            ผู้จอง: {formatPublicBooker(booking.bookedBy)} (
                            <span className="tabular-nums">{booking.attendeesCount}</span> คน)
                          </span>
                          {canViewContactDetails && booking.requesterEmail && (
                            <span className="inline-flex items-center gap-1 text-slate-500">
                              <Mail className="w-3 h-3" aria-hidden="true" />
                              {booking.requesterEmail}
                            </span>
                          )}
                          {canViewContactDetails && booking.requesterLineId && (
                            <span className="inline-flex items-center gap-1 text-slate-500">
                              <MessageSquare className="w-3 h-3" aria-hidden="true" />
                              LINE: {booking.requesterLineId}
                            </span>
                          )}
                          {canViewContactDetails && booking.requesterTelegramChatId && (
                            <span className="inline-flex items-center gap-1 text-slate-500">
                              <Send className="w-3 h-3" aria-hidden="true" />
                              Telegram: {booking.requesterTelegramChatId}
                            </span>
                          )}
                          {booking.approvedBy && (
                            <span className="text-slate-500">
                              · ผู้อนุมัติ: {booking.approvedBy}
                            </span>
                          )}
                          {booking.rejectionNote && (
                            <span className="text-rose-700">
                              · หมายเหตุ: {booking.rejectionNote}
                            </span>
                          )}
                          {(booking.lastReminderLabel || booking.notificationLog) && (
                            <span className="med-text-accent font-medium">
                              · {booking.lastReminderLabel || booking.notificationLog}
                            </span>
                          )}
                          {booking.checkedInAt && (
                            <span className="inline-flex items-center gap-1 text-emerald-700 font-medium tabular-nums">
                              <QrCode className="w-3 h-3" aria-hidden="true" />
                              เช็กอินเข้าห้องแล้ว ({booking.checkedInAt} น.)
                            </span>
                          )}
                          {booking.autoReleasedAt && (
                            <span className="text-amber-800 font-medium tabular-nums">
                              · คืนห้องอัตโนมัติ (No-Show {booking.autoReleasedAt})
                            </span>
                          )}
                          {!booking.checkedInAt &&
                            booking.status === 'ยืนยันการจอง' &&
                            isBookingNoShowOverdue(booking) && (
                              <span className="text-amber-800 font-semibold">
                                · เกินเวลาเช็กอิน 20 นาทีแล้ว (No-Show Alert)
                              </span>
                            )}
                        </div>

                        {/* 3-Stage Notification Progress Tags */}
                        {isActiveOrPending && (
                          <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[11px]">
                            {(() => {
                              const keys = Array.isArray(booking.reminderSentKeys)
                                ? booking.reminderSentKeys
                                : [];
                              const reqSent =
                                keys.some((k) => k.startsWith('request_day:')) ||
                                Boolean(booking.requestedDateIso);
                              const dayBeforeSent = keys.some((k) => k.startsWith('day_before:'));
                              const sameDaySent = keys.some((k) => k.startsWith('booking_day:'));
                              return (
                                <>
                                  <span
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border ${
                                      reqSent
                                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                        : 'bg-slate-50 border-slate-200 text-slate-600'
                                    }`}
                                  >
                                    {reqSent && <Check className="w-3 h-3" aria-hidden="true" />}
                                    <span>วันที่ขอจอง</span>
                                  </span>
                                  <span
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border ${
                                      dayBeforeSent
                                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                        : 'bg-slate-50 border-slate-200 text-slate-600'
                                    }`}
                                  >
                                    {dayBeforeSent && <Check className="w-3 h-3" aria-hidden="true" />}
                                    <span>ก่อนวันจอง 1 วัน</span>
                                  </span>
                                  <span
                                    className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-md border ${
                                      sameDaySent
                                        ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                                        : 'bg-slate-50 border-slate-200 text-slate-600'
                                    }`}
                                  >
                                    {sameDaySent && <Check className="w-3 h-3" aria-hidden="true" />}
                                    <span>ในวันที่จอง</span>
                                  </span>
                                </>
                              );
                            })()}
                          </div>
                        )}

                        {(booking.requestedEquipment && booking.requestedEquipment.length > 0 ||
                          booking.attachmentUrl) && (
                          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-[11px]">
                            {booking.requestedEquipment && booking.requestedEquipment.length > 0 && (
                              <span className="text-slate-600">
                                <strong className="text-slate-800">อุปกรณ์เสริม:</strong>{' '}
                                {booking.requestedEquipment
                                  .map((eq) => `${eq.equipmentName} x${eq.quantity}`)
                                  .join(', ')}
                              </span>
                            )}
                            {booking.attachmentUrl && sanitizeAttachmentUrl(booking.attachmentUrl) && (
                              <a
                                href={sanitizeAttachmentUrl(booking.attachmentUrl)}
                                download={
                                  booking.attachmentUrl.startsWith('data:')
                                    ? booking.attachmentName || 'booking-attachment.pdf'
                                    : undefined
                                }
                                target={booking.attachmentUrl.startsWith('data:') ? undefined : '_blank'}
                                rel="noopener noreferrer"
                                className="inline-flex items-center gap-1 font-semibold med-text-primary hover:underline"
                              >
                                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                                <span>{booking.attachmentName || 'เอกสารแนบ (.pdf)'}</span>
                              </a>
                            )}
                          </div>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 shrink-0">
                        <span
                          className={`inline-flex items-center gap-1 font-semibold ${
                            booking.status === 'ยืนยันการจอง'
                              ? 'text-emerald-700'
                              : booking.status === 'รออนุมัติ'
                                ? 'text-amber-700'
                                : 'text-rose-700'
                          }`}
                        >
                          {booking.status === 'ยืนยันการจอง' ? (
                            <CheckCircle2 className="w-3.5 h-3.5" aria-hidden="true" />
                          ) : (
                            <Clock className="w-3.5 h-3.5" aria-hidden="true" />
                          )}
                          {booking.status}
                        </span>

                        {booking.status === 'ยืนยันการจอง' && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                downloadBookingIcs(booking, room?.name ?? booking.roomId, room?.location)
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium med-text-deep bg-slate-50 border border-slate-200 hover:bg-slate-100 rounded-md cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <CalendarPlus className="w-3.5 h-3.5" aria-hidden="true" />
                              <span>.ics</span>
                            </button>
                            <a
                              href={buildGoogleCalendarUrl(
                                booking,
                                room?.name ?? booking.roomId,
                                room?.location
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium med-soft-chip border hover:brightness-95 rounded-md whitespace-nowrap shrink-0"
                            >
                              <ExternalLink className="w-3 h-3" aria-hidden="true" />
                              <span>Google Cal</span>
                            </a>
                          </>
                        )}

                        {isAuthenticated &&
                          booking.status === 'ยืนยันการจอง' &&
                          !booking.checkedInAt &&
                          onCheckInBooking &&
                          (canManageAllBookings || booking.bookedBy === currentUserName) && (
                            <button
                              type="button"
                              onClick={() => onCheckInBooking(booking.id, 'manual')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold med-btn-primary rounded-md cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <QrCode className="w-3 h-3" aria-hidden="true" />
                              <span>เช็กอินห้อง</span>
                            </button>
                          )}

                        {canReview && onReviewBooking && (
                          <>
                            <button
                              type="button"
                              onClick={() => openReviewModal(booking, 'ยืนยันการจอง')}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-semibold text-white bg-emerald-600 hover:bg-emerald-700 rounded-md cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <Send className="w-3 h-3" aria-hidden="true" />
                              <span>อนุมัติ & แจ้งเตือน</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => openReviewModal(booking, 'ไม่อนุมัติ')}
                              className="px-2.5 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-md hover:bg-rose-100 cursor-pointer whitespace-nowrap shrink-0"
                            >
                              ไม่อนุมัติ
                            </button>
                          </>
                        )}

                        {canManageAllBookings &&
                          isActiveOrPending &&
                          onSendBookingStageReminder && (
                            <>
                              <button
                                type="button"
                                disabled={stageDispatchingId === `${booking.id}:day_before`}
                                onClick={() => void handleQuickStageDispatch(booking, 'day_before')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium med-soft-chip border hover:brightness-95 disabled:opacity-60 rounded-md cursor-pointer whitespace-nowrap shrink-0"
                              >
                                <BellRing className="w-3 h-3" aria-hidden="true" />
                                <span>แจ้งก่อนวันจอง (1 วัน)</span>
                              </button>
                              <button
                                type="button"
                                disabled={stageDispatchingId === `${booking.id}:booking_day`}
                                onClick={() => void handleQuickStageDispatch(booking, 'booking_day')}
                                className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium med-btn-primary disabled:opacity-60 rounded-md cursor-pointer whitespace-nowrap shrink-0"
                              >
                                <Send className="w-3 h-3" aria-hidden="true" />
                                <span>แจ้งในวันที่จอง</span>
                              </button>
                            </>
                          )}

                        {!canReview &&
                          canAdminApprove &&
                          onReviewBooking &&
                          (booking.status === 'ยืนยันการจอง' || booking.status === 'ไม่อนุมัติ') && (
                            <button
                              type="button"
                              onClick={() =>
                                openReviewModal(
                                  booking,
                                  booking.status === 'ไม่อนุมัติ' ? 'ไม่อนุมัติ' : 'ยืนยันการจอง'
                                )
                              }
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium med-soft-chip border hover:brightness-95 rounded-md cursor-pointer whitespace-nowrap shrink-0"
                            >
                              <Send className="w-3 h-3" aria-hidden="true" />
                              <span>ส่งแจ้งเตือนซ้ำ Email/LINE/Telegram</span>
                            </button>
                          )}

                        {canCancel && (
                          <button
                            type="button"
                            onClick={() => onCancelBooking(booking.id)}
                            className="px-2.5 py-1.5 text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-md hover:bg-rose-100 cursor-pointer whitespace-nowrap shrink-0"
                          >
                            ยกเลิกจอง
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
          </>
          )}
        </div>
      )}

      {/* Sub-tab 2: Clinical Reference Materials & Checkout */}
      {activeSubTab === 'materials' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5 p-1 med-submenu-rail rounded-lg self-start">
              {(
                [
                  'ทั้งหมด',
                  'ตำราแพทย์มาตรฐาน',
                  'คู่มือแนวทางเวชปฏิบัติ',
                  'อุปกรณ์ฝึกทักษะ / ชุดตรวจ',
                ] as const
              ).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setMaterialCategory(cat)}
                  className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    materialCategory === cat
                      ? 'bg-white med-text-deep shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
                aria-hidden="true"
              />
              <input
                type="text"
                value={materialSearch}
                onChange={(e) => setMaterialSearch(e.target.value)}
                placeholder="ค้นหาชื่อตำรา รหัส Call No. หรือกลุ่มงาน..."
                className="w-full sm:w-72 pl-9 pr-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg"
              />
            </div>
          </div>

          <div className="overflow-x-auto border border-slate-200 rounded-xl">
            <table className="w-full text-left border-collapse min-w-[760px]">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs font-semibold text-slate-600">
                  <th className="py-3 px-4">รหัส / รายการสื่อการเรียนรู้</th>
                  <th className="py-3 px-4">ประเภทและชั้นวาง</th>
                  <th className="py-3 px-4 text-center">ระยะเวลายืม</th>
                  <th className="py-3 px-4 text-center">คงเหลือ</th>
                  <th className="py-3 px-4 text-right">ดำเนินการ</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs sm:text-sm">
                {filteredMaterials.map((mat) => {
                  const alreadyBorrowedByUser =
                    isAuthenticated &&
                    activeCheckouts.some(
                      (c) => c.materialId === mat.id && c.borrowerName === currentUserName
                    );
                  const outOfStock = mat.availableCopies <= 0;

                  return (
                    <tr key={mat.id} className="hover:bg-slate-50/70">
                      <td className="py-3.5 px-4">
                        <div className="font-mono text-xs med-text-deep font-semibold tabular-nums">
                          {mat.callNumber}
                        </div>
                        <div className="font-medium text-slate-900 mt-0.5">{mat.title}</div>
                        <div className="text-xs text-slate-500 mt-0.5">{mat.department}</div>
                      </td>
                      <td className="py-3.5 px-4 text-xs text-slate-600">
                        <div className="font-medium text-slate-800">{mat.category}</div>
                        <div className="text-slate-500 mt-0.5">{mat.shelfLocation}</div>
                      </td>
                      <td className="py-3.5 px-4 text-center text-xs text-slate-700 tabular-nums whitespace-nowrap">
                        {mat.loanDays} วัน
                      </td>
                      <td className="py-3.5 px-4 text-center tabular-nums whitespace-nowrap">
                        <span
                          className={`text-xs font-semibold ${
                            outOfStock ? 'text-rose-700' : 'text-emerald-700'
                          }`}
                        >
                          {mat.availableCopies} / {mat.totalCopies}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        {alreadyBorrowedByUser ? (
                          <span className="text-xs font-medium med-text-deep whitespace-nowrap">
                            คุณกำลังยืมรายการนี้อยู่
                          </span>
                        ) : (
                          <button
                            type="button"
                            disabled={isAuthenticated && outOfStock}
                            onClick={() => {
                              if (!isAuthenticated) {
                                onRequireLogin?.();
                                return;
                              }
                              onCheckoutMaterial(mat.id);
                            }}
                            className={`px-3 py-1.5 text-xs font-medium rounded-lg transition-colors whitespace-nowrap shrink-0 ${
                              isAuthenticated && outOfStock
                                ? 'bg-slate-100 text-slate-400 cursor-not-allowed'
                                : 'med-btn-primary cursor-pointer'
                            }`}
                          >
                            {!isAuthenticated
                              ? 'เข้าสู่ระบบเพื่อยืม'
                              : outOfStock
                                ? 'ถูกยืมครบแล้ว'
                                : 'ยืมสื่อ / Check Out'}
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="space-y-3">
            <h3 className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
              รายการยืม-คืนสื่ออ้างอิงทางคลินิก ({checkouts.length} รายการ)
            </h3>
            <div className="divide-y divide-slate-200 border border-slate-200 rounded-xl px-4">
              {checkouts.map((rec) => {
                const canReturn =
                  isAuthenticated &&
                  rec.status === 'กำลังยืม' &&
                  (canManageAllBookings || rec.borrowerName === currentUserName);

                return (
                  <div
                    key={rec.id}
                    className="py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
                  >
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-slate-500">
                        <span className="font-mono font-semibold med-text-deep">
                          {rec.callNumber}
                        </span>
                        <span aria-hidden="true">·</span>
                        <span>ผู้ยืม: {formatPublicBorrower(rec.borrowerName)}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">ยืม {rec.checkedOutDate}</span>
                        <span aria-hidden="true">·</span>
                        <span className="tabular-nums">กำหนดคืน {rec.dueDate}</span>
                      </div>
                      <div className="text-sm font-medium text-slate-900">
                        {rec.materialTitle}
                      </div>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                      <span
                        className={`font-semibold ${
                          rec.status === 'กำลังยืม' ? 'text-amber-700' : 'text-emerald-700'
                        }`}
                      >
                        {rec.status === 'คืนแล้ว' && rec.returnedDate
                          ? `คืนแล้ว (${rec.returnedDate})`
                          : rec.status}
                      </span>

                      {canReturn && (
                        <button
                          type="button"
                          onClick={() => onReturnMaterial(rec.id)}
                          className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-emerald-800 bg-emerald-50 border border-emerald-200 rounded-md hover:bg-emerald-100 cursor-pointer whitespace-nowrap shrink-0"
                        >
                          <RotateCcw className="w-3 h-3" aria-hidden="true" />
                          <span>บันทึกคืนสื่อ</span>
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {/* Professional Multi-Mode Room Booking Modal */}
      {bookingModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center luxe-modal-backdrop p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="room-booking-modal-title"
        >
          <div className="bg-white border med-border-soft rounded-2xl w-full max-w-2xl max-h-[92vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 med-modal-header">
              <div>
                <h3
                  id="room-booking-modal-title"
                  className="font-serif text-base sm:text-lg font-bold"
                >
                  แบบฟอร์มขอจองห้องเรียนและห้องประชุมออนไลน์
                </h3>
                <p className="text-[11px] med-text-accent-soft mt-0.5">
                  เลือกจองรายช่วงเวลา ครึ่งวัน ทั้งวัน หรือต่อเนื่องหลายวัน/ระยะยาว พร้อมแจ้งผลผ่าน Email และ LINE
                </p>
              </div>
              <button
                type="button"
                onClick={() => setBookingModalOpen(false)}
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-white/80 hover:text-white cursor-pointer"
                aria-label="ปิดหน้าต่าง"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={handleConfirmBooking}
              className="p-6 overflow-y-auto space-y-5 text-xs sm:text-sm"
            >
              {/* 1. Room selection */}
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  ห้องที่ต้องการขอใช้งาน
                </label>
                <select
                  value={draftRoomId}
                  onChange={(e) => {
                    setDraftRoomId(e.target.value);
                    setBookingError('');
                  }}
                  className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                >
                  {rooms.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.name} (สูงสุด {r.capacity} ที่นั่ง)
                    </option>
                  ))}
                </select>
                {selectedModalRoom && (
                  <p className="text-[11px] text-slate-500 mt-1">
                    {selectedModalRoom.location} · อุปกรณ์:{' '}
                    {selectedModalRoom.equipment.join(' · ')}
                  </p>
                )}
              </div>

              {/* 2. Duration Mode Selector */}
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/75 p-4">
                <div className="text-xs font-semibold med-text-deep">
                  1. เลือกรูปแบบระยะเวลาการจอง
                </div>
                <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-1.5">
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
                      className={`px-2.5 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                        draftDurationMode === mode.id
                          ? 'med-submenu-active border-transparent'
                          : 'bg-white text-slate-700 border-slate-300 hover:border-[var(--portal-primary)]'
                      }`}
                    >
                      {mode.label}
                    </button>
                  ))}
                </div>

                {/* Date controls */}
                {draftDurationMode !== 'multi_day' ? (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        วันที่ใช้งาน
                      </label>
                      <input
                        type="date"
                        value={draftDateIso}
                        onChange={(e) => {
                          setDraftDateIso(e.target.value);
                          setBookingError('');
                        }}
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg tabular-nums"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-medium text-slate-700 mb-1">
                        สรุปช่วงเวลาที่ครอบคลุม
                      </label>
                      <div className="px-3 py-2 text-xs bg-white border border-slate-200 rounded-lg font-medium med-text-primary tabular-nums">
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
                  <div className="space-y-3 pt-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        type="button"
                        onClick={() => setDraftMultiPattern('consecutive')}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md border cursor-pointer ${
                          draftMultiPattern === 'consecutive'
                            ? 'med-btn-primary border-transparent'
                            : 'bg-white text-slate-700 border-slate-300'
                        }`}
                      >
                        จองต่อเนื่องหลายวัน (ระบุวันเริ่ม–สิ้นสุด)
                      </button>
                      <button
                        type="button"
                        onClick={() => setDraftMultiPattern('weekly')}
                        className={`px-3 py-1.5 text-xs font-medium rounded-md border cursor-pointer ${
                          draftMultiPattern === 'weekly'
                            ? 'med-btn-primary border-transparent'
                            : 'bg-white text-slate-700 border-slate-300'
                        }`}
                      >
                        จองระยะยาวรายสัปดาห์ (เช่น ทุกสัปดาห์)
                      </button>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          วันที่เริ่มต้น
                        </label>
                        <input
                          type="date"
                          value={draftDateIso}
                          onChange={(e) => {
                            setDraftDateIso(e.target.value);
                            setBookingError('');
                          }}
                          className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg tabular-nums"
                        />
                      </div>

                      {draftMultiPattern === 'consecutive' ? (
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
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
                            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg tabular-nums"
                          />
                        </div>
                      ) : (
                        <div>
                          <label className="block text-xs font-medium text-slate-700 mb-1">
                            จำนวนสัปดาห์ต่อเนื่อง
                          </label>
                          <select
                            value={draftWeeklyCount}
                            onChange={(e) => setDraftWeeklyCount(Number(e.target.value))}
                            className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg tabular-nums"
                          >
                            {[2, 4, 6, 8, 10, 12, 16, 24, 36, 52].map((w) => (
                              <option key={w} value={w}>
                                ต่อเนื่อง {w} สัปดาห์
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div>
                        <label className="block text-xs font-medium text-slate-700 mb-1">
                          ช่วงเวลาในแต่ละวัน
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
                          className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                        >
                          <option value="full_day">ทั้งวัน (08:00 - 20:00)</option>
                          <option value="half_morning">ครึ่งวันเช้า (08:00 - 12:00)</option>
                          <option value="half_afternoon">ครึ่งวันบ่าย (13:00 - 17:00)</option>
                          <option value="single_slot">เลือกช่วงเวลาเอง</option>
                          <option value="custom_time">ระบุเวลาเริ่ม–สิ้นสุดเอง</option>
                        </select>
                      </div>
                    </div>
                  </div>
                )}

                {/* Custom Start/End Time Inputs */}
                {isCustomTimeDraft && (
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1 rounded-lg bg-white border border-slate-200 p-3">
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
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg tabular-nums"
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
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg tabular-nums"
                      />
                    </div>
                    <div className="flex flex-col justify-end">
                      <div className="text-[11px] text-slate-500 mb-1">ระยะเวลาใช้งาน</div>
                      <div
                        className={`px-3 py-2 text-xs rounded-lg border font-medium tabular-nums ${
                          customTimeInvalid
                            ? 'bg-rose-50 border-rose-200 text-rose-700'
                            : 'bg-slate-50 border-slate-200 med-text-primary'
                        }`}
                      >
                        {customTimeInvalid
                          ? 'เวลาสิ้นสุดต้องมากกว่าเวลาเริ่ม'
                          : `${draftCustomStartTime}–${draftCustomEndTime} น. (${customTimeDurationLabel})`}
                      </div>
                    </div>
                  </div>
                )}

                {/* Slot selection checkboxes when single_slot or multi-day custom slots */}
                {(draftDurationMode === 'single_slot' ||
                  (draftDurationMode === 'multi_day' && draftMultiDailyScope === 'single_slot')) && (
                  <div className="space-y-1.5 pt-1">
                    <div className="text-[11px] font-medium text-slate-600">
                      เลือกช่วงเวลา (กดเลือกได้หลายช่วงเวลาพร้อมกัน):
                    </div>
                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                      {timeSlots.map((slot) => {
                        const isChecked = draftSelectedSlots.includes(slot);
                        const singleDayOccupied =
                          computedDraftDates.length === 1 &&
                          Boolean(findBookingForSlot(draftRoomId, computedDraftDates[0], slot));
                        return (
                          <button
                            key={slot}
                            type="button"
                            onClick={() => toggleDraftSlot(slot)}
                            className={`px-2.5 py-2 text-xs rounded-lg border text-left transition-colors cursor-pointer tabular-nums ${
                              isChecked
                                ? 'med-soft-chip border-[var(--portal-primary)] font-semibold'
                                : 'bg-white border-slate-200 text-slate-700 hover:border-slate-300'
                            }`}
                          >
                            <div>{slot} น.</div>
                            {singleDayOccupied && (
                              <div className="text-[10px] text-rose-700 font-medium">
                                ชนกับรายการเดิม
                              </div>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Real-time Availability & Conflict Summary */}
                <div
                  className={`rounded-lg px-3 py-2 text-xs flex items-start gap-2 border ${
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
                          พบช่วงเวลาทับซ้อน {draftConflicts.length} ช่วงเวลา
                        </div>
                        <div className="text-[11px]">
                          ตัวอย่าง: {formatThaiDateShort(draftConflicts[0].dateIso)} เวลา{' '}
                          {draftConflicts[0].slot} น. ({draftConflicts[0].booking.title})
                        </div>
                      </>
                    ) : (
                      <div className="font-medium tabular-nums">
                        พร้อมจองจำนวน {computedDraftDates.length} วัน · รวม{' '}
                        {computedDraftDates.length * computedDraftSlots.length} ช่วงเวลา (ไม่พบการซ้ำซ้อน)
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* 3. Title, Purpose, Attendees, Reason */}
              <div className="space-y-3">
                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    หัวข้อกิจกรรม / รายวิชา / การประชุม *
                  </label>
                  <input
                    type="text"
                    value={draftTitle}
                    onChange={(e) => {
                      setDraftTitle(e.target.value);
                      setBookingError('');
                    }}
                    placeholder="เช่น อบรมปฐมนิเทศ นศพ.ปี 4 ต่อเนื่อง หรือ สอบ OSCE กลุ่มงานศัลยศาสตร์"
                    className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
                  />
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      วัตถุประสงค์หลัก
                    </label>
                    <select
                      value={draftPurpose}
                      onChange={(e) =>
                        setDraftPurpose(e.target.value as RoomBooking['purpose'])
                      }
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg"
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
                    <label className="block text-xs font-semibold text-slate-700 mb-1">
                      จำนวนผู้เข้าร่วม (คน)
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={selectedModalRoom?.capacity ?? 200}
                      value={draftAttendees}
                      onChange={(e) => {
                        setDraftAttendees(Number(e.target.value));
                        setBookingError('');
                      }}
                      className="w-full px-3 py-2 text-sm bg-white border border-slate-300 rounded-lg tabular-nums"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-slate-700 mb-1">
                    เหตุผลและความจำเป็นในการขอใช้ห้อง *
                  </label>
                  <textarea
                    rows={3}
                    value={draftBookingReason}
                    onChange={(e) => {
                      setDraftBookingReason(e.target.value);
                      setBookingError('');
                    }}
                    placeholder="ระบุเหตุผลการขอใช้งาน อุปกรณ์โสตฯ ที่ต้องการใช้ หรือรายละเอียดผู้เข้าอบรมเพื่อให้ผู้อนุมัติพิจารณา"
                    className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              {/* 4. Optional Equipment Reservation */}
              {draftEquipmentAvailability.length > 0 && (
                <div className="rounded-xl border border-slate-200 bg-slate-50/75 p-4 space-y-2.5">
                  <div className="text-xs font-semibold med-text-deep">
                    จองอุปกรณ์โสตทัศนูปกรณ์ / หุ่นจำลองเพิ่มเติม (ตรวจสอบสต็อกคงเหลือตามวัน-เวลา)
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                    {draftEquipmentAvailability.map((info) => {
                      const currentQty = draftEquipmentQty[info.item.id] ?? 0;
                      const outOfStock = info.remainingCount <= 0;
                      return (
                        <div
                          key={info.item.id}
                          className="bg-white border border-slate-200 rounded-lg px-3 py-2 flex items-center justify-between gap-2 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-medium text-slate-900 truncate">
                              {info.item.name}
                            </div>
                            <div className="text-[11px] text-slate-500 tabular-nums">
                              {info.item.category} · ว่าง{' '}
                              <span className={outOfStock ? 'text-rose-700 font-semibold' : 'text-emerald-700 font-semibold'}>
                                {info.remainingCount}
                              </span>
                              /{info.item.totalUnits} ชุด
                            </div>
                          </div>
                          <div className="inline-flex items-center gap-1.5 shrink-0">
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
                              className="w-7 h-7 inline-flex items-center justify-center rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
                            >
                              <Minus className="w-3 h-3" />
                            </button>
                            <span className="w-5 text-center font-mono font-semibold tabular-nums text-slate-900">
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
                              className="w-7 h-7 inline-flex items-center justify-center rounded border border-slate-300 bg-white text-slate-700 hover:bg-slate-100 disabled:opacity-40 cursor-pointer"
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

              {/* 5. Optional PDF / Document Attachment */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="text-xs font-semibold med-text-deep flex items-center gap-1.5">
                    <Paperclip className="w-3.5 h-3.5 med-text-primary" aria-hidden="true" />
                    แนบกำหนดการ / เอกสารขออนุญาต (.pdf หรือ ลิงก์ HTTPS)
                  </div>
                  <input
                    ref={bookingPdfRef}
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
                    onClick={() => bookingPdfRef.current?.click()}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-medium med-soft-chip border rounded-md hover:brightness-95 cursor-pointer"
                  >
                    <Upload className="w-3 h-3" aria-hidden="true" />
                    <span>อัปโหลด PDF (ไม่เกิน 1.2 MB)</span>
                  </button>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    value={draftAttachmentUrl.startsWith('data:') ? '(อัปโหลดไฟล์ PDF แนบแล้ว)' : draftAttachmentUrl}
                    onChange={(e) => {
                      setDraftAttachmentUrl(e.target.value);
                      setDraftAttachmentError('');
                    }}
                    placeholder="หรือวางลิงก์ https://... เอกสารกำหนดการ"
                    className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                  />
                  <input
                    type="text"
                    value={draftAttachmentName}
                    onChange={(e) => setDraftAttachmentName(e.target.value)}
                    placeholder="ชื่อเอกสารที่แสดง (เช่น กำหนดการสอบ OSCE.pdf)"
                    className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                  />
                </div>
                {draftAttachmentUrl && (
                  <div className="flex items-center justify-between text-[11px] text-emerald-700">
                    <span>พร้อมแนบเอกสาร: {draftAttachmentName || 'document.pdf'}</span>
                    <button
                      type="button"
                      onClick={() => {
                        setDraftAttachmentUrl('');
                        setDraftAttachmentName('');
                      }}
                      className="text-rose-700 hover:underline cursor-pointer"
                    >
                      ลบไฟล์แนบ
                    </button>
                  </div>
                )}
                {draftAttachmentError && (
                  <div className="text-[11px] text-rose-700 font-medium">{draftAttachmentError}</div>
                )}
              </div>

              {/* 6. Notification Preferences (Notify Requester After Admin Approval) */}
              <div className="rounded-xl med-soft-panel p-4 space-y-3">
                <div className="text-xs font-semibold med-text-deep">
                  ช่องทางแจ้งผลหลังแอดมินอนุมัติ (Email · LINE · Telegram)
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      อีเมลรับผลการอนุมัติ
                    </label>
                    <input
                      type="email"
                      value={draftRequesterEmail}
                      onChange={(e) => setDraftRequesterEmail(e.target.value)}
                      placeholder="name@surinhospital.go.th"
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      LINE ID / ชื่อติดต่อทาง LINE
                    </label>
                    <input
                      type="text"
                      value={draftRequesterLineId}
                      onChange={(e) => setDraftRequesterLineId(e.target.value)}
                      placeholder="@med_surin หรือชื่อไลน์"
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      Telegram Chat ID / @username
                    </label>
                    <input
                      type="text"
                      value={draftRequesterTelegramChatId}
                      onChange={(e) => setDraftRequesterTelegramChatId(e.target.value)}
                      placeholder="เช่น 123456789 หรือ @username"
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                    />
                  </div>
                </div>
                <p className="text-[11px] text-slate-500">
                  ผู้ขอจอง: <strong className="text-slate-700">{currentUserName}</strong> ·
                  คำขอจะเข้าสู่สถานะรออนุมัติก่อน และระบบจะแจ้งเตือนผู้ขอผ่าน Email / LINE / Telegram
                  ทันทีหลังแอดมินพิจารณาอนุมัติแล้ว (สงวนข้อมูลติดต่อ PDPA)
                </p>
              </div>

              {bookingError && (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700">
                  {bookingError}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setBookingModalOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-xs font-semibold med-btn-primary rounded-lg cursor-pointer"
                >
                  ส่งคำขอจองเพื่อรอแอดมินอนุมัติ
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Approval & Email/LINE/Telegram Dispatch Modal */}
      {reviewTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center luxe-modal-backdrop p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="review-booking-modal-title"
        >
          <div className="bg-white border med-border-soft rounded-2xl w-full max-w-xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-5 py-4 med-modal-header flex items-center justify-between gap-3">
              <div>
                <h3 id="review-booking-modal-title" className="font-serif text-base font-bold">
                  แอดมินอนุมัติคำขอจองและแจ้งเตือนผู้จอง
                </h3>
                <p className="text-[11px] med-text-accent-soft mt-0.5 truncate">
                  {reviewTarget.booking.title}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setReviewTarget(null)}
                className="p-1 text-white/80 hover:text-white cursor-pointer"
                aria-label="ปิดหน้าต่าง"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!dispatchOutcome ? (
              <form onSubmit={(e) => void handleSubmitReview(e)} className="p-5 overflow-y-auto space-y-4 text-xs">
                <div className="rounded-xl bg-slate-50 border border-slate-200 p-3.5 space-y-1.5">
                  <div className="font-semibold text-slate-900">
                    {rooms.find((r) => r.id === reviewTarget.booking.roomId)?.name ??
                      reviewTarget.booking.roomId}
                  </div>
                  <div className="text-slate-600 tabular-nums">
                    วันที่: {formatBookingDateSpan(reviewTarget.booking)} · เวลา{' '}
                    {reviewTarget.booking.timeSlot}
                  </div>
                  <div className="text-slate-600">
                    ผู้ขอจอง: {reviewTarget.booking.bookedBy} ({reviewTarget.booking.attendeesCount}{' '}
                    คน)
                  </div>
                  {reviewTarget.booking.bookingReason && (
                    <div className="text-slate-700 pt-1 border-t border-slate-200">
                      <strong>เหตุผลในการจอง:</strong> {reviewTarget.booking.bookingReason}
                    </div>
                  )}
                  {(reviewTarget.booking.requesterEmail ||
                    reviewTarget.booking.requesterLineId ||
                    reviewTarget.booking.requesterTelegramChatId) && (
                    <div className="text-[11px] med-text-primary pt-1">
                      ช่องทางติดต่อผู้ขอ: {reviewTarget.booking.requesterEmail || '-'}
                      {reviewTarget.booking.requesterLineId
                        ? ` · LINE: ${reviewTarget.booking.requesterLineId}`
                        : ''}
                      {reviewTarget.booking.requesterTelegramChatId
                        ? ` · Telegram: ${reviewTarget.booking.requesterTelegramChatId}`
                        : ''}
                    </div>
                  )}
                </div>

                <div className="space-y-1.5">
                  <label className="block font-semibold text-slate-700">
                    ผลการพิจารณา
                  </label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setReviewDecision('ยืนยันการจอง')}
                      className={`py-2 px-3 rounded-lg border font-semibold cursor-pointer ${
                        reviewDecision === 'ยืนยันการจอง'
                          ? 'bg-emerald-600 text-white border-emerald-600'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      อนุมัติการจอง
                    </button>
                    <button
                      type="button"
                      onClick={() => setReviewDecision('ไม่อนุมัติ')}
                      className={`py-2 px-3 rounded-lg border font-semibold cursor-pointer ${
                        reviewDecision === 'ไม่อนุมัติ'
                          ? 'bg-rose-600 text-white border-rose-600'
                          : 'bg-white text-slate-700 border-slate-300'
                      }`}
                    >
                      ไม่อนุมัติ
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block font-semibold text-slate-700 mb-1">
                    ข้อความถึงผู้จอง / หมายเหตุประกอบการอนุมัติ
                  </label>
                  <textarea
                    rows={2}
                    value={reviewNote}
                    onChange={(e) => setReviewNote(e.target.value)}
                    placeholder="เช่น ติดต่อรับกุญแจห้องที่เคาน์เตอร์สำนักงาน ศศค. ก่อนเวลา 15 นาที หรือเหตุผลหากไม่อนุมัติ"
                    className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs"
                  />
                </div>

                <div className="rounded-xl med-soft-panel p-3.5 space-y-2">
                  <div className="font-semibold med-text-deep">
                    เลือกช่องทางแจ้งเตือนผู้จองหลังบันทึกผลอนุมัติ
                  </div>
                  <label className="flex items-center gap-2 cursor-pointer text-slate-700">
                    <input
                      type="checkbox"
                      checked={reviewSendEmail}
                      onChange={(e) => setReviewSendEmail(e.target.checked)}
                      className="h-4 w-4 med-accent-input"
                    />
                    <span>ส่งแจ้งเตือนทาง Email ({reviewTarget.booking.requesterEmail || 'ผู้ประสานงาน/อีเมลสำรอง'})</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-slate-700">
                    <input
                      type="checkbox"
                      checked={reviewSendLine}
                      onChange={(e) => setReviewSendLine(e.target.checked)}
                      className="h-4 w-4 med-accent-input"
                    />
                    <span>ส่งแจ้งเตือนทาง LINE ({reviewTarget.booking.requesterLineId || 'LINE กลุ่มประสานงาน/Relay'})</span>
                  </label>
                  <label className="flex items-center gap-2 cursor-pointer text-slate-700">
                    <input
                      type="checkbox"
                      checked={reviewSendTelegram}
                      onChange={(e) => setReviewSendTelegram(e.target.checked)}
                      className="h-4 w-4 med-accent-input"
                    />
                    <span>
                      ส่งแจ้งเตือนทาง Telegram (
                      {reviewTarget.booking.requesterTelegramChatId ||
                        notificationSettings?.telegramChatId ||
                        'กลุ่ม/แชท Telegram ที่ตั้งค่าไว้'}
                      )
                    </span>
                  </label>
                </div>

                <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                  <button
                    type="button"
                    onClick={() => setReviewTarget(null)}
                    className="px-4 py-2 text-xs font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    ยกเลิก
                  </button>
                  <button
                    type="submit"
                    disabled={reviewSubmitting}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold med-btn-primary disabled:opacity-60 rounded-lg cursor-pointer"
                  >
                    <Send className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>
                      {reviewSubmitting
                        ? 'กำลังบันทึกและส่งแจ้งเตือน...'
                        : 'บันทึกผลและส่งแจ้งเตือนผู้จอง'}
                    </span>
                  </button>
                </div>
              </form>
            ) : (
              <div className="p-5 overflow-y-auto space-y-4 text-xs">
                <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-4 space-y-1.5">
                  <div className="font-semibold text-emerald-900 flex items-center gap-1.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-700" aria-hidden="true" />
                    <span>บันทึกผลการพิจารณาเรียบร้อยแล้ว · {dispatchOutcome.summaryLabel}</span>
                  </div>
                  <p className="text-[11px] text-emerald-800">
                    คุณสามารถคัดลอกข้อความด้านล่าง เปิด Telegram หรือเปิดโปรแกรมอีเมลเพื่อส่งต่อให้ผู้จองได้ทันที
                  </p>
                </div>

                <pre className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-700 whitespace-pre-wrap font-sans leading-relaxed">
                  {dispatchOutcome.formattedLineText}
                </pre>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => void copyTextToClipboard(dispatchOutcome.formattedLineText)}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold med-btn-primary rounded-lg cursor-pointer"
                    >
                      {copiedLineFlag ? (
                        <Check className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      <span>{copiedLineFlag ? 'คัดลอกข้อความแล้ว' : 'คัดลอกส่ง LINE / ข้อความ'}</span>
                    </button>

                    <a
                      href={`https://t.me/share/url?url=${encodeURIComponent(
                        window.location.origin
                      )}&text=${encodeURIComponent(dispatchOutcome.formattedLineText)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold bg-sky-50 text-sky-800 border border-sky-200 hover:bg-sky-100 rounded-lg"
                    >
                      <Send className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>ส่งต่อทาง Telegram</span>
                    </a>

                    <a
                      href={`mailto:${encodeURIComponent(
                        dispatchOutcome.recipientEmails.join(',')
                      )}?subject=${encodeURIComponent(
                        dispatchOutcome.mailtoSubject
                      )}&body=${encodeURIComponent(dispatchOutcome.mailtoBody)}`}
                      className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold med-soft-chip border hover:brightness-95 rounded-lg"
                    >
                      <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>เปิดแอป Email ส่งถึงผู้จอง</span>
                    </a>
                  </div>

                  <button
                    type="button"
                    onClick={() => setReviewTarget(null)}
                    className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                  >
                    เสร็จสิ้น
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Room QR Poster & Instant Check-In Modal */}
      {qrModalRoom && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center luxe-modal-backdrop p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="room-qr-modal-title"
        >
          <div className="bg-white border med-border-soft rounded-2xl w-full max-w-md shadow-2xl overflow-hidden">
            <div className="px-5 py-4 med-modal-header flex items-center justify-between gap-3">
              <div>
                <h3 id="room-qr-modal-title" className="font-serif text-base font-bold">
                  QR Check-in ประจำห้อง
                </h3>
                <p className="text-[11px] med-text-accent-soft mt-0.5">{qrModalRoom.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setQrModalRoom(null)}
                className="p-1 text-white/80 hover:text-white cursor-pointer"
                aria-label="ปิดหน้าต่าง"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="flex flex-col items-center justify-center p-4 bg-slate-50 border border-slate-200 rounded-xl space-y-2 text-center">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`QR Check-in ${qrModalRoom.name}`}
                    className="w-44 h-44 bg-white p-2 rounded-lg border border-slate-200"
                  />
                ) : (
                  <div className="w-44 h-44 flex items-center justify-center text-slate-400">
                    กำลังสร้าง QR...
                  </div>
                )}
                <div className="font-mono text-[11px] text-slate-500">
                  SURINMEC-ROOM-CHECKIN:{qrModalRoom.id}
                </div>
                <p className="text-[11px] text-slate-600">
                  สแกนหรือกดยืนยันเข้าใช้ห้องภายใน 20 นาทีหลังเริ่มรอบ เพื่อป้องกันระบบคืนห้องว่างอัตโนมัติ (No-Show Auto-Release)
                </p>
              </div>

              {isAuthenticated && onCheckInBooking && (
                <div className="space-y-2">
                  <div className="font-semibold text-slate-800">
                    รายการจองที่ยืนยันแล้วในวันที่เลือก ({formatThaiDateShort(selectedDate)})
                  </div>
                  {bookings
                    .filter(
                      (b) =>
                        b.roomId === qrModalRoom.id &&
                        b.status === 'ยืนยันการจอง' &&
                        getBookingCoveredDates(b).includes(selectedDate)
                    )
                    .map((b) => (
                      <div
                        key={b.id}
                        className="p-2.5 border border-slate-200 rounded-lg flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <div className="font-semibold text-slate-900 truncate">{b.title}</div>
                          <div className="text-[11px] text-slate-500 tabular-nums">
                            {b.timeSlot} · {b.bookedBy}
                          </div>
                        </div>
                        {b.checkedInAt ? (
                          <span className="text-emerald-700 font-semibold shrink-0 tabular-nums">
                            เช็กอิน {b.checkedInAt} น.
                          </span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => onCheckInBooking(b.id, 'qr_scan')}
                            className="px-3 py-1.5 text-[11px] font-semibold med-btn-primary rounded-md cursor-pointer shrink-0"
                          >
                            สแกนเช็กอิน
                          </button>
                        )}
                      </div>
                    ))}
                </div>
              )}

              <div className="flex justify-end gap-2 pt-2 border-t border-slate-200">
                {qrDataUrl && (
                  <a
                    href={qrDataUrl}
                    download={`SurinMEC_RoomQR_${qrModalRoom.id}.png`}
                    className="px-3.5 py-2 text-xs font-medium med-soft-chip border hover:brightness-95 rounded-lg"
                  >
                    ดาวน์โหลดโปสเตอร์ QR
                  </a>
                )}
                <button
                  type="button"
                  onClick={() => setQrModalRoom(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  ปิดหน้าต่าง
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Stage Reminder Dispatch Outcome Modal */}
      {stagePreviewModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center luxe-modal-backdrop p-4"
          role="dialog"
          aria-modal="true"
          aria-labelledby="stage-reminder-modal-title"
        >
          <div className="bg-white border med-border-soft rounded-2xl w-full max-w-xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
            <div className="px-5 py-4 med-modal-header flex items-center justify-between gap-3">
              <div>
                <h3 id="stage-reminder-modal-title" className="font-serif text-base font-bold">
                  {stagePreviewModal.stageLabel} (LINE กลุ่ม & Email)
                </h3>
                <p className="text-[11px] med-text-accent-soft mt-0.5 truncate">
                  {stagePreviewModal.bookingTitle}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setStagePreviewModal(null)}
                className="p-1 text-white/80 hover:text-white cursor-pointer"
                aria-label="ปิดหน้าต่าง"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto space-y-4 text-xs">
              <div className="rounded-xl bg-emerald-50 border border-emerald-200 p-3.5 font-semibold text-emerald-900 flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
                <span>{stagePreviewModal.result.summaryLabel}</span>
              </div>
              <pre className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-700 whitespace-pre-wrap font-sans leading-relaxed">
                {stagePreviewModal.result.formattedLineText}
              </pre>
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      void copyTextToClipboard(stagePreviewModal.result.formattedLineText)
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold med-btn-primary rounded-lg cursor-pointer"
                  >
                    {copiedLineFlag ? (
                      <Check className="w-3.5 h-3.5" aria-hidden="true" />
                    ) : (
                      <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                    )}
                    <span>{copiedLineFlag ? 'คัดลอกข้อความ LINE กลุ่มแล้ว' : 'คัดลอกส่ง LINE กลุ่ม'}</span>
                  </button>
                  <a
                    href={`mailto:${encodeURIComponent(
                      stagePreviewModal.result.recipientEmails.join(',')
                    )}?subject=${encodeURIComponent(
                      stagePreviewModal.result.mailtoSubject
                    )}&body=${encodeURIComponent(stagePreviewModal.result.mailtoBody)}`}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold med-soft-chip border hover:brightness-95 rounded-lg"
                  >
                    <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                    <span>เปิดแอป Email ส่งต่อ</span>
                  </a>
                </div>
                <button
                  type="button"
                  onClick={() => setStagePreviewModal(null)}
                  className="px-4 py-2 text-xs font-semibold text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 cursor-pointer"
                >
                  ปิดหน้าต่าง
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
