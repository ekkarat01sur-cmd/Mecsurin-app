import { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  BellRing,
  CheckCircle2,
  Code2,
  Copy,
  Mail,
  MessageSquare,
  RefreshCw,
  Save,
  Send,
  Webhook,
} from 'lucide-react';
import { NotificationChannelSettings } from '../../types/medicalSchool';
import {
  dispatchClinicalAlertNotification,
  fetchNotificationChannelStatus,
  NotificationChannelServerStatus,
  RoomBookingDispatchResult,
  sendTestRoomBookingNotification,
} from '../../utils/portalSyncClient';
import { formatRoomBookingStageMessage, getBangkokTodayIso } from '../../utils/roomBookingUtils';

interface AdminNotificationSettingsPanelProps {
  settings: NotificationChannelSettings;
  onSaveSettings: (next: NotificationChannelSettings) => void;
  authToken?: string | null;
  actorName?: string;
  onNotify: (message: string) => void;
}

const APPS_SCRIPT_TEMPLATE = `function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents || "{}");
    var subject = data.title || "[ศศค. รพ.สุรินทร์] แจ้งเตือนระบบห้องประชุม";
    var body = data.message || "";
    var emails = Array.isArray(data.recipientEmails) ? data.recipientEmails : [];

    // 1) ส่ง Email ผ่าน Gmail / Google Workspace ฟรี
    if (data.sendEmail !== false && emails.length > 0 && body) {
      MailApp.sendEmail({
        to: emails.join(","),
        subject: subject,
        body: body,
      });
    }

    // 2) ส่งเข้ากลุ่ม LINE ผ่าน LINE Messaging API (ใส่ Token ใน Script Properties ชื่อ LINE_TOKEN)
    var lineToken = PropertiesService.getScriptProperties().getProperty("LINE_TOKEN");
    var targetId = data.lineGroupTargetId || PropertiesService.getScriptProperties().getProperty("LINE_GROUP_ID");
    if (data.sendLine !== false && lineToken && targetId && body) {
      UrlFetchApp.fetch("https://api.line.me/v2/bot/message/push", {
        method: "post",
        contentType: "application/json",
        headers: { Authorization: "Bearer " + lineToken },
        payload: JSON.stringify({
          to: targetId,
          messages: [{ type: "text", text: body.slice(0, 1900) }],
        }),
        muteHttpExceptions: true,
      });
    }

    // 3) ส่งเข้า Telegram ผ่าน Bot API (ใส่ Token ใน Script Properties ชื่อ TELEGRAM_BOT_TOKEN)
    var tgToken = PropertiesService.getScriptProperties().getProperty("TELEGRAM_BOT_TOKEN");
    var tgChatId = data.telegramChatId || PropertiesService.getScriptProperties().getProperty("TELEGRAM_CHAT_ID");
    var tgTargets = Array.isArray(data.telegramChatIds) && data.telegramChatIds.length > 0
      ? data.telegramChatIds
      : (tgChatId ? [tgChatId] : []);
    if (data.sendTelegram === true && tgToken && tgTargets.length > 0 && body) {
      tgTargets.forEach(function (cid) {
        UrlFetchApp.fetch("https://api.telegram.org/bot" + tgToken + "/sendMessage", {
          method: "post",
          contentType: "application/json",
          payload: JSON.stringify({
            chat_id: cid,
            text: body.slice(0, 3900),
            disable_web_page_preview: true,
          }),
          muteHttpExceptions: true,
        });
      });
    }

    return ContentService.createTextOutput(JSON.stringify({ ok: true }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService.createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}`;

