import { IMAGE_ASSETS } from '../data/initialMedicalData';
import { PortalTemplateId, SiteBrandingConfig } from '../types/medicalSchool';
import { sanitizeAvatarUrlInput, sanitizeFaviconUrlInput } from './imageUtils';

export interface PortalTemplateMeta {
  id: PortalTemplateId;
  nameTh: string;
  nameEn: string;
  description: string;
  badgeHint: string;
  themeColor: string;
  primaryHex: string;
  accentHex: string;
  canvasHex: string;
}

export const PORTAL_TEMPLATE_CATALOG: PortalTemplateMeta[] = [
  {
    id: 'moph_jade_luxe',
    nameTh: 'เขียวหยก · ขาว · ทอง สาธารณสุขไทย (หรูหรา วิบวับ)',
    nameEn: 'MOPH Jade, White & Gold Luxe',
    description:
      'เทมเพลตอัตลักษณ์สาธารณสุขไทย ผสานสีเขียวหยกจักรพรรดิ พื้นขาวบริสุทธิ์มันวาว และเส้นขอบทองแชมเปญหรูหรามีมิติแสงเงา',
    badgeHint: 'แนะนำ · โทนสาธารณสุขไทย',
    themeColor: '#032C22',
    primaryHex: '#006B52',
    accentHex: '#E5BE53',
    canvasHex: '#F6FAF8',
  },
  {
    id: 'royal_sapphire_luxe',
    nameTh: 'รอยัล แซฟไฟร์ & แชมเปญโกลด์ (หรูหรา วิบวับ)',
    nameEn: 'Royal Sapphire & Champagne Luxe',
    description:
      'เทมเพลตโทนน้ำเงินไพลินผสานพื้นผิวกระจกมันวาว แสงสะท้อนขอบทองแชมเปญ และมิติเงาลึกหรูหรา',
    badgeHint: 'พรีเมียม · น้ำเงินทอง',
    themeColor: '#04122B',
    primaryHex: '#0A2558',
    accentHex: '#E5C158',
    canvasHex: '#EEF4FC',
  },
  {
    id: 'royal_navy',
    nameTh: 'รอยัลเนวีคลินิก',
    nameEn: 'Royal Navy & Ice Cyan',
    description: 'โทนน้ำเงินกรมท่าและฟ้าคริสตัล มาตรฐานสถาบันแพทยศาสตร์ชั้นนำ',
    badgeHint: 'มาตรฐาน ศศค.',
    themeColor: '#04183B',
    primaryHex: '#08347A',
    accentHex: '#38BDF8',
    canvasHex: '#ECF4FF',
  },
  {
    id: 'clinical_emerald',
    nameTh: 'มรกตสาธารณสุขคลินิก',
    nameEn: 'Clinical Emerald & Teal',
    description: 'โทนเขียวมรกตสะอาดตา อ่านสบาย ให้ความรู้สึกอบอุ่นและน่าเชื่อถือแบบโรงพยาบาล',
    badgeHint: 'สบายตา · สาธารณสุข',
    themeColor: '#042F2E',
    primaryHex: '#0F766E',
    accentHex: '#2DD4BF',
    canvasHex: '#ECFEFB',
  },
  {
    id: 'academic_crimson',
    nameTh: 'เลือดหมูสถาบันแพทย์',
    nameEn: 'Academic Burgundy & Gold',
    description: 'โทนแดงเลือดหมูขลิบทอง สง่างามแบบมหาวิทยาลัยแพทย์และพิธีการทางการ',
    badgeHint: 'ทางการ · พิธีการวิชาการ',
    themeColor: '#3B0A16',
    primaryHex: '#881337',
    accentHex: '#FBBF24',
    canvasHex: '#FFF5F7',
  },
  {
    id: 'warm_editorial',
    nameTh: 'งาช้างและกราไฟต์วิชาการ',
    nameEn: 'Editorial Warm Ivory & Slate',
    description: 'โทนกระดาษงาช้างนวลตาตัดหัวข้อน้ำเงินเข้ม ลดแสงสะท้อนเวลาตรวจงานนาน',
    badgeHint: 'ถนอมสายตา · วารสารวิชาการ',
    themeColor: '#1E293B',
    primaryHex: '#0F2A4A',
    accentHex: '#D97706',
    canvasHex: '#FBF8F3',
  },
  {
    id: 'slate_modern',
    nameTh: 'อินดิโกโมเดิร์นดิจิทัล',
    nameEn: 'Modern Indigo & Violet',
    description: 'โทนครามเข้มร่วมสมัย เหมาะกับศูนย์นวัตกรรมการศึกษาและห้องสมุดดิจิทัล',
    badgeHint: 'ทันสมัย · ดิจิทัลแคมปัส',
    themeColor: '#1E1B4B',
    primaryHex: '#3730A3',
    accentHex: '#38BDF8',
    canvasHex: '#F1F5FF',
  },
];

