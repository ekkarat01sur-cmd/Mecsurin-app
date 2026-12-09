import {
  EntryPromoPopupConfig,
  PortalTemplateId,
  SiteBrandingConfig,
} from '../types/medicalSchool';
import {
  sanitizeAvatarUrlInput,
  sanitizeExternalLinkUrl,
} from './imageUtils';

export const DEFAULT_ENTRY_PROMO_POPUP: EntryPromoPopupConfig = {
  enabled: true,
  mediaMode: 'image',
  themeVariant: 'jade_gold',
  displayFrequency: 'once_per_session',
  kicker: 'ประชาสัมพันธ์ · ศูนย์แพทยศาสตรศึกษาชั้นคลินิก โรงพยาบาลสุรินทร์',
  headline: 'ยินดีต้อนรับสู่พอร์ทัลแพทยศาสตร์คลินิก โฉมใหม่ 2569',
  bodyText:
    'ศูนย์การเรียนรู้ทางคลินิก การจองห้องประชุม/ห้องฝึกทักษะออนไลน์ ระบบ E-Logbook และคลังแนวทางเวชปฏิบัติ (CPG) พร้อมให้บริการครบวงจรสำหรับคณาจารย์ แพทย์พี่เลี้ยง และนักศึกษาแพทย์',
  imageUrl: './assets/aistudio/______________b7e300a8.png',
  imageCaption: 'อาคารศูนย์แพทยศาสตรศึกษาชั้นคลินิก โรงพยาบาลสุรินทร์',
  videoUrl: '',
  videoAutoplay: false,
  videoMuted: true,
  ctaLabel: 'เข้าสู่หน้าแรกเว็บไซต์',
  ctaActionType: 'enter_site',
  ctaTargetTab: 'overview',
  ctaTargetSubSection: 'rooms',
  ctaExternalUrl: '',
};

const IDB_DB_NAME = 'surin_mec_promo_media_v1';
const IDB_STORE_NAME = 'videos';

function getApiBase(): string {
  const base = import.meta.env.BASE_URL || '/';
  return base.endsWith('/') ? base.slice(0, -1) : base;
}

export function isValidPromoVideoUrl(raw?: string): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.length > 1024) return undefined;
  if (
    trimmed.startsWith('https://') ||
    trimmed.startsWith('http://') ||
    trimmed.startsWith('/uploads/') ||
    trimmed.startsWith('./') ||
    trimmed.startsWith('idb://promo-')
  ) {
    return trimmed;
  }
  return undefined;
}

export type ParsedPromoVideo =
  | { kind: 'none' }
  | { kind: 'youtube'; embedUrl: string; id: string }
  | { kind: 'vimeo'; embedUrl: string; id: string }
  | { kind: 'idb'; id: string }
  | { kind: 'direct'; srcUrl: string };

export function parsePromoVideoSource(rawUrl?: string): ParsedPromoVideo {
  const safe = isValidPromoVideoUrl(rawUrl);
  if (!safe) return { kind: 'none' };

  if (safe.startsWith('idb://promo-')) {
    return { kind: 'idb', id: safe.slice('idb://'.length) };
  }

  try {
    if (safe.startsWith('https://') || safe.startsWith('http://')) {
      const parsed = new URL(safe);
      const host = parsed.hostname.toLowerCase();

      // YouTube strict alphanumeric video ID validation
      if (
        host === 'youtube.com' ||
        host === 'www.youtube.com' ||
        host === 'm.youtube.com' ||
        host === 'youtu.be' ||
        host === 'www.youtube-nocookie.com'
      ) {
        let videoId = '';
        if (host === 'youtu.be') {
          videoId = parsed.pathname.replace(/^\//, '').split('/')[0] ?? '';
        } else if (parsed.pathname.startsWith('/embed/')) {
          videoId = parsed.pathname.slice('/embed/'.length).split('/')[0] ?? '';
        } else if (parsed.pathname.startsWith('/shorts/')) {
          videoId = parsed.pathname.slice('/shorts/'.length).split('/')[0] ?? '';
        } else {
          videoId = parsed.searchParams.get('v') ?? '';
        }
        if (/^[a-zA-Z0-9_-]{6,20}$/.test(videoId)) {
          return {
            kind: 'youtube',
            id: videoId,
            embedUrl: `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`,
          };
        }
      }

      // Vimeo strict numeric ID validation
      if (host === 'vimeo.com' || host === 'www.vimeo.com' || host === 'player.vimeo.com') {
        const segments = parsed.pathname.split('/').filter(Boolean);
        const last = segments[segments.length - 1] ?? '';
        if (/^\d{5,15}$/.test(last)) {
          return {
            kind: 'vimeo',
            id: last,
            embedUrl: `https://player.vimeo.com/video/${last}`,
          };
        }
      }
    }
  } catch {
    return { kind: 'none' };
  }

  return { kind: 'direct', srcUrl: safe };
}

function openMediaDb(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('เบราว์เซอร์ไม่รองรับ IndexedDB'));
      return;
    }
    const req = indexedDB.open(IDB_DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(IDB_STORE_NAME)) {
        db.createObjectStore(IDB_STORE_NAME);
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error ?? new Error('เปิดคลังวิดีโอในเครื่องไม่สำเร็จ'));
  });
}

