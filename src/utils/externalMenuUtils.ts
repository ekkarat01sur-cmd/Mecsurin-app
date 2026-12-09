import {
  CustomExternalIconKey,
  CustomExternalPage,
  CustomExternalPageDisplayMode,
  CustomMenuPlacement,
  CustomNavMenuItem,
} from '../types/medicalSchool';

const VALID_PLACEMENTS = new Set<CustomMenuPlacement>(['header', 'submenu', 'hub', 'footer']);
const VALID_DISPLAY_MODES = new Set<CustomExternalPageDisplayMode>([
  'embed_iframe',
  'embed_media',
  'portal_card',
]);
const VALID_ICONS = new Set<CustomExternalIconKey>([
  'globe',
  'external_link',
  'file_text',
  'image',
  'video',
  'book_open',
  'calendar',
  'award',
  'building',
  'clipboard',
]);

export const CUSTOM_EXTERNAL_ICON_OPTIONS: Array<{
  value: CustomExternalIconKey;
  label: string;
}> = [
  { value: 'globe', label: 'เว็บภายนอก (Globe)' },
  { value: 'external_link', label: 'ลิงก์เชื่อมโยง (External Link)' },
  { value: 'building', label: 'หน่วยงาน / โรงพยาบาล' },
  { value: 'book_open', label: 'ตำรา / คู่มือ / เอกสารวิชาการ' },
  { value: 'file_text', label: 'เอกสาร PDF / แบบฟอร์ม' },
  { value: 'image', label: 'รูปภาพ / แบนเนอร์ภายนอก' },
  { value: 'video', label: 'วิดีโอ / สื่อประชาสัมพันธ์' },
  { value: 'calendar', label: 'ปฏิทิน / ตารางงาน' },
  { value: 'clipboard', label: 'แบบสำรวจ / แบบประเมิน' },
  { value: 'award', label: 'รางวัล / มาตรฐานคุณภาพ' },
];

export const CUSTOM_PAGE_DISPLAY_MODE_LABELS: Record<
  CustomExternalPageDisplayMode,
  { title: string; subtitle: string }
> = {
  embed_iframe: {
    title: 'ฝังหน้าเว็บภายนอกภายในพอร์ทัล (Embed Frame)',
    subtitle: 'แสดงหน้าเว็บปลายทาง, Google Forms, Looker Studio หรือระบบภายนอกบนหน้าเว็บนี้โดยตรง',
  },
  embed_media: {
    title: 'แสดงภาพ / วิดีโอ / เอกสาร PDF จากลิงก์ภายนอก',
    subtitle: 'แสดงรูปภาพภายนอก, YouTube/วิดีโอ หรือไฟล์ PDF เต็มหน้าอย่างคมชัด',
  },
  portal_card: {
    title: 'หน้าแนะนำข้อมูลพร้อมปุ่มเปิดลิงก์ภายนอก (Portal Card)',
    subtitle: 'เหมาะสำหรับเว็บไซต์หน่วยงานภายนอกที่ป้องกันการฝัง iframe พร้อมปุ่มเปิดแท็บใหม่ขนาดใหญ่',
  },
};

export function sanitizeExternalMenuUrl(raw?: string): string | undefined {
  if (typeof raw !== 'string') return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 2048) return undefined;
  if (/^(javascript|data|vbscript|file):/i.test(trimmed)) return undefined;

  try {
    const candidate = /^https?:\/\//i.test(trimmed)
      ? trimmed
      : trimmed.startsWith('www.')
        ? `https://${trimmed}`
        : trimmed;
    const parsed = new URL(candidate);
    if (parsed.protocol !== 'https:' && parsed.protocol !== 'http:') {
      return undefined;
    }
    return parsed.toString();
  } catch {
    return undefined;
  }
}

export function normalizeCustomPageSlug(raw: string, fallbackId = 'ext-page'): string {
  const cleaned = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 64);
  return cleaned || fallbackId.replace(/[^a-z0-9_-]+/gi, '-').toLowerCase().slice(0, 64) || 'ext-page';
}

export type ExternalMediaKind = 'youtube' | 'image' | 'pdf' | 'video' | 'webpage';

