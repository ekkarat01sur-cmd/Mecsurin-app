import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  Check,
  Copy,
  ExternalLink,
  Globe,
  Info,
  Settings2,
  ShieldCheck,
} from 'lucide-react';
import { CustomExternalPage } from '../types/medicalSchool';
import {
  CUSTOM_PAGE_DISPLAY_MODE_LABELS,
  detectExternalMediaKind,
  resolveEmbeddableUrl,
  sanitizeExternalMenuUrl,
} from '../utils/externalMenuUtils';
import { CustomExternalIcon } from './CustomExternalIcon';

interface CustomExternalPageViewProps {
  page: CustomExternalPage | null;
  allPages: CustomExternalPage[];
  isAdmin?: boolean;
  onSelectPage: (pageId: string) => void;
  onBackHome: () => void;
  onOpenAdminEditor?: () => void;
  onNotify?: (msg: string) => void;
}

export function CustomExternalPageView({
  page,
  allPages,
  isAdmin = false,
  onSelectPage,
  onBackHome,
  onOpenAdminEditor,
  onNotify,
}: CustomExternalPageViewProps) {
  const [iframeLoaded, setIframeLoaded] = useState(false);
  const [imageLoadError, setImageLoadError] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);

  const activePages = useMemo(
    () => allPages.filter((p) => p.isActive),
    [allPages]
  );

  const safeExternalUrl = useMemo(
    () => (page ? sanitizeExternalMenuUrl(page.externalUrl) : undefined),
    [page]
  );

  const embedUrl = useMemo(
    () => (safeExternalUrl ? resolveEmbeddableUrl(safeExternalUrl) : undefined),
    [safeExternalUrl]
  );

  const mediaKind = useMemo(
    () => (safeExternalUrl ? detectExternalMediaKind(safeExternalUrl) : 'webpage'),
    [safeExternalUrl]
  );

  const targetHost = useMemo(() => {
    if (!safeExternalUrl) return '';
    try {
      return new URL(safeExternalUrl).hostname;
    } catch {
      return '';
    }
  }, [safeExternalUrl]);

  const handleCopyShareUrl = async () => {
    if (!page) return;
    try {
      const shareUrl = `${window.location.origin}${window.location.pathname}?page=${encodeURIComponent(page.slug)}`;
      await navigator.clipboard.writeText(shareUrl);
      setCopiedLink(true);
      onNotify?.('คัดลอกลิงก์หน้าเว็บนี้เรียบร้อยแล้ว');
      window.setTimeout(() => setCopiedLink(false), 2200);
    } catch {
      onNotify?.('ไม่สามารถคัดลอกลิงก์อัตโนมัติได้');
    }
  };

  if (!page || !safeExternalUrl || (!page.isActive && !isAdmin)) {
    return (
      <section className="clinical-surface rounded-2xl overflow-hidden animate-med-fade-up">
        <div className="med-gold-hairline w-full" aria-hidden="true" />
        <div className="p-6 sm:p-8 space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b med-soft-divider pb-4">
            <div className="space-y-1">
              <div className="text-xs font-semibold med-text-accent">
                หน้าเว็บเชื่อมโยงภายนอก
              </div>
              <h1 className="font-serif text-xl sm:text-2xl font-bold med-text-deep">
                ไม่พบหน้าที่ร้องขอ หรือหน้าถูกปิดการแสดงผลชั่วคราว
              </h1>
            </div>
            <button
              type="button"
              onClick={onBackHome}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold med-btn-primary rounded-lg cursor-pointer whitespace-nowrap shrink-0"
            >
              <ArrowLeft className="w-4 h-4" aria-hidden="true" />
              <span>กลับหน้าหลัก</span>
            </button>
          </div>

          {activePages.length > 0 ? (
            <div className="space-y-3">
              <div className="text-sm font-semibold med-text-deep">
                หน้าเชื่อมโยงภายนอกที่เปิดให้บริการ ({activePages.length} หน้า)
              </div>
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3.5">
                {activePages.map((p) => (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => onSelectPage(p.id)}
                    className="text-left p-4 rounded-xl bg-white border med-border-soft hover:border-amber-300/80 shadow-xs hover:shadow-md transition-all cursor-pointer space-y-2"
                  >
                    <div className="flex items-start gap-2.5">
                      <div className="w-8 h-8 rounded-lg med-soft-chip border flex items-center justify-center shrink-0">
                        <CustomExternalIcon iconKey={p.iconKey} className="w-4 h-4" />
                      </div>
                      <div className="min-w-0">
                        <div className="text-sm font-bold med-text-deep line-clamp-1">
                          {p.title}
                        </div>
                        {p.subtitle && (
                          <div className="text-xs text-slate-500 line-clamp-1 mt-0.5">
                            {p.subtitle}
                          </div>
                        )}
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-600">
              ยังไม่มีหน้าเว็บจากลิงก์ภายนอกที่เปิดเผยแพร่ในขณะนี้
            </p>
          )}
        </div>
      </section>
    );
  }

  return (
    <div className="space-y-6 animate-med-fade-up">
      {/* Page Header & Action Bar */}
      <section className="clinical-surface rounded-2xl overflow-hidden">
        <div className="med-gold-hairline w-full" aria-hidden="true" />
        <div className="med-hero-surface text-white px-5 sm:px-7 py-6 relative overflow-hidden luxe-gloss-sheen">
          <div className="absolute inset-0 med-hex-grid opacity-40 pointer-events-none" aria-hidden="true" />
          <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="flex items-start gap-3.5 min-w-0">
              <div className="w-11 h-11 rounded-xl bg-white/15 border border-amber-200/40 flex items-center justify-center shrink-0 mt-0.5">
                <CustomExternalIcon
                  iconKey={page.iconKey}
                  className="w-5 h-5 med-text-accent-vivid"
                />
              </div>
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2 text-xs font-medium med-text-accent-soft">
                  <span>หน้าเชื่อมโยงจากลิงก์ภายนอก</span>
                  {targetHost && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1">
                        <Globe className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{targetHost}</span>
                      </span>
                    </>
                  )}
                  {!page.isActive && isAdmin && (
                    <span className="px-2 py-0.5 rounded bg-amber-300 text-amber-950 text-[11px] font-bold">
                      ซ่อนจากผู้เยี่ยมชมทั่วไป (Preview)
                    </span>
                  )}
                </div>
                <h1 className="font-serif text-xl sm:text-2xl font-bold text-white leading-snug">
                  {page.title}
                </h1>
                {page.subtitle && (
                  <p className="text-xs sm:text-sm text-white/85 leading-relaxed">
                    {page.subtitle}
                  </p>
                )}
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={onBackHome}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/25 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                <ArrowLeft className="w-3.5 h-3.5" aria-hidden="true" />
                <span>กลับหน้าหลัก</span>
              </button>

              <button
                type="button"
                onClick={() => void handleCopyShareUrl()}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-white/10 hover:bg-white/20 border border-white/25 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
              >
                {copiedLink ? (
                  <Check className="w-3.5 h-3.5 text-emerald-300" aria-hidden="true" />
                ) : (
                  <Copy className="w-3.5 h-3.5" aria-hidden="true" />
                )}
                <span>{copiedLink ? 'คัดลอกแล้ว' : 'คัดลอกลิงก์หน้านี้'}</span>
              </button>

              <a
                href={safeExternalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold med-cta-primary rounded-lg transition-all cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>{page.openLinkLabel || 'เปิดเว็บไซต์ต้นทางในแท็บใหม่'}</span>
                <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
              </a>

              {isAdmin && onOpenAdminEditor && (
                <button
                  type="button"
                  onClick={onOpenAdminEditor}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold bg-amber-200 text-amber-950 hover:bg-amber-100 rounded-lg transition-colors cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>ตั้งค่าหน้า (Admin)</span>
                </button>
              )}
            </div>
          </div>
        </div>

        {page.description && (
          <div className="px-5 sm:px-7 py-4 bg-white border-t med-border-soft text-sm text-slate-700 leading-relaxed whitespace-pre-line">
            {page.description}
          </div>
        )}
      </section>

      {/* Main Content Renderer */}
      {page.displayMode === 'portal_card' && (
        <section className="clinical-surface rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-6">
            <div className="space-y-2 max-w-2xl">
              <div className="inline-flex items-center gap-1.5 text-xs font-semibold med-text-primary">
                <ShieldCheck className="w-4 h-4 med-text-accent" aria-hidden="true" />
                <span>ระบบเชื่อมโยงแหล่งข้อมูลภายนอกที่ผ่านการตรวจสอบโดยผู้ดูแลระบบ</span>
              </div>
              <h2 className="font-serif text-lg sm:text-xl font-bold med-text-deep">
                {page.title}
              </h2>
              <p className="text-sm text-slate-600 leading-relaxed">
                {page.description ||
                  page.subtitle ||
                  'คลิกปุ่มด้านขวาเพื่อเปิดเข้าสู่เว็บไซต์หรือระบบปลายทางภายนอกในหน้าต่างใหม่ได้อย่างปลอดภัย'}
              </p>
              <div className="pt-1 text-xs text-slate-500 break-all">
                ลิงก์ปลายทาง: <span className="font-medium med-text-primary">{safeExternalUrl}</span>
              </div>
            </div>

            <div className="shrink-0">
              <a
                href={safeExternalUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center gap-2 px-6 py-3.5 text-sm font-semibold med-cta-primary rounded-xl shadow-md hover:-translate-y-0.5 transition-all cursor-pointer whitespace-nowrap shrink-0"
              >
                <span>{page.openLinkLabel || 'เปิดเข้าสู่ระบบภายนอก'}</span>
                <ExternalLink className="w-4 h-4" aria-hidden="true" />
              </a>
            </div>
          </div>
        </section>
      )}

      {page.displayMode === 'embed_media' && (
        <section className="clinical-surface rounded-2xl p-5 sm:p-6 space-y-4">
          {mediaKind === 'image' && !imageLoadError ? (
            <div className="space-y-3">
              <div className="rounded-xl border med-border-soft bg-slate-50/70 p-3 sm:p-4 flex items-center justify-center overflow-hidden">
                <img
                  src={safeExternalUrl}
                  alt={page.title}
                  onError={() => setImageLoadError(true)}
                  className="max-h-[76vh] w-auto max-w-full rounded-lg object-contain shadow-sm"
                />
              </div>
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500">
                <span>แหล่งภาพภายนอก: {targetHost || safeExternalUrl}</span>
                <a
                  href={safeExternalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold med-text-primary hover:underline whitespace-nowrap"
                >
                  <span>เปิดภาพขนาดเต็มในแท็บใหม่</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </div>
            </div>
          ) : mediaKind === 'youtube' && embedUrl ? (
            <div className="aspect-video w-full rounded-xl overflow-hidden border med-border-soft bg-black shadow-sm">
              <iframe
                src={embedUrl}
                title={page.title}
                className="w-full h-full border-0"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                allowFullScreen
                referrerPolicy="no-referrer"
              />
            </div>
          ) : mediaKind === 'video' ? (
            <div className="rounded-xl overflow-hidden border med-border-soft bg-black">
              <video
                src={safeExternalUrl}
                controls
                playsInline
                className="w-full max-h-[74vh] mx-auto"
              />
            </div>
          ) : (
            <div className="space-y-3">
              <div className="rounded-xl border med-border-soft bg-slate-50 px-4 py-3 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-600">
                <div className="flex items-center gap-2">
                  <Info className="w-4 h-4 med-text-accent shrink-0" aria-hidden="true" />
                  <span>
                    {imageLoadError
                      ? 'ไม่สามารถโหลดภาพโดยตรงได้ กรุณาเปิดจากลิงก์ต้นทาง'
                      : `กำลังแสดงสื่อ/เอกสารจาก ${targetHost || safeExternalUrl}`}
                  </span>
                </div>
                <a
                  href={safeExternalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1 font-semibold med-text-primary hover:underline whitespace-nowrap shrink-0"
                >
                  <span>เปิดลิงก์ต้นทาง</span>
                  <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                </a>
              </div>

              {!imageLoadError && embedUrl && (
                <div className="rounded-xl overflow-hidden border med-border-soft bg-white shadow-sm">
                  <iframe
                    src={embedUrl}
                    title={page.title}
                    className="w-full h-[74vh] min-h-[560px] border-0"
                    referrerPolicy="no-referrer"
                    loading="lazy"
                  />
                </div>
              )}
            </div>
          )}
        </section>
      )}

      {page.displayMode === 'embed_iframe' && embedUrl && (
        <section className="clinical-surface rounded-2xl p-4 sm:p-5 space-y-3">
          <div className="rounded-xl border med-border-soft bg-slate-50/80 px-4 py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start sm:items-center gap-2 text-xs text-slate-600">
              <Info className="w-4 h-4 med-text-accent shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
              <span>
                กำลังแสดงหน้าเว็บจาก <strong className="med-text-deep">{targetHost}</strong> ({CUSTOM_PAGE_DISPLAY_MODE_LABELS[page.displayMode].title}) — หากเว็บไซต์ปลายทางไม่อนุญาตให้ฝังหน้าต่าง กรุณากดเปิดในแท็บใหม่
              </span>
            </div>
            <a
              href={safeExternalUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold med-btn-primary rounded-lg whitespace-nowrap shrink-0"
            >
              <span>เปิดในแท็บใหม่</span>
              <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
            </a>
          </div>

          <div className="relative rounded-xl overflow-hidden border med-border-soft bg-white shadow-inner">
            {!iframeLoaded && (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 bg-slate-50/90 z-10 pointer-events-none">
                <div className="w-8 h-8 rounded-full border-2 border-emerald-700/25 border-t-emerald-700 animate-spin" />
                <div className="text-xs font-medium text-slate-600">
                  กำลังโหลดหน้าเว็บภายนอก...
                </div>
              </div>
            )}
            <iframe
              src={embedUrl}
              title={page.title}
              onLoad={() => setIframeLoaded(true)}
              className="w-full h-[74vh] min-h-[560px] border-0 bg-white"
              referrerPolicy="no-referrer"
              allow="fullscreen; clipboard-read; clipboard-write"
              loading="lazy"
            />
          </div>
        </section>
      )}

      {/* Quick Switcher if multiple active custom pages exist */}
      {activePages.length > 1 && (
        <section className="clinical-surface rounded-2xl p-5 space-y-3">
          <div className="text-xs font-semibold med-text-primary">
            หน้าเว็บเชื่อมโยงภายนอกอื่นๆ ในพอร์ทัล
          </div>
          <div className="flex flex-wrap gap-2">
            {activePages.map((item) => {
              const selected = item.id === page.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => onSelectPage(item.id)}
                  className={`inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
                    selected
                      ? 'med-submenu-active'
                      : 'bg-white text-slate-700 border-slate-200 hover:border-amber-300'
                  }`}
                >
                  <CustomExternalIcon iconKey={item.iconKey} className="w-3.5 h-3.5 shrink-0" />
                  <span>{item.title}</span>
                </button>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
}