export async function saveVideoBlobToIdb(blob: Blob): Promise<string> {
  const db = await openMediaDb();
  const id = `promo-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  return new Promise((resolve, reject) => {
    const tx = db.transaction(IDB_STORE_NAME, 'readwrite');
    const store = tx.objectStore(IDB_STORE_NAME);
    store.put(blob, id);
    tx.oncomplete = () => resolve(`idb://${id}`);
    tx.onerror = () => reject(tx.error ?? new Error('บันทึกวิดีโอลงเครื่องไม่สำเร็จ'));
  });
}

export async function loadVideoBlobFromIdb(id: string): Promise<Blob | null> {
  try {
    const db = await openMediaDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(IDB_STORE_NAME, 'readonly');
      const store = tx.objectStore(IDB_STORE_NAME);
      const req = store.get(id);
      req.onsuccess = () => resolve(req.result instanceof Blob ? req.result : null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

export async function uploadPromoVideoFile(
  token: string | null,
  file: File
): Promise<{ url: string; storedOn: 'server' | 'local_idb' }> {
  const isVideoMime =
    file.type === 'video/mp4' ||
    file.type === 'video/webm' ||
    file.type === 'video/quicktime' ||
    /\.(mp4|webm|mov)$/i.test(file.name);

  if (!isVideoMime) {
    throw new Error('รองรับเฉพาะไฟล์วิดีโอ .mp4, .webm หรือ .mov เท่านั้น');
  }
  if (file.size > 15 * 1024 * 1024) {
    throw new Error('ขนาดไฟล์วิดีโอต้องไม่เกิน 15 MB (หรือวางลิงก์ YouTube / Vimeo / MP4 URL)');
  }

  if (token && !token.startsWith('local.') && !token.startsWith('static.')) {
    try {
      const buffer = await file.arrayBuffer();
      const base64 = arrayBufferToBase64(buffer);
      const res = await fetch(`${getApiBase()}/api/portal/upload-promo-video`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${token}`,
        },
        body: JSON.stringify({
          filename: file.name.slice(0, 120),
          mimeType: file.type || 'video/mp4',
          dataBase64: base64,
        }),
      });
      if (res.ok) {
        const data = (await res.json()) as { url?: unknown };
        if (typeof data.url === 'string' && data.url.startsWith('/uploads/')) {
          return { url: data.url, storedOn: 'server' };
        }
      }
    } catch {
      // Fallback to IndexedDB below when backend upload unavailable
    }
  }

  const idbUrl = await saveVideoBlobToIdb(file);
  return { url: idbUrl, storedOn: 'local_idb' };
}

export function sanitizeEntryPromoPopupConfig(raw: unknown): EntryPromoPopupConfig {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_ENTRY_PROMO_POPUP };
  }
  const src = raw as Partial<EntryPromoPopupConfig>;

  const mediaMode =
    src.mediaMode === 'both' ||
    src.mediaMode === 'video' ||
    src.mediaMode === 'image' ||
    src.mediaMode === 'text_only'
      ? src.mediaMode
      : DEFAULT_ENTRY_PROMO_POPUP.mediaMode;

  const themeVariant =
    src.themeVariant === 'jade_gold' ||
    src.themeVariant === 'sapphire_gold' ||
    src.themeVariant === 'pearl_glass' ||
    src.themeVariant === 'obsidian_luxe'
      ? src.themeVariant
      : DEFAULT_ENTRY_PROMO_POPUP.themeVariant;

  const displayFrequency =
    src.displayFrequency === 'every_visit' ||
    src.displayFrequency === 'once_per_session' ||
    src.displayFrequency === 'once_per_day'
      ? src.displayFrequency
      : DEFAULT_ENTRY_PROMO_POPUP.displayFrequency;

  const ctaActionType =
    src.ctaActionType === 'enter_site' ||
    src.ctaActionType === 'navigate_tab' ||
    src.ctaActionType === 'external_url'
      ? src.ctaActionType
      : DEFAULT_ENTRY_PROMO_POPUP.ctaActionType;

  const kicker =
    typeof src.kicker === 'string'
      ? src.kicker.trim().slice(0, 120)
      : DEFAULT_ENTRY_PROMO_POPUP.kicker;

  const headline =
    typeof src.headline === 'string' && src.headline.trim()
      ? src.headline.trim().slice(0, 180)
      : DEFAULT_ENTRY_PROMO_POPUP.headline;

  const bodyText =
    typeof src.bodyText === 'string'
      ? src.bodyText.trim().slice(0, 1600)
      : DEFAULT_ENTRY_PROMO_POPUP.bodyText;

  const imageUrl =
    typeof src.imageUrl === 'string'
      ? (src.imageUrl.trim() ? sanitizeAvatarUrlInput(src.imageUrl) ?? '' : '')
      : DEFAULT_ENTRY_PROMO_POPUP.imageUrl;

  const imageCaption =
    typeof src.imageCaption === 'string'
      ? src.imageCaption.trim().slice(0, 180)
      : DEFAULT_ENTRY_PROMO_POPUP.imageCaption;

  const videoUrl =
    typeof src.videoUrl === 'string'
      ? (isValidPromoVideoUrl(src.videoUrl) ?? '')
      : '';

  const ctaLabel =
    typeof src.ctaLabel === 'string' && src.ctaLabel.trim()
      ? src.ctaLabel.trim().slice(0, 64)
      : DEFAULT_ENTRY_PROMO_POPUP.ctaLabel;

  const validTabs = new Set(['overview', 'curriculum', 'logbook', 'assessment', 'library']);
  const ctaTargetTab =
    typeof src.ctaTargetTab === 'string' && validTabs.has(src.ctaTargetTab)
      ? (src.ctaTargetTab as EntryPromoPopupConfig['ctaTargetTab'])
      : 'overview';

  const validSubs = new Set([
    'all',
    'history',
    'vision',
    'executives',
    'faculty',
    'staff',
    'news',
    'documents',
    'calendar',
    'rooms',
    'gallery',
    'directory',
    'usage',
    'contact',
  ]);
  const ctaTargetSubSection =
    typeof src.ctaTargetSubSection === 'string' && validSubs.has(src.ctaTargetSubSection)
      ? (src.ctaTargetSubSection as EntryPromoPopupConfig['ctaTargetSubSection'])
      : 'rooms';

  const ctaExternalUrl =
    typeof src.ctaExternalUrl === 'string'
      ? (sanitizeExternalLinkUrl(src.ctaExternalUrl) ?? '')
      : '';

  return {
    enabled: src.enabled !== false,
    mediaMode,
    themeVariant,
    displayFrequency,
    kicker,
    headline,
    bodyText,
    imageUrl,
    imageCaption,
    videoUrl,
    videoAutoplay: Boolean(src.videoAutoplay),
    videoMuted: src.videoMuted !== false,
    ctaLabel,
    ctaActionType,
    ctaTargetTab,
    ctaTargetSubSection,
    ctaExternalUrl,
    updatedAtLabel:
      typeof src.updatedAtLabel === 'string' ? src.updatedAtLabel.slice(0, 60) : undefined,
  };
}

export function sanitizeSiteBrandingNullable(
  raw: SiteBrandingConfig | undefined,
  fallbackId: PortalTemplateId
): PortalTemplateId {
  return raw?.templateId ?? fallbackId;
}
