import 'dotenv/config';
import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import type { Request, Response, NextFunction } from 'express';
import { GoogleGenAI } from '@google/genai';

type UserRole = 'student' | 'faculty' | 'course_officer' | 'admin';
type RoleAccessLevel = 1 | 2 | 3;

type MemberAccountStatus = 'ใช้งานปกติ' | 'ลาศึกษาต่อ/ประชุม' | 'ระงับชั่วคราว';

interface AccountRecord {
  username: string;
  role: UserRole;
  level: RoleAccessLevel;
  displayName: string;
  affiliation: string;
  photoUrl?: string;
  positionTitle?: string;
  department?: string;
  phone?: string;
  email?: string;
  licenseOrCode?: string;
  status?: MemberAccountStatus;
  notes?: string;
  studentId?: string;
  yearLevel?: string;
  studyGroup?: string;
  assignedCourseCodes?: string[];
  salt?: string;
  passwordHash?: string;
  mustChangePassword: boolean;
}

interface PublicAccountSummary {
  username: string;
  role: UserRole;
  level: RoleAccessLevel;
  displayName: string;
  affiliation: string;
  photoUrl?: string;
  positionTitle?: string;
  department?: string;
  phone?: string;
  email?: string;
  licenseOrCode?: string;
  status?: MemberAccountStatus;
  notes?: string;
  studentId?: string;
  yearLevel?: string;
  studyGroup?: string;
  assignedCourseCodes?: string[];
  hasPasswordSet: boolean;
  mustChangePassword: boolean;
}

interface TokenPayload {
  sub: string;
  role: UserRole;
  iat: number;
  exp: number;
}

interface AuthenticatedRequest extends Request {
  authUser?: AccountRecord;
  bearerToken?: string;
}

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.resolve(__dirname, '.data');
const UPLOAD_DIR = path.resolve(DATA_DIR, 'uploads');
const DB_FILE = path.join(DATA_DIR, 'surin-mec-db.json');
const SECRET_FILE = path.join(DATA_DIR, 'session.secret');

function loadOrCreateSessionSecret(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length >= 16) {
    return process.env.SESSION_SECRET.trim();
  }
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    if (fs.existsSync(SECRET_FILE)) {
      const existing = fs.readFileSync(SECRET_FILE, 'utf8').trim();
      if (existing.length >= 32) return existing;
    }
    const generated = crypto.randomBytes(32).toString('hex');
    fs.writeFileSync(SECRET_FILE, generated, { encoding: 'utf8', mode: 0o600 });
    return generated;
  } catch {
    return crypto.randomBytes(32).toString('hex');
  }
}

const SESSION_SECRET = loadOrCreateSessionSecret();

const ADMIN_BOOTSTRAP_PASSCODE = process.env.ADMIN_BOOTSTRAP_PASSCODE?.trim() || '';
const DEFAULT_GOOGLE_SHEETS_ID =
  process.env.GOOGLE_SHEETS_ID?.trim() || '1iwYYWj_IRqdf9IcXzBtoprQgjvEE6w2ghmBSyiHo9LE';
const DEFAULT_GOOGLE_APPS_SCRIPT_URL =
  process.env.GOOGLE_APPS_SCRIPT_URL?.trim() ||
  'https://script.google.com/macros/s/AKfycbxkVZe7xTSq3_p3FLBfNJ2otMUvBTn2GfApLbLtiqMKGxYc2r8KvFwdmD7BTmqp5xVbLw/exec';
const TOKEN_TTL_MS = 12 * 60 * 60 * 1000;

const revokedTokens = new Set<string>();

function hashPassword(password: string, existingSalt?: string): { salt: string; passwordHash: string } {
  const salt = existingSalt || crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return { salt, passwordHash: derived };
}

function verifyPassword(password: string, salt: string, storedHash: string): boolean {
  const derived = crypto.scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(storedHash, 'hex');
  if (derived.length !== storedBuf.length) {
    return false;
  }
  return crypto.timingSafeEqual(derived, storedBuf);
}

function generateReadableTemporaryPassword(): string {
  const digits = String(crypto.randomInt(1000, 9999));
  const suffixChars = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
  const c1 = suffixChars[crypto.randomInt(0, suffixChars.length)];
  const c2 = suffixChars[crypto.randomInt(0, suffixChars.length)];
  return `Surin-${digits}${c1}${c2}`;
}

function signToken(account: AccountRecord): string {
  const payload: TokenPayload = {
    sub: account.username,
    role: account.role,
    iat: Date.now(),
    exp: Date.now() + TOKEN_TTL_MS,
  };
  const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
  const sig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

function verifyToken(token: string): TokenPayload | null {
  if (!token || revokedTokens.has(token)) return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  const expectedSig = crypto.createHmac('sha256', SESSION_SECRET).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig, 'utf8');
  const expectedBuf = Buffer.from(expectedSig, 'utf8');
  if (sigBuf.length !== expectedBuf.length || !crypto.timingSafeEqual(sigBuf, expectedBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf8')) as TokenPayload;
    if (!parsed.sub || typeof parsed.exp !== 'number' || parsed.exp < Date.now()) {
      return null;
    }
    return parsed;
  } catch {
    return null;
  }
}

const SERVER_PORTRAIT_ASSETS = {
  male1: './src/assets/images/student_male_extern_1795505450579.jpg',
  male2: './src/assets/images/student_male_med2_1795505450611.jpg',
  female1: './src/assets/images/student_female_med1_1795505449339.jpg',
  female2: './src/assets/images/student_female_med2_1795505450327.jpg',
} as const;

function sanitizeServerAvatarUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.length > 500_000) return undefined;
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('./') ||
    trimmed.startsWith('/') ||
    /^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(trimmed)
  ) {
    return trimmed;
  }
  return undefined;
}

const VALID_PORTAL_TEMPLATES = new Set([
  'moph_jade_luxe',
  'royal_sapphire_luxe',
  'royal_navy',
  'clinical_emerald',
  'academic_crimson',
  'warm_editorial',
  'slate_modern',
]);

function sanitizeServerFaviconUrl(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed) return '';
  if (trimmed.length > 500_000) return undefined;
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('./') ||
    trimmed.startsWith('/') ||
    /^data:image\/(png|jpeg|jpg|webp|gif|x-icon|vnd\.microsoft\.icon);base64,/i.test(trimmed)
  ) {
    return trimmed;
  }
  return undefined;
}

function sanitizeServerSiteBranding(raw: unknown): Record<string, string> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const src = raw as Record<string, unknown>;
  const templateId =
    typeof src.templateId === 'string' && VALID_PORTAL_TEMPLATES.has(src.templateId)
      ? src.templateId
      : 'moph_jade_luxe';
  const normalizeAbbr = (text: string) => text.replace(/ศพค/g, 'ศศค');
  const siteName =
    typeof src.siteName === 'string' && src.siteName.trim()
      ? normalizeAbbr(src.siteName.trim()).slice(0, 140)
      : 'ศูนย์แพทยศาสตรศึกษาชั้นคลินิก โรงพยาบาลสุรินทร์';
  const siteShortName =
    typeof src.siteShortName === 'string' && src.siteShortName.trim()
      ? normalizeAbbr(src.siteShortName.trim()).slice(0, 64)
      : 'ศศค. โรงพยาบาลสุรินทร์';
  const siteSubtitle =
    typeof src.siteSubtitle === 'string' && src.siteSubtitle.trim()
      ? normalizeAbbr(src.siteSubtitle.trim()).slice(0, 160)
      : 'โครงการผลิตแพทย์เพิ่มเพื่อชาวชนบท (CPIRD) · โรงพยาบาลสุรินทร์';
  const footerAddress =
    typeof src.footerAddress === 'string' && src.footerAddress.trim()
      ? normalizeAbbr(src.footerAddress.trim()).slice(0, 220)
      : 'เลขที่ 68 ถนนหลักเมือง ตำบลในเมือง อำเภอเมืองสุรินทร์ จังหวัดสุรินทร์ 32000 · โทรศัพท์ 044-511-006';
  const logoUrl = sanitizeServerAvatarUrl(src.logoUrl) ?? '';
  const faviconUrl = sanitizeServerFaviconUrl(src.faviconUrl) ?? '';
  return {
    templateId,
    siteName,
    siteShortName,
    siteSubtitle,
    footerAddress,
    ...(logoUrl ? { logoUrl } : {}),
    ...(faviconUrl ? { faviconUrl } : {}),
  };
}

function sanitizeServerPromoVideoUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 1024) return '';
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('./')
  ) {
    return trimmed;
  }
  return '';
}

function sanitizeServerExternalUrl(raw: unknown): string {
  if (typeof raw !== 'string') return '';
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 512) return '';
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('./') ||
    trimmed.startsWith('/')
  ) {
    return trimmed;
  }
  return '';
}

function sanitizeServerEntryPromoPopup(raw: unknown): Record<string, unknown> | undefined {
  if (!raw || typeof raw !== 'object') return undefined;
  const src = raw as Record<string, unknown>;
  const mediaMode =
    src.mediaMode === 'both' ||
    src.mediaMode === 'video' ||
    src.mediaMode === 'image' ||
    src.mediaMode === 'text_only'
      ? src.mediaMode
      : 'image';
  const themeVariant =
    src.themeVariant === 'jade_gold' ||
    src.themeVariant === 'sapphire_gold' ||
    src.themeVariant === 'pearl_glass' ||
    src.themeVariant === 'obsidian_luxe'
      ? src.themeVariant
      : 'jade_gold';
  const displayFrequency =
    src.displayFrequency === 'every_visit' ||
    src.displayFrequency === 'once_per_session' ||
    src.displayFrequency === 'once_per_day'
      ? src.displayFrequency
      : 'once_per_session';
  const ctaActionType =
    src.ctaActionType === 'enter_site' ||
    src.ctaActionType === 'navigate_tab' ||
    src.ctaActionType === 'external_url'
      ? src.ctaActionType
      : 'enter_site';

  return {
    enabled: src.enabled !== false,
    mediaMode,
    themeVariant,
    displayFrequency,
    kicker: typeof src.kicker === 'string' ? src.kicker.trim().slice(0, 120) : '',
    headline:
      typeof src.headline === 'string' && src.headline.trim()
        ? src.headline.trim().slice(0, 180)
        : 'ยินดีต้อนรับสู่พอร์ทัลแพทยศาสตร์คลินิก',
    bodyText: typeof src.bodyText === 'string' ? src.bodyText.trim().slice(0, 1600) : '',
    imageUrl: sanitizeServerAvatarUrl(src.imageUrl) ?? '',
    imageCaption: typeof src.imageCaption === 'string' ? src.imageCaption.trim().slice(0, 180) : '',
    videoUrl: sanitizeServerPromoVideoUrl(src.videoUrl),
    videoAutoplay: Boolean(src.videoAutoplay),
    videoMuted: src.videoMuted !== false,
    ctaLabel:
      typeof src.ctaLabel === 'string' && src.ctaLabel.trim()
        ? src.ctaLabel.trim().slice(0, 64)
        : 'เข้าสู่หน้าแรกเว็บไซต์',
    ctaActionType,
    ctaTargetTab: typeof src.ctaTargetTab === 'string' ? src.ctaTargetTab.slice(0, 24) : 'overview',
    ctaTargetSubSection:
      typeof src.ctaTargetSubSection === 'string' ? src.ctaTargetSubSection.slice(0, 32) : 'rooms',
    ctaExternalUrl: sanitizeServerExternalUrl(src.ctaExternalUrl),
    ...(typeof src.updatedAtLabel === 'string'
      ? { updatedAtLabel: src.updatedAtLabel.trim().slice(0, 60) }
      : {}),
  };
}

function detectValidVideoMagic(buf: Buffer): { ext: 'mp4' | 'webm'; mime: string } | null {
  if (buf.length < 16) return null;
  // MP4 / MOV ISO Base Media File Format: bytes 4..7 == 'ftyp'
  if (buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    return { ext: 'mp4', mime: 'video/mp4' };
  }
  // WebM / Matroska EBML header: 0x1A 0x45 0xDF 0xA3
  if (buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
    return { ext: 'webm', mime: 'video/webm' };
  }
  return null;
}

function normalizeMemberStatus(raw: unknown): MemberAccountStatus | undefined {
  if (raw === 'ใช้งานปกติ' || raw === 'ลาศึกษาต่อ/ประชุม' || raw === 'ระงับชั่วคราว') {
    return raw;
  }
  return undefined;
}

function toPublicSummary(acc: AccountRecord): PublicAccountSummary {
  return {
    username: acc.username,
    role: acc.role,
    level: acc.level,
    displayName: acc.displayName,
    affiliation: acc.affiliation,
    photoUrl: acc.photoUrl || undefined,
    positionTitle: acc.positionTitle,
    department: acc.department,
    phone: acc.phone,
    email: acc.email,
    licenseOrCode: acc.licenseOrCode,
    status: acc.status ?? 'ใช้งานปกติ',
    notes: acc.notes,
    studentId: acc.studentId,
    yearLevel: acc.yearLevel,
    studyGroup: acc.studyGroup,
    assignedCourseCodes: acc.assignedCourseCodes,
    hasPasswordSet: Boolean(acc.passwordHash && acc.salt),
    mustChangePassword: acc.mustChangePassword,
  };
}

function buildInitialAccounts(): Map<string, AccountRecord> {
  const accounts = new Map<string, AccountRecord>();

  const seedList: Omit<AccountRecord, 'mustChangePassword'>[] = [
    {
      username: 'admin',
      role: 'admin',
      level: 3,
      displayName: 'ประธานคณะกรรมการบริหารหลักสูตรและฝ่ายวิชาการ',
      affiliation: 'สำนักงานศูนย์แพทยศาสตรศึกษาชั้นคลินิก รพ.สุรินทร์',
      photoUrl: SERVER_PORTRAIT_ASSETS.male1,
      positionTitle: 'ผู้อำนวยการ / ประธานหลักสูตร ศศค.',
      department: 'สำนักงานศูนย์แพทยศาสตรศึกษาชั้นคลินิก',
      phone: 'ภายใน 2001 · 044-511-006',
      email: 'mec-admin@surinhospital.go.th',
      licenseOrCode: 'MEC-ADMIN-01',
      status: 'ใช้งานปกติ',
    },
    // Per-Course Academic Officers (นักวิชาการประจำรายวิชา)
    {
      username: 'off_ped',
      role: 'course_officer',
      level: 3,
      displayName: 'นางสาวณัฐริกา ใจซื่อ (นักวิชาการรายวิชา กุมารฯ)',
      affiliation: 'กลุ่มงานกุมารเวชศาสตร์ (SUR-PED-502)',
      photoUrl: SERVER_PORTRAIT_ASSETS.female1,
      positionTitle: 'นักวิชาการศึกษาประจำรายวิชา',
      department: 'กลุ่มงานกุมารเวชศาสตร์',
      phone: 'ภายใน 2209',
      email: 'natrika.j@surinhospital.go.th',
      licenseOrCode: 'OFF-PED-01',
      status: 'ใช้งานปกติ',
      assignedCourseCodes: ['SUR-PED-502'],
    },
    {
      username: 'off_med',
      role: 'course_officer',
      level: 3,
      displayName: 'นายธีระวัฒน์ สุริยา (นักวิชาการรายวิชา อายุรฯ)',
      affiliation: 'กลุ่มงานอายุรศาสตร์ (SUR-MED-401)',
      photoUrl: SERVER_PORTRAIT_ASSETS.male2,
      positionTitle: 'นักวิชาการศึกษาประจำรายวิชา',
      department: 'กลุ่มงานอายุรศาสตร์',
      phone: 'ภายใน 2109',
      email: 'teerawat.s@surinhospital.go.th',
      licenseOrCode: 'OFF-MED-01',
      status: 'ใช้งานปกติ',
      assignedCourseCodes: ['SUR-MED-401'],
    },
    {
      username: 'off_surg',
      role: 'course_officer',
      level: 3,
      displayName: 'นางสาวศศิวิมล พูลสุข (นักวิชาการรายวิชา ศัลยฯ)',
      affiliation: 'กลุ่มงานศัลยศาสตร์ (SUR-SURG-402)',
      photoUrl: SERVER_PORTRAIT_ASSETS.female2,
      positionTitle: 'นักวิชาการศึกษาประจำรายวิชา',
      department: 'กลุ่มงานศัลยศาสตร์',
      phone: 'ภายใน 2309',
      email: 'sasiwimon.p@surinhospital.go.th',
      licenseOrCode: 'OFF-SURG-01',
      status: 'ใช้งานปกติ',
      assignedCourseCodes: ['SUR-SURG-402'],
    },
    {
      username: 'off_obg',
      role: 'course_officer',
      level: 3,
      displayName: 'นางสาวปิยะพร จันทร์งาม (นักวิชาการรายวิชา สูติฯ)',
      affiliation: 'กลุ่มงานสูติศาสตร์-นรีเวชวิทยา (SUR-OBG-501)',
      photoUrl: SERVER_PORTRAIT_ASSETS.female1,
      positionTitle: 'นักวิชาการศึกษาประจำรายวิชา',
      department: 'กลุ่มงานสูติศาสตร์-นรีเวชวิทยา',
      phone: 'ภายใน 2409',
      email: 'piyaporn.c@surinhospital.go.th',
      licenseOrCode: 'OFF-OBG-01',
      status: 'ใช้งานปกติ',
      assignedCourseCodes: ['SUR-OBG-501'],
    },
    // Faculty Physicians
    {
      username: 'dr_pinyada',
      role: 'faculty',
      level: 2,
      displayName: 'อ.ภิญญดา แก้วปลั่ง',
      affiliation: 'อาจารย์แพทย์ กลุ่มงานกุมารเวชศาสตร์',
      photoUrl: SERVER_PORTRAIT_ASSETS.female2,
      positionTitle: 'อาจารย์แพทย์พี่เลี้ยง / ประเมิน OSCE',
      department: 'กลุ่มงานกุมารเวชศาสตร์',
      phone: 'ภายใน 2204',
      email: 'pinyada.k@surinhospital.go.th',
      licenseOrCode: 'ว.49812',
      status: 'ใช้งานปกติ',
      assignedCourseCodes: ['SUR-PED-502'],
    },
    {
      username: 'dr_napassorn',
      role: 'faculty',
      level: 2,
      displayName: 'พญ. นภัสสร สุขเจริญ',
      affiliation: 'หัวหน้ากลุ่มงานกุมารเวชศาสตร์',
      photoUrl: SERVER_PORTRAIT_ASSETS.female1,
      positionTitle: 'หัวหน้ากลุ่มงานกุมารเวชศาสตร์',
      department: 'กลุ่มงานกุมารเวชศาสตร์',
      phone: 'ภายใน 2201',
      email: 'napassorn.s@surinhospital.go.th',
      licenseOrCode: 'ว.45630',
      status: 'ใช้งานปกติ',
      assignedCourseCodes: ['SUR-PED-502'],
    },
    {
      username: 'dr_ekarat',
      role: 'faculty',
      level: 2,
      displayName: 'นพ. เอกรัตน์ วัฒนสุรินทร์',
      affiliation: 'หัวหน้ากลุ่มงานอายุรศาสตร์',
      photoUrl: SERVER_PORTRAIT_ASSETS.male1,
      positionTitle: 'หัวหน้ากลุ่มงานอายุรศาสตร์',
      department: 'กลุ่มงานอายุรศาสตร์',
      phone: 'ภายใน 2101',
      email: 'ekkarat.w@surinhospital.go.th',
      licenseOrCode: 'ว.41208',
      status: 'ใช้งานปกติ',
      assignedCourseCodes: ['SUR-MED-401'],
    },
    {
      username: 'dr_kittipong',
      role: 'faculty',
      level: 2,
      displayName: 'นพ. กิตติพงษ์ จันทรา',
      affiliation: 'หัวหน้ากลุ่มงานศัลยศาสตร์',
      photoUrl: SERVER_PORTRAIT_ASSETS.male2,
      positionTitle: 'หัวหน้ากลุ่มงานศัลยศาสตร์',
      department: 'กลุ่มงานศัลยศาสตร์',
      phone: 'ภายใน 2301',
      email: 'kittipong.c@surinhospital.go.th',
      licenseOrCode: 'ว.42815',
      status: 'ใช้งานปกติ',
      assignedCourseCodes: ['SUR-SURG-402'],
    },
    {
      username: 'dr_siriporn',
      role: 'faculty',
      level: 2,
      displayName: 'พญ. ศิริพร วงศ์สุวรรณ',
      affiliation: 'หัวหน้ากลุ่มงานสูติศาสตร์-นรีเวชวิทยา',
      photoUrl: SERVER_PORTRAIT_ASSETS.female1,
      positionTitle: 'หัวหน้ากลุ่มงานสูติศาสตร์-นรีเวชวิทยา',
      department: 'กลุ่มงานสูติศาสตร์-นรีเวชวิทยา',
      phone: 'ภายใน 2401',
      email: 'siriporn.w@surinhospital.go.th',
      licenseOrCode: 'ว.44109',
      status: 'ใช้งานปกติ',
      assignedCourseCodes: ['SUR-OBG-501'],
    },
    {
      username: 'dr_phuritat',
      role: 'faculty',
      level: 2,
      displayName: 'นพ. ภูริทัต ศรีสวัสดิ์',
      affiliation: 'หัวหน้ากลุ่มงานเวชศาสตร์ฉุกเฉิน',
      photoUrl: SERVER_PORTRAIT_ASSETS.male1,
      positionTitle: 'หัวหน้ากลุ่มงานเวชศาสตร์ฉุกเฉิน',
      department: 'กลุ่มงานเวชศาสตร์ฉุกเฉิน',
      phone: 'ภายใน 1660',
      email: 'phuritat.s@surinhospital.go.th',
      licenseOrCode: 'ว.47922',
      status: 'ใช้งานปกติ',
      assignedCourseCodes: ['SUR-MED-401', 'SUR-SURG-402'],
    },
  ];

  const students: [string, string, string, string, string, string][] = [
    ['66104011', 'นศพ. กิตติคุณ แสงสุริยา', '4', 'กลุ่ม A', SERVER_PORTRAIT_ASSETS.male1, '089-411-4011'],
    ['66104015', 'นศพ. ชนิกานต์ วงศ์ทอง', '4', 'กลุ่ม A', SERVER_PORTRAIT_ASSETS.female1, '089-411-4015'],
    ['66104019', 'นศพ. พงศกร ศรีชัย', '4', 'กลุ่ม A', SERVER_PORTRAIT_ASSETS.male2, '089-411-4019'],
    ['66104024', 'นศพ. วริศรา รัตนกุล', '4', 'กลุ่ม B', SERVER_PORTRAIT_ASSETS.female2, '089-411-4024'],
    ['66104028', 'นศพ. อภิสิทธิ์ บุญทวี', '4', 'กลุ่ม B', SERVER_PORTRAIT_ASSETS.male1, '089-411-4028'],
    ['66104032', 'นศพ. ณัฐพล แก้วมณี', '4', 'กลุ่ม C', SERVER_PORTRAIT_ASSETS.male2, '089-411-4032'],
    ['66104036', 'นศพ. ภัทรวดี สุวรรณชัย', '4', 'กลุ่ม C', SERVER_PORTRAIT_ASSETS.female1, '089-411-4036'],
    ['65104102', 'นศพ. กวินทัต สุขสมบูรณ์', '5', 'กลุ่ม A', SERVER_PORTRAIT_ASSETS.male1, '086-512-4102'],
    ['65104105', 'นศพ. ณิชาภัทร เจริญศรี', '5', 'กลุ่ม A', SERVER_PORTRAIT_ASSETS.female2, '086-512-4105'],
    ['65104127', 'นศพ. ธีรภัทร บุญเรือง', '5', 'กลุ่ม A', SERVER_PORTRAIT_ASSETS.male2, '086-512-4127'],
    ['65104131', 'นศพ. ปวริศร์ ทองดี', '5', 'กลุ่ม A', SERVER_PORTRAIT_ASSETS.male1, '086-512-4131'],
    ['65104109', 'นศพ. กชพร สุขสม', '5', 'กลุ่ม B', SERVER_PORTRAIT_ASSETS.female1, '086-512-4109'],
    ['65104114', 'นศพ. พิชญา วงศ์สุรินทร์', '5', 'กลุ่ม B', SERVER_PORTRAIT_ASSETS.female2, '086-512-4114'],
    ['65104118', 'นศพ. ศุภกร มั่นคง', '5', 'กลุ่ม B', SERVER_PORTRAIT_ASSETS.male2, '086-512-4118'],
    ['65104122', 'นศพ. อรปรียา แก้วใส', '5', 'กลุ่ม B', SERVER_PORTRAIT_ASSETS.female1, '086-512-4122'],
    ['65104135', 'นศพ. จิรวัฒน์ พรมมา', '5', 'กลุ่ม C', SERVER_PORTRAIT_ASSETS.male1, '086-512-4135'],
    ['65104139', 'นศพ. ชุติมณฑน์ ใจตรง', '5', 'กลุ่ม C', SERVER_PORTRAIT_ASSETS.female2, '086-512-4139'],
    ['64104218', 'นศพ. ธนภัทร ศรีสุรินทร์', '6', 'กลุ่ม A', SERVER_PORTRAIT_ASSETS.male1, '081-641-0421'],
    ['64104221', 'นศพ. พิมพ์ชนก รักชาติ', '6', 'กลุ่ม A', SERVER_PORTRAIT_ASSETS.female1, '081-641-0422'],
    ['64104225', 'นศพ. ภานุพงศ์ ชาญชัย', '6', 'กลุ่ม A', SERVER_PORTRAIT_ASSETS.male2, '081-641-0425'],
    ['64104230', 'นศพ. รัชชานนท์ ทองคำ', '6', 'กลุ่ม B', SERVER_PORTRAIT_ASSETS.male1, '081-641-0430'],
    ['64104234', 'นศพ. สิริยากร แสงแก้ว', '6', 'กลุ่ม B', SERVER_PORTRAIT_ASSETS.female2, '081-641-0434'],
    ['64104241', 'นศพ. เอกชัย ชื่นชม', '6', 'กลุ่ม C', SERVER_PORTRAIT_ASSETS.male2, '081-641-0441'],
  ];

  for (const item of seedList) {
    accounts.set(item.username, { ...item, mustChangePassword: false });
  }

  for (const [studentId, studentName, yearLevel, group, photoUrl, phone] of students) {
    const username = `std_${studentId}`;
    accounts.set(username, {
      username,
      role: 'student',
      level: 1,
      displayName: studentName,
      affiliation: `ชั้นปีที่ ${yearLevel} (${group}) · รหัส ${studentId}`,
      photoUrl,
      positionTitle: `นักศึกษาแพทย์ชั้นปีที่ ${yearLevel}${yearLevel === '6' ? ' (Extern)' : ''}`,
      department: 'ศูนย์แพทยศาสตรศึกษาชั้นคลินิก รพ.สุรินทร์',
      phone,
      email: `${studentId}@student.surinmec.ac.th`,
      licenseOrCode: studentId,
      status: 'ใช้งานปกติ',
      studentId,
      yearLevel,
      studyGroup: group,
      mustChangePassword: true,
    });
  }

  return accounts;
}

