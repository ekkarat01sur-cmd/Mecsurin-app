import { useEffect, useState } from 'react';
import {
  ArrowRight,
  Building2,
  ExternalLink,
  Film,
  Image as ImageIcon,
  Megaphone,
  Sparkles,
  X,
} from 'lucide-react';
import { EntryPromoPopupConfig } from '../types/medicalSchool';
import { sanitizeAvatarUrlInput, sanitizeExternalLinkUrl } from '../utils/imageUtils';
import {
  loadVideoBlobFromIdb,
  parsePromoVideoSource,
} from '../utils/promoVideoStorage';
import { AgencyLogo } from './AgencyLogo';

interface EntryPromoPopupModalProps {
  isOpen: boolean;
  config: EntryPromoPopupConfig;
  siteName: string;
  logoUrl?: string;
  isPreview?: boolean;
  onDismiss: (suppressToday: boolean) => void;
  onActionNavigate?: (tab: NonNullable<EntryPromoPopupConfig['ctaTargetTab']>, sub?: EntryPromoPopupConfig['ctaTargetSubSection']) => void;
}

export function EntryPromoPopupModal({
  isOpen,
  config,
  siteName,
  logoUrl,
  isPreview = false,
  onDismiss,
  onActionNavigate,
}: EntryPromoPopupModalProps) {
  const [suppressToday, setSuppressToday] = useState(false);
  const [resolvedBlobUrl, setResolvedBlobUrl] = useState<string | null>(null);

  const parsedVideo = parsePromoVideoSource(config.videoUrl);
  const videoIdKey = parsedVideo.kind === 'idb' ? parsedVideo.id : '';

  useEffect(() => {
    let active = true;
    let createdObjectUrl: string | null = null;

    if (!isOpen || !videoIdKey) {
      setResolvedBlobUrl(null);
      return;
    }

    void loadVideoBlobFromIdb(videoIdKey).then((blob) => {
      if (!active || !blob) return;
      createdObjectUrl = URL.createObjectURL(blob);
      setResolvedBlobUrl(createdObjectUrl);
    });

    return () => {
      active = false;
      if (createdObjectUrl) {
        URL.revokeObjectURL(createdObjectUrl);
      }
    };
  }, [isOpen, videoIdKey]);

  useEffect(() => {
    if (!isOpen) return;
    const handleEsc = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onDismiss(suppressToday);
      }
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [isOpen, onDismiss, suppressToday]);

  if (!isOpen) return null;

  const safeImageUrl = sanitizeAvatarUrlInput(config.imageUrl);
  const hasImage =
    (config.mediaMode === 'image' || config.mediaMode === 'both') && Boolean(safeImageUrl);

  const playableDirectVideoSrc =
    parsedVideo.kind === 'direct'
      ? parsedVideo.srcUrl
      : parsedVideo.kind === 'idb'
        ? resolvedBlobUrl
        : null;

  const hasVideo =
    (config.mediaMode === 'video' || config.mediaMode === 'both') &&
    (parsedVideo.kind === 'youtube' ||
      parsedVideo.kind === 'vimeo' ||
      Boolean(playableDirectVideoSrc));

  const hasMedia = hasImage || hasVideo;

  const isLightTheme = config.themeVariant === 'pearl_glass';
  const isObsidian = config.themeVariant === 'obsidian_luxe';
  const isSapphire = config.themeVariant === 'sapphire_gold';

  const shellSurfaceClass = isLightTheme
    ? 'bg-gradient-to-br from-white via-[#F6FAF8] to-[#ECF5F1] text-slate-900 border border-amber-300/75 shadow-[inset_0_1px_0_rgba(255,255,255,1),0_38px_90px_-18px_rgba(3,44,34,0.58)]'
    : isObsidian
      ? 'bg-gradient-to-br from-[#070B14] via-[#0F172A] to-[#172136] text-white border border-amber-300/40 shadow-[inset_0_1px_0_rgba(255,244,206,0.28),0_38px_95px_-16px_rgba(0,0,0,0.88)]'
      : isSapphire
        ? 'bg-gradient-to-br from-[#031026] via-[#092350] to-[#10387A] text-white border border-amber-200/40 shadow-[inset_0_1px_0_rgba(255,244,206,0.34),0_38px_95px_-16px_rgba(2,11,28,0.88)]'
        : 'bg-gradient-to-br from-[#02261D] via-[#044C3B] to-[#007056] text-white border border-amber-200/45 shadow-[inset_0_1px_0_rgba(255,244,206,0.36),0_38px_95px_-16px_rgba(2,28,22,0.88)]';

  const safeExternalHref =
    config.ctaActionType === 'external_url'
      ? sanitizeExternalLinkUrl(config.ctaExternalUrl)
      : undefined;

  const handlePrimaryCtaClick = () => {
    if (
      config.ctaActionType === 'navigate_tab' &&
      config.ctaTargetTab &&
      onActionNavigate
    ) {
      onActionNavigate(config.ctaTargetTab, config.ctaTargetSubSection);
    }
    onDismiss(suppressToday);
  };

  return (
    <div
      className="fixed inset-0 z-50 luxe-modal-backdrop flex items-center justify-center p-3 sm:p-5 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-labelledby="entry-promo-headline"
      onClick={(e) => {
        if (e.target === e.currentTarget) {
          onDismiss(suppressToday);
        }
      }}
    >
      <div
        className={`relative w-full ${
          hasMedia ? 'max-w-5xl' : 'max-w-2xl'
        } max-h-[92vh] overflow-y-auto rounded-2xl animate-med-fade-up ${shellSurfaceClass}`}
      >
        {/* Specular Top Metallic Hairline */}
        <div className="med-gold-hairline w-full" aria-hidden="true" />

        {/* Subtle Starlight Glint Ornaments (GPU composited only) */}
        <div
          className="pointer-events-none absolute top-7 right-16 text-[#F7DF92]/80 animate-luxe-glint hidden sm:block"
          aria-hidden="true"
        >
          <Sparkles className="w-4 h-4" />
        </div>
        <div
          className="pointer-events-none absolute bottom-10 left-8 text-[#67E8F9]/60 animate-luxe-glint-slow hidden sm:block"
          aria-hidden="true"
        >
          <Sparkles className="w-3.5 h-3.5" />
        </div>

        {/* Close Button */}
        <button
          type="button"
          onClick={() => onDismiss(suppressToday)}
          aria-label="ปิดหน้าต่างประชาสัมพันธ์และเข้าสู่หน้าหลัก"
          className={`absolute top-3.5 right-3.5 z-30 inline-flex items-center justify-center w-9 h-9 rounded-lg border transition-colors cursor-pointer ${
            isLightTheme
              ? 'bg-white/90 hover:bg-slate-100 text-slate-700 border-slate-300 shadow-xs'
              : 'bg-white/10 hover:bg-white/20 text-white border-white/25 backdrop-blur-md'
          }`}
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>

        <div
          className={`grid grid-cols-1 ${
            hasMedia ? 'lg:grid-cols-12' : ''
          } items-stretch`}
        >
          {/* Left / Top Rich Media Column (Video + Image) */}
          {hasMedia && (
            <div
              className={`lg:col-span-7 p-4 sm:p-6 flex flex-col justify-center gap-3.5 relative ${
                isLightTheme
                  ? 'med-hero-surface text-white'
                  : 'bg-black/25 border-b lg:border-b-0 lg:border-r border-white/15'
              }`}
            >
              {hasVideo && (
                <div className="rounded-xl overflow-hidden border border-amber-200/35 bg-black shadow-[0_18px_40px_-14px_rgba(0,0,0,0.85)]">
                  <div className="px-3 py-1.5 bg-[var(--portal-deep)]/90 border-b border-white/10 flex items-center justify-between text-[11px] text-amber-200/95">
                    <span className="inline-flex items-center gap-1.5 font-medium">
                      <Film className="w-3.5 h-3.5 text-[#E5BE53]" aria-hidden="true" />
                      <span>สื่อวีดีทัศน์ประชาสัมพันธ์</span>
                    </span>
                    <span className="text-[10px] font-mono text-white/60">HD Showcase</span>
                  </div>

                  {parsedVideo.kind === 'youtube' || parsedVideo.kind === 'vimeo' ? (
                    <div className="aspect-video w-full bg-black">
                      <iframe
                        src={parsedVideo.embedUrl}
                        title={config.headline}
                        className="w-full h-full border-0"
                        allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                        allowFullScreen
                      />
                    </div>
                  ) : playableDirectVideoSrc ? (
                    <video
                      key={playableDirectVideoSrc}
                      src={playableDirectVideoSrc}
                      poster={hasImage ? safeImageUrl : undefined}
                      controls
                      playsInline
                      autoPlay={Boolean(config.videoAutoplay)}
                      muted={config.videoMuted !== false}
                      loop
                      className="w-full max-h-[340px] aspect-video object-contain bg-black"
                    />
                  ) : null}
                </div>
              )}

              {hasImage && safeImageUrl && (
                <div className="rounded-xl overflow-hidden border border-amber-200/35 bg-black/45 shadow-[0_18px_42px_-16px_rgba(0,0,0,0.8)] relative luxe-gloss-sheen">
                  <div className="relative overflow-hidden bg-[linear-gradient(180deg,#CBEBE0_0%,#E6F6F0_38%,#FFFFFF_75%)]">
                    <img
                      src={safeImageUrl}
                      alt={config.imageCaption || config.headline}
                      className={`w-full ${
                        hasVideo ? 'max-h-[210px]' : 'max-h-[380px]'
                      } object-contain mx-auto block`}
                    />
                  </div>
                  {(config.imageCaption || !hasVideo) && (
                    <div className="px-3.5 py-2 bg-[var(--portal-deep)]/90 border-t border-white/10 flex items-center justify-between gap-2 text-[11px] text-white/85">
                      <span className="inline-flex items-center gap-1.5 truncate">
                        <ImageIcon className="w-3.5 h-3.5 text-[#F5CE5D] shrink-0" aria-hidden="true" />
                        <span className="truncate">
                          {config.imageCaption || siteName}
                        </span>
                      </span>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Right / Main Editorial Content Column */}
          <div
            className={`${
              hasMedia ? 'lg:col-span-5' : ''
            } p-5 sm:p-7 flex flex-col justify-between gap-6 relative`}
          >
            <div className="space-y-4">
              {/* Institutional Header Brand */}
              <div className="flex items-center gap-3 pr-10">
                <AgencyLogo size="md" logoUrl={logoUrl} alt={siteName} />
                <div className="min-w-0">
                  <div
                    className={`text-[11px] font-semibold tracking-wide flex items-center gap-1.5 ${
                      isLightTheme ? 'med-text-primary' : 'text-[#F7DF92]'
                    }`}
                  >
                    <Megaphone className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="truncate">
                      {config.kicker || 'ข่าวประชาสัมพันธ์หน้าแรก'}
                    </span>
                  </div>
                  <div
                    className={`text-xs truncate ${
                      isLightTheme ? 'text-slate-500' : 'text-white/80'
                    }`}
                  >
                    {siteName}
                  </div>
                </div>
              </div>

              <div
                className={`h-px w-full ${
                  isLightTheme
                    ? 'bg-gradient-to-r from-amber-300/80 via-emerald-300/60 to-transparent'
                    : 'bg-gradient-to-r from-amber-300/60 via-white/25 to-transparent'
                }`}
                aria-hidden="true"
              />

              {/* Headline */}
              <h2
                id="entry-promo-headline"
                className={`font-serif text-xl sm:text-2xl font-bold leading-snug [text-wrap:balance] ${
                  isLightTheme
                    ? 'med-text-deep'
                    : 'text-white drop-shadow-[0_2px_10px_rgba(0,0,0,0.45)]'
                }`}
              >
                {config.headline}
              </h2>

              {/* Body Copy */}
              {config.bodyText && (
                <div
                  className={`text-sm leading-relaxed whitespace-pre-line max-h-[260px] overflow-y-auto pr-1 ${
                    isLightTheme ? 'text-slate-700' : 'text-white/90'
                  }`}
                >
                  {config.bodyText}
                </div>
              )}

              {isPreview && (
                <div
                  className={`rounded-lg px-3 py-2 text-[11px] border flex items-center gap-2 ${
                    isLightTheme
                      ? 'bg-amber-50 border-amber-200 text-amber-900'
                      : 'bg-amber-400/15 border-amber-300/35 text-amber-100'
                  }`}
                >
                  <Building2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  <span>โหมดดูตัวอย่างสำหรับแอดมิน (ผู้เข้าชมเว็บไซต์จะเห็นหน้าต่างนี้ก่อนเข้าหน้าแรก)</span>
                </div>
              )}
            </div>

            {/* Footer Controls & CTA */}
            <div className="space-y-3 pt-2 border-t border-white/15">
              {!isPreview && config.displayFrequency !== 'every_visit' && (
                <label
                  className={`flex items-center gap-2 text-xs cursor-pointer select-none ${
                    isLightTheme ? 'text-slate-600' : 'text-white/85'
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={suppressToday}
                    onChange={(e) => setSuppressToday(e.target.checked)}
                    className="w-4 h-4 rounded accent-[#E5BE53]"
                  />
                  <span>ไม่ต้องแสดงหน้าต่างประชาสัมพันธ์นี้อีกในวันนี้</span>
                </label>
              )}

              <div className="flex flex-wrap items-center gap-2.5">
                {safeExternalHref ? (
                  <a
                    href={safeExternalHref}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => onDismiss(suppressToday)}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold med-cta-primary rounded-lg transition-all duration-200 hover:-translate-y-0.5 whitespace-nowrap"
                  >
                    <span>{config.ctaLabel || 'ดูรายละเอียดเพิ่มเติม'}</span>
                    <ExternalLink className="w-4 h-4" aria-hidden="true" />
                  </a>
                ) : (
                  <button
                    type="button"
                    onClick={handlePrimaryCtaClick}
                    className="flex-1 inline-flex items-center justify-center gap-2 px-5 py-2.5 text-sm font-semibold med-cta-primary rounded-lg transition-all duration-200 hover:-translate-y-0.5 cursor-pointer whitespace-nowrap"
                  >
                    <span>{config.ctaLabel || 'เข้าสู่หน้าแรกเว็บไซต์'}</span>
                    <ArrowRight className="w-4 h-4" aria-hidden="true" />
                  </button>
                )}

                {config.ctaActionType !== 'enter_site' && (
                  <button
                    type="button"
                    onClick={() => onDismiss(suppressToday)}
                    className={`px-4 py-2.5 text-xs sm:text-sm font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
                      isLightTheme
                        ? 'bg-white border-slate-300 text-slate-700 hover:bg-slate-100'
                        : 'bg-white/10 border-white/25 text-white hover:bg-white/20'
                    }`}
                  >
                    ปิดและเข้าหน้าหลัก
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
