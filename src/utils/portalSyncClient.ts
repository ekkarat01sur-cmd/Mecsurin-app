import {
  AcademicYearLevel,
  AuditLogCategory,
  AuditLogEntry,
  NotificationDeliveryRecord,
  PdpaDataRequest,
  PdpaRightRequestStatus,
  PdpaRightRequestType,
  PortalSnapshotSummary,
  RoomBooking,
  RoomBookingNotificationStage,
  VerifiableDocumentRecord,
} from '../types/medicalSchool';
import { formatRoomBookingStageMessage } from './roomBookingUtils';

export interface PortalStateSyncResult {
  supported: boolean;
  state?: Record<string, unknown>;
  auditLogs?: AuditLogEntry[];
  updatedAt?: string;
  updatedBy?: string;
}

function getApiBase(): string {
  const base = import.meta.env.BASE_URL || '/';
  return base.endsWith('/') ? base.slice(0, -1) : base;
}

async function parseJsonSafe(response: Response): Promise<Record<string, unknown> | null> {
  const contentType = response.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) return null;
  try {
    return (await response.json()) as Record<string, unknown>;
  } catch {
    return null;
  }
}

export async function fetchServerPortalState(
  token: string | null
): Promise<PortalStateSyncResult> {
  if (!token || token.startsWith('local.')) {
    return { supported: false };
  }
  try {
    const res = await fetch(`${getApiBase()}/api/portal/state`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await parseJsonSafe(res);
    if (!res.ok || !data) {
      return { supported: false };
    }
    return {
      supported: true,
      state:
        data.state && typeof data.state === 'object'
          ? (data.state as Record<string, unknown>)
          : {},
      auditLogs: Array.isArray(data.auditLogs)
        ? (data.auditLogs as AuditLogEntry[])
        : undefined,
      updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : undefined,
      updatedBy: typeof data.updatedBy === 'string' ? data.updatedBy : undefined,
    };
  } catch {
    return { supported: false };
  }
}

export async function fetchPublicServerPortalState(): Promise<PortalStateSyncResult> {
  try {
    const res = await fetch(`${getApiBase()}/api/portal/public-state`);
    const data = await parseJsonSafe(res);
    if (!res.ok || !data) {
      return { supported: false };
    }
    return {
      supported: true,
      state:
        data.state && typeof data.state === 'object'
          ? (data.state as Record<string, unknown>)
          : {},
      updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : undefined,
    };
  } catch {
    return { supported: false };
  }
}

export async function pushServerPortalPatch(
  token: string | null,
  patch: Record<string, unknown>,
  fullReplace = false
): Promise<{ ok: boolean; updatedAt?: string }> {
  if (!token || token.startsWith('local.')) {
    return { ok: false };
  }
  try {
    const res = await fetch(`${getApiBase()}/api/portal/state`, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ patch, fullReplace }),
    });
    const data = await parseJsonSafe(res);
    if (!res.ok || !data) return { ok: false };
    return {
      ok: true,
      updatedAt: typeof data.updatedAt === 'string' ? data.updatedAt : undefined,
    };
  } catch {
    return { ok: false };
  }
}

export async function recordServerAuditLog(
  token: string | null,
  entry: {
    category: AuditLogCategory;
    action: string;
    targetLabel: string;
    detail: string;
  }
): Promise<AuditLogEntry | null> {
  if (!token || token.startsWith('local.')) {
    return null;
  }
  try {
    const res = await fetch(`${getApiBase()}/api/portal/audit`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(entry),
    });
    const data = await parseJsonSafe(res);
    if (!res.ok || !data || !data.entry) return null;
    return data.entry as AuditLogEntry;
  } catch {
    return null;
  }
}

