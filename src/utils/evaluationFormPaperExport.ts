import { jsPDF } from 'jspdf';
import QRCode from 'qrcode';
import {
  CourseGradingConfig,
  CustomEvaluationFormDef,
  CustomEvaluationItem,
  EvaluationFormType,
} from '../types/medicalSchool';
import {
  FORM_A_DOMAINS,
  FORM_B_ITEMS,
  FORM_C_DOMAINS,
  FORM_E_ALL_ITEMS,
  FORM_METADATA,
  getAllMergedFormItemIds,
  RubricOption,
  WELL_BABY_ITEMS,
} from '../data/evaluationFormsSchema';

export type PaperFormExportMode = 'individual' | 'group_matrix';

export interface PaperFormTopicRow {
  id: string;
  index: number;
  section?: string;
  label: string;
  sublabel?: string;
  maxScore: number;
  maxScoreLabel: string;
  allowNa?: boolean;
  isPassFailGate?: boolean;
  isCustom?: boolean;
  rubricOptions?: RubricOption[];
}

export interface PaperFormSchema {
  courseCode: string;
  courseName: string;
  formId: string;
  shortName: string;
  fullName: string;
  description: string;
  isCustomForm: boolean;
  scoringKind: 'rubric_4level' | 'numeric' | 'attitude_gate';
  rows: PaperFormTopicRow[];
  totalMaxScore: number;
  hasOverallRating: boolean;
  overallChoices: string[];
  hasLeaveAbsent: boolean;
  hasMisconductGate: boolean;
  ratingScaleSummary: string;
}

export interface PaperFormQrOptions {
  courseCode: string;
  formId: string;
  yearLevel?: string;
  group?: string;
  ward?: string;
  studentId?: string;
}

export interface PaperFormStudentSlot {
  studentId: string;
  studentName: string;
  group?: string;
  yearLevel?: string;
}

export interface ExportPaperFormPdfOptions {
  schema: PaperFormSchema;
  mode: PaperFormExportMode;
  qrUrl: string;
  refCode: string;
  wardOrUnit?: string;
  evaluatorName?: string;
  rotationStartDate?: string;
  rotationEndDate?: string;
  yearLevel?: string;
  groupName?: string;
  selectedStudent?: PaperFormStudentSlot | null;
  groupStudents?: PaperFormStudentSlot[];
  includeRubricGuide?: boolean;
}

const FONT_SANS = '"IBM Plex Sans Thai", "Plus Jakarta Sans", system-ui, sans-serif';
const FONT_MONO = '"JetBrains Mono", monospace';
const BUILT_IN_IDS: readonly EvaluationFormType[] = [
  'form_a',
  'form_b',
  'form_c',
  'well_baby',
  'form_e',
];

function isBuiltInId(formId: string): formId is EvaluationFormType {
  return (BUILT_IN_IDS as readonly string[]).includes(formId);
}

export function buildEvaluationFormRefCode(courseCode: string, formId: string): string {
  const cleanCourse = courseCode.replace(/[^A-Za-z0-9-]/g, '').toUpperCase();
  const cleanForm = formId.replace(/[^A-Za-z0-9_-]/g, '').toUpperCase();
  return `MEC-${cleanCourse}-${cleanForm}`;
}

export function buildEvaluationFormQrUrl(options: PaperFormQrOptions): string {
  const origin =
    typeof window !== 'undefined'
      ? `${window.location.origin}${window.location.pathname}`
      : 'https://mec-surin.hospital.local/';
  const params = new URLSearchParams({
    tab: 'assessment',
    subtab: 'forms',
    course: options.courseCode,
    form: options.formId,
  });
  if (options.yearLevel) params.set('year', options.yearLevel);
  if (options.group) params.set('group', options.group);
  if (options.ward && options.ward !== '__custom__') params.set('ward', options.ward);
  if (options.studentId) params.set('studentId', options.studentId);
  params.set('ref', buildEvaluationFormRefCode(options.courseCode, options.formId));
  return `${origin}?${params.toString()}`;
}

export function formatThaiIsoDateLabel(iso?: string): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}$/.test(iso)) return iso ?? '............................';
  const [y, m, d] = iso.split('-').map(Number);
  const months = [
    'ม.ค.',
    'ก.พ.',
    'มี.ค.',
    'เม.ย.',
    'พ.ค.',
    'มิ.ย.',
    'ก.ค.',
    'ส.ค.',
    'ก.ย.',
    'ต.ค.',
    'พ.ย.',
    'ธ.ค.',
  ];
  return `${d} ${months[m - 1] ?? ''} ${y + 543}`;
}