interface ServerAuditLogEntry {
  id: string;
  isoTimestamp: string;
  timestampLabel: string;
  actorName: string;
  actorUsername: string;
  actorRole: UserRole;
  category: string;
  action: string;
  targetLabel: string;
  detail: string;
}

interface PersistedDbPayload {
  version: number;
  updatedAt: string;
  updatedBy: string;
  accounts: AccountRecord[];
  portalState: Record<string, unknown>;
  auditLogs: ServerAuditLogEntry[];
}

function loadPersistedDb(): {
  accounts: Map<string, AccountRecord>;
  portalState: Record<string, unknown>;
  auditLogs: ServerAuditLogEntry[];
  updatedAt: string;
  updatedBy: string;
} {
  const defaultAccounts = buildInitialAccounts();
  try {
    if (!fs.existsSync(DB_FILE)) {
      return {
        accounts: defaultAccounts,
        portalState: {},
        auditLogs: [],
        updatedAt: new Date().toISOString(),
        updatedBy: 'system',
      };
    }
    const raw = fs.readFileSync(DB_FILE, 'utf8');
    const parsed = JSON.parse(raw) as Partial<PersistedDbPayload>;
    const accounts = new Map<string, AccountRecord>();
    if (Array.isArray(parsed.accounts) && parsed.accounts.length > 0) {
      for (const acc of parsed.accounts) {
        if (acc && typeof acc.username === 'string') {
          const seed = defaultAccounts.get(acc.username);
          accounts.set(acc.username, {
            ...seed,
            ...acc,
            photoUrl: acc.photoUrl !== undefined ? acc.photoUrl : seed?.photoUrl,
            positionTitle: acc.positionTitle ?? seed?.positionTitle,
            department: acc.department ?? seed?.department,
            phone: acc.phone ?? seed?.phone,
            email: acc.email ?? seed?.email,
            licenseOrCode: acc.licenseOrCode ?? seed?.licenseOrCode,
            yearLevel: acc.yearLevel !== undefined ? acc.yearLevel : seed?.yearLevel,
            studyGroup: acc.studyGroup !== undefined ? acc.studyGroup : seed?.studyGroup,
            status: acc.status ?? seed?.status ?? 'ใช้งานปกติ',
          });
        }
      }
      for (const [uname, seed] of defaultAccounts.entries()) {
        if (!accounts.has(uname)) {
          accounts.set(uname, seed);
        }
      }
    } else {
      for (const [uname, seed] of defaultAccounts.entries()) {
        accounts.set(uname, seed);
      }
    }
    return {
      accounts,
      portalState:
        parsed.portalState && typeof parsed.portalState === 'object' ? parsed.portalState : {},
      auditLogs: Array.isArray(parsed.auditLogs) ? parsed.auditLogs.slice(0, 500) : [],
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : new Date().toISOString(),
      updatedBy: typeof parsed.updatedBy === 'string' ? parsed.updatedBy : 'system',
    };
  } catch {
    return {
      accounts: defaultAccounts,
      portalState: {},
      auditLogs: [],
      updatedAt: new Date().toISOString(),
      updatedBy: 'system',
    };
  }
}

interface PasswordResetRequestRecord {
  id: string;
  username: string;
  displayName: string;
  contactNote: string;
  requestedAtIso: string;
  status: 'pending' | 'resolved';
  resolvedBy?: string;
}

const persistedDb = loadPersistedDb();
const accountStore = persistedDb.accounts;
let portalStateStore: Record<string, unknown> = persistedDb.portalState;
let auditLogStore: ServerAuditLogEntry[] = persistedDb.auditLogs;
let portalUpdatedAt = persistedDb.updatedAt;
let portalUpdatedBy = persistedDb.updatedBy;
let passwordResetRequestStore: PasswordResetRequestRecord[] = Array.isArray(
  (portalStateStore as Record<string, unknown>).__passwordResetRequests
)
  ? ((portalStateStore as Record<string, unknown>)
      .__passwordResetRequests as PasswordResetRequestRecord[])
  : [];

interface ServerPdpaDataRequest {
  id: string;
  requesterUsername: string;
  requesterName: string;
  requesterRole: UserRole | 'visitor';
  requestType: 'access_copy' | 'rectification' | 'erasure_restrict';
  detail: string;
  status: 'รอดำเนินการ' | 'กำลังตรวจสอบ' | 'ดำเนินการแล้ว' | 'ปฏิเสธคำร้อง';
  resolutionNote?: string;
  resolvedBy?: string;
  submittedAtLabel: string;
  resolvedAtLabel?: string;
}

interface ServerNotificationDelivery {
  id: string;
  bookingId?: string;
  channel: 'email' | 'line' | 'telegram' | 'webhook';
  recipient: string;
  subject: string;
  message: string;
  status: 'sent' | 'queued_relay' | 'unconfigured' | 'failed';
  timestampIso: string;
  timestampLabel: string;
  actorName: string;
  detail?: string;
}

interface ServerPortalSnapshot {
  id: string;
  createdAtIso: string;
  createdAtLabel: string;
  createdBy: string;
  reason: string;
  keyCount: number;
  sizeKb: number;
  state: Record<string, unknown>;
}

interface ServerVerifiedDocument {
  code: string;
  studentId: string;
  studentName: string;
  yearLevel: '4' | '5' | '6';
  issuedBy: string;
  issuedAtLabel: string;
  issuedAtIso: string;
  approvedLogbookCount: number;
  gpaLabel: string;
  quotaPercent: number;
  checksum: string;
}

let pdpaRequestStore: ServerPdpaDataRequest[] = Array.isArray(
  (portalStateStore as Record<string, unknown>).__pdpaRequests
)
  ? ((portalStateStore as Record<string, unknown>)
      .__pdpaRequests as ServerPdpaDataRequest[])
  : [];

let notificationDeliveryStore: ServerNotificationDelivery[] = Array.isArray(
  (portalStateStore as Record<string, unknown>).__notificationDeliveries
)
  ? ((portalStateStore as Record<string, unknown>)
      .__notificationDeliveries as ServerNotificationDelivery[])
  : [];

let portalSnapshotStore: ServerPortalSnapshot[] = Array.isArray(
  (portalStateStore as Record<string, unknown>).__portalSnapshots
)
  ? ((portalStateStore as Record<string, unknown>)
      .__portalSnapshots as ServerPortalSnapshot[])
  : [];

let verifiedDocStore: ServerVerifiedDocument[] = Array.isArray(
  (portalStateStore as Record<string, unknown>).__verifiedDocuments
)
  ? ((portalStateStore as Record<string, unknown>)
      .__verifiedDocuments as ServerVerifiedDocument[])
  : [];

function savePersistedDb(): void {
  try {
    fs.mkdirSync(DATA_DIR, { recursive: true });
    portalStateStore.__passwordResetRequests = passwordResetRequestStore.slice(0, 100);
    portalStateStore.__pdpaRequests = pdpaRequestStore.slice(0, 300);
    portalStateStore.__notificationDeliveries = notificationDeliveryStore.slice(0, 200);
    portalStateStore.__portalSnapshots = portalSnapshotStore.slice(0, 12);
    portalStateStore.__verifiedDocuments = verifiedDocStore.slice(0, 300);
    const payload: PersistedDbPayload = {
      version: 1,
      updatedAt: portalUpdatedAt,
      updatedBy: portalUpdatedBy,
      accounts: Array.from(accountStore.values()),
      portalState: portalStateStore,
      auditLogs: auditLogStore.slice(0, 500),
    };
    const tmpFile = `${DB_FILE}.${process.pid}.tmp`;
    fs.writeFileSync(tmpFile, JSON.stringify(payload), { encoding: 'utf8', mode: 0o600 });
    fs.renameSync(tmpFile, DB_FILE);
  } catch {
    // Ignore filesystem permission issues in read-only sandboxes
  }
}