export async function dispatchTestNotificationWebhook(
  token: string | null,
  payload: { webhookUrl: string; title: string; message: string }
): Promise<{ ok: boolean; error?: string }> {
  if (!token || token.startsWith('local.')) {
    return {
      ok: false,
      error:
        'การส่ง Webhook ไปยัง LINE / Slack / Google Apps Script ต้องทำงานผ่านเซิร์ฟเวอร์หลัก (Full-Stack Server) เพื่อความปลอดภัยของ URL',
    };
  }
  try {
    const res = await fetch(`${getApiBase()}/api/notifications/test-webhook`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await parseJsonSafe(res);
    if (!res.ok) {
      return {
        ok: false,
        error:
          (data && typeof data.error === 'string' && data.error) ||
          'ไม่สามารถทดสอบส่ง Webhook ได้',
      };
    }
    return { ok: true };
  } catch {
    return { ok: false, error: 'ไม่สามารถติดต่อเซิร์ฟเวอร์แจ้งเตือนได้' };
  }
}

export type ClinicalAlertEventType =
  | 'room_booking'
  | 'shift_swap'
  | 'logbook_review'
  | 'osce_alert'
  | 'early_warning';

export async function dispatchEventNotificationWebhook(
  token: string | null,
  payload: {
    webhookUrl?: string;
    lineWebhookUrl?: string;
    lineGroupName?: string;
    lineGroupTargetId?: string;
    telegramChatId?: string;
    telegramWebhookUrl?: string;
    approverEmails?: string;
    recipientEmails?: string[];
    sendEmail?: boolean;
    sendLine?: boolean;
    sendTelegram?: boolean;
    customHeaderPrefix?: string;
    customFooterNote?: string;
    eventType: ClinicalAlertEventType;
    title: string;
    message: string;
    referenceId?: string;
  }
): Promise<{
  ok: boolean;
  emailStatus?: string;
  lineStatus?: string;
  telegramStatus?: string;
  summaryLabel?: string;
}> {
  if (!token || token.startsWith('local.') || token.startsWith('static.')) {
    return { ok: false };
  }
  try {
    const res = await fetch(`${getApiBase()}/api/notifications/dispatch`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await parseJsonSafe(res);
    if (!res.ok || !data) return { ok: false };
    return {
      ok: Boolean(data.ok),
      emailStatus: typeof data.emailStatus === 'string' ? data.emailStatus : undefined,
      lineStatus: typeof data.lineStatus === 'string' ? data.lineStatus : undefined,
      telegramStatus: typeof data.telegramStatus === 'string' ? data.telegramStatus : undefined,
      summaryLabel: typeof data.summaryLabel === 'string' ? data.summaryLabel : undefined,
    };
  } catch {
    return { ok: false };
  }
}

export async function dispatchClinicalAlertNotification(
  token: string | null,
  settings: {
    webhookEnabled?: boolean;
    webhookUrl?: string;
    enableEmailNotifications?: boolean;
    approverEmails?: string;
    lineNotifyEnabled?: boolean;
    lineWebhookUrl?: string;
    lineGroupName?: string;
    lineGroupTargetId?: string;
    telegramNotifyEnabled?: boolean;
    telegramChatId?: string;
    telegramWebhookUrl?: string;
    messageHeaderPrefix?: string;
    messageFooterNote?: string;
  },
  alert: {
    eventType: ClinicalAlertEventType;
    title: string;
    message: string;
    referenceId?: string;
    recipientEmails?: string[];
  }
): Promise<{
  ok: boolean;
  emailStatus?: string;
  lineStatus?: string;
  telegramStatus?: string;
  summaryLabel?: string;
}> {
  return dispatchEventNotificationWebhook(token, {
    eventType: alert.eventType,
    title: alert.title,
    message: alert.message,
    referenceId: alert.referenceId,
    recipientEmails: alert.recipientEmails,
    approverEmails: settings.approverEmails,
    webhookUrl: settings.webhookEnabled ? settings.webhookUrl : undefined,
    lineWebhookUrl: settings.lineNotifyEnabled ? settings.lineWebhookUrl : undefined,
    lineGroupName: settings.lineGroupName,
    lineGroupTargetId: settings.lineGroupTargetId,
    telegramChatId: settings.telegramNotifyEnabled ? settings.telegramChatId : undefined,
    telegramWebhookUrl: settings.telegramNotifyEnabled ? settings.telegramWebhookUrl : undefined,
    sendEmail: settings.enableEmailNotifications !== false,
    sendLine: settings.lineNotifyEnabled !== false,
    sendTelegram: Boolean(settings.telegramNotifyEnabled),
    customHeaderPrefix: settings.messageHeaderPrefix,
    customFooterNote: settings.messageFooterNote,
  });
}

export interface RoomBookingDispatchPayload {
  bookingId: string;
  roomName: string;
  title: string;
  dateSpan: string;
  timeSlot: string;
  durationLabel: string;
  purpose: string;
  bookingReason: string;
  bookedBy: string;
  attendeesCount: number;
  decision: 'ยืนยันการจอง' | 'ไม่อนุมัติ' | 'รออนุมัติ' | 'ยกเลิกแล้ว';
  actorName: string;
  notificationStage?: RoomBookingNotificationStage;
  targetDateIso?: string;
  note?: string;
  requesterEmail?: string;
  requesterLineId?: string;
  requesterTelegramChatId?: string;
  approverEmails?: string;
  webhookUrl?: string;
  lineWebhookUrl?: string;
  lineGroupName?: string;
  lineGroupTargetId?: string;
  telegramChatId?: string;
  telegramWebhookUrl?: string;
  sendEmail: boolean;
  sendLine: boolean;
  sendTelegram?: boolean;
  customHeaderPrefix?: string;
  customFooterNote?: string;
}

export interface RoomBookingDispatchResult {
  emailStatus: 'sent' | 'queued_relay' | 'unconfigured' | 'skipped';
  lineStatus: 'sent' | 'queued_relay' | 'unconfigured' | 'skipped';
  telegramStatus?: 'sent' | 'queued_relay' | 'unconfigured' | 'skipped';
  summaryLabel: string;
  formattedLineText: string;
  mailtoSubject: string;
  mailtoBody: string;
  recipientEmails: string[];
  notificationStage?: RoomBookingNotificationStage;
}

export interface RoomBookingReminderSweepResult {
  ok: boolean;
  todayBangkokIso: string;
  checkedCount: number;
  sentCount: number;
  updatedBookings?: RoomBooking[];
  summaryText: string;
  digestSubject?: string;
  digestBody?: string;
  recipientEmails?: string[];
}

export async function dispatchRoomBookingNotification(
  token: string | null,
  payload: RoomBookingDispatchPayload
): Promise<RoomBookingDispatchResult> {
  const stage: RoomBookingNotificationStage = payload.notificationStage ?? 'approval_decision';
  const stageFormatted = formatRoomBookingStageMessage({
    stage,
    booking: {
      id: payload.bookingId,
      title: payload.title,
      dateIso: payload.targetDateIso ?? '',
      timeSlot: payload.timeSlot,
      durationMode: undefined,
      purpose:
        (payload.purpose as RoomBooking['purpose']) || 'กลุ่มติว / Study Group',
      bookingReason: payload.bookingReason,
      bookedBy: payload.bookedBy,
      attendeesCount: payload.attendeesCount,
      status: payload.decision,
      requesterLineId: payload.requesterLineId,
      recurrenceLabel: payload.dateSpan,
    },
    roomName: payload.roomName,
    targetDateIso: payload.targetDateIso,
    actorName: payload.actorName,
    note: payload.note,
    lineGroupName: payload.lineGroupName,
    customHeaderPrefix: payload.customHeaderPrefix,
    customFooterNote: payload.customFooterNote,
  });

  const localSubject = stageFormatted.subject;
  const localBody = stageFormatted.lineText;

  const recipients = [
    payload.requesterEmail?.trim() ?? '',
    ...(payload.approverEmails ?? '')
      .split(',')
      .map((s) => s.trim()),
  ].filter((em) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(em));

  if (!token || token.startsWith('local.') || token.startsWith('static.')) {
    return {
      emailStatus: payload.sendEmail ? 'unconfigured' : 'skipped',
      lineStatus: payload.sendLine ? 'unconfigured' : 'skipped',
      telegramStatus: payload.sendTelegram ? 'unconfigured' : 'skipped',
      summaryLabel: `${stageFormatted.stageTitle} (พร้อมข้อความส่ง Email / LINE / Telegram)`,
      formattedLineText: localBody,
      mailtoSubject: localSubject,
      mailtoBody: localBody,
      recipientEmails: recipients,
      notificationStage: stage,
    };
  }

  try {
    const res = await fetch(`${getApiBase()}/api/notifications/room-booking-dispatch`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await parseJsonSafe(res);
    if (!res.ok || !data) {
      return {
        emailStatus: payload.sendEmail ? 'unconfigured' : 'skipped',
        lineStatus: payload.sendLine ? 'unconfigured' : 'skipped',
        telegramStatus: payload.sendTelegram ? 'unconfigured' : 'skipped',
        summaryLabel:
          (data && typeof data.error === 'string' && data.error) ||
          `${stageFormatted.stageTitle} (เตรียมข้อความแจ้งเตือน Email / LINE / Telegram สำเร็จ)`,
        formattedLineText: localBody,
        mailtoSubject: localSubject,
        mailtoBody: localBody,
        recipientEmails: recipients,
        notificationStage: stage,
      };
    }
    return {
      emailStatus:
        (data.emailStatus as RoomBookingDispatchResult['emailStatus']) ?? 'unconfigured',
      lineStatus:
        (data.lineStatus as RoomBookingDispatchResult['lineStatus']) ?? 'unconfigured',
      telegramStatus:
        (data.telegramStatus as RoomBookingDispatchResult['telegramStatus']) ??
        (payload.sendTelegram ? 'unconfigured' : 'skipped'),
      summaryLabel:
        typeof data.summaryLabel === 'string'
          ? data.summaryLabel
          : 'ประมวลผลการแจ้งเตือนแล้ว',
      formattedLineText:
        typeof data.formattedLineText === 'string' ? data.formattedLineText : localBody,
      mailtoSubject:
        typeof data.mailtoSubject === 'string' ? data.mailtoSubject : localSubject,
      mailtoBody: typeof data.mailtoBody === 'string' ? data.mailtoBody : localBody,
      recipientEmails: Array.isArray(data.recipientEmails)
        ? (data.recipientEmails as string[])
        : recipients,
      notificationStage:
        (data.notificationStage as RoomBookingNotificationStage) ?? stage,
    };
  } catch {
    return {
      emailStatus: payload.sendEmail ? 'unconfigured' : 'skipped',
      lineStatus: payload.sendLine ? 'unconfigured' : 'skipped',
      telegramStatus: payload.sendTelegram ? 'unconfigured' : 'skipped',
      summaryLabel: `${stageFormatted.stageTitle} (พร้อมร่าง Email / LINE / Telegram สำรอง)`,
      formattedLineText: localBody,
      mailtoSubject: localSubject,
      mailtoBody: localBody,
      recipientEmails: recipients,
      notificationStage: stage,
    };
  }
}

export async function runRoomBookingRemindersSweep(
  token: string | null,
  params?: {
    includeDayBefore?: boolean;
    includeBookingDay?: boolean;
    bookingsSnapshot?: RoomBooking[];
    approverEmails?: string;
    webhookUrl?: string;
    lineWebhookUrl?: string;
    lineGroupName?: string;
    lineGroupTargetId?: string;
    telegramChatId?: string;
    telegramWebhookUrl?: string;
    sendEmail?: boolean;
    sendLine?: boolean;
    sendTelegram?: boolean;
  }
): Promise<RoomBookingReminderSweepResult | null> {
  if (!token || token.startsWith('local.') || token.startsWith('static.')) {
    return null;
  }
  try {
    const res = await fetch(`${getApiBase()}/api/notifications/room-booking-reminders/run`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(params ?? {}),
    });
    const data = await parseJsonSafe(res);
    if (!res.ok || !data) return null;
    return {
      ok: Boolean(data.ok),
      todayBangkokIso:
        typeof data.todayBangkokIso === 'string' ? data.todayBangkokIso : '',
      checkedCount: Number(data.checkedCount) || 0,
      sentCount: Number(data.sentCount) || 0,
      updatedBookings: Array.isArray(data.updatedBookings)
        ? (data.updatedBookings as RoomBooking[])
        : undefined,
      summaryText:
        typeof data.summaryText === 'string'
          ? data.summaryText
          : 'ตรวจเช็กรายการแจ้งเตือนล่วงหน้าและวันใช้งานเรียบร้อยแล้ว',
      digestSubject:
        typeof data.digestSubject === 'string' ? data.digestSubject : undefined,
      digestBody: typeof data.digestBody === 'string' ? data.digestBody : undefined,
      recipientEmails: Array.isArray(data.recipientEmails)
        ? (data.recipientEmails as string[])
        : undefined,
    };
  } catch {
    return null;
  }
}

export interface NotificationChannelServerStatus {
  hasResendApiKey: boolean;
  hasNotificationFromEmail: boolean;
  hasLineChannelAccessToken: boolean;
  hasLineDefaultTargetId: boolean;
  hasTelegramBotToken: boolean;
  hasTelegramDefaultChatId: boolean;
  hasDefaultAppsScriptUrl: boolean;
}

export async function fetchNotificationChannelStatus(
  token: string | null
): Promise<NotificationChannelServerStatus | null> {
  if (!token || token.startsWith('local.') || token.startsWith('static.')) {
    return null;
  }
  try {
    const res = await fetch(`${getApiBase()}/api/notifications/channel-status`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await parseJsonSafe(res);
    if (!res.ok || !data) return null;
    return {
      hasResendApiKey: Boolean(data.hasResendApiKey),
      hasNotificationFromEmail: Boolean(data.hasNotificationFromEmail),
      hasLineChannelAccessToken: Boolean(data.hasLineChannelAccessToken),
      hasLineDefaultTargetId: Boolean(data.hasLineDefaultTargetId),
      hasTelegramBotToken: Boolean(data.hasTelegramBotToken),
      hasTelegramDefaultChatId: Boolean(data.hasTelegramDefaultChatId),
      hasDefaultAppsScriptUrl: Boolean(data.hasDefaultAppsScriptUrl),
    };
  } catch {
    return null;
  }
}

export async function sendTestRoomBookingNotification(
  token: string | null,
  params: {
    notificationStage: 'request_day' | 'approval_decision' | 'booking_cancelled';
    approverEmails?: string;
    webhookUrl?: string;
    lineWebhookUrl?: string;
    lineGroupName?: string;
    lineGroupTargetId?: string;
    telegramChatId?: string;
    telegramWebhookUrl?: string;
    sendEmail: boolean;
    sendLine: boolean;
    sendTelegram?: boolean;
    customHeaderPrefix?: string;
    customFooterNote?: string;
  }
): Promise<RoomBookingDispatchResult | null> {
  if (!token || token.startsWith('local.') || token.startsWith('static.')) {
    return null;
  }
  try {
    const res = await fetch(`${getApiBase()}/api/notifications/test-room-booking`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(params),
    });
    const data = await parseJsonSafe(res);
    if (!res.ok || !data) return null;
    return {
      emailStatus:
        (data.emailStatus as RoomBookingDispatchResult['emailStatus']) ?? 'unconfigured',
      lineStatus:
        (data.lineStatus as RoomBookingDispatchResult['lineStatus']) ?? 'unconfigured',
      telegramStatus:
        (data.telegramStatus as RoomBookingDispatchResult['telegramStatus']) ??
        (params.sendTelegram ? 'unconfigured' : 'skipped'),
      summaryLabel:
        typeof data.summaryLabel === 'string'
          ? data.summaryLabel
          : 'ประมวลผลการทดสอบแล้ว',
      formattedLineText:
        typeof data.formattedLineText === 'string' ? data.formattedLineText : '',
      mailtoSubject:
        typeof data.mailtoSubject === 'string' ? data.mailtoSubject : '',
      mailtoBody: typeof data.mailtoBody === 'string' ? data.mailtoBody : '',
      recipientEmails: Array.isArray(data.recipientEmails)
        ? (data.recipientEmails as string[])
        : [],
      notificationStage:
        (data.notificationStage as RoomBookingNotificationStage) ?? params.notificationStage,
    };
  } catch {
    return null;
  }
}

export async function fetchServerPdpaRequests(
  token: string | null
): Promise<PdpaDataRequest[] | null> {
  if (!token || token.startsWith('local.') || token.startsWith('static.')) {
    return null;
  }
  try {
    const res = await fetch(`${getApiBase()}/api/portal/pdpa-requests`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await parseJsonSafe(res);
    if (!res.ok || !data || !Array.isArray(data.requests)) return null;
    return data.requests as PdpaDataRequest[];
  } catch {
    return null;
  }
}

export async function submitServerPdpaRequest(
  token: string | null,
  payload: { requestType: PdpaRightRequestType; detail: string }
): Promise<{ ok: boolean; request?: PdpaDataRequest; error?: string }> {
  if (!token || token.startsWith('local.') || token.startsWith('static.')) {
    return { ok: false };
  }
  try {
    const res = await fetch(`${getApiBase()}/api/portal/pdpa-requests`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify(payload),
    });
    const data = await parseJsonSafe(res);
    if (!res.ok || !data || !data.request) {
      return {
        ok: false,
        error:
          (data && typeof data.error === 'string' && data.error) ||
          'ไม่สามารถยื่นคำร้อง PDPA ได้',
      };
    }
    return { ok: true, request: data.request as PdpaDataRequest };
  } catch {
    return { ok: false, error: 'ไม่สามารถติดต่อเซิร์ฟเวอร์ได้' };
  }
}

export async function resolveServerPdpaRequest(
  token: string | null,
  requestId: string,
  payload: { status: PdpaRightRequestStatus; resolutionNote?: string }
): Promise<{ ok: boolean; request?: PdpaDataRequest; error?: string }> {
  if (!token || token.startsWith('local.') || token.startsWith('static.')) {
    return { ok: false };
  }
  try {
    const res = await fetch(
      `${getApiBase()}/api/portal/pdpa-requests/${encodeURIComponent(requestId)}`,
      {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      }
    );
    const data = await parseJsonSafe(res);
    if (!res.ok || !data || !data.request) {
      return {
        ok: false,
        error:
          (data && typeof data.error === 'string' && data.error) ||
          'ไม่สามารถอัปเดตสถานะคำร้อง PDPA ได้',
      };
    }
    return { ok: true, request: data.request as PdpaDataRequest };
  } catch {
    return { ok: false, error: 'ไม่สามารถติดต่อเซิร์ฟเวอร์ได้' };
  }
}

export async function fetchServerAuditLogs(
  token: string | null
): Promise<AuditLogEntry[] | null> {
  if (!token || token.startsWith('local.') || token.startsWith('static.')) {
    return null;
  }
  try {
    const res = await fetch(`${getApiBase()}/api/portal/audit`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await parseJsonSafe(res);
    if (!res.ok || !data || !Array.isArray(data.auditLogs)) return null;
    return data.auditLogs as AuditLogEntry[];
  } catch {
    return null;
  }
}

export async function fetchNotificationDeliveries(
  token: string | null
): Promise<NotificationDeliveryRecord[] | null> {
  if (!token || token.startsWith('local.') || token.startsWith('static.')) {
    return null;
  }
  try {
    const res = await fetch(`${getApiBase()}/api/notifications/deliveries`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await parseJsonSafe(res);
    if (!res.ok || !data || !Array.isArray(data.deliveries)) return null;
    return data.deliveries as NotificationDeliveryRecord[];
  } catch {
    return null;
  }
}

export async function fetchPortalSnapshots(
  token: string | null
): Promise<PortalSnapshotSummary[] | null> {
  if (!token || token.startsWith('local.') || token.startsWith('static.')) {
    return null;
  }
  try {
    const res = await fetch(`${getApiBase()}/api/portal/snapshots`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    const data = await parseJsonSafe(res);
    if (!res.ok || !data || !Array.isArray(data.snapshots)) return null;
    return data.snapshots as PortalSnapshotSummary[];
  } catch {
    return null;
  }
}

export async function createPortalSnapshot(
  token: string | null,
  reason: string
): Promise<{ ok: boolean; snapshot?: PortalSnapshotSummary; error?: string }> {
  if (!token || token.startsWith('local.') || token.startsWith('static.')) {
    return { ok: false, error: 'โหมดออฟไลน์รองรับเฉพาะไฟล์สำรอง JSON ในเครื่อง' };
  }
  try {
    const res = await fetch(`${getApiBase()}/api/portal/snapshots`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${token}`,
      },
      body: JSON.stringify({ reason }),
    });
    const data = await parseJsonSafe(res);
    if (!res.ok || !data || !data.snapshot) {
      return {
        ok: false,
        error:
          (data && typeof data.error === 'string' && data.error) ||
          'ไม่สามารถสร้างจุดสำรองข้อมูลได้',
      };
    }
    return { ok: true, snapshot: data.snapshot as PortalSnapshotSummary };
  } catch {
    return { ok: false, error: 'ไม่สามารถติดต่อเซิร์ฟเวอร์ได้' };
  }
}

export async function restorePortalSnapshot(
  token: string | null,
  snapshotId: string
): Promise<{ ok: boolean; state?: Record<string, unknown>; restoredFrom?: string; error?: string }> {
  if (!token || token.startsWith('local.') || token.startsWith('static.')) {
    return { ok: false, error: 'โหมดออฟไลน์ไม่รองรับการกู้คืน Snapshot จากเซิร์ฟเวอร์' };
  }
  try {
    const res = await fetch(
      `${getApiBase()}/api/portal/snapshots/${encodeURIComponent(snapshotId)}/restore`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
      }
    );
    const data = await parseJsonSafe(res);
    if (!res.ok || !data || !data.ok) {
      return {
        ok: false,
        error:
          (data && typeof data.error === 'string' && data.error) ||
          'ไม่สามารถกู้คืน Snapshot ได้',
      };
    }
    return {
      ok: true,
      state:
        data.state && typeof data.state === 'object'
          ? (data.state as Record<string, unknown>)
          : undefined,
      restoredFrom: typeof data.restoredFrom === 'string' ? data.restoredFrom : undefined,
    };
  } catch {
    return { ok: false, error: 'ไม่สามารถติดต่อเซิร์ฟเวอร์ได้' };
  }
}

export async function issueVerifiableDocument(
  token: string | null,
  payload: {
    studentId: string;
    studentName: string;
    yearLevel: AcademicYearLevel;
    approvedLogbookCount: number;
    gpaLabel: string;
    quotaPercent: number;
  }
): Promise<VerifiableDocumentRecord | null> {
  if (token && !token.startsWith('local.') && !token.startsWith('static.')) {
    try {
      const res = await fetch(`${getApiBase()}/api/documents/issue`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify(payload),
      });
      const data = await parseJsonSafe(res);
      if (res.ok && data && data.document) {
        return data.document as VerifiableDocumentRecord;
      }
    } catch {
      // Fallback to local deterministic certificate record below
    }
  }
  const now = new Date();
  const suffix = Math.abs(
    `${payload.studentId}-${payload.approvedLogbookCount}-${payload.gpaLabel}`
      .split('')
      .reduce((acc, ch) => (acc * 31 + ch.charCodeAt(0)) | 0, 7)
  )
    .toString(16)
    .toUpperCase()
    .padStart(6, '0')
    .slice(0, 8);
  return {
    code: `MEC-SRN-${payload.studentId.slice(-6)}-${suffix}`,
    studentId: payload.studentId,
    studentName: payload.studentName,
    yearLevel: payload.yearLevel,
    issuedBy: 'ศูนย์แพทยศาสตรศึกษาชั้นคลินิก รพ.สุรินทร์',
    issuedAtIso: now.toISOString(),
    issuedAtLabel: now.toLocaleDateString('th-TH'),
    approvedLogbookCount: payload.approvedLogbookCount,
    gpaLabel: payload.gpaLabel,
    quotaPercent: payload.quotaPercent,
    checksum: suffix,
  };
}

export async function verifyDocumentByCode(code: string): Promise<{
  verified: boolean;
  document?: {
    code: string;
    maskedStudentId: string;
    studentName: string;
    yearLevel: string;
    issuedBy: string;
    issuedAtLabel: string;
    approvedLogbookCount: number;
    gpaLabel: string;
    quotaPercent: number;
    checksum: string;
  };
  error?: string;
}> {
  try {
    const res = await fetch(
      `${getApiBase()}/api/documents/verify/${encodeURIComponent(code.trim())}`
    );
    const data = await parseJsonSafe(res);
    if (res.ok && data && data.verified === true && data.document) {
      return {
        verified: true,
        document: data.document as {
          code: string;
          maskedStudentId: string;
          studentName: string;
          yearLevel: string;
          issuedBy: string;
          issuedAtLabel: string;
          approvedLogbookCount: number;
          gpaLabel: string;
          quotaPercent: number;
          checksum: string;
        },
      };
    }
    return {
      verified: false,
      error:
        (data && typeof data.error === 'string' && data.error) ||
        'ไม่พบเอกสารรับรองรหัสนี้ในระบบ',
    };
  } catch {
    return { verified: false, error: 'ไม่สามารถเชื่อมต่อระบบตรวจสอบเอกสารได้' };
  }
}