function formatThaiTimestampNow(): string {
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

function buildRubricOptionsFromItem(
  allowNa: boolean,
  customOptions?: RubricOption[]
): RubricOption[] {
  if (customOptions && customOptions.length > 0) {
    return customOptions;
  }
  const base: RubricOption[] = [
    { label: 'O (10)', score: 10, description: 'ดีเยี่ยม (Outstanding)' },
    { label: 'VS (8)', score: 8, description: 'ดีมาก (Very Satisfactory)' },
    { label: 'S (6)', score: 6, description: 'ผ่านเกณฑ์ (Satisfactory)' },
    { label: 'U (4)', score: 4, description: 'ต้องปรับปรุง (Unsatisfactory)' },
  ];
  return allowNa ? base : base;
}

export function extractPaperFormSchema(
  course: CourseGradingConfig,
  formId: string
): PaperFormSchema {
  const customForm: CustomEvaluationFormDef | undefined = !isBuiltInId(formId)
    ? (course.customForms ?? []).find((cf) => cf.id === formId)
    : undefined;

  if (customForm) {
    const enabledIds = customForm.enabledItemIds ?? customForm.items.map((i) => i.id);
    const activeItems = customForm.items.filter((it) => enabledIds.includes(it.id));
    const isRubric = customForm.scoringMode === 'rubric_10';
    const rows: PaperFormTopicRow[] = activeItems.map((it, idx) => ({
      id: it.id,
      index: idx + 1,
      section: it.section || 'หัวข้อประเมินเฉพาะรายวิชา',
      label: it.label,
      maxScore: isRubric ? 10 : it.maxScore,
      maxScoreLabel: isRubric ? 'เต็ม 10 (O/VS/S/U)' : `เต็ม ${it.maxScore}`,
      allowNa: isRubric ? it.allowNa !== false : false,
      isCustom: true,
      rubricOptions: isRubric ? buildRubricOptionsFromItem(it.allowNa !== false) : undefined,
    }));

    return {
      courseCode: course.courseCode,
      courseName: course.courseName,
      formId: customForm.id,
      shortName: customForm.shortName,
      fullName: customForm.fullName,
      description:
        customForm.description ||
        'แบบประเมินสมรรถนะเฉพาะรายวิชา ศูนย์แพทยศาสตรศึกษาชั้นคลินิก โรงพยาบาลสุรินทร์',
      isCustomForm: true,
      scoringKind: isRubric ? 'rubric_4level' : 'numeric',
      rows,
      totalMaxScore: rows.reduce((sum, r) => sum + r.maxScore, 0),
      hasOverallRating: isRubric,
      overallChoices: ['Outstanding', 'Very Satisfactory', 'Satisfactory', 'Unsatisfactory'],
      hasLeaveAbsent: false,
      hasMisconductGate: false,
      ratingScaleSummary: isRubric
        ? 'O = 10 · VS = 8 · S = 6 · U = 4 (เลือก N/A ได้หากไม่ได้สังเกต)'
        : 'ระบุคะแนนตัวเลขตามคะแนนเต็มของแต่ละหัวข้อ',
    };
  }

  const builtInType: EvaluationFormType = isBuiltInId(formId) ? formId : 'form_a';
  const meta = FORM_METADATA[builtInType];
  const enabledIds =
    course.enabledItems?.[builtInType] ?? getAllMergedFormItemIds(builtInType, course);
  const customExtraItems: CustomEvaluationItem[] = (course.customItems?.[builtInType] ?? []).filter(
    (it) => enabledIds.includes(it.id)
  );

  const rows: PaperFormTopicRow[] = [];

  if (builtInType === 'form_a') {
    FORM_A_DOMAINS.filter((d) => enabledIds.includes(d.id)).forEach((d) => {
      rows.push({
        id: d.id,
        index: rows.length + 1,
        section: 'Cross-Sectional Observation Domains',
        label: d.domainName,
        maxScore: 10,
        maxScoreLabel: 'เต็ม 10',
        allowNa: d.allowNa,
        rubricOptions: d.options,
      });
    });
  } else if (builtInType === 'form_b') {
    FORM_B_ITEMS.filter((it) => enabledIds.includes(it.id)).forEach((it) => {
      rows.push({
        id: it.id,
        index: rows.length + 1,
        section: it.section,
        label: it.label,
        maxScore: it.maxScore,
        maxScoreLabel: `เต็ม ${it.maxScore}`,
      });
    });
  } else if (builtInType === 'form_c') {
    FORM_C_DOMAINS.filter((d) => enabledIds.includes(d.id)).forEach((d) => {
      rows.push({
        id: d.id,
        index: rows.length + 1,
        section: d.section,
        label: d.domainName,
        maxScore: d.isPassFailGate ? 1 : 10,
        maxScoreLabel: d.isPassFailGate ? 'ผ่าน/ไม่ผ่าน (Gate)' : 'เต็ม 10',
        allowNa: d.allowNa,
        isPassFailGate: d.isPassFailGate,
        rubricOptions: d.options,
      });
    });
  } else if (builtInType === 'well_baby') {
    WELL_BABY_ITEMS.filter((it) => enabledIds.includes(it.id)).forEach((it) => {
      rows.push({
        id: it.id,
        index: rows.length + 1,
        section: it.group || 'หัวข้อการประเมิน Well Baby Clinic',
        label: it.label,
        sublabel: it.sublabel,
        maxScore: it.maxScore,
        maxScoreLabel: `เต็ม ${it.maxScore}`,
      });
    });
  } else {
    FORM_E_ALL_ITEMS.filter((it) => enabledIds.includes(it.id)).forEach((it) => {
      rows.push({
        id: it.id,
        index: rows.length + 1,
        section:
          it.group === 'A'
            ? 'หมวด (A) เจตคติ (ผ่าน ≥ 60%)'
            : 'หมวด (B) การสร้างสัมพันธภาพและการทำงานเป็นทีม',
        label: it.label,
        maxScore: it.maxScore,
        maxScoreLabel: `เต็ม ${it.maxScore}`,
      });
    });
  }

  const isRubricBuiltIn = builtInType === 'form_a' || builtInType === 'form_c';
  customExtraItems.forEach((it) => {
    rows.push({
      id: it.id,
      index: rows.length + 1,
      section: it.section || 'หัวข้อเพิ่มเติมประจำรายวิชา',
      label: it.label,
      maxScore: isRubricBuiltIn ? 10 : it.maxScore,
      maxScoreLabel: isRubricBuiltIn ? 'เต็ม 10 (Rubric)' : `เต็ม ${it.maxScore}`,
      allowNa: isRubricBuiltIn ? it.allowNa !== false : false,
      isCustom: true,
      rubricOptions: isRubricBuiltIn ? buildRubricOptionsFromItem(it.allowNa !== false) : undefined,
    });
  });

  const totalMaxScore = rows
    .filter((r) => !r.isPassFailGate)
    .reduce((sum, r) => sum + r.maxScore, 0);

  return {
    courseCode: course.courseCode,
    courseName: course.courseName,
    formId: builtInType,
    shortName: meta.shortName,
    fullName: meta.fullName,
    description: meta.description,
    isCustomForm: false,
    scoringKind: isRubricBuiltIn
      ? 'rubric_4level'
      : builtInType === 'form_e'
        ? 'attitude_gate'
        : 'numeric',
    rows,
    totalMaxScore,
    hasOverallRating: builtInType === 'form_a' || builtInType === 'form_c',
    overallChoices: ['Outstanding', 'Very Satisfactory', 'Satisfactory', 'Unsatisfactory'],
    hasLeaveAbsent: builtInType === 'form_c',
    hasMisconductGate: builtInType === 'form_e',
    ratingScaleSummary:
      builtInType === 'form_a'
        ? 'O = 10 · VS = 8 · S = 6 · U = 4 (เลือก N/A ได้ในข้อ 1–7)'
        : builtInType === 'form_c'
          ? 'O = 10 · VS = 8 · S = 6 · U = 4 · ข้อ 7 และ 12 เป็นเกณฑ์ ผ่าน/ไม่ผ่าน (Gate)'
          : builtInType === 'well_baby'
            ? 'เกณฑ์ประเมินผลรวม: O (≥90%) · M (75–89%) · S (60–74%) · U (<60%)'
            : builtInType === 'form_e'
              ? 'เกณฑ์ผ่านเจตคติ: หมวด A ≥ 60% และไม่มีพฤติกรรมผิดวินัยร้ายแรง'
              : 'ประเมินเป็นคะแนนเต็มตามหัวข้อ (รวมคะแนนแล้วเทียบเกณฑ์ร้อยละ)',
  };
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  const clean = String(text ?? '');
  if (ctx.measureText(clean).width <= maxWidth) return clean;
  let trimmed = clean;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}…`;
}

function wrapTextLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  const clean = String(text ?? '').trim();
  if (!clean) return [];
  const words = clean.split(/\s+/);
  const lines: string[] = [];
  let current = '';

  const pushWordWithCharSplit = (word: string) => {
    let chunk = '';
    for (const ch of word) {
      if (ctx.measureText(chunk + ch).width > maxWidth && chunk.length > 0) {
        lines.push(chunk);
        chunk = ch;
      } else {
        chunk += ch;
      }
    }
    return chunk;
  };

  for (const w of words) {
    const candidate = current ? `${current} ${w}` : w;
    if (ctx.measureText(candidate).width <= maxWidth) {
      current = candidate;
    } else {
      if (current) lines.push(current);
      if (ctx.measureText(w).width > maxWidth) {
        current = pushWordWithCharSplit(w);
      } else {
        current = w;
      }
    }
  }
  if (current) lines.push(current);
  return lines;
}

function loadImageElement(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (err) => reject(err);
    img.src = src;
  });
}

function drawCheckbox(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size = 16
) {
  ctx.strokeStyle = '#334155';
  ctx.lineWidth = 1.6;
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(x, y, size, size);
  ctx.strokeRect(x, y, size, size);
}

function drawFormFooter(
  ctx: CanvasRenderingContext2D,
  pageW: number,
  pageH: number,
  marginX: number,
  pageIndex: number,
  totalPages: number,
  refCode: string,
  timestampLabel: string
) {
  const y = pageH - 38;
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(marginX, y - 20);
  ctx.lineTo(pageW - marginX, y - 20);
  ctx.stroke();

  ctx.fillStyle = '#64748B';
  ctx.font = `400 14px ${FONT_SANS}`;
  ctx.textAlign = 'left';
  ctx.fillText(
    fitText(
      ctx,
      `แบบฟอร์มกระดาษสำรอง (Offline Paper Fallback) · รหัสอ้างอิง ${refCode} · พิมพ์เมื่อ ${timestampLabel}`,
      pageW - marginX * 2 - 140
    ),
    marginX,
    y
  );

  ctx.textAlign = 'right';
  ctx.fillText(`หน้า ${pageIndex} / ${totalPages}`, pageW - marginX, y);
  ctx.textAlign = 'left';
}

export async function exportEvaluationPaperFormPdf(
  options: ExportPaperFormPdfOptions
): Promise<void> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready;
  }

  const {
    schema,
    mode,
    qrUrl,
    refCode,
    wardOrUnit,
    evaluatorName,
    rotationStartDate,
    rotationEndDate,
    yearLevel,
    groupName,
    selectedStudent,
    groupStudents = [],
    includeRubricGuide = true,
  } = options;

  const qrDataUrl = await QRCode.toDataURL(qrUrl, {
    width: 260,
    margin: 1,
    color: { dark: '#032C22', light: '#FFFFFF' },
  });
  const qrImg = await loadImageElement(qrDataUrl);
  const timestampLabel = formatThaiTimestampNow();

  const isLandscape = mode === 'group_matrix';
  const PAGE_W = isLandscape ? 1754 : 1240;
  const PAGE_H = isLandscape ? 1240 : 1754;
  const MARGIN_X = 64;
  const MARGIN_TOP = 56;
  const MARGIN_BOTTOM = 74;
  const CONTENT_W = PAGE_W - MARGIN_X * 2;

  const pages: { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D }[] = [];

  const createPage = () => {
    const canvas = document.createElement('canvas');
    canvas.width = PAGE_W;
    canvas.height = PAGE_H;
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      throw new Error('ไม่สามารถสร้าง Canvas สำหรับ PDF ได้');
    }
    ctx.fillStyle = '#FFFFFF';
    ctx.fillRect(0, 0, PAGE_W, PAGE_H);
    pages.push({ canvas, ctx });
    return { canvas, ctx };
  };

  let { ctx } = createPage();
  let y = MARGIN_TOP;

  const ensureSpace = (neededH: number, repeatHeaderFn?: () => void) => {
    if (y + neededH > PAGE_H - MARGIN_BOTTOM) {
      const next = createPage();
      ctx = next.ctx;
      y = MARGIN_TOP;
      // Draw mini header strip on continuation pages
      ctx.fillStyle = '#032C22';
      ctx.fillRect(MARGIN_X, y, CONTENT_W, 5);
      y += 22;
      ctx.fillStyle = '#032C22';
      ctx.font = `700 18px ${FONT_SANS}`;
      ctx.fillText(
        fitText(ctx, `${schema.courseCode} · ${schema.shortName} (${refCode})`, CONTENT_W - 200),
        MARGIN_X,
        y
      );
      ctx.fillStyle = '#64748B';
      ctx.font = `500 15px ${FONT_SANS}`;
      ctx.textAlign = 'right';
      ctx.fillText(
        mode === 'individual' ? 'แบบประเมินรายบุคคล (ต่อ)' : 'แบบฟอร์มลงคะแนนรายกลุ่ม (ต่อ)',
        PAGE_W - MARGIN_X,
        y
      );
      ctx.textAlign = 'left';
      y += 14;
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(MARGIN_X, y);
      ctx.lineTo(PAGE_W - MARGIN_X, y);
      ctx.stroke();
      y += 18;
      if (repeatHeaderFn) repeatHeaderFn();
    }
  };

  // Top Header Banner + Embedded QR Box
  ctx.fillStyle = '#032C22';
  ctx.fillRect(MARGIN_X, y, CONTENT_W, 8);
  ctx.fillStyle = '#C89B3C';
  ctx.fillRect(MARGIN_X, y + 8, CONTENT_W, 3);
  y += 24;

  const qrBoxW = 196;
  const qrBoxH = 198;
  const qrBoxX = PAGE_W - MARGIN_X - qrBoxW;
  const qrBoxY = y;
  const headerTextW = CONTENT_W - qrBoxW - 24;

  // QR Box
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(qrBoxX, qrBoxY, qrBoxW, qrBoxH);
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 1.4;
  ctx.strokeRect(qrBoxX, qrBoxY, qrBoxW, qrBoxH);

  const qrDrawSize = 134;
  ctx.drawImage(qrImg, qrBoxX + (qrBoxW - qrDrawSize) / 2, qrBoxY + 10, qrDrawSize, qrDrawSize);

  ctx.fillStyle = '#032C22';
  ctx.font = `700 13px ${FONT_MONO}`;
  ctx.textAlign = 'center';
  ctx.fillText(fitText(ctx, refCode, qrBoxW - 14), qrBoxX + qrBoxW / 2, qrBoxY + 162);
  ctx.fillStyle = '#334155';
  ctx.font = `500 12px ${FONT_SANS}`;
  ctx.fillText('สแกน QR เพื่อเปิดฟอร์มออนไลน์', qrBoxX + qrBoxW / 2, qrBoxY + 180);
  ctx.textAlign = 'left';

  // Institutional Title & Form Info on Left
  ctx.fillStyle = '#006B52';
  ctx.font = `600 17px ${FONT_SANS}`;
  ctx.fillText(
    'ศูนย์แพทยศาสตรศึกษาชั้นคลินิก โรงพยาบาลสุรินทร์ · โครงการ CPIRD',
    MARGIN_X,
    y + 18
  );

  ctx.fillStyle = '#0F172A';
  ctx.font = `700 26px ${FONT_SANS}`;
  const titleLines = wrapTextLines(ctx, schema.fullName, headerTextW);
  let titleY = y + 52;
  titleLines.slice(0, 2).forEach((ln) => {
    ctx.fillText(ln, MARGIN_X, titleY);
    titleY += 32;
  });

  ctx.fillStyle = '#334155';
  ctx.font = `500 17px ${FONT_SANS}`;
  ctx.fillText(
    fitText(ctx, `รายวิชา: ${schema.courseCode} · ${schema.courseName}`, headerTextW),
    MARGIN_X,
    titleY + 4
  );
  titleY += 28;

  ctx.fillStyle = '#475569';
  ctx.font = `400 15px ${FONT_SANS}`;
  ctx.fillText(
    fitText(ctx, `เกณฑ์คะแนน: ${schema.ratingScaleSummary}`, headerTextW),
    MARGIN_X,
    titleY + 4
  );

  y = Math.max(qrBoxY + qrBoxH + 16, titleY + 26);

  // Student / Rotation Metadata Box
  const wardDisplay =
    wardOrUnit && wardOrUnit !== '__custom__' ? wardOrUnit : '................................................';
  const evalDisplay = evaluatorName?.trim() || '................................................';
  const dateSpanDisplay =
    rotationStartDate && rotationEndDate
      ? `${formatThaiIsoDateLabel(rotationStartDate)} – ${formatThaiIsoDateLabel(rotationEndDate)}`
      : '........ / ........ / ........ ถึง ........ / ........ / ........';

  const metaBoxH = mode === 'individual' ? 104 : 74;
  ctx.fillStyle = '#F8FAFC';
  ctx.fillRect(MARGIN_X, y, CONTENT_W, metaBoxH);
  ctx.strokeStyle = '#CBD5E1';
  ctx.lineWidth = 1.2;
  ctx.strokeRect(MARGIN_X, y, CONTENT_W, metaBoxH);

  ctx.fillStyle = '#0F172A';
  ctx.font = `500 16px ${FONT_SANS}`;

  if (mode === 'individual') {
    const colMid = MARGIN_X + CONTENT_W * 0.52;
    const studentNameStr =
      selectedStudent?.studentName || '...................................................................';
    const studentIdStr = selectedStudent?.studentId || '............................';
    const yearGroupStr = selectedStudent
      ? `ปีที่ ${selectedStudent.yearLevel ?? yearLevel ?? '-'} · ${selectedStudent.group ?? groupName ?? '-'}`
      : `ปีที่ ${yearLevel ?? '....'} · กลุ่ม ${groupName ?? '........'}`;

    ctx.fillText(fitText(ctx, `ชื่อ-สกุล นศพ.: ${studentNameStr}`, CONTENT_W * 0.5 - 24), MARGIN_X + 16, y + 28);
    ctx.fillText(fitText(ctx, `รหัส นศพ.: ${studentIdStr}   (${yearGroupStr})`, CONTENT_W * 0.48 - 20), colMid, y + 28);
    ctx.fillText(fitText(ctx, `Ward / คลินิก: ${wardDisplay}`, CONTENT_W * 0.5 - 24), MARGIN_X + 16, y + 58);
    ctx.fillText(fitText(ctx, `ช่วงปฏิบัติงาน: ${dateSpanDisplay}`, CONTENT_W * 0.48 - 20), colMid, y + 58);
    ctx.fillText(fitText(ctx, `อาจารย์ผู้ประเมิน: ${evalDisplay}`, CONTENT_W - 32), MARGIN_X + 16, y + 88);
  } else {
    const colMid = MARGIN_X + CONTENT_W * 0.5;
    ctx.fillText(
      fitText(
        ctx,
        `ชั้นปี / กลุ่ม: ชั้นปีที่ ${yearLevel ?? '-'} · ${groupName ?? '-'}   |   Ward / คลินิก: ${wardDisplay}`,
        CONTENT_W * 0.49
      ),
      MARGIN_X + 16,
      y + 28
    );
    ctx.fillText(
      fitText(ctx, `ช่วงวันที่ปฏิบัติงาน: ${dateSpanDisplay}`, CONTENT_W * 0.48),
      colMid,
      y + 28
    );
    ctx.fillText(
      fitText(ctx, `อาจารย์ผู้ประเมิน: ${evalDisplay}   |   จำนวนนักศึกษา: ${groupStudents.length} คน`, CONTENT_W - 32),
      MARGIN_X + 16,
      y + 56
    );
  }

  y += metaBoxH + 18;

  if (mode === 'individual') {
    // Individual Mode Table
    const colTopicW = schema.scoringKind === 'rubric_4level' ? CONTENT_W * 0.56 : CONTENT_W * 0.72;
    const colScoreW = CONTENT_W - colTopicW;

    const drawIndTableHeader = () => {
      ctx.fillStyle = '#032C22';
      ctx.fillRect(MARGIN_X, y, CONTENT_W, 38);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `600 16px ${FONT_SANS}`;
      ctx.fillText('หัวข้อ / สมรรถนะที่ประเมิน', MARGIN_X + 14, y + 24);
      ctx.fillText(
        schema.scoringKind === 'rubric_4level' ? 'ระดับคะแนน (ทำเครื่องหมาย ✓)' : 'คะแนนที่ได้ / เต็ม',
        MARGIN_X + colTopicW + 14,
        y + 24
      );
      y += 38;
    };

    drawIndTableHeader();

    let lastSection = '';
    schema.rows.forEach((row, idx) => {
      if (row.section && row.section !== lastSection) {
        lastSection = row.section;
        ensureSpace(34, drawIndTableHeader);
        ctx.fillStyle = '#E2ECE9';
        ctx.fillRect(MARGIN_X, y, CONTENT_W, 30);
        ctx.strokeStyle = '#CBD5E1';
        ctx.lineWidth = 1;
        ctx.strokeRect(MARGIN_X, y, CONTENT_W, 30);
        ctx.fillStyle = '#032C22';
        ctx.font = `700 15px ${FONT_SANS}`;
        ctx.fillText(fitText(ctx, row.section, CONTENT_W - 24), MARGIN_X + 12, y + 20);
        y += 30;
      }

      ctx.font = `500 16px ${FONT_SANS}`;
      const labelLines = wrapTextLines(ctx, row.label, colTopicW - 26);
      ctx.font = `400 13px ${FONT_SANS}`;
      const subLines = row.sublabel ? wrapTextLines(ctx, row.sublabel, colTopicW - 26) : [];
      const rowH = Math.max(46, 18 + labelLines.length * 22 + subLines.length * 18);

      ensureSpace(rowH, drawIndTableHeader);

      ctx.fillStyle = idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF';
      ctx.fillRect(MARGIN_X, y, CONTENT_W, rowH);
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1;
      ctx.strokeRect(MARGIN_X, y, CONTENT_W, rowH);
      ctx.beginPath();
      ctx.moveTo(MARGIN_X + colTopicW, y);
      ctx.lineTo(MARGIN_X + colTopicW, y + rowH);
      ctx.stroke();

      // Topic text
      ctx.fillStyle = '#0F172A';
      ctx.font = `500 16px ${FONT_SANS}`;
      let ly = y + 24;
      labelLines.forEach((ln) => {
        ctx.fillText(ln, MARGIN_X + 14, ly);
        ly += 22;
      });
      if (subLines.length > 0) {
        ctx.fillStyle = '#475569';
        ctx.font = `400 13px ${FONT_SANS}`;
        subLines.forEach((sln) => {
          ctx.fillText(sln, MARGIN_X + 14, ly);
          ly += 18;
        });
      }

      // Score control cell
      const sx = MARGIN_X + colTopicW + 14;
      const midY = y + rowH / 2;
      ctx.fillStyle = '#0F172A';
      ctx.font = `500 15px ${FONT_SANS}`;

      if (row.isPassFailGate) {
        drawCheckbox(ctx, sx, midY - 8, 16);
        ctx.fillText('ผ่าน (Pass)', sx + 24, midY + 5);
        drawCheckbox(ctx, sx + 145, midY - 8, 16);
        ctx.fillText('ไม่ผ่าน (Fail)', sx + 169, midY + 5);
      } else if (schema.scoringKind === 'rubric_4level') {
        const opts = ['O(10)', 'VS(8)', 'S(6)', 'U(4)'];
        let ox = sx;
        opts.forEach((op) => {
          drawCheckbox(ctx, ox, midY - 8, 15);
          ctx.fillText(op, ox + 20, midY + 5);
          ox += 82;
        });
        if (row.allowNa) {
          drawCheckbox(ctx, ox, midY - 8, 15);
          ctx.fillText('N/A', ox + 20, midY + 5);
        }
      } else {
        ctx.font = `500 16px ${FONT_SANS}`;
        ctx.fillText('____________', sx + 10, midY + 5);
        ctx.fillStyle = '#475569';
        ctx.font = `600 16px ${FONT_MONO}`;
        ctx.fillText(`/ ${row.maxScore}`, sx + 146, midY + 5);
      }

      y += rowH;
    });

    // Summary / Overall / Gate Box
    ensureSpace(195);
    y += 16;

    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(MARGIN_X, y, CONTENT_W, 66);
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 1.2;
    ctx.strokeRect(MARGIN_X, y, CONTENT_W, 66);
    ctx.fillStyle = '#0F172A';
    ctx.font = `700 16px ${FONT_SANS}`;

    if (schema.hasOverallRating) {
      ctx.fillText('ผลการประเมินภาพรวม (Overall):', MARGIN_X + 16, y + 26);
      let cx = MARGIN_X + 265;
      schema.overallChoices.forEach((ch) => {
        drawCheckbox(ctx, cx, y + 12, 16);
        ctx.font = `500 15px ${FONT_SANS}`;
        ctx.fillText(ch, cx + 22, y + 25);
        cx += 205;
      });
      if (schema.hasLeaveAbsent) {
        ctx.font = `500 15px ${FONT_SANS}`;
        ctx.fillText('จำนวนวันลา: ________ วัน     ขาดปฏิบัติงาน: ________ วัน', MARGIN_X + 16, y + 54);
      } else {
        ctx.font = `500 15px ${FONT_SANS}`;
        ctx.fillText(
          `คะแนนรวมที่ได้: ____________ / ${schema.totalMaxScore} คะแนน`,
          MARGIN_X + 16,
          y + 54
        );
      }
    } else if (schema.hasMisconductGate) {
      ctx.fillText(
        `คะแนนรวมที่ได้: ____________ / ${schema.totalMaxScore} คะแนน`,
        MARGIN_X + 16,
        y + 26
      );
      drawCheckbox(ctx, MARGIN_X + 16, y + 38, 16);
      ctx.font = `500 15px ${FONT_SANS}`;
      ctx.fillText(
        'พบพฤติกรรมผิดวินัยร้ายแรง / ขาดจริยธรรมวิชาชีพ (ปรับตกเกณฑ์เจตคติ)',
        MARGIN_X + 40,
        y + 52
      );
    } else {
      ctx.fillText(
        `คะแนนรวมสุทธิ: ____________ / ${schema.totalMaxScore} คะแนน   (คิดเป็น ____________ %)`,
        MARGIN_X + 16,
        y + 40
      );
    }
    y += 82;

    // Feedback & Signature block
    ensureSpace(175);
    ctx.fillStyle = '#0F172A';
    ctx.font = `600 16px ${FONT_SANS}`;
    ctx.fillText('ข้อเสนอแนะและจุดที่ควรพัฒนาเพิ่มเติม (Feedback):', MARGIN_X, y + 14);
    y += 28;
    for (let i = 0; i < 3; i += 1) {
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(MARGIN_X, y + i * 28);
      ctx.lineTo(PAGE_W - MARGIN_X, y + i * 28);
      ctx.stroke();
    }
    y += 96;

    ctx.fillStyle = '#0F172A';
    ctx.font = `500 16px ${FONT_SANS}`;
    ctx.fillText(
      'ลงชื่อ ............................................................ อาจารย์ผู้ประเมิน',
      MARGIN_X,
      y
    );
    ctx.fillText('วันที่ประเมิน ........ / ........ / ........', PAGE_W - MARGIN_X - 270, y);
    y += 28;

    // Optional Rubric Anchor Guide on Individual Sheet
    if (includeRubricGuide && schema.scoringKind === 'rubric_4level') {
      const rubricRows = schema.rows.filter((r) => r.rubricOptions && r.rubricOptions.length > 0);
      if (rubricRows.length > 0) {
        ensureSpace(90);
        y += 14;
        ctx.fillStyle = '#032C22';
        ctx.font = `700 17px ${FONT_SANS}`;
        ctx.fillText('ภาคผนวก: คำอธิบายเกณฑ์การให้คะแนนแต่ละด้าน (Rubric Criteria)', MARGIN_X, y);
        y += 24;

        rubricRows.forEach((r) => {
          const lineDesc = (r.rubricOptions ?? [])
            .map((op) => `${op.label}: ${op.description}`)
            .join('  |  ');
          ctx.font = `400 13px ${FONT_SANS}`;
          const lines = wrapTextLines(ctx, `${r.label} — ${lineDesc}`, CONTENT_W - 20);
          ensureSpace(lines.length * 18 + 14);
          ctx.fillStyle = '#334155';
          lines.forEach((ln) => {
            ctx.fillText(ln, MARGIN_X + 8, y);
            y += 18;
          });
          y += 6;
        });
      }
    }
  } else {
    // Group Matrix Mode (A4 Landscape)
    const roster: PaperFormStudentSlot[] =
      groupStudents.length > 0
        ? groupStudents
        : Array.from({ length: 8 }, (_, idx) => ({
            studentId: '',
            studentName: `${idx + 1}. ................................................`,
          }));

    const topicCount = schema.rows.length;
    const colNoW = 46;
    const colStudentW = 290;
    const colTotalW = 92;
    const colFeedbackW = 190;
    const availableTopicW = CONTENT_W - colNoW - colStudentW - colTotalW - colFeedbackW;
    const perTopicW = Math.max(46, Math.floor(availableTopicW / Math.max(1, topicCount)));
    const actualTableW = colNoW + colStudentW + perTopicW * topicCount + colTotalW + colFeedbackW;

    const drawMatrixHeader = () => {
      ctx.fillStyle = '#032C22';
      ctx.fillRect(MARGIN_X, y, actualTableW, 48);
      ctx.fillStyle = '#FFFFFF';
      ctx.font = `600 15px ${FONT_SANS}`;
      ctx.fillText('#', MARGIN_X + 16, y + 30);
      ctx.fillText('รหัส / ชื่อ-สกุล นศพ.', MARGIN_X + colNoW + 10, y + 30);

      let cx = MARGIN_X + colNoW + colStudentW;
      ctx.textAlign = 'center';
      schema.rows.forEach((row) => {
        ctx.font = `700 14px ${FONT_MONO}`;
        ctx.fillText(`ข้อ ${row.index}`, cx + perTopicW / 2, y + 21);
        ctx.font = `400 12px ${FONT_SANS}`;
        ctx.fillText(
          row.isPassFailGate ? 'ผ่าน/ไม่' : `(${row.maxScore})`,
          cx + perTopicW / 2,
          y + 39
        );
        cx += perTopicW;
      });
      ctx.font = `600 14px ${FONT_SANS}`;
      ctx.fillText(`รวม (${schema.totalMaxScore})`, cx + colTotalW / 2, y + 30);
      cx += colTotalW;
      ctx.textAlign = 'left';
      ctx.fillText('ข้อเสนอแนะ', cx + 10, y + 30);
      y += 48;
    };

    drawMatrixHeader();

    roster.forEach((st, rIdx) => {
      const rowH = 44;
      ensureSpace(rowH, drawMatrixHeader);

      ctx.fillStyle = rIdx % 2 === 1 ? '#F8FAFC' : '#FFFFFF';
      ctx.fillRect(MARGIN_X, y, actualTableW, rowH);
      ctx.strokeStyle = '#CBD5E1';
      ctx.lineWidth = 1;
      ctx.strokeRect(MARGIN_X, y, actualTableW, rowH);

      // Vertical borders
      let vx = MARGIN_X + colNoW;
      ctx.beginPath();
      ctx.moveTo(vx, y);
      ctx.lineTo(vx, y + rowH);
      vx += colStudentW;
      ctx.moveTo(vx, y);
      ctx.lineTo(vx, y + rowH);
      schema.rows.forEach(() => {
        vx += perTopicW;
        ctx.moveTo(vx, y);
        ctx.lineTo(vx, y + rowH);
      });
      vx += colTotalW;
      ctx.moveTo(vx, y);
      ctx.lineTo(vx, y + rowH);
      ctx.stroke();

      ctx.fillStyle = '#334155';
      ctx.font = `600 14px ${FONT_MONO}`;
      ctx.fillText(String(rIdx + 1), MARGIN_X + 14, y + 27);

      ctx.fillStyle = '#0F172A';
      ctx.font = `500 14px ${FONT_SANS}`;
      const stLabel = st.studentId ? `${st.studentId} ${st.studentName}` : st.studentName;
      ctx.fillText(fitText(ctx, stLabel, colStudentW - 18), MARGIN_X + colNoW + 10, y + 27);

      y += rowH;
    });

    // Topic Key Legend below Matrix
    y += 18;
    ensureSpace(80);
    ctx.fillStyle = '#032C22';
    ctx.font = `700 15px ${FONT_SANS}`;
    ctx.fillText('คำอธิบายหัวข้อประเมินตามหมายเลขคอลัมน์:', MARGIN_X, y);
    y += 22;

    const colLegendW = CONTENT_W / 2 - 12;
    for (let i = 0; i < schema.rows.length; i += 2) {
      const leftItem = schema.rows[i];
      const rightItem = schema.rows[i + 1];
      ensureSpace(24);
      ctx.fillStyle = '#334155';
      ctx.font = `400 13px ${FONT_SANS}`;
      ctx.fillText(
        fitText(ctx, `ข้อ ${leftItem.index}: ${leftItem.label} (${leftItem.maxScoreLabel})`, colLegendW),
        MARGIN_X,
        y
      );
      if (rightItem) {
        ctx.fillText(
          fitText(ctx, `ข้อ ${rightItem.index}: ${rightItem.label} (${rightItem.maxScoreLabel})`, colLegendW),
          MARGIN_X + colLegendW + 24,
          y
        );
      }
      y += 20;
    }

    ensureSpace(46);
    y += 16;
    ctx.fillStyle = '#0F172A';
    ctx.font = `500 15px ${FONT_SANS}`;
    ctx.fillText(
      'ลงชื่อ ............................................................ อาจารย์ผู้ประเมิน',
      MARGIN_X,
      y
    );
    ctx.fillText('วันที่ประเมิน ........ / ........ / ........', PAGE_W - MARGIN_X - 270, y);
  }

  // Footer across all pages
  const totalPages = pages.length;
  pages.forEach((p, idx) => {
    drawFormFooter(
      p.ctx,
      PAGE_W,
      PAGE_H,
      MARGIN_X,
      idx + 1,
      totalPages,
      refCode,
      timestampLabel
    );
  });

  const pdf = new jsPDF({
    orientation: isLandscape ? 'landscape' : 'portrait',
    unit: 'pt',
    format: 'a4',
    compress: true,
  });
  const pdfW = pdf.internal.pageSize.getWidth();
  const pdfH = pdf.internal.pageSize.getHeight();
  pages.forEach((p, idx) => {
    if (idx > 0) pdf.addPage();
    pdf.addImage(p.canvas.toDataURL('image/png'), 'PNG', 0, 0, pdfW, pdfH, undefined, 'FAST');
  });

  const safeCourse = schema.courseCode.replace(/[^A-Za-z0-9-_]/g, '');
  const safeForm = schema.formId.replace(/[^A-Za-z0-9-_]/g, '');
  const modeSuffix = mode === 'group_matrix' ? 'GroupMatrix' : 'PaperForm';
  pdf.save(`MEC-Surin_${safeCourse}_${safeForm}_${modeSuffix}.pdf`);
}