function appendServerAuditLog(entry: Omit<ServerAuditLogEntry, 'id' | 'isoTimestamp' | 'timestampLabel'>): ServerAuditLogEntry {
  const now = new Date();
  const timestampLabel = new Intl.DateTimeFormat('th-TH', {
    timeZone: 'Asia/Bangkok',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(now);
  const full: ServerAuditLogEntry = {
    ...entry,
    id: `aud-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
    isoTimestamp: now.toISOString(),
    timestampLabel,
  };
  auditLogStore = [full, ...auditLogStore].slice(0, 500);
  return full;
}

function requireAuth(req: AuthenticatedRequest, res: Response, next: NextFunction): void {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) {
    res.status(401).json({ error: 'กรุณาเข้าสู่ระบบก่อนดำเนินการ' });
    return;
  }
  const token = header.slice('Bearer '.length).trim();
  const payload = verifyToken(token);
  if (!payload) {
    res.status(401).json({ error: 'เซสชันหมดอายุหรือไม่ถูกต้อง กรุณาเข้าสู่ระบบใหม่' });
    return;
  }
  const account = accountStore.get(payload.sub);
  if (!account || account.role !== payload.role) {
    res.status(401).json({ error: 'สิทธิ์หรือเซสชันมีการเปลี่ยนแปลง กรุณาเข้าสู่ระบบใหม่' });
    return;
  }
  req.authUser = account;
  req.bearerToken = token;
  next();
}

function canActorManageTarget(actor: AccountRecord, target: AccountRecord): boolean {
  if (actor.role === 'admin') {
    return true;
  }
  if (actor.role === 'course_officer') {
    if (target.role === 'student') return true;
    if (target.role === 'faculty') {
      const actorCourses = actor.assignedCourseCodes ?? [];
      const targetCourses = target.assignedCourseCodes ?? [];
      return targetCourses.length === 0 || targetCourses.some((c) => actorCourses.includes(c));
    }
    return false;
  }
  return false;
}

async function startServer(): Promise<void> {
  const app = express();
  app.use('/api/portal/upload-promo-video', express.json({ limit: '22mb' }));
  app.use(express.json({ limit: '6mb' }));

  app.get('/api/auth/bootstrap-status', (_req: Request, res: Response) => {
    const adminAcc = accountStore.get('admin');
    const adminConfigured = Boolean(adminAcc?.passwordHash);
    const publicDirectory = Array.from(accountStore.values()).map((acc) => ({
      username: acc.username,
      role: acc.role,
      displayName: acc.displayName,
      affiliation: acc.affiliation,
      photoUrl: acc.photoUrl || undefined,
      positionTitle: acc.positionTitle,
      department: acc.department,
      status: acc.status ?? 'ใช้งานปกติ',
      studentId: acc.studentId,
      assignedCourseCodes: acc.assignedCourseCodes,
      hasPasswordSet: Boolean(acc.passwordHash),
    }));
    res.json({
      adminConfigured,
      requiresBootstrapPasscode: Boolean(ADMIN_BOOTSTRAP_PASSCODE),
      accounts: publicDirectory,
    });
  });

  app.post('/api/auth/setup-admin', (req: Request, res: Response) => {
    const adminAcc = accountStore.get('admin');
    if (!adminAcc) {
      res.status(500).json({ error: 'ไม่พบข้อมูลบัญชีผู้ดูแลระบบ' });
      return;
    }
    if (adminAcc.passwordHash) {
      res.status(409).json({ error: 'บัญชีผู้ดูแลระบบถูกตั้งค่าไว้แล้ว กรุณาเข้าสู่ระบบ' });
      return;
    }

    const body = req.body as { newPassword?: unknown; bootstrapPasscode?: unknown };
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword.trim() : '';
    const bootstrapPasscode =
      typeof body.bootstrapPasscode === 'string' ? body.bootstrapPasscode.trim() : '';

    if (ADMIN_BOOTSTRAP_PASSCODE) {
      const a = Buffer.from(bootstrapPasscode, 'utf8');
      const b = Buffer.from(ADMIN_BOOTSTRAP_PASSCODE, 'utf8');
      if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
        res.status(403).json({ error: 'รหัสยืนยันเริ่มต้นไม่ถูกต้อง' });
        return;
      }
    }

    if (newPassword.length < 8 || newPassword.length > 72) {
      res.status(400).json({ error: 'รหัสผ่านต้องมีความยาว 8–72 ตัวอักษร' });
      return;
    }

    const { salt, passwordHash } = hashPassword(newPassword);
    adminAcc.salt = salt;
    adminAcc.passwordHash = passwordHash;
    adminAcc.mustChangePassword = false;
    appendServerAuditLog({
      actorName: adminAcc.displayName,
      actorUsername: adminAcc.username,
      actorRole: adminAcc.role,
      category: 'auth',
      action: 'ตั้งค่ารหัสผ่านผู้ดูแลระบบครั้งแรก',
      targetLabel: adminAcc.username,
      detail: 'เปิดใช้งานบัญชีผู้ดูแลระบบ (ระดับ 3B) สำเร็จ',
    });
    savePersistedDb();

    const token = signToken(adminAcc);
    res.json({
      token,
      user: toPublicSummary(adminAcc),
    });
  });

  app.post('/api/auth/login', (req: Request, res: Response) => {
    const body = req.body as { username?: unknown; password?: unknown };
    const username = typeof body.username === 'string' ? body.username.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!username || !password) {
      res.status(400).json({ error: 'กรุณากรอกชื่อผู้ใช้ (Username) และรหัสผ่าน' });
      return;
    }

    const account = accountStore.get(username);
    if (!account) {
      res.status(401).json({ error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });
      return;
    }

    if (!account.passwordHash || !account.salt) {
      res.status(401).json({
        error:
          'บัญชีนี้ยังไม่ได้ออกรหัสผ่าน กรุณาติดต่อผู้ดูแลระบบหรือนักวิชาการประจำรายวิชาเพื่อออกรหัสผ่านเริ่มต้น',
      });
      return;
    }

    if (account.status === 'ระงับชั่วคราว') {
      res.status(403).json({
        error: 'บัญชีสมาชิกนี้ถูกระงับการใช้งานชั่วคราว กรุณาติดต่อผู้ดูแลระบบ',
      });
      return;
    }

    const valid = verifyPassword(password, account.salt, account.passwordHash);
    if (!valid) {
      res.status(401).json({ error: 'ชื่อผู้ใช้หรือรหัสผ่านไม่ถูกต้อง' });
      return;
    }

    const token = signToken(account);
    res.json({
      token,
      user: toPublicSummary(account),
    });
  });

  const FIREBASE_APPLET_PROJECT_ID = (() => {
    try {
      const cfgPath = path.resolve(__dirname, 'firebase-applet-config.json');
      if (fs.existsSync(cfgPath)) {
        const parsed = JSON.parse(fs.readFileSync(cfgPath, 'utf8')) as { projectId?: string };
        if (parsed.projectId) return parsed.projectId;
      }
    } catch {
      // Fallback to env
    }
    return process.env.FIREBASE_PROJECT_ID?.trim() || 'gen-lang-client-0875513815';
  })();
  const BOOTSTRAP_SSO_ADMIN_EMAIL = 'ekkarat01.sur@gmail.com';
  let googleCertCache: { certs: Record<string, string>; expiresAt: number } | null = null;

  async function fetchFirebasePublicCerts(): Promise<Record<string, string>> {
    if (googleCertCache && Date.now() < googleCertCache.expiresAt) {
      return googleCertCache.certs;
    }
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 8000);
    try {
      const res = await fetch(
        'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
        { signal: controller.signal }
      );
      if (!res.ok) throw new Error('Unable to load Google public certs');
      const certs = (await res.json()) as Record<string, string>;
      const cacheHeader = res.headers.get('cache-control') || '';
      const maxAgeMatch = cacheHeader.match(/max-age=(\d+)/i);
      const maxAgeSec = maxAgeMatch ? Math.min(21600, Number(maxAgeMatch[1])) : 3600;
      googleCertCache = { certs, expiresAt: Date.now() + maxAgeSec * 1000 };
      return certs;
    } finally {
      clearTimeout(timeout);
    }
  }

  async function verifyFirebaseIdTokenOnServer(idToken: string): Promise<{
    uid: string;
    email: string;
    emailVerified: boolean;
    name?: string;
  } | null> {
    const parts = idToken.split('.');
    if (parts.length !== 3) return null;
    const [headerB64, payloadB64, sigB64] = parts;
    let header: { alg?: string; kid?: string };
    let payload: {
      aud?: string;
      iss?: string;
      sub?: string;
      exp?: number;
      iat?: number;
      email?: string;
      email_verified?: boolean;
      name?: string;
    };
    try {
      header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8'));
      payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8'));
    } catch {
      return null;
    }
    if (header.alg !== 'RS256' || typeof header.kid !== 'string' || !header.kid) return null;
    const certs = await fetchFirebasePublicCerts();
    const certPem = certs[header.kid];
    if (!certPem) return null;

    const verifier = crypto.createVerify('RSA-SHA256');
    verifier.update(`${headerB64}.${payloadB64}`);
    verifier.end();
    const sigBuf = Buffer.from(sigB64, 'base64url');
    if (!verifier.verify(certPem, sigBuf)) return null;

    const nowSec = Math.floor(Date.now() / 1000);
    const expectedIss = `https://securetoken.google.com/${FIREBASE_APPLET_PROJECT_ID}`;
    if (
      payload.aud !== FIREBASE_APPLET_PROJECT_ID ||
      payload.iss !== expectedIss ||
      typeof payload.sub !== 'string' ||
      !payload.sub ||
      typeof payload.exp !== 'number' ||
      payload.exp <= nowSec ||
      typeof payload.iat !== 'number' ||
      payload.iat > nowSec + 300 ||
      typeof payload.email !== 'string' ||
      !payload.email_verified
    ) {
      return null;
    }
    return {
      uid: payload.sub,
      email: payload.email.trim().toLowerCase(),
      emailVerified: true,
      name: typeof payload.name === 'string' ? payload.name.trim() : undefined,
    };
  }

  app.post('/api/auth/google-sso', async (req: Request, res: Response) => {
    const body = (req.body ?? {}) as { idToken?: unknown };
    const idToken = typeof body.idToken === 'string' ? body.idToken.trim() : '';
    if (!idToken || idToken.length > 8192) {
      res.status(400).json({ error: 'ไม่พบโทเค็นยืนยันตัวตน Google' });
      return;
    }

    try {
      const verified = await verifyFirebaseIdTokenOnServer(idToken);
      if (!verified || !verified.emailVerified) {
        res.status(401).json({ error: 'ไม่สามารถยืนยันสิทธิ์บัญชี Google หรืออีเมลยังไม่ได้ยืนยัน' });
        return;
      }

      let matchedAccount = Array.from(accountStore.values()).find(
        (acc) => acc.email && acc.email.trim().toLowerCase() === verified.email
      );
      if (!matchedAccount && verified.email === BOOTSTRAP_SSO_ADMIN_EMAIL) {
        matchedAccount = accountStore.get('admin');
      }

      if (!matchedAccount) {
        res.status(403).json({
          error: `อีเมล ${verified.email} ยังไม่ถูกผูกกับบัญชีในระบบ ศศค. กรุณาติดต่อแอดมินเพื่อเพิ่มอีเมลนี้ในโปรไฟล์สมาชิก`,
        });
        return;
      }

      if (matchedAccount.status === 'ระงับชั่วคราว') {
        res.status(403).json({
          error: 'บัญชีสมาชิกนี้ถูกระงับการใช้งานชั่วคราว กรุณาติดต่อผู้ดูแลระบบ',
        });
        return;
      }

      const token = signToken(matchedAccount);
      appendServerAuditLog({
        actorName: matchedAccount.displayName,
        actorUsername: matchedAccount.username,
        actorRole: matchedAccount.role,
        category: 'auth',
        action: 'เข้าสู่ระบบด้วย Google Account (SSO)',
        targetLabel: verified.email,
        detail: `เชื่อมสิทธิ์บัญชี ${matchedAccount.username} (${matchedAccount.role}) ผ่าน Google SSO`,
      });
      savePersistedDb();

      res.json({
        token,
        user: toPublicSummary(matchedAccount),
      });
    } catch {
      res.status(502).json({ error: 'ไม่สามารถตรวจสอบความถูกต้องของบัญชี Google ได้ในขณะนี้' });
    }
  });

  app.post('/api/auth/logout', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    if (req.bearerToken) {
      revokedTokens.add(req.bearerToken);
    }
    res.json({ ok: true });
  });

  app.get('/api/auth/me', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    if (!req.authUser) {
      res.status(401).json({ error: 'ไม่ได้เข้าสู่ระบบ' });
      return;
    }
    res.json({ user: toPublicSummary(req.authUser) });
  });

  app.post('/api/auth/change-password', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser;
    if (!actor || !actor.passwordHash || !actor.salt) {
      res.status(401).json({ error: 'ไม่ได้เข้าสู่ระบบ' });
      return;
    }
    const body = req.body as { currentPassword?: unknown; newPassword?: unknown };
    const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
    const newPassword = typeof body.newPassword === 'string' ? body.newPassword.trim() : '';

    if (!verifyPassword(currentPassword, actor.salt, actor.passwordHash)) {
      res.status(403).json({ error: 'รหัสผ่านปัจจุบันไม่ถูกต้อง' });
      return;
    }
    if (newPassword.length < 8 || newPassword.length > 72) {
      res.status(400).json({ error: 'รหัสผ่านใหม่ต้องมีความยาว 8–72 ตัวอักษร' });
      return;
    }

    const { salt, passwordHash } = hashPassword(newPassword);
    actor.salt = salt;
    actor.passwordHash = passwordHash;
    actor.mustChangePassword = false;
    savePersistedDb();

    res.json({ user: toPublicSummary(actor) });
  });

  app.post('/api/auth/request-password-reset', (req: Request, res: Response) => {
    const body = req.body as { username?: unknown; contactNote?: unknown };
    const username =
      typeof body.username === 'string'
        ? body.username.trim().toLowerCase().slice(0, 48)
        : '';
    const contactNote =
      typeof body.contactNote === 'string'
        ? body.contactNote.trim().slice(0, 200)
        : '';

    if (!username || username.length < 3) {
      res.status(400).json({ error: 'กรุณาระบุชื่อผู้ใช้งาน (Username) อย่างน้อย 3 ตัวอักษร' });
      return;
    }

    const account = accountStore.get(username);
    if (account) {
      const requestRecord: PasswordResetRequestRecord = {
        id: `pwr-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
        username: account.username,
        displayName: account.displayName,
        contactNote: contactNote || 'ไม่ได้ระบุช่องทางติดต่อเพิ่มเติม',
        requestedAtIso: new Date().toISOString(),
        status: 'pending',
      };
      passwordResetRequestStore = [
        requestRecord,
        ...passwordResetRequestStore.filter((r) => r.username !== account.username),
      ].slice(0, 100);
      appendServerAuditLog({
        actorName: account.displayName,
        actorUsername: account.username,
        actorRole: account.role,
        category: 'auth',
        action: 'ยื่นคำขอรีเซ็ตรหัสผ่านด้วยตนเอง',
        targetLabel: account.username,
        detail: requestRecord.contactNote,
      });
      savePersistedDb();
    }

    // Neutral response prevents account enumeration
    res.json({
      ok: true,
      message:
        'ระบบบันทึกคำขอรีเซ็ตรหัสผ่านเรียบร้อยแล้ว กรุณาติดต่อผู้ดูแลระบบหรือนักวิชาการประจำรายวิชาเพื่อรับรหัสผ่านชั่วคราวใหม่',
    });
  });

  app.get('/api/auth/reset-requests', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser;
    if (!actor || (actor.role !== 'admin' && actor.role !== 'course_officer')) {
      res.status(403).json({ error: 'สงวนสิทธิ์เฉพาะแอดมินหรือนักวิชาการประจำรายวิชา' });
      return;
    }
    res.json({ requests: passwordResetRequestStore.filter((r) => r.status === 'pending') });
  });

  app.post('/api/auth/resolve-reset-request', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser;
    if (!actor || (actor.role !== 'admin' && actor.role !== 'course_officer')) {
      res.status(403).json({ error: 'สงวนสิทธิ์เฉพาะแอดมินหรือนักวิชาการประจำรายวิชา' });
      return;
    }
    const body = req.body as { id?: unknown };
    const id = typeof body.id === 'string' ? body.id.trim() : '';
    passwordResetRequestStore = passwordResetRequestStore.map((r) =>
      r.id === id ? { ...r, status: 'resolved', resolvedBy: actor.displayName } : r
    );
    savePersistedDb();
    res.json({ ok: true });
  });

  app.get('/api/auth/users', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser;
    if (!actor || (actor.role !== 'admin' && actor.role !== 'course_officer')) {
      res.status(403).json({ error: 'สิทธิ์ไม่เพียงพอสำหรับการจัดการบัญชีผู้ใช้' });
      return;
    }

    const users = Array.from(accountStore.values())
      .filter((target) => actor.role === 'admin' || canActorManageTarget(actor, target))
      .map(toPublicSummary);

    res.json({ users });
  });

  app.post('/api/auth/users', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser;
    if (!actor || (actor.role !== 'admin' && actor.role !== 'course_officer')) {
      res.status(403).json({ error: 'สงวนสิทธิ์เฉพาะผู้ดูแลระบบหรือนักวิชาการประจำรายวิชา' });
      return;
    }

    const body = req.body as {
      username?: unknown;
      customPassword?: unknown;
      displayName?: unknown;
      role?: unknown;
      affiliation?: unknown;
      photoUrl?: unknown;
      positionTitle?: unknown;
      department?: unknown;
      phone?: unknown;
      email?: unknown;
      licenseOrCode?: unknown;
      status?: unknown;
      notes?: unknown;
      studentId?: unknown;
      yearLevel?: unknown;
      studyGroup?: unknown;
      assignedCourseCodes?: unknown;
    };

    const username =
      typeof body.username === 'string'
        ? body.username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '')
        : '';
    if (username.length < 3 || username.length > 40) {
      res.status(400).json({ error: 'ชื่อผู้ใช้ต้องเป็นตัวอักษรภาษาอังกฤษ/ตัวเลข 3–40 ตัวอักษร' });
      return;
    }

    if (accountStore.has(username)) {
      res.status(409).json({ error: `ชื่อผู้ใช้ "${username}" มีอยู่ในระบบแล้ว` });
      return;
    }

    const requestedRole: UserRole =
      body.role === 'student' ||
      body.role === 'faculty' ||
      body.role === 'course_officer' ||
      body.role === 'admin'
        ? body.role
        : 'student';

    if (
      actor.role === 'course_officer' &&
      (requestedRole === 'admin' || requestedRole === 'course_officer')
    ) {
      res.status(403).json({
        error: 'นักวิชาการประจำรายวิชาไม่สามารถสร้างบัญชีแอดมินหรือนักวิชาการรายวิชาอื่นได้',
      });
      return;
    }

    const customPassword =
      typeof body.customPassword === 'string' ? body.customPassword.trim() : '';
    if (customPassword && (customPassword.length < 8 || customPassword.length > 72)) {
      res.status(400).json({ error: 'รหัสผ่านที่กำหนดเองต้องมีอย่างน้อย 8 ตัวอักษร' });
      return;
    }

    const displayName =
      typeof body.displayName === 'string' && body.displayName.trim()
        ? body.displayName.trim().slice(0, 120)
        : username;
    const affiliation =
      typeof body.affiliation === 'string' && body.affiliation.trim()
        ? body.affiliation.trim().slice(0, 160)
        : 'ศูนย์แพทยศาสตรศึกษาชั้นคลินิก รพ.สุรินทร์';
    const photoUrl = sanitizeServerAvatarUrl(body.photoUrl);
    const positionTitle =
      typeof body.positionTitle === 'string' && body.positionTitle.trim()
        ? body.positionTitle.trim().slice(0, 120)
        : undefined;
    const department =
      typeof body.department === 'string' && body.department.trim()
        ? body.department.trim().slice(0, 120)
        : undefined;
    const phone =
      typeof body.phone === 'string' && body.phone.trim()
        ? body.phone.trim().slice(0, 60)
        : undefined;
    const email =
      typeof body.email === 'string' && body.email.trim()
        ? body.email.trim().slice(0, 120)
        : undefined;
    const licenseOrCode =
      typeof body.licenseOrCode === 'string' && body.licenseOrCode.trim()
        ? body.licenseOrCode.trim().slice(0, 60)
        : undefined;
    const status = normalizeMemberStatus(body.status) ?? 'ใช้งานปกติ';
    const notes =
      typeof body.notes === 'string' && body.notes.trim()
        ? body.notes.trim().slice(0, 400)
        : undefined;
    const studentId =
      typeof body.studentId === 'string' && body.studentId.trim()
        ? body.studentId.trim().slice(0, 20)
        : undefined;
    const yearLevel =
      typeof body.yearLevel === 'string' && body.yearLevel.trim()
        ? body.yearLevel.trim().slice(0, 16)
        : undefined;
    const studyGroup =
      typeof body.studyGroup === 'string' && body.studyGroup.trim()
        ? body.studyGroup.trim().slice(0, 32)
        : undefined;
    const assignedCourseCodes = Array.isArray(body.assignedCourseCodes)
      ? body.assignedCourseCodes
          .filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
          .map((c) => c.trim().toUpperCase())
      : undefined;

    const issuedPassword = customPassword || generateReadableTemporaryPassword();
    const { salt, passwordHash } = hashPassword(issuedPassword);

    const created: AccountRecord = {
      username,
      role: requestedRole,
      level: requestedRole === 'student' ? 1 : requestedRole === 'faculty' ? 2 : 3,
      displayName,
      affiliation,
      photoUrl: photoUrl || undefined,
      positionTitle,
      department,
      phone,
      email,
      licenseOrCode,
      status,
      notes,
      studentId: requestedRole === 'student' ? studentId : undefined,
      yearLevel,
      studyGroup,
      assignedCourseCodes:
        actor.role === 'course_officer' && requestedRole === 'faculty'
          ? actor.assignedCourseCodes
          : assignedCourseCodes,
      salt,
      passwordHash,
      mustChangePassword: true,
    };

    accountStore.set(username, created);
    appendServerAuditLog({
      actorName: actor.displayName,
      actorUsername: actor.username,
      actorRole: actor.role,
      category: 'auth',
      action: 'สร้างบัญชีสมาชิกใหม่',
      targetLabel: created.username,
      detail: `บทบาท ${created.role} (${created.displayName})`,
    });
    savePersistedDb();

    res.status(201).json({
      user: toPublicSummary(created),
      issuedCredentials: {
        username: created.username,
        displayName: created.displayName,
        role: created.role,
        affiliation: created.affiliation,
        temporaryPassword: issuedPassword,
      },
    });
  });

  app.post('/api/auth/users/import-csv', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser;
    if (!actor || (actor.role !== 'admin' && actor.role !== 'course_officer')) {
      res.status(403).json({ error: 'สงวนสิทธิ์เฉพาะผู้ดูแลระบบหรือนักวิชาการประจำรายวิชา' });
      return;
    }

    const body = req.body as { rows?: unknown };
    const rows = Array.isArray(body.rows) ? body.rows.slice(0, 300) : [];
    if (rows.length === 0) {
      res.status(400).json({ error: 'ไม่พบข้อมูลรายการบัญชีสำหรับนำเข้า' });
      return;
    }

    const credentials: Array<{
      username: string;
      displayName: string;
      role: UserRole;
      affiliation: string;
      temporaryPassword: string;
    }> = [];
    const skippedErrors: string[] = [];

    rows.forEach((rawRow, index) => {
      if (!rawRow || typeof rawRow !== 'object') {
        skippedErrors.push(`แถวที่ ${index + 1}: รูปแบบข้อมูลไม่ถูกต้อง`);
        return;
      }
      const r = rawRow as Record<string, unknown>;
      const rawUsername = typeof r.username === 'string' ? r.username : '';
      const username = rawUsername.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
      if (username.length < 3 || username.length > 40) {
        skippedErrors.push(`แถวที่ ${index + 1}: username "${rawUsername}" ต้องเป็น a-z/0-9/._- ยาว 3–40 ตัวอักษร`);
        return;
      }
      if (accountStore.has(username)) {
        skippedErrors.push(`แถวที่ ${index + 1}: username "${username}" มีอยู่ในระบบแล้ว`);
        return;
      }

      const requestedRole: UserRole =
        r.role === 'student' ||
        r.role === 'faculty' ||
        r.role === 'course_officer' ||
        r.role === 'admin'
          ? r.role
          : 'student';

      if (
        actor.role === 'course_officer' &&
        (requestedRole === 'admin' || requestedRole === 'course_officer')
      ) {
        skippedErrors.push(`แถวที่ ${index + 1}: "${username}" สิทธิ์นักวิชาการไม่สามารถสร้างบัญชีระดับ ${requestedRole}`);
        return;
      }

      const customPassword =
        typeof r.customPassword === 'string' ? r.customPassword.trim() : '';
      if (customPassword && (customPassword.length < 8 || customPassword.length > 72)) {
        skippedErrors.push(`แถวที่ ${index + 1}: รหัสผ่านของ "${username}" ต้องยาว 8–72 ตัวอักษร`);
        return;
      }

      const displayName =
        typeof r.displayName === 'string' && r.displayName.trim()
          ? r.displayName.trim().slice(0, 120)
          : username;
      const affiliation =
        typeof r.affiliation === 'string' && r.affiliation.trim()
          ? r.affiliation.trim().slice(0, 160)
          : 'ศูนย์แพทยศาสตรศึกษาชั้นคลินิก รพ.สุรินทร์';
      const department =
        typeof r.department === 'string' && r.department.trim()
          ? r.department.trim().slice(0, 120)
          : undefined;
      const positionTitle =
        typeof r.positionTitle === 'string' && r.positionTitle.trim()
          ? r.positionTitle.trim().slice(0, 120)
          : undefined;
      const email =
        typeof r.email === 'string' && r.email.trim()
          ? r.email.trim().slice(0, 120)
          : undefined;
      const phone =
        typeof r.phone === 'string' && r.phone.trim()
          ? r.phone.trim().slice(0, 60)
          : undefined;
      const studentId =
        typeof r.studentId === 'string' && r.studentId.trim() && requestedRole === 'student'
          ? r.studentId.trim().slice(0, 20)
          : undefined;
      const yearLevel =
        typeof r.yearLevel === 'string' && r.yearLevel.trim()
          ? r.yearLevel.trim().slice(0, 16)
          : undefined;
      const studyGroup =
        typeof r.studyGroup === 'string' && r.studyGroup.trim()
          ? r.studyGroup.trim().slice(0, 32)
          : undefined;

      const issuedPassword = customPassword || generateReadableTemporaryPassword();
      const { salt, passwordHash } = hashPassword(issuedPassword);

      const created: AccountRecord = {
        username,
        role: requestedRole,
        level: requestedRole === 'student' ? 1 : requestedRole === 'faculty' ? 2 : 3,
        displayName,
        affiliation,
        department,
        positionTitle,
        email,
        phone,
        studentId,
        yearLevel,
        studyGroup,
        status: 'ใช้งานปกติ',
        assignedCourseCodes:
          actor.role === 'course_officer' && requestedRole === 'faculty'
            ? actor.assignedCourseCodes
            : undefined,
        salt,
        passwordHash,
        mustChangePassword: true,
      };
      accountStore.set(username, created);
      credentials.push({
        username: created.username,
        displayName: created.displayName,
        role: created.role,
        affiliation: created.affiliation,
        temporaryPassword: issuedPassword,
      });
    });

    if (credentials.length > 0) {
      appendServerAuditLog({
        actorName: actor.displayName,
        actorUsername: actor.username,
        actorRole: actor.role,
        category: 'auth',
        action: 'นำเข้าบัญชีสมาชิกแบบกลุ่ม (CSV)',
        targetLabel: `สร้างใหม่ ${credentials.length} บัญชี`,
        detail: `ข้าม ${skippedErrors.length} รายการ`,
      });
      savePersistedDb();
    }

    res.status(201).json({
      createdCount: credentials.length,
      skippedErrors,
      credentials,
    });
  });

  app.patch('/api/auth/users/:username', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser;
    if (!actor || (actor.role !== 'admin' && actor.role !== 'course_officer')) {
      res.status(403).json({ error: 'สงวนสิทธิ์เฉพาะผู้ดูแลระบบหรือนักวิชาการประจำรายวิชา' });
      return;
    }

    const targetUsername =
      typeof req.params.username === 'string' ? req.params.username.trim().toLowerCase() : '';
    const target = accountStore.get(targetUsername);
    if (!target) {
      res.status(404).json({ error: 'ไม่พบบัญชีสมาชิกที่ต้องการแก้ไข' });
      return;
    }

    if (!canActorManageTarget(actor, target)) {
      res.status(403).json({ error: 'ไม่มีสิทธิ์แก้ไขข้อมูลบัญชีผู้ใช้นี้' });
      return;
    }

    const body = req.body as {
      displayName?: unknown;
      role?: unknown;
      affiliation?: unknown;
      photoUrl?: unknown;
      positionTitle?: unknown;
      department?: unknown;
      phone?: unknown;
      email?: unknown;
      licenseOrCode?: unknown;
      status?: unknown;
      notes?: unknown;
      studentId?: unknown;
      yearLevel?: unknown;
      studyGroup?: unknown;
      assignedCourseCodes?: unknown;
      newPassword?: unknown;
    };

    if (
      body.role === 'student' ||
      body.role === 'faculty' ||
      body.role === 'course_officer' ||
      body.role === 'admin'
    ) {
      if (
        actor.role === 'course_officer' &&
        (body.role === 'admin' || body.role === 'course_officer')
      ) {
        res.status(403).json({
          error: 'นักวิชาการประจำรายวิชาไม่สามารถปรับสิทธิ์เป็นแอดมินหรือนักวิชาการรายวิชาได้',
        });
        return;
      }
      if (actor.username === target.username && body.role !== 'admin') {
        res.status(400).json({ error: 'ไม่สามารถลดระดับสิทธิ์บัญชีแอดมินที่กำลังใช้งานอยู่ของตนเองได้' });
        return;
      }
      target.role = body.role;
      target.level = body.role === 'student' ? 1 : body.role === 'faculty' ? 2 : 3;
    }

    if (typeof body.displayName === 'string' && body.displayName.trim()) {
      target.displayName = body.displayName.trim().slice(0, 120);
    }
    if (typeof body.affiliation === 'string' && body.affiliation.trim()) {
      target.affiliation = body.affiliation.trim().slice(0, 160);
    }
    if (body.photoUrl !== undefined) {
      const cleanedPhoto = sanitizeServerAvatarUrl(body.photoUrl);
      if (cleanedPhoto !== undefined) {
        target.photoUrl = cleanedPhoto;
      }
    }
    if (body.positionTitle !== undefined) {
      target.positionTitle =
        typeof body.positionTitle === 'string' && body.positionTitle.trim()
          ? body.positionTitle.trim().slice(0, 120)
          : undefined;
    }
    if (body.department !== undefined) {
      target.department =
        typeof body.department === 'string' && body.department.trim()
          ? body.department.trim().slice(0, 120)
          : undefined;
    }
    if (body.phone !== undefined) {
      target.phone =
        typeof body.phone === 'string' && body.phone.trim()
          ? body.phone.trim().slice(0, 60)
          : undefined;
    }
    if (body.email !== undefined) {
      target.email =
        typeof body.email === 'string' && body.email.trim()
          ? body.email.trim().slice(0, 120)
          : undefined;
    }
    if (body.licenseOrCode !== undefined) {
      target.licenseOrCode =
        typeof body.licenseOrCode === 'string' && body.licenseOrCode.trim()
          ? body.licenseOrCode.trim().slice(0, 60)
          : undefined;
    }
    if (body.status !== undefined) {
      const nextStatus = normalizeMemberStatus(body.status);
      if (nextStatus) {
        if (target.username === actor.username && nextStatus === 'ระงับชั่วคราว') {
          res.status(400).json({ error: 'ไม่สามารถระงับบัญชีของตนเองที่กำลังใช้งานอยู่ได้' });
          return;
        }
        target.status = nextStatus;
      }
    }
    if (body.notes !== undefined) {
      target.notes =
        typeof body.notes === 'string' && body.notes.trim()
          ? body.notes.trim().slice(0, 400)
          : undefined;
    }
    if (body.studentId !== undefined) {
      const sid = typeof body.studentId === 'string' ? body.studentId.trim().slice(0, 20) : '';
      target.studentId = sid || undefined;
    }
    if (body.yearLevel !== undefined) {
      const yl = typeof body.yearLevel === 'string' ? body.yearLevel.trim().slice(0, 16) : '';
      target.yearLevel = yl || undefined;
    }
    if (body.studyGroup !== undefined) {
      const sg = typeof body.studyGroup === 'string' ? body.studyGroup.trim().slice(0, 32) : '';
      target.studyGroup = sg || undefined;
    }
    if (Array.isArray(body.assignedCourseCodes)) {
      const cleanedCodes = body.assignedCourseCodes
        .filter((c): c is string => typeof c === 'string' && c.trim().length > 0)
        .map((c) => c.trim().toUpperCase());
      target.assignedCourseCodes = cleanedCodes.length > 0 ? cleanedCodes : undefined;
    }
    if (typeof body.newPassword === 'string' && body.newPassword.trim()) {
      const nextPass = body.newPassword.trim();
      if (nextPass.length < 8 || nextPass.length > 72) {
        res.status(400).json({ error: 'รหัสผ่านใหม่ต้องมีความยาว 8–72 ตัวอักษร' });
        return;
      }
      const { salt, passwordHash } = hashPassword(nextPass);
      target.salt = salt;
      target.passwordHash = passwordHash;
      target.mustChangePassword = true;
    }

    appendServerAuditLog({
      actorName: actor.displayName,
      actorUsername: actor.username,
      actorRole: actor.role,
      category: 'auth',
      action: 'แก้ไขข้อมูลบัญชีสมาชิก',
      targetLabel: target.username,
      detail: `อัปเดตข้อมูลและสิทธิ์ (${target.role})`,
    });
    savePersistedDb();

    res.json({ user: toPublicSummary(target) });
  });

  app.delete('/api/auth/users/:username', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser;
    if (!actor || (actor.role !== 'admin' && actor.role !== 'course_officer')) {
      res.status(403).json({ error: 'สงวนสิทธิ์เฉพาะผู้ดูแลระบบหรือนักวิชาการประจำรายวิชา' });
      return;
    }

    const targetUsername =
      typeof req.params.username === 'string' ? req.params.username.trim().toLowerCase() : '';
    const target = accountStore.get(targetUsername);
    if (!target) {
      res.status(404).json({ error: 'ไม่พบบัญชีสมาชิกที่ต้องการลบ' });
      return;
    }

    if (!canActorManageTarget(actor, target)) {
      res.status(403).json({ error: 'ไม่มีสิทธิ์ลบบัญชีผู้ใช้นี้' });
      return;
    }

    if (actor.username === target.username) {
      res.status(400).json({ error: 'ไม่สามารถลบบัญชีของตนเองที่กำลังเข้าสู่ระบบอยู่ได้' });
      return;
    }

    if (target.role === 'admin') {
      const adminCount = Array.from(accountStore.values()).filter((a) => a.role === 'admin').length;
      if (adminCount <= 1) {
        res.status(400).json({ error: 'ต้องมีบัญชีผู้ดูแลระบบ (Admin) อย่างน้อย 1 บัญชีในระบบ' });
        return;
      }
    }

    accountStore.delete(targetUsername);
    appendServerAuditLog({
      actorName: actor.displayName,
      actorUsername: actor.username,
      actorRole: actor.role,
      category: 'auth',
      action: 'ลบบัญชีสมาชิก',
      targetLabel: targetUsername,
      detail: `ลบบัญชี ${target.displayName} (${target.role})`,
    });
    savePersistedDb();
    res.json({ ok: true, deletedUsername: targetUsername });
  });

  app.post('/api/auth/users/issue', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser;
    if (!actor || (actor.role !== 'admin' && actor.role !== 'course_officer')) {
      res.status(403).json({ error: 'สงวนสิทธิ์เฉพาะผู้ดูแลระบบหรือนักวิชาการประจำรายวิชา' });
      return;
    }

    const body = req.body as {
      username?: unknown;
      customPassword?: unknown;
      displayName?: unknown;
      role?: unknown;
      affiliation?: unknown;
      studentId?: unknown;
      assignedCourseCodes?: unknown;
    };

    const username =
      typeof body.username === 'string'
        ? body.username.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '')
        : '';
    if (username.length < 3 || username.length > 40) {
      res.status(400).json({ error: 'ชื่อผู้ใช้ต้องเป็นตัวอักษรภาษาอังกฤษ/ตัวเลข 3–40 ตัวอักษร' });
      return;
    }

    let target = accountStore.get(username);
    if (!target) {
      const requestedRole: UserRole =
        body.role === 'student' ||
        body.role === 'faculty' ||
        body.role === 'course_officer' ||
        body.role === 'admin'
          ? body.role
          : 'student';

      if (actor.role === 'course_officer' && (requestedRole === 'admin' || requestedRole === 'course_officer')) {
        res.status(403).json({ error: 'นักวิชาการประจำรายวิชาไม่สามารถสร้างบัญชีแอดมินหรือนักวิชาการรายวิชาอื่นได้' });
        return;
      }

      const displayName =
        typeof body.displayName === 'string' && body.displayName.trim()
          ? body.displayName.trim().slice(0, 120)
          : username;
      const affiliation =
        typeof body.affiliation === 'string' && body.affiliation.trim()
          ? body.affiliation.trim().slice(0, 160)
          : 'ศูนย์แพทยศาสตรศึกษาชั้นคลินิก รพ.สุรินทร์';
      const studentId =
        typeof body.studentId === 'string' && body.studentId.trim()
          ? body.studentId.trim().slice(0, 20)
          : undefined;
      const assignedCourseCodes = Array.isArray(body.assignedCourseCodes)
        ? body.assignedCourseCodes.filter((c): c is string => typeof c === 'string')
        : undefined;

      target = {
        username,
        role: requestedRole,
        level: requestedRole === 'student' ? 1 : requestedRole === 'faculty' ? 2 : 3,
        displayName,
        affiliation,
        studentId,
        assignedCourseCodes:
          actor.role === 'course_officer' && requestedRole === 'faculty'
            ? actor.assignedCourseCodes
            : assignedCourseCodes,
        mustChangePassword: true,
      };
      accountStore.set(username, target);
    } else if (!canActorManageTarget(actor, target)) {
      res.status(403).json({ error: 'ไม่มีสิทธิ์ออกรหัสผ่านให้บัญชีผู้ใช้นี้' });
      return;
    }

    const customPassword = typeof body.customPassword === 'string' ? body.customPassword.trim() : '';
    if (customPassword && (customPassword.length < 8 || customPassword.length > 72)) {
      res.status(400).json({ error: 'รหัสผ่านที่กำหนดเองต้องมีอย่างน้อย 8 ตัวอักษร' });
      return;
    }

    const issuedPassword = customPassword || generateReadableTemporaryPassword();
    const { salt, passwordHash } = hashPassword(issuedPassword);
    target.salt = salt;
    target.passwordHash = passwordHash;
    target.mustChangePassword = true;
    savePersistedDb();

    res.json({
      user: toPublicSummary(target),
      issuedCredentials: {
        username: target.username,
        displayName: target.displayName,
        role: target.role,
        temporaryPassword: issuedPassword,
      },
    });
  });

  app.post('/api/auth/users/issue-batch', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser;
    if (!actor || (actor.role !== 'admin' && actor.role !== 'course_officer')) {
      res.status(403).json({ error: 'สงวนสิทธิ์เฉพาะผู้ดูแลระบบหรือนักวิชาการประจำรายวิชา' });
      return;
    }

    const body = req.body as { targetRole?: unknown; onlyUnset?: unknown };
    const targetRole =
      body.targetRole === 'student' ||
      body.targetRole === 'faculty' ||
      body.targetRole === 'course_officer'
        ? body.targetRole
        : 'student';
    const onlyUnset = Boolean(body.onlyUnset);

    if (actor.role === 'course_officer' && targetRole === 'course_officer') {
      res.status(403).json({ error: 'นักวิชาการประจำรายวิชาไม่สามารถออกรหัสผ่านให้กลุ่มนักวิชาการได้' });
      return;
    }

    const issuedList: {
      username: string;
      displayName: string;
      role: UserRole;
      affiliation: string;
      temporaryPassword: string;
    }[] = [];

    for (const acc of accountStore.values()) {
      if (acc.role !== targetRole) continue;
      if (!canActorManageTarget(actor, acc)) continue;
      if (onlyUnset && acc.passwordHash) continue;

      const tempPass = generateReadableTemporaryPassword();
      const { salt, passwordHash } = hashPassword(tempPass);
      acc.salt = salt;
      acc.passwordHash = passwordHash;
      acc.mustChangePassword = true;

      issuedList.push({
        username: acc.username,
        displayName: acc.displayName,
        role: acc.role,
        affiliation: acc.affiliation,
        temporaryPassword: tempPass,
      });
    }

    savePersistedDb();

    res.json({
      count: issuedList.length,
      credentials: issuedList,
    });
  });

  const DIGEST_CACHE_TTL_MS = 15 * 60 * 1000;
  interface CachedDigest {
    expiresAt: number;
    payload: {
      department: string;
      focusTopic?: string;
      digestTitle: string;
      summaryPoints: string[];
      bedsideTakeaways: string[];
      guidelineReferences: string[];
      rawMarkdown: string;
      sources: { title: string; uri: string; hostname: string }[];
      searchQueries: string[];
      generatedAt: string;
      model: string;
    };
  }
  const digestCache = new Map<string, CachedDigest>();

  const DEPARTMENT_EN_HINTS: Record<string, string> = {
    กลุ่มงานอายุรศาสตร์: 'Internal Medicine (Sepsis, Heart Failure, Diabetes, CKD, Stroke)',
    กลุ่มงานศัลยศาสตร์: 'General Surgery & Trauma (ATLS, Acute Abdomen, Perioperative Care)',
    กลุ่มงานกุมารเวชศาสตร์: 'Pediatrics (Pediatric Sepsis, Dengue, Bronchiolitis, Fluid Therapy)',
    'กลุ่มงานสูติศาสตร์-นรีเวชวิทยา': 'Obstetrics and Gynecology (Preeclampsia, Postpartum Hemorrhage, Labor)',
    กลุ่มงานออร์โธปิดิกส์: 'Orthopedics (Open Fracture, Hip Fracture, Compartment Syndrome)',
    กลุ่มงานเวชศาสตร์ฉุกเฉิน: 'Emergency Medicine (ACLS 2025, Sepsis Hour-1 Bundle, Acute Stroke, STEMI)',
    กลุ่มงานจิตเวชศาสตร์: 'Psychiatry (Major Depressive Disorder, Suicide Risk, Delirium)',
    'กลุ่มงานเวชศาสตร์ครอบครัวและชุมชน': 'Family & Community Medicine (Hypertension, Diabetes, Primary Care Screening)',
    กลุ่มงานจักษุวิทยา: 'Ophthalmology (Acute Angle-Closure Glaucoma, Diabetic Retinopathy, Red Eye)',
    'กลุ่มงานโสต ศอ นาสิก': 'Otolaryngology / ENT (Epistaxis, Deep Neck Infection, Acute Otitis Media)',
    กลุ่มงานวิสัญญีวิทยา: 'Anesthesiology (Airway Management, Perioperative Fasting, Pain Management)',
    กลุ่มงานรังสีวิทยา: 'Radiology (Chest X-Ray, CT Brain Stroke, Contrast Safety Guidelines)',
  };

  function sanitizeHttpUrl(rawUri: unknown): { uri: string; hostname: string } | null {
    if (typeof rawUri !== 'string' || !rawUri.trim()) return null;
    try {
      const parsed = new URL(rawUri.trim());
      if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return null;
      return { uri: parsed.toString(), hostname: parsed.hostname.replace(/^www\./, '') };
    } catch {
      return null;
    }
  }

  function parseDigestSections(rawText: string, department: string): {
    digestTitle: string;
    summaryPoints: string[];
    bedsideTakeaways: string[];
    guidelineReferences: string[];
  } {
    const lines = rawText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    let digestTitle = `สรุปแนวทางเวชปฏิบัติและอัปเดตทางคลินิก: ${department}`;
    const summaryPoints: string[] = [];
    const bedsideTakeaways: string[] = [];
    const guidelineReferences: string[] = [];

    let section: 'title' | 'updates' | 'bedside' | 'refs' = 'updates';

    for (const line of lines) {
      const clean = line.replace(/^#+\s*/, '').trim();
      if (clean.startsWith('TITLE:')) {
        digestTitle = clean.replace(/^TITLE:\s*/, '').trim() || digestTitle;
        continue;
      }
      if (
        clean.startsWith('UPDATES:') ||
        clean.includes('แนวทางเวชปฏิบัติล่าสุด') ||
        clean.includes('Guideline Updates')
      ) {
        section = 'updates';
        continue;
      }
      if (
        clean.startsWith('BEDSIDE:') ||
        clean.includes('การนำไปใช้ข้างเตียง') ||
        clean.includes('Bedside Takeaways')
      ) {
        section = 'bedside';
        continue;
      }
      if (
        clean.startsWith('REFERENCES:') ||
        clean.includes('เอกสารและแนวทางอ้างอิง') ||
        clean.includes('Guideline References')
      ) {
        section = 'refs';
        continue;
      }

      const bulletText = clean.replace(/^[-*•\d.)]+\s*/, '').trim();
      if (!bulletText) continue;

      if (section === 'updates') summaryPoints.push(bulletText);
      else if (section === 'bedside') bedsideTakeaways.push(bulletText);
      else if (section === 'refs') guidelineReferences.push(bulletText);
    }

    return {
      digestTitle,
      summaryPoints: summaryPoints.slice(0, 6),
      bedsideTakeaways: bedsideTakeaways.slice(0, 5),
      guidelineReferences: guidelineReferences.slice(0, 5),
    };
  }

  app.post('/api/medical-digest', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error:
          'ยังไม่ได้ตั้งค่า GEMINI_API_KEY ใน Settings > Secrets กรุณาเพิ่ม API Key เพื่อดึงสรุปแนวทางเวชปฏิบัติล่าสุดผ่าน Google Search Grounding',
      });
      return;
    }

    const body = req.body as {
      department?: unknown;
      focusTopic?: unknown;
      forceRefresh?: unknown;
    };

    const rawDept =
      typeof body.department === 'string' && body.department.trim()
        ? body.department.trim().slice(0, 120)
        : 'กลุ่มงานอายุรศาสตร์';
    const focusTopic =
      typeof body.focusTopic === 'string' && body.focusTopic.trim()
        ? body.focusTopic.trim().slice(0, 160)
        : '';
    const forceRefresh = Boolean(body.forceRefresh);

    const cacheKey = `${rawDept}::${focusTopic.toLowerCase()}`;
    const cached = digestCache.get(cacheKey);
    if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
      res.json(cached.payload);
      return;
    }

    const englishHint = DEPARTMENT_EN_HINTS[rawDept] ?? rawDept;
    const topicClause = focusTopic
      ? `โดยเน้นหัวข้อเฉพาะทางคลินิก: "${focusTopic}"`
      : 'โดยคัดเลือกแนวทางเวชปฏิบัติที่สำคัญและอัปเดตล่าสุด (ปี 2024–2026) ที่นักศึกษาแพทย์ชั้นปีที่ 4–6 และ Extern ใช้บ่อยในหอผู้ป่วยและห้องฉุกเฉิน';

    const prompt = [
      `คุณคืออาจารย์แพทย์ผู้เชี่ยวชาญประจำศูนย์แพทยศาสตรศึกษาชั้นคลินิก โรงพยาบาลสุรินทร์`,
      `จงค้นหาข้อมูลล่าสุดจากแหล่งการแพทย์ที่น่าเชื่อถือ (เช่น WHO, AHA/ACC, ESC, IDSA, KDIGO, GOLD, AAP, ACOG, NICE, ราชวิทยาลัยแพทย์แห่งประเทศไทย หรือกรมการแพทย์) สำหรับ ${rawDept} (${englishHint})`,
      topicClause,
      `กรุณาสรุปเป็นภาษาไทยที่กระชับ ชัดเจน เหมาะสำหรับนักศึกษาแพทย์และ Extern โดยจัดรูปแบบคำตอบตามหัวข้อต่อไปนี้เท่านั้น:`,
      `TITLE: <หัวข้อสรุปประจำวันสั้นๆ ที่สื่อสาระสำคัญ>`,
      `UPDATES:`,
      `- <ประเด็นอัปเดตแนวทางเวชปฏิบัติล่าสุด 1 พร้อมระบุปีและเกณฑ์/ตัวเลขสำคัญ>`,
      `- <ประเด็นอัปเดตแนวทางเวชปฏิบัติล่าสุด 2 พร้อมระบุปีและเกณฑ์/ตัวเลขสำคัญ>`,
      `- <ประเด็นอัปเดตแนวทางเวชปฏิบัติล่าสุด 3 พร้อมระบุปีและเกณฑ์/ตัวเลขสำคัญ>`,
      `BEDSIDE:`,
      `- <ข้อแนะนำการนำไปปฏิบัติข้างเตียงหรือในการสอบ OSCE สำหรับนักศึกษาแพทย์ 1>`,
      `- <ข้อแนะนำการนำไปปฏิบัติข้างเตียงหรือในการสอบ OSCE สำหรับนักศึกษาแพทย์ 2>`,
      `REFERENCES:`,
      `- <ชื่อแนวทางเวชปฏิบัติ / องค์กร / ปี ที่อ้างอิง 1>`,
      `- <ชื่อแนวทางเวชปฏิบัติ / องค์กร / ปี ที่อ้างอิง 2>`,
    ].join('\n');

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });

      const rawMarkdown = (response.text ?? '').trim();
      if (!rawMarkdown) {
        res.status(502).json({
          error: 'ไม่สามารถสร้างสรุปข้อมูลทางการแพทย์ได้ในขณะนี้ กรุณาลองใหม่อีกครั้ง',
        });
        return;
      }

      const metadata = response.candidates?.[0]?.groundingMetadata;
      const rawChunks = metadata?.groundingChunks ?? [];
      const seenUris = new Set<string>();
      const sources: { title: string; uri: string; hostname: string }[] = [];

      for (const chunk of rawChunks) {
        const web = chunk.web;
        if (!web) continue;
        const safe = sanitizeHttpUrl(web.uri);
        if (!safe || seenUris.has(safe.uri)) continue;
        seenUris.add(safe.uri);
        sources.push({
          title:
            typeof web.title === 'string' && web.title.trim()
              ? web.title.trim()
              : safe.hostname,
          uri: safe.uri,
          hostname: safe.hostname,
        });
      }

      const searchQueries = Array.isArray(metadata?.webSearchQueries)
        ? metadata.webSearchQueries.filter(
            (q): q is string => typeof q === 'string' && q.trim().length > 0
          )
        : [];

      const parsed = parseDigestSections(rawMarkdown, rawDept);
      const now = new Date();
      const generatedAt = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')} น.`;

      const payload = {
        department: rawDept,
        ...(focusTopic ? { focusTopic } : {}),
        digestTitle: parsed.digestTitle,
        summaryPoints: parsed.summaryPoints,
        bedsideTakeaways: parsed.bedsideTakeaways,
        guidelineReferences: parsed.guidelineReferences,
        rawMarkdown,
        sources: sources.slice(0, 8),
        searchQueries: searchQueries.slice(0, 4),
        generatedAt,
        model: 'gemini-4-hydrogen',
      };

      digestCache.set(cacheKey, {
        expiresAt: Date.now() + DIGEST_CACHE_TTL_MS,
        payload,
      });

      res.json(payload);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const status =
        message.includes('403') || message.includes('PERMISSION_DENIED')
          ? 403
          : message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
            ? 429
            : message.includes('400') || message.includes('API_KEY_INVALID')
              ? 400
              : 502;

      const userFriendlyError =
        status === 403 || status === 400
          ? 'API Key ไม่ถูกต้องหรือไม่ได้รับสิทธิ์เข้าถึง Gemini API กรุณาตรวจสอบใน Settings > Secrets'
          : status === 429
            ? 'มีการเรียกใช้งานเกินโควตาชั่วคราว กรุณารอสักครู่แล้วลองใหม่อีกครั้ง'
            : `เกิดข้อผิดพลาดในการเชื่อมต่อแหล่งข้อมูลทางการแพทย์: ${message}`;

      res.status(status).json({ error: userFriendlyError });
    }
  });

  const QUIZ_CACHE_TTL_MS = 30 * 60 * 1000;
  interface CachedClinicalQuiz {
    expiresAt: number;
    payload: {
      quizInstanceId: string;
      department: string;
      dateKey: string;
      quizTitle: string;
      questions: {
        id: string;
        question: string;
        clinicalContext: string;
        options: [string, string, string, string];
        correctIndex: number;
        explanation: string;
        guidelineRef: string;
      }[];
      sources: { title: string; uri: string; hostname: string }[];
      searchQueries: string[];
      generatedAt: string;
      model: string;
    };
  }
  const clinicalQuizCache = new Map<string, CachedClinicalQuiz>();

  function getBangkokDateKey(timestamp = Date.now()): string {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Bangkok',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(new Date(timestamp));
  }

  function extractQuizJsonPayload(rawText: string): {
    quizTitle: string;
    questions: {
      id: string;
      question: string;
      clinicalContext: string;
      options: [string, string, string, string];
      correctIndex: number;
      explanation: string;
      guidelineRef: string;
    }[];
  } | null {
    const cleaned = rawText
      .replace(/^```(?:json)?\s*/i, '')
      .replace(/\s*```$/i, '')
      .trim();

    const firstBrace = cleaned.indexOf('{');
    const lastBrace = cleaned.lastIndexOf('}');
    if (firstBrace === -1 || lastBrace === -1 || lastBrace <= firstBrace) {
      return null;
    }

    try {
      const parsed = JSON.parse(cleaned.slice(firstBrace, lastBrace + 1)) as {
        quizTitle?: unknown;
        questions?: unknown[];
      };
      if (!Array.isArray(parsed.questions) || parsed.questions.length < 3) {
        return null;
      }

      const normalizedQuestions: {
        id: string;
        question: string;
        clinicalContext: string;
        options: [string, string, string, string];
        correctIndex: number;
        explanation: string;
        guidelineRef: string;
      }[] = [];

      for (let i = 0; i < 3; i += 1) {
        const rawItem = parsed.questions[i] as Record<string, unknown> | undefined;
        if (!rawItem || typeof rawItem !== 'object') return null;

        const question =
          typeof rawItem.question === 'string' ? rawItem.question.trim() : '';
        const clinicalContext =
          typeof rawItem.clinicalContext === 'string' && rawItem.clinicalContext.trim()
            ? rawItem.clinicalContext.trim()
            : `โจทย์คลินิกข้อที่ ${i + 1}`;
        const explanation =
          typeof rawItem.explanation === 'string' ? rawItem.explanation.trim() : '';
        const guidelineRef =
          typeof rawItem.guidelineRef === 'string' && rawItem.guidelineRef.trim()
            ? rawItem.guidelineRef.trim()
            : 'แนวทางเวชปฏิบัติมาตรฐาน';
        const rawOptions = Array.isArray(rawItem.options) ? rawItem.options : [];
        const cleanOptions = rawOptions
          .slice(0, 4)
          .map((opt) => (typeof opt === 'string' ? opt.trim() : ''));
        const correctIndex =
          typeof rawItem.correctIndex === 'number' &&
          Number.isInteger(rawItem.correctIndex) &&
          rawItem.correctIndex >= 0 &&
          rawItem.correctIndex <= 3
            ? rawItem.correctIndex
            : 0;

        if (!question || !explanation || cleanOptions.length !== 4 || cleanOptions.some((o) => !o)) {
          return null;
        }

        normalizedQuestions.push({
          id: `q-${i + 1}-${Date.now()}`,
          question,
          clinicalContext,
          options: [cleanOptions[0], cleanOptions[1], cleanOptions[2], cleanOptions[3]],
          correctIndex,
          explanation,
          guidelineRef,
        });
      }

      const quizTitle =
        typeof parsed.quizTitle === 'string' && parsed.quizTitle.trim()
          ? parsed.quizTitle.trim()
          : 'แบบทดสอบความรู้ทางคลินิก 3 ข้อประจำวัน';

      return { quizTitle, questions: normalizedQuestions };
    } catch {
      return null;
    }
  }

  app.post('/api/clinical-quiz', async (req: Request, res: Response) => {
    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      res.status(503).json({
        error:
          'ยังไม่ได้ตั้งค่า GEMINI_API_KEY ใน Settings > Secrets กรุณาเพิ่ม API Key เพื่อสร้างแบบทดสอบความรู้คลินิกผ่าน Google Search Grounding',
      });
      return;
    }

    const body = req.body as {
      department?: unknown;
      yearLevel?: unknown;
      forceRefresh?: unknown;
    };

    const rawDept =
      typeof body.department === 'string' && body.department.trim()
        ? body.department.trim().slice(0, 120)
        : 'กลุ่มงานอายุรศาสตร์';
    const yearLevel =
      body.yearLevel === '4' || body.yearLevel === '5' || body.yearLevel === '6'
        ? body.yearLevel
        : '6';
    const forceRefresh = Boolean(body.forceRefresh);
    const dateKey = getBangkokDateKey();
    const cacheKey = `${rawDept}::${dateKey}`;

    const cached = clinicalQuizCache.get(cacheKey);
    if (!forceRefresh && cached && cached.expiresAt > Date.now()) {
      res.json(cached.payload);
      return;
    }

    const englishHint = DEPARTMENT_EN_HINTS[rawDept] ?? rawDept;
    const practiceVariantHint = forceRefresh
      ? `กรุณาเลือกโจทย์เคสผู้ป่วยและหัวข้อโรคที่แตกต่างจากชุดก่อนหน้า (Variation seed: ${Date.now() % 10000})`
      : `ประจำวันที่ ${dateKey}`;

    const prompt = [
      `คุณคืออาจารย์แพทย์ผู้สอบ OSCE และหัวหน้ากลุ่มงานประจำศูนย์แพทยศาสตรศึกษาชั้นคลินิก โรงพยาบาลสุรินทร์`,
      `จงใช้ Google Search ค้นหาแนวทางเวชปฏิบัติและมาตรฐานการรักษาล่าสุด (ปี 2024–2026) จากองค์กรที่เชื่อถือได้ (เช่น AHA/ACC, ESC, IDSA, KDIGO, GOLD, AAP, ACOG, ATLS, ราชวิทยาลัยแพทย์แห่งประเทศไทย, กรมการแพทย์)`,
      `สำหรับนักศึกษาแพทย์ชั้นปีที่ ${yearLevel} ที่กำลังปฏิบัติงานใน ${rawDept} (${englishHint}) ${practiceVariantHint}`,
      `จากนั้นจงออกข้อสอบปรนัยสถานการณ์คลินิก (Clinical Vignette) จำนวน 3 ข้อ เป็นภาษาไทยที่ชัดเจน (คงศัพท์แพทย์ ชื่อยา และเกณฑ์ตัวเลขสากลไว้ตามมาตรฐาน) โดยห้ามมีข้อความอื่นนอกเหนือจาก JSON ที่ถูกต้องเพียงก้อนเดียวตามโครงสร้างด้านล่าง:`,
      `{`,
      `  "quizTitle": "หัวข้อชุดแบบทดสอบสั้นๆ ประจำกลุ่มงาน",`,
      `  "questions": [`,
      `    {`,
      `      "clinicalContext": "หัวข้อโรค/แนวทางสั้นๆ (ไม่เกิน 60 ตัวอักษร)",`,
      `      "question": "โจทย์สถานการณ์ผู้ป่วย พร้อมอายุ อาการสำคัญ Vital signs หรือผลตรวจเบื้องต้น และคำถามที่ชัดเจน",`,
      `      "options": ["ตัวเลือกที่ 1", "ตัวเลือกที่ 2", "ตัวเลือกที่ 3", "ตัวเลือกที่ 4"],`,
      `      "correctIndex": 0,`,
      `      "explanation": "คำอธิบายเหตุผลทางคลินิกที่ถูกต้อง และเหตุใดตัวเลือกอื่นจึงยังไม่เหมาะสม อ้างอิงเกณฑ์/ตัวเลขจากแนวทางล่าสุด",`,
      `      "guidelineRef": "ชื่อแนวทางเวชปฏิบัติ / องค์กร / ปี ค.ศ."`,
      `    }`,
      `  ]`,
      `}`,
      `เงื่อนไขสำคัญ: questions ต้องมีครบ 3 ข้อพอดี options ต้องมี 4 ข้อทุกข้อ และ correctIndex ต้องเป็นจำนวนเต็ม 0, 1, 2 หรือ 3 และกระจายตำแหน่งคำตอบที่ถูกต้องให้หลากหลาย`,
    ].join('\n');

    try {
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            'User-Agent': 'aistudio-build',
          },
        },
      });

      const response = await ai.models.generateContent({
        model: 'gemini-4-hydrogen',
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
        },
      });

      const rawText = (response.text ?? '').trim();
      const parsedQuiz = extractQuizJsonPayload(rawText);
      if (!parsedQuiz) {
        res.status(502).json({
          error: 'ไม่สามารถประมวลผลชุดคำถามจากแหล่งข้อมูลได้ กรุณากดลองใหม่อีกครั้ง',
        });
        return;
      }

      const metadata = response.candidates?.[0]?.groundingMetadata;
      const rawChunks = metadata?.groundingChunks ?? [];
      const seenUris = new Set<string>();
      const sources: { title: string; uri: string; hostname: string }[] = [];

      for (const chunk of rawChunks) {
        const web = chunk.web;
        if (!web) continue;
        const safe = sanitizeHttpUrl(web.uri);
        if (!safe || seenUris.has(safe.uri)) continue;
        seenUris.add(safe.uri);
        sources.push({
          title:
            typeof web.title === 'string' && web.title.trim()
              ? web.title.trim()
              : safe.hostname,
          uri: safe.uri,
          hostname: safe.hostname,
        });
      }

      const searchQueries = Array.isArray(metadata?.webSearchQueries)
        ? metadata.webSearchQueries.filter(
            (q): q is string => typeof q === 'string' && q.trim().length > 0
          )
        : [];

      const now = new Date();
      const generatedAt = `${String(now.getHours()).padStart(2, '0')}:${String(
        now.getMinutes()
      ).padStart(2, '0')} น.`;

      const payload = {
        quizInstanceId: `quiz-${dateKey}-${Date.now()}`,
        department: rawDept,
        dateKey,
        quizTitle: parsedQuiz.quizTitle,
        questions: parsedQuiz.questions,
        sources: sources.slice(0, 6),
        searchQueries: searchQueries.slice(0, 4),
        generatedAt,
        model: 'gemini-4-hydrogen',
      };

      clinicalQuizCache.set(cacheKey, {
        expiresAt: Date.now() + QUIZ_CACHE_TTL_MS,
        payload,
      });

      res.json(payload);
    } catch (err) {
      const message = err instanceof Error ? err.message : String(err);
      const status =
        message.includes('403') || message.includes('PERMISSION_DENIED')
          ? 403
          : message.includes('429') || message.includes('RESOURCE_EXHAUSTED')
            ? 429
            : message.includes('400') || message.includes('API_KEY_INVALID')
              ? 400
              : 502;

      const userFriendlyError =
        status === 403 || status === 400
          ? 'API Key ไม่ถูกต้องหรือไม่ได้รับสิทธิ์เข้าถึง Gemini API กรุณาตรวจสอบใน Settings > Secrets'
          : status === 429
            ? 'มีการเรียกใช้งานเกินโควตาชั่วคราว กรุณารอสักครู่แล้วลองใหม่อีกครั้ง'
            : `เกิดข้อผิดพลาดในการสร้างแบบทดสอบทางคลินิก: ${message}`;

      res.status(status).json({ error: userFriendlyError });
    }
  });

  function resolveValidatedGasUrl(raw?: unknown): string | null {
    const candidate =
      typeof raw === 'string' && raw.trim() ? raw.trim() : DEFAULT_GOOGLE_APPS_SCRIPT_URL;
    try {
      const parsed = new URL(candidate);
      if (parsed.protocol !== 'https:' || parsed.hostname !== 'script.google.com') {
        return null;
      }
      return parsed.toString();
    } catch {
      return null;
    }
  }

  async function callGoogleAppsScriptJson(
    url: string,
    init?: RequestInit
  ): Promise<{ ok: boolean; status: number; data?: Record<string, unknown>; error?: string }> {
    try {
      const response = await fetch(url, {
        ...init,
        redirect: 'follow',
      });
      const text = await response.text();
      const trimmed = text.trim();
      if (!trimmed.startsWith('{') && !trimmed.startsWith('[')) {
        return {
          ok: false,
          status: 502,
          error:
            'ปลายทาง Google Apps Script ยังไม่ส่งข้อมูล JSON กลับมา (กรุณาตรวจสอบว่าได้วางโค้ด Code.gs และ Deploy Web App โดยตั้งสิทธิ์ Who has access เป็น Anyone แล้ว)',
        };
      }
      const parsed = JSON.parse(trimmed) as Record<string, unknown>;
      if (parsed.ok === false) {
        return {
          ok: false,
          status: 400,
          error:
            typeof parsed.error === 'string'
              ? parsed.error
              : 'Google Apps Script ส่งข้อความแจ้งข้อผิดพลาดกลับมา',
          data: parsed,
        };
      }
      return { ok: true, status: 200, data: parsed };
    } catch (err) {
      return {
        ok: false,
        status: 502,
        error: `ไม่สามารถเชื่อมต่อ Google Apps Script ได้: ${
          err instanceof Error ? err.message : String(err)
        }`,
      };
    }
  }

  app.get('/api/sheets/config', (_req: Request, res: Response) => {
    res.json({
      spreadsheetId: DEFAULT_GOOGLE_SHEETS_ID,
      webAppUrl: DEFAULT_GOOGLE_APPS_SCRIPT_URL,
    });
  });

  app.get('/api/sheets/ping', async (req: Request, res: Response) => {
    const gasUrl = resolveValidatedGasUrl(req.query.url);
    if (!gasUrl) {
      res.status(400).json({ error: 'URL ของ Google Apps Script ไม่ถูกต้อง' });
      return;
    }
    const separator = gasUrl.includes('?') ? '&' : '?';
    const result = await callGoogleAppsScriptJson(`${gasUrl}${separator}action=ping`);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result.data);
  });

  app.get('/api/sheets/pull', async (req: Request, res: Response) => {
    const gasUrl = resolveValidatedGasUrl(req.query.url);
    if (!gasUrl) {
      res.status(400).json({ error: 'URL ของ Google Apps Script ไม่ถูกต้อง' });
      return;
    }
    const separator = gasUrl.includes('?') ? '&' : '?';
    const result = await callGoogleAppsScriptJson(`${gasUrl}${separator}action=getAll`);
    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result.data);
  });

  app.post('/api/sheets/push', async (req: Request, res: Response) => {
    const body = req.body as {
      webAppUrl?: unknown;
      actor?: unknown;
      data?: unknown;
    };
    const gasUrl = resolveValidatedGasUrl(body.webAppUrl);
    if (!gasUrl) {
      res.status(400).json({ error: 'URL ของ Google Apps Script ไม่ถูกต้อง' });
      return;
    }
    if (!body.data || typeof body.data !== 'object') {
      res.status(400).json({ error: 'ไม่พบข้อมูลสำหรับส่งขึ้น Google Sheets' });
      return;
    }

    const actor =
      typeof body.actor === 'string' && body.actor.trim()
        ? body.actor.trim().slice(0, 120)
        : 'Surin MEC Portal';

    const result = await callGoogleAppsScriptJson(gasUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'text/plain;charset=utf-8',
      },
      body: JSON.stringify({
        action: 'syncAll',
        actor,
        data: body.data,
      }),
    });

    if (!result.ok) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json(result.data);
  });

  // ==========================================
  // Portal Shared Persistence, Audit Log & Webhook Dispatch
  // ==========================================

  const ADMIN_ONLY_STATE_KEYS = new Set([
    'siteBranding',
    'entryPromoPopup',
    'customExternalPages',
    'customNavMenus',
    'orgProfile',
    'publicDocuments',
    'departments',
    'rooms',
    'roomEquipment',
    'cpgProtocols',
    'referenceMaterials',
    'clinicalPersonnel',
    'cohortStudents',
  ]);
  const FACULTY_OFFICER_ADMIN_STATE_KEYS = new Set([
    'gradingConfigs',
    'studentScores',
  ]);
  const OFFICER_OR_ADMIN_STATE_KEYS = new Set([
    'courseGrades',
    'gradeSignOffs',
    'exams',
    'announcements',
    'rotationBlocks',
    'approvedPeerReviewDomains',
    'quotas',
    'notificationSettings',
    'advisingNotes',
  ]);

  const PUBLIC_ALLOWLIST_STATE_KEYS = [
    'siteBranding',
    'entryPromoPopup',
    'customExternalPages',
    'customNavMenus',
    'orgProfile',
    'historyMilestones',
    'executives',
    'supportStaff',
    'announcements',
    'publicDocuments',
    'activityEvents',
    'activityGallery',
    'conferences',
    'departments',
    'rooms',
    'roomEquipment',
    'cpgProtocols',
    'researchProjects',
    'referenceMaterials',
  ] as const;

  const sanitizeServerHttpUrl = (raw: unknown): string | undefined => {
    if (typeof raw !== 'string') return undefined;
    const trimmed = raw.trim();
    if (!trimmed || trimmed.length > 2048) return undefined;
    if (/^(javascript|data|vbscript|file):/i.test(trimmed)) return undefined;
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') return undefined;
      return parsed.toString();
    } catch {
      return undefined;
    }
  };

  app.get('/api/portal/public-state', (_req: Request, res: Response) => {
    const safeState: Record<string, unknown> = {};
    for (const key of PUBLIC_ALLOWLIST_STATE_KEYS) {
      if (key in portalStateStore && portalStateStore[key] !== undefined) {
        safeState[key] = portalStateStore[key];
      }
    }

    if (Array.isArray(portalStateStore.rotationBlocks)) {
      safeState.rotationBlocks = (portalStateStore.rotationBlocks as Array<Record<string, unknown>>).map(
        (blk) => ({
          ...blk,
          studentNames: Array.isArray(blk.studentNames)
            ? blk.studentNames.map((_name, idx) => `นศพ. (สงวนนาม PDPA #${idx + 1})`)
            : [],
        })
      );
    }

    if (Array.isArray(portalStateStore.clinicalPersonnel)) {
      safeState.clinicalPersonnel = (portalStateStore.clinicalPersonnel as Array<Record<string, unknown>>).map(
        (person) => ({
          ...person,
          phoneOrPager: 'ติดต่อผ่านสำนักงาน ศศค.',
          email: undefined,
        })
      );
    }

    if (Array.isArray(portalStateStore.roomBookings)) {
      safeState.roomBookings = (portalStateStore.roomBookings as Array<Record<string, unknown>>).map(
        (booking) => {
          const bookedBy = typeof booking.bookedBy === 'string' ? booking.bookedBy : '';
          const bookedByRole = typeof booking.bookedByRole === 'string' ? booking.bookedByRole : 'faculty';
          const isStudentBooker = bookedByRole === 'student' || bookedBy.includes('นศพ.');
          return {
            id: booking.id,
            roomId: booking.roomId,
            dateIso:
              typeof booking.dateIso === 'string'
                ? booking.dateIso
                : typeof booking.date === 'string'
                  ? booking.date
                  : '',
            endDateIso:
              typeof booking.endDateIso === 'string' ? booking.endDateIso : undefined,
            timeSlot: typeof booking.timeSlot === 'string' ? booking.timeSlot : '',
            customStartTime:
              typeof booking.customStartTime === 'string' ? booking.customStartTime : undefined,
            customEndTime:
              typeof booking.customEndTime === 'string' ? booking.customEndTime : undefined,
            durationMode:
              typeof booking.durationMode === 'string' ? booking.durationMode : undefined,
            coveredTimeSlots: Array.isArray(booking.coveredTimeSlots)
              ? booking.coveredTimeSlots
              : undefined,
            bookingDates: Array.isArray(booking.bookingDates)
              ? booking.bookingDates
              : undefined,
            recurrenceLabel:
              typeof booking.recurrenceLabel === 'string'
                ? booking.recurrenceLabel
                : undefined,
            title: typeof booking.title === 'string' ? booking.title : '',
            bookingReason:
              typeof booking.bookingReason === 'string'
                ? booking.bookingReason
                : undefined,
            bookedBy: isStudentBooker ? 'นักศึกษาแพทย์ (สงวนนาม PDPA)' : bookedBy,
            bookedByRole,
            attendeesCount: typeof booking.attendeesCount === 'number' ? booking.attendeesCount : 1,
            purpose: booking.purpose,
            status: booking.status,
            approvedBy: typeof booking.approvedBy === 'string' ? booking.approvedBy : undefined,
            rejectionNote:
              typeof booking.rejectionNote === 'string' ? booking.rejectionNote : undefined,
            notificationLog:
              typeof booking.notificationLog === 'string'
                ? booking.notificationLog
                : undefined,
            requestedAtIso:
              typeof booking.requestedAtIso === 'string'
                ? booking.requestedAtIso
                : undefined,
            requestedDateIso:
              typeof booking.requestedDateIso === 'string'
                ? booking.requestedDateIso
                : undefined,
            reminderSentKeys: Array.isArray(booking.reminderSentKeys)
              ? (booking.reminderSentKeys as unknown[]).filter(
                  (k): k is string => typeof k === 'string'
                )
              : undefined,
            lastReminderLabel:
              typeof booking.lastReminderLabel === 'string'
                ? booking.lastReminderLabel
                : undefined,
            requestedEquipment: Array.isArray(booking.requestedEquipment)
              ? booking.requestedEquipment
              : undefined,
            checkedInAt:
              typeof booking.checkedInAt === 'string' ? booking.checkedInAt : undefined,
            checkInMethod:
              booking.checkInMethod === 'qr_scan' || booking.checkInMethod === 'manual'
                ? booking.checkInMethod
                : undefined,
            autoReleasedAt:
              typeof booking.autoReleasedAt === 'string' ? booking.autoReleasedAt : undefined,
            attachmentUrl:
              typeof booking.attachmentUrl === 'string' ? booking.attachmentUrl : undefined,
            attachmentName:
              typeof booking.attachmentName === 'string' ? booking.attachmentName : undefined,
          };
        }
      );
    }

    if (Array.isArray(portalStateStore.shifts)) {
      safeState.shifts = (portalStateStore.shifts as Array<Record<string, unknown>>).map(
        (shift) => ({
          id: shift.id,
          isoDate: typeof shift.isoDate === 'string' ? shift.isoDate : undefined,
          date: typeof shift.date === 'string' ? shift.date : '',
          dayLabel: typeof shift.dayLabel === 'string' ? shift.dayLabel : '',
          department: typeof shift.department === 'string' ? shift.department : '',
          wardOrUnit:
            typeof shift.wardOrUnit === 'string'
              ? shift.wardOrUnit
              : typeof shift.ward === 'string'
                ? shift.ward
                : '',
          shiftType: typeof shift.shiftType === 'string' ? shift.shiftType : '',
          timeRange: typeof shift.timeRange === 'string' ? shift.timeRange : '',
          assignedStudent: `นศพ. ชั้นปีที่ ${shift.studentYear ?? 4} (สงวนนาม PDPA)`,
          studentYear: shift.studentYear,
          supervisingStaff:
            typeof shift.supervisingStaff === 'string'
              ? shift.supervisingStaff
              : typeof shift.supervisor === 'string'
                ? shift.supervisor
                : '',
          swapStatus: shift.swapStatus,
        })
      );
    }

    res.setHeader('Cache-Control', 'no-store');
    res.json({
      state: safeState,
      updatedAt: portalUpdatedAt,
    });
  });

  app.get('/api/portal/state', requireAuth, (_req: AuthenticatedRequest, res: Response) => {
    res.json({
      state: portalStateStore,
      auditLogs: auditLogStore,
      updatedAt: portalUpdatedAt,
      updatedBy: portalUpdatedBy,
    });
  });

  app.put('/api/portal/state', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser;
    if (!actor) {
      res.status(401).json({ error: 'ไม่ได้เข้าสู่ระบบ' });
      return;
    }
    const body = req.body as { patch?: unknown; fullReplace?: unknown };
    const patch =
      body && typeof body.patch === 'object' && body.patch !== null
        ? (body.patch as Record<string, unknown>)
        : null;

    if (!patch) {
      res.status(400).json({ error: 'รูปแบบข้อมูลสำหรับบันทึกไม่ถูกต้อง' });
      return;
    }

    if (body.fullReplace === true && actor.role !== 'admin') {
      res.status(403).json({ error: 'เฉพาะบัญชีแอดมิน (ระดับ 3B) เท่านั้นที่รีเซ็ตหรือแทนที่ข้อมูลทั้งระบบได้' });
      return;
    }

    const nextState = body.fullReplace === true ? {} : { ...portalStateStore };
    const rejectedKeys: string[] = [];

    for (const [key, value] of Object.entries(patch)) {
      if (ADMIN_ONLY_STATE_KEYS.has(key) && actor.role !== 'admin') {
        rejectedKeys.push(key);
        continue;
      }
      if (
        FACULTY_OFFICER_ADMIN_STATE_KEYS.has(key) &&
        actor.role !== 'admin' &&
        actor.role !== 'course_officer' &&
        actor.role !== 'faculty'
      ) {
        rejectedKeys.push(key);
        continue;
      }
      if (
        OFFICER_OR_ADMIN_STATE_KEYS.has(key) &&
        actor.role !== 'admin' &&
        actor.role !== 'course_officer'
      ) {
        rejectedKeys.push(key);
        continue;
      }
      if (key === 'siteBranding') {
        const sanitizedBranding = sanitizeServerSiteBranding(value);
        if (sanitizedBranding) {
          nextState[key] = sanitizedBranding;
        }
        continue;
      }
      if (key === 'entryPromoPopup') {
        const sanitizedPopup = sanitizeServerEntryPromoPopup(value);
        if (sanitizedPopup) {
          nextState[key] = sanitizedPopup;
        }
        continue;
      }
      if (key === 'customExternalPages' && Array.isArray(value)) {
        nextState[key] = value
          .slice(0, 40)
          .map((item, idx) => {
            if (!item || typeof item !== 'object') return null;
            const rec = item as Record<string, unknown>;
            const safeUrl = sanitizeServerHttpUrl(rec.externalUrl);
            const title = typeof rec.title === 'string' ? rec.title.trim().slice(0, 160) : '';
            if (!safeUrl || !title) return null;
            const id =
              typeof rec.id === 'string' && rec.id.trim()
                ? rec.id.trim().slice(0, 64)
                : `ext-page-${idx + 1}`;
            const slug =
              typeof rec.slug === 'string' && rec.slug.trim()
                ? rec.slug
                    .trim()
                    .toLowerCase()
                    .replace(/[^a-z0-9_-]+/g, '-')
                    .slice(0, 64)
                : id;
            const displayMode =
              rec.displayMode === 'embed_media' || rec.displayMode === 'portal_card'
                ? rec.displayMode
                : 'embed_iframe';
            return {
              id,
              slug,
              title,
              subtitle:
                typeof rec.subtitle === 'string' ? rec.subtitle.trim().slice(0, 220) : undefined,
              description:
                typeof rec.description === 'string'
                  ? rec.description.trim().slice(0, 2000)
                  : undefined,
              externalUrl: safeUrl,
              displayMode,
              iconKey: typeof rec.iconKey === 'string' ? rec.iconKey.slice(0, 32) : 'globe',
              isActive: rec.isActive !== false,
              openLinkLabel:
                typeof rec.openLinkLabel === 'string'
                  ? rec.openLinkLabel.trim().slice(0, 80)
                  : undefined,
              updatedAtLabel:
                typeof rec.updatedAtLabel === 'string'
                  ? rec.updatedAtLabel.trim().slice(0, 60)
                  : undefined,
            };
          })
          .filter(Boolean);
        continue;
      }
      if (key === 'customNavMenus' && Array.isArray(value)) {
        const validPlacements = new Set(['header', 'submenu', 'hub', 'footer']);
        nextState[key] = value
          .slice(0, 40)
          .map((item, idx) => {
            if (!item || typeof item !== 'object') return null;
            const rec = item as Record<string, unknown>;
            const label = typeof rec.label === 'string' ? rec.label.trim().slice(0, 120) : '';
            if (!label) return null;
            const targetType = rec.targetType === 'custom_page' ? 'custom_page' : 'external_url';
            const safeUrl = sanitizeServerHttpUrl(rec.externalUrl);
            const customPageId =
              typeof rec.customPageId === 'string' && rec.customPageId.trim()
                ? rec.customPageId.trim().slice(0, 64)
                : undefined;
            if (targetType === 'external_url' && !safeUrl) return null;
            if (targetType === 'custom_page' && !customPageId) return null;
            const placements = Array.isArray(rec.placements)
              ? rec.placements.filter((p): p is string => typeof p === 'string' && validPlacements.has(p))
              : ['submenu'];
            return {
              id:
                typeof rec.id === 'string' && rec.id.trim()
                  ? rec.id.trim().slice(0, 64)
                  : `nav-ext-${idx + 1}`,
              label,
              subtitle:
                typeof rec.subtitle === 'string' ? rec.subtitle.trim().slice(0, 180) : undefined,
              targetType,
              externalUrl: targetType === 'external_url' ? safeUrl : undefined,
              customPageId: targetType === 'custom_page' ? customPageId : undefined,
              openInNewTab: rec.openInNewTab !== false,
              placements: placements.length > 0 ? placements : ['submenu'],
              iconKey: typeof rec.iconKey === 'string' ? rec.iconKey.slice(0, 32) : 'globe',
              isActive: rec.isActive !== false,
              orderIndex:
                typeof rec.orderIndex === 'number' && Number.isFinite(rec.orderIndex)
                  ? rec.orderIndex
                  : idx + 1,
            };
          })
          .filter(Boolean);
        continue;
      }
      if (key === 'orgProfile' && value && typeof value === 'object') {
        const rawOrg = value as Record<string, unknown>;
        const safeSlides = Array.isArray(rawOrg.heroCoverSlides)
          ? rawOrg.heroCoverSlides
              .slice(0, 24)
              .map((slide, idx) => {
                if (!slide || typeof slide !== 'object') return null;
                const s = slide as Record<string, unknown>;
                const url = typeof s.url === 'string' ? s.url.trim().slice(0, 400_000) : '';
                if (!url) return null;
                return {
                  id:
                    typeof s.id === 'string' && s.id.trim()
                      ? s.id.trim().slice(0, 80)
                      : `cover-${idx + 1}`,
                  title:
                    typeof s.title === 'string'
                      ? s.title.trim().slice(0, 180)
                      : `ภาพหน้าปก ${idx + 1}`,
                  subtitle:
                    typeof s.subtitle === 'string' ? s.subtitle.trim().slice(0, 280) : '',
                  category:
                    typeof s.category === 'string'
                      ? s.category.trim().slice(0, 80)
                      : 'ศศค. รพ.สุรินทร์',
                  url,
                  objectPositionClass:
                    typeof s.objectPositionClass === 'string'
                      ? s.objectPositionClass.slice(0, 40)
                      : 'object-center',
                  isArchitecturalCutout: Boolean(s.isArchitecturalCutout),
                  isActive: s.isActive !== false,
                  orderIndex:
                    typeof s.orderIndex === 'number' && Number.isFinite(s.orderIndex)
                      ? s.orderIndex
                      : idx + 1,
                };
              })
              .filter(Boolean)
          : undefined;
        nextState[key] = {
          ...rawOrg,
          ...(safeSlides ? { heroCoverSlides: safeSlides } : {}),
        };
        continue;
      }
      nextState[key] = value;
    }

    portalStateStore = nextState;
    portalUpdatedAt = new Date().toISOString();
    portalUpdatedBy = actor.displayName;
    savePersistedDb();

    res.json({
      ok: true,
      updatedAt: portalUpdatedAt,
      updatedBy: portalUpdatedBy,
      skippedRestrictedKeys: rejectedKeys,
    });
  });

  app.get('/api/portal/audit', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser;
    if (!actor) {
      res.status(401).json({ error: 'ไม่ได้เข้าสู่ระบบ' });
      return;
    }
    const logs =
      actor.role === 'admin' || actor.role === 'course_officer'
        ? auditLogStore
        : auditLogStore.filter((entry) => entry.actorUsername === actor.username);
    res.json({ auditLogs: logs });
  });

  app.post('/api/portal/audit', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser;
    if (!actor) {
      res.status(401).json({ error: 'ไม่ได้เข้าสู่ระบบ' });
      return;
    }
    const body = req.body as {
      category?: unknown;
      action?: unknown;
      targetLabel?: unknown;
      detail?: unknown;
    };
    const category =
      typeof body.category === 'string' && body.category.trim()
        ? body.category.trim().slice(0, 40)
        : 'admin_crud';
    const action =
      typeof body.action === 'string' && body.action.trim()
        ? body.action.trim().slice(0, 140)
        : '';
    const targetLabel =
      typeof body.targetLabel === 'string' && body.targetLabel.trim()
        ? body.targetLabel.trim().slice(0, 140)
        : '-';
    const detail =
      typeof body.detail === 'string' && body.detail.trim()
        ? body.detail.trim().slice(0, 320)
        : '';

    if (!action) {
      res.status(400).json({ error: 'กรุณาระบุชื่อกิจกรรมสำหรับการบันทึก Audit Log' });
      return;
    }

    const created = appendServerAuditLog({
      actorName: actor.displayName,
      actorUsername: actor.username,
      actorRole: actor.role,
      category,
      action,
      targetLabel,
      detail,
    });
    savePersistedDb();
    res.status(201).json({ entry: created });
  });

  function formatBangkokNowLabel(): string {
    return new Intl.DateTimeFormat('th-TH', {
      timeZone: 'Asia/Bangkok',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date());
  }

  app.get('/api/portal/pdpa-requests', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser;
    if (!actor) {
      res.status(401).json({ error: 'ไม่ได้เข้าสู่ระบบ' });
      return;
    }
    const scoped =
      actor.role === 'admin' || actor.role === 'course_officer'
        ? pdpaRequestStore
        : pdpaRequestStore.filter((item) => item.requesterUsername === actor.username);
    res.json({ requests: scoped });
  });

  app.post('/api/portal/pdpa-requests', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser;
    if (!actor) {
      res.status(401).json({ error: 'ไม่ได้เข้าสู่ระบบ' });
      return;
    }
    const body = req.body as { requestType?: unknown; detail?: unknown };
    const requestType =
      body.requestType === 'access_copy' ||
      body.requestType === 'rectification' ||
      body.requestType === 'erasure_restrict'
        ? body.requestType
        : null;
    const detail = typeof body.detail === 'string' ? body.detail.trim().slice(0, 1000) : '';

    if (!requestType || detail.length < 5) {
      res.status(400).json({ error: 'กรุณาเลือกประเภทคำร้อง PDPA และระบุรายละเอียดอย่างน้อย 5 ตัวอักษร' });
      return;
    }

    const created: ServerPdpaDataRequest = {
      id: `pdpa_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      requesterUsername: actor.username,
      requesterName: actor.displayName,
      requesterRole: actor.role,
      requestType,
      detail,
      status: 'รอดำเนินการ',
      submittedAtLabel: formatBangkokNowLabel(),
    };
    pdpaRequestStore = [created, ...pdpaRequestStore].slice(0, 300);
    appendServerAuditLog({
      actorName: actor.displayName,
      actorUsername: actor.username,
      actorRole: actor.role,
      category: 'auth',
      action: 'ยื่นคำร้องสิทธิ PDPA',
      targetLabel: created.id,
      detail: `${requestType}: ${detail.slice(0, 120)}`,
    });
    savePersistedDb();
    res.status(201).json({ request: created });
  });

  app.patch('/api/portal/pdpa-requests/:id', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser;
    if (!actor || (actor.role !== 'admin' && actor.role !== 'course_officer')) {
      res.status(403).json({ error: 'เฉพาะผู้ดูแลระบบหรือเจ้าหน้าที่ที่ได้รับมอบหมายเท่านั้น' });
      return;
    }
    const targetId = String(req.params.id || '');
    const existing = pdpaRequestStore.find((item) => item.id === targetId);
    if (!existing) {
      res.status(404).json({ error: 'ไม่พบคำร้อง PDPA ที่ระบุ' });
      return;
    }
    const body = req.body as { status?: unknown; resolutionNote?: unknown };
    const nextStatus =
      body.status === 'รอดำเนินการ' ||
      body.status === 'กำลังตรวจสอบ' ||
      body.status === 'ดำเนินการแล้ว' ||
      body.status === 'ปฏิเสธคำร้อง'
        ? body.status
        : null;
    if (!nextStatus) {
      res.status(400).json({ error: 'สถานะคำร้องไม่ถูกต้อง' });
      return;
    }

    const resolutionNote =
      typeof body.resolutionNote === 'string' && body.resolutionNote.trim()
        ? body.resolutionNote.trim().slice(0, 500)
        : undefined;

    const updated: ServerPdpaDataRequest = {
      ...existing,
      status: nextStatus,
      resolutionNote: resolutionNote ?? existing.resolutionNote,
      resolvedBy: actor.displayName,
      resolvedAtLabel: formatBangkokNowLabel(),
    };
    pdpaRequestStore = pdpaRequestStore.map((item) => (item.id === targetId ? updated : item));
    appendServerAuditLog({
      actorName: actor.displayName,
      actorUsername: actor.username,
      actorRole: actor.role,
      category: 'admin_crud',
      action: 'อัปเดตสถานะคำร้องสิทธิ PDPA',
      targetLabel: updated.id,
      detail: `${updated.requesterName} -> ${updated.status}`,
    });
    savePersistedDb();
    res.json({ request: updated });
  });

  function isSafeExternalWebhookUrl(rawUrl: unknown): string | null {
    if (typeof rawUrl !== 'string' || !rawUrl.trim()) return null;
    try {
      const parsed = new URL(rawUrl.trim());
      if (parsed.protocol !== 'https:') return null;
      const host = parsed.hostname.toLowerCase();
      if (
        host === 'localhost' ||
        host === '0.0.0.0' ||
        host.endsWith('.local') ||
        host.endsWith('.internal') ||
        host.startsWith('127.') ||
        host.startsWith('10.') ||
        host.startsWith('192.168.') ||
        host.startsWith('169.254.') ||
        /^172\.(1[6-9]|2\d|3[0-1])\./.test(host) ||
        host === '::1'
      ) {
        return null;
      }
      return parsed.toString();
    } catch {
      return null;
    }
  }

  app.post('/api/notifications/test-webhook', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser;
    if (!actor || (actor.role !== 'admin' && actor.role !== 'course_officer')) {
      res.status(403).json({ error: 'สงวนสิทธิ์เฉพาะแอดมินหรือนักวิชาการประจำรายวิชา' });
      return;
    }
    const body = req.body as { webhookUrl?: unknown; title?: unknown; message?: unknown };
    const safeUrl = isSafeExternalWebhookUrl(body.webhookUrl);
    if (!safeUrl) {
      res.status(400).json({
        error: 'Webhook URL ต้องขึ้นต้นด้วย https:// และต้องเป็นโดเมนภายนอกที่ใช้งานจริง',
      });
      return;
    }
    const title =
      typeof body.title === 'string' && body.title.trim()
        ? body.title.trim().slice(0, 140)
        : 'ทดสอบการแจ้งเตือน ศศค. โรงพยาบาลสุรินทร์';
    const message =
      typeof body.message === 'string' && body.message.trim()
        ? body.message.trim().slice(0, 400)
        : 'ระบบพอร์ทัลเชื่อมต่อช่องทางแจ้งเตือนภายนอกเรียบร้อยแล้ว';

    try {
      const controller = new AbortController();
      const timeout = setTimeout(() => controller.abort(), 8000);
      const response = await fetch(safeUrl, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          source: 'surin-mec-portal',
          title,
          message,
          actor: actor.displayName,
          sentAt: new Date().toISOString(),
        }),
        signal: controller.signal,
      });
      clearTimeout(timeout);
      if (!response.ok) {
        res.status(502).json({
          error: `ปลายทางตอบกลับสถานะ HTTP ${response.status}`,
        });
        return;
      }
      appendServerAuditLog({
        actorName: actor.displayName,
        actorUsername: actor.username,
        actorRole: actor.role,
        category: 'admin_crud',
        action: 'ทดสอบส่งแจ้งเตือนผ่าน Webhook',
        targetLabel: new URL(safeUrl).hostname,
        detail: title,
      });
      savePersistedDb();
      res.json({ ok: true, status: response.status });
    } catch (err) {
      res.status(502).json({
        error: `ไม่สามารถส่งข้อมูลไปยัง Webhook ได้: ${
          err instanceof Error ? err.message : String(err)
        }`,
      });
    }
  });

  app.post('/api/notifications/dispatch', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser;
    if (!actor) {
      res.status(401).json({ error: 'กรุณาเข้าสู่ระบบก่อนส่งแจ้งเตือน' });
      return;
    }
    const body = req.body as {
      webhookUrl?: unknown;
      lineWebhookUrl?: unknown;
      lineGroupName?: unknown;
      lineGroupTargetId?: unknown;
      telegramChatId?: unknown;
      telegramWebhookUrl?: unknown;
      approverEmails?: unknown;
      recipientEmails?: unknown;
      sendEmail?: unknown;
      sendLine?: unknown;
      sendTelegram?: unknown;
      customHeaderPrefix?: unknown;
      customFooterNote?: unknown;
      eventType?: unknown;
      title?: unknown;
      message?: unknown;
      referenceId?: unknown;
    };
    const allowedEvents = new Set([
      'room_booking',
      'shift_swap',
      'logbook_review',
      'osce_alert',
      'early_warning',
    ]);
    const eventType =
      typeof body.eventType === 'string' && allowedEvents.has(body.eventType)
        ? body.eventType
        : 'osce_alert';
    const eventLabelMap: Record<string, string> = {
      room_booking: 'จองห้องประชุม/ห้องเรียน',
      shift_swap: 'ใบลา/แลกเวรปฏิบัติงาน',
      logbook_review: 'บันทึกและตรวจรับรอง E-Logbook',
      osce_alert: 'ประกาศผลสอบ/OSCE',
      early_warning: 'สัญญาณเตือน Early Warning',
    };
    const prefix =
      typeof body.customHeaderPrefix === 'string' && body.customHeaderPrefix.trim()
        ? body.customHeaderPrefix.replace(/[\r\n\0]+/g, ' ').trim().slice(0, 60)
        : 'ศศค. รพ.สุรินทร์';
    const footer =
      typeof body.customFooterNote === 'string' && body.customFooterNote.trim()
        ? body.customFooterNote.replace(/[\r\n\0]+/g, ' ').trim().slice(0, 180)
        : '';
    const title =
      typeof body.title === 'string' && body.title.trim()
        ? body.title.replace(/[\r\n\0]+/g, ' ').trim().slice(0, 160)
        : `แจ้งเตือนระบบ ${prefix}`;
    const rawMessage =
      typeof body.message === 'string' && body.message.trim()
        ? body.message.trim().slice(0, 1200)
        : title;
    const lineGroupName =
      typeof body.lineGroupName === 'string' && body.lineGroupName.trim()
        ? body.lineGroupName.replace(/[\r\n\0]+/g, ' ').trim().slice(0, 120)
        : 'LINE กลุ่มแจ้งเตือนคลินิก ศศค.';
    const referenceId =
      typeof body.referenceId === 'string' && body.referenceId.trim()
        ? body.referenceId.replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 64)
        : `${eventType}-${Date.now()}`;

    const fullLineText = [
      `[${prefix} · ${eventLabelMap[eventType] ?? 'แจ้งเตือนคลินิก'}]`,
      title,
      rawMessage,
      `ผู้ดำเนินการ: ${actor.displayName}`,
      ...(footer ? [footer] : []),
    ].join('\n');
    const mailSubject = `[${prefix}] ${title}`;

    const safeGeneralWebhook = isSafeExternalWebhookUrl(
      body.webhookUrl || process.env.GOOGLE_APPS_SCRIPT_URL
    );
    const safeLineWebhook = isSafeExternalWebhookUrl(body.lineWebhookUrl);
    const safeTelegramWebhook = isSafeExternalWebhookUrl(body.telegramWebhookUrl);

    const emailRx = /^[^\s@<>()[\]\\,;:\s@"]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/;
    const emailSet = new Set<string>();
    if (Array.isArray(body.recipientEmails)) {
      for (const item of body.recipientEmails) {
        if (typeof item === 'string' && emailRx.test(item.trim())) {
          emailSet.add(item.trim());
        }
      }
    }
    if (typeof body.approverEmails === 'string') {
      for (const item of body.approverEmails.split(',')) {
        const em = item.trim();
        if (emailRx.test(em)) emailSet.add(em);
      }
    }
    const recipients = Array.from(emailSet).slice(0, 15);

    const sendEmail = body.sendEmail !== false;
    const sendLine = body.sendLine !== false;
    const sendTelegram = body.sendTelegram === true;
    let emailStatus: 'sent' | 'queued_relay' | 'unconfigured' | 'skipped' = sendEmail
      ? 'unconfigured'
      : 'skipped';
    let lineStatus: 'sent' | 'queued_relay' | 'unconfigured' | 'skipped' = sendLine
      ? 'unconfigured'
      : 'skipped';
    let telegramStatus: 'sent' | 'queued_relay' | 'unconfigured' | 'skipped' = sendTelegram
      ? 'unconfigured'
      : 'skipped';

    const resendKey = process.env.RESEND_API_KEY?.trim();
    const fromEmail = process.env.NOTIFICATION_FROM_EMAIL?.trim() || 'onboarding@resend.dev';
    if (sendEmail && resendKey && recipients.length > 0) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);
        const resendRes = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${resendKey}`,
          },
          body: JSON.stringify({
            from: fromEmail,
            to: recipients,
            subject: mailSubject,
            text: fullLineText,
          }),
          signal: controller.signal,
        });
        clearTimeout(timeout);
        if (resendRes.ok) emailStatus = 'sent';
      } catch {
        // Fallback to relay if configured
      }
    }

    const lineToken = process.env.LINE_CHANNEL_ACCESS_TOKEN?.trim();
    const requestedGroupTarget =
      typeof body.lineGroupTargetId === 'string' ? body.lineGroupTargetId.trim() : '';
    const validTarget = /^[CU][0-9a-fA-F]{16,64}$/.test(requestedGroupTarget)
      ? requestedGroupTarget
      : '';
    const effectiveLineTargetId = validTarget || process.env.LINE_DEFAULT_TARGET_ID?.trim() || '';
    if (sendLine && lineToken && effectiveLineTargetId) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);
        const lineRes = await fetch('https://api.line.me/v2/bot/message/push', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${lineToken}`,
          },
          body: JSON.stringify({
            to: effectiveLineTargetId,
            messages: [{ type: 'text', text: fullLineText.slice(0, 1900) }],
          }),
          signal: controller.signal,
        });
        clearTimeout(timeout);
        if (lineRes.ok) lineStatus = 'sent';
      } catch {
        // Fallback to webhook relay
      }
    }

    if (sendLine && lineStatus !== 'sent' && safeLineWebhook) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);
        const hookRes = await fetch(safeLineWebhook, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            source: 'surin-mec-portal',
            channel: 'line_group',
            eventType,
            lineGroupName,
            lineGroupTargetId: validTarget || undefined,
            title: mailSubject,
            message: fullLineText,
            actor: actor.displayName,
            sentAt: new Date().toISOString(),
          }),
          signal: controller.signal,
        });
        clearTimeout(timeout);
        if (hookRes.ok) lineStatus = 'queued_relay';
      } catch {
        // Ignore transient webhook failure
      }
    }

    const telegramBotToken = process.env.TELEGRAM_BOT_TOKEN?.trim() || '';
    const requestedTelegramChat =
      typeof body.telegramChatId === 'string' ? body.telegramChatId.trim() : '';
    const validTelegramChat = /^(?:@[a-zA-Z0-9_]{5,32}|-?\d{5,20})$/.test(requestedTelegramChat)
      ? requestedTelegramChat
      : '';
    const effectiveTelegramChatId =
      validTelegramChat || process.env.TELEGRAM_DEFAULT_CHAT_ID?.trim() || '';
    if (sendTelegram && telegramBotToken && effectiveTelegramChatId) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);
        const tgRes = await fetch(
          `https://api.telegram.org/bot${telegramBotToken}/sendMessage`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              chat_id: effectiveTelegramChatId,
              text: fullLineText.slice(0, 3900),
              disable_web_page_preview: true,
            }),
            signal: controller.signal,
          }
        );
        clearTimeout(timeout);
        if (tgRes.ok) telegramStatus = 'sent';
      } catch {
        // Fallback to webhook relay
      }
    }

    if (sendTelegram && telegramStatus !== 'sent' && safeTelegramWebhook) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);
        const tgHookRes = await fetch(safeTelegramWebhook, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            source: 'surin-mec-portal',
            channel: 'telegram',
            eventType,
            telegramChatId: effectiveTelegramChatId || undefined,
            title: mailSubject,
            message: fullLineText,
            actor: actor.displayName,
            sentAt: new Date().toISOString(),
          }),
          signal: controller.signal,
        });
        clearTimeout(timeout);
        if (tgHookRes.ok) telegramStatus = 'queued_relay';
      } catch {
        // Ignore transient webhook failure
      }
    }

    if (
      safeGeneralWebhook &&
      ((sendEmail && emailStatus !== 'sent') ||
        (sendLine && lineStatus === 'unconfigured') ||
        (sendTelegram && telegramStatus === 'unconfigured'))
    ) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);
        const relayRes = await fetch(safeGeneralWebhook, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'send_clinical_notification',
            source: 'surin-mec-portal',
            eventType,
            lineGroupName,
            lineGroupTargetId: validTarget || undefined,
            telegramChatId: effectiveTelegramChatId || undefined,
            title: mailSubject,
            message: fullLineText,
            recipientEmails: recipients,
            sendEmail: sendEmail && emailStatus !== 'sent',
            sendLine: sendLine && lineStatus === 'unconfigured',
            sendTelegram: sendTelegram && telegramStatus === 'unconfigured',
            actor: actor.displayName,
            sentAt: new Date().toISOString(),
          }),
          signal: controller.signal,
        });
        clearTimeout(timeout);
        if (relayRes.ok) {
          if (sendEmail && emailStatus !== 'sent' && recipients.length > 0) {
            emailStatus = 'queued_relay';
          }
          if (sendLine && lineStatus === 'unconfigured') {
            lineStatus = 'queued_relay';
          }
          if (sendTelegram && telegramStatus === 'unconfigured') {
            telegramStatus = 'queued_relay';
          }
        }
      } catch {
        // Ignore transient relay error
      }
    }

    const nowIso = new Date().toISOString();
    const nowLabel = formatBangkokNowLabel();
    const detailLabel = eventLabelMap[eventType] ?? eventType;
    if (sendEmail) {
      notificationDeliveryStore = [
        {
          id: `deliv-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          bookingId: referenceId,
          channel: 'email' as const,
          recipient: recipients.length > 0 ? recipients.join(', ') : 'ไม่ได้ระบุอีเมลผู้รับ',
          subject: mailSubject,
          message: fullLineText,
          status: emailStatus === 'skipped' ? 'unconfigured' : emailStatus,
          timestampIso: nowIso,
          timestampLabel: nowLabel,
          actorName: actor.displayName,
          detail: detailLabel,
        },
        ...notificationDeliveryStore,
      ].slice(0, 200);
    }
    if (sendLine) {
      notificationDeliveryStore = [
        {
          id: `deliv-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          bookingId: referenceId,
          channel: 'line' as const,
          recipient: effectiveLineTargetId
            ? `${lineGroupName} (${effectiveLineTargetId.slice(0, 6)}...)`
            : lineGroupName,
          subject: mailSubject,
          message: fullLineText,
          status: lineStatus === 'skipped' ? 'unconfigured' : lineStatus,
          timestampIso: nowIso,
          timestampLabel: nowLabel,
          actorName: actor.displayName,
          detail: detailLabel,
        },
        ...notificationDeliveryStore,
      ].slice(0, 200);
    }

    if (sendTelegram) {
      notificationDeliveryStore = [
        {
          id: `deliv-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          bookingId: referenceId,
          channel: 'telegram' as const,
          recipient: effectiveTelegramChatId || 'ไม่ได้ระบุ Telegram Chat ID',
          subject: mailSubject,
          message: fullLineText,
          status: telegramStatus === 'skipped' ? 'unconfigured' : telegramStatus,
          timestampIso: nowIso,
          timestampLabel: nowLabel,
          actorName: actor.displayName,
          detail: detailLabel,
        },
        ...notificationDeliveryStore,
      ].slice(0, 200);
    }

    const dispatchSummaryParts = [
      `Email: ${emailStatus}`,
      `LINE: ${lineStatus}`,
      ...(sendTelegram ? [`Telegram: ${telegramStatus}`] : []),
    ];
    appendServerAuditLog({
      actorName: actor.displayName,
      actorUsername: actor.username,
      actorRole: actor.role,
      category: 'admin_crud',
      action: `แจ้งเตือนคลินิก (${detailLabel})`,
      targetLabel: referenceId,
      detail: `${dispatchSummaryParts.join(' · ')}${recipients.length > 0 ? ` (${recipients.length} อีเมล)` : ''}`,
    });
    savePersistedDb();

    res.json({
      ok: true,
      emailStatus,
      lineStatus,
      telegramStatus,
      summaryLabel: dispatchSummaryParts.join(' · '),
      formattedLineText: fullLineText,
      mailtoSubject: mailSubject,
      mailtoBody: fullLineText,
      recipientEmails: recipients,
    });
  });

  type RoomBookingStage =
    | 'request_day'
    | 'day_before'
    | 'booking_day'
    | 'approval_decision'
    | 'booking_cancelled';

  const sanitizeNotificationText = (v: unknown, maxLen = 200): string =>
    typeof v === 'string' ? v.replace(/[\r\n\0]+/g, ' ').trim().slice(0, maxLen) : '';
  const isValidNotificationEmail = (em: string): boolean =>
    /^[^\s@<>()[\]\\,;:\s@"]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}$/.test(em);
  const isValidLineTargetId = (id: string): boolean =>
    /^[CU][0-9a-fA-F]{16,64}$/.test(id);
  const isValidTelegramChatId = (id: string): boolean =>
    /^(?:@[a-zA-Z0-9_]{5,32}|-?\d{5,20})$/.test(id);

  function getServerBangkokTodayIso(now = new Date()): string {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Bangkok',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(now);
  }

  function addServerDaysIso(isoDate: string, deltaDays: number): string {
    const parts = isoDate.split('-').map(Number);
    if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return isoDate;
    const dt = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2] + deltaDays));
    return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, '0')}-${String(
      dt.getUTCDate()
    ).padStart(2, '0')}`;
  }

  function formatServerThaiDateShort(isoDate: string): string {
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
    const parts = isoDate.split('-');
    if (parts.length !== 3) return isoDate;
    const year = Number(parts[0]) + 543;
    const mIdx = Number(parts[1]) - 1;
    const day = Number(parts[2]);
    if (!Number.isFinite(year) || !Number.isFinite(day)) return isoDate;
    return `${day} ${months[mIdx] ?? ''} ${year}`;
  }

  function expandServerBookingDates(booking: Record<string, unknown>): string[] {
    if (Array.isArray(booking.bookingDates) && booking.bookingDates.length > 0) {
      return (booking.bookingDates as unknown[]).filter(
        (d): d is string => typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d)
      );
    }
    const startIso = typeof booking.dateIso === 'string' ? booking.dateIso : '';
    const endIso = typeof booking.endDateIso === 'string' ? booking.endDateIso : '';
    if (/^\d{4}-\d{2}-\d{2}$/.test(startIso) && /^\d{4}-\d{2}-\d{2}$/.test(endIso) && endIso > startIso) {
      const out: string[] = [];
      let cursor = startIso;
      while (cursor <= endIso && out.length < 60) {
        out.push(cursor);
        cursor = addServerDaysIso(cursor, 1);
      }
      return out;
    }
    return /^\d{4}-\d{2}-\d{2}$/.test(startIso) ? [startIso] : [];
  }

  async function dispatchRoomBookingNotificationInternal(params: {
    bookingId?: unknown;
    roomName?: unknown;
    title?: unknown;
    dateSpan?: unknown;
    timeSlot?: unknown;
    durationLabel?: unknown;
    purpose?: unknown;
    bookingReason?: unknown;
    bookedBy?: unknown;
    attendeesCount?: unknown;
    decision?: unknown;
    notificationStage?: unknown;
    targetDateIso?: unknown;
    note?: unknown;
    requesterEmail?: unknown;
    requesterLineId?: unknown;
    requesterTelegramChatId?: unknown;
    approverEmails?: unknown;
    webhookUrl?: unknown;
    lineWebhookUrl?: unknown;
    lineGroupName?: unknown;
    lineGroupTargetId?: unknown;
    telegramChatId?: unknown;
    telegramWebhookUrl?: unknown;
    sendEmail?: unknown;
    sendLine?: unknown;
    sendTelegram?: unknown;
    customHeaderPrefix?: unknown;
    customFooterNote?: unknown;
    actorDisplayName: string;
    actorUsername: string;
    actorRole: UserRole;
    skipSave?: boolean;
  }) {
    const bookingId = sanitizeNotificationText(params.bookingId, 64) || `book-${Date.now()}`;
    const roomName = sanitizeNotificationText(params.roomName, 140) || 'ห้องประชุม ศศค.';
    const title = sanitizeNotificationText(params.title, 180) || 'รายการจองห้อง';
    const dateSpan = sanitizeNotificationText(params.dateSpan, 140);
    const timeSlot = sanitizeNotificationText(params.timeSlot, 80);
    const durationLabel = sanitizeNotificationText(params.durationLabel, 80) || 'รายช่วงเวลา';
    const bookingReason =
      sanitizeNotificationText(params.bookingReason, 500) ||
      sanitizeNotificationText(params.purpose, 120);
    const bookedBy = sanitizeNotificationText(params.bookedBy, 120) || params.actorDisplayName;
    const attendeesCount = Math.max(1, Math.min(500, Number(params.attendeesCount) || 1));
    const allowedDecisions = new Set(['รออนุมัติ', 'ยืนยันการจอง', 'ไม่อนุมัติ', 'ยกเลิกแล้ว']);
    const decision =
      typeof params.decision === 'string' && allowedDecisions.has(params.decision)
        ? params.decision
        : 'ยืนยันการจอง';
    const allowedStages = new Set<RoomBookingStage>([
      'request_day',
      'day_before',
      'booking_day',
      'approval_decision',
      'booking_cancelled',
    ]);
    const notificationStage: RoomBookingStage =
      typeof params.notificationStage === 'string' &&
      allowedStages.has(params.notificationStage as RoomBookingStage)
        ? (params.notificationStage as RoomBookingStage)
        : 'approval_decision';
    const targetDateIso = sanitizeNotificationText(params.targetDateIso, 16);
    const focusDateThai = /^\d{4}-\d{2}-\d{2}$/.test(targetDateIso)
      ? formatServerThaiDateShort(targetDateIso)
      : dateSpan;
    const note = sanitizeNotificationText(params.note, 300);
    const requesterLineId = sanitizeNotificationText(params.requesterLineId, 80);
    const rawRequesterTelegram = sanitizeNotificationText(params.requesterTelegramChatId, 64);
    const validRequesterTelegram = isValidTelegramChatId(rawRequesterTelegram)
      ? rawRequesterTelegram
      : '';
    const lineGroupName =
      sanitizeNotificationText(params.lineGroupName, 120) || 'LINE กลุ่มประสานงานห้องประชุม ศศค.';
    const subjectPrefix = sanitizeNotificationText(params.customHeaderPrefix, 80) || 'ศศค. รพ.สุรินทร์';
    const footerNote = sanitizeNotificationText(params.customFooterNote, 200);
    const requestedGroupTarget = sanitizeNotificationText(params.lineGroupTargetId, 80);
    const validatedGroupTargetId = isValidLineTargetId(requestedGroupTarget)
      ? requestedGroupTarget
      : '';
    const requestedTelegramChat = sanitizeNotificationText(params.telegramChatId, 64);
    const validatedTelegramChatId = isValidTelegramChatId(requestedTelegramChat)
      ? requestedTelegramChat
      : '';

    const rawRequesterEmail = sanitizeNotificationText(params.requesterEmail, 120);
    const rawApproverEmails = sanitizeNotificationText(params.approverEmails, 400)
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean);

    const recipientEmailSet = new Set<string>();
    if (isValidNotificationEmail(rawRequesterEmail)) recipientEmailSet.add(rawRequesterEmail);
    for (const em of rawApproverEmails) {
      if (isValidNotificationEmail(em)) recipientEmailSet.add(em);
    }
    const recipientEmails = Array.from(recipientEmailSet).slice(0, 12);

    const sendEmail = params.sendEmail !== false;
    const sendLine = params.sendLine !== false;
    const sendTelegram = params.sendTelegram === true;

    let stageHeader = `แจ้งผลการพิจารณาคำขอจองห้อง (${decision})`;
    let stageDetailLabel = `สถานะคำขอจอง: ${decision}`;
    let mailtoSubject = `[${subjectPrefix}] ${decision}: ${title}`;

    if (notificationStage === 'request_day') {
      stageHeader = 'แจ้งเตือนคำขอจองห้องใหม่ (วันที่ขอจอง)';
      stageDetailLabel = `ระยะ: วันที่ขอจอง · สถานะ: ${decision}`;
      mailtoSubject = `[${subjectPrefix}] แจ้งเตือนวันที่ขอจองห้อง (${decision}): ${title}`;
    } else if (notificationStage === 'day_before') {
      stageHeader = `แจ้งเตือนล่วงหน้า 1 วันก่อนถึงวันจอง (ใช้งานพรุ่งนี้ ${focusDateThai})`;
      stageDetailLabel = `ระยะ: ก่อนถึงวันจอง 1 วัน (${focusDateThai})`;
      mailtoSubject = `[${subjectPrefix}] แจ้งเตือนล่วงหน้า 1 วัน (${focusDateThai}): ${title}`;
    } else if (notificationStage === 'booking_day') {
      stageHeader = `แจ้งเตือนการใช้งานห้องวันนี้ (วันที่จอง ${focusDateThai})`;
      stageDetailLabel = `ระยะ: ในวันที่จอง (${focusDateThai})`;
      mailtoSubject = `[${subjectPrefix}] แจ้งเตือนใช้งานห้องวันนี้ (${focusDateThai}): ${title}`;
    } else if (notificationStage === 'booking_cancelled') {
      stageHeader = 'แจ้งเตือนการยกเลิกการจองห้องประชุม (คืนช่วงเวลาว่างแล้ว)';
      stageDetailLabel = 'ระยะ: ยกเลิกการจองห้อง';
      mailtoSubject = `[${subjectPrefix}] ยกเลิกการจองห้อง: ${title}`;
    }

    const formattedLines = [
      `[${stageHeader}]`,
      `ระบบจองห้องเรียน/ห้องประชุม ${subjectPrefix}`,
      `ปลายทาง LINE กลุ่ม: ${lineGroupName}`,
      `สถานะ: ${decision}`,
      `หัวข้อ: ${title}`,
      `ห้อง: ${roomName}`,
      targetDateIso && notificationStage !== 'request_day' && notificationStage !== 'booking_cancelled'
        ? `รอบวันที่แจ้งเตือน: ${focusDateThai} (ช่วงจองทั้งหมด: ${dateSpan})`
        : `วันที่ใช้งาน: ${dateSpan}`,
      `ช่วงเวลา: ${timeSlot} [${durationLabel}]`,
      `เหตุผลในการจอง: ${bookingReason}`,
      `ผู้ขอจอง: ${bookedBy} (${attendeesCount} คน)`,
      ...(requesterLineId ? [`LINE ผู้ขอจอง: ${requesterLineId}`] : []),
      ...(validRequesterTelegram ? [`Telegram ผู้ขอจอง: ${validRequesterTelegram}`] : []),
      `${notificationStage === 'booking_cancelled' ? 'ผู้ยกเลิกรายการ' : 'ผู้ดำเนินการ'}: ${params.actorDisplayName}`,
      ...(note ? [`หมายเหตุ: ${note}`] : []),
      `รหัสอ้างอิง: ${bookingId}`,
      ...(footerNote ? [footerNote] : []),
    ];
    const formattedLineText = formattedLines.join('\n');

    let emailStatus: 'sent' | 'queued_relay' | 'unconfigured' | 'skipped' = sendEmail
      ? 'unconfigured'
      : 'skipped';
    let lineStatus: 'sent' | 'queued_relay' | 'unconfigured' | 'skipped' = sendLine
      ? 'unconfigured'
      : 'skipped';
    let telegramStatus: 'sent' | 'queued_relay' | 'unconfigured' | 'skipped' = sendTelegram
      ? 'unconfigured'
      : 'skipped';

    const safeGeneralWebhook = isSafeExternalWebhookUrl(
      params.webhookUrl || process.env.GOOGLE_APPS_SCRIPT_URL
    );
    const safeLineWebhook = isSafeExternalWebhookUrl(params.lineWebhookUrl);
    const safeTelegramWebhook = isSafeExternalWebhookUrl(params.telegramWebhookUrl);

    // 1. Direct Resend Email API if configured in server environment
    const resendKey = process.env.RESEND_API_KEY?.trim();
    const fromEmail = process.env.NOTIFICATION_FROM_EMAIL?.trim() || 'onboarding@resend.dev';
    if (sendEmail && resendKey && recipientEmails.length > 0) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);
        const resendRes = await fetch('https://api.resend.com/emails', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${resendKey}`,
          },
          body: JSON.stringify({
            from: fromEmail,
            to: recipientEmails,
            subject: mailtoSubject,
            text: formattedLineText,
          }),
          signal: controller.signal,
        });
        clearTimeout(timeout);
        if (resendRes.ok) {
          emailStatus = 'sent';
        }
      } catch {
        // Keep fallback relay path below
      }
    }

    // 2. Direct LINE Messaging API push to LINE Group ID (custom Group ID or server LINE_DEFAULT_TARGET_ID)
    const lineToken = process.env.LINE_CHANNEL_ACCESS_TOKEN?.trim();
    const envTargetId = process.env.LINE_DEFAULT_TARGET_ID?.trim() || '';
    const effectiveLineTargetId = validatedGroupTargetId || envTargetId;
    if (sendLine && lineToken && effectiveLineTargetId) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);
        const lineRes = await fetch('https://api.line.me/v2/bot/message/push', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${lineToken}`,
          },
          body: JSON.stringify({
            to: effectiveLineTargetId,
            messages: [{ type: 'text', text: formattedLineText.slice(0, 1900) }],
          }),
          signal: controller.signal,
        });
        clearTimeout(timeout);
        if (lineRes.ok) {
          lineStatus = 'sent';
        }
      } catch {
        // Keep webhook relay path below
      }
    }

    // 3. SSRF-checked LINE Group dedicated webhook relay
    if (sendLine && lineStatus !== 'sent' && safeLineWebhook) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);
        const hookRes = await fetch(safeLineWebhook, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            source: 'surin-mec-portal',
            channel: 'line_group',
            eventType: 'room_booking',
            notificationStage,
            targetDateIso: targetDateIso || undefined,
            lineGroupName,
            lineGroupTargetId: validatedGroupTargetId || undefined,
            decision,
            title: mailtoSubject,
            message: formattedLineText,
            requesterLineId: requesterLineId || undefined,
            sentAt: new Date().toISOString(),
          }),
          signal: controller.signal,
        });
        clearTimeout(timeout);
        if (hookRes.ok) {
          lineStatus = 'queued_relay';
        }
      } catch {
        // Ignore transient webhook failure
      }
    }

    // 3b. Direct Telegram Bot API sendMessage (requester chat and/or admin/group chat)
    const telegramBotToken = process.env.TELEGRAM_BOT_TOKEN?.trim() || '';
    const envTelegramChatId = process.env.TELEGRAM_DEFAULT_CHAT_ID?.trim() || '';
    const telegramTargetSet = new Set<string>();
    if (validRequesterTelegram) telegramTargetSet.add(validRequesterTelegram);
    if (validatedTelegramChatId) telegramTargetSet.add(validatedTelegramChatId);
    else if (envTelegramChatId) telegramTargetSet.add(envTelegramChatId);
    const telegramTargets = Array.from(telegramTargetSet).slice(0, 4);

    if (sendTelegram && telegramBotToken && telegramTargets.length > 0) {
      let anyTelegramSent = false;
      for (const chatId of telegramTargets) {
        try {
          const controller = new AbortController();
          const timeout = setTimeout(() => controller.abort(), 8000);
          const tgRes = await fetch(
            `https://api.telegram.org/bot${telegramBotToken}/sendMessage`,
            {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                chat_id: chatId,
                text: formattedLineText.slice(0, 3900),
                disable_web_page_preview: true,
              }),
              signal: controller.signal,
            }
          );
          clearTimeout(timeout);
          if (tgRes.ok) anyTelegramSent = true;
        } catch {
          // Fallback to webhook relay below
        }
      }
      if (anyTelegramSent) telegramStatus = 'sent';
    }

    // 3c. SSRF-checked Telegram dedicated webhook relay
    if (sendTelegram && telegramStatus !== 'sent' && safeTelegramWebhook) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);
        const tgHookRes = await fetch(safeTelegramWebhook, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            source: 'surin-mec-portal',
            channel: 'telegram',
            eventType: 'room_booking',
            notificationStage,
            targetDateIso: targetDateIso || undefined,
            telegramChatId: telegramTargets[0] || undefined,
            telegramChatIds: telegramTargets,
            requesterTelegramChatId: validRequesterTelegram || undefined,
            decision,
            title: mailtoSubject,
            message: formattedLineText,
            sentAt: new Date().toISOString(),
          }),
          signal: controller.signal,
        });
        clearTimeout(timeout);
        if (tgHookRes.ok) {
          telegramStatus = 'queued_relay';
        }
      } catch {
        // Ignore transient webhook failure
      }
    }

    // 4. SSRF-checked Google Apps Script / Unified Relay (supports MailApp + LINE Group + Telegram)
    if (
      safeGeneralWebhook &&
      ((sendEmail && emailStatus !== 'sent') ||
        (sendLine && lineStatus === 'unconfigured') ||
        (sendTelegram && telegramStatus === 'unconfigured'))
    ) {
      try {
        const controller = new AbortController();
        const timeout = setTimeout(() => controller.abort(), 8000);
        const relayRes = await fetch(safeGeneralWebhook, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            action: 'send_room_booking_notification',
            source: 'surin-mec-portal',
            eventType: 'room_booking',
            notificationStage,
            targetDateIso: targetDateIso || undefined,
            lineGroupName,
            lineGroupTargetId: validatedGroupTargetId || undefined,
            telegramChatId: telegramTargets[0] || undefined,
            telegramChatIds: telegramTargets,
            requesterTelegramChatId: validRequesterTelegram || undefined,
            bookingId,
            decision,
            title: mailtoSubject,
            message: formattedLineText,
            recipientEmails,
            requesterLineId: requesterLineId || undefined,
            sendEmail: sendEmail && emailStatus !== 'sent',
            sendLine: sendLine && lineStatus === 'unconfigured',
            sendTelegram: sendTelegram && telegramStatus === 'unconfigured',
            actor: params.actorDisplayName,
            sentAt: new Date().toISOString(),
          }),
          signal: controller.signal,
        });
        clearTimeout(timeout);
        if (relayRes.ok) {
          if (sendEmail && emailStatus !== 'sent' && recipientEmails.length > 0) {
            emailStatus = 'queued_relay';
          }
          if (sendLine && lineStatus === 'unconfigured') {
            lineStatus = 'queued_relay';
          }
          if (sendTelegram && telegramStatus === 'unconfigured') {
            telegramStatus = 'queued_relay';
          }
        }
      } catch {
        // Ignore transient relay error
      }
    }

    const nowIso = new Date().toISOString();
    const nowLabel = formatBangkokNowLabel();
    if (sendEmail) {
      notificationDeliveryStore = [
        {
          id: `deliv-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          bookingId,
          channel: 'email' as const,
          recipient:
            recipientEmails.length > 0 ? recipientEmails.join(', ') : 'ไม่ได้ระบุอีเมลผู้รับ',
          subject: mailtoSubject,
          message: formattedLineText,
          status: emailStatus === 'skipped' ? 'unconfigured' : emailStatus,
          timestampIso: nowIso,
          timestampLabel: nowLabel,
          actorName: params.actorDisplayName,
          detail: stageDetailLabel,
        },
        ...notificationDeliveryStore,
      ].slice(0, 200);
    }
    if (sendLine) {
      const lineRecipientLabel = effectiveLineTargetId
        ? `${lineGroupName} (${effectiveLineTargetId.slice(0, 6)}...)`
        : requesterLineId
          ? `${lineGroupName} · ${requesterLineId}`
          : lineGroupName;
      notificationDeliveryStore = [
        {
          id: `deliv-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          bookingId,
          channel: 'line' as const,
          recipient: lineRecipientLabel,
          subject: mailtoSubject,
          message: formattedLineText,
          status: lineStatus === 'skipped' ? 'unconfigured' : lineStatus,
          timestampIso: nowIso,
          timestampLabel: nowLabel,
          actorName: params.actorDisplayName,
          detail: stageDetailLabel,
        },
        ...notificationDeliveryStore,
      ].slice(0, 200);
    }

    if (sendTelegram) {
      notificationDeliveryStore = [
        {
          id: `deliv-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
          bookingId,
          channel: 'telegram' as const,
          recipient:
            telegramTargets.length > 0
              ? telegramTargets.join(', ')
              : 'ไม่ได้ระบุ Telegram Chat ID',
          subject: mailtoSubject,
          message: formattedLineText,
          status: telegramStatus === 'skipped' ? 'unconfigured' : telegramStatus,
          timestampIso: nowIso,
          timestampLabel: nowLabel,
          actorName: params.actorDisplayName,
          detail: stageDetailLabel,
        },
        ...notificationDeliveryStore,
      ].slice(0, 200);
    }

    appendServerAuditLog({
      actorName: params.actorDisplayName,
      actorUsername: params.actorUsername,
      actorRole: params.actorRole,
      category: 'admin_crud',
      action: `แจ้งเตือนจองห้อง (${notificationStage === 'day_before' ? 'ก่อนวันจอง 1 วัน' : notificationStage === 'booking_day' ? 'ในวันที่จอง' : notificationStage === 'request_day' ? 'วันที่ขอจอง' : notificationStage === 'booking_cancelled' ? 'ยกเลิกการจองห้อง' : decision})`,
      targetLabel: bookingId,
      detail: `Email: ${emailStatus}${recipientEmails.length > 0 ? ` (${recipientEmails.length} ผู้รับ)` : ''} · LINE กลุ่ม: ${lineStatus}${sendTelegram ? ` · Telegram: ${telegramStatus}` : ''}`,
    });
    if (!params.skipSave) {
      savePersistedDb();
    }

    const emailDesc =
      emailStatus === 'sent'
        ? 'ส่ง Email แล้ว'
        : emailStatus === 'queued_relay'
          ? 'ส่งต่อ Email Relay แล้ว'
          : emailStatus === 'skipped'
            ? 'งดส่ง Email'
            : 'เตรียมข้อความ Email สำรอง';
    const lineDesc =
      lineStatus === 'sent'
        ? 'ส่ง LINE กลุ่มแล้ว'
        : lineStatus === 'queued_relay'
          ? 'ส่งต่อ LINE กลุ่ม Relay แล้ว'
          : lineStatus === 'skipped'
            ? 'งดส่ง LINE กลุ่ม'
            : 'เตรียมข้อความ LINE กลุ่มสำรอง';
    const telegramDesc =
      telegramStatus === 'sent'
        ? 'ส่ง Telegram แล้ว'
        : telegramStatus === 'queued_relay'
          ? 'ส่งต่อ Telegram Relay แล้ว'
          : telegramStatus === 'skipped'
            ? 'งดส่ง Telegram'
            : 'เตรียมข้อความ Telegram สำรอง';

    return {
      ok: true,
      notificationStage,
      emailStatus,
      lineStatus,
      telegramStatus,
      summaryLabel: sendTelegram
        ? `${emailDesc} · ${lineDesc} · ${telegramDesc}`
        : `${emailDesc} · ${lineDesc}`,
      formattedLineText,
      mailtoSubject,
      mailtoBody: formattedLineText,
      recipientEmails,
    };
  }

  async function executeRoomBookingReminderSweep(options: {
    includeDayBefore?: boolean;
    includeBookingDay?: boolean;
    bookingsOverride?: Array<Record<string, unknown>>;
    approverEmails?: unknown;
    webhookUrl?: unknown;
    lineWebhookUrl?: unknown;
    lineGroupName?: unknown;
    lineGroupTargetId?: unknown;
    telegramChatId?: unknown;
    telegramWebhookUrl?: unknown;
    sendEmail?: boolean;
    sendLine?: boolean;
    sendTelegram?: boolean;
    actorDisplayName: string;
    actorUsername: string;
    actorRole: UserRole;
  }) {
    const todayBangkokIso = getServerBangkokTodayIso();
    const tomorrowBangkokIso = addServerDaysIso(todayBangkokIso, 1);

    const savedSettings =
      (portalStateStore.notificationSettings as Record<string, unknown> | undefined) ?? {};
    const roomsList = Array.isArray(portalStateStore.rooms)
      ? (portalStateStore.rooms as Array<Record<string, unknown>>)
      : [];

    const includeDayBefore =
      options.includeDayBefore !== undefined
        ? options.includeDayBefore
        : savedSettings.notifyDayBeforeBooking !== false;
    const includeBookingDay =
      options.includeBookingDay !== undefined
        ? options.includeBookingDay
        : savedSettings.notifyOnBookingDay !== false;

    const sendEmail =
      options.sendEmail !== undefined
        ? options.sendEmail
        : savedSettings.enableEmailNotifications !== false;
    const sendLine =
      options.sendLine !== undefined
        ? options.sendLine
        : savedSettings.lineNotifyEnabled !== false;
    const sendTelegram =
      options.sendTelegram !== undefined
        ? options.sendTelegram
        : savedSettings.telegramNotifyEnabled === true;

    const effectiveApproverEmails =
      options.approverEmails !== undefined ? options.approverEmails : savedSettings.approverEmails;
    const effectiveWebhookUrl =
      options.webhookUrl !== undefined
        ? options.webhookUrl
        : savedSettings.webhookEnabled
          ? savedSettings.webhookUrl
          : undefined;
    const effectiveLineWebhookUrl =
      options.lineWebhookUrl !== undefined ? options.lineWebhookUrl : savedSettings.lineWebhookUrl;
    const effectiveLineGroupName =
      options.lineGroupName !== undefined ? options.lineGroupName : savedSettings.lineGroupName;
    const effectiveLineGroupTargetId =
      options.lineGroupTargetId !== undefined
        ? options.lineGroupTargetId
        : savedSettings.lineGroupTargetId;
    const effectiveTelegramChatId =
      options.telegramChatId !== undefined
        ? options.telegramChatId
        : savedSettings.telegramChatId;
    const effectiveTelegramWebhookUrl =
      options.telegramWebhookUrl !== undefined
        ? options.telegramWebhookUrl
        : savedSettings.telegramWebhookUrl;

    const storedBookings = Array.isArray(portalStateStore.roomBookings)
      ? (portalStateStore.roomBookings as Array<Record<string, unknown>>)
      : [];

    // Merge optional authenticated snapshot with stored bookings by id without losing persisted reminder keys
    const workingById = new Map<string, Record<string, unknown>>();
    for (const sb of storedBookings) {
      if (typeof sb.id === 'string') workingById.set(sb.id, { ...sb });
    }
    if (Array.isArray(options.bookingsOverride)) {
      for (const ob of options.bookingsOverride) {
        if (typeof ob.id === 'string') {
          const prev = workingById.get(ob.id);
          const mergedKeys = Array.from(
            new Set([
              ...(Array.isArray(prev?.reminderSentKeys) ? (prev.reminderSentKeys as string[]) : []),
              ...(Array.isArray(ob.reminderSentKeys) ? (ob.reminderSentKeys as string[]) : []),
            ])
          );
          workingById.set(ob.id, {
            ...(prev ?? {}),
            ...ob,
            reminderSentKeys: mergedKeys,
          });
        }
      }
    }

    const workingBookings = Array.from(workingById.values());
    let checkedCount = 0;
    let sentCount = 0;
    const updatedBookings: Array<Record<string, unknown>> = [];
    const digestEntries: string[] = [];
    const allRecipientEmails = new Set<string>();

    for (const booking of workingBookings) {
      const status = typeof booking.status === 'string' ? booking.status : '';
      if (status !== 'ยืนยันการจอง' && status !== 'รออนุมัติ') continue;
      checkedCount += 1;

      const coveredDates = expandServerBookingDates(booking);
      const sentKeys = new Set(
        Array.isArray(booking.reminderSentKeys)
          ? (booking.reminderSentKeys as unknown[]).filter(
              (k): k is string => typeof k === 'string'
            )
          : []
      );
      const roomName =
        String(
          roomsList.find((r) => r.id === booking.roomId)?.name ??
            booking.roomId ??
            'ห้องประชุม ศศค.'
        ) || 'ห้องประชุม ศศค.';

      const stagesDue: Array<{ stage: 'day_before' | 'booking_day'; targetDateIso: string; dedupeKey: string }> = [];
      if (includeBookingDay && coveredDates.includes(todayBangkokIso)) {
        const key = `booking_day:${todayBangkokIso}`;
        if (!sentKeys.has(key)) {
          stagesDue.push({ stage: 'booking_day', targetDateIso: todayBangkokIso, dedupeKey: key });
        }
      }
      if (includeDayBefore && coveredDates.includes(tomorrowBangkokIso)) {
        const key = `day_before:${tomorrowBangkokIso}`;
        if (!sentKeys.has(key)) {
          stagesDue.push({ stage: 'day_before', targetDateIso: tomorrowBangkokIso, dedupeKey: key });
        }
      }

      if (stagesDue.length === 0) continue;

      for (const due of stagesDue) {
        const dispatchRes = await dispatchRoomBookingNotificationInternal({
          bookingId: booking.id,
          roomName,
          title: booking.title,
          dateSpan:
            coveredDates.length > 1
              ? `${formatServerThaiDateShort(coveredDates[0])} – ${formatServerThaiDateShort(
                  coveredDates[coveredDates.length - 1]
                )} (${coveredDates.length} วัน)`
              : formatServerThaiDateShort(coveredDates[0] ?? todayBangkokIso),
          timeSlot: booking.timeSlot,
          durationLabel: booking.recurrenceLabel || booking.durationMode || 'รายช่วงเวลา',
          purpose: booking.purpose,
          bookingReason: booking.bookingReason || booking.purpose,
          bookedBy: booking.bookedBy,
          attendeesCount: booking.attendeesCount,
          decision: status,
          notificationStage: due.stage,
          targetDateIso: due.targetDateIso,
          requesterEmail: booking.requesterEmail,
          requesterLineId: booking.requesterLineId,
          requesterTelegramChatId: booking.requesterTelegramChatId,
          approverEmails: effectiveApproverEmails,
          webhookUrl: effectiveWebhookUrl,
          lineWebhookUrl: effectiveLineWebhookUrl,
          lineGroupName: effectiveLineGroupName,
          lineGroupTargetId: effectiveLineGroupTargetId,
          telegramChatId: effectiveTelegramChatId,
          telegramWebhookUrl: effectiveTelegramWebhookUrl,
          sendEmail,
          sendLine,
          sendTelegram,
          actorDisplayName: options.actorDisplayName,
          actorUsername: options.actorUsername,
          actorRole: options.actorRole,
          skipSave: true,
        });

        sentKeys.add(due.dedupeKey);
        sentCount += 1;
        for (const em of dispatchRes.recipientEmails) {
          allRecipientEmails.add(em);
        }
        const stageTag =
          due.stage === 'booking_day'
            ? `ในวันที่จอง (${formatServerThaiDateShort(due.targetDateIso)})`
            : `ก่อนวันจอง 1 วัน (${formatServerThaiDateShort(due.targetDateIso)})`;
        booking.reminderSentKeys = Array.from(sentKeys).slice(-40);
        booking.lastReminderLabel = `${stageTag} · ${dispatchRes.summaryLabel}`;
        booking.notificationLog = booking.lastReminderLabel;
        digestEntries.push(
          `• [${stageTag}] ${String(booking.title || '')} — ${roomName} (${String(
            booking.timeSlot || ''
          )})`
        );
      }

      updatedBookings.push(booking);
    }

    if (sentCount > 0) {
      portalStateStore.roomBookings = workingBookings;
      savePersistedDb();
    }

    const digestSubject = `[ศศค. รพ.สุรินทร์] สรุปแจ้งเตือนห้องประชุม (${formatServerThaiDateShort(
      todayBangkokIso
    )}) จำนวน ${sentCount} รายการ`;
    const digestBody =
      digestEntries.length > 0
        ? [
            `สรุปการแจ้งเตือนจองห้องประชุม ศูนย์แพทยฯ รพ.สุรินทร์`,
            `กลุ่ม LINE: ${sanitizeNotificationText(effectiveLineGroupName, 120) || 'LINE กลุ่มประสานงานห้องประชุม ศศค.'}`,
            ...digestEntries,
          ].join('\n')
        : '';

    const summaryText =
      sentCount > 0
        ? `ส่งแจ้งเตือนล่วงหน้า 1 วัน / วันใช้งานจริงเรียบร้อย ${sentCount} รอบ (${updatedBookings.length} รายการจอง)`
        : 'ไม่มีรายการแจ้งเตือนล่วงหน้า 1 วัน หรือในวันที่จองที่ค้างส่งสำหรับวันนี้';

    return {
      ok: true,
      todayBangkokIso,
      checkedCount,
      sentCount,
      updatedBookings,
      summaryText,
      digestSubject,
      digestBody,
      recipientEmails: Array.from(allRecipientEmails),
    };
  }

  app.post('/api/notifications/room-booking-dispatch', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser;
    if (!actor) {
      res.status(401).json({ error: 'กรุณาเข้าสู่ระบบก่อนส่งการแจ้งเตือน' });
      return;
    }

    const body = (req.body ?? {}) as Record<string, unknown>;
    const result = await dispatchRoomBookingNotificationInternal({
      bookingId: body.bookingId,
      roomName: body.roomName,
      title: body.title,
      dateSpan: body.dateSpan,
      timeSlot: body.timeSlot,
      durationLabel: body.durationLabel,
      purpose: body.purpose,
      bookingReason: body.bookingReason,
      bookedBy: body.bookedBy,
      attendeesCount: body.attendeesCount,
      decision: body.decision,
      notificationStage: body.notificationStage,
      targetDateIso: body.targetDateIso,
      note: body.note,
      requesterEmail: body.requesterEmail,
      requesterLineId: body.requesterLineId,
      requesterTelegramChatId: body.requesterTelegramChatId,
      approverEmails: body.approverEmails,
      webhookUrl: body.webhookUrl,
      lineWebhookUrl: body.lineWebhookUrl,
      lineGroupName: body.lineGroupName,
      lineGroupTargetId: body.lineGroupTargetId,
      telegramChatId: body.telegramChatId,
      telegramWebhookUrl: body.telegramWebhookUrl,
      sendEmail: body.sendEmail,
      sendLine: body.sendLine,
      sendTelegram: body.sendTelegram,
      customHeaderPrefix: body.customHeaderPrefix,
      customFooterNote: body.customFooterNote,
      actorDisplayName: actor.displayName,
      actorUsername: actor.username,
      actorRole: actor.role,
    });
    res.json(result);
  });

  app.get('/api/notifications/channel-status', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser;
    if (!actor || (actor.role !== 'admin' && actor.role !== 'course_officer')) {
      res.status(403).json({ error: 'สงวนสิทธิ์เฉพาะแอดมินหรือนักวิชาการประจำรายวิชา' });
      return;
    }
    res.json({
      hasResendApiKey: Boolean(process.env.RESEND_API_KEY?.trim()),
      hasNotificationFromEmail: Boolean(process.env.NOTIFICATION_FROM_EMAIL?.trim()),
      hasLineChannelAccessToken: Boolean(process.env.LINE_CHANNEL_ACCESS_TOKEN?.trim()),
      hasLineDefaultTargetId: Boolean(process.env.LINE_DEFAULT_TARGET_ID?.trim()),
      hasTelegramBotToken: Boolean(process.env.TELEGRAM_BOT_TOKEN?.trim()),
      hasTelegramDefaultChatId: Boolean(process.env.TELEGRAM_DEFAULT_CHAT_ID?.trim()),
      hasDefaultAppsScriptUrl: Boolean(process.env.GOOGLE_APPS_SCRIPT_URL?.trim()),
    });
  });

  app.post('/api/notifications/test-room-booking', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser;
    if (!actor || (actor.role !== 'admin' && actor.role !== 'course_officer')) {
      res.status(403).json({ error: 'สงวนสิทธิ์เฉพาะแอดมินหรือนักวิชาการประจำรายวิชา' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const stageRaw = typeof body.notificationStage === 'string' ? body.notificationStage : 'approval_decision';
    const stage: RoomBookingStage =
      stageRaw === 'request_day' || stageRaw === 'booking_cancelled' || stageRaw === 'approval_decision'
        ? stageRaw
        : 'approval_decision';
    const decision =
      stage === 'request_day'
        ? 'รออนุมัติ'
        : stage === 'booking_cancelled'
          ? 'ยกเลิกแล้ว'
          : 'ยืนยันการจอง';

    const result = await dispatchRoomBookingNotificationInternal({
      bookingId: `test-${Date.now()}`,
      roomName: 'ห้องประชุมสุรินทรภักดี (ทดสอบระบบแจ้งเตือน)',
      title: 'ทดสอบระบบแจ้งเตือนจองห้องประชุมอัตโนมัติ',
      dateSpan: formatServerThaiDateShort(getServerBangkokTodayIso()),
      timeSlot: '09:00–12:00 น.',
      durationLabel: 'ทดสอบการเชื่อมต่อ',
      purpose: 'ประชุมวิชาการ / Journal Club',
      bookingReason: 'ทดสอบการส่งแจ้งเตือนเข้า LINE กลุ่ม และ Email โดยแอดมิน',
      bookedBy: actor.displayName,
      attendeesCount: 12,
      decision,
      notificationStage: stage,
      note: 'ข้อความนี้ส่งจากปุ่มทดสอบในศูนย์จัดการแอดมิน',
      approverEmails: body.approverEmails,
      webhookUrl: body.webhookUrl,
      lineWebhookUrl: body.lineWebhookUrl,
      lineGroupName: body.lineGroupName,
      lineGroupTargetId: body.lineGroupTargetId,
      telegramChatId: body.telegramChatId,
      telegramWebhookUrl: body.telegramWebhookUrl,
      sendEmail: body.sendEmail,
      sendLine: body.sendLine,
      sendTelegram: body.sendTelegram,
      customHeaderPrefix: body.customHeaderPrefix,
      customFooterNote: body.customFooterNote,
      actorDisplayName: actor.displayName,
      actorUsername: actor.username,
      actorRole: actor.role,
    });
    res.json(result);
  });

  app.post('/api/notifications/room-booking-reminders/run', requireAuth, async (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser;
    if (!actor) {
      res.status(401).json({ error: 'กรุณาเข้าสู่ระบบก่อนตรวจสอบการแจ้งเตือน' });
      return;
    }
    if (actor.role === 'student') {
      res.status(403).json({ error: 'สงวนสิทธิ์การส่งแจ้งเตือนกลุ่มทั้งหมดเฉพาะอาจารย์ นักวิชาการ หรือแอดมิน' });
      return;
    }
    const body = (req.body ?? {}) as Record<string, unknown>;
    const sweepResult = await executeRoomBookingReminderSweep({
      includeDayBefore: typeof body.includeDayBefore === 'boolean' ? body.includeDayBefore : undefined,
      includeBookingDay: typeof body.includeBookingDay === 'boolean' ? body.includeBookingDay : undefined,
      bookingsOverride: Array.isArray(body.bookingsSnapshot)
        ? (body.bookingsSnapshot as Array<Record<string, unknown>>).slice(0, 200)
        : undefined,
      approverEmails: body.approverEmails,
      webhookUrl: body.webhookUrl,
      lineWebhookUrl: body.lineWebhookUrl,
      lineGroupName: body.lineGroupName,
      lineGroupTargetId: body.lineGroupTargetId,
      telegramChatId: body.telegramChatId,
      telegramWebhookUrl: body.telegramWebhookUrl,
      sendEmail: typeof body.sendEmail === 'boolean' ? body.sendEmail : undefined,
      sendLine: typeof body.sendLine === 'boolean' ? body.sendLine : undefined,
      sendTelegram: typeof body.sendTelegram === 'boolean' ? body.sendTelegram : undefined,
      actorDisplayName: actor.displayName,
      actorUsername: actor.username,
      actorRole: actor.role,
    });
    res.json(sweepResult);
  });

  app.get('/api/notifications/deliveries', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser;
    if (!actor || actor.role === 'student') {
      res.status(403).json({ error: 'สงวนสิทธิ์เฉพาะอาจารย์ นักวิชาการ หรือแอดมิน' });
      return;
    }
    res.json({ deliveries: notificationDeliveryStore.slice(0, 120) });
  });

  app.get('/api/portal/snapshots', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser;
    if (!actor || actor.role !== 'admin') {
      res.status(403).json({ error: 'สงวนสิทธิ์เฉพาะแอดมิน (ระดับ 3B)' });
      return;
    }
    res.json({
      snapshots: portalSnapshotStore.map((snap) => ({
        id: snap.id,
        createdAtIso: snap.createdAtIso,
        createdAtLabel: snap.createdAtLabel,
        createdBy: snap.createdBy,
        reason: snap.reason,
        keyCount: snap.keyCount,
        sizeKb: snap.sizeKb,
      })),
    });
  });

  app.post('/api/portal/snapshots', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser;
    if (!actor || actor.role !== 'admin') {
      res.status(403).json({ error: 'สงวนสิทธิ์เฉพาะแอดมิน (ระดับ 3B)' });
      return;
    }
    const body = req.body as { reason?: unknown };
    const reason =
      typeof body.reason === 'string' && body.reason.trim()
        ? body.reason.trim().slice(0, 140)
        : 'สำรองข้อมูลระบบตามคำสั่งแอดมิน';
    const cleanState: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(portalStateStore)) {
      if (!k.startsWith('__')) {
        cleanState[k] = v;
      }
    }
    const serialized = JSON.stringify(cleanState);
    const snap: ServerPortalSnapshot = {
      id: `snap-${Date.now()}-${crypto.randomBytes(2).toString('hex')}`,
      createdAtIso: new Date().toISOString(),
      createdAtLabel: formatBangkokNowLabel(),
      createdBy: actor.displayName,
      reason,
      keyCount: Object.keys(cleanState).length,
      sizeKb: Math.max(1, Math.round(Buffer.byteLength(serialized, 'utf8') / 1024)),
      state: JSON.parse(serialized) as Record<string, unknown>,
    };
    portalSnapshotStore = [snap, ...portalSnapshotStore].slice(0, 12);
    appendServerAuditLog({
      actorName: actor.displayName,
      actorUsername: actor.username,
      actorRole: actor.role,
      category: 'admin_crud',
      action: 'สร้างจุดสำรองข้อมูล (Snapshot)',
      targetLabel: snap.id,
      detail: `${snap.reason} (${snap.keyCount} หมวด · ${snap.sizeKb} KB)`,
    });
    savePersistedDb();
    res.status(201).json({
      snapshot: {
        id: snap.id,
        createdAtIso: snap.createdAtIso,
        createdAtLabel: snap.createdAtLabel,
        createdBy: snap.createdBy,
        reason: snap.reason,
        keyCount: snap.keyCount,
        sizeKb: snap.sizeKb,
      },
    });
  });

  app.post('/api/portal/snapshots/:id/restore', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser;
    if (!actor || actor.role !== 'admin') {
      res.status(403).json({ error: 'สงวนสิทธิ์เฉพาะแอดมิน (ระดับ 3B)' });
      return;
    }
    const id = String(req.params.id || '').trim();
    const match = portalSnapshotStore.find((s) => s.id === id);
    if (!match) {
      res.status(404).json({ error: 'ไม่พบจุดสำรองข้อมูล (Snapshot) ที่เลือก' });
      return;
    }
    portalStateStore = {
      ...(JSON.parse(JSON.stringify(match.state)) as Record<string, unknown>),
    };
    portalUpdatedAt = new Date().toISOString();
    portalUpdatedBy = actor.displayName;
    appendServerAuditLog({
      actorName: actor.displayName,
      actorUsername: actor.username,
      actorRole: actor.role,
      category: 'admin_crud',
      action: 'กู้คืนข้อมูลจาก Snapshot',
      targetLabel: match.id,
      detail: `กู้คืนสถานะจาก ${match.createdAtLabel} (${match.reason})`,
    });
    savePersistedDb();
    res.json({
      ok: true,
      state: portalStateStore,
      updatedAt: portalUpdatedAt,
      restoredFrom: match.createdAtLabel,
    });
  });

  app.post('/api/documents/issue', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser;
    if (!actor) {
      res.status(401).json({ error: 'กรุณาเข้าสู่ระบบก่อนออกเอกสารรับรอง' });
      return;
    }
    const body = req.body as {
      studentId?: unknown;
      studentName?: unknown;
      yearLevel?: unknown;
      approvedLogbookCount?: unknown;
      gpaLabel?: unknown;
      quotaPercent?: unknown;
    };
    const studentId =
      typeof body.studentId === 'string' && body.studentId.trim()
        ? body.studentId.trim().slice(0, 32)
        : actor.studentId || actor.username;
    const studentName =
      typeof body.studentName === 'string' && body.studentName.trim()
        ? body.studentName.trim().slice(0, 120)
        : actor.displayName;
    const yearLevel =
      body.yearLevel === '4' || body.yearLevel === '5' || body.yearLevel === '6'
        ? body.yearLevel
        : '6';
    const approvedLogbookCount = Math.max(0, Math.min(5000, Number(body.approvedLogbookCount) || 0));
    const gpaLabel =
      typeof body.gpaLabel === 'string' && body.gpaLabel.trim()
        ? body.gpaLabel.trim().slice(0, 16)
        : '-';
    const quotaPercent = Math.max(0, Math.min(100, Number(body.quotaPercent) || 0));

    const issuedAtIso = new Date().toISOString();
    const issuedAtLabel = formatBangkokNowLabel();
    const rawSig = crypto
      .createHmac('sha256', SESSION_SECRET)
      .update(`${studentId}|${studentName}|${approvedLogbookCount}|${gpaLabel}|${issuedAtIso}`)
      .digest('hex')
      .slice(0, 8)
      .toUpperCase();
    const code = `MEC-SRN-${studentId.replace(/[^a-zA-Z0-9]/g, '').slice(-6) || 'PORTAL'}-${rawSig}`;
    const record: ServerVerifiedDocument = {
      code,
      studentId,
      studentName,
      yearLevel,
      issuedBy: actor.displayName,
      issuedAtLabel,
      issuedAtIso,
      approvedLogbookCount,
      gpaLabel,
      quotaPercent,
      checksum: rawSig,
    };
    verifiedDocStore = [record, ...verifiedDocStore.filter((d) => d.code !== code)].slice(0, 300);
    appendServerAuditLog({
      actorName: actor.displayName,
      actorUsername: actor.username,
      actorRole: actor.role,
      category: 'admin_crud',
      action: 'ออกเอกสารรับรอง e-Portfolio พร้อม QR Verify',
      targetLabel: code,
      detail: `${studentId} ${studentName} (อนุมัติ ${approvedLogbookCount} เคส · เฉลี่ย ${gpaLabel})`,
    });
    savePersistedDb();
    res.status(201).json({ document: record });
  });

  app.get('/api/documents/verify/:code', (req: Request, res: Response) => {
    const code = String(req.params.code || '').trim().toUpperCase().slice(0, 64);
    if (!code) {
      res.status(400).json({ verified: false, error: 'กรุณาระบุรหัสอ้างอิงเอกสาร' });
      return;
    }
    const found = verifiedDocStore.find((d) => d.code.toUpperCase() === code);
    if (!found) {
      res.status(404).json({
        verified: false,
        code,
        error: 'ไม่พบรหัสเอกสารรับรองนี้ในทะเบียนกลาง ศศค. รพ.สุรินทร์',
      });
      return;
    }
    const maskedId =
      found.studentId.length > 4
        ? `${found.studentId.slice(0, 3)}***${found.studentId.slice(-2)}`
        : found.studentId;
    res.json({
      verified: true,
      document: {
        code: found.code,
        maskedStudentId: maskedId,
        studentName: found.studentName,
        yearLevel: found.yearLevel,
        issuedBy: found.issuedBy,
        issuedAtLabel: found.issuedAtLabel,
        approvedLogbookCount: found.approvedLogbookCount,
        gpaLabel: found.gpaLabel,
        quotaPercent: found.quotaPercent,
        checksum: found.checksum,
      },
    });
  });

  app.post('/api/portal/upload-promo-video', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const actor = req.authUser;
    if (!actor || actor.role !== 'admin') {
      res.status(403).json({ error: 'จำกัดสิทธิ์เฉพาะบัญชีแอดมินในการอัปโหลดวิดีโอประชาสัมพันธ์' });
      return;
    }
    const body = req.body as { dataBase64?: unknown; filename?: unknown };
    if (typeof body.dataBase64 !== 'string' || !body.dataBase64.trim()) {
      res.status(400).json({ error: 'ไม่พบข้อมูลไฟล์วิดีโอสำหรับอัปโหลด' });
      return;
    }

    const base64Clean = body.dataBase64.replace(/^data:video\/[a-zA-Z0-9.+-]+;base64,/i, '').trim();
    const videoBuf = Buffer.from(base64Clean, 'base64');
    if (videoBuf.length === 0 || videoBuf.length > 15 * 1024 * 1024) {
      res.status(400).json({ error: 'ขนาดไฟล์วิดีโอต้องอยู่ระหว่าง 1 ไบต์ ถึง 15 MB' });
      return;
    }

    const detected = detectValidVideoMagic(videoBuf);
    if (!detected) {
      res.status(400).json({ error: 'รูปแบบไฟล์ไม่ใช่วิดีโอ MP4 หรือ WebM ที่ถูกต้อง' });
      return;
    }

    fs.mkdirSync(UPLOAD_DIR, { recursive: true });
    const safeFilename = `promo-${Date.now()}-${crypto.randomBytes(6).toString('hex')}.${detected.ext}`;
    const targetPath = path.resolve(UPLOAD_DIR, safeFilename);
    if (!targetPath.startsWith(UPLOAD_DIR + path.sep)) {
      res.status(400).json({ error: 'เส้นทางจัดเก็บไฟล์ไม่ถูกต้อง' });
      return;
    }

    fs.writeFileSync(targetPath, videoBuf, { mode: 0o644 });
    appendServerAuditLog({
      category: 'admin_crud',
      action: 'อัปโหลดวิดีโอประชาสัมพันธ์ (Popup หน้าแรก)',
      targetLabel: safeFilename,
      detail: `ขนาด ${(videoBuf.length / (1024 * 1024)).toFixed(2)} MB (${detected.mime})`,
      actorName: actor.displayName,
      actorUsername: actor.username,
      actorRole: actor.role,
    });
    savePersistedDb();

    res.json({
      ok: true,
      url: `/uploads/${safeFilename}`,
      mimeType: detected.mime,
      sizeBytes: videoBuf.length,
    });
  });

  app.get('/uploads/:filename', (req: Request, res: Response) => {
    const filename = String(req.params.filename || '');
    if (!/^promo-[a-zA-Z0-9_-]+\.(mp4|webm)$/.test(filename)) {
      res.status(404).end();
      return;
    }
    const resolvedPath = path.resolve(UPLOAD_DIR, filename);
    if (!resolvedPath.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(resolvedPath)) {
      res.status(404).end();
      return;
    }

    const stat = fs.statSync(resolvedPath);
    const total = stat.size;
    const contentType = filename.endsWith('.webm') ? 'video/webm' : 'video/mp4';
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Accept-Ranges', 'bytes');
    res.setHeader('Cache-Control', 'public, max-age=86400');

    const range = req.headers.range;
    if (range) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(range);
      if (match) {
        const start = match[1] ? Number(match[1]) : 0;
        const end = match[2] ? Math.min(Number(match[2]), total - 1) : total - 1;
        if (Number.isFinite(start) && Number.isFinite(end) && start <= end && end < total) {
          res.status(206);
          res.setHeader('Content-Range', `bytes ${start}-${end}/${total}`);
          res.setHeader('Content-Length', String(end - start + 1));
          res.setHeader('Content-Type', contentType);
          fs.createReadStream(resolvedPath, { start, end }).pipe(res);
          return;
        }
      }
    }

    res.setHeader('Content-Length', String(total));
    res.setHeader('Content-Type', contentType);
    fs.createReadStream(resolvedPath).pipe(res);
  });

  const httpServer = http.createServer(app);

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });

    if (process.env.DISABLE_HMR === 'true') {
      app.get('/@vite/client', async (_req: Request, res: Response, next: NextFunction) => {
        try {
          const transformed = await vite.transformRequest('/@vite/client');
          if (!transformed) {
            next();
            return;
          }
          const patched = transformed.code.replace(
            'transport.connect(createHMRHandler(handleMessage));',
            '/* HMR disabled: skip WebSocket connection */'
          );
          res
            .status(200)
            .set({ 'Content-Type': 'application/javascript; charset=utf-8' })
            .end(patched);
        } catch (err) {
          next(err);
        }
      });
    }

    app.use(vite.middlewares);

    app.use('*', async (req: Request, res: Response, next: NextFunction) => {
      if (req.originalUrl.startsWith('/api/')) {
        next();
        return;
      }
      try {
        const indexPath = path.resolve(__dirname, 'index.html');
        let template = fs.readFileSync(indexPath, 'utf-8');
        template = await vite.transformIndexHtml(req.originalUrl, template);
        res.status(200).set({ 'Content-Type': 'text/html' }).end(template);
      } catch (err) {
        next(err);
      }
    });
  }

  const runBackgroundReminderJob = () => {
    void executeRoomBookingReminderSweep({
      actorDisplayName: 'ระบบแจ้งเตือนอัตโนมัติ ศศค.',
      actorUsername: 'system.scheduler',
      actorRole: 'admin',
    }).catch(() => {
      // Non-fatal background sweep failure
    });
  };
  setTimeout(runBackgroundReminderJob, 8000);
  setInterval(runBackgroundReminderJob, 15 * 60 * 1000);

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Surin MEC portal listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
