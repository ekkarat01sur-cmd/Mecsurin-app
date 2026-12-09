import { useEffect, useMemo, useState } from 'react';
import {
  CheckCircle2,
  ClipboardList,
  FileCheck2,
  History,
  Lock,
  Send,
  ShieldCheck,
  X,
} from 'lucide-react';
import {
  AuditLogEntry,
  PdpaConsentRecord,
  PdpaDataRequest,
  PdpaRightRequestStatus,
  PdpaRightRequestType,
  UserRole,
} from '../types/medicalSchool';

interface PdpaConsentModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingConsent: PdpaConsentRecord | null;
  displayName?: string;
  role?: UserRole | 'visitor';
  isAuthenticated?: boolean;
  currentUsername?: string;
  auditLogs?: AuditLogEntry[];
  pdpaRequests?: PdpaDataRequest[];
  onSaveConsent: (record: PdpaConsentRecord) => void;
  onSubmitPdpaRequest?: (
    requestType: PdpaRightRequestType,
    detail: string
  ) => Promise<{ ok: boolean; error?: string }> | { ok: boolean; error?: string };
}

export const PDPA_POLICY_VERSION = '2569.1';

const PDPA_REQUEST_TYPE_LABELS: Record<PdpaRightRequestType, string> = {
  access_copy: 'ขอสำเนาและตรวจสอบข้อมูลส่วนบุคคล (Right of Access)',
  rectification: 'ขอแก้ไขปรับปรุงข้อมูลให้ถูกต้อง (Right to Rectification)',
  erasure_restrict: 'ขอลบ ระงับ หรือจำกัดการใช้ข้อมูล (Right to Erasure / Restriction)',
};

function getRequestStatusBadgeClass(status: PdpaRightRequestStatus): string {
  switch (status) {
    case 'ดำเนินการแล้ว':
      return 'bg-emerald-50 text-emerald-800 border-emerald-200';
    case 'กำลังตรวจสอบ':
      return 'med-soft-chip';
    case 'ปฏิเสธคำร้อง':
      return 'bg-rose-50 text-rose-800 border-rose-200';
    default:
      return 'bg-amber-50 text-amber-800 border-amber-200';
  }
}

