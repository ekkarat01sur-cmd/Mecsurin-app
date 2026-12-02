import { useEffect, useState } from 'react';
import { CheckCircle2, Lock, ShieldCheck, X } from 'lucide-react';
import { PdpaConsentRecord, UserRole } from '../types/medicalSchool';

interface PdpaConsentModalProps {
  isOpen: boolean;
  onClose: () => void;
  existingConsent: PdpaConsentRecord | null;
  displayName?: string;
  role?: UserRole | 'visitor';
  onSaveConsent: (record: PdpaConsentRecord) => void;
}

export const PDPA_POLICY_VERSION = '2569.1';

export function PdpaConsentModal({
  isOpen,
  onClose,
  existingConsent,
  displayName,
  role = 'visitor',
  onSaveConsent,
}: PdpaConsentModalProps) {
  const [analyticsAccepted, setAnalyticsAccepted] = useState(
    existingConsent ? existingConsent.analyticsAccepted : true
  );
  const [clinicalDataAccepted, setClinicalDataAccepted] = useState(
    existingConsent ? existingConsent.clinicalDataAccepted : true
  );

  useEffect(() => {
    if (!isOpen) return;
    setAnalyticsAccepted(existingConsent ? existingConsent.analyticsAccepted : true);
    setClinicalDataAccepted(
      existingConsent ? existingConsent.clinicalDataAccepted : true
    );
  }, [isOpen, existingConsent]);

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

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="pdpa-modal-title"
    >
      <div className="bg-white border border-sky-200 rounded-2xl w-full max-w-2xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden animate-med-fade-up">
        <div className="px-6 py-4 bg-gradient-to-r from-[#04183B] to-[#08347A] text-white flex items-center justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-9 h-9 rounded-lg bg-[#0D9488] text-white flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <div className="text-[11px] text-[#7DD3FC]">
                พระราชบัญญัติคุ้มครองข้อมูลส่วนบุคคล พ.ศ. 2562 (PDPA) · ฉบับที่{' '}
                {PDPA_POLICY_VERSION}
              </div>
              <h2
                id="pdpa-modal-title"
                className="font-serif text-base sm:text-lg font-bold text-white truncate"
              >
                ประกาศความเป็นส่วนตัวและศูนย์จัดการความยินยอม (PDPA Center)
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างนโยบาย PDPA"
            className="p-1.5 text-sky-200 hover:text-white rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5 text-xs sm:text-sm text-slate-700 leading-relaxed">
          <div className="rounded-xl bg-sky-50/80 border border-sky-200 p-4 space-y-2">
            <div className="font-semibold text-[#04183B] flex items-center gap-1.5">
              <Lock className="w-4 h-4 text-[#0284C7]" aria-hidden="true" />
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
            <div className="text-xs font-semibold text-[#04183B]">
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

            <label className="rounded-xl border border-slate-200 bg-white p-3.5 flex items-start gap-3 cursor-pointer hover:border-[#0284C7] transition-colors">
              <input
                type="checkbox"
                checked={clinicalDataAccepted}
                onChange={(e) => setClinicalDataAccepted(e.target.checked)}
                className="mt-1 h-4 w-4 accent-[#08347A] rounded"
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

            <label className="rounded-xl border border-slate-200 bg-white p-3.5 flex items-start gap-3 cursor-pointer hover:border-[#0284C7] transition-colors">
              <input
                type="checkbox"
                checked={analyticsAccepted}
                onChange={(e) => setAnalyticsAccepted(e.target.checked)}
                className="mt-1 h-4 w-4 accent-[#08347A] rounded"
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
              <span className="font-mono font-medium">
                {new Date(existingConsent.consentedAtIso).toLocaleString('th-TH', {
                  timeZone: 'Asia/Bangkok',
                })}
              </span>{' '}
              (นโยบายฉบับที่ {existingConsent.policyVersion})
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
            <button
              type="button"
              onClick={handleConfirm}
              className="px-4 py-2 text-xs font-semibold text-white bg-[#08347A] hover:bg-[#0D58CF] rounded-lg cursor-pointer"
            >
              บันทึกการตั้งค่าและรับทราบ PDPA
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