export const DEFAULT_SITE_BRANDING: SiteBrandingConfig = {
  templateId: 'moph_jade_luxe',
  siteName: 'ศูนย์แพทยศาสตรศึกษาชั้นคลินิก โรงพยาบาลสุรินทร์',
  siteShortName: 'ศศค. โรงพยาบาลสุรินทร์',
  siteSubtitle: 'โครงการผลิตแพทย์เพิ่มเพื่อชาวชนบท (CPIRD) · โรงพยาบาลสุรินทร์',
  footerAddress:
    'เลขที่ 68 ถนนหลักเมือง ตำบลในเมือง อำเภอเมืองสุรินทร์ จังหวัดสุรินทร์ 32000 · โทรศัพท์ 044-511-006',
  logoUrl: IMAGE_ASSETS.agencyLogo,
  faviconUrl: IMAGE_ASSETS.agencyFavicon,
};

export function isValidPortalTemplateId(raw: unknown): raw is PortalTemplateId {
  return (
    raw === 'moph_jade_luxe' ||
    raw === 'royal_sapphire_luxe' ||
    raw === 'royal_navy' ||
    raw === 'clinical_emerald' ||
    raw === 'academic_crimson' ||
    raw === 'warm_editorial' ||
    raw === 'slate_modern'
  );
}

export function getPortalTemplateMeta(templateId: PortalTemplateId): PortalTemplateMeta {
  return (
    PORTAL_TEMPLATE_CATALOG.find((t) => t.id === templateId) ?? PORTAL_TEMPLATE_CATALOG[0]
  );
}

export function sanitizeSiteBrandingConfig(raw: unknown): SiteBrandingConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SITE_BRANDING };
  }
  const src = raw as Partial<SiteBrandingConfig>;
  const templateId = isValidPortalTemplateId(src.templateId)
    ? src.templateId
    : DEFAULT_SITE_BRANDING.templateId;

  const normalizeAbbr = (text: string) => text.replace(/ศพค/g, 'ศศค');

  const siteName =
    typeof src.siteName === 'string' && src.siteName.trim()
      ? normalizeAbbr(src.siteName.trim()).slice(0, 140)
      : DEFAULT_SITE_BRANDING.siteName;

  const siteShortName =
    typeof src.siteShortName === 'string' && src.siteShortName.trim()
      ? normalizeAbbr(src.siteShortName.trim()).slice(0, 64)
      : DEFAULT_SITE_BRANDING.siteShortName;

  const siteSubtitle =
    typeof src.siteSubtitle === 'string' && src.siteSubtitle.trim()
      ? normalizeAbbr(src.siteSubtitle.trim()).slice(0, 160)
      : DEFAULT_SITE_BRANDING.siteSubtitle;

  const footerAddress =
    typeof src.footerAddress === 'string' && src.footerAddress.trim()
      ? normalizeAbbr(src.footerAddress.trim()).slice(0, 220)
      : DEFAULT_SITE_BRANDING.footerAddress;

  const rawLogo = typeof src.logoUrl === 'string' ? src.logoUrl.trim() : '';
  const isLegacyRemoteLogo = rawLogo.includes('postimg.cc/DzpRR1vB');
  const logoUrl = isLegacyRemoteLogo
    ? DEFAULT_SITE_BRANDING.logoUrl
    : (sanitizeAvatarUrlInput(rawLogo || undefined) ?? DEFAULT_SITE_BRANDING.logoUrl);

  const rawFavicon = typeof src.faviconUrl === 'string' ? src.faviconUrl.trim() : '';
  const isLegacyFavicon =
    rawFavicon.includes('postimg.cc/DzpRR1vB') ||
    rawFavicon.endsWith('icon.svg') ||
    rawFavicon.endsWith('pwa-192x192.png');
  const faviconUrl = isLegacyFavicon
    ? DEFAULT_SITE_BRANDING.faviconUrl
    : (sanitizeFaviconUrlInput(rawFavicon || undefined) ?? DEFAULT_SITE_BRANDING.faviconUrl);

  return {
    templateId,
    siteName,
    siteShortName,
    siteSubtitle,
    footerAddress,
    logoUrl,
    faviconUrl,
  };
}

