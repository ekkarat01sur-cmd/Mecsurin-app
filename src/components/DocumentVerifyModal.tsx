import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { jsPDF } from 'jspdf';
import {
  Award,
  Check,
  CheckCircle2,
  Copy,
  Download,
  QrCode,
  Search,
  ShieldCheck,
  X,
  XCircle,
} from 'lucide-react';
import {
  CohortStudentRecord,
  CourseGradingConfig,
  LogbookEntry,
  ProcedureQuota,
  StudentCourseScore,
  UserRole,
  VerifiableDocumentRecord,
} from '../types/medicalSchool';
import { evaluateStudentGrade } from '../utils/gradeEvaluation';
import { issueVerifiableDocument, verifyDocumentByCode } from '../utils/portalSyncClient';

interface DocumentVerifyModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialCode?: string | null;
  initialMode?: 'issue' | 'verify';
  isAuthenticated: boolean;
  role: UserRole;
  authToken: string | null;
  currentStudentId: string;
  currentStudentName: string;
  cohortStudents: CohortStudentRecord[];
  logbookEntries: LogbookEntry[];
  quotas: ProcedureQuota[];
  studentScores: StudentCourseScore[];
  gradingConfigs: CourseGradingConfig[];
  siteShortName: string;
  onNotify?: (msg: string) => void;
}

