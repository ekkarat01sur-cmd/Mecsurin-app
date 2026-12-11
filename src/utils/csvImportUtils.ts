import {
  AcademicYearLevel,
  ActivityCalendarCategory,
  ActivityCalendarEvent,
  Announcement,
  ClinicalDepartment,
  ClinicalPersonnelCategory,
  ClinicalPersonnelRecord,
  ClinicalReferenceMaterial,
  CohortStudentRecord,
  DutyShift,
  ExecutiveLeaderRecord,
  ExecutiveTier,
  OsceExam,
  PersonnelYearTag,
  RoomResource,
  SupportStaffDivision,
  SupportStaffRecord,
} from '../types/medicalSchool';
import { sanitizeAvatarUrlInput } from './imageUtils';

export type CsvImportPresetKey =
  | 'cohortStudents'
  | 'clinicalPersonnel'
  | 'supportStaff'
  | 'executives'
  | 'departments'
  | 'shifts'
  | 'activityEvents'
  | 'announcements'
  | 'exams'
  | 'rooms'
  | 'referenceMaterials';

export type CsvImportMode = 'upsert' | 'skip_duplicates' | 'replace';

export interface CsvParsedSheet {
  headers: string[];
  rows: Array<{ rowNumber: number; data: Record<string, string> }>;
}

export interface CsvRowParseResult<T> {
  item?: T;
  error?: string;
}

export interface CsvEntityConfig<T> {
  key: CsvImportPresetKey;
  label: string;
  description: string;
  sampleFilename: string;
  headers: string[];
  headerHints: Array<{ key: string; label: string; required?: boolean }>;
  sampleRows: string[][];
  getId: (item: T) => string;
  parseRow: (raw: Record<string, string>, rowNumber: number) => CsvRowParseResult<T>;
  previewColumns: Array<{ label: string; render: (item: T) => string }>;
}