export function PdpaConsentModal({
  isOpen,
  onClose,
  existingConsent,
  displayName,
  role = 'visitor',
  isAuthenticated = false,
  currentUsername,
  auditLogs = [],
  pdpaRequests = [],
  onSaveConsent,
  onSubmitPdpaRequest,
}: PdpaConsentModalProps) {
  const [activeTab, setActiveTab] = useState<'consent' | 'rights'>('consent');
  const [analyticsAccepted, setAnalyticsAccepted] = useState(
    existingConsent ? existingConsent.analyticsAccepted : true
  );
  const [clinicalDataAccepted, setClinicalDataAccepted] = useState(
    existingConsent ? existingConsent.clinicalDataAccepted : true
  );
  const [showAllAuditLogs, setShowAllAuditLogs] = useState(false);

  const [requestType, setRequestType] = useState<PdpaRightRequestType>('access_copy');
  const [requestTarget, setRequestTarget] = useState('ข้อมูลผลการศึกษาและ E-Logbook');
  const [requestDetail, setRequestDetail] = useState('');
  const [requestFeedback, setRequestFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const [submittingRequest, setSubmittingRequest] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setAnalyticsAccepted(existingConsent ? existingConsent.analyticsAccepted : true);
    setClinicalDataAccepted(existingConsent ? existingConsent.clinicalDataAccepted : true);
    setRequestFeedback(null);
  }, [isOpen, existingConsent]);

  const scopedAuditLogs = useMemo(() => {
    if (!isAuthenticated) return [];
    if (role === 'admin' && showAllAuditLogs) {
      return auditLogs.slice(0, 20);
    }
    const cleanUser = currentUsername?.trim().toLowerCase() ?? '';
    const cleanName = displayName?.trim() ?? '';
    const mine = auditLogs.filter(
      (entry) =>
        (cleanUser && entry.actorUsername.toLowerCase() === cleanUser) ||
        (cleanName && entry.targetLabel.includes(cleanName))
    );
    return (mine.length > 0 ? mine : role === 'admin' ? auditLogs : []).slice(0, 15);
  }, [auditLogs, currentUsername, displayName, isAuthenticated, role, showAllAuditLogs]);

  const visibleRequests = useMemo(() => {
    if (!isAuthenticated) return [];
    if (role === 'admin' || role === 'course_officer') {
      return pdpaRequests;
    }
    const cleanUser = currentUsername?.trim().toLowerCase() ?? '';
    return pdpaRequests.filter(
      (req) => !cleanUser || req.requesterUsername.toLowerCase() === cleanUser
    );
  }, [pdpaRequests, isAuthenticated, role, currentUsername]);

  if (!isOpen) return null;

  const handleConfirm = () => {
    onSaveConsent({
      policyVersion: PDPA_POLICY_VERSION,
      analyticsAccepted,
      clinicalDataAccepted,
      consentedAtIso: new Date().toISOString(),
      displayName: displayName?.trim() || 'ผู้เยี่ยมชมระบบทั่วไป',
      role,
    });
    onClose();
  };

  const handleRequestSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setRequestFeedback(null);
    if (!isAuthenticated || !onSubmitPdpaRequest) {
      setRequestFeedback({
        type: 'error',
        text: 'กรุณาเข้าสู่ระบบสมาชิก ศพค. ก่อนยื่นคำร้องขอใช้สิทธิ PDPA',
      });
      return;
    }
    const trimmed = requestDetail.trim();
    if (trimmed.length < 5) {
      setRequestFeedback({
        type: 'error',
        text: 'กรุณาระบุรายละเอียดคำร้องอย่างน้อย 5 ตัวอักษร',
      });
      return;
    }
    setSubmittingRequest(true);
    try {
      const formattedDetail = `[${requestTarget}] ${trimmed}`;
      const res = await onSubmitPdpaRequest(requestType, formattedDetail);
      if (res.ok) {
        setRequestDetail('');
        setRequestFeedback({
          type: 'success',
          text: 'ส่งคำร้องสิทธิ PDPA เข้าสู่ระบบตรวจสอบของเจ้าหน้าที่ DPO เรียบร้อยแล้ว',
        });
      } else {
        setRequestFeedback({
          type: 'error',
          text: res.error || 'ไม่สามารถส่งคำร้องได้ กรุณาลองใหม่อีกครั้ง',
        });
      }
    } finally {
      setSubmittingRequest(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center luxe-modal-backdrop p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdpa-modal-title"
    >
      <div className="bg-white border med-border-soft rounded-2xl w-full max-w-3xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-med-fade-up">
        <div className="px-6 py-4 med-modal-header flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-white/15 border border-white/25 med-text-accent-soft flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] med-text-accent-soft">
                พระราชบัญญัติคุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 (PDPA) · ฉบับที่{' '}
                {PDPA_POLICY_VERSION}
              </div>
              <h2
                id="pdpa-modal-title"
                className="font-serif text-base sm:text-lg font-bold text-white truncate"
              >
                ประกาศความเป็นส่วนตัวและศูนย์สิทธิข้อมูลส่วนบุคคล (PDPA Center)
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างนโยบาย PDPA"
            className="p-1.5 text-white/80 hover:text-white hover:bg-white/10 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="med-gold-hairline shrink-0" aria-hidden="true" />

        {/* Sub-navigation Tabs */}
        <div className="px-6 py-2.5 bg-slate-50 border-b med-soft-divider flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('consent')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'consent'
                ? 'med-submenu-active border-transparent'
                : 'bg-white text-slate-700 border-slate-300 med-hover-soft'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>ตั้งค่าความยินยอม PDPA</span>
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('rights')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              activeTab === 'rights'
                ? 'med-submenu-active border-transparent'
                : 'bg-white text-slate-700 border-slate-300 med-hover-soft'
            }`}
          >
            <History className="w-3.5 h-3.5" aria-hidden="true" />
            <span>ประวัติการเข้าถึง &amp; ยื่นคำร้องสิทธิ PDPA</span>
            {visibleRequests.length > 0 && (
              <span
                className={`px-1.5 py-0.2 text-[10px] font-mono rounded ${
                  activeTab === 'rights'
                    ? 'bg-white/20 text-white'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                {visibleRequests.length}
              </span>
            )}
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 text-xs sm:text-sm text-slate-700 leading-relaxed">
          {activeTab === 'consent' ? (
            <>
              <div className="rounded-xl med-soft-panel p-4 space-y-2">
                <div className="font-semibold med-text-deep flex items-center gap-1.5">
                  <Lock className="w-4 h-4 med-text-primary" aria-hidden="true" />
                  <span>ขอบเขตการเปิดเผยและคุ้มครองข้อมูลของศูนย์แพทยฯ โรงพยาบาลสุรินทร์</span>
                </div>
                <ul className="space-y-1.5 text-xs text-slate-600 list-disc pl-5">
                  <li>
                    <strong>ข้อมูลสาธารณะ:</strong> ประวัติหน่วยงาน ทำเนียบผู้บริหาร/อาจารย์แพทย์/เจ้าหน้าที่
                    ข่าวสาร ปฏิทินกิจกรรม หลักสูตร และคลังความรู้ CPG
                    เปิดให้บุคคลทั่วไปเข้าถึงได้โดยไม่เปิดเผยเบอร์โทรหรืออีเมลส่วนตัว
                  </li>
                  <li>
                    <strong>ข้อมูลส่วนบุคคลและผลการศึกษา:</strong> บันทึก E-Logbook
                    ผลการประเมิน OSCE/EPA ตารางรายชื่อนักศึกษาแพทย์ และรหัสนักศึกษา
                    สงวนสิทธิ์เฉพาะสมาชิกที่ยืนยันตัวตนเท่านั้น
                  </li>
                  <li>
                    <strong>การบันทึกข้อมูลผู้ป่วย (Patient Privacy):</strong>{' '}
                    ห้ามระบุชื่อ-นามสกุลจริง HN หรือเลขประจำตัวประชาชนผู้ป่วยลงในบันทึกเคส E-Logbook
                    หรือ Rounding Note โดยเด็ดขาด ให้ใช้รหัสอ้างอิงนิรนามเท่านั้น
                  </li>
                </ul>
              </div>

              <div className="space-y-3">
                <div className="text-xs font-semibold med-text-deep">
                  การตั้งค่าความยินยอมในการใช้งานระบบสารสนเทศ
                </div>

                <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 flex items-start gap-3">
                  <CheckCircle2
                    className="w-4 h-4 text-emerald-700 shrink-0 mt-0.5"
                    aria-hidden="true"
                  />
                  <div>
                    <div className="text-xs font-semibold text-slate-900">
                      ข้อมูลที่จำเป็นต่อการยืนยันตัวตนและความปลอดภัย (จำเป็นต้องใช้)
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      ใช้สำหรับควบคุมสิทธิ์การเข้าถึงระบบรายบทบาท (RBAC) และการบันทึก Audit Trail
                      ตามมาตรฐานธรรมาภิบาลข้อมูล
                    </p>
                  </div>
                </div>

                <label className="rounded-xl border border-slate-200 bg-white p-3.5 flex items-start gap-3 cursor-pointer hover:border-[var(--portal-primary)] transition-colors">
                  <input
                    type="checkbox"
                    checked={clinicalDataAccepted}
                    onChange={(e) => setClinicalDataAccepted(e.target.checked)}
                    className="mt-1 h-4 w-4 med-accent-input rounded"
                  />
                  <div>
                    <div className="text-xs font-semibold text-slate-900">
                      ยินยอมใช้ข้อมูลการฝึกปฏิบัติเพื่อการประเมินผลการศึกษาและประกันคุณภาพแพทยศาสตรศึกษา
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      ครอบคลุมการลงเวลาขึ้นเวร การส่งต่อ SBAR การสะท้อนคิดทางคลินิก
                      และการรับรองทักษะโดยคณาจารย์แพทย์
                    </p>
                  </div>
                </label>

                <label className="rounded-xl border border-slate-200 bg-white p-3.5 flex items-start gap-3 cursor-pointer hover:border-[var(--portal-primary)] transition-colors">
                  <input
                    type="checkbox"
                    checked={analyticsAccepted}
                    onChange={(e) => setAnalyticsAccepted(e.target.checked)}
                    className="mt-1 h-4 w-4 med-accent-input rounded"
                  />
                  <div>
                    <div className="text-xs font-semibold text-slate-900">
                      ยินยอมเก็บสถิติการเข้าใช้งานพอร์ทัลแบบรวมกลุ่ม (Usage Analytics)
                    </div>
                    <p className="text-[11px] text-slate-500 mt-0.5">
                      นำไปประมวลผลเป็นแดชบอร์ดสถิติรายวัน รายเดือน และรายปี
                      เพื่อพัฒนาบริการวิชาการและทรัพยากรการเรียนรู้
                    </p>
                  </div>
                </label>
              </div>

              {existingConsent?.consentedAtIso && (
                <div className="rounded-lg bg-emerald-50 border border-emerald-200 px-3.5 py-2.5 text-xs text-emerald-800">
                  บันทึกความยินยอมล่าสุดเมื่อ{' '}
                  <span className="font-mono font-medium tabular-nums">
                    {new Date(existingConsent.consentedAtIso).toLocaleString('th-TH', {
                      timeZone: 'Asia/Bangkok',
                    })}
                  </span>{' '}
                  (นโยบายฉบับที่ {existingConsent.policyVersion})
                </div>
              )}
            </>
          ) : !isAuthenticated ? (
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-6 text-center space-y-2.5">
              <div className="w-10 h-10 rounded-lg med-soft-chip border inline-flex items-center justify-center mx-auto">
                <Lock className="w-5 h-5" aria-hidden="true" />
              </div>
              <div className="text-sm font-semibold text-slate-900">
                สงวนสิทธิ์การดูบันทึกการเข้าถึงและการยื่นคำร้องสิทธิ PDPA
              </div>
              <p className="text-xs text-slate-600 max-w-md mx-auto">
                เพื่อป้องกันการสวมสิทธิ์และคุ้มครองข้อมูลส่วนบุคคล กรุณาเข้าสู่ระบบสมาชิก ศพค.
                ก่อนตรวจสอบประวัติการเข้าถึงข้อมูลหรือยื่นคำร้องขอใช้สิทธิตาม พ.ร.บ. PDPA
              </p>
            </div>
          ) : (
            <div className="space-y-6">
              {/* Access Audit Trail */}
              <section className="space-y-2.5">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 text-xs font-semibold med-text-deep">
                    <ClipboardList className="w-4 h-4 med-text-primary" aria-hidden="true" />
                    <span>บันทึกประวัติการเข้าถึงและแก้ไขข้อมูล (Access Audit Trail)</span>
                  </div>
                  {role === 'admin' && (
                    <button
                      type="button"
                      onClick={() => setShowAllAuditLogs((prev) => !prev)}
                      className="px-2.5 py-1 text-[11px] font-medium med-soft-chip border rounded-md cursor-pointer"
                    >
                      {showAllAuditLogs ? 'แสดงเฉพาะบัญชีของฉัน' : 'ดูบันทึกทั้งหมดทั้งระบบ'}
                    </button>
                  )}
                </div>

                <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
                  {scopedAuditLogs.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-500">
                      ยังไม่มีประวัติการทำรายการที่เกี่ยวข้องกับบัญชีของท่านในช่วงเวลานี้
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-200 max-h-48 overflow-y-auto">
                      {scopedAuditLogs.map((log) => (
                        <div
                          key={log.id}
                          className="px-3.5 py-2.5 flex flex-col sm:flex-row sm:items-center justify-between gap-1.5 text-xs"
                        >
                          <div className="min-w-0">
                            <div className="font-semibold text-slate-900 truncate">
                              {log.action} · <span className="med-text-primary">{log.targetLabel}</span>
                            </div>
                            <div className="text-[11px] text-slate-500 truncate">
                              ผู้ทำรายการ: {log.actorName} ({log.actorRole}) · {log.detail}
                            </div>
                          </div>
                          <span className="font-mono text-[11px] text-slate-500 tabular-nums shrink-0">
                            {log.timestampLabel}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>

              {/* Submit Data Subject Rights Request */}
              <section className="rounded-xl med-soft-panel p-4 space-y-3">
                <div className="flex items-center gap-1.5 text-xs font-semibold med-text-deep">
                  <FileCheck2 className="w-4 h-4 med-text-primary" aria-hidden="true" />
                  <span>ยื่นคำร้องขอใช้สิทธิเจ้าของข้อมูลส่วนบุคคล (PDPA Rights Request)</span>
                </div>

                <form onSubmit={handleRequestSubmit} className="space-y-3">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        ประเภทสิทธิที่ต้องการใช้
                      </label>
                      <select
                        value={requestType}
                        onChange={(e) => setRequestType(e.target.value as PdpaRightRequestType)}
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                      >
                        {(Object.keys(PDPA_REQUEST_TYPE_LABELS) as PdpaRightRequestType[]).map(
                          (key) => (
                            <option key={key} value={key}>
                              {PDPA_REQUEST_TYPE_LABELS[key]}
                            </option>
                          )
                        )}
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-medium text-slate-700 mb-1">
                        หมวดข้อมูลที่เกี่ยวข้อง
                      </label>
                      <select
                        value={requestTarget}
                        onChange={(e) => setRequestTarget(e.target.value)}
                        className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                      >
                        <option value="ข้อมูลผลการศึกษาและ E-Logbook">
                          ข้อมูลผลการศึกษาและ E-Logbook
                        </option>
                        <option value="ข้อมูลบัญชีสมาชิกและรูปประจำตัว">
                          ข้อมูลบัญชีสมาชิกและรูปประจำตัว
                        </option>
                        <option value="ข้อมูลการจองห้องประชุม/กิจกรรม">
                          ข้อมูลการจองห้องประชุม/กิจกรรม
                        </option>
                        <option value="ประวัติการเข้าใช้งานระบบ (Audit/Usage)">
                          ประวัติการเข้าใช้งานระบบ (Audit/Usage)
                        </option>
                      </select>
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-medium text-slate-700 mb-1">
                      รายละเอียดคำร้องและเหตุผลประกอบ
                    </label>
                    <textarea
                      rows={2}
                      value={requestDetail}
                      onChange={(e) => setRequestDetail(e.target.value)}
                      placeholder="ระบุรายการข้อมูลที่ต้องการขอสำเนา แก้ไข หรือระงับการเผยแพร่..."
                      className="w-full px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                    />
                  </div>

                  {requestFeedback && (
                    <div
                      className={`text-xs font-medium px-3 py-2 rounded-lg border ${
                        requestFeedback.type === 'success'
                          ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                          : 'bg-rose-50 text-rose-800 border-rose-200'
                      }`}
                    >
                      {requestFeedback.text}
                    </div>
                  )}

                  <div className="flex justify-end">
                    <button
                      type="submit"
                      disabled={submittingRequest}
                      className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold med-btn-primary disabled:opacity-60 rounded-lg cursor-pointer"
                    >
                      <Send className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{submittingRequest ? 'กำลังส่งคำร้อง...' : 'ส่งคำร้องถึงเจ้าหน้าที่ DPO'}</span>
                    </button>
                  </div>
                </form>
              </section>

              {/* Submitted PDPA Requests Tracking */}
              <section className="space-y-2.5">
                <div className="text-xs font-semibold med-text-deep">
                  ติดตามสถานะคำร้อง PDPA ({visibleRequests.length})
                </div>
                <div className="border border-slate-200 rounded-xl overflow-hidden bg-white">
                  {visibleRequests.length === 0 ? (
                    <div className="p-4 text-center text-xs text-slate-500">
                      ยังไม่มีประวัติการยื่นคำร้องสิทธิ PDPA ในระบบ
                    </div>
                  ) : (
                    <div className="divide-y divide-slate-200 max-h-52 overflow-y-auto">
                      {visibleRequests.map((req) => (
                        <div key={req.id} className="p-3.5 space-y-1.5 text-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-semibold text-slate-900">
                              {PDPA_REQUEST_TYPE_LABELS[req.requestType]}
                            </span>
                            <span
                              className={`px-2 py-0.5 text-[11px] font-semibold rounded-md border ${getRequestStatusBadgeClass(
                                req.status
                              )}`}
                            >
                              {req.status}
                            </span>
                          </div>
                          <p className="text-slate-600 text-xs">{req.detail}</p>
                          <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 tabular-nums">
                            <span>
                              ผู้ยื่น: {req.requesterName} · ยื่นเมื่อ {req.submittedAtLabel}
                            </span>
                            {req.resolvedBy && (
                              <span className="text-emerald-700 font-medium">
                                ตรวจสอบโดย {req.resolvedBy}
                                {req.resolutionNote ? ` · ${req.resolutionNote}` : ''}
                              </span>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </section>
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-slate-200 bg-slate-50 flex flex-wrap items-center justify-between gap-2">
          <span className="text-[11px] text-slate-500">
            ติดต่อเจ้าหน้าที่คุ้มครองข้อมูล (DPO): ศูนย์แพทยศาสตรศึกษาชั้นคลินิก รพ.สุรินทร์
          </span>
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-100 cursor-pointer"
            >
              ปิดหน้าต่าง
            </button>
            {activeTab === 'consent' && (
              <button
                type="button"
                onClick={handleConfirm}
                className="px-4 py-2 text-xs font-semibold med-btn-primary rounded-lg cursor-pointer"
              >
                บันทึกการตั้งค่าและรับทราบ PDPA
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
