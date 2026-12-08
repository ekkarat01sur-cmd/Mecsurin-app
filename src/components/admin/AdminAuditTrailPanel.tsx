import { useEffect, useMemo, useState } from 'react';
import { Download, RefreshCw, Search, ShieldAlert } from 'lucide-react';
import { AuditLogCategory, AuditLogEntry } from '../../types/medicalSchool';
import { fetchServerAuditLogs } from '../../utils/portalSyncClient';

interface AdminAuditTrailPanelProps {
  authToken?: string | null;
  localAuditLogs: AuditLogEntry[];
}

const CATEGORY_LABELS: Record<'all' | AuditLogCategory, string> = {
  all: 'ทั้งหมด',
  grading: 'ตัดเกรด & MPL',
  logbook: 'E-Logbook',
  roster: 'ตารางเวร & จองห้อง',
  rotation: 'หมุนเวียนวอร์ด',
  admin_crud: 'จัดการข้อมูลแอดมิน',
  auth: 'ยืนยันตัวตน & สิทธิ์',
};

function escapeCsvCell(raw: string): string {
  const safe = /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  return `"${safe.replace(/"/g, '""')}"`;
}

export function AdminAuditTrailPanel({
  authToken = null,
  localAuditLogs,
}: AdminAuditTrailPanelProps) {
  const [serverLogs, setServerLogs] = useState<AuditLogEntry[]>([]);
  const [loading, setLoading] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState<'all' | AuditLogCategory>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const loadFromServer = async () => {
    if (!authToken) return;
    setLoading(true);
    const logs = await fetchServerAuditLogs(authToken);
    if (logs) setServerLogs(logs);
    setLoading(false);
  };

  useEffect(() => {
    void loadFromServer();
  }, [authToken]);

  const mergedLogs = useMemo(() => {
    const byId = new Map<string, AuditLogEntry>();
    [...serverLogs, ...localAuditLogs].forEach((entry) => {
      if (!byId.has(entry.id)) {
        byId.set(entry.id, entry);
      }
    });
    const q = searchQuery.trim().toLowerCase();
    return Array.from(byId.values())
      .filter((entry) => {
        const catMatch = categoryFilter === 'all' || entry.category === categoryFilter;
        const qMatch =
          !q ||
          entry.actorName.toLowerCase().includes(q) ||
          entry.actorUsername.toLowerCase().includes(q) ||
          entry.action.toLowerCase().includes(q) ||
          entry.targetLabel.toLowerCase().includes(q) ||
          entry.detail.toLowerCase().includes(q);
        return catMatch && qMatch;
      })
      .sort((a, b) => b.isoTimestamp.localeCompare(a.isoTimestamp));
  }, [serverLogs, localAuditLogs, categoryFilter, searchQuery]);

  const handleExportCsv = () => {
    const headers = ['เวลา', 'หมวดหมู่', 'ผู้ดำเนินการ', 'Username', 'บทบาท', 'การกระทำ', 'เป้าหมาย', 'รายละเอียด'];
    const rows = mergedLogs.map((l) => [
      l.timestampLabel,
      CATEGORY_LABELS[l.category] ?? l.category,
      l.actorName,
      l.actorUsername,
      l.actorRole,
      l.action,
      l.targetLabel,
      l.detail,
    ]);
    const csvContent =
      '\uFEFF' +
      [headers, ...rows].map((row) => row.map((cell) => escapeCsvCell(String(cell))).join(',')).join('\r\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `surin-mec-audit-trail-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-slate-200">
        <div className="flex items-start gap-2.5">
          <ShieldAlert className="w-5 h-5 text-[#08347A] shrink-0 mt-0.5" aria-hidden="true" />
          <div>
            <h4 className="text-sm font-semibold text-[#091E42]">
              สมุดบันทึกประวัติการใช้งานและการแก้ไขข้อมูลสำคัญ (System Audit Trail)
            </h4>
            <p className="text-xs text-slate-500 mt-0.5">
              บันทึกแบบตรวจสอบย้อนหลังสำหรับการเปลี่ยนแปลงสิทธิ์ การอนุมัติเกรด และการตั้งค่าระบบ
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            disabled={loading}
            onClick={() => void loadFromServer()}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-[#08347A] bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} aria-hidden="true" />
            <span>รีเฟรช Log</span>
          </button>
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#08347A] hover:bg-[#0D47A1] rounded-lg cursor-pointer whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            <span>ส่งออก CSV ({mergedLogs.length})</span>
          </button>
        </div>
      </div>

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 border border-slate-200 rounded-lg">
          {(Object.keys(CATEGORY_LABELS) as Array<'all' | AuditLogCategory>).map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategoryFilter(cat)}
              className={`px-2.5 py-1 text-[11px] font-medium rounded-md cursor-pointer whitespace-nowrap ${
                categoryFilter === cat ? 'bg-white text-[#08347A] shadow-xs' : 'text-slate-600'
              }`}
            >
              {CATEGORY_LABELS[cat]}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search
            className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2"
            aria-hidden="true"
          />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="ค้นหาผู้ใช้งาน / การกระทำ..."
            className="pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg w-full sm:w-56"
          />
        </div>
      </div>

      {mergedLogs.length === 0 ? (
        <div className="py-8 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg">
          ยังไม่มีบันทึก Audit Log ในหมวดที่เลือก
        </div>
      ) : (
        <div className="overflow-x-auto border border-slate-200 rounded-lg">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-200 text-slate-500">
                <th className="py-2.5 px-3 font-medium">วัน-เวลา</th>
                <th className="py-2.5 px-3 font-medium">หมวด</th>
                <th className="py-2.5 px-3 font-medium">ผู้ดำเนินการ</th>
                <th className="py-2.5 px-3 font-medium">กิจกรรม / เป้าหมาย</th>
                <th className="py-2.5 px-3 font-medium">รายละเอียด</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {mergedLogs.slice(0, 80).map((entry) => (
                <tr key={entry.id} className="hover:bg-slate-50/70">
                  <td className="py-2.5 px-3 font-mono text-[11px] text-slate-600 whitespace-nowrap tabular-nums">
                    {entry.timestampLabel}
                  </td>
                  <td className="py-2.5 px-3 whitespace-nowrap">
                    <span className="px-2 py-0.5 text-[11px] font-medium bg-sky-50 text-[#08347A] border border-sky-200 rounded">
                      {CATEGORY_LABELS[entry.category] ?? entry.category}
                    </span>
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="font-semibold text-slate-900">{entry.actorName}</div>
                    <div className="font-mono text-[11px] text-slate-500">
                      @{entry.actorUsername} ({entry.actorRole})
                    </div>
                  </td>
                  <td className="py-2.5 px-3">
                    <div className="font-medium text-slate-900">{entry.action}</div>
                    <div className="text-[11px] text-[#0284C7]">{entry.targetLabel}</div>
                  </td>
                  <td className="py-2.5 px-3 text-slate-600 max-w-xs">{entry.detail}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