export function AdminNotificationSettingsPanel({
  settings,
  onSaveSettings,
  authToken = null,
  actorName = 'ผู้ดูแลระบบ ศศค.',
  onNotify,
}: AdminNotificationSettingsPanelProps) {
  const [draft, setDraft] = useState<NotificationChannelSettings>(settings);
  const [serverStatus, setServerStatus] = useState<NotificationChannelServerStatus | null>(null);
  const [loadingStatus, setLoadingStatus] = useState(false);
  const [previewStage, setPreviewStage] = useState<
    'request_day' | 'approval_decision' | 'booking_cancelled'
  >('request_day');
  const [testingSend, setTestingSend] = useState(false);
  const [lastTestResult, setLastTestResult] = useState<RoomBookingDispatchResult | null>(null);
  const [showAppsScriptGuide, setShowAppsScriptGuide] = useState(false);

  useEffect(() => {
    setDraft(settings);
  }, [settings]);

  const loadServerStatus = async () => {
    if (!authToken) return;
    setLoadingStatus(true);
    const res = await fetchNotificationChannelStatus(authToken);
    if (res) setServerStatus(res);
    setLoadingStatus(false);
  };

  useEffect(() => {
    void loadServerStatus();
  }, [authToken]);

  const livePreview = useMemo(() => {
    const todayIso = getBangkokTodayIso();
    const statusValue =
      previewStage === 'request_day'
        ? 'รออนุมัติ'
        : previewStage === 'booking_cancelled'
          ? 'ยกเลิกแล้ว'
          : 'ยืนยันการจอง';
    return formatRoomBookingStageMessage({
      stage: previewStage,
      booking: {
        id: 'book-sample-2026',
        title: 'ประชุมวิชาการ Case Review สูติศาสตร์-นรีเวชวิทยา',
        dateIso: todayIso,
        timeSlot: '09:00–12:00 น.',
        durationMode: 'half_morning',
        purpose: 'ประชุมวิชาการ / Journal Club',
        bookingReason: 'เตรียมความพร้อมนำเสนอกรณีศึกษาประจำสัปดาห์',
        bookedBy: 'นศพ.กฤตภาส วงศ์สุรินทร์',
        attendeesCount: 16,
        status: statusValue,
        requesterLineId: '@krittapas_med',
      },
      roomName: 'ห้องประชุมสุรินทรภักดี',
      targetDateIso: todayIso,
      actorName,
      note:
        previewStage === 'booking_cancelled'
          ? 'เปลี่ยนแปลงตารางขึ้นวอร์ด จึงยกเลิกและคืนห้องว่าง'
          : undefined,
      lineGroupName: draft.lineGroupName,
      customHeaderPrefix: draft.messageHeaderPrefix,
      customFooterNote: draft.messageFooterNote,
    });
  }, [previewStage, draft.lineGroupName, draft.messageHeaderPrefix, draft.messageFooterNote, actorName]);

  const handleSave = (e: FormEvent) => {
    e.preventDefault();
    const cleaned: NotificationChannelSettings = {
      ...draft,
      approverEmails: (draft.approverEmails ?? '').trim(),
      lineGroupName:
        (draft.lineGroupName ?? '').trim() || 'LINE กลุ่มประสานงานห้องประชุม ศศค.',
      lineGroupTargetId: (draft.lineGroupTargetId ?? '').trim(),
      lineWebhookUrl: (draft.lineWebhookUrl ?? '').trim(),
      telegramChatId: (draft.telegramChatId ?? '').trim(),
      telegramWebhookUrl: (draft.telegramWebhookUrl ?? '').trim(),
      webhookUrl: (draft.webhookUrl ?? '').trim(),
      messageHeaderPrefix: (draft.messageHeaderPrefix ?? '').trim(),
      messageFooterNote: (draft.messageFooterNote ?? '').trim(),
      webhookEnabled: Boolean(draft.webhookEnabled && (draft.webhookUrl ?? '').trim()),
    };
    onSaveSettings(cleaned);
    onNotify('บันทึกการตั้งค่าแจ้งเตือน Email, LINE และ Telegram เรียบร้อยแล้ว');
  };

  const handleSendTest = async () => {
    setTestingSend(true);
    onSaveSettings({
      ...draft,
      approverEmails: (draft.approverEmails ?? '').trim(),
      lineGroupName:
        (draft.lineGroupName ?? '').trim() || 'LINE กลุ่มประสานงานห้องประชุม ศศค.',
      lineGroupTargetId: (draft.lineGroupTargetId ?? '').trim(),
      lineWebhookUrl: (draft.lineWebhookUrl ?? '').trim(),
      telegramChatId: (draft.telegramChatId ?? '').trim(),
      telegramWebhookUrl: (draft.telegramWebhookUrl ?? '').trim(),
      webhookUrl: (draft.webhookUrl ?? '').trim(),
      messageHeaderPrefix: (draft.messageHeaderPrefix ?? '').trim(),
      messageFooterNote: (draft.messageFooterNote ?? '').trim(),
    });

    const result = await sendTestRoomBookingNotification(authToken, {
      notificationStage: previewStage,
      approverEmails: (draft.approverEmails ?? '').trim(),
      webhookUrl: (draft.webhookUrl ?? '').trim() || undefined,
      lineWebhookUrl: (draft.lineWebhookUrl ?? '').trim() || undefined,
      lineGroupName: (draft.lineGroupName ?? '').trim() || undefined,
      lineGroupTargetId: (draft.lineGroupTargetId ?? '').trim() || undefined,
      telegramChatId: (draft.telegramChatId ?? '').trim() || undefined,
      telegramWebhookUrl: (draft.telegramWebhookUrl ?? '').trim() || undefined,
      sendEmail: draft.enableEmailNotifications !== false,
      sendLine: draft.lineNotifyEnabled !== false,
      sendTelegram: Boolean(draft.telegramNotifyEnabled),
      customHeaderPrefix: (draft.messageHeaderPrefix ?? '').trim() || undefined,
      customFooterNote: (draft.messageFooterNote ?? '').trim() || undefined,
    });
    setTestingSend(false);
    if (result) {
      setLastTestResult(result);
      onNotify(`ผลทดสอบส่งแจ้งเตือน: ${result.summaryLabel}`);
    } else {
      onNotify('ไม่สามารถทดสอบส่งไปยังเซิร์ฟเวอร์ได้ กรุณาตรวจสอบสิทธิ์ผู้ดูแลระบบ');
    }
  };

  const handleSendClinicalTest = async () => {
    setTestingSend(true);
    const cleaned: NotificationChannelSettings = {
      ...draft,
      approverEmails: (draft.approverEmails ?? '').trim(),
      lineGroupName:
        (draft.lineGroupName ?? '').trim() || 'LINE กลุ่มประสานงานห้องประชุม ศศค.',
      lineGroupTargetId: (draft.lineGroupTargetId ?? '').trim(),
      lineWebhookUrl: (draft.lineWebhookUrl ?? '').trim(),
      webhookUrl: (draft.webhookUrl ?? '').trim(),
      messageHeaderPrefix: (draft.messageHeaderPrefix ?? '').trim(),
      messageFooterNote: (draft.messageFooterNote ?? '').trim(),
    };
    onSaveSettings(cleaned);
    const res = await dispatchClinicalAlertNotification(authToken, cleaned, {
      eventType: 'early_warning',
      title: 'ทดสอบส่งสัญญาณแจ้งเตือนทางคลินิกและวิชาการ (LINE + Email)',
      message:
        'ระบบทดสอบการแจ้งเตือนเหตุการณ์ E-Logbook / ใบลา-แลกเวร / Early Warning / OSCE ประจำศูนย์แพทยฯ รพ.สุรินทร์',
      referenceId: 'test-clinical-alert',
    });
    setTestingSend(false);
    if (res.ok) {
      onNotify(`ผลทดสอบแจ้งเตือนคลินิก: ${res.summaryLabel ?? 'ดำเนินการเรียบร้อยแล้ว'}`);
    } else {
      onNotify('ไม่สามารถส่งแจ้งเตือนทดสอบไปยังเซิร์ฟเวอร์ได้');
    }
  };

  const handleCopyScript = async () => {
    try {
      await navigator.clipboard.writeText(APPS_SCRIPT_TEMPLATE);
      onNotify('คัดลอกโค้ด Google Apps Script แล้ว สามารถนำไปวางที่ script.google.com ได้เลย');
    } catch {
      onNotify('กรุณาคัดลอกโค้ดจากกล่องด้านล่างด้วยตนเอง');
    }
  };

  return (
    <form onSubmit={handleSave} className="space-y-5 text-xs">
      {/* Server Secrets Readiness Bar */}
      <div className="bg-white border med-border-soft rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2 font-semibold med-text-deep text-sm">
            <BellRing className="w-4 h-4 med-text-primary shrink-0" aria-hidden="true" />
            <span>สถานะการเชื่อมต่อช่องทางส่งจริงบนเซิร์ฟเวอร์</span>
          </div>
          <button
            type="button"
            disabled={loadingStatus}
            onClick={() => void loadServerStatus()}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium med-soft-chip border rounded-lg cursor-pointer"
          >
            <RefreshCw className={`w-3 h-3 ${loadingStatus ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>เช็กสถานะล่าสุด</span>
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/70 space-y-0.5">
            <div className="text-[11px] text-slate-500">Email API (Resend)</div>
            <div
              className={`font-semibold ${
                serverStatus?.hasResendApiKey ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {serverStatus?.hasResendApiKey
                ? 'เชื่อมต่อคีย์ API แล้ว'
                : 'ยังไม่ได้ตั้งค่าคีย์ (ใช้ Relay แทนได้)'}
            </div>
          </div>

          <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/70 space-y-0.5">
            <div className="text-[11px] text-slate-500">LINE Messaging API</div>
            <div
              className={`font-semibold ${
                serverStatus?.hasLineChannelAccessToken ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {serverStatus?.hasLineChannelAccessToken
                ? `เชื่อมต่อ Token แล้ว${serverStatus.hasLineDefaultTargetId ? ' · มี Group ID เริ่มต้น' : ''}`
                : 'ยังไม่ได้ตั้งค่า Token (ใช้ Webhook แทนได้)'}
            </div>
          </div>

          <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/70 space-y-0.5">
            <div className="text-[11px] text-slate-500">Telegram Bot API</div>
            <div
              className={`font-semibold ${
                serverStatus?.hasTelegramBotToken ? 'text-emerald-700' : 'text-amber-700'
              }`}
            >
              {serverStatus?.hasTelegramBotToken
                ? `เชื่อมต่อ Bot แล้ว${serverStatus.hasTelegramDefaultChatId ? ' · มี Chat ID เริ่มต้น' : ''}`
                : 'ยังไม่ได้ตั้งค่า Token (ใช้ Webhook/Relay ได้)'}
            </div>
          </div>

          <div className="p-3 rounded-lg border border-slate-200 bg-slate-50/70 space-y-0.5">
            <div className="text-[11px] text-slate-500">Google Apps Script / Relay</div>
            <div
              className={`font-semibold ${
                serverStatus?.hasDefaultAppsScriptUrl || draft.webhookUrl.trim()
                  ? 'text-emerald-700'
                  : 'text-slate-600'
              }`}
            >
              {draft.webhookUrl.trim()
                ? 'กำหนด URL เองในพอร์ทัลแล้ว'
                : serverStatus?.hasDefaultAppsScriptUrl
                  ? 'พร้อมใช้งานค่าเริ่มต้นระบบ'
                  : 'ยังไม่ระบุ URL'}
            </div>
          </div>
        </div>
      </div>

      {/* 1. Event Triggers */}
      <div className="bg-white border med-border-soft rounded-xl p-4 sm:p-5 space-y-3">
        <div>
          <h4 className="text-sm font-semibold med-text-deep">
            1. เลือกเหตุการณ์การจองห้องประชุมที่ต้องการส่งแจ้งเตือน (Email · LINE · Telegram)
          </h4>
          <p className="text-[11px] text-slate-500 mt-0.5">
            แอดมินเปิดหรือปิดการส่งแจ้งเตือนแยกแต่ละเหตุการณ์ได้ตลอดเวลา การเปลี่ยนผลทันทีสำหรับทุกคนในระบบ
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          <label className="flex items-start justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-white transition-colors cursor-pointer">
            <div>
              <div className="font-semibold text-slate-900">1. เมื่อมีการจองห้องประชุมใหม่</div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                ส่งแจ้งเตือนทันทีที่ผู้ใช้งานส่งคำขอจองห้อง (ทั้งกรณีรออนุมัติและจองสำเร็จ)
              </div>
            </div>
            <input
              type="checkbox"
              checked={draft.notifyOnBookingRequest !== false}
              onChange={(e) =>
                setDraft({ ...draft, notifyOnBookingRequest: e.target.checked })
              }
              className="w-4 h-4 mt-0.5 med-accent-input shrink-0"
            />
          </label>

          <label className="flex items-start justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-white transition-colors cursor-pointer">
            <div>
              <div className="font-semibold text-slate-900">
                2. เมื่อแอดมินยืนยัน / ไม่อนุมัติการจอง
              </div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                ส่งผลการพิจารณาไปยังผู้ขอจอง กลุ่มแอดมิน และกลุ่ม LINE ประสานงานทันที
              </div>
            </div>
            <input
              type="checkbox"
              checked={draft.notifyOnBookingApproval !== false}
              onChange={(e) =>
                setDraft({ ...draft, notifyOnBookingApproval: e.target.checked })
              }
              className="w-4 h-4 mt-0.5 med-accent-input shrink-0"
            />
          </label>

          <label className="flex items-start justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-white transition-colors cursor-pointer">
            <div>
              <div className="font-semibold text-slate-900">3. เมื่อมีการยกเลิกการจองห้อง</div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                แจ้งเตือน LINE และ Email ทันทีเมื่อผู้จองหรือแอดมินกดยกเลิกรายการจอง
              </div>
            </div>
            <input
              type="checkbox"
              checked={draft.notifyOnBookingCancel !== false}
              onChange={(e) =>
                setDraft({ ...draft, notifyOnBookingCancel: e.target.checked })
              }
              className="w-4 h-4 mt-0.5 med-accent-input shrink-0"
            />
          </label>

          <div className="p-3 rounded-xl border border-slate-200 bg-slate-50/60 space-y-2">
            <label className="flex items-center justify-between gap-2 cursor-pointer">
              <span className="font-medium text-slate-800">4. แจ้งเตือนล่วงหน้า 1 วันก่อนถึงวันจอง (D-1)</span>
              <input
                type="checkbox"
                checked={draft.notifyDayBeforeBooking !== false}
                onChange={(e) =>
                  setDraft({ ...draft, notifyDayBeforeBooking: e.target.checked })
                }
                className="w-4 h-4 med-accent-input shrink-0"
              />
            </label>
            <label className="flex items-center justify-between gap-2 cursor-pointer">
              <span className="font-medium text-slate-800">5. แจ้งเตือนในวันที่ใช้งานห้องจริง</span>
              <input
                type="checkbox"
                checked={draft.notifyOnBookingDay !== false}
                onChange={(e) =>
                  setDraft({ ...draft, notifyOnBookingDay: e.target.checked })
                }
                className="w-4 h-4 med-accent-input shrink-0"
              />
            </label>
          </div>
        </div>
      </div>

      {/* 1B. Clinical & Academic Event Triggers */}
      <div className="bg-white border med-border-soft rounded-xl p-4 sm:p-5 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold med-text-deep">
              1ข. เหตุการณ์ทางคลินิกและวิชาการ (E-Logbook · ใบลา/แลกเวร · Early Warning · OSCE)
            </h4>
            <p className="text-[11px] text-slate-500 mt-0.5">
              ส่งแจ้งเตือนเข้า LINE กลุ่มและ Email อาจารย์/แอดมินโดยอัตโนมัติตามช่องทางเดียวกัน
            </p>
          </div>
          <button
            type="button"
            disabled={testingSend}
            onClick={() => void handleSendClinicalTest()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold med-soft-chip border hover:opacity-90 rounded-lg cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
          >
            <Send className="w-3.5 h-3.5" aria-hidden="true" />
            <span>ทดสอบส่งแจ้งเตือนคลินิก</span>
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5">
          <label className="flex items-start justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-white transition-colors cursor-pointer">
            <div>
              <div className="font-semibold text-slate-900">บันทึกและตรวจรับรอง E-Logbook</div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                แจ้งเตือนเมื่อนักศึกษาส่งเคสใหม่หรืออาจารย์แพทย์รับรอง/ส่งกลับแก้ไข E-Logbook
              </div>
            </div>
            <input
              type="checkbox"
              checked={draft.notifyOnLogbookReview !== false}
              onChange={(e) =>
                setDraft({ ...draft, notifyOnLogbookReview: e.target.checked })
              }
              className="w-4 h-4 mt-0.5 med-accent-input shrink-0"
            />
          </label>

          <label className="flex items-start justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-white transition-colors cursor-pointer">
            <div>
              <div className="font-semibold text-slate-900">ใบลาปฏิบัติงาน & การขอแลกเวร</div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                แจ้งเตือนเมื่อนักศึกษายื่นใบลา/ขอแลกเวร และเมื่ออาจารย์หรือแอดมินพิจารณาอนุมัติ
              </div>
            </div>
            <input
              type="checkbox"
              checked={draft.notifyOnLeaveOrSwap !== false}
              onChange={(e) =>
                setDraft({ ...draft, notifyOnLeaveOrSwap: e.target.checked })
              }
              className="w-4 h-4 mt-0.5 med-accent-input shrink-0"
            />
          </label>

          <label className="flex items-start justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-white transition-colors cursor-pointer">
            <div>
              <div className="font-semibold text-slate-900">สัญญาณเตือน Early Warning & ที่ปรึกษา</div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                แจ้งเตือนอาจารย์ที่ปรึกษาเมื่อบันทึกแผนติดตามนักศึกษาที่คะแนนต่ำกว่าเกณฑ์ MPL
              </div>
            </div>
            <input
              type="checkbox"
              checked={draft.notifyOnEarlyWarning !== false}
              onChange={(e) =>
                setDraft({ ...draft, notifyOnEarlyWarning: e.target.checked })
              }
              className="w-4 h-4 mt-0.5 med-accent-input shrink-0"
            />
          </label>

          <label className="flex items-start justify-between gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50/60 hover:bg-white transition-colors cursor-pointer">
            <div>
              <div className="font-semibold text-slate-900">ประเมินผล OSCE / EPA & ลงนามเกรด</div>
              <div className="text-[11px] text-slate-500 mt-0.5">
                แจ้งเตือนเมื่อมีการบันทึกผลสอบ OSCE หรือประธานศูนย์ฯ ลงนามรับรองเกรดรายวิชา
              </div>
            </div>
            <input
              type="checkbox"
              checked={draft.notifyOnOsceExam !== false}
              onChange={(e) =>
                setDraft({ ...draft, notifyOnOsceExam: e.target.checked })
              }
              className="w-4 h-4 mt-0.5 med-accent-input shrink-0"
            />
          </label>
        </div>
      </div>

      {/* 2. Channel Settings & Recipients */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
        {/* Email Config */}
        <div className="bg-white border med-border-soft rounded-xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <div className="flex items-center gap-2 font-semibold med-text-deep text-sm">
              <Mail className="w-4 h-4 med-text-primary" aria-hidden="true" />
              <span>2. ช่องทาง Email</span>
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-slate-800">
              <input
                type="checkbox"
                checked={draft.enableEmailNotifications !== false}
                onChange={(e) =>
                  setDraft({ ...draft, enableEmailNotifications: e.target.checked })
                }
                className="w-4 h-4 med-accent-input"
              />
              <span>เปิดส่ง Email</span>
            </label>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              อีเมลแอดมิน / ผู้ประสานงานรับแจ้งเตือน (คั่นหลายอีเมลด้วยจุลภาค , )
            </label>
            <input
              type="text"
              value={draft.approverEmails ?? ''}
              onChange={(e) => setDraft({ ...draft, approverEmails: e.target.value })}
              placeholder="เช่น mec@surinhospital.go.th, booking@surinhospital.go.th"
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-[var(--portal-primary)]"
            />
            <p className="text-[11px] text-slate-500 mt-1">
              ระบบจะส่ง Email ไปยังทั้งอีเมลของผู้ขอจอง (ที่กรอกไว้ในฟอร์มจอง) และรายการอีเมลที่แอดมินระบุตรงนี้
            </p>
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              หัวข้อนำหน้าข้อความ (ปรับแก้ได้ตามชื่อหน่วยงาน)
            </label>
            <input
              type="text"
              value={draft.messageHeaderPrefix ?? ''}
              onChange={(e) => setDraft({ ...draft, messageHeaderPrefix: e.target.value })}
              placeholder="ค่าเริ่มต้น: ศศค. รพ.สุรินทร์"
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-[var(--portal-primary)]"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              ข้อความลงท้ายเพิ่มเติม (เช่น เบอร์ติดต่อเจ้าหน้าที่)
            </label>
            <input
              type="text"
              value={draft.messageFooterNote ?? ''}
              onChange={(e) => setDraft({ ...draft, messageFooterNote: e.target.value })}
              placeholder="เช่น ติดต่อสอบถามห้องประชุม: งานโสตฯ ศศค. โทร 044-511-006"
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-[var(--portal-primary)]"
            />
          </div>
        </div>

        {/* LINE & Webhook Config */}
        <div className="bg-white border med-border-soft rounded-xl p-4 sm:p-5 space-y-3">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <div className="flex items-center gap-2 font-semibold med-text-deep text-sm">
              <MessageSquare className="w-4 h-4 med-text-primary" aria-hidden="true" />
              <span>3. ช่องทาง LINE กลุ่ม & Webhook Relay</span>
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-slate-800">
              <input
                type="checkbox"
                checked={draft.lineNotifyEnabled !== false}
                onChange={(e) =>
                  setDraft({ ...draft, lineNotifyEnabled: e.target.checked })
                }
                className="w-4 h-4 med-accent-input"
              />
              <span>เปิดส่ง LINE</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                ชื่อกลุ่ม LINE ที่รับแจ้งเตือน
              </label>
              <input
                type="text"
                value={draft.lineGroupName ?? ''}
                onChange={(e) => setDraft({ ...draft, lineGroupName: e.target.value })}
                placeholder="LINE กลุ่มประสานงานห้องประชุม ศศค."
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg text-xs focus:outline-none focus:border-[var(--portal-primary)]"
              />
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">
                LINE Group ID (ขึ้นต้นด้วย C... สำหรับ LINE OA)
              </label>
              <input
                type="text"
                value={draft.lineGroupTargetId ?? ''}
                onChange={(e) => setDraft({ ...draft, lineGroupTargetId: e.target.value })}
                placeholder="C1234567890abcdef..."
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono text-[11px] focus:outline-none focus:border-[var(--portal-primary)]"
              />
            </div>
          </div>

          <div>
            <label className="flex items-center justify-between gap-2 font-medium text-slate-700 mb-1">
              <span>Google Apps Script / Webhook Relay URL (HTTPS)</span>
              <label className="inline-flex items-center gap-1.5 font-normal text-[11px] cursor-pointer">
                <input
                  type="checkbox"
                  checked={Boolean(draft.webhookEnabled)}
                  onChange={(e) =>
                    setDraft({ ...draft, webhookEnabled: e.target.checked })
                  }
                  className="w-3.5 h-3.5 med-accent-input"
                />
                <span>เปิดส่งผ่าน URL นี้</span>
              </label>
            </label>
            <input
              type="url"
              value={draft.webhookUrl ?? ''}
              onChange={(e) => setDraft({ ...draft, webhookUrl: e.target.value })}
              placeholder="https://script.google.com/macros/s/.../exec"
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono text-[11px] focus:outline-none focus:border-[var(--portal-primary)]"
            />
          </div>

          <div>
            <label className="block font-medium text-slate-700 mb-1">
              LINE Webhook URL เฉพาะทาง (HTTPS ทางเลือก หากแยกจาก Apps Script)
            </label>
            <input
              type="url"
              value={draft.lineWebhookUrl ?? ''}
              onChange={(e) => setDraft({ ...draft, lineWebhookUrl: e.target.value })}
              placeholder="https://your-line-relay.example.com/push"
              className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono text-[11px] focus:outline-none focus:border-[var(--portal-primary)]"
            />
          </div>
        </div>

        {/* Telegram Bot Config */}
        <div className="bg-white border med-border-soft rounded-xl p-4 sm:p-5 space-y-3 lg:col-span-2">
          <div className="flex items-center justify-between gap-2 pb-2.5 border-b border-slate-100">
            <div className="flex items-center gap-2 font-semibold med-text-deep text-sm">
              <Send className="w-4 h-4 med-text-primary" aria-hidden="true" />
              <span>3ข. ช่องทาง Telegram (แจ้งเตือนผู้จองหลังแอดมินอนุมัติ / กลุ่มประสานงาน)</span>
            </div>
            <label className="inline-flex items-center gap-2 cursor-pointer font-semibold text-slate-800">
              <input
                type="checkbox"
                checked={Boolean(draft.telegramNotifyEnabled)}
                onChange={(e) =>
                  setDraft({ ...draft, telegramNotifyEnabled: e.target.checked })
                }
                className="w-4 h-4 med-accent-input"
              />
              <span>เปิดส่ง Telegram</span>
            </label>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Telegram Chat ID เริ่มต้น (ตัวเลขกลุ่ม/บุคคล หรือ @channel)
              </label>
              <input
                type="text"
                value={draft.telegramChatId ?? ''}
                onChange={(e) => setDraft({ ...draft, telegramChatId: e.target.value })}
                placeholder="เช่น -1001234567890 หรือ 123456789 หรือ @username"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono text-[11px] focus:outline-none focus:border-[var(--portal-primary)]"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                ระบบจะส่งถึงทั้ง Telegram Chat ID ที่ผู้จองกรอกไว้ในแบบฟอร์ม (หลังแอดมินอนุมัติ) และกลุ่ม/แชทเริ่มต้นนี้
              </p>
            </div>

            <div>
              <label className="block font-medium text-slate-700 mb-1">
                Telegram Webhook URL เฉพาะทาง (HTTPS ทางเลือก หากไม่ใช้ Token บนเซิร์ฟเวอร์)
              </label>
              <input
                type="url"
                value={draft.telegramWebhookUrl ?? ''}
                onChange={(e) => setDraft({ ...draft, telegramWebhookUrl: e.target.value })}
                placeholder="https://your-telegram-relay.example.com/send"
                className="w-full px-3 py-2 bg-white border border-slate-300 rounded-lg font-mono text-[11px] focus:outline-none focus:border-[var(--portal-primary)]"
              />
              <p className="text-[11px] text-slate-500 mt-1">
                ตั้งค่า <code className="text-slate-700">TELEGRAM_BOT_TOKEN</code> ในตัวแปรแวดล้อมของเซิร์ฟเวอร์เพื่อส่งผ่าน Telegram Bot API โดยตรง (ไม่เก็บ Token ในฝั่งหน้าเว็บ)
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 4. Live Preview & Test Dispatch */}
      <div className="bg-white border med-border-soft rounded-xl p-4 sm:p-5 space-y-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h4 className="text-sm font-semibold med-text-deep">
              4. ตัวอย่างข้อความและปุ่มทดสอบส่งจริง (Email · LINE · Telegram)
            </h4>
            <p className="text-[11px] text-slate-500 mt-0.5">
              สลับดูข้อความที่จะส่งในแต่ละเหตุการณ์ แล้วกดทดสอบส่งเพื่อตรวจรับข้อความจริงได้เลย
            </p>
          </div>

          <div className="inline-flex items-center p-1 bg-slate-100 rounded-lg border border-slate-200/80">
            {(
              [
                { id: 'request_day', label: '1. จองห้องใหม่' },
                { id: 'approval_decision', label: '2. แอดมินยืนยัน' },
                { id: 'booking_cancelled', label: '3. ยกเลิกจอง' },
              ] as const
            ).map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setPreviewStage(tab.id)}
                className={`px-2.5 py-1 text-[11px] font-medium rounded-md cursor-pointer whitespace-nowrap ${
                  previewStage === tab.id
                    ? 'bg-white med-text-deep font-semibold shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-slate-50/75 p-3.5 space-y-1.5">
          <div className="text-[11px] font-semibold text-slate-600">
            หัวข้ออีเมล: <span className="med-text-deep">{livePreview.subject}</span>
          </div>
          <pre className="text-[11px] text-slate-700 whitespace-pre-wrap font-sans leading-relaxed">
            {livePreview.lineText}
          </pre>
        </div>

        {lastTestResult && (
          <div className="p-3 rounded-xl border border-emerald-200 bg-emerald-50/70 flex flex-wrap items-center justify-between gap-2 text-xs text-emerald-900">
            <div className="flex items-center gap-2 font-medium">
              <CheckCircle2 className="w-4 h-4 text-emerald-700 shrink-0" aria-hidden="true" />
              <span>ผลการทดสอบล่าสุด: {lastTestResult.summaryLabel}</span>
            </div>
            {lastTestResult.recipientEmails.length > 0 && (
              <span className="text-[11px] text-emerald-800">
                Email ปลายทาง: {lastTestResult.recipientEmails.join(', ')}
              </span>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <button
            type="button"
            onClick={() => setShowAppsScriptGuide((prev) => !prev)}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
          >
            <Code2 className="w-3.5 h-3.5 med-text-primary" aria-hidden="true" />
            <span>
              {showAppsScriptGuide
                ? 'ซ่อนโค้ด Google Apps Script'
                : 'ดูโค้ด Google Apps Script สำเร็จรูป (Gmail + LINE + Telegram)'}
            </span>
          </button>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              disabled={testingSend}
              onClick={() => void handleSendTest()}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold med-cta-primary disabled:opacity-60 rounded-lg cursor-pointer"
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{testingSend ? 'กำลังทดสอบส่ง...' : 'บันทึกและทดสอบส่งจริง'}</span>
            </button>

            <button
              type="submit"
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold med-btn-primary rounded-lg cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" aria-hidden="true" />
              <span>บันทึกการตั้งค่า</span>
            </button>
          </div>
        </div>
      </div>

      {/* Optional Copyable Apps Script Template */}
      {showAppsScriptGuide && (
        <div className="bg-slate-900 text-slate-100 rounded-xl p-4 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2 text-xs font-semibold text-amber-300">
              <Webhook className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>โค้ด Google Apps Script (ส่ง Gmail + LINE + Telegram ในลิงก์เดียว)</span>
            </div>
            <button
              type="button"
              onClick={() => void handleCopyScript()}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[11px] font-semibold bg-white/15 hover:bg-white/25 text-white rounded-lg cursor-pointer"
            >
              <Copy className="w-3.5 h-3.5" aria-hidden="true" />
              <span>คัดลอกโค้ด</span>
            </button>
          </div>
          <ol className="list-decimal list-inside space-y-1 text-[11px] text-slate-300">
            <li>เปิด script.google.com สร้างโปรเจกต์ใหม่แล้ววางโค้ดด้านล่าง</li>
            <li>
              ไปที่ Project Settings → Script Properties เพิ่ม{' '}
              <code className="text-amber-300">LINE_TOKEN</code> /{' '}
              <code className="text-amber-300">LINE_GROUP_ID</code> หรือ{' '}
              <code className="text-amber-300">TELEGRAM_BOT_TOKEN</code> /{' '}
              <code className="text-amber-300">TELEGRAM_CHAT_ID</code>
            </li>
            <li>กด Deploy → New deployment → Web app (Execute as: Me, Who has access: Anyone)</li>
            <li>นำลิงก์ <code className="text-amber-300">/exec</code> มาวางในช่อง Webhook URL ด้านบนแล้วกดเปิดใช้งาน</li>
          </ol>
          <pre className="p-3 bg-slate-950/90 border border-slate-700 rounded-lg overflow-x-auto text-[11px] font-mono text-emerald-200 leading-relaxed">
            {APPS_SCRIPT_TEMPLATE}
          </pre>
        </div>
      )}
    </form>
  );
}
