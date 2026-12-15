import { Fragment, useEffect, useMemo, useState } from 'react';
import QRCode from 'qrcode';
import {
  Check,
  Copy,
  Download,
  FileText,
  Printer,
  QrCode,
  X,
} from 'lucide-react';
import {
  CourseGradingConfig,
  EvaluationFormType,
} from '../types/medicalSchool';
import { FORM_METADATA } from '../data/evaluationFormsSchema';
import {
  buildEvaluationFormQrUrl,
  buildEvaluationFormRefCode,
  exportEvaluationPaperFormPdf,
  extractPaperFormSchema,
  formatThaiIsoDateLabel,
  PaperFormExportMode,
  PaperFormStudentSlot,
} from '../utils/evaluationFormPaperExport';

interface EvaluationPaperFormExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  course: CourseGradingConfig;
  initialFormId: string;
  wardOrUnit?: string;
  evaluatorName?: string;
  rotationStartDate?: string;
  rotationEndDate?: string;
  yearLevel?: string;
  groupName?: string;
  targetStudents?: PaperFormStudentSlot[];
  onNotify?: (msg: string) => void;
}

export function EvaluationPaperFormExportModal({
  isOpen,
  onClose,
  course,
  initialFormId,
  wardOrUnit = '',
  evaluatorName = '',
  rotationStartDate = '',
  rotationEndDate = '',
  yearLevel = '',
  groupName = '',
  targetStudents = [],
  onNotify,
}: EvaluationPaperFormExportModalProps) {
  const availableFormOptions = useMemo(() => {
    const builtInIds: EvaluationFormType[] =
      course.enabledForms && course.enabledForms.length > 0
        ? course.enabledForms
        : ['form_a', 'form_b', 'form_c', 'well_baby', 'form_e'];
    const builtIns = builtInIds.map((id) => ({
      id,
      label: FORM_METADATA[id].shortName,
      isCustom: false,
    }));
    const customs = (course.customForms ?? [])
      .filter((cf) => cf.isActive !== false)
      .map((cf) => ({
        id: cf.id,
        label: `${cf.shortName} (สร้างเอง)`,
        isCustom: true,
      }));
    return [...builtIns, ...customs];
  }, [course]);

  const [selectedFormId, setSelectedFormId] = useState(initialFormId);
  const [exportMode, setExportMode] = useState<PaperFormExportMode>('individual');
  const [selectedStudentId, setSelectedStudentId] = useState<string>('');
  const [includeRubricGuide, setIncludeRubricGuide] = useState<boolean>(true);
  const [qrDataUrl, setQrDataUrl] = useState<string | null>(null);
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState(false);

  useEffect(() => {
    if (!isOpen) return;
    setSelectedFormId(initialFormId);
    setCopiedUrl(false);
  }, [isOpen, initialFormId]);

  const resolvedFormId = useMemo(() => {
    if (availableFormOptions.some((o) => o.id === selectedFormId)) {
      return selectedFormId;
    }
    return availableFormOptions[0]?.id ?? initialFormId;
  }, [availableFormOptions, selectedFormId, initialFormId]);

  const schema = useMemo(
    () => extractPaperFormSchema(course, resolvedFormId),
    [course, resolvedFormId]
  );

  const selectedStudent = useMemo(
    () =>
      selectedStudentId
        ? targetStudents.find((s) => s.studentId === selectedStudentId) ?? null
        : null,
    [selectedStudentId, targetStudents]
  );

  const refCode = useMemo(
    () => buildEvaluationFormRefCode(course.courseCode, resolvedFormId),
    [course.courseCode, resolvedFormId]
  );

  const qrUrl = useMemo(
    () =>
      buildEvaluationFormQrUrl({
        courseCode: course.courseCode,
        formId: resolvedFormId,
        yearLevel: selectedStudent?.yearLevel || yearLevel || undefined,
        group: selectedStudent?.group || groupName || undefined,
        ward: wardOrUnit || undefined,
        studentId: exportMode === 'individual' && selectedStudent ? selectedStudent.studentId : undefined,
      }),
    [course.courseCode, resolvedFormId, selectedStudent, yearLevel, groupName, wardOrUnit, exportMode]
  );

  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    void QRCode.toDataURL(qrUrl, {
      width: 280,
      margin: 1,
      color: { dark: '#032C22', light: '#FFFFFF' },
    })
      .then((url) => {
        if (!cancelled) setQrDataUrl(url);
      })
      .catch(() => {
        if (!cancelled) setQrDataUrl(null);
      });
    return () => {
      cancelled = true;
    };
  }, [isOpen, qrUrl]);

  if (!isOpen) return null;

  const groupedSections = (() => {
    const groups: { sectionTitle: string; rows: typeof schema.rows }[] = [];
    schema.rows.forEach((row) => {
      const title = row.section || 'หัวข้อการประเมิน';
      const existing = groups[groups.length - 1];
      if (existing && existing.sectionTitle === title) {
        existing.rows.push(row);
      } else {
        groups.push({ sectionTitle: title, rows: [row] });
      }
    });
    return groups;
  })();

  const handleDownloadPdf = async () => {
    setIsExportingPdf(true);
    try {
      await exportEvaluationPaperFormPdf({
        schema,
        mode: exportMode,
        qrUrl,
        refCode,
        wardOrUnit,
        evaluatorName,
        rotationStartDate,
        rotationEndDate,
        yearLevel,
        groupName,
        selectedStudent,
        groupStudents: targetStudents,
        includeRubricGuide,
      });
      onNotify?.(`ส่งออกแบบฟอร์มกระดาษ ${schema.shortName} พร้อม QR Code เป็น PDF เรียบร้อยแล้ว`);
    } finally {
      setIsExportingPdf(false);
    }
  };

  const handleDownloadQrPng = () => {
    if (!qrDataUrl) return;
    const link = document.createElement('a');
    link.href = qrDataUrl;
    link.download = `QR_${refCode}.png`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    onNotify?.(`ดาวน์โหลดรูป QR Code (${refCode}) เรียบร้อยแล้ว`);
  };

  const handleCopyUrl = async () => {
    try {
      await navigator.clipboard.writeText(qrUrl);
      setCopiedUrl(true);
      onNotify?.('คัดลอกลิงก์เปิดแบบประเมินสำหรับ QR Code แล้ว');
      setTimeout(() => setCopiedUrl(false), 2000);
    } catch {
      onNotify?.('ไม่สามารถคัดลอกลิงก์อัตโนมัติได้');
    }
  };

  const wardText =
    wardOrUnit && wardOrUnit !== '__custom__'
      ? wardOrUnit
      : '................................................';
  const dateRangeText =
    rotationStartDate && rotationEndDate
      ? `${formatThaiIsoDateLabel(rotationStartDate)} – ${formatThaiIsoDateLabel(rotationEndDate)}`
      : '........ / ........ / ........ ถึง ........ / ........ / ........';

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center luxe-modal-backdrop p-3 sm:p-5 print:static print:bg-white print:p-0"
      role="dialog"
      aria-modal="true"
      aria-label="ส่งออกแบบฟอร์มประเมินกระดาษพร้อม QR Code"
    >
      <div className="bg-slate-100 border med-border-soft rounded-xl w-full max-w-5xl max-h-[94vh] flex flex-col shadow-2xl overflow-hidden print:border-0 print:shadow-none print:max-h-none print:bg-white">
        {/* Top Control Toolbar */}
        <div className="px-5 py-3.5 bg-white border-b med-soft-divider space-y-3 print:hidden">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-base font-semibold med-text-deep truncate">
                ส่งออกแบบฟอร์มประเมินกระดาษพร้อม QR Code ({course.courseCode})
              </h2>
              <p className="text-xs text-slate-500">
                ใช้สำหรับประเมินบนหอผู้ป่วยกรณีไม่สามารถทำแบบประเมินออนไลน์ได้ และสแกน QR เพื่อย้อนกลับมาลงคะแนนในระบบ
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                disabled={isExportingPdf}
                onClick={() => void handleDownloadPdf()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium med-btn-primary disabled:opacity-60 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
              >
                <FileText className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{isExportingPdf ? 'กำลังสร้าง PDF...' : 'ดาวน์โหลด PDF (.pdf)'}</span>
              </button>

              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
              >
                <Printer className="w-3.5 h-3.5" aria-hidden="true" />
                <span>พิมพ์ A4</span>
              </button>

              <button
                type="button"
                disabled={!qrDataUrl}
                onClick={handleDownloadQrPng}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 disabled:opacity-50 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
              >
                <Download className="w-3.5 h-3.5" aria-hidden="true" />
                <span>โหลดเฉพาะ QR (.png)</span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopyUrl()}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium med-text-deep bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer whitespace-nowrap shrink-0"
              >
                {copiedUrl ? (
                  <Check className="w-3.5 h-3.5 text-emerald-700" aria-hidden="true" />
                ) : (
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{copiedUrl ? 'คัดลอกแล้ว' : 'คัดลอกลิงก์ฟอร์ม'}</span>
              </button>

              <button
                type="button"
                onClick={onClose}
                className="w-8 h-8 inline-flex items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 cursor-pointer"
                aria-label="ปิดหน้าต่างส่งออกแบบฟอร์ม"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Options Row */}
          <div className="flex flex-wrap items-center gap-3 pt-2 border-t border-slate-200 text-xs">
            <div className="flex items-center gap-2">
              <label htmlFor="paper-form-select" className="text-slate-600 font-medium whitespace-nowrap">
                แบบประเมิน:
              </label>
              <select
                id="paper-form-select"
                value={resolvedFormId}
                onChange={(e) => setSelectedFormId(e.target.value)}
                className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs font-medium text-slate-800"
              >
                {availableFormOptions.map((opt) => (
                  <option key={opt.id} value={opt.id}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>

            <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg">
              <button
                type="button"
                onClick={() => setExportMode('individual')}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  exportMode === 'individual'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                แบบประเมินรายบุคคล (1 คน/ใบ)
              </button>
              <button
                type="button"
                onClick={() => setExportMode('group_matrix')}
                className={`px-3 py-1 rounded-md text-xs font-medium transition-colors cursor-pointer whitespace-nowrap ${
                  exportMode === 'group_matrix'
                    ? 'bg-white text-slate-900 shadow-sm'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                ตารางลงคะแนนทั้งกลุ่ม (แนวนอน)
              </button>
            </div>

            {exportMode === 'individual' && targetStudents.length > 0 && (
              <div className="flex items-center gap-2">
                <label htmlFor="paper-student-prefill" className="text-slate-600 font-medium whitespace-nowrap">
                  ชื่อนักศึกษา:
                </label>
                <select
                  id="paper-student-prefill"
                  value={selectedStudentId}
                  onChange={(e) => setSelectedStudentId(e.target.value)}
                  className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-800"
                >
                  <option value="">ใบเปล่า (กรอกชื่อภายหลัง / ถ่ายเอกสาร)</option>
                  {targetStudents.map((st) => (
                    <option key={st.studentId} value={st.studentId}>
                      {st.studentId} · {st.studentName}
                    </option>
                  ))}
                </select>
              </div>
            )}

            {exportMode === 'individual' && schema.scoringKind === 'rubric_4level' && (
              <label className="inline-flex items-center gap-1.5 text-slate-700 cursor-pointer ml-auto">
                <input
                  type="checkbox"
                  checked={includeRubricGuide}
                  onChange={(e) => setIncludeRubricGuide(e.target.checked)}
                  className="w-3.5 h-3.5 med-accent-input"
                />
                <span>แนบคำอธิบายเกณฑ์ Rubric ท้ายฟอร์ม</span>
              </label>
            )}
          </div>
        </div>

        {/* Printable A4 Sheet Preview */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-8 print:overflow-visible print:p-0">
          <div
            className={`official-report-printable bg-white border border-slate-200 shadow-sm mx-auto p-6 sm:p-9 space-y-5 text-slate-900 print:border-0 print:shadow-none print:max-w-none print:p-0 ${
              exportMode === 'group_matrix' ? 'max-w-[1060px]' : 'max-w-[860px]'
            }`}
          >
            {/* Top Institutional Accent Bar + Header with Embedded QR Code */}
            <div className="border-t-4 border-[#032C22] pt-4 pb-4 border-b border-slate-300 flex flex-col sm:flex-row sm:items-start justify-between gap-5">
              <div className="space-y-1.5 min-w-0 flex-1">
                <div className="text-xs font-semibold text-[#006B52]">
                  ศูนย์แพทยศาสตรศึกษาชั้นคลินิก โรงพยาบาลสุรินทร์ · โครงการผลิตแพทย์เพิ่มเพื่อชาวชนบท (CPIRD)
                </div>
                <h3 className="text-lg sm:text-xl font-bold text-slate-900 leading-snug">
                  {schema.fullName}
                </h3>
                <div className="text-xs text-slate-600 flex flex-wrap items-center gap-x-2 gap-y-1">
                  <span className="font-semibold text-slate-800">
                    รายวิชา {schema.courseCode} · {schema.courseName}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{schema.rows.length} หัวข้อ</span>
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">คะแนนเต็ม {schema.totalMaxScore}</span>
                </div>
                <div className="text-xs text-slate-600">{schema.ratingScaleSummary}</div>
              </div>

              {/* QR Code Verification / Online Entry Box */}
              <div className="shrink-0 w-40 border border-slate-300 rounded-lg bg-slate-50/70 p-2.5 text-center space-y-1 self-start">
                {qrDataUrl ? (
                  <img
                    src={qrDataUrl}
                    alt={`QR Code สำหรับ ${schema.shortName}`}
                    className="w-28 h-28 mx-auto block border border-slate-200 bg-white p-1 rounded"
                  />
                ) : (
                  <div className="w-28 h-28 mx-auto flex items-center justify-center bg-white border border-slate-200 rounded text-slate-400">
                    <QrCode className="w-8 h-8" aria-hidden="true" />
                  </div>
                )}
                <div className="text-[10px] font-mono font-bold text-[#032C22] tracking-tight tabular-nums">
                  {refCode}
                </div>
                <div className="text-[10px] text-slate-600 leading-tight">
                  สแกน QR เพื่อเปิดฟอร์มออนไลน์ หรือกรอกคะแนนย้อนหลัง
                </div>
              </div>
            </div>

            {/* Metadata Fill-in Grid */}
            <div className="bg-slate-50/70 border border-slate-200 rounded-lg p-3.5 grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-2 text-xs text-slate-800">
              {exportMode === 'individual' ? (
                <>
                  <div>
                    <span className="font-semibold">ชื่อ-สกุล นศพ.: </span>
                    <span className="font-medium">
                      {selectedStudent?.studentName ?? '..............................................................'}
                    </span>
                  </div>
                  <div className="tabular-nums">
                    <span className="font-semibold">รหัส นศพ.: </span>
                    <span className="font-mono">
                      {selectedStudent?.studentId ?? '........................'}
                    </span>
                    <span className="text-slate-600 ml-2">
                      ({selectedStudent
                        ? `ปีที่ ${selectedStudent.yearLevel ?? yearLevel ?? '-'} · ${selectedStudent.group ?? groupName ?? '-'}`
                        : `ปีที่ ${yearLevel || '....'} · ${groupName || 'กลุ่ม ........'}`})
                    </span>
                  </div>
                  <div>
                    <span className="font-semibold">Ward / คลินิก: </span>
                    <span>{wardText}</span>
                  </div>
                  <div className="tabular-nums">
                    <span className="font-semibold">ช่วงวันที่ปฏิบัติงาน: </span>
                    <span>{dateRangeText}</span>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="font-semibold">อาจารย์ผู้ประเมิน: </span>
                    <span>{evaluatorName?.trim() || '...................................................................'}</span>
                  </div>
                </>
              ) : (
                <>
                  <div>
                    <span className="font-semibold">ชั้นปี / กลุ่ม: </span>
                    <span>
                      ชั้นปีที่ {yearLevel || '-'} · {groupName || '-'} ({targetStudents.length} คน)
                    </span>
                  </div>
                  <div className="tabular-nums">
                    <span className="font-semibold">ช่วงวันที่ปฏิบัติงาน: </span>
                    <span>{dateRangeText}</span>
                  </div>
                  <div>
                    <span className="font-semibold">Ward / คลินิก: </span>
                    <span>{wardText}</span>
                  </div>
                  <div>
                    <span className="font-semibold">อาจารย์ผู้ประเมิน: </span>
                    <span>{evaluatorName?.trim() || '....................................................'}</span>
                  </div>
                </>
              )}
            </div>

            {/* Paper Form Body */}
            {schema.rows.length === 0 ? (
              <div className="p-6 border border-slate-200 rounded-lg text-center text-xs text-slate-500">
                ยังไม่มีหัวข้อประเมินที่เปิดใช้งานในแบบฟอร์มนี้ กรุณาเปิดใช้งานหัวข้อในเมนูตั้งค่าแบบประเมิน
              </div>
            ) : exportMode === 'individual' ? (
              <div className="space-y-4">
                <table className="w-full border-collapse text-xs border border-slate-300">
                  <thead>
                    <tr className="bg-[#032C22] text-white">
                      <th className="py-2.5 px-3 text-left font-semibold border border-slate-300">
                        หัวข้อ / สมรรถนะที่ประเมิน
                      </th>
                      <th className="py-2.5 px-3 text-left font-semibold border border-slate-300 w-[340px]">
                        {schema.scoringKind === 'rubric_4level'
                          ? 'ผลการประเมิน (ทำเครื่องหมาย ✓)'
                          : 'คะแนนที่ได้ / คะแนนเต็ม'}
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {groupedSections.map((sec) => (
                      <Fragment key={`sec-grp-${sec.sectionTitle}`}>
                        <tr className="bg-slate-100">
                          <td
                            colSpan={2}
                            className="py-2 px-3 font-semibold text-[#032C22] border border-slate-300"
                          >
                            {sec.sectionTitle}
                          </td>
                        </tr>
                        {sec.rows.map((row) => (
                          <tr key={row.id} className="bg-white">
                            <td className="py-2.5 px-3 border border-slate-300 align-top">
                              <div className="font-medium text-slate-900">{row.label}</div>
                              {row.sublabel && (
                                <div className="text-[11px] text-slate-500 mt-0.5">{row.sublabel}</div>
                              )}
                            </td>
                            <td className="py-2.5 px-3 border border-slate-300 align-middle">
                              {row.isPassFailGate ? (
                                <div className="flex items-center gap-6 text-slate-800">
                                  <span className="inline-flex items-center gap-1.5">
                                    <span className="inline-block w-3.5 h-3.5 border border-slate-600 bg-white" />
                                    ผ่าน (Pass)
                                  </span>
                                  <span className="inline-flex items-center gap-1.5">
                                    <span className="inline-block w-3.5 h-3.5 border border-slate-600 bg-white" />
                                    ไม่ผ่าน (Fail)
                                  </span>
                                </div>
                              ) : schema.scoringKind === 'rubric_4level' ? (
                                <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 text-slate-800 tabular-nums">
                                  {['O (10)', 'VS (8)', 'S (6)', 'U (4)'].map((lbl) => (
                                    <span key={lbl} className="inline-flex items-center gap-1">
                                      <span className="inline-block w-3.5 h-3.5 border border-slate-600 bg-white" />
                                      <span>{lbl}</span>
                                    </span>
                                  ))}
                                  {row.allowNa && (
                                    <span className="inline-flex items-center gap-1 text-slate-600">
                                      <span className="inline-block w-3.5 h-3.5 border border-slate-500 bg-white" />
                                      <span>N/A</span>
                                    </span>
                                  )}
                                </div>
                              ) : (
                                <div className="flex items-center gap-2 font-mono tabular-nums text-slate-700">
                                  <span className="inline-block w-24 border-b border-slate-500 h-4" />
                                  <span className="font-semibold">/ {row.maxScore}</span>
                                </div>
                              )}
                            </td>
                          </tr>
                        ))}
                      </Fragment>
                    ))}
                  </tbody>
                </table>

                {/* Overall / Gate Summary Box */}
                <div className="border border-slate-300 rounded-lg bg-slate-50/70 p-3.5 text-xs space-y-2">
                  {schema.hasOverallRating ? (
                    <>
                      <div className="flex flex-wrap items-center gap-4">
                        <span className="font-semibold text-slate-900">
                          ผลการประเมินภาพรวม (Overall):
                        </span>
                        {schema.overallChoices.map((ch) => (
                          <span key={ch} className="inline-flex items-center gap-1.5">
                            <span className="inline-block w-3.5 h-3.5 border border-slate-600 bg-white" />
                            <span>{ch}</span>
                          </span>
                        ))}
                      </div>
                      {schema.hasLeaveAbsent ? (
                        <div className="text-slate-700 pt-1">
                          จำนวนวันลา: ____________ วัน &nbsp;&nbsp;&nbsp; ขาดปฏิบัติงานโดยไม่แจ้ง: ____________ วัน
                        </div>
                      ) : (
                        <div className="text-slate-700 pt-1 tabular-nums">
                          คะแนนรวมที่ได้: ____________ / {schema.totalMaxScore} คะแนน
                        </div>
                      )}
                    </>
                  ) : schema.hasMisconductGate ? (
                    <div className="space-y-2">
                      <div className="font-semibold text-slate-900 tabular-nums">
                        คะแนนรวมที่ได้: ____________ / {schema.totalMaxScore} คะแนน
                      </div>
                      <div className="flex items-center gap-2 text-slate-800">
                        <span className="inline-block w-3.5 h-3.5 border border-slate-600 bg-white shrink-0" />
                        <span>พบพฤติกรรมผิดวินัยร้ายแรง / ขาดจริยธรรมวิชาชีพ (ปรับตกเกณฑ์เจตคติ)</span>
                      </div>
                    </div>
                  ) : (
                    <div className="font-semibold text-slate-900 tabular-nums">
                      คะแนนรวมสุทธิ: ____________ / {schema.totalMaxScore} คะแนน &nbsp;&nbsp;&nbsp; (คิดเป็นร้อยละ ____________ %)
                    </div>
                  )}
                </div>

                {/* Feedback & Signature */}
                <div className="space-y-4 pt-1 text-xs">
                  <div className="space-y-3">
                    <div className="font-semibold text-slate-900">
                      ข้อเสนอแนะและจุดที่ควรพัฒนาเพิ่มเติม (Feedback):
                    </div>
                    <div className="border-b border-slate-400 h-5" />
                    <div className="border-b border-slate-400 h-5" />
                    <div className="border-b border-slate-400 h-5" />
                  </div>

                  <div className="pt-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-slate-800">
                    <div>
                      ลงชื่อ ............................................................ อาจารย์ผู้ประเมิน
                    </div>
                    <div>วันที่ประเมิน ........ / ........ / ........</div>
                  </div>
                </div>

                {/* Optional Rubric Appendix */}
                {includeRubricGuide && schema.scoringKind === 'rubric_4level' && (
                  <div className="pt-4 border-t border-slate-300 space-y-2 text-[11px] text-slate-700">
                    <div className="font-bold text-[#032C22] text-xs">
                      ภาคผนวก: คำอธิบายเกณฑ์การให้คะแนนแต่ละด้าน (Rubric Criteria)
                    </div>
                    <div className="space-y-1.5">
                      {schema.rows
                        .filter((r) => r.rubricOptions && r.rubricOptions.length > 0)
                        .map((r) => (
                          <div key={`rub-${r.id}`} className="leading-relaxed">
                            <span className="font-semibold text-slate-900">{r.label}: </span>
                            <span>
                              {(r.rubricOptions ?? [])
                                .map((op) => `${op.label} = ${op.description}`)
                                .join(' · ')}
                            </span>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            ) : (
              /* Group Matrix Paper Table */
              <div className="space-y-4">
                <div className="overflow-x-auto print:overflow-visible">
                  <table className="w-full border-collapse text-[11px] border border-slate-300">
                    <thead>
                      <tr className="bg-[#032C22] text-white">
                        <th className="py-2 px-2 border border-slate-300 text-center w-8">#</th>
                        <th className="py-2 px-2.5 border border-slate-300 text-left min-w-[170px]">
                          รหัส / ชื่อ-สกุล นศพ.
                        </th>
                        {schema.rows.map((row) => (
                          <th
                            key={`col-${row.id}`}
                            className="py-1.5 px-1.5 border border-slate-300 text-center font-mono tabular-nums min-w-[44px]"
                          >
                            <div>ข้อ {row.index}</div>
                            <div className="text-[9px] font-normal text-white/80">
                              {row.isPassFailGate ? 'P/F' : `(${row.maxScore})`}
                            </div>
                          </th>
                        ))}
                        <th className="py-2 px-2 border border-slate-300 text-center font-mono tabular-nums min-w-[58px]">
                          รวม ({schema.totalMaxScore})
                        </th>
                        <th className="py-2 px-2.5 border border-slate-300 text-left min-w-[120px]">
                          ข้อเสนอแนะ
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {(targetStudents.length > 0
                        ? targetStudents
                        : Array.from({ length: 8 }, (_, idx) => ({
                            studentId: '',
                            studentName: `..................................................`,
                            group: `${idx + 1}`,
                          }))
                      ).map((st, idx) => (
                        <tr key={st.studentId || `blank-${idx}`} className="bg-white">
                          <td className="py-2.5 px-2 border border-slate-300 text-center font-mono tabular-nums text-slate-600">
                            {idx + 1}
                          </td>
                          <td className="py-2.5 px-2.5 border border-slate-300 text-slate-900">
                            {st.studentId ? (
                              <>
                                <span className="font-mono text-[10px] text-slate-500 mr-1.5">
                                  {st.studentId}
                                </span>
                                <span className="font-medium">{st.studentName}</span>
                              </>
                            ) : (
                              st.studentName
                            )}
                          </td>
                          {schema.rows.map((row) => (
                            <td key={`cell-${idx}-${row.id}`} className="py-2.5 px-1.5 border border-slate-300" />
                          ))}
                          <td className="py-2.5 px-2 border border-slate-300" />
                          <td className="py-2.5 px-2 border border-slate-300" />
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Column Topic Key */}
                <div className="border-t border-slate-200 pt-3 space-y-1.5">
                  <div className="text-xs font-semibold text-[#032C22]">
                    คำอธิบายหัวข้อประเมินตามหมายเลขคอลัมน์
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-[11px] text-slate-700">
                    {schema.rows.map((row) => (
                      <div key={`key-${row.id}`}>
                        <span className="font-mono font-semibold text-slate-900">ข้อ {row.index}:</span>{' '}
                        <span>{row.label}</span>{' '}
                        <span className="text-slate-500">({row.maxScoreLabel})</span>
                      </div>
                    ))}
                  </div>
                </div>

                <div className="pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-4 text-xs text-slate-800">
                  <div>
                    ลงชื่อ ............................................................ อาจารย์ผู้ประเมิน
                  </div>
                  <div>วันที่ประเมิน ........ / ........ / ........</div>
                </div>
              </div>
            )}

            {/* Footer */}
            <div className="pt-3 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[10px] text-slate-500">
              <span>
                แบบฟอร์มกระดาษสำรอง (Offline Paper Fallback) · รหัสอ้างอิง {refCode}
              </span>
              <span className="font-mono">
                สแกน QR มุมขวาบนเพื่อเปิดกรอกคะแนนออนไลน์ในรายวิชา {schema.courseCode}
              </span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
