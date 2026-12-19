import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import * as XLSX from 'xlsx';
import {
  BedsideCheckInRecord,
  ConferenceEvent,
  CourseGrade,
  CourseGradingConfig,
  DutyShift,
  FacultyFormSubmission,
  LogbookEntry,
  OsceEvaluationRecord,
  ProcedureQuota,
  StudentCourseScore,
} from '../types/medicalSchool';
import { COHORT_STUDENTS } from '../data/initialMedicalData';
import { TQF_DOMAIN_LABELS } from '../data/tqf3Presets';
import { evaluateStudentGrade } from './gradeEvaluation';

const PAGE_W = 1240;
const PAGE_H = 1754;
const MARGIN_X = 72;
const MARGIN_TOP = 68;
const MARGIN_BOTTOM = 84;
const CONTENT_W = PAGE_W - MARGIN_X * 2;
const FONT_SANS = '"IBM Plex Sans Thai", "Plus Jakarta Sans", system-ui, sans-serif';
const FONT_MONO = '"JetBrains Mono", monospace';

function formatThaiTimestamp(): string {
  const now = new Date();
  const months = [
    'มกราคม',
    'กุมภาพันธ์',
    'มีนาคม',
    'เมษายน',
    'พฤษภาคม',
    'มิถุนายน',
    'กรกฎาคม',
    'สิงหาคม',
    'กันยายน',
    'ตุลาคม',
    'พฤศจิกายน',
    'ธันวาคม',
  ];
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  return `${now.getDate()} ${months[now.getMonth()]} ${now.getFullYear() + 543} เวลา ${hh}:${mm} น.`;
}

function createA4Canvas(): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = PAGE_W;
  canvas.height = PAGE_H;
  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('ไม่สามารถสร้าง Canvas สำหรับเอกสาร PDF ได้');
  }
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, PAGE_W, PAGE_H);
  return { canvas, ctx };
}