export function detectExternalMediaKind(rawUrl: string): ExternalMediaKind {
  const safe = sanitizeExternalMenuUrl(rawUrl);
  if (!safe) return 'webpage';
  const lower = safe.toLowerCase();

  if (
    lower.includes('youtube.com/watch') ||
    lower.includes('youtu.be/') ||
    lower.includes('youtube.com/embed/') ||
    lower.includes('youtube.com/shorts/')
  ) {
    return 'youtube';
  }
  if (/\.(png|jpe?g|gif|webp|avif|svg)(\?|#|$)/i.test(lower)) {
    return 'image';
  }
  if (/\.pdf(\?|#|$)/i.test(lower)) {
    return 'pdf';
  }
  if (/\.(mp4|webm|ogg|mov)(\?|#|$)/i.test(lower)) {
    return 'video';
  }
  return 'webpage';
}

export function resolveEmbeddableUrl(rawUrl: string): string | undefined {
  const safe = sanitizeExternalMenuUrl(rawUrl);
  if (!safe) return undefined;

  try {
    const parsed = new URL(safe);
    const host = parsed.hostname.toLowerCase();

    if (host.includes('youtube.com')) {
      if (parsed.pathname.startsWith('/embed/')) return parsed.toString();
      const v = parsed.searchParams.get('v');
      if (v) return `https://www.youtube.com/embed/${encodeURIComponent(v)}?rel=0`;
      const shorts = parsed.pathname.match(/\/shorts\/([^/?#]+)/);
      if (shorts?.[1]) return `https://www.youtube.com/embed/${encodeURIComponent(shorts[1])}?rel=0`;
    }
    if (host === 'youtu.be') {
      const id = parsed.pathname.replace(/^\/+/, '').split('/')[0];
      if (id) return `https://www.youtube.com/embed/${encodeURIComponent(id)}?rel=0`;
    }

    if (host === 'docs.google.com') {
      if (parsed.pathname.includes('/forms/')) {
        if (!parsed.searchParams.has('embedded')) {
          parsed.searchParams.set('embedded', 'true');
        }
        return parsed.toString();
      }
      if (parsed.pathname.includes('/document/') || parsed.pathname.includes('/spreadsheets/') || parsed.pathname.includes('/presentation/')) {
        const previewPath = parsed.pathname.replace(/\/edit.*$/, '/preview');
        parsed.pathname = previewPath;
        return parsed.toString();
      }
    }

    if (host === 'drive.google.com' && parsed.pathname.includes('/file/d/')) {
      parsed.pathname = parsed.pathname.replace(/\/view.*$/, '/preview');
      return parsed.toString();
    }

    return parsed.toString();
  } catch {
    return safe;
  }
}

export function sanitizeCustomExternalPages(raw: unknown): CustomExternalPage[] {
  if (!Array.isArray(raw)) return [];
  const usedIds = new Set<string>();
  const usedSlugs = new Set<string>();
  const out: CustomExternalPage[] = [];

  for (let i = 0; i < raw.length && out.length < 40; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const safeUrl = sanitizeExternalMenuUrl(
      typeof rec.externalUrl === 'string' ? rec.externalUrl : undefined
    );
    const title = typeof rec.title === 'string' ? rec.title.trim().slice(0, 160) : '';
    if (!safeUrl || !title) continue;

    let id =
      typeof rec.id === 'string' && rec.id.trim()
        ? rec.id.trim().slice(0, 64)
        : `ext-page-${i + 1}`;
    if (usedIds.has(id)) id = `${id}-${i + 1}`;
    usedIds.add(id);

    let slug = normalizeCustomPageSlug(
      typeof rec.slug === 'string' ? rec.slug : id,
      id
    );
    if (usedSlugs.has(slug)) slug = `${slug}-${i + 1}`;
    usedSlugs.add(slug);

    const displayModeRaw = rec.displayMode as CustomExternalPageDisplayMode;
    const displayMode: CustomExternalPageDisplayMode = VALID_DISPLAY_MODES.has(displayModeRaw)
      ? displayModeRaw
      : 'embed_iframe';

    const iconRaw = rec.iconKey as CustomExternalIconKey;
    const iconKey: CustomExternalIconKey = VALID_ICONS.has(iconRaw) ? iconRaw : 'globe';

    out.push({
      id,
      slug,
      title,
      subtitle: typeof rec.subtitle === 'string' ? rec.subtitle.trim().slice(0, 220) : '',
      description:
        typeof rec.description === 'string' ? rec.description.trim().slice(0, 2000) : '',
      externalUrl: safeUrl,
      displayMode,
      iconKey,
      isActive: rec.isActive !== false,
      openLinkLabel:
        typeof rec.openLinkLabel === 'string' && rec.openLinkLabel.trim()
          ? rec.openLinkLabel.trim().slice(0, 80)
          : 'เปิดเว็บไซต์ต้นทางในแท็บใหม่',
      updatedAtLabel:
        typeof rec.updatedAtLabel === 'string' ? rec.updatedAtLabel.trim().slice(0, 60) : undefined,
    });
  }

  return out;
}

export function sanitizeCustomNavMenus(raw: unknown): CustomNavMenuItem[] {
  if (!Array.isArray(raw)) return [];
  const usedIds = new Set<string>();
  const out: CustomNavMenuItem[] = [];

  for (let i = 0; i < raw.length && out.length < 40; i += 1) {
    const item = raw[i];
    if (!item || typeof item !== 'object') continue;
    const rec = item as Record<string, unknown>;
    const label = typeof rec.label === 'string' ? rec.label.trim().slice(0, 120) : '';
    if (!label) continue;

    const targetType = rec.targetType === 'custom_page' ? 'custom_page' : 'external_url';
    const safeUrl = sanitizeExternalMenuUrl(
      typeof rec.externalUrl === 'string' ? rec.externalUrl : undefined
    );
    const customPageId =
      typeof rec.customPageId === 'string' && rec.customPageId.trim()
        ? rec.customPageId.trim().slice(0, 64)
        : undefined;

    if (targetType === 'external_url' && !safeUrl) continue;
    if (targetType === 'custom_page' && !customPageId) continue;

    let id =
      typeof rec.id === 'string' && rec.id.trim()
        ? rec.id.trim().slice(0, 64)
        : `nav-ext-${i + 1}`;
    if (usedIds.has(id)) id = `${id}-${i + 1}`;
    usedIds.add(id);

    const rawPlacements = Array.isArray(rec.placements) ? rec.placements : ['header', 'submenu'];
    const placements = Array.from(
      new Set(
        rawPlacements.filter((p): p is CustomMenuPlacement =>
          VALID_PLACEMENTS.has(p as CustomMenuPlacement)
        )
      )
    );
    if (placements.length === 0) placements.push('submenu');

    const iconRaw = rec.iconKey as CustomExternalIconKey;
    const iconKey: CustomExternalIconKey = VALID_ICONS.has(iconRaw)
      ? iconRaw
      : targetType === 'custom_page'
        ? 'file_text'
        : 'external_link';

    out.push({
      id,
      label,
      subtitle: typeof rec.subtitle === 'string' ? rec.subtitle.trim().slice(0, 180) : '',
      targetType,
      externalUrl: targetType === 'external_url' ? safeUrl : undefined,
      customPageId: targetType === 'custom_page' ? customPageId : undefined,
      openInNewTab: rec.openInNewTab !== false,
      placements,
      iconKey,
      isActive: rec.isActive !== false,
      orderIndex:
        typeof rec.orderIndex === 'number' && Number.isFinite(rec.orderIndex)
          ? rec.orderIndex
          : i + 1,
    });
  }

  return out.sort((a, b) => a.orderIndex - b.orderIndex);
}

export const INITIAL_CUSTOM_EXTERNAL_PAGES: CustomExternalPage[] = [
  {
    id: 'ext-page-cpird',
    slug: 'cpird-portal',
    title: 'สำนักงานบริหารโครงการร่วมผลิตแพทย์เพิ่มเพื่อชาวชนบท (สบพช.)',
    subtitle: 'ศูนย์ประสานงานและมาตรฐานแพทยศาสตรศึกษา กระทรวงสาธารณสุข',
    description:
      'รวบรวมข้อมูลเกณฑ์มาตรฐานแพทยศาสตรศึกษา กฎระเบียบ ปฏิทินรับสมัคร และเอกสารวิชาการส่วนกลางของโครงการร่วมผลิตแพทย์เพิ่มเพื่อชาวชนบท กระทรวงสาธารณสุข',
    externalUrl: 'https://cpird.in.th/',
    displayMode: 'portal_card',
    iconKey: 'building',
    isActive: true,
    openLinkLabel: 'เข้าสู่เว็บไซต์ สบพช. (cpird.in.th)',
    updatedAtLabel: 'ค่าเริ่มต้นระบบ',
  },
];

export const INITIAL_CUSTOM_NAV_MENUS: CustomNavMenuItem[] = [
  {
    id: 'nav-ext-surinhosp',
    label: 'เว็บไซต์ รพ.สุรินทร์',
    subtitle: 'เข้าสู่เว็บไซต์หลักโรงพยาบาลสุรินทร์',
    targetType: 'external_url',
    externalUrl: 'https://www.surinhospital.go.th/',
    openInNewTab: true,
    placements: ['header', 'submenu', 'hub', 'footer'],
    iconKey: 'building',
    isActive: true,
    orderIndex: 1,
  },
  {
    id: 'nav-ext-cpird-page',
    label: 'ข้อมูลโครงการ สบพช.',
    subtitle: 'หน้าเชื่อมโยงโครงการร่วมผลิตแพทย์เพิ่มเพื่อชาวชนบท',
    targetType: 'custom_page',
    customPageId: 'ext-page-cpird',
    openInNewTab: false,
    placements: ['header', 'submenu', 'hub', 'footer'],
    iconKey: 'globe',
    isActive: true,
    orderIndex: 2,
  },
];
