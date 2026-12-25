import { useEffect, useMemo, useState } from 'react';
import { Bell, Mail, MessageSquare, RefreshCw, Send, Webhook } from 'lucide-react';
import { NotificationDeliveryRecord } from '../../types/medicalSchool';
import { fetchNotificationDeliveries } from '../../utils/portalSyncClient';

interface AdminNotificationLogPanelProps {
  authToken?: string | null;
}

const STATUS_DISPLAY: Record<
  NotificationDeliveryRecord['status'],
  { label: string; className: string }
> = {
  sent: {
    label: 'ส่งสำเร็จ',
    className: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  },
  queued_relay: {
    label: 'ส่งต่อคิว Relay',
    className: 'med-soft-chip',
  },
  unconfigured: {
    label: 'ยังไม่ตั้งค่า Webhook',
    className: 'bg-amber-50 text-amber-800 border-amber-200',
  },
  failed: {
    label: 'ส่งไม่สำเร็จ',
    className: 'bg-rose-50 text-rose-800 border-rose-200',
  },
};

export function AdminNotificationLogPanel({
  authToken = null,
}: AdminNotificationLogPanelProps) {
  const [deliveries, setDeliveries] = useState<NotificationDeliveryRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [channelFilter, setChannelFilter] = useState<'all' | 'email' | 'line' | 'telegram' | 'webhook'>('all');

  const loadDeliveries = async () => {
    if (!authToken) return;
    setLoading(true);
    const items = await fetchNotificationDeliveries(authToken);
    if (items) setDeliveries(items);
    setLoading(false);
  };

  useEffect(() => {
    void loadDeliveries();
  }, [authToken]);

  const filteredDeliveries = useMemo(
    () =>
      deliveries.filter(
        (item) => channelFilter === 'all' || item.channel === channelFilter
      ),
    [deliveries, channelFilter]
  );

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div className="flex items-start gap-2.5">
          <Bell className="w-5 h-5 med-text-primary shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h4 className="text-sm font-semibold med-text-deep">
              ประวัติการส่งแจ้งเตือน Email, LINE และ Telegram (Notification Delivery Log)
            </h4>
            <p className="text-xs text-slate-500 mt-0.5">
              ติดตามสถานะการส่งการอนุมัติจองห้องประชุมทาง Email, LINE, Telegram และ Webhook จากเซิร์ฟเวอร์
            </p>
          </div>
        </div>

        <button
          type="button"
          disabled={loading}
          onClick={() => void loadDeliveries()}
          className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium med-soft-chip border med-hover-soft rounded-lg cursor-pointer whitespace-nowrap shrink-0"
        >
          <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>อัปเดตสถานะ</span>
        </button>
      </div>

      <div className="flex flex-wrap items-center gap-1.5 p-1 med-submenu-rail rounded-lg w-fit">
        {(
          [
            { id: 'all', label: `ทั้งหมด (${deliveries.length})` },
            { id: 'email', label: 'Email' },
            { id: 'line', label: 'LINE' },
            { id: 'telegram', label: 'Telegram' },
            { id: 'webhook', label: 'Webhook' },
          ] as const
        ).map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setChannelFilter(tab.id)}
            className={`px-2.5 py-1 text-[11px] font-medium rounded-md cursor-pointer whitespace-nowrap ${
              channelFilter === tab.id ? 'bg-white med-text-deep shadow-xs' : 'text-slate-600'
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filteredDeliveries.length === 0 ? (
        <div className="py-8 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg">
          ยังไม่มีประวัติการส่งแจ้งเตือนจากเซิร์ฟเวอร์ในช่องทางนี้
        </div>
      ) : (
        <div className="divide-y divide-slate-200 border border-slate-200 rounded-lg">
          {filteredDeliveries.slice(0, 60).map((item) => {
            const st = STATUS_DISPLAY[item.status] ?? STATUS_DISPLAY.unconfigured;
            return (
              <div
                key={item.id}
                className="p-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs"
              >
                <div className="space-y-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 font-semibold med-text-deep">
                      {item.channel === 'email' ? (
                        <Mail className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : item.channel === 'line' ? (
                        <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : item.channel === 'telegram' ? (
                        <Send className="w-3.5 h-3.5" aria-hidden="true" />
                      ) : (
                        <Webhook className="w-3.5 h-3.5" aria-hidden="true" />
                      )}
                      {item.channel.toUpperCase()}
                    </span>
                    <span aria-hidden="true" className="text-slate-300">·</span>
                    <span className="font-semibold text-slate-900 truncate">{item.subject}</span>
                  </div>
                  <div className="text-slate-600 truncate">
                    ผู้รับ: {item.recipient} · ผู้ส่ง: {item.actorName}
                  </div>
                  {item.detail && (
                    <div className="text-[11px] text-slate-500">{item.detail}</div>
                  )}
                </div>

                <div className="flex items-center gap-3 shrink-0">
                  <span className="text-[11px] font-mono text-slate-500 tabular-nums">
                    {item.timestampLabel}
                  </span>
                  <span
                    className={`px-2 py-0.5 text-[11px] font-semibold border rounded ${st.className}`}
                  >
                    {st.label}
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