export function escapeCsvCell(value: string): string {
  const safe = value.replace(/"/g, '""');
  return `"${safe}"`;
}

export function buildCsvString(headers: string[], rows: string[][]): string {
  const bom = '\uFEFF';
  const lines = [headers, ...rows].map((row) =>
    row.map((cell) => escapeCsvCell(String(cell ?? ''))).join(',')
  );
  return bom + lines.join('\r\n');
}

export function downloadSampleCsv(
  filename: string,
  headers: string[],
  sampleRows: string[][]
): void {
  const csv = buildCsvString(headers, sampleRows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export function downloadCsvFile(
  filename: string,
  headers: string[],
  rows: string[][]
): void {
  downloadSampleCsv(filename, headers, rows);
}

function escapeHtmlCell(value: string): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function downloadExcelHtmlFile(
  filename: string,
  sheetTitle: string,
  subtitle: string,
  headers: string[],
  rows: string[][]
): void {
  const thCells = headers
    .map(
      (h) =>
        `<th style="background:#006B52;color:#FFFFFF;font-weight:bold;padding:8px 10px;border:1px solid #CBD5E1;text-align:left;white-space:nowrap;">${escapeHtmlCell(h)}</th>`
    )
    .join('');

  const bodyRows = rows
    .map((row, idx) => {
      const bg = idx % 2 === 1 ? '#F8FAFC' : '#FFFFFF';
      const tds = row
        .map(
          (cell) =>
            `<td style="padding:6px 10px;border:1px solid #CBD5E1;background:${bg};vertical-align:top;mso-number-format:'\\@';">${escapeHtmlCell(cell)}</td>`
        )
        .join('');
      return `<tr>${tds}</tr>`;
    })
    .join('');

  const colSpan = Math.max(1, headers.length);
  const html = `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel" xmlns="http://www.w3.org/TR/REC-html40">
<head>
<meta charset="UTF-8" />
<style>
  body { font-family: 'Sarabun', 'TH SarabunPSK', 'Tahoma', sans-serif; font-size: 12pt; }
  table { border-collapse: collapse; width: 100%; }
</style>
</head>
<body>
<table>
  <tr>
    <td colspan="${colSpan}" style="font-size:14pt;font-weight:bold;color:#032C22;padding:10px;border:none;">${escapeHtmlCell(sheetTitle)}</td>
  </tr>
  <tr>
    <td colspan="${colSpan}" style="font-size:10pt;color:#475569;padding:0 10px 10px 10px;border:none;">${escapeHtmlCell(subtitle)}</td>
  </tr>
  <thead><tr>${thCells}</tr></thead>
  <tbody>${bodyRows}</tbody>
</table>
</body>
</html>`;

  const blob = new Blob(['\uFEFF', html], {
    type: 'application/vnd.ms-excel;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename.endsWith('.xls') ? filename : `${filename}.xls`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

/**
 * RFC 4180 compliant CSV parser supporting UTF-8 BOM, quoted commas,
 * escaped quotes (""), and CRLF/LF newlines.
 */
export function parseCsvContent(rawText: string): CsvParsedSheet {
  const cleaned = rawText.replace(/^\uFEFF/, '');
  const matrix: string[][] = [];
  let currentRow: string[] = [];
  let currentField = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i += 1) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"') {
        if (next === '"') {
          currentField += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        currentField += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      currentRow.push(currentField.trim());
      currentField = '';
    } else if (ch === '\r' && next === '\n') {
      currentRow.push(currentField.trim());
      matrix.push(currentRow);
      currentRow = [];
      currentField = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      currentRow.push(currentField.trim());
      matrix.push(currentRow);
      currentRow = [];
      currentField = '';
    } else {
      currentField += ch;
    }
  }

  if (currentField.length > 0 || currentRow.length > 0) {
    currentRow.push(currentField.trim());
    matrix.push(currentRow);
  }

  const nonEmptyRows = matrix.filter((r) => r.some((cell) => cell.trim() !== ''));
  if (nonEmptyRows.length === 0) {
    return { headers: [], rows: [] };
  }

  const headers = nonEmptyRows[0].map((h) => h.trim());
  const rows: Array<{ rowNumber: number; data: Record<string, string> }> = [];

  for (let r = 1; r < nonEmptyRows.length; r += 1) {
    const rowCells = nonEmptyRows[r];
    const record: Record<string, string> = {};
    for (let c = 0; c < headers.length; c += 1) {
      const key = headers[c];
      if (!key) continue;
      record[key] = (rowCells[c] ?? '').trim();
    }
    rows.push({ rowNumber: r + 1, data: record });
  }

  return { headers, rows };
}

function pickField(raw: Record<string, string>, aliases: string[]): string {
  const lowerMap = new Map<string, string>();
  for (const [k, v] of Object.entries(raw)) {
    lowerMap.set(k.trim().toLowerCase(), v);
  }
  for (const alias of aliases) {
    const direct = raw[alias];
    if (direct !== undefined && direct !== '') return direct.trim();
    const lowered = lowerMap.get(alias.toLowerCase());
    if (lowered !== undefined && lowered !== '') return lowered.trim();
  }
  return '';
}

function normalizeStudentYear(raw: string): AcademicYearLevel {
  const s = raw.trim();
  if (s.includes('6')) return '6';
  if (s.includes('5')) return '5';
  return '4';
}

function normalizePersonnelCategory(raw: string): ClinicalPersonnelCategory {
  const s = raw.trim().toLowerCase();
  if (s.includes('preceptor') || s.includes('พี่เลี้ยง') || s.includes('อาจารย์')) {
    return 'preceptor';
  }
  if (s.includes('resident') || s.includes('ประจำบ้าน') || s.includes('แพทย์ใช้ทุนเฉพาะทาง')) {
    return 'resident';
  }
  return 'intern';
}

function normalizePersonnelYear(raw: string, cat: ClinicalPersonnelCategory): PersonnelYearTag {
  const s = raw.trim();
  if (s === 'ปี 1' || s === 'ปี 2' || s === 'ปี 3' || s === 'ดูแลปี 4' || s === 'ดูแลปี 5' || s === 'ดูแลปี 6 (Extern)' || s === 'ประจำกลุ่มงาน') {
    return s;
  }
  if (s.includes('1')) return 'ปี 1';
  if (s.includes('2')) return 'ปี 2';
  if (s.includes('3')) return 'ปี 3';
  if (s.includes('6')) return 'ดูแลปี 6 (Extern)';
  if (s.includes('5')) return 'ดูแลปี 5';
  if (s.includes('4')) return 'ดูแลปี 4';
  return cat === 'preceptor' ? 'ประจำกลุ่มงาน' : 'ปี 1';
}

function normalizeExecutiveTier(raw: string): ExecutiveTier {
  const s = raw.trim().toLowerCase();
  if (s === 'top_executive' || s.includes('โรงพยาบาล')) return 'top_executive';
  if (s === 'director' || (s.includes('ผู้อำนวยการ') && !s.includes('รอง'))) return 'director';
  if (s === 'deputy' || s.includes('รอง')) return 'deputy';
  return 'department_head';
}

function normalizeSupportDivision(raw: string): SupportStaffDivision {
  const s = raw.trim();
  if (s.includes('บริหาร')) return 'ฝ่ายบริหารทั่วไป';
  if (s.includes('เทคโนโลยี') || s.includes('sim')) return 'ฝ่ายเทคโนโลยีการศึกษาและ Simulation';
  if (s.includes('กิจการ') || s.includes('หอพัก')) return 'ฝ่ายกิจการนักศึกษาและหอพัก';
  return 'ฝ่ายวิชาการและหลักสูตร';
}

export function mergeImportedItems<T>(
  existing: T[],
  imported: T[],
  getId: (item: T) => string,
  mode: CsvImportMode
): { nextItems: T[]; addedCount: number; updatedCount: number } {
  if (mode === 'replace') {
    const dedupMap = new Map<string, T>();
    for (const item of imported) {
      dedupMap.set(getId(item), item);
    }
    const nextItems = Array.from(dedupMap.values());
    return { nextItems, addedCount: nextItems.length, updatedCount: 0 };
  }

  const existingIds = new Set(existing.map(getId));
  const importedById = new Map<string, T>();
  for (const item of imported) {
    importedById.set(getId(item), item);
  }

  let addedCount = 0;
  let updatedCount = 0;

  if (mode === 'skip_duplicates') {
    const newOnes = Array.from(importedById.values()).filter(
      (item) => !existingIds.has(getId(item))
    );
    addedCount = newOnes.length;
    return {
      nextItems: [...newOnes, ...existing],
      addedCount,
      updatedCount: 0,
    };
  }

  // Upsert mode: update matching existing items in-place, prepend brand-new items
  const updatedExisting = existing.map((item) => {
    const id = getId(item);
    const replacement = importedById.get(id);
    if (replacement) {
      updatedCount += 1;
      return replacement;
    }
    return item;
  });

  const newItems = Array.from(importedById.values()).filter(
    (item) => !existingIds.has(getId(item))
  );
  addedCount = newItems.length;

  return {
    nextItems: [...newItems, ...updatedExisting],
    addedCount,
    updatedCount,
  };
}

export const CSV_ENTITY_CONFIGS: Record<CsvImportPresetKey, CsvEntityConfig<unknown>> = {
  cohortStudents: {
    key: 'cohortStudents',
    label: 'รายชื่อนักศึกษาแพทย์ (ชั้นปี 4–6)',
    description:
      'นำเข้าหรืออัปเดตรายชื่อนักศึกษาแพทย์ ชั้นปี กลุ่มปฏิบัติงาน อาจารย์ที่ปรึกษา และลิงก์รูปภาพได้ครั้งละจำนวนมาก',
    sampleFilename: 'surin-mec-students-sample.csv',
    headers: [
      'studentId',
      'studentName',
      'yearLevel',
      'group',
      'advisorName',
      'contactInfo',
      'status',
      'photoUrl',
    ],
    headerHints: [
      { key: 'studentId', label: 'รหัสนักศึกษา (เช่น 67104001)', required: true },
      { key: 'studentName', label: 'ชื่อ-สกุล (เช่น นศพ.กิตติศักดิ์ ใจดี)', required: true },
      { key: 'yearLevel', label: 'ชั้นปี (4, 5, หรือ 6)', required: true },
      { key: 'group', label: 'กลุ่ม (เช่น กลุ่ม A)' },
      { key: 'advisorName', label: 'อาจารย์ที่ปรึกษา' },
      { key: 'contactInfo', label: 'ข้อมูลติดต่อ/หอพัก' },
      { key: 'status', label: 'สถานะ (ฝึกปฏิบัติคลินิก / กำลังศึกษา / พักการศึกษา)' },
      { key: 'photoUrl', label: 'URL รูปประจำตัว (ไม่บังคับ)' },
    ],
    sampleRows: [
      [
        '67104001',
        'นศพ.กิตติศักดิ์ สุรินทร์รักษ์',
        '4',
        'กลุ่ม A',
        'นพ.เอกรัตน์ วัฒนสุรินทร์',
        'หอพักนักศึกษาแพทย์ อาคาร 1',
        'ฝึกปฏิบัติคลินิก',
        '',
      ],
      [
        '66104015',
        'นศพ.ณัฐธิดา วงศ์คำภา',
        '5',
        'กลุ่ม B',
        'พญ.สุภาวดี ศรีสุรินทร์',
        'หอพักนักศึกษาแพทย์ อาคาร 2',
        'ฝึกปฏิบัติคลินิก',
        '',
      ],
      [
        '65104022',
        'นศพ.ธนากร พงษ์สุวรรณ (Extern)',
        '6',
        'กลุ่ม C',
        'นพ.ภูริทัต ศรีสวัสดิ์',
        'หอพัก Extern ศพค.',
        'ฝึกปฏิบัติคลินิก',
        '',
      ],
    ],
    getId: (s: CohortStudentRecord) => s.studentId,
    parseRow: (raw, rowNumber): CsvRowParseResult<CohortStudentRecord> => {
      const studentId = pickField(raw, ['studentId', 'รหัสนักศึกษา', 'รหัส', 'id']);
      const studentName = pickField(raw, [
        'studentName',
        'ชื่อ-สกุล',
        'ชื่อ-นามสกุล',
        'ชื่อนักศึกษา',
        'name',
      ]);
      if (!studentId || !studentName) {
        return { error: `แถว ${rowNumber}: ต้องมีข้อมูลรหัสนักศึกษา (studentId) และชื่อ-สกุล (studentName)` };
      }
      const rawYear = pickField(raw, ['yearLevel', 'ชั้นปี', 'ปี', 'year']) || '4';
      const group = pickField(raw, ['group', 'กลุ่ม', 'กลุ่มปฏิบัติงาน']) || 'กลุ่ม A';
      const advisorName = pickField(raw, ['advisorName', 'อาจารย์ที่ปรึกษา', 'ที่ปรึกษา']) || undefined;
      const contactInfo = pickField(raw, ['contactInfo', 'ข้อมูลติดต่อ', 'หอพัก', 'ติดต่อ']) || undefined;
      const rawStatus = pickField(raw, ['status', 'สถานะ']);
      const status: CohortStudentRecord['status'] =
        rawStatus === 'กำลังศึกษา' || rawStatus === 'พักการศึกษา'
          ? rawStatus
          : 'ฝึกปฏิบัติคลินิก';
      const photoUrl =
        sanitizeAvatarUrlInput(pickField(raw, ['photoUrl', 'รูปภาพ', 'url'])) ?? undefined;

      return {
        item: {
          studentId,
          studentName,
          yearLevel: normalizeStudentYear(rawYear),
          group,
          advisorName,
          contactInfo,
          status,
          photoUrl,
        },
      };
    },
    previewColumns: [
      { label: 'รหัส นศพ.', render: (s: CohortStudentRecord) => s.studentId },
      { label: 'ชื่อ-สกุล', render: (s: CohortStudentRecord) => s.studentName },
      { label: 'ชั้นปี', render: (s: CohortStudentRecord) => `ปี ${s.yearLevel}` },
      { label: 'กลุ่ม', render: (s: CohortStudentRecord) => s.group },
      { label: 'อาจารย์ที่ปรึกษา', render: (s: CohortStudentRecord) => s.advisorName ?? '-' },
    ],
  } as CsvEntityConfig<CohortStudentRecord> as unknown as CsvEntityConfig<unknown>,

  clinicalPersonnel: {
    key: 'clinicalPersonnel',
    label: 'รายชื่ออาจารย์แพทย์ / พี่เลี้ยง / Intern / แพทย์ประจำบ้าน',
    description:
      'นำเข้ารายชื่ออาจารย์แพทย์ (preceptor), แพทย์ Intern (intern), และแพทย์ประจำบ้าน (resident) พร้อมเลข ว. และวอร์ด',
    sampleFilename: 'surin-mec-faculty-doctors-sample.csv',
    headers: [
      'personnelCode',
      'fullName',
      'category',
      'yearLevel',
      'department',
      'currentWard',
      'medicalLicenseNo',
      'institutionOrBoard',
      'phoneOrPager',
      'email',
      'status',
      'supervisingNote',
      'photoUrl',
    ],
    headerHints: [
      { key: 'personnelCode', label: 'รหัสบุคลากร (เช่น PREC-101)', required: true },
      { key: 'fullName', label: 'ชื่อ-สกุล (เช่น นพ.สมชาย แพทย์สุรินทร์)', required: true },
      {
        key: 'category',
        label: 'ประเภท (preceptor / intern / resident หรือ อาจารย์แพทย์ / แพทย์พี่เลี้ยง)',
        required: true,
      },
      { key: 'yearLevel', label: 'ระดับ (ปี 1 / ปี 2 / ปี 3 / ดูแลปี 4 / ดูแลปี 5 / ดูแลปี 6 (Extern) / ประจำกลุ่มงาน)' },
      { key: 'department', label: 'กลุ่มงานคลินิก', required: true },
      { key: 'currentWard', label: 'หอผู้ป่วยปัจจุบัน' },
      { key: 'medicalLicenseNo', label: 'เลขที่ใบประกอบวิชาชีพ (ว.)' },
      { key: 'institutionOrBoard', label: 'สถาบัน / วุฒิบัตร' },
      { key: 'phoneOrPager', label: 'เบอร์ภายใน / ติดต่อ' },
      { key: 'email', label: 'อีเมล' },
      { key: 'status', label: 'สถานะปฏิบัติงาน' },
      { key: 'supervisingNote', label: 'บทบาทหน้าที่' },
    ],
    sampleRows: [
      [
        'PREC-201',
        'นพ.เกียรติศักดิ์ สุรินทร์เวช',
        'preceptor',
        'ดูแลปี 6 (Extern)',
        'กลุ่มงานอายุรศาสตร์',
        'หอผู้ป่วยอายุรกรรมชาย 1',
        'ว.38912',
        'วว.อายุรศาสตร์',
        'ภายใน 2145',
        'kiattisak.med@surinhosp.go.th',
        'ปฏิบัติงานปกติ',
        'อาจารย์แพทย์พี่เลี้ยงประจำสายอายุรศาสตร์และประเมิน EPA',
        '',
      ],
      [
        'INT-6911',
        'พญ.ปรียานุช วัฒนวงศ์',
        'intern',
        'ปี 1',
        'กลุ่มงานเวชศาสตร์ฉุกเฉิน',
        'ห้องอุบัติเหตุและฉุกเฉิน (ER)',
        'ว.65421',
        'พบ. มหาวิทยาลัยขอนแก่น',
        'ภายใน 1911',
        '',
        'ปฏิบัติงานปกติ',
        'แพทย์เพิ่มพูนทักษะหมุนเวียนเวชศาสตร์ฉุกเฉิน',
        '',
      ],
      [
        'RES-6910',
        'นพ.ภาณุวัฒน์ ชัยมงคล',
        'resident',
        'ปี 2',
        'กลุ่มงานศัลยศาสตร์',
        'หอผู้ป่วยศัลยกรรมอุบัติเหตุ',
        'ว.60218',
        'แพทย์ประจำบ้านศัลยศาสตร์ ปี 2',
        'ภายใน 3320',
        '',
        'ออกตรวจ OPD / OR',
        'Chief Resident ประจำสายศัลยศาสตร์',
        '',
      ],
    ],
    getId: (p: ClinicalPersonnelRecord) => p.personnelCode,
    parseRow: (raw, rowNumber): CsvRowParseResult<ClinicalPersonnelRecord> => {
      const personnelCode = pickField(raw, ['personnelCode', 'รหัสบุคลากร', 'รหัส', 'code']);
      const fullName = pickField(raw, ['fullName', 'ชื่อ-สกุล', 'ชื่อ-นามสกุล', 'name']);
      if (!personnelCode || !fullName) {
        return { error: `แถว ${rowNumber}: ต้องมีรหัสบุคลากร (personnelCode) และชื่อ-สกุล (fullName)` };
      }
      const category = normalizePersonnelCategory(
        pickField(raw, ['category', 'ประเภท', 'ประเภทบุคลากร', 'role'])
      );
      const yearLevel = normalizePersonnelYear(
        pickField(raw, ['yearLevel', 'ชั้นปี', 'ระดับ']),
        category
      );
      const department =
        pickField(raw, ['department', 'กลุ่มงาน', 'สาขาวิชา']) || 'กลุ่มงานอายุรศาสตร์';
      const currentWard =
        pickField(raw, ['currentWard', 'หอผู้ป่วย', 'วอร์ด', 'ward']) || 'หอผู้ป่วยสามัญ';
      const medicalLicenseNo =
        pickField(raw, ['medicalLicenseNo', 'เลข ว.', 'เลขใบประกอบวิชาชีพ', 'license']) ||
        'ว.ไม่ระบุ';
      const institutionOrBoard =
        pickField(raw, ['institutionOrBoard', 'สถาบัน', 'วุฒิบัตร']) || 'แพทยศาสตรบัณฑิต';
      const phoneOrPager =
        pickField(raw, ['phoneOrPager', 'เบอร์โทร', 'โทรศัพท์', 'ติดต่อ']) || 'ติดต่อผ่านสำนักงาน ศพค.';
      const email = pickField(raw, ['email', 'อีเมล']) || undefined;
      const rawStatus = pickField(raw, ['status', 'สถานะ']);
      const status: ClinicalPersonnelRecord['status'] =
        rawStatus === 'หมุนเวียน รพ.ชุมชน' ||
        rawStatus === 'ออกตรวจ OPD / OR' ||
        rawStatus === 'ลาศึกษาต่อ/ประชุม'
          ? rawStatus
          : 'ปฏิบัติงานปกติ';
      const supervisingNote =
        pickField(raw, ['supervisingNote', 'หมายเหตุ', 'บทบาทหน้าที่']) || '';
      const photoUrl =
        sanitizeAvatarUrlInput(pickField(raw, ['photoUrl', 'รูปภาพ', 'url'])) ?? undefined;

      return {
        item: {
          id: `pers-csv-${personnelCode.replace(/[^a-zA-Z0-9_-]/g, '')}`,
          personnelCode,
          fullName,
          photoUrl,
          category,
          yearLevel,
          department,
          currentWard,
          medicalLicenseNo,
          institutionOrBoard,
          phoneOrPager,
          email,
          supervisingNote,
          status,
        },
      };
    },
    previewColumns: [
      { label: 'รหัส', render: (p: ClinicalPersonnelRecord) => p.personnelCode },
      { label: 'ชื่อ-สกุล', render: (p: ClinicalPersonnelRecord) => p.fullName },
      {
        label: 'ประเภท',
        render: (p: ClinicalPersonnelRecord) =>
          p.category === 'preceptor'
            ? 'อาจารย์/พี่เลี้ยง'
            : p.category === 'resident'
              ? 'แพทย์ประจำบ้าน'
              : 'แพทย์ Intern',
      },
      { label: 'ระดับ', render: (p: ClinicalPersonnelRecord) => p.yearLevel },
      { label: 'กลุ่มงาน', render: (p: ClinicalPersonnelRecord) => p.department },
    ],
  } as CsvEntityConfig<ClinicalPersonnelRecord> as unknown as CsvEntityConfig<unknown>,

  supportStaff: {
    key: 'supportStaff',
    label: 'รายชื่อเจ้าหน้าที่ศูนย์แพทยฯ',
    description:
      'นำเข้าหรืออัปเดตข้อมูลเจ้าหน้าที่สายสนับสนุน ฝ่ายบริหาร วิชาการ เทคโนโลยีการศึกษา และกิจการนักศึกษา',
    sampleFilename: 'surin-mec-support-staff-sample.csv',
    headers: [
      'staffCode',
      'fullName',
      'positionTitle',
      'division',
      'responsibility',
      'phone',
      'email',
      'status',
      'photoUrl',
    ],
    headerHints: [
      { key: 'staffCode', label: 'รหัสเจ้าหน้าที่ (เช่น MEC-STF-10)', required: true },
      { key: 'fullName', label: 'ชื่อ-สกุล', required: true },
      { key: 'positionTitle', label: 'ตำแหน่ง', required: true },
      { key: 'division', label: 'ฝ่ายสังกัด (ฝ่ายบริหารทั่วไป / ฝ่ายวิชาการและหลักสูตร / ...)' },
      { key: 'responsibility', label: 'หน้าที่ความรับผิดชอบ' },
      { key: 'phone', label: 'โทรศัพท์ภายใน' },
      { key: 'email', label: 'อีเมล' },
      { key: 'status', label: 'สถานะ (ปฏิบัติงานปกติ / ลาศึกษาต่อ/อบรม)' },
    ],
    sampleRows: [
      [
        'MEC-STF-11',
        'นางสาวรัตนาพร สุขสันต์',
        'นักวิชาการศึกษา',
        'ฝ่ายวิชาการและหลักสูตร',
        'ประสานงานตารางเรียน ตารางสอบ OSCE และระบบประเมินผลนักศึกษาแพทย์',
        '044-511-757 ต่อ 112',
        'academic@mecsurin.go.th',
        'ปฏิบัติงานปกติ',
        '',
      ],
      [
        'MEC-STF-12',
        'นายวรวุฒิ เก่งกาจ',
        'นักเทคโนโลยีการศึกษา',
        'ฝ่ายเทคโนโลยีการศึกษาและ Simulation',
        'ดูแลหุ่นจำลอง Simulation ระบบโสตทัศนูปกรณ์ และห้องประชุมวิชาการ',
        '044-511-757 ต่อ 118',
        'sim@mecsurin.go.th',
        'ปฏิบัติงานปกติ',
        '',
      ],
    ],
    getId: (s: SupportStaffRecord) => s.staffCode,
    parseRow: (raw, rowNumber): CsvRowParseResult<SupportStaffRecord> => {
      const staffCode = pickField(raw, ['staffCode', 'รหัสเจ้าหน้าที่', 'รหัส']);
      const fullName = pickField(raw, ['fullName', 'ชื่อ-สกุล', 'ชื่อ']);
      const positionTitle =
        pickField(raw, ['positionTitle', 'ตำแหน่ง']) || 'เจ้าหน้าที่ศูนย์แพทยฯ';
      if (!staffCode || !fullName) {
        return { error: `แถว ${rowNumber}: ต้องมีรหัสเจ้าหน้าที่ (staffCode) และชื่อ-สกุล (fullName)` };
      }
      const rawStatus = pickField(raw, ['status', 'สถานะ']);
      const status: SupportStaffRecord['status'] =
        rawStatus === 'ลาศึกษาต่อ/อบรม' ? 'ลาศึกษาต่อ/อบรม' : 'ปฏิบัติงานปกติ';

      return {
        item: {
          id: `stf-csv-${staffCode.replace(/[^a-zA-Z0-9_-]/g, '')}`,
          staffCode,
          fullName,
          positionTitle,
          division: normalizeSupportDivision(pickField(raw, ['division', 'ฝ่าย', 'ฝ่ายสังกัด'])),
          responsibility:
            pickField(raw, ['responsibility', 'หน้าที่', 'ความรับผิดชอบ']) ||
            'ปฏิบัติงานสนับสนุนการเรียนการสอนแพทยศาสตรศึกษา',
          phone: pickField(raw, ['phone', 'โทรศัพท์', 'โทร']) || undefined,
          email: pickField(raw, ['email', 'อีเมล']) || undefined,
          status,
          photoUrl:
            sanitizeAvatarUrlInput(pickField(raw, ['photoUrl', 'รูปภาพ', 'url'])) ?? undefined,
        },
      };
    },
    previewColumns: [
      { label: 'รหัส', render: (s: SupportStaffRecord) => s.staffCode },
      { label: 'ชื่อ-สกุล', render: (s: SupportStaffRecord) => s.fullName },
      { label: 'ตำแหน่ง', render: (s: SupportStaffRecord) => s.positionTitle },
      { label: 'ฝ่าย', render: (s: SupportStaffRecord) => s.division },
    ],
  } as CsvEntityConfig<SupportStaffRecord> as unknown as CsvEntityConfig<unknown>,

  executives: {
    key: 'executives',
    label: 'ทำเนียบผู้บริหารศูนย์แพทยฯ',
    description:
      'นำเข้ารายชื่อผู้บริหารศูนย์แพทยฯ พร้อมลำดับชั้นในผังองค์กร ตำแหน่งบริหาร และคุณวุฒิ',
    sampleFilename: 'surin-mec-executives-sample.csv',
    headers: [
      'orderIndex',
      'fullName',
      'positionTitle',
      'roleTier',
      'department',
      'qualifications',
      'phone',
      'email',
      'bio',
      'photoUrl',
    ],
    headerHints: [
      { key: 'orderIndex', label: 'ลำดับ (ตัวเลข 1, 2, 3...)' },
      { key: 'fullName', label: 'ชื่อ-สกุล', required: true },
      { key: 'positionTitle', label: 'ตำแหน่งบริหาร', required: true },
      { key: 'roleTier', label: 'ระดับ (top_executive / director / deputy / department_head)' },
      { key: 'department', label: 'หน่วยงาน/กลุ่มงาน' },
      { key: 'qualifications', label: 'คุณวุฒิ' },
      { key: 'phone', label: 'โทรศัพท์' },
      { key: 'email', label: 'อีเมล' },
      { key: 'bio', label: 'บทบาทและความรับผิดชอบ' },
    ],
    sampleRows: [
      [
        '10',
        'นพ.ตัวอย่าง บริหารกิจ',
        'ผู้ช่วยผู้อำนวยการฝ่ายกิจการนักศึกษา',
        'deputy',
        'ศูนย์แพทยศาสตรศึกษาชั้นคลินิก รพ.สุรินทร์',
        'พบ., วว.อายุรศาสตร์',
        '044-511-757',
        '',
        'กำกับดูแลสวัสดิการ หอพัก และระบบอาจารย์ที่ปรึกษา',
        '',
      ],
    ],
    getId: (ex: ExecutiveLeaderRecord) => ex.fullName,
    parseRow: (raw, rowNumber): CsvRowParseResult<ExecutiveLeaderRecord> => {
      const fullName = pickField(raw, ['fullName', 'ชื่อ-สกุล', 'ชื่อ']);
      const positionTitle = pickField(raw, ['positionTitle', 'ตำแหน่ง', 'ตำแหน่งบริหาร']);
      if (!fullName || !positionTitle) {
        return { error: `แถว ${rowNumber}: ต้องมีชื่อ-สกุล (fullName) และตำแหน่งบริหาร (positionTitle)` };
      }
      const orderNum = Number(pickField(raw, ['orderIndex', 'ลำดับ']) || '99');
      return {
        item: {
          id: `exec-csv-${rowNumber}-${Date.now().toString().slice(-4)}`,
          orderIndex: Number.isFinite(orderNum) && orderNum > 0 ? orderNum : rowNumber,
          fullName,
          positionTitle,
          roleTier: normalizeExecutiveTier(pickField(raw, ['roleTier', 'ระดับ'])),
          department:
            pickField(raw, ['department', 'หน่วยงาน', 'กลุ่มงาน']) ||
            'ศูนย์แพทยศาสตรศึกษาชั้นคลินิก รพ.สุรินทร์',
          qualifications: pickField(raw, ['qualifications', 'คุณวุฒิ']) || undefined,
          phone: pickField(raw, ['phone', 'โทรศัพท์']) || undefined,
          email: pickField(raw, ['email', 'อีเมล']) || undefined,
          bio: pickField(raw, ['bio', 'บทบาท']) || undefined,
          photoUrl:
            sanitizeAvatarUrlInput(pickField(raw, ['photoUrl', 'รูปภาพ', 'url'])) ?? undefined,
        },
      };
    },
    previewColumns: [
      { label: 'ลำดับ', render: (e: ExecutiveLeaderRecord) => String(e.orderIndex) },
      { label: 'ชื่อ-สกุล', render: (e: ExecutiveLeaderRecord) => e.fullName },
      { label: 'ตำแหน่ง', render: (e: ExecutiveLeaderRecord) => e.positionTitle },
      { label: 'ระดับ', render: (e: ExecutiveLeaderRecord) => e.roleTier },
    ],
  } as CsvEntityConfig<ExecutiveLeaderRecord> as unknown as CsvEntityConfig<unknown>,

  departments: {
    key: 'departments',
    label: 'รายวิชาและกลุ่มงานคลินิก',
    description: 'นำเข้าข้อมูลรายวิชา กลุ่มงานคลินิก หน่วยกิต และจำนวนสัปดาห์การฝึกปฏิบัติงาน',
    sampleFilename: 'surin-mec-departments-sample.csv',
    headers: [
      'code',
      'nameTh',
      'nameEn',
      'yearLevel',
      'weeks',
      'credits',
      'headPreceptor',
      'wards',
      'overview',
    ],
    headerHints: [
      { key: 'code', label: 'รหัสวิชา (เช่น MD611)', required: true },
      { key: 'nameTh', label: 'ชื่อกลุ่มงานภาษาไทย', required: true },
      { key: 'nameEn', label: 'ชื่อภาษาอังกฤษ' },
      { key: 'yearLevel', label: 'ชั้นปี (4 / 5 / 6)' },
      { key: 'weeks', label: 'จำนวนสัปดาห์' },
      { key: 'credits', label: 'หน่วยกิต' },
      { key: 'headPreceptor', label: 'หัวหน้ากลุ่มงาน' },
      { key: 'wards', label: 'หอผู้ป่วยที่ฝึกปฏิบัติ' },
    ],
    sampleRows: [
      [
        'MD499',
        'กลุ่มงานจักษุวิทยาคลินิก',
        'Clinical Ophthalmology',
        '5',
        '4',
        '3',
        'พญ.สุภาพร จักษุสุรินทร์',
        'ห้องตรวจจักษุ OPD, หอผู้ป่วยตา-หู-คอ-จมูก',
        'ฝึกตรวจตาพื้นฐานด้วย Slit-lamp และ Ophthalmoscope',
      ],
    ],
    getId: (d: ClinicalDepartment) => d.code,
    parseRow: (raw, rowNumber): CsvRowParseResult<ClinicalDepartment> => {
      const code = pickField(raw, ['code', 'รหัสวิชา']);
      const nameTh = pickField(raw, ['nameTh', 'ชื่อกลุ่มงาน', 'ชื่อวิชา']);
      if (!code || !nameTh) {
        return { error: `แถว ${rowNumber}: ต้องมีรหัสวิชา (code) และชื่อกลุ่มงาน (nameTh)` };
      }
      return {
        item: {
          id: `dept-csv-${code}`,
          code,
          nameTh,
          nameEn: pickField(raw, ['nameEn', 'ชื่ออังกฤษ']) || code,
          yearLevel: normalizeStudentYear(pickField(raw, ['yearLevel', 'ชั้นปี']) || '4'),
          weeks: Number(pickField(raw, ['weeks', 'สัปดาห์']) || '4') || 4,
          credits: Number(pickField(raw, ['credits', 'หน่วยกิต']) || '4') || 4,
          headPreceptor:
            pickField(raw, ['headPreceptor', 'หัวหน้ากลุ่มงาน']) || 'คณาจารย์ประจำกลุ่มงาน',
          wards: pickField(raw, ['wards', 'หอผู้ป่วย']) || 'หอผู้ป่วยสามัญ',
          requiredProcedures: [],
          requiredEpAs: [],
          overview: pickField(raw, ['overview', 'คำอธิบาย']) || nameTh,
        },
      };
    },
    previewColumns: [
      { label: 'รหัส', render: (d: ClinicalDepartment) => d.code },
      { label: 'กลุ่มงาน', render: (d: ClinicalDepartment) => d.nameTh },
      { label: 'ชั้นปี', render: (d: ClinicalDepartment) => `ปี ${d.yearLevel}` },
      { label: 'สัปดาห์', render: (d: ClinicalDepartment) => String(d.weeks) },
    ],
  } as CsvEntityConfig<ClinicalDepartment> as unknown as CsvEntityConfig<unknown>,

  shifts: {
    key: 'shifts',
    label: 'ตารางเวรปฏิบัติงานนักศึกษาแพทย์',
    description: 'นำเข้าตารางเวรประจำวัน รายชื่อนักศึกษาแพทย์ที่ได้รับมอบหมาย วอร์ด และอาจารย์ควบคุมเวร',
    sampleFilename: 'surin-mec-shifts-sample.csv',
    headers: [
      'isoDate',
      'date',
      'dayLabel',
      'department',
      'wardOrUnit',
      'shiftType',
      'timeRange',
      'assignedStudent',
      'studentYear',
      'supervisingStaff',
    ],
    headerHints: [
      { key: 'isoDate', label: 'วันที่ ISO (เช่น 2026-11-28)', required: true },
      { key: 'date', label: 'วันที่แสดงผล (เช่น 28 พ.ย. 2569)', required: true },
      { key: 'dayLabel', label: 'วัน (จันทร์-อาทิตย์)' },
      { key: 'department', label: 'กลุ่มงาน', required: true },
      { key: 'wardOrUnit', label: 'หอผู้ป่วย / หน่วย', required: true },
      { key: 'shiftType', label: 'ประเภทเวร' },
      { key: 'timeRange', label: 'ช่วงเวลา (เช่น 16:00 - 08:00)' },
      { key: 'assignedStudent', label: 'นักศึกษาแพทย์ผู้รับผิดชอบเวร', required: true },
      { key: 'studentYear', label: 'ชั้นปี (4/5/6)' },
      { key: 'supervisingStaff', label: 'อาจารย์แพทย์ควบคุมเวร' },
    ],
    sampleRows: [
      [
        '2026-11-28',
        '28 พ.ย. 2569',
        'เสาร์',
        'กลุ่มงานอายุรศาสตร์',
        'หอผู้ป่วยอายุรกรรมชาย 1',
        'เวรวันหยุด (Weekend On-call)',
        '08:00 - 20:00',
        'นศพ.ธนภัทร ศรีสุรินทร์',
        '6',
        'นพ.เอกรัตน์ วัฒนสุรินทร์',
      ],
    ],
    getId: (s: DutyShift) =>
      `${s.isoDate ?? s.date}__${s.wardOrUnit}__${s.timeRange}__${s.assignedStudent}`,
    parseRow: (raw, rowNumber): CsvRowParseResult<DutyShift> => {
      const date = pickField(raw, ['date', 'วันที่']);
      const isoDate = pickField(raw, ['isoDate', 'วันที่ISO']);
      const department = pickField(raw, ['department', 'กลุ่มงาน']) || 'กลุ่มงานอายุรศาสตร์';
      const wardOrUnit = pickField(raw, ['wardOrUnit', 'หอผู้ป่วย', 'วอร์ด']) || 'หอผู้ป่วยสามัญ';
      const assignedStudent = pickField(raw, ['assignedStudent', 'นักศึกษา', 'ชื่อนักศึกษา']);
      if ((!date && !isoDate) || !assignedStudent) {
        return { error: `แถว ${rowNumber}: ต้องระบุวันที่ (isoDate/date) และชื่อนักศึกษา (assignedStudent)` };
      }
      return {
        item: {
          id: `shift-csv-${rowNumber}-${Date.now().toString().slice(-4)}`,
          isoDate: /^\d{4}-\d{2}-\d{2}$/.test(isoDate) ? isoDate : undefined,
          date: date || isoDate,
          dayLabel: pickField(raw, ['dayLabel', 'วัน']) || 'เวรคลินิก',
          department,
          wardOrUnit,
          shiftType: pickField(raw, ['shiftType', 'ประเภทเวร']) || 'เวรบ่าย-ดึก (Ward On-call)',
          timeRange: pickField(raw, ['timeRange', 'ช่วงเวลา']) || '16:00 - 08:00',
          assignedStudent,
          studentYear: normalizeStudentYear(pickField(raw, ['studentYear', 'ชั้นปี']) || '6'),
          supervisingStaff:
            pickField(raw, ['supervisingStaff', 'อาจารย์ควบคุมเวร']) || 'นพ.เอกรัตน์ วัฒนสุรินทร์',
          swapStatus: 'none',
        },
      };
    },
    previewColumns: [
      { label: 'วันที่', render: (s: DutyShift) => s.date },
      { label: 'หอผู้ป่วย', render: (s: DutyShift) => s.wardOrUnit },
      { label: 'นักศึกษาแพทย์', render: (s: DutyShift) => s.assignedStudent },
      { label: 'เวลา', render: (s: DutyShift) => s.timeRange },
    ],
  } as CsvEntityConfig<DutyShift> as unknown as CsvEntityConfig<unknown>,

  activityEvents: {
    key: 'activityEvents',
    label: 'ปฏิทินกิจกรรมศูนย์แพทยฯ',
    description: 'นำเข้ากำหนดการกิจกรรม ประชุมวิชาการ อบรม และสอบประเมินผลเข้าสู่ปฏิทิน',
    sampleFilename: 'surin-mec-activity-events-sample.csv',
    headers: [
      'title',
      'category',
      'isoDate',
      'timeRange',
      'location',
      'organizer',
      'targetAudience',
      'status',
      'description',
    ],
    headerHints: [
      { key: 'title', label: 'ชื่อกิจกรรม', required: true },
      { key: 'category', label: 'หมวดหมู่ (วิชาการ / ประชุม/อบรม / สอบ/ประเมินผล / พิธีการ/องค์กร / กิจการนักศึกษา)' },
      { key: 'isoDate', label: 'วันที่ (YYYY-MM-DD เช่น 2026-12-05)', required: true },
      { key: 'timeRange', label: 'ช่วงเวลา (เช่น 08:30 - 16:00)' },
      { key: 'location', label: 'สถานที่' },
      { key: 'organizer', label: 'ผู้จัดกิจกรรม' },
      { key: 'targetAudience', label: 'กลุ่มเป้าหมาย' },
      { key: 'status', label: 'สถานะ (เปิดรับลงทะเบียน / กำลังจะมาถึง / เสร็จสิ้น)' },
    ],
    sampleRows: [
      [
        'อบรมเชิงปฏิบัติการ POCUS ข้างเตียงสำหรับ Extern และ Intern',
        'ประชุม/อบรม',
        '2026-12-05',
        '08:30 - 16:00 น.',
        'ศูนย์ Simulation ชั้น 3 อาคาร ศพค. รพ.สุรินทร์',
        'ฝ่ายวิชาการและศูนย์ Simulation ศพค.',
        'นศพ.ปี 6 และแพทย์ Intern ปี 1',
        'เปิดรับลงทะเบียน',
        'ฝึกอัลตราซาวนด์ FAST exam และประเมินปริมาตรน้ำในร่างกาย',
      ],
    ],
    getId: (ev: ActivityCalendarEvent) => `${ev.isoDate}__${ev.title}`,
    parseRow: (raw, rowNumber): CsvRowParseResult<ActivityCalendarEvent> => {
      const title = pickField(raw, ['title', 'ชื่อกิจกรรม']);
      const isoDate = pickField(raw, ['isoDate', 'วันที่']);
      if (!title || !isoDate) {
        return { error: `แถว ${rowNumber}: ต้องมีชื่อกิจกรรม (title) และวันที่ ISO (isoDate)` };
      }
      const rawCat = pickField(raw, ['category', 'หมวดหมู่']);
      const category: ActivityCalendarCategory =
        rawCat === 'พิธีการ/องค์กร' ||
        rawCat === 'กิจการนักศึกษา' ||
        rawCat === 'ประชุม/อบรม' ||
        rawCat === 'สอบ/ประเมินผล'
          ? rawCat
          : 'วิชาการ';
      const rawStatus = pickField(raw, ['status', 'สถานะ']);
      const status: ActivityCalendarEvent['status'] =
        rawStatus === 'เปิดรับลงทะเบียน' || rawStatus === 'เสร็จสิ้น'
          ? rawStatus
          : 'กำลังจะมาถึง';

      return {
        item: {
          id: `act-csv-${rowNumber}-${Date.now().toString().slice(-4)}`,
          title,
          category,
          isoDate,
          timeRange: pickField(raw, ['timeRange', 'ช่วงเวลา']) || '08:30 - 16:00 น.',
          location: pickField(raw, ['location', 'สถานที่']) || 'อาคาร ศพค. รพ.สุรินทร์',
          organizer: pickField(raw, ['organizer', 'ผู้จัด']) || 'ศูนย์แพทยศาสตรศึกษาชั้นคลินิก รพ.สุรินทร์',
          targetAudience: pickField(raw, ['targetAudience', 'กลุ่มเป้าหมาย']) || 'นักศึกษาแพทย์และคณาจารย์',
          description: pickField(raw, ['description', 'รายละเอียด']) || title,
          status,
        },
      };
    },
    previewColumns: [
      { label: 'วันที่', render: (e: ActivityCalendarEvent) => e.isoDate },
      { label: 'กิจกรรม', render: (e: ActivityCalendarEvent) => e.title },
      { label: 'หมวดหมู่', render: (e: ActivityCalendarEvent) => e.category },
      { label: 'สถานที่', render: (e: ActivityCalendarEvent) => e.location },
    ],
  } as CsvEntityConfig<ActivityCalendarEvent> as unknown as CsvEntityConfig<unknown>,

  announcements: {
    key: 'announcements',
    label: 'ข่าวประชาสัมพันธ์และประกาศศูนย์ฯ',
    description: 'นำเข้าประกาศข่าวสารวิชาการ ตารางสอบ และข่าวสารหอพักพร้อมตั้งสถานะด่วน',
    sampleFilename: 'surin-mec-announcements-sample.csv',
    headers: ['title', 'category', 'author', 'urgent', 'summary', 'imageUrl'],
    headerHints: [
      { key: 'title', label: 'หัวข้อข่าว/ประกาศ', required: true },
      { key: 'category', label: 'หมวดหมู่ (วิชาการ / ตารางสอบ / หอพักและสวัสดิการ)' },
      { key: 'author', label: 'ผู้ประกาศ' },
      { key: 'urgent', label: 'ประกาศด่วน (true/false หรือ ใช่/ไม่)' },
      { key: 'summary', label: 'เนื้อหาโดยย่อ', required: true },
    ],
    sampleRows: [
      [
        'เปิดลงทะเบียนสอบ OSCE ปลายภาคการศึกษาที่ 2/2569',
        'ตารางสอบ',
        'ฝ่ายวิชาการและหลักสูตร ศพค.',
        'true',
        'ขอให้นักศึกษาแพทย์ชั้นปีที่ 4–6 ตรวจสอบรายชื่อและห้องสอบผ่านระบบประเมินผล',
        '',
      ],
    ],
    getId: (a: Announcement) => a.title,
    parseRow: (raw, rowNumber): CsvRowParseResult<Announcement> => {
      const title = pickField(raw, ['title', 'หัวข้อ']);
      const summary = pickField(raw, ['summary', 'เนื้อหา', 'รายละเอียด']) || title;
      if (!title) {
        return { error: `แถว ${rowNumber}: ต้องมีหัวข้อข่าว/ประกาศ (title)` };
      }
      const rawCat = pickField(raw, ['category', 'หมวดหมู่']);
      const category: Announcement['category'] =
        rawCat === 'ตารางสอบ' || rawCat === 'หอพักและสวัสดิการ' ? rawCat : 'วิชาการ';
      const urgentRaw = pickField(raw, ['urgent', 'ด่วน']).toLowerCase();
      return {
        item: {
          id: `ann-csv-${rowNumber}-${Date.now().toString().slice(-4)}`,
          title,
          category,
          date: 'วันนี้',
          author: pickField(raw, ['author', 'ผู้ประกาศ']) || 'สำนักงาน ศพค. รพ.สุรินทร์',
          summary,
          urgent: urgentRaw === 'true' || urgentRaw === '1' || urgentRaw === 'ใช่',
          imageUrl:
            sanitizeAvatarUrlInput(pickField(raw, ['imageUrl', 'รูปภาพ'])) ?? undefined,
        },
      };
    },
    previewColumns: [
      { label: 'หัวข้อ', render: (a: Announcement) => a.title },
      { label: 'หมวด', render: (a: Announcement) => a.category },
      { label: 'ผู้ประกาศ', render: (a: Announcement) => a.author },
    ],
  } as CsvEntityConfig<Announcement> as unknown as CsvEntityConfig<unknown>,

  exams: {
    key: 'exams',
    label: 'ตารางสอบ OSCE / MEQ / Long Case',
    description: 'นำเข้ากำหนดการสอบทางคลินิกและข้อเขียนสำหรับนักศึกษาแพทย์ทุกชั้นปี',
    sampleFilename: 'surin-mec-exams-sample.csv',
    headers: ['title', 'cohort', 'date', 'time', 'location', 'stations', 'format', 'status'],
    headerHints: [
      { key: 'title', label: 'ชื่อการสอบ', required: true },
      { key: 'cohort', label: 'ชั้นปี / กลุ่มที่สอบ', required: true },
      { key: 'date', label: 'วันที่สอบ', required: true },
      { key: 'time', label: 'เวลาสอบ' },
      { key: 'location', label: 'สถานที่สอบ' },
      { key: 'stations', label: 'จำนวนสถานี (ตัวเลข)' },
      { key: 'format', label: 'รูปแบบ (OSCE / MEQ / MCQ / Long Case)' },
      { key: 'status', label: 'สถานะ (กำลังจะมาถึง / เปิดลงทะเบียน / ประกาศผลแล้ว)' },
    ],
    sampleRows: [
      [
        'Comprehensive OSCE Rotation อายุรศาสตร์',
        'ชั้นปีที่ 5',
        '15 ธ.ค. 2569',
        '08:00 - 12:00 น.',
        'ศูนย์สอบ OSCE ชั้น 3 อาคาร ศพค.',
        '10',
        'OSCE',
        'กำลังจะมาถึง',
      ],
    ],
    getId: (e: OsceExam) => `${e.title}__${e.date}`,
    parseRow: (raw, rowNumber): CsvRowParseResult<OsceExam> => {
      const title = pickField(raw, ['title', 'ชื่อการสอบ']);
      const date = pickField(raw, ['date', 'วันที่']);
      if (!title || !date) {
        return { error: `แถว ${rowNumber}: ต้องมีชื่อการสอบ (title) และวันที่สอบ (date)` };
      }
      const rawFmt = pickField(raw, ['format', 'รูปแบบ']);
      const format: OsceExam['format'] =
        rawFmt === 'MEQ' || rawFmt === 'MCQ' || rawFmt === 'Long Case' ? rawFmt : 'OSCE';
      const rawStatus = pickField(raw, ['status', 'สถานะ']);
      const status: OsceExam['status'] =
        rawStatus === 'เปิดลงทะเบียน' || rawStatus === 'ประกาศผลแล้ว'
          ? rawStatus
          : 'กำลังจะมาถึง';

      return {
        item: {
          id: `exam-csv-${rowNumber}-${Date.now().toString().slice(-4)}`,
          title,
          cohort: pickField(raw, ['cohort', 'ชั้นปี']) || 'ชั้นปีที่ 4–6',
          date,
          time: pickField(raw, ['time', 'เวลา']) || '08:30 - 12:00 น.',
          location: pickField(raw, ['location', 'สถานที่']) || 'ศูนย์สอบ OSCE อาคาร ศพค.',
          stations: Number(pickField(raw, ['stations', 'สถานี']) || '8') || 8,
          format,
          status,
        },
      };
    },
    previewColumns: [
      { label: 'การสอบ', render: (e: OsceExam) => e.title },
      { label: 'ชั้นปี', render: (e: OsceExam) => e.cohort },
      { label: 'วันที่', render: (e: OsceExam) => e.date },
      { label: 'รูปแบบ', render: (e: OsceExam) => e.format },
    ],
  } as CsvEntityConfig<OsceExam> as unknown as CsvEntityConfig<unknown>,

  rooms: {
    key: 'rooms',
    label: 'ห้องเรียน ห้องประชุม และห้อง Simulation',
    description: 'นำเข้าข้อมูลห้องเรียนและห้องประชุมออนไลน์เพื่อเปิดให้จองผ่านระบบ',
    sampleFilename: 'surin-mec-rooms-sample.csv',
    headers: ['name', 'location', 'capacity', 'roomType', 'equipment'],
    headerHints: [
      { key: 'name', label: 'ชื่อห้อง', required: true },
      { key: 'location', label: 'ตำแหน่งที่ตั้ง/ชั้น', required: true },
      { key: 'capacity', label: 'ความจุ (จำนวนที่นั่ง)' },
      { key: 'roomType', label: 'ประเภท (Conference Room / Study Group Room / Simulation Briefing)' },
      { key: 'equipment', label: 'อุปกรณ์ (คั่นด้วย ; เช่น โปรเจคเตอร์; ไมโครโฟน)' },
    ],
    sampleRows: [
      [
        'ห้องประชุมวิชาการ ศพค. 301',
        'ชั้น 3 อาคารศูนย์แพทยฯ',
        '40',
        'Conference Room',
        'จอ LED 85 นิ้ว; ระบบประชุมทางไกล; ไมโครโฟนไร้สาย',
      ],
    ],
    getId: (r: RoomResource) => r.name,
    parseRow: (raw, rowNumber): CsvRowParseResult<RoomResource> => {
      const name = pickField(raw, ['name', 'ชื่อห้อง']);
      if (!name) {
        return { error: `แถว ${rowNumber}: ต้องมีชื่อห้อง (name)` };
      }
      const rawType = pickField(raw, ['roomType', 'ประเภท']);
      const roomType: RoomResource['roomType'] =
        rawType === 'Study Group Room' || rawType === 'Simulation Briefing'
          ? rawType
          : 'Conference Room';
      const equipRaw = pickField(raw, ['equipment', 'อุปกรณ์']);
      const equipment = equipRaw
        ? equipRaw
            .split(/[;|]/)
            .map((x) => x.trim())
            .filter(Boolean)
        : ['กระดานไวท์บอร์ด', 'Wi-Fi ความเร็วสูง'];
      const roomCode = pickField(raw, ['roomCode', 'รหัสห้อง']);
      const description = pickField(raw, ['description', 'รายละเอียด']);
      return {
        item: {
          id: `room-csv-${rowNumber}-${Date.now().toString().slice(-4)}`,
          ...(roomCode ? { roomCode } : {}),
          roomStatus: 'พร้อมใช้งาน',
          name,
          location: pickField(raw, ['location', 'สถานที่']) || 'อาคารศูนย์แพทยฯ รพ.สุรินทร์',
          capacity: Number(pickField(raw, ['capacity', 'ความจุ']) || '20') || 20,
          roomType,
          equipment,
          ...(description ? { description } : {}),
        },
      };
    },
    previewColumns: [
      { label: 'ชื่อห้อง', render: (r: RoomResource) => r.name },
      { label: 'ที่ตั้ง', render: (r: RoomResource) => r.location },
      { label: 'ความจุ', render: (r: RoomResource) => `${r.capacity} ที่นั่ง` },
    ],
  } as CsvEntityConfig<RoomResource> as unknown as CsvEntityConfig<unknown>,

  referenceMaterials: {
    key: 'referenceMaterials',
    label: 'ตำราแพทย์และสื่อการเรียนคลินิก',
    description: 'นำเข้าข้อมูลตำราแพทย์ แนวทางเวชปฏิบัติ และอุปกรณ์ฝึกทักษะเข้าคลังยืม-คืน',
    sampleFilename: 'surin-mec-materials-sample.csv',
    headers: [
      'callNumber',
      'title',
      'category',
      'department',
      'totalCopies',
      'availableCopies',
      'shelfLocation',
      'loanDays',
    ],
    headerHints: [
      { key: 'callNumber', label: 'รหัสเรียก (Call No.)', required: true },
      { key: 'title', label: 'ชื่อตำรา/อุปกรณ์', required: true },
      { key: 'category', label: 'หมวดหมู่ (ตำราแพทย์มาตรฐาน / คู่มือแนวทางเวชปฏิบัติ / อุปกรณ์ฝึกทักษะ / ชุดตรวจ)' },
      { key: 'department', label: 'กลุ่มงาน' },
      { key: 'totalCopies', label: 'จำนวนทั้งหมด' },
      { key: 'availableCopies', label: 'จำนวนคงเหลือ' },
      { key: 'shelfLocation', label: 'ชั้นวาง' },
      { key: 'loanDays', label: 'จำนวนวันให้ยืม' },
    ],
    sampleRows: [
      [
        'WB-102-2569',
        'Harrison’s Principles of Internal Medicine (22nd Ed.)',
        'ตำราแพทย์มาตรฐาน',
        'กลุ่มงานอายุรศาสตร์',
        '5',
        '5',
        'ชั้น 2 ตู้ A1',
        '7',
      ],
    ],
    getId: (m: ClinicalReferenceMaterial) => m.callNumber,
    parseRow: (raw, rowNumber): CsvRowParseResult<ClinicalReferenceMaterial> => {
      const callNumber = pickField(raw, ['callNumber', 'รหัส']);
      const title = pickField(raw, ['title', 'ชื่อตำรา', 'ชื่อรายการ']);
      if (!callNumber || !title) {
        return { error: `แถว ${rowNumber}: ต้องมีรหัสเรียก (callNumber) และชื่อรายการ (title)` };
      }
      const rawCat = pickField(raw, ['category', 'หมวดหมู่']);
      const category: ClinicalReferenceMaterial['category'] =
        rawCat === 'คู่มือแนวทางเวชปฏิบัติ' || rawCat === 'อุปกรณ์ฝึกทักษะ / ชุดตรวจ'
          ? rawCat
          : 'ตำราแพทย์มาตรฐาน';
      const totalCopies = Number(pickField(raw, ['totalCopies', 'ทั้งหมด']) || '3') || 3;
      const availableCopies =
        Number(pickField(raw, ['availableCopies', 'คงเหลือ']) || String(totalCopies)) ||
        totalCopies;
      return {
        item: {
          id: `mat-csv-${rowNumber}-${Date.now().toString().slice(-4)}`,
          callNumber,
          title,
          category,
          department: pickField(raw, ['department', 'กลุ่มงาน']) || 'กลุ่มงานอายุรศาสตร์',
          totalCopies,
          availableCopies: Math.min(totalCopies, availableCopies),
          shelfLocation: pickField(raw, ['shelfLocation', 'ชั้นวาง']) || 'ห้องสมุด ศพค. ชั้น 2',
          loanDays: Number(pickField(raw, ['loanDays', 'วันให้ยืม']) || '7') || 7,
        },
      };
    },
    previewColumns: [
      { label: 'Call No.', render: (m: ClinicalReferenceMaterial) => m.callNumber },
      { label: 'ชื่อรายการ', render: (m: ClinicalReferenceMaterial) => m.title },
      { label: 'จำนวน', render: (m: ClinicalReferenceMaterial) => `${m.availableCopies}/${m.totalCopies}` },
    ],
  } as CsvEntityConfig<ClinicalReferenceMaterial> as unknown as CsvEntityConfig<unknown>,
};