function upsertHeadMeta(
  selector: string,
  attrName: 'name' | 'property',
  attrValue: string,
  content: string
): void {
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attrName, attrValue);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertHeadLink(
  relValue: string,
  href: string,
  options?: { type?: string; sizes?: string }
): void {
  const existing = Array.from(
    document.head.querySelectorAll<HTMLLinkElement>(`link[rel="${relValue}"]`)
  );
  const el = existing[0] ?? document.createElement('link');
  el.rel = relValue;
  if (options?.type) {
    el.type = options.type;
  } else {
    el.removeAttribute('type');
  }
  if (options?.sizes) {
    el.sizes = options.sizes;
  }
  el.href = href;
  if (!el.parentNode) {
    document.head.appendChild(el);
  }
  for (let i = 1; i < existing.length; i += 1) {
    existing[i]?.remove();
  }
}

export function applySiteBrandingToDocument(branding: SiteBrandingConfig): void {
  if (typeof document === 'undefined') return;
  const safe = sanitizeSiteBrandingConfig(branding);
  const meta = getPortalTemplateMeta(safe.templateId);

  // 1. Apply active template on <html> so CSS token variables propagate across entire portal
  document.documentElement.dataset.portalTemplate = safe.templateId;

  // 2. Apply Browser <title> & PWA/OG metadata
  document.title = safe.siteName;
  upsertHeadMeta(
    'meta[name="apple-mobile-web-app-title"]',
    'name',
    'apple-mobile-web-app-title',
    safe.siteShortName
  );
  upsertHeadMeta('meta[property="og:site_name"]', 'property', 'og:site_name', safe.siteName);
  upsertHeadMeta('meta[property="og:title"]', 'property', 'og:title', safe.siteName);
  upsertHeadMeta('meta[property="og:description"]', 'property', 'og:description', safe.siteSubtitle);
  upsertHeadMeta('meta[name="twitter:title"]', 'name', 'twitter:title', safe.siteName);
  upsertHeadMeta('meta[name="twitter:description"]', 'name', 'twitter:description', safe.siteSubtitle);
  upsertHeadMeta('meta[name="theme-color"]', 'name', 'theme-color', meta.themeColor);
  const resolvedOgImage =
    safe.logoUrl && safe.logoUrl !== DEFAULT_SITE_BRANDING.logoUrl
      ? safe.logoUrl
      : IMAGE_ASSETS.heroSurinMec;
  upsertHeadMeta('meta[property="og:image"]', 'property', 'og:image', resolvedOgImage);
  upsertHeadMeta('meta[name="twitter:image"]', 'name', 'twitter:image', resolvedOgImage);

  // 3. Apply Browser Favicon (icon, shortcut icon, apple-touch-icon)
  const href = safe.faviconUrl || DEFAULT_SITE_BRANDING.faviconUrl;
  const isDataPng = href.startsWith('data:image/png');
  const isDataWebp = href.startsWith('data:image/webp');
  const isIco = href.endsWith('.ico') || href.startsWith('data:image/x-icon');
  const mimeType = isDataPng
    ? 'image/png'
    : isDataWebp
      ? 'image/webp'
      : isIco
        ? 'image/x-icon'
        : 'image/png';

  upsertHeadLink('icon', href, { type: mimeType });
  upsertHeadLink('shortcut icon', href, { type: mimeType });
  upsertHeadLink('apple-touch-icon', href, { sizes: '180x180' });

  // Remove fallback alternate SVG icon when favicon is overridden so browser immediately switches tab icon
  const altLinks = document.head.querySelectorAll('link[rel="alternate icon"]');
  altLinks.forEach((node) => node.remove());
}