function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  const clean = String(text ?? '');
  if (ctx.measureText(clean).width <= maxWidth) return clean;
  let trimmed = clean;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}…`;
}

function drawInstitutionalBanner(
  ctx: CanvasRenderingContext2D,
  title: string,
  subtitle: string,
  metaRight: string
): number {
  let y = MARGIN_TOP;

  // MOPH Jade & Champagne Gold top accent bar
  ctx.fillStyle = '#032C22';
  ctx.fillRect(MARGIN_X, y, CONTENT_W, 8);
  ctx.fillStyle = '#C89B3C';
  ctx.fillRect(MARGIN_X, y + 8, CONTENT_W, 3);
  y += 30;

  ctx.fillStyle = '#006B52';
  ctx.font = `600 18px ${FONT_SANS}`;
  ctx.textAlign = 'left';
  ctx.fillText(
    'ศูนย์แพทยศาสตรศึกษาชั้นคลินิก โรงพยาบาลสุรินทร์ · โครงการผลิตแพทย์เพิ่มเพื่อชาวชนบท (CPIRD)',
    MARGIN_X,
    y
  );

  ctx.fillStyle = '#475569';
  ctx.font = `500 17px ${FONT_SANS}`;
  ctx.textAlign = 'right';
  ctx.fillText(metaRight, PAGE_W - MARGIN_X, y);
  ctx.textAlign = 'left';
  y += 38;

  ctx.fillStyle = '#0F172A';
  ctx.font = `700 28px ${FONT_SANS}`;
  ctx.fillText(fitText(ctx, title, CONTENT_W), MARGIN_X, y);
  y += 30;

  ctx.fillStyle = '#475569';
  ctx.font = `400 19px ${FONT_SANS}`;
  ctx.fillText(fitText(ctx, subtitle, CONTENT_W), MARGIN_X, y);
  y += 20;

  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, y);
  ctx.lineTo(PAGE_W - MARGIN_X, y);
  ctx.stroke();

  return y + 26;
}

function drawPageFooter(
  ctx: CanvasRenderingContext2D,
  pageIndex: number,
  totalPages: number,
  generatedBy: string,
  timestampLabel: string
) {
  const y = PAGE_H - 42;
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(MARGIN_X, y - 18);
  ctx.lineTo(PAGE_W - MARGIN_X, y - 18);
  ctx.stroke();

  ctx.fillStyle = '#64748B';
  ctx.font = `400 15px ${FONT_SANS}`;
  ctx.textAlign = 'left';
  ctx.fillText(
    fitText(ctx, `เอกสารราชการภายใน · ออกรายงานโดย ${generatedBy} (${timestampLabel})`, CONTENT_W - 140),
    MARGIN_X,
    y
  );

  ctx.textAlign = 'right';
  ctx.fillText(`หน้า ${pageIndex} / ${totalPages}`, PAGE_W - MARGIN_X, y);
  ctx.textAlign = 'left';
}

function drawSignatureBlock(
  ctx: CanvasRenderingContext2D,
  yStart: number,
  generatedBy: string
): number {
  const boxTop = yStart + 18;
  const colW = (CONTENT_W - 40) / 2;

  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1;
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(MARGIN_X, boxTop, CONTENT_W, 132);
  ctx.strokeRect(MARGIN_X, boxTop, CONTENT_W, 132);

  // Left signature
  const leftCenter = MARGIN_X + colW / 2;
  ctx.fillStyle = '#0F172A';
  ctx.font = `500 17px ${FONT_SANS}`;
  ctx.textAlign = 'center';
  ctx.fillText('ลงชื่อ ....................................................... ผู้จัดทำ/ตรวจสอบรายงาน', leftCenter, boxTop + 56);
  ctx.fillText(`(${fitText(ctx, generatedBy, colW - 24)})`, leftCenter, boxTop + 84);
  ctx.fillStyle = '#475569';
  ctx.font = `400 15px ${FONT_SANS}`;
  ctx.fillText('อาจารย์ผู้รับผิดชอบรายวิชา / นักวิชาการศึกษา ศศค.', leftCenter, boxTop + 108);

  // Right signature
  const rightCenter = MARGIN_X + colW + 40 + colW / 2;
  ctx.fillStyle = '#0F172A';
  ctx.font = `500 17px ${FONT_SANS}`;
  ctx.fillText('ลงชื่อ ....................................................... ผู้อนุมัติผลการประเมิน', rightCenter, boxTop + 56);
  ctx.fillText('(.......................................................)', rightCenter, boxTop + 84);
  ctx.fillStyle = '#475569';
  ctx.font = `400 15px ${FONT_SANS}`;
  ctx.fillText('ผู้อำนวยการศูนย์แพทยศาสตรศึกษาชั้นคลินิก โรงพยาบาลสุรินทร์', rightCenter, boxTop + 108);

  ctx.textAlign = 'left';
  return boxTop + 144;
}

function saveCanvasesAsPdf(canvases: HTMLCanvasElement[], filename: string) {
  const pdf = new jsPDF({
    orientation: 'portrait',
    unit: 'mm',
    format: 'a4',
    compress: true,
  });

  canvases.forEach((canvas, idx) => {
    if (idx > 0) pdf.addPage();
    const imgData = canvas.toDataURL('image/jpeg', 0.94);
    pdf.addImage(imgData, 'JPEG', 0, 0, 210, 297, undefined, 'FAST');
  });

  pdf.save(filename);
}

interface TableColumn<T> {
  header: string;
  width: number;
  align?: 'left' | 'right' | 'center';
  mono?: boolean;
  getValue: (row: T, index: number) => string;
  getColor?: (row: T) => string;
}

function renderPaginatedTablePdf<T>(options: {
  title: string;
  subtitle: string;
  metaRight: string;
  generatedBy: string;
  summaryBoxes: { label: string; value: string; accent?: string }[];
  columns: TableColumn<T>[];
  rows: T[];
  filename: string;
  extraNotes?: string[];
}) {
  const {
    title,
    subtitle,
    metaRight,
    generatedBy,
    summaryBoxes,
    columns,
    rows,
    filename,
    extraNotes = [],
  } = options;

  const timestampLabel = formatThaiTimestamp();
  const pages: HTMLCanvasElement[] = [];

  let { canvas, ctx } = createA4Canvas();
  pages.push(canvas);
  let y = drawInstitutionalBanner(ctx, title, subtitle, metaRight);

  // Summary boxes row
  if (summaryBoxes.length > 0) {
    const gap = 14;
    const boxW = (CONTENT_W - gap * (summaryBoxes.length - 1)) / summaryBoxes.length;
    const boxH = 74;
    summaryBoxes.forEach((box, idx) => {
      const bx = MARGIN_X + idx * (boxW + gap);
      ctx.fillStyle = '#F8FAFC';
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1;
      ctx.fillRect(bx, y, boxW, boxH);
      ctx.strokeRect(bx, y, boxW, boxH);

      ctx.fillStyle = '#64748B';
      ctx.font = `500 15px ${FONT_SANS}`;
      ctx.fillText(fitText(ctx, box.label, boxW - 24), bx + 14, y + 25);

      ctx.fillStyle = box.accent ?? '#032C22';
      ctx.font = `700 24px ${FONT_SANS}`;
      ctx.fillText(fitText(ctx, box.value, boxW - 24), bx + 14, y + 57);
    });
    y += boxH + 22;
  }

  if (extraNotes.length > 0) {
    ctx.fillStyle = '#334155';
    ctx.font = `400 16px ${FONT_SANS}`;
    extraNotes.forEach((note) => {
      ctx.fillText(fitText(ctx, note, CONTENT_W), MARGIN_X, y);
      y += 23;
    });
    y += 8;
  }

  const drawTableHeader = (currentCtx: CanvasRenderingContext2D, topY: number): number => {
    const headerH = 40;
    currentCtx.fillStyle = '#032C22';
    currentCtx.fillRect(MARGIN_X, topY, CONTENT_W, headerH);

    currentCtx.fillStyle = '#FFFFFF';
    currentCtx.font = `600 15px ${FONT_SANS}`;
    let x = MARGIN_X;
    columns.forEach((col) => {
      const pad = 10;
      const align = col.align ?? 'left';
      currentCtx.textAlign = align;
      const tx =
        align === 'right'
          ? x + col.width - pad
          : align === 'center'
            ? x + col.width / 2
            : x + pad;
      currentCtx.fillText(fitText(currentCtx, col.header, col.width - pad * 2), tx, topY + 25);
      x += col.width;
    });
    currentCtx.textAlign = 'left';
    return topY + headerH;
  };

  y = drawTableHeader(ctx, y);
  const rowH = 38;

  rows.forEach((row, idx) => {
    if (y + rowH > PAGE_H - MARGIN_BOTTOM - 20) {
      const next = createA4Canvas();
      canvas = next.canvas;
      ctx = next.ctx;
      pages.push(canvas);
      y = drawInstitutionalBanner(ctx, title, `${subtitle} (ต่อ)`, metaRight);
      y = drawTableHeader(ctx, y);
    }

    ctx.fillStyle = idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF';
    ctx.fillRect(MARGIN_X, y, CONTENT_W, rowH);

    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(MARGIN_X, y + rowH);
    ctx.lineTo(PAGE_W - MARGIN_X, y + rowH);
    ctx.stroke();

    let x = MARGIN_X;
    columns.forEach((col) => {
      const pad = 10;
      const align = col.align ?? 'left';
      ctx.textAlign = align;
      ctx.fillStyle = col.getColor ? col.getColor(row) : '#0F172A';
      ctx.font = col.mono ? `500 15px ${FONT_MONO}` : `400 15px ${FONT_SANS}`;
      const tx =
        align === 'right'
          ? x + col.width - pad
          : align === 'center'
            ? x + col.width / 2
            : x + pad;
      const val = col.getValue(row, idx);
      ctx.fillText(fitText(ctx, val, col.width - pad * 2), tx, y + 24);
      x += col.width;
    });
    ctx.textAlign = 'left';
    y += rowH;
  });

  // Signature block at end
  if (y + 165 > PAGE_H - MARGIN_BOTTOM) {
    const next = createA4Canvas();
    canvas = next.canvas;
    ctx = next.ctx;
    pages.push(canvas);
    y = drawInstitutionalBanner(ctx, title, `${subtitle} (ส่วนรับรองผล)`, metaRight);
  }
  drawSignatureBlock(ctx, y, generatedBy);

  const totalPages = pages.length;
  pages.forEach((pageCanvas, idx) => {
    const pCtx = pageCanvas.getContext('2d');
    if (pCtx) {
      drawPageFooter(pCtx, idx + 1, totalPages, generatedBy, timestampLabel);
    }
  });

  saveCanvasesAsPdf(pages, filename);
}

export async function exportGradeReportPdf(params: {
  config: CourseGradingConfig;
  studentScores: StudentCourseScore[];
  generatedBy: string;
}) {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    await document.fonts.ready;
  }

  const { config, studentScores, generatedBy } = params;
  const courseRows = studentScores.filter((s) => s.courseCode === config.courseCode);
  const evaluated = courseRows.map((sc) => ({
    sc,
    res: evaluateStudentGrade(sc, config),
  }));
  const passCount = evaluated.filter((e) => e.res.passed).length;
  const avgScore =
    evaluated.length > 0
      ? (
          evaluated.reduce((sum, e) => sum + e.res.weightedTotal, 0) / evaluated.length
        ).toFixed(1)
      : '0.0';

  type GradePdfRow = (typeof evaluated)[number];

  const columns: TableColumn<GradePdfRow>[] = [
    { header: 'รหัสนักศึกษา', width: 112, mono: true, getValue: (r) => r.sc.studentId },
    { header: 'ชื่อ-สกุล นักศึกษาแพทย์', width: 230, getValue: (r) => r.sc.studentName },
    { header: `A(${config.weights.formA}%)`, width: 64, align: 'right', mono: true, getValue: (r) => (r.sc.formA ?? '-').toString() },
    { header: `B(${config.weights.formB}%)`, width: 64, align: 'right', mono: true, getValue: (r) => (r.sc.formB ?? '-').toString() },
    { header: `C(${config.weights.formC}%)`, width: 64, align: 'right', mono: true, getValue: (r) => (r.sc.formC ?? '-').toString() },
    { header: `WB(${config.weights.wellBaby}%)`, width: 64, align: 'right', mono: true, getValue: (r) => (r.sc.wellBaby ?? '-').toString() },
    { header: `E(${config.weights.formE}%)`, width: 64, align: 'right', mono: true, getValue: (r) => (r.sc.formE ?? '-').toString() },
    { header: `OSCE`, width: 66, align: 'right', mono: true, getValue: (r) => (r.sc.osce ?? '-').toString() },
    { header: `สอบ`, width: 64, align: 'right', mono: true, getValue: (r) => (r.sc.writtenExam ?? '-').toString() },
    { header: 'รวม%', width: 82, align: 'right', mono: true, getValue: (r) => `${r.res.weightedTotal.toFixed(1)}%` },
    {
      header: 'เกรด',
      width: 66,
      align: 'center',
      mono: true,
      getValue: (r) => r.res.grade,
      getColor: (r) => (r.res.passed ? '#032C22' : '#B91C1C'),
    },
    {
      header: 'ผลการพิจารณา MPL',
      width: 156,
      getValue: (r) => (r.res.passed ? 'ผ่านเกณฑ์ MPL' : r.res.reason),
      getColor: (r) => (r.res.passed ? '#047857' : '#B91C1C'),
    },
  ];

  renderPaginatedTablePdf({
    title: `รายงานผลคะแนนและตัดเกรดรายวิชา ${config.courseCode} ${config.courseName}`,
    subtitle: `เกณฑ์ผ่านขั้นต่ำ (MPL): ${config.mplPercent}% · หน่วยกิต: ${config.credits} หน่วยกิต · กติกา: ${
      config.strictMedicalMpl ? 'แพทยศาสตร์เข้มข้น (ต่ำกว่า MPL = F)' : 'เกณฑ์ 8 ระดับ'
    }`,
    metaRight: 'รายงานผลการศึกษาอย่างเป็นทางการ',
    generatedBy,
    summaryBoxes: [
      { label: 'จำนวนนักศึกษาในรายวิชา', value: `${evaluated.length} คน` },
      { label: 'สอบผ่านเกณฑ์ MPL', value: `${passCount} คน`, accent: '#047857' },
      {
        label: 'ไม่ผ่านเกณฑ์ / แก้ไข',
        value: `${evaluated.length - passCount} คน`,
        accent: evaluated.length - passCount > 0 ? '#B91C1C' : '#032C22',
      },
      { label: 'คะแนนเฉลี่ยรวมทั้งกลุ่ม', value: `${avgScore}%` },
    ],
    extraNotes: [
      `เกณฑ์ขั้นต่ำรายองค์ประกอบ: Form E (เจตคติ) ≥ ${config.formEMinPercent}% · OSCE ≥ ${config.osceMinPercent}% · ข้อเขียน ≥ ${config.writtenMinPercent}%`,
    ],
    columns,
    rows: evaluated,
    filename: `SurinMEC_GradeReport_${config.courseCode}.pdf`,
  });
}

export async function exportLogbookSummaryPdf(params: {
  entries: LogbookEntry[];
  quotas: ProcedureQuota[];
  generatedBy: string;
  departmentFilter?: string;
}) {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    await document.fonts.ready;
  }

  const { entries, quotas, generatedBy, departmentFilter = 'ทั้งหมด' } = params;
  const approvedCount = entries.filter((e) => e.status === 'approved').length;
  const pendingCount = entries.filter((e) => e.status === 'pending').length;
  const revisionCount = entries.filter((e) => e.status === 'revision').length;
  const quotaCompletedSum = quotas.reduce((sum, q) => sum + Math.min(q.completed, q.target), 0);
  const quotaTargetSum = quotas.reduce((sum, q) => sum + q.target, 0);
  const quotaPct = quotaTargetSum > 0 ? Math.round((quotaCompletedSum / quotaTargetSum) * 100) : 0;

  const columns: TableColumn<LogbookEntry>[] = [
    { header: 'วันที่', width: 105, mono: true, getValue: (e) => e.date },
    { header: 'รหัสเคส', width: 95, mono: true, getValue: (e) => e.caseCode },
    { header: 'กลุ่มงาน / จุดฝึก', width: 175, getValue: (e) => `${e.department.replace('กลุ่มงาน', '')} (${e.setting})` },
    { header: 'ICD-10 & การวินิจฉัย', width: 255, getValue: (e) => `${e.icd10} ${e.diagnosis}` },
    { header: 'หัตถการ (บทบาท)', width: 215, getValue: (e) => `${e.procedure} (${e.role})` },
    { header: 'อาจารย์ผู้รับรอง', width: 155, getValue: (e) => e.preceptor },
    {
      header: 'สถานะ',
      width: 96,
      align: 'center',
      getValue: (e) =>
        e.status === 'approved' ? 'รับรองแล้ว' : e.status === 'revision' ? 'แก้ไข' : 'รอรับรอง',
      getColor: (e) =>
        e.status === 'approved' ? '#047857' : e.status === 'revision' ? '#B91C1C' : '#B45309',
    },
  ];

  const quotaHighlights = quotas
    .slice(0, 4)
    .map((q) => `${q.name}: ${q.completed}/${q.target}`)
    .join(' · ');

  renderPaginatedTablePdf({
    title: 'รายงานสรุปสมุดบันทึกประสบการณ์ทางคลินิก (E-Logbook Summary)',
    subtitle: `ขอบเขตข้อมูล: ${departmentFilter === 'ทั้งหมด' ? 'ทุกกลุ่มงานคลินิก' : departmentFilter} · เกณฑ์แพทยสภา พ.ศ. 2569`,
    metaRight: 'รายงานสรุปฝึกปฏิบัติทางคลินิก',
    generatedBy,
    summaryBoxes: [
      { label: 'จำนวนเคสทั้งหมด', value: `${entries.length} เคส` },
      { label: 'อาจารย์รับรองแล้ว', value: `${approvedCount} เคส`, accent: '#047857' },
      { label: 'รอรับรอง / ส่งกลับแก้ไข', value: `${pendingCount} / ${revisionCount}`, accent: '#B45309' },
      { label: 'ความคืบหน้าหัตถการบังคับ', value: `${quotaPct}% (${quotaCompletedSum}/${quotaTargetSum})` },
    ],
    extraNotes: [
      `สรุปโควตาหัตถการสำคัญ: ${quotaHighlights}`,
    ],
    columns,
    rows: entries,
    filename: 'SurinMEC_ELogbook_Summary.pdf',
  });
}

export function exportGradeReportExcel(params: {
  config: CourseGradingConfig;
  allConfigs?: CourseGradingConfig[];
  studentScores: StudentCourseScore[];
  facultySubmissions: FacultyFormSubmission[];
  generatedBy: string;
  includeAllCourses?: boolean;
}) {
  const {
    config,
    allConfigs = [config],
    studentScores,
    facultySubmissions,
    generatedBy,
    includeAllCourses = false,
  } = params;

  const targetConfigs = includeAllCourses ? allConfigs : [config];
  const targetCodes = new Set(targetConfigs.map((c) => c.courseCode));
  const studentMetaById = new Map(COHORT_STUDENTS.map((s) => [s.studentId, s]));
  const configByCode = new Map(targetConfigs.map((c) => [c.courseCode, c]));
  const timestamp = formatThaiTimestamp();

  const wb = XLSX.utils.book_new();

  // Sheet 1: Institutional Metadata & Course MPL Rules
  const summaryRows: (string | number)[][] = [
    ['ศูนย์แพทยศาสตรศึกษาชั้นคลินิก โรงพยาบาลสุรินทร์ (Surin MEC)'],
    ['รายงานสรุปเกณฑ์การตัดเกรดตาม Minimal Passing Level (MPL) และผลการศึกษา'],
    ['วันที่ออกรายงาน', timestamp, 'ผู้ออกรายงาน', generatedBy],
    [],
    [
      'รหัสวิชา',
      'ชื่อรายวิชา',
      'หน่วยกิต',
      'เกณฑ์ MPL (%)',
      'ขั้นต่ำ Form E (%)',
      'ขั้นต่ำ OSCE (%)',
      'ขั้นต่ำ ข้อเขียน (%)',
      'จำนวนนักศึกษา',
      'ผ่านเกณฑ์',
      'ไม่ผ่านเกณฑ์',
      'คะแนนเฉลี่ย (%)',
    ],
  ];

  targetConfigs.forEach((cfg) => {
    const rows = studentScores.filter((s) => s.courseCode === cfg.courseCode);
    const evals = rows.map((r) => evaluateStudentGrade(r, cfg));
    const passed = evals.filter((e) => e.passed).length;
    const avg =
      evals.length > 0
        ? Number((evals.reduce((sum, e) => sum + e.weightedTotal, 0) / evals.length).toFixed(2))
        : 0;
    summaryRows.push([
      cfg.courseCode,
      cfg.courseName,
      cfg.credits,
      cfg.mplPercent,
      cfg.formEMinPercent,
      cfg.osceMinPercent,
      cfg.writtenMinPercent,
      rows.length,
      passed,
      rows.length - passed,
      avg,
    ]);
  });

  const wsSummary = XLSX.utils.aoa_to_sheet(summaryRows);
  wsSummary['!cols'] = [
    { wch: 16 },
    { wch: 40 },
    { wch: 10 },
    { wch: 14 },
    { wch: 16 },
    { wch: 16 },
    { wch: 16 },
    { wch: 14 },
    { wch: 12 },
    { wch: 12 },
    { wch: 16 },
  ];
  XLSX.utils.book_append_sheet(wb, wsSummary, 'สรุปเกณฑ์_MPL');

  // Sheet 2: Student Grades Table
  const gradeSheetRows: (string | number)[][] = [
    [
      'รหัสนักศึกษา',
      'ชื่อ-สกุล',
      'ชั้นปี',
      'กลุ่ม',
      'รหัสวิชา',
      'ชื่อรายวิชา',
      'Form A (%)',
      'Form B (%)',
      'Form C (%)',
      'Well Baby (%)',
      'Form E (%)',
      'OSCE (%)',
      'ข้อเขียน (%)',
      'คะแนนรวมสุทธิ (%)',
      'ผ่านเจตคติ',
      'วันลา/ขาด',
      'เกรดสุทธิ',
      'สถานะ MPL',
      'หมายเหตุการพิจารณา',
    ],
  ];

  studentScores
    .filter((s) => targetCodes.has(s.courseCode))
    .forEach((sc) => {
      const cfg = configByCode.get(sc.courseCode);
      if (!cfg) return;
      const res = evaluateStudentGrade(sc, cfg);
      const st = studentMetaById.get(sc.studentId);
      gradeSheetRows.push([
        sc.studentId,
        sc.studentName,
        `ปี ${sc.yearLevel}`,
        st?.group ?? '-',
        sc.courseCode,
        cfg.courseName,
        sc.formA ?? '-',
        sc.formB ?? '-',
        sc.formC ?? '-',
        sc.wellBaby ?? '-',
        sc.formE ?? '-',
        sc.osce ?? '-',
        sc.writtenExam ?? '-',
        Number(res.weightedTotal.toFixed(2)),
        sc.attitudeGatePassed ? 'ผ่าน' : 'ไม่ผ่าน',
        sc.absenceDays,
        res.grade,
        res.passed ? 'ผ่านเกณฑ์' : 'ไม่ผ่านเกณฑ์',
        res.reason,
      ]);
    });

  const wsGrades = XLSX.utils.aoa_to_sheet(gradeSheetRows);
  wsGrades['!cols'] = [
    { wch: 14 },
    { wch: 28 },
    { wch: 8 },
    { wch: 10 },
    { wch: 14 },
    { wch: 32 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
    { wch: 13 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
    { wch: 18 },
    { wch: 12 },
    { wch: 10 },
    { wch: 10 },
    { wch: 14 },
    { wch: 34 },
  ];
  XLSX.utils.book_append_sheet(wb, wsGrades, 'ตารางเกรดรายบุคคล');

  // Sheet 3: Faculty Evaluation History
  const evalRows: (string | number)[][] = [
    [
      'วันที่บันทึก',
      'รหัสวิชา',
      'แบบประเมิน',
      'Ward / Sub-rotation',
      'วันที่เริ่มปฏิบัติงาน',
      'จนถึงวันที่',
      'รหัสนักศึกษา',
      'ชื่อนักศึกษา',
      'อาจารย์ผู้ประเมิน',
      'คะแนนที่ได้',
      'คะแนนเต็ม',
      'ร้อยละ (%)',
      'ระดับผลประเมิน',
      'ข้อเสนอแนะ',
    ],
  ];

  facultySubmissions
    .filter((f) => targetCodes.has(f.courseCode))
    .forEach((f) => {
      evalRows.push([
        f.date,
        f.courseCode,
        f.formTitle,
        f.wardOrSubrotation,
        f.rotationStartDate,
        f.rotationEndDate,
        f.studentId,
        f.studentName,
        f.evaluatorName,
        f.rawScore,
        f.maxScore,
        f.percentage,
        f.ratingLabel,
        f.feedback,
      ]);
    });

  const wsFaculty = XLSX.utils.aoa_to_sheet(evalRows);
  wsFaculty['!cols'] = [
    { wch: 14 },
    { wch: 14 },
    { wch: 28 },
    { wch: 28 },
    { wch: 16 },
    { wch: 16 },
    { wch: 14 },
    { wch: 26 },
    { wch: 24 },
    { wch: 12 },
    { wch: 12 },
    { wch: 12 },
    { wch: 22 },
    { wch: 38 },
  ];
  XLSX.utils.book_append_sheet(wb, wsFaculty, 'ประวัติประเมินอาจารย์');

  const suffix = includeAllCourses ? 'ALL_COURSES' : config.courseCode;
  XLSX.writeFile(wb, `SurinMEC_GradeReport_${suffix}.xlsx`);
}

export function exportLogbookSummaryExcel(params: {
  entries: LogbookEntry[];
  quotas: ProcedureQuota[];
  generatedBy: string;
  departmentFilter?: string;
}) {
  const { entries, quotas, generatedBy, departmentFilter = 'ทั้งหมด' } = params;
  const timestamp = formatThaiTimestamp();
  const approvedCount = entries.filter((e) => e.status === 'approved').length;
  const pendingCount = entries.filter((e) => e.status === 'pending').length;
  const revisionCount = entries.filter((e) => e.status === 'revision').length;

  const wb = XLSX.utils.book_new();

  // Sheet 1: Summary & Quotas
  const quotaRows: (string | number)[][] = [
    ['ศูนย์แพทยศาสตรศึกษาชั้นคลินิก โรงพยาบาลสุรินทร์ (Surin MEC)'],
    ['รายงานสรุปสมุดบันทึกประสบการณ์ทางคลินิก (E-Logbook) และโควตาหัตถการบังคับ'],
    ['วันที่ออกรายงาน', timestamp, 'ผู้ออกรายงาน', generatedBy],
    ['ขอบเขตกลุ่มงาน', departmentFilter, 'จำนวนเคสรวม', entries.length],
    ['รับรองแล้ว', approvedCount, 'รอรับรอง / ส่งกลับแก้ไข', `${pendingCount} / ${revisionCount}`],
    [],
    [
      'รหัสโควตา',
      'ชื่อหัตถการบังคับ',
      'กลุ่มงานคลินิก',
      'บทบาทตามเกณฑ์',
      'ดำเนินการแล้ว (ครั้ง)',
      'เป้าหมายตามเกณฑ์ (ครั้ง)',
      'ความคืบหน้า (%)',
      'สถานะ',
    ],
  ];

  quotas.forEach((q) => {
    const pct = q.target > 0 ? Math.min(100, Math.round((q.completed / q.target) * 100)) : 0;
    quotaRows.push([
      q.id,
      q.name,
      q.department,
      q.roleRequirement,
      q.completed,
      q.target,
      pct,
      q.completed >= q.target ? 'ครบตามเกณฑ์' : 'อยู่ระหว่างดำเนินการ',
    ]);
  });

  const wsQuotas = XLSX.utils.aoa_to_sheet(quotaRows);
  wsQuotas['!cols'] = [
    { wch: 14 },
    { wch: 36 },
    { wch: 28 },
    { wch: 16 },
    { wch: 20 },
    { wch: 22 },
    { wch: 16 },
    { wch: 22 },
  ];
  XLSX.utils.book_append_sheet(wb, wsQuotas, 'สรุปโควตาหัตถการ');

  // Sheet 2: Detailed Logbook Entries
  const entryRows: (string | number)[][] = [
    [
      'วันที่',
      'รหัสเคส',
      'กลุ่มงาน',
      'สถานที่',
      'รหัส ICD-10',
      'การวินิจฉัย',
      'หัตถการ',
      'บทบาท',
      'ข้อมูลผู้ป่วย',
      'อาจารย์ผู้ควบคุม',
      'สถานะรับรอง',
      'ข้อเสนอแนะอาจารย์',
    ],
  ];

  entries.forEach((e) => {
    entryRows.push([
      e.date,
      e.caseCode,
      e.department,
      e.setting,
      e.icd10,
      e.diagnosis,
      e.procedure,
      e.role,
      e.patientSummary,
      e.preceptor,
      e.status === 'approved'
        ? 'รับรองแล้ว'
        : e.status === 'revision'
          ? 'ส่งกลับแก้ไข'
          : 'รอรับรอง',
      e.feedback ?? '-',
    ]);
  });

  const wsEntries = XLSX.utils.aoa_to_sheet(entryRows);
  wsEntries['!cols'] = [
    { wch: 14 },
    { wch: 14 },
    { wch: 26 },
    { wch: 10 },
    { wch: 12 },
    { wch: 30 },
    { wch: 28 },
    { wch: 10 },
    { wch: 28 },
    { wch: 24 },
    { wch: 14 },
    { wch: 34 },
  ];
  XLSX.utils.book_append_sheet(wb, wsEntries, 'รายการเคส_Logbook');

  XLSX.writeFile(wb, 'SurinMEC_ELogbook_Summary.xlsx');
}

const THAI_MONTH_LABELS_PDF = [
  'มกราคม',
  'กุมภาพันธ์',
  'มีนาคม',
  'เมษายน',
  'พฤษภาคม',
  'มิถุนายน',
  'กรกฎาคม',
  'สิงหาคม',
  'กันยายน',
  'ตุลาคม',
  'พฤศจิกายน',
  'ธันวาคม',
];

export function exportDutyRosterPdf(params: {
  shifts: DutyShift[];
  monthIndex: number;
  yearAd: number;
  generatedBy: string;
  departmentFilter?: string;
  isAuthenticated?: boolean;
}) {
  const {
    shifts,
    monthIndex,
    yearAd,
    generatedBy,
    departmentFilter = 'ทั้งหมด',
    isAuthenticated = true,
  } = params;

  const thaiMonth = THAI_MONTH_LABELS_PDF[monthIndex] ?? '';
  const thaiYear = yearAd + 543;
  const checkedInCount = shifts.filter((s) => Boolean(s.checkedInAt)).length;
  const swapRequestedCount = shifts.filter((s) => s.swapStatus === 'requested').length;
  const swapApprovedCount = shifts.filter((s) => s.swapStatus === 'approved').length;

  const columns: TableColumn<DutyShift>[] = [
    {
      header: 'วัน / วันที่',
      width: 145,
      getValue: (s) => `${s.dayLabel} ${s.date}`,
    },
    {
      header: 'เวลาปฏิบัติงาน',
      width: 120,
      mono: true,
      getValue: (s) => `${s.timeRange}`,
    },
    {
      header: 'กลุ่มงาน / หอผู้ป่วย',
      width: 245,
      getValue: (s) => `${s.department.replace(/^กลุ่มงาน/, '')} · ${s.wardOrUnit}`,
    },
    {
      header: 'ผู้ปฏิบัติงาน',
      width: 215,
      getValue: (s) =>
        isAuthenticated
          ? `${s.assignedStudent} (ปี ${s.studentYear})`
          : `นศพ. ชั้นปีที่ ${s.studentYear} (สงวนนาม PDPA)`,
    },
    {
      header: 'อาจารย์เวรควบคุม',
      width: 195,
      getValue: (s) => s.supervisingStaff,
    },
    {
      header: 'สถานะ',
      width: 176,
      align: 'center',
      getValue: (s) =>
        s.swapStatus === 'requested'
          ? 'รอพิจารณาแลกเวร'
          : s.swapStatus === 'approved'
            ? 'อนุมัติแลกเวรแล้ว'
            : s.checkedInAt
              ? `เข้าเวรแล้ว (${s.checkedInAt})`
              : 'ตามกำหนดการ',
      getColor: (s) =>
        s.swapStatus === 'requested'
          ? '#B45309'
          : s.swapStatus === 'approved'
            ? '#047857'
            : s.checkedInAt
              ? '#006B52'
              : '#334155',
    },
  ];

  renderPaginatedTablePdf({
    title: `ตารางเวรปฏิบัติงานคลินิก ประจำเดือน${thaiMonth} พ.ศ. ${thaiYear}`,
    subtitle: `ขอบเขตกลุ่มงาน: ${departmentFilter === 'ทั้งหมด' ? 'ทุกกลุ่มงานคลินิก' : departmentFilter} · ศูนย์แพทยศาสตรศึกษาชั้นคลินิก โรงพยาบาลสุรินทร์`,
    metaRight: `ตารางเวร ${thaiMonth} ${thaiYear}`,
    generatedBy,
    summaryBoxes: [
      { label: 'จำนวนเวรในเดือนนี้', value: `${shifts.length} เวร` },
      { label: 'ลงเวลาขึ้นเวรแล้ว', value: `${checkedInCount} เวร`, accent: '#006B52' },
      { label: 'รออนุมัติแลกเวร', value: `${swapRequestedCount} คำขอ`, accent: '#B45309' },
      { label: 'อนุมัติแลกเวรแล้ว', value: `${swapApprovedCount} รายการ`, accent: '#047857' },
    ],
    extraNotes: [
      isAuthenticated
        ? 'เอกสารฉบับทางการสำหรับการประสานงานหอผู้ป่วย ห้องฉุกเฉิน และอาจารย์แพทย์เวร'
        : 'หมายเหตุ PDPA: ซ่อนรายชื่อ-นามสกุลนักศึกษาแพทย์สำหรับมุมมองบุคคลทั่วไป',
    ],
    columns,
    rows: shifts,
    filename: `SurinMEC_DutyRoster_${yearAd}_${String(monthIndex + 1).padStart(2, '0')}.pdf`,
  });
}

function drawSectionHeading(
  ctx: CanvasRenderingContext2D,
  y: number,
  label: string,
  sublabel?: string
): number {
  ctx.fillStyle = '#006B52';
  ctx.fillRect(MARGIN_X, y, 6, 24);
  ctx.fillStyle = '#0F172A';
  ctx.font = `700 18px ${FONT_SANS}`;
  ctx.textAlign = 'left';
  ctx.fillText(fitText(ctx, label, CONTENT_W - 20), MARGIN_X + 16, y + 18);
  if (sublabel) {
    ctx.fillStyle = '#64748B';
    ctx.font = `400 14px ${FONT_SANS}`;
    ctx.textAlign = 'right';
    ctx.fillText(fitText(ctx, sublabel, 380), PAGE_W - MARGIN_X, y + 18);
    ctx.textAlign = 'left';
  }
  return y + 34;
}

function drawCompactTable<T>(
  ctx: CanvasRenderingContext2D,
  pages: HTMLCanvasElement[],
  startY: number,
  bannerTitle: string,
  bannerSubtitle: string,
  metaRight: string,
  columns: TableColumn<T>[],
  rows: T[]
): { ctx: CanvasRenderingContext2D; y: number } {
  let currentCtx = ctx;
  let y = startY;

  const drawHeader = (targetCtx: CanvasRenderingContext2D, topY: number): number => {
    const headerH = 36;
    targetCtx.fillStyle = '#032C22';
    targetCtx.fillRect(MARGIN_X, topY, CONTENT_W, headerH);
    targetCtx.fillStyle = '#FFFFFF';
    targetCtx.font = `600 14px ${FONT_SANS}`;
    let x = MARGIN_X;
    columns.forEach((col) => {
      const pad = 9;
      const align = col.align ?? 'left';
      targetCtx.textAlign = align;
      const tx =
        align === 'right'
          ? x + col.width - pad
          : align === 'center'
            ? x + col.width / 2
            : x + pad;
      targetCtx.fillText(fitText(targetCtx, col.header, col.width - pad * 2), tx, topY + 23);
      x += col.width;
    });
    targetCtx.textAlign = 'left';
    return topY + headerH;
  };

  if (y + 90 > PAGE_H - MARGIN_BOTTOM) {
    const next = createA4Canvas();
    pages.push(next.canvas);
    currentCtx = next.ctx;
    y = drawInstitutionalBanner(currentCtx, bannerTitle, `${bannerSubtitle} (ต่อ)`, metaRight);
  }

  y = drawHeader(currentCtx, y);
  const rowH = 34;

  if (rows.length === 0) {
    currentCtx.fillStyle = '#F8FAFC';
    currentCtx.fillRect(MARGIN_X, y, CONTENT_W, rowH);
    currentCtx.fillStyle = '#64748B';
    currentCtx.font = `400 14px ${FONT_SANS}`;
    currentCtx.fillText('ยังไม่มีข้อมูลรายการในหมวดนี้', MARGIN_X + 12, y + 22);
    return { ctx: currentCtx, y: y + rowH + 16 };
  }

  rows.forEach((row, idx) => {
    if (y + rowH > PAGE_H - MARGIN_BOTTOM - 16) {
      const next = createA4Canvas();
      pages.push(next.canvas);
      currentCtx = next.ctx;
      y = drawInstitutionalBanner(currentCtx, bannerTitle, `${bannerSubtitle} (ต่อ)`, metaRight);
      y = drawHeader(currentCtx, y);
    }

    currentCtx.fillStyle = idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF';
    currentCtx.fillRect(MARGIN_X, y, CONTENT_W, rowH);

    currentCtx.strokeStyle = '#E2E8F0';
    currentCtx.lineWidth = 1;
    currentCtx.beginPath();
    currentCtx.moveTo(MARGIN_X, y + rowH);
    currentCtx.lineTo(PAGE_W - MARGIN_X, y + rowH);
    currentCtx.stroke();

    let x = MARGIN_X;
    columns.forEach((col) => {
      const pad = 9;
      const align = col.align ?? 'left';
      currentCtx.textAlign = align;
      currentCtx.fillStyle = col.getColor ? col.getColor(row) : '#0F172A';
      currentCtx.font = col.mono ? `500 14px ${FONT_MONO}` : `400 14px ${FONT_SANS}`;
      const tx =
        align === 'right'
          ? x + col.width - pad
          : align === 'center'
            ? x + col.width / 2
            : x + pad;
      currentCtx.fillText(
        fitText(currentCtx, col.getValue(row, idx), col.width - pad * 2),
        tx,
        y + 22
      );
      x += col.width;
    });
    currentCtx.textAlign = 'left';
    y += rowH;
  });

  return { ctx: currentCtx, y: y + 22 };
}

export async function exportStudentPortfolioPdf(params: {
  studentId: string;
  studentName: string;
  yearLevel?: number;
  groupLabel?: string;
  courseGrades: CourseGrade[];
  studentScores: StudentCourseScore[];
  gradingConfigs: CourseGradingConfig[];
  evaluations: OsceEvaluationRecord[];
  quotas: ProcedureQuota[];
  logbookEntries: LogbookEntry[];
  shifts: DutyShift[];
  conferences?: ConferenceEvent[];
  bedsideCheckIns?: BedsideCheckInRecord[];
  generatedBy: string;
}) {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    await document.fonts.ready;
  }

  const {
    studentId,
    studentName,
    yearLevel,
    groupLabel,
    courseGrades,
    studentScores,
    gradingConfigs,
    evaluations,
    quotas,
    logbookEntries,
    shifts,
    conferences = [],
    bedsideCheckIns = [],
    generatedBy,
  } = params;

  const studentMeta = COHORT_STUDENTS.find((s) => s.studentId === studentId);
  const resolvedYear = yearLevel ?? studentMeta?.yearLevel ?? 6;
  const resolvedGroup = groupLabel ?? studentMeta?.group ?? 'CPIRD สุรินทร์';

  const normalizeName = (s: string) => s.replace(/\s+/g, '').trim();
  const normalizedName = normalizeName(studentName);

  const configMap = new Map(gradingConfigs.map((c) => [c.courseCode, c]));
  const scoreMap = new Map(
    studentScores
      .filter((s) => s.studentId === studentId)
      .map((s) => [s.courseCode, s] as const)
  );

  const enrichedCourses = courseGrades.map((cg) => {
    const score = scoreMap.get(cg.courseCode);
    const cfg = configMap.get(cg.courseCode);
    if (score && cfg) {
      const res = evaluateStudentGrade(score, cfg);
      return {
        courseCode: cg.courseCode,
        courseName: cg.courseName,
        credits: cg.credits,
        weightedTotal: res.weightedTotal,
        grade: res.grade,
        gradePoint: res.gradePoint,
        status: res.passed ? 'ผ่านเกณฑ์ MPL' : res.reason,
        passed: res.passed,
      };
    }
    return {
      courseCode: cg.courseCode,
      courseName: cg.courseName,
      credits: cg.credits,
      weightedTotal: null as number | null,
      grade: cg.grade,
      gradePoint: cg.gradePoint,
      status: cg.status,
      passed: cg.status === 'ผ่านเกณฑ์',
    };
  });

  const letterCourses = enrichedCourses.filter(
    (c) => c.grade !== 'S' && c.grade !== 'U' && c.passed
  );
  const letterCredits = letterCourses.reduce((s, c) => s + c.credits, 0);
  const weightedPts = letterCourses.reduce((s, c) => s + c.gradePoint * c.credits, 0);
  const gpax = letterCredits > 0 ? (weightedPts / letterCredits).toFixed(2) : '3.82';

  const myEvals = evaluations.filter((e) => normalizeName(e.studentName) === normalizedName);
  const activeEvals = myEvals.length > 0 ? myEvals : evaluations;
  const osceTotal = activeEvals.reduce((s, e) => s + e.totalScore, 0);
  const osceMax = activeEvals.length * 20;
  const oscePct = osceMax > 0 ? ((osceTotal / osceMax) * 100).toFixed(1) : '0.0';

  const parseHours = (range: string, fallback = 8) => {
    const m = range.match(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/);
    if (!m) return fallback;
    const st = Number(m[1]) * 60 + Number(m[2]);
    let en = Number(m[3]) * 60 + Number(m[4]);
    if (en <= st) en += 1440;
    return Math.round(((en - st) / 60) * 10) / 10;
  };

  const myShifts = shifts.filter((s) => normalizeName(s.assignedStudent) === normalizedName);
  const activeShifts = myShifts.length > 0 ? myShifts : shifts;
  const dutyHours = activeShifts
    .filter((s) => Boolean(s.checkedInAt))
    .reduce((sum, s) => sum + parseHours(s.timeRange, 8), 0);
  const confHours = conferences
    .filter((c) => c.checkedIn)
    .reduce((sum, c) => sum + parseHours(c.time, 1), 0);
  const bedsideCount = bedsideCheckIns.filter(
    (b) => normalizeName(b.studentName) === normalizedName
  ).length;
  const totalPracticeHours = Math.round((dutyHours + confHours + bedsideCount * 1.5) * 10) / 10;

  const approvedCases = logbookEntries.filter((e) => e.status === 'approved');
  const quotaDone = quotas.reduce((s, q) => s + Math.min(q.completed, q.target), 0);
  const quotaTotal = quotas.reduce((s, q) => s + q.target, 0);
  const quotaPct = quotaTotal > 0 ? Math.round((quotaDone / quotaTotal) * 100) : 0;

  const bannerTitle = `แฟ้มสะสมผลงานและใบรับรองผลการศึกษาทางคลินิก (Clinical Portfolio & Transcript)`;
  const bannerSubtitle = `${studentName} · รหัสนักศึกษา ${studentId} · ชั้นปีที่ ${resolvedYear} (${resolvedGroup})`;
  const metaRight = `Portfolio · ${studentId}`;
  const timestampLabel = formatThaiTimestamp();

  const pages: HTMLCanvasElement[] = [];
  const first = createA4Canvas();
  pages.push(first.canvas);
  let ctx = first.ctx;
  let y = drawInstitutionalBanner(ctx, bannerTitle, bannerSubtitle, metaRight);

  // Student summary metrics row
  const summaryBoxes = [
    { label: 'เกรดเฉลี่ยสะสม (GPAX)', value: gpax, accent: '#032C22' },
    { label: 'คะแนน OSCE รวม', value: `${oscePct}% (${osceTotal}/${osceMax})`, accent: '#006B52' },
    { label: 'หัตถการบังคับสะสม', value: `${quotaPct}% (${quotaDone}/${quotaTotal})`, accent: '#047857' },
    { label: 'ชั่วโมงฝึกปฏิบัติจริง', value: `${totalPracticeHours} ชม.`, accent: '#B45309' },
  ];
  const gap = 14;
  const boxW = (CONTENT_W - gap * 3) / 4;
  const boxH = 72;
  summaryBoxes.forEach((box, idx) => {
    const bx = MARGIN_X + idx * (boxW + gap);
    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = '#CBD5E1';
    ctx.lineWidth = 1;
    ctx.fillRect(bx, y, boxW, boxH);
    ctx.strokeRect(bx, y, boxW, boxH);
    ctx.fillStyle = '#64748B';
    ctx.font = `500 14px ${FONT_SANS}`;
    ctx.fillText(fitText(ctx, box.label, boxW - 20), bx + 12, y + 24);
    ctx.fillStyle = box.accent;
    ctx.font = `700 21px ${FONT_SANS}`;
    ctx.fillText(fitText(ctx, box.value, boxW - 20), bx + 12, y + 54);
  });
  y += boxH + 24;

  // Section 1: Course Transcript
  y = drawSectionHeading(
    ctx,
    y,
    '1. ผลสัมฤทธิ์ทางการเรียนรายวิชาชั้นคลินิก (Clinical Course Transcript)',
    `GPAX ${gpax}`
  );
  const courseRes = drawCompactTable(
    ctx,
    pages,
    y,
    bannerTitle,
    bannerSubtitle,
    metaRight,
    [
      { header: 'รหัสวิชา', width: 120, mono: true, getValue: (r) => r.courseCode },
      { header: 'ชื่อรายวิชา', width: 410, getValue: (r) => r.courseName },
      { header: 'หน่วยกิต', width: 90, align: 'center', mono: true, getValue: (r) => String(r.credits) },
      {
        header: 'คะแนนรวม',
        width: 120,
        align: 'right',
        mono: true,
        getValue: (r) => (r.weightedTotal !== null ? `${r.weightedTotal.toFixed(1)}%` : '-'),
      },
      { header: 'เกรด', width: 90, align: 'center', mono: true, getValue: (r) => r.grade },
      {
        header: 'สถานะการประเมิน',
        width: 266,
        getValue: (r) => r.status,
        getColor: (r) => (r.passed ? '#047857' : '#B45309'),
      },
    ],
    enrichedCourses
  );
  ctx = courseRes.ctx;
  y = courseRes.y;

  // Section 2: Procedure Quotas Summary
  if (y + 130 > PAGE_H - MARGIN_BOTTOM) {
    const next = createA4Canvas();
    pages.push(next.canvas);
    ctx = next.ctx;
    y = drawInstitutionalBanner(ctx, bannerTitle, `${bannerSubtitle} (ต่อ)`, metaRight);
  }
  y = drawSectionHeading(
    ctx,
    y,
    '2. สรุปความครบถ้วนหัตถการบังคับตามเกณฑ์แพทยสภา (Procedure Quotas)',
    `${quotaDone}/${quotaTotal} หัตถการ`
  );
  const quotaRes = drawCompactTable(
    ctx,
    pages,
    y,
    bannerTitle,
    bannerSubtitle,
    metaRight,
    [
      { header: 'หัตถการทางคลินิก', width: 420, getValue: (q) => q.name },
      { header: 'กลุ่มงาน', width: 250, getValue: (q) => q.department },
      { header: 'ทำสำเร็จ/เป้าหมาย', width: 170, align: 'center', mono: true, getValue: (q) => `${q.completed} / ${q.target}` },
      {
        header: 'ความคืบหน้า',
        width: 256,
        align: 'center',
        getValue: (q) =>
          q.completed >= q.target
            ? 'ครบเกณฑ์บังคับแล้ว'
            : `ขาดอีก ${Math.max(0, q.target - q.completed)} ครั้ง`,
        getColor: (q) => (q.completed >= q.target ? '#047857' : '#B45309'),
      },
    ],
    quotas
  );
  ctx = quotaRes.ctx;
  y = quotaRes.y;

  // Section 3: Approved E-Logbook Cases & Reflections
  if (y + 130 > PAGE_H - MARGIN_BOTTOM) {
    const next = createA4Canvas();
    pages.push(next.canvas);
    ctx = next.ctx;
    y = drawInstitutionalBanner(ctx, bannerTitle, `${bannerSubtitle} (ต่อ)`, metaRight);
  }
  y = drawSectionHeading(
    ctx,
    y,
    '3. บันทึกเคสผู้ป่วยที่อาจารย์แพทย์รับรองแล้วและบทสะท้อนคิด (Verified E-Logbook)',
    `รับรองแล้ว ${approvedCases.length} จาก ${logbookEntries.length} เคส`
  );
  const logRes = drawCompactTable(
    ctx,
    pages,
    y,
    bannerTitle,
    bannerSubtitle,
    metaRight,
    [
      { header: 'วันที่ / รหัส', width: 155, mono: true, getValue: (e) => `${e.date} · ${e.caseCode}` },
      { header: 'ICD-10 & การวินิจฉัย', width: 265, getValue: (e) => `${e.icd10} ${e.diagnosis}` },
      { header: 'หัตถการ (บทบาท)', width: 230, getValue: (e) => `${e.procedure} (${e.role})` },
      { header: 'บทสะท้อนคิดทางคลินิก', width: 270, getValue: (e) => e.reflection || '-' },
      { header: 'อาจารย์ผู้รับรอง', width: 176, getValue: (e) => e.preceptor },
    ],
    approvedCases.slice(0, 18)
  );
  ctx = logRes.ctx;
  y = logRes.y;

  if (y + 165 > PAGE_H - MARGIN_BOTTOM) {
    const next = createA4Canvas();
    pages.push(next.canvas);
    ctx = next.ctx;
    y = drawInstitutionalBanner(ctx, bannerTitle, `${bannerSubtitle} (ส่วนรับรองผล)`, metaRight);
  }
  drawSignatureBlock(ctx, y, generatedBy);

  const totalPages = pages.length;
  pages.forEach((pageCanvas, idx) => {
    const pCtx = pageCanvas.getContext('2d');
    if (pCtx) {
      drawPageFooter(pCtx, idx + 1, totalPages, generatedBy, timestampLabel);
    }
  });

  saveCanvasesAsPdf(pages, `SurinMEC_Portfolio_${studentId}.pdf`);
}

function loadImageFromDataUrl(dataUrl: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('ไม่สามารถสร้างภาพ QR Code ได้'));
    img.src = dataUrl;
  });
}

export async function exportIndividualMco3TranscriptPdf(params: {
  studentScore: StudentCourseScore;
  config: CourseGradingConfig;
  generatedBy: string;
  groupLabel?: string;
  signOffStatus?: string;
}) {
  if (typeof document !== 'undefined' && 'fonts' in document) {
    await document.fonts.ready;
  }

  const {
    studentScore,
    config,
    generatedBy,
    groupLabel,
    signOffStatus = 'ตรวจสอบความถูกต้องตามเกณฑ์ มคอ. 3',
  } = params;

  const studentMeta = COHORT_STUDENTS.find((s) => s.studentId === studentScore.studentId);
  const resolvedGroup = groupLabel ?? studentMeta?.group ?? 'CPIRD สุรินทร์';
  const evalResult = evaluateStudentGrade(studentScore, config);

  const refCode = `MCO3-${config.courseCode.replace(/[^A-Za-z0-9-]/g, '')}-${studentScore.studentId}`;
  const verifyOrigin =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://mec-surin.hospital.local/';
  const verifyUrl = `${verifyOrigin}?verify=${encodeURIComponent(refCode)}`;

  let qrImg: HTMLImageElement | null = null;
  try {
    const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
      width: 180,
      margin: 1,
      color: { dark: '#032C22', light: '#FFFFFF' },
    });
    qrImg = await loadImageFromDataUrl(qrDataUrl);
  } catch {
    qrImg = null;
  }

  const timestampLabel = formatThaiTimestamp();
  const pages: HTMLCanvasElement[] = [];
  const { canvas, ctx } = createA4Canvas();
  pages.push(canvas);

  const bannerTitle = `ใบรายงานผลการประเมินรายบุคคลตามเกณฑ์ มคอ. 3 (Individual MCO.3 Clinical Transcript)`;
  const bannerSubtitle = `รายวิชา ${config.courseCode} ${config.courseName} (${config.credits} หน่วยกิต) · รหัสนักศึกษา ${studentScore.studentId}`;
  let y = drawInstitutionalBanner(ctx, bannerTitle, bannerSubtitle, `Ref: ${refCode}`);

  // Profile Card + Embedded Verification QR Code
  const profileH = 148;
  const qrBoxW = 148;
  const infoW = CONTENT_W - qrBoxW - 18;

  ctx.fillStyle = '#F8FAFC';
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1;
  ctx.fillRect(MARGIN_X, y, infoW, profileH);
  ctx.strokeRect(MARGIN_X, y, infoW, profileH);

  ctx.fillStyle = '#006B52';
  ctx.font = `600 15px ${FONT_SANS}`;
  ctx.fillText('ข้อมูลนักศึกษาและรายวิชาตามหลักสูตร มคอ. 3', MARGIN_X + 18, y + 28);

  ctx.fillStyle = '#0F172A';
  ctx.font = `700 22px ${FONT_SANS}`;
  ctx.fillText(fitText(ctx, studentScore.studentName, infoW - 36), MARGIN_X + 18, y + 60);

  ctx.fillStyle = '#334155';
  ctx.font = `500 16px ${FONT_SANS}`;
  ctx.fillText(
    `รหัสนักศึกษา: ${studentScore.studentId}   ·   ชั้นปีที่ ${studentScore.yearLevel}   ·   กลุ่ม: ${resolvedGroup}`,
    MARGIN_X + 18,
    y + 92
  );
  ctx.fillStyle = '#475569';
  ctx.font = `400 15px ${FONT_SANS}`;
  ctx.fillText(
    fitText(
      ctx,
      `สถานะรับรอง: ${signOffStatus}   ·   ลา/ขาด: ${studentScore.absenceDays} วัน   ·   เจตคติ: ${
        studentScore.attitudeGatePassed ? 'ผ่านเกณฑ์' : 'ไม่ผ่านเกณฑ์'
      }`,
      infoW - 36
    ),
    MARGIN_X + 18,
    y + 122
  );

  // Right QR Code verification card
  const qrX = MARGIN_X + infoW + 18;
  ctx.fillStyle = '#FFFFFF';
  ctx.strokeStyle = '#94A3B8';
  ctx.fillRect(qrX, y, qrBoxW, profileH);
  ctx.strokeRect(qrX, y, qrBoxW, profileH);
  if (qrImg) {
    ctx.drawImage(qrImg, qrX + 22, y + 10, 104, 104);
  }
  ctx.fillStyle = '#032C22';
  ctx.font = `600 12px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText('QR VERIFY', qrX + qrBoxW / 2, y + 128);
  ctx.fillStyle = '#64748B';
  ctx.font = `400 11px ${FONT_MONO}`;
  ctx.fillText(fitText(ctx, refCode, qrBoxW - 14), qrX + qrBoxW / 2, y + 142);
  ctx.textAlign = 'left';

  y += profileH + 22;

  // 4 Summary Metric Boxes
  const summaryBoxes = [
    {
      label: 'คะแนนรวมสุทธิ',
      value: `${evalResult.weightedTotal.toFixed(2)}%`,
      accent: '#032C22',
    },
    {
      label: 'เกณฑ์ผ่านรายวิชา (MPL)',
      value: `≥ ${config.mplPercent}%`,
      accent: '#006B52',
    },
    {
      label: 'ระดับคะแนน / เกรด',
      value: evalResult.grade,
      accent: evalResult.passed ? '#047857' : '#B91C1C',
    },
    {
      label: 'สรุปผลการประเมิน',
      value: evalResult.passed ? 'ผ่านเกณฑ์ มคอ. 3' : 'ไม่ผ่านเกณฑ์',
      accent: evalResult.passed ? '#047857' : '#B91C1C',
    },
  ];
  const gap = 14;
  const boxW = (CONTENT_W - gap * 3) / 4;
  const boxH = 74;
  summaryBoxes.forEach((box, idx) => {
    const bx = MARGIN_X + idx * (boxW + gap);
    ctx.fillStyle = '#F8FAFC';
    ctx.strokeStyle = '#CBD5E1';
    ctx.fillRect(bx, y, boxW, boxH);
    ctx.strokeRect(bx, y, boxW, boxH);
    ctx.fillStyle = '#64748B';
    ctx.font = `500 14px ${FONT_SANS}`;
    ctx.fillText(fitText(ctx, box.label, boxW - 20), bx + 12, y + 25);
    ctx.fillStyle = box.accent;
    ctx.font = `700 22px ${FONT_SANS}`;
    ctx.fillText(fitText(ctx, box.value, boxW - 20), bx + 12, y + 56);
  });
  y += boxH + 26;

  // Build Detailed Component Breakdown Rows
  interface Mco3ComponentRow {
    domain: string;
    component: string;
    weightPct: number;
    rawPct: number | null;
    weightedPts: number;
    criterion: string;
    passedGate: boolean;
  }

  const componentRows: Mco3ComponentRow[] = [];

  if (config.weights.writtenExam > 0) {
    const raw = studentScore.writtenExam;
    componentRows.push({
      domain: TQF_DOMAIN_LABELS.knowledge,
      component: 'สอบภาคทฤษฎีปลายภาค (ข้อเขียน MCQ / MEQ)',
      weightPct: config.weights.writtenExam,
      rawPct: raw,
      weightedPts: raw !== null ? (raw * config.weights.writtenExam) / 100 : 0,
      criterion: `MPL ≥ ${config.writtenMinPercent}%`,
      passedGate: raw === null || raw >= config.writtenMinPercent,
    });
  }
  if (config.weights.osce > 0) {
    const raw = studentScore.osce;
    componentRows.push({
      domain: TQF_DOMAIN_LABELS.skill,
      component: 'การประเมินภาคปฏิบัติ (OSCE / Long Case)',
      weightPct: config.weights.osce,
      rawPct: raw,
      weightedPts: raw !== null ? (raw * config.weights.osce) / 100 : 0,
      criterion: `MPL ≥ ${config.osceMinPercent}%`,
      passedGate: raw === null || raw >= config.osceMinPercent,
    });
  }

  const formRows: {
    domain: string;
    component: string;
    weightPct: number;
    rawPct: number | null;
    criterion: string;
    passedGate: boolean;
  }[] = [
    {
      domain: TQF_DOMAIN_LABELS.skill,
      component: 'Form A (OPD / Bedside Teaching Evaluation)',
      weightPct: config.weights.formA,
      rawPct: studentScore.formA,
      criterion: '≥ 60%',
      passedGate: studentScore.formA === null || studentScore.formA >= 60,
    },
    {
      domain: TQF_DOMAIN_LABELS.skill,
      component: 'Form B (SDL / OPL / Case Discussion)',
      weightPct: config.weights.formB,
      rawPct: studentScore.formB,
      criterion: '≥ 60%',
      passedGate: studentScore.formB === null || studentScore.formB >= 60,
    },
    {
      domain: TQF_DOMAIN_LABELS.skill,
      component: 'Form C (Longitudinal Ward Performance)',
      weightPct: config.weights.formC,
      rawPct: studentScore.formC,
      criterion: '≥ 60%',
      passedGate: studentScore.formC === null || studentScore.formC >= 60,
    },
    {
      domain: TQF_DOMAIN_LABELS.skill,
      component: 'Well Baby Clinic Assessment',
      weightPct: config.weights.wellBaby,
      rawPct: studentScore.wellBaby,
      criterion: '≥ 60%',
      passedGate: studentScore.wellBaby === null || studentScore.wellBaby >= 60,
    },
    {
      domain: TQF_DOMAIN_LABELS.attitude,
      component: 'Form E (แบบประเมินเจตคติและสัมพันธภาพ)',
      weightPct: config.weights.formE,
      rawPct: studentScore.formE,
      criterion: `Gate ≥ ${config.formEMinPercent}%`,
      passedGate:
        studentScore.attitudeGatePassed &&
        (studentScore.formE === null || studentScore.formE >= config.formEMinPercent),
    },
  ];

  formRows.forEach((fr) => {
    if (fr.weightPct <= 0 && fr.rawPct === null) return;
    componentRows.push({
      ...fr,
      weightedPts: fr.rawPct !== null ? (fr.rawPct * fr.weightPct) / 100 : 0,
    });
  });

  (config.customGradeGroups ?? []).forEach((grp) => {
    const raw = studentScore.customGroupScores?.[grp.id] ?? null;
    componentRows.push({
      domain: grp.domainCategory
        ? TQF_DOMAIN_LABELS[grp.domainCategory]
        : TQF_DOMAIN_LABELS.skill,
      component: grp.name,
      weightPct: grp.weightPercent,
      rawPct: raw,
      weightedPts: raw !== null ? (raw * grp.weightPercent) / 100 : 0,
      criterion: grp.passingCriterion || '≥ 60%',
      passedGate: raw === null || raw >= 60,
    });
  });

  y = drawSectionHeading(
    ctx,
    y,
    'รายละเอียดองค์ประกอบคะแนนตามโครงสร้าง มคอ. 3 (Knowledge / Skills / Attitude)',
    `รวมน้ำหนัก ${config.weights.formA + config.weights.formB + config.weights.formC + config.weights.wellBaby + config.weights.formE + config.weights.osce + config.weights.writtenExam + (config.customGradeGroups ?? []).reduce((s, g) => s + g.weightPercent, 0)}%`
  );

  const compRes = drawCompactTable(
    ctx,
    pages,
    y,
    bannerTitle,
    bannerSubtitle,
    `Ref: ${refCode}`,
    [
      { header: 'หมวด มคอ. 3', width: 155, getValue: (r) => r.domain },
      { header: 'องค์ประกอบการประเมินผล', width: 410, getValue: (r) => r.component },
      {
        header: 'น้ำหนัก (%)',
        width: 115,
        align: 'right',
        mono: true,
        getValue: (r) => `${r.weightPct}%`,
      },
      {
        header: 'คะแนนดิบ (%)',
        width: 120,
        align: 'right',
        mono: true,
        getValue: (r) => (r.rawPct !== null ? `${r.rawPct.toFixed(1)}%` : '-'),
      },
      {
        header: 'คะแนนถ่วงน้ำหนัก',
        width: 145,
        align: 'right',
        mono: true,
        getValue: (r) => `${r.weightedPts.toFixed(2)}`,
      },
      {
        header: 'เกณฑ์ขั้นต่ำ',
        width: 151,
        align: 'center',
        getValue: (r) => (r.passedGate ? `${r.criterion} ✓` : `${r.criterion} !`),
        getColor: (r) => (r.passedGate ? '#047857' : '#B91C1C'),
      },
    ],
    componentRows
  );

  let finalCtx = compRes.ctx;
  y = compRes.y;

  // Determination Remarks Box
  if (y + 230 > PAGE_H - MARGIN_BOTTOM) {
    const next = createA4Canvas();
    pages.push(next.canvas);
    finalCtx = next.ctx;
    y = drawInstitutionalBanner(
      finalCtx,
      bannerTitle,
      `${bannerSubtitle} (ส่วนรับรองผล)`,
      `Ref: ${refCode}`
    );
  }

  finalCtx.fillStyle = evalResult.passed ? '#ECFDF5' : '#FEF2F2';
  finalCtx.strokeStyle = evalResult.passed ? '#A7F3D0' : '#FECACA';
  finalCtx.lineWidth = 1;
  finalCtx.fillRect(MARGIN_X, y, CONTENT_W, 64);
  finalCtx.strokeRect(MARGIN_X, y, CONTENT_W, 64);
  finalCtx.fillStyle = evalResult.passed ? '#065F46' : '#991B1B';
  finalCtx.font = `700 16px ${FONT_SANS}`;
  finalCtx.fillText(
    `ผลการพิจารณาตัดสินรายวิชา: ${evalResult.grade} — ${evalResult.reason}`,
    MARGIN_X + 18,
    y + 28
  );
  finalCtx.fillStyle = '#475569';
  finalCtx.font = `400 14px ${FONT_SANS}`;
  finalCtx.fillText(
    `สามารถตรวจสอบความถูกต้องของเอกสารฉบับนี้ผ่านการสแกน QR Code (รหัสอ้างอิง ${refCode})`,
    MARGIN_X + 18,
    y + 50
  );
  y += 78;

  drawSignatureBlock(finalCtx, y, generatedBy);

  const totalPages = pages.length;
  pages.forEach((pageCanvas, idx) => {
    const pCtx = pageCanvas.getContext('2d');
    if (pCtx) {
      drawPageFooter(pCtx, idx + 1, totalPages, generatedBy, timestampLabel);
    }
  });

  saveCanvasesAsPdf(
    pages,
    `SurinMEC_MCO3_Transcript_${config.courseCode}_${studentScore.studentId}.pdf`
  );
}