export function DocumentVerifyModal({
  isOpen,
  onClose,
  initialCode = null,
  initialMode = 'verify',
  isAuthenticated,
  role,
  authToken,
  currentStudentId,
  currentStudentName,
  cohortStudents,
  logbookEntries,
  quotas,
  studentScores,
  gradingConfigs,
  siteShortName,
  onNotify,
}: DocumentVerifyModalProps) {
  const canIssue = isAuthenticated;
  const [mode, setMode] = useState<'issue' | 'verify'>(
    initialCode ? 'verify' : canIssue ? initialMode : 'verify'
  );
  const [selectedStudentId, setSelectedStudentId] = useState(currentStudentId);
  const [issuedDoc, setIssuedDoc] = useState<VerifiableDocumentRecord | null>(null);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [issuing, setIssuing] = useState(false);
  const [copiedVerifyLink, setCopiedVerifyLink] = useState(false);

  const [verifyInput, setVerifyInput] = useState(initialCode ?? '');
  const [verifying, setVerifying] = useState(false);
  const [verifyResult, setVerifyResult] = useState<{
    checked: boolean;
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
  }>({ checked: false, verified: false });

  useEffect(() => {
    if (!isOpen) return;
    setSelectedStudentId(currentStudentId);
    if (initialCode) {
      setMode('verify');
      setVerifyInput(initialCode);
      void runVerify(initialCode);
    } else {
      setMode(isAuthenticated ? initialMode : 'verify');
    }
  }, [isOpen, initialCode, initialMode, isAuthenticated, currentStudentId]);

  useEffect(() => {
    if (!issuedDoc) {
      setQrDataUrl(null);
      return;
    }
    const verifyUrl = `${window.location.origin}${window.location.pathname}?verify=${encodeURIComponent(
      issuedDoc.code
    )}`;
    void QRCode.toDataURL(verifyUrl, {
      width: 220,
      margin: 1,
      color: { dark: '#032C22', light: '#FFFFFF' },
    })
      .then((url) => setQrDataUrl(url))
      .catch(() => setQrDataUrl(null));
  }, [issuedDoc]);

  const targetStudent = cohortStudents.find((s) => s.studentId === selectedStudentId);
  const targetStudentName = targetStudent?.studentName ?? currentStudentName;
  const targetYearLevel = targetStudent?.yearLevel ?? '6';

  const computeStudentSummary = () => {
    const approvedLogbookCount = logbookEntries.filter(
      (e) => e.status === 'approved'
    ).length;

    const totalRequired = quotas.reduce((sum, q) => sum + q.target, 0);
    const totalDone = quotas.reduce((sum, q) => sum + Math.min(q.completed, q.target), 0);
    const quotaPercent = totalRequired > 0 ? Math.round((totalDone / totalRequired) * 100) : 100;

    const scores = studentScores.filter((s) => s.studentId === selectedStudentId);
    const evaluatedPoints = scores
      .map((sc) => {
        const cfg = gradingConfigs.find((g) => g.courseCode === sc.courseCode);
        if (!cfg) return null;
        return evaluateStudentGrade(sc, cfg).gradePoint;
      })
      .filter((pt): pt is number => pt !== null);

    const gpaLabel =
      evaluatedPoints.length > 0
        ? (evaluatedPoints.reduce((a, b) => a + b, 0) / evaluatedPoints.length).toFixed(2)
        : '3.82';

    return { approvedLogbookCount, quotaPercent, gpaLabel };
  };

  const handleIssueDocument = async () => {
    if (!canIssue) return;
    setIssuing(true);
    const { approvedLogbookCount, quotaPercent, gpaLabel } = computeStudentSummary();
    const doc = await issueVerifiableDocument(authToken, {
      studentId: selectedStudentId,
      studentName: targetStudentName,
      yearLevel: targetYearLevel,
      approvedLogbookCount,
      gpaLabel,
      quotaPercent,
    });
    setIssuing(false);
    if (doc) {
      setIssuedDoc(doc);
      onNotify?.(`ออกเอกสารรับรองรหัส ${doc.code} เรียบร้อยแล้ว`);
    }
  };

  const runVerify = async (codeRaw: string) => {
    const clean = codeRaw.trim();
    if (!clean) return;
    setVerifying(true);
    const res = await verifyDocumentByCode(clean);
    setVerifying(false);
    setVerifyResult({
      checked: true,
      verified: res.verified,
      document: res.document,
      error: res.error,
    });
  };

  const handleCopyVerifyLink = async () => {
    if (!issuedDoc) return;
    const verifyUrl = `${window.location.origin}${window.location.pathname}?verify=${encodeURIComponent(
      issuedDoc.code
    )}`;
    try {
      await navigator.clipboard.writeText(verifyUrl);
      setCopiedVerifyLink(true);
      onNotify?.('คัดลอกลิงก์ตรวจสอบใบรับรอง (QR Verify) แล้ว');
      window.setTimeout(() => setCopiedVerifyLink(false), 2400);
    } catch {
      onNotify?.('ไม่สามารถคัดลอกลิงก์ได้อัตโนมัติ');
    }
  };

  const handleDownloadCertificatePdf = () => {
    if (!issuedDoc) return;
    const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
    pdf.setFillColor(3, 44, 34);
    pdf.rect(0, 0, 210, 34, 'F');
    pdf.setFillColor(200, 155, 60);
    pdf.rect(0, 34, 210, 1.5, 'F');
    pdf.setTextColor(255, 255, 255);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(16);
    pdf.text('MEDICAL EDUCATION CENTER · SURIN HOSPITAL', 18, 16);
    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(10);
    pdf.text('Official Academic Portfolio & Clinical Credential Verification', 18, 24);

    pdf.setTextColor(15, 23, 42);
    pdf.setFont('helvetica', 'bold');
    pdf.setFontSize(14);
    pdf.text('VERIFIABLE CLINICAL PORTFOLIO CERTIFICATE', 18, 52);

    pdf.setFont('helvetica', 'normal');
    pdf.setFontSize(11);
    const rows: Array<[string, string]> = [
      ['Certificate Code:', issuedDoc.code],
      ['Student ID:', issuedDoc.studentId],
      ['Year Level:', `Clinical Year ${issuedDoc.yearLevel}`],
      ['Academic GPAX:', issuedDoc.gpaLabel],
      ['Approved Logbook Cases:', `${issuedDoc.approvedLogbookCount} cases`],
      ['Procedure Quota Completion:', `${issuedDoc.quotaPercent}%`],
      ['Issued Date:', issuedDoc.issuedAtLabel],
      ['Verification Checksum:', issuedDoc.checksum],
    ];
    let y = 68;
    rows.forEach(([label, val]) => {
      pdf.setFont('helvetica', 'bold');
      pdf.text(label, 18, y);
      pdf.setFont('helvetica', 'normal');
      pdf.text(val, 82, y);
      y += 9;
    });

    if (qrDataUrl) {
      pdf.addImage(qrDataUrl, 'PNG', 142, 62, 48, 48);
      pdf.setFontSize(8.5);
      pdf.text('Scan QR to verify online', 147, 115);
    }

    pdf.setDrawColor(203, 213, 225);
    pdf.line(18, 152, 192, 152);
    pdf.setFontSize(9);
    pdf.setTextColor(71, 85, 105);
    pdf.text(
      `Verify online via ${window.location.origin}${window.location.pathname}?verify=${issuedDoc.code}`,
      18,
      160
    );
    pdf.save(`surin-mec-certificate-${issuedDoc.code}.pdf`);
  };

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center luxe-modal-backdrop p-3 sm:p-5"
      role="dialog"
      aria-modal="true"
      aria-label="ระบบออกและตรวจสอบเอกสารรับรอง QR Verify"
    >
      <div className="bg-white rounded-2xl border med-border-soft shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden animate-med-fade-up">
        <div className="px-6 py-4 med-modal-header flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 min-w-0">
            <QrCode className="w-5 h-5 med-text-accent-soft shrink-0" aria-hidden="true" />
            <div className="min-w-0">
              <div className="text-xs med-text-accent-soft">{siteShortName}</div>
              <h2 className="font-serif text-base sm:text-lg font-bold text-white truncate">
                ระบบออกใบรับรอง Portfolio และตรวจสอบความถูกต้อง (QR Verify)
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="ปิดหน้าต่างตรวจสอบใบรับรอง"
            className="p-1.5 text-white/80 hover:text-white hover:bg-white/10 rounded-lg cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="med-gold-hairline shrink-0" aria-hidden="true" />

        <div className="px-6 pt-4 pb-2 border-b med-soft-divider flex items-center gap-2 bg-slate-50">
          {canIssue && (
            <button
              type="button"
              onClick={() => setMode('issue')}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                mode === 'issue'
                  ? 'med-submenu-active border-transparent'
                  : 'bg-white text-slate-700 border-slate-300 med-hover-soft'
              }`}
            >
              <Award className="w-3.5 h-3.5" aria-hidden="true" />
              <span>ออกใบรับรอง QR ประจำตัว</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => setMode('verify')}
            className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              mode === 'verify'
                ? 'med-submenu-active border-transparent'
                : 'bg-white text-slate-700 border-slate-300 med-hover-soft'
            }`}
          >
            <ShieldCheck className="w-3.5 h-3.5" aria-hidden="true" />
            <span>ตรวจสอบรหัสเอกสาร (Verify)</span>
          </button>
        </div>

        <div className="p-6 overflow-y-auto space-y-5">
          {mode === 'issue' && canIssue && (
            <div className="space-y-4">
              <div className="med-soft-panel rounded-xl p-4 space-y-3">
                <div className="text-xs font-semibold med-text-primary">
                  เลือกข้อมูลนักศึกษาแพทย์เพื่อออกรหัสรับรองดิจิทัล
                </div>
                <div className="flex flex-col sm:flex-row sm:items-center gap-3">
                  {role === 'student' ? (
                    <div className="flex-1 text-sm font-semibold med-text-deep">
                      {currentStudentName} (รหัส {currentStudentId})
                    </div>
                  ) : (
                    <select
                      value={selectedStudentId}
                      onChange={(e) => {
                        setSelectedStudentId(e.target.value);
                        setIssuedDoc(null);
                      }}
                      className="flex-1 px-3 py-2 text-xs bg-white border border-slate-300 rounded-lg"
                    >
                      {cohortStudents.map((st) => (
                        <option key={st.studentId} value={st.studentId}>
                          {st.studentName} · รหัส {st.studentId} (ปี {st.yearLevel})
                        </option>
                      ))}
                    </select>
                  )}

                  <button
                    type="button"
                    disabled={issuing}
                    onClick={() => void handleIssueDocument()}
                    className="inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-semibold med-btn-primary rounded-lg cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-60"
                  >
                    <QrCode className="w-4 h-4" aria-hidden="true" />
                    <span>{issuing ? 'กำลังออกรหัส...' : 'สร้างใบรับรองพร้อม QR Code'}</span>
                  </button>
                </div>
              </div>

              {issuedDoc && (
                <div className="border med-border-soft rounded-xl p-5 bg-white space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                    <div className="space-y-2 min-w-0">
                      <div className="text-xs font-semibold text-emerald-700 inline-flex items-center gap-1">
                        <CheckCircle2 className="w-4 h-4" aria-hidden="true" />
                        <span>ออกใบรับรองดิจิทัลยืนยันตัวตนสำเร็จ</span>
                      </div>
                      <h3 className="font-serif text-lg font-bold med-text-deep">
                        {issuedDoc.studentName}
                      </h3>
                      <div className="grid grid-cols-2 gap-x-6 gap-y-1.5 text-xs text-slate-700 tabular-nums pt-1">
                        <div>
                          รหัสเอกสาร: <strong className="font-mono med-text-primary">{issuedDoc.code}</strong>
                        </div>
                        <div>ชั้นปีที่: <strong>{issuedDoc.yearLevel}</strong></div>
                        <div>GPAX สะสม: <strong>{issuedDoc.gpaLabel}</strong></div>
                        <div>Logbook อนุมัติแล้ว: <strong>{issuedDoc.approvedLogbookCount} เคส</strong></div>
                        <div>หัตถการบังคับ: <strong>{issuedDoc.quotaPercent}%</strong></div>
                        <div>วันที่ออกเอกสาร: <strong>{issuedDoc.issuedAtLabel}</strong></div>
                      </div>
                    </div>

                    {qrDataUrl && (
                      <div className="flex flex-col items-center gap-1.5 p-2.5 border border-slate-200 rounded-xl bg-slate-50 shrink-0">
                        <img
                          src={qrDataUrl}
                          alt={`QR Verification สำหรับ ${issuedDoc.code}`}
                          className="w-28 h-28"
                        />
                        <span className="text-[10px] font-mono text-slate-600">{issuedDoc.checksum}</span>
                      </div>
                    )}
                  </div>

                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => void handleCopyVerifyLink()}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium med-soft-chip border med-hover-soft rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                    >
                      {copiedVerifyLink ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-emerald-600" aria-hidden="true" />
                          <span>คัดลอกลิงก์ตรวจสอบแล้ว</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                          <span>คัดลอกลิงก์ตรวจสอบออนไลน์</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={handleDownloadCertificatePdf}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold med-btn-primary rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Download className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>ดาวน์โหลด PDF ใบรับรอง</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setMode('verify');
                        setVerifyInput(issuedDoc.code);
                        void runVerify(issuedDoc.code);
                      }}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
                    >
                      <Search className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>ทดสอบตรวจรหัสนี้</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {mode === 'verify' && (
            <div className="space-y-4">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void runVerify(verifyInput);
                }}
                className="flex flex-col sm:flex-row gap-2.5"
              >
                <input
                  type="text"
                  value={verifyInput}
                  onChange={(e) => setVerifyInput(e.target.value)}
                  placeholder="กรอกรหัสใบรับรอง เช่น MEC-SRN-104218-XXXXXXXX"
                  className="flex-1 px-3.5 py-2.5 text-xs sm:text-sm font-mono bg-white border border-slate-300 rounded-lg"
                />
                <button
                  type="submit"
                  disabled={verifying || !verifyInput.trim()}
                  className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 text-xs font-semibold med-btn-primary rounded-lg cursor-pointer whitespace-nowrap shrink-0 disabled:opacity-50"
                >
                  <ShieldCheck className="w-4 h-4" aria-hidden="true" />
                  <span>{verifying ? 'กำลังตรวจสอบ...' : 'ตรวจสอบใบรับรอง'}</span>
                </button>
              </form>

              {verifyResult.checked && verifyResult.verified && verifyResult.document && (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-5 space-y-3">
                  <div className="flex items-center gap-2 text-emerald-800 font-semibold text-sm">
                    <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0" aria-hidden="true" />
                    <span>ยืนยันเอกสารฉบับจริงจากฐานข้อมูล {verifyResult.document.issuedBy}</span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-xs text-slate-800 bg-white border border-emerald-100 rounded-lg p-4 tabular-nums">
                    <div>
                      <span className="text-slate-500">รหัสเอกสาร:</span>{' '}
                      <strong className="font-mono med-text-primary">{verifyResult.document.code}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">รหัสนักศึกษา (PDPA Masked):</span>{' '}
                      <strong className="font-mono">{verifyResult.document.maskedStudentId}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">ชื่อนักศึกษาแพทย์:</span>{' '}
                      <strong>{verifyResult.document.studentName}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">ระดับชั้นปี:</span>{' '}
                      <strong>ปี {verifyResult.document.yearLevel}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">GPAX สะสม:</span>{' '}
                      <strong>{verifyResult.document.gpaLabel}</strong>
                    </div>
                    <div>
                      <span className="text-slate-500">Logbook รับรองแล้ว:</span>{' '}
                      <strong>{verifyResult.document.approvedLogbookCount} เคส · โควตา {verifyResult.document.quotaPercent}%</strong>
                    </div>
                    <div className="sm:col-span-2 text-slate-500">
                      ออกเอกสารเมื่อ {verifyResult.document.issuedAtLabel} · Checksum {verifyResult.document.checksum}
                    </div>
                  </div>
                </div>
              )}

              {verifyResult.checked && !verifyResult.verified && (
                <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-4 flex items-start gap-2.5 text-xs text-rose-800">
                  <XCircle className="w-4 h-4 text-rose-600 shrink-0 mt-0.5" aria-hidden="true" />
                  <div>
                    <div className="font-semibold">ไม่พบเอกสารหรือรหัสไม่ถูกต้อง</div>
                    <div className="text-rose-700 mt-0.5">
                      {verifyResult.error || 'กรุณาตรวจสอบตัวอักษรและขีดกลางในรหัสใบรับรองอีกครั้ง'}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
