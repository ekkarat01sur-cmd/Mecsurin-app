import {
  AuditLogCategory,
  AuditLogEntry,
  PdpaDataRequest,
  PdpaRightRequestStatus,
  PdpaRightRequestType,
} from '../types/medicalSchool';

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

export async function dispatchEventNotificationWebhook(
  token: string | null,
  payload: {
    webhookUrl: string;
    eventType: 'room_booking' | 'shift_swap' | 'logbook_review' | 'osce_alert';
    title: string;
    message: string;
  }
): Promise<boolean> {
  if (!token || token.startsWith('local.') || token.startsWith('static.')) {
    return false;
  }
  if (!payload.webhookUrl || !payload.webhookUrl.startsWith('https://')) {
    return false;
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
    return res.ok;
  } catch {
    return false;
  }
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
  note?: string;
  requesterEmail?: string;
  requesterLineId?: string;
  approverEmails?: string;
  webhookUrl?: string;
  lineWebhookUrl?: string;
  sendEmail: boolean;
  sendLine: boolean;
}

export interface RoomBookingDispatchResult {
  emailStatus: 'sent' | 'queued_relay' | 'unconfigured' | 'skipped';
  lineStatus: 'sent' | 'queued_relay' | 'unconfigured' | 'skipped';
  summaryLabel: string;
  formattedLineText: string;
  mailtoSubject: string;
  mailtoBody: string;
  recipientEmails: string[];
}

export async function dispatchRoomBookingNotification(
  token: string | null,
  payload: RoomBookingDispatchPayload
): Promise<RoomBookingDispatchResult> {
  const localSubject = `[ศพค. รพ.สุรินทร์] ${payload.decision}: ${payload.title}`;
  const localBody = [
    `แจ้งเตือนระบบจองห้องเรียน/ห้องประชุม ศูนย์แพทยฯ รพ.สุรินทร์`,
    `สถานะ: ${payload.decision}`,
    `หัวข้อ: ${payload.title}`,
    `ห้อง: ${payload.roomName}`,
    `วันที่ใช้งาน: ${payload.dateSpan}`,
    `ช่วงเวลา: ${payload.timeSlot} [${payload.durationLabel}]`,
    `เหตุผลในการจอง: ${payload.bookingReason || payload.purpose}`,
    `ผู้ขอจอง: ${payload.bookedBy} (${payload.attendeesCount} คน)`,
    `ผู้ดำเนินการ: ${payload.actorName}`,
    ...(payload.note ? [`หมายเหตุ: ${payload.note}`] : []),
    `รหัสอ้างอิง: ${payload.bookingId}`,
  ].join('\n');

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
      summaryLabel:
        'บันทึกรายการแล้ว (พร้อมร่างข้อความ Email/LINE สำหรับส่งต่อทันที)',
      formattedLineText: localBody,
      mailtoSubject: localSubject,
      mailtoBody: localBody,
      recipientEmails: recipients,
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
        summaryLabel:
          (data && typeof data.error === 'string' && data.error) ||
          'บันทึกการอนุมัติแล้ว (เตรียมข้อความแจ้งเตือน Email/LINE สำเร็จ)',
        formattedLineText: localBody,
        mailtoSubject: localSubject,
        mailtoBody: localBody,
        recipientEmails: recipients,
      };
    }
    return {
      emailStatus:
        (data.emailStatus as RoomBookingDispatchResult['emailStatus']) ?? 'unconfigured',
      lineStatus:
        (data.lineStatus as RoomBookingDispatchResult['lineStatus']) ?? 'unconfigured',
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
    };
  } catch {
    return {
      emailStatus: payload.sendEmail ? 'unconfigured' : 'skipped',
      lineStatus: payload.sendLine ? 'unconfigured' : 'skipped',
      summaryLabel: 'บันทึกการอนุมัติแล้ว (พร้อมร่าง Email/LINE สำรอง)',
      formattedLineText: localBody,
      mailtoSubject: localSubject,
      mailtoBody: localBody,
      recipientEmails: recipients,
    };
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



