import { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Expand,
  Pause,
  Play,
  X,
} from 'lucide-react';
import { HERO_COVER_SLIDES, HeroCoverSlide } from '../data/initialInstitutionalData';
import { LEGACY_AI_HERO_IMAGE_PATH } from '../data/initialMedicalData';
import { OrganizationProfileConfig, SiteBrandingConfig } from '../types/medicalSchool';
import { ResilientImage } from './ResilientImage';

interface HeroCoverShowcaseProps {
  orgProfile: OrganizationProfileConfig;
  siteBranding?: SiteBrandingConfig;
}

export function HeroCoverShowcase({ orgProfile, siteBranding }: HeroCoverShowcaseProps) {
  const slides = useMemo<HeroCoverSlide[]>(() => {
    const configuredSlides = Array.isArray(orgProfile.heroCoverSlides)
      ? orgProfile.heroCoverSlides
          .filter((s) => s && typeof s.url === 'string' && s.url.trim() && s.isActive !== false)
          .sort((a, b) => (a.orderIndex ?? 999) - (b.orderIndex ?? 999))
      : [];

    if (configuredSlides.length > 0) {
      return configuredSlides;
    }

    const customHeroUrl = (orgProfile.heroImageUrl ?? '').trim();
    const isLegacyHero =
      !customHeroUrl || customHeroUrl.includes(LEGACY_AI_HERO_IMAGE_PATH);

    if (isLegacyHero) {
      return HERO_COVER_SLIDES;
    }

    const matchedIndex = HERO_COVER_SLIDES.findIndex((slide) => slide.url === customHeroUrl);
    if (matchedIndex === 0) {
      return HERO_COVER_SLIDES;
    }
    if (matchedIndex > 0) {
      return [
        HERO_COVER_SLIDES[matchedIndex],
        ...HERO_COVER_SLIDES.filter((_, idx) => idx !== matchedIndex),
      ];
    }

    return [
      {
        id: 'custom-admin-cover',
        title: siteBranding?.siteName || orgProfile.institutionName,
        subtitle: `ศูนย์การเรียนรู้ทางคลินิกและหุ่นจำลองอัจฉริยะ · ก่อตั้ง ${orgProfile.foundingYearBe}`,
        category: siteBranding?.siteShortName || 'ภาพปกหน่วยงาน',
        url: customHeroUrl,
        objectPositionClass: 'object-center',
      },
      ...HERO_COVER_SLIDES,
    ];
  }, [
    orgProfile.foundingYearBe,
    orgProfile.heroCoverSlides,
    orgProfile.heroImageUrl,
    orgProfile.institutionName,
    siteBranding?.siteName,
    siteBranding?.siteShortName,
  ]);

  const [activeIndex, setActiveIndex] = useState(0);
  const [isPaused, setIsPaused] = useState(false);
  const [lightboxOpen, setLightboxOpen] = useState(false);

  useEffect(() => {
    setActiveIndex(0);
  }, [slides]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      setIsPaused(true);
    }
  }, []);

  useEffect(() => {
    if (isPaused || lightboxOpen || slides.length <= 1) return;
    const timer = window.setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % slides.length);
    }, 6500);
    return () => window.clearInterval(timer);
  }, [isPaused, lightboxOpen, slides.length]);

  useEffect(() => {
    if (!lightboxOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxOpen(false);
      } else if (e.key === 'ArrowRight') {
        setActiveIndex((prev) => (prev + 1) % slides.length);
      } else if (e.key === 'ArrowLeft') {
        setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxOpen, slides.length]);

  const safeIndex = activeIndex < slides.length ? activeIndex : 0;
  const activeSlide = slides[safeIndex];

  const handlePrev = () => {
    setActiveIndex((prev) => (prev - 1 + slides.length) % slides.length);
  };

  const handleNext = () => {
    setActiveIndex((prev) => (prev + 1) % slides.length);
  };

  return (
    <>
      <div className="lg:col-span-7 relative min-h-[340px] sm:min-h-[430px] lg:min-h-[470px] med-hero-shell overflow-hidden group">
        {/* Stacked Cover Frames */}
        {slides.map((slide, idx) => {
          const isActive = idx === safeIndex;
          return (
            <div
              key={slide.id}
              aria-hidden={!isActive}
              className={`absolute inset-0 transition-opacity duration-700 ease-out motion-reduce:transition-none ${
                isActive ? 'opacity-100 z-10' : 'opacity-0 z-0 pointer-events-none'
              } ${
                slide.isArchitecturalCutout
                  ? 'bg-[linear-gradient(180deg,#CBEBE0_0%,#E6F6F0_24%,#F7FBF9_42%,#FFFFFF_56%)]'
                  : 'bg-slate-900'
              }`}
            >
              {slide.isArchitecturalCutout && (
                <div
                  className="absolute inset-x-0 top-0 h-44 bg-[radial-gradient(ellipse_at_78%_12%,rgba(255,255,255,0.85),transparent_58%)] pointer-events-none"
                  aria-hidden="true"
                />
              )}
              <ResilientImage
                src={slide.url}
                alt={slide.title}
                className={`w-full h-full object-cover ${slide.objectPositionClass} transition-transform duration-700 ease-out motion-reduce:transition-none ${
                  isActive ? 'scale-100 group-hover:scale-[1.02]' : 'scale-[1.03]'
                } ${slide.isArchitecturalCutout ? 'mix-blend-multiply' : ''}`}
              />
            </div>
          );
        })}

        {/* Specular Top Edge Glass Reflection */}
        <div
          className="absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-white/75 to-transparent z-20 pointer-events-none"
          aria-hidden="true"
        />

        {/* Left Edge Integration Scrim */}
        <div
          className="hidden lg:block absolute inset-y-0 left-0 w-24 med-hero-blend z-20 pointer-events-none"
          aria-hidden="true"
        />

        {/* Top-Right Compact Viewer Controls */}
        <div className="absolute top-3.5 right-3.5 sm:top-4 sm:right-4 z-30 flex items-center gap-1.5">
          <button
            type="button"
            onClick={() => setIsPaused((prev) => !prev)}
            aria-label={isPaused ? 'เล่นภาพปกอัตโนมัติ' : 'หยุดภาพปกชั่วคราว'}
            title={isPaused ? 'เล่นภาพปกอัตโนมัติ' : 'หยุดภาพปกชั่วคราว'}
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[var(--portal-deep)]/70 hover:bg-[var(--portal-deep)]/95 text-white border border-amber-200/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] backdrop-blur-md transition-colors cursor-pointer"
          >
            {isPaused ? (
              <Play className="w-4 h-4" aria-hidden="true" />
            ) : (
              <Pause className="w-4 h-4" aria-hidden="true" />
            )}
          </button>
          <button
            type="button"
            onClick={() => setLightboxOpen(true)}
            aria-label="ขยายดูภาพหน้าปกขนาดเต็ม"
            title="ขยายดูภาพเต็ม"
            className="inline-flex items-center justify-center w-9 h-9 rounded-lg bg-[var(--portal-deep)]/70 hover:bg-[var(--portal-deep)]/95 text-white border border-amber-200/35 shadow-[inset_0_1px_0_rgba(255,255,255,0.28)] backdrop-blur-md transition-colors cursor-pointer"
          >
            <Expand className="w-4 h-4" aria-hidden="true" />
          </button>
        </div>

        {/* Measured Bottom Contrast Scrim with Caption + Thumbnail Strip */}
        <div className="absolute inset-x-0 bottom-0 z-30 bg-gradient-to-t from-[var(--portal-deep)]/95 via-[var(--portal-deep)]/72 to-transparent pt-14 pb-4 px-4 sm:px-6 text-white">
          <div className="flex flex-col gap-3">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
              <div className="min-w-0 space-y-0.5">
                <div className="flex items-center gap-2 text-[11px] sm:text-xs text-white/85">
                  <span className="font-mono font-semibold tabular-nums text-[#F7DF92]">
                    {String(safeIndex + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span className="font-medium truncate">{activeSlide.category}</span>
                </div>
                <h2 className="text-sm sm:text-base font-semibold text-white leading-snug line-clamp-1 drop-shadow-[0_1px_4px_rgba(0,0,0,0.65)]">
                  {activeSlide.title}
                </h2>
                <p className="text-[11px] sm:text-xs text-white/80 line-clamp-1">
                  {activeSlide.subtitle}
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0 self-end">
                <button
                  type="button"
                  onClick={handlePrev}
                  aria-label="ภาพก่อนหน้า"
                  className="inline-flex items-center justify-center w-8 h-8 rounded-md bg-white/15 hover:bg-white/30 text-white border border-white/25 backdrop-blur-sm transition-colors cursor-pointer"
                >
                  <ChevronLeft className="w-4 h-4" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  onClick={handleNext}
                  aria-label="ภาพถัดไป"
                  className="inline-flex items-center justify-center w-8 h-8 rounded-md bg-white/15 hover:bg-white/30 text-white border border-white/25 backdrop-blur-sm transition-colors cursor-pointer"
                >
                  <ChevronRight className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            {/* Interactive Thumbnail Filmstrip */}
            <div
              className="flex items-center gap-2 overflow-x-auto pb-0.5"
              role="tablist"
              aria-label="เลือกภาพหน้าปกศูนย์แพทยฯ"
            >
              {slides.map((slide, idx) => {
                const isSelected = idx === safeIndex;
                return (
                  <button
                    key={slide.id}
                    type="button"
                    role="tab"
                    aria-selected={isSelected}
                    aria-label={slide.title}
                    onClick={() => {
                      setActiveIndex(idx);
                      setIsPaused(true);
                    }}
                    className={`relative w-16 h-10 sm:w-20 sm:h-11 rounded-md overflow-hidden shrink-0 transition-all duration-200 cursor-pointer border-2 ${
                      isSelected
                        ? 'border-[#F7DF92] shadow-[0_0_14px_rgba(247,223,146,0.55)] opacity-100'
                        : 'border-white/30 opacity-70 hover:opacity-100 hover:border-white/75'
                    } ${
                      slide.isArchitecturalCutout
                        ? 'bg-[linear-gradient(180deg,#CBEBE0_0%,#E6F6F0_40%,#FFFFFF_62%)]'
                        : 'med-bg-deep'
                    }`}
                  >
                    <ResilientImage
                      src={slide.url}
                      alt={slide.title}
                      className={`w-full h-full object-cover ${slide.objectPositionClass} ${
                        slide.isArchitecturalCutout ? 'mix-blend-multiply' : ''
                      }`}
                    />
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>

      {/* Fullscreen Lightbox Modal */}
      {lightboxOpen && (
        <div
          className="fixed inset-0 z-50 luxe-modal-backdrop flex flex-col justify-between p-4 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={activeSlide.title}
        >
          <div className="flex items-center justify-between gap-4 text-white">
            <div className="min-w-0">
              <div className="flex items-center gap-2 text-xs text-white/75">
                <span className="font-mono tabular-nums text-amber-300">
                  {String(safeIndex + 1).padStart(2, '0')} / {String(slides.length).padStart(2, '0')}
                </span>
                <span aria-hidden="true">·</span>
                <span>{activeSlide.category}</span>
              </div>
              <div className="text-sm sm:text-base font-semibold truncate">{activeSlide.title}</div>
            </div>
            <button
              type="button"
              onClick={() => setLightboxOpen(false)}
              aria-label="ปิดหน้าต่างแสดงภาพเต็ม"
              className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-white/10 hover:bg-white/25 text-white border border-white/20 cursor-pointer shrink-0"
            >
              <X className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <div className="relative flex-1 min-h-0 flex items-center justify-center my-4">
            <button
              type="button"
              onClick={handlePrev}
              aria-label="ภาพก่อนหน้า"
              className="hidden sm:inline-flex items-center justify-center w-11 h-11 rounded-lg bg-white/10 hover:bg-white/25 text-white border border-white/20 mr-4 cursor-pointer shrink-0"
            >
              <ChevronLeft className="w-5 h-5" aria-hidden="true" />
            </button>

            <div
              className={`max-w-5xl max-h-full rounded-xl overflow-hidden shadow-2xl border border-white/15 ${
                activeSlide.isArchitecturalCutout
                  ? 'bg-[linear-gradient(180deg,#CBEBE0_0%,#E6F6F0_24%,#F7FBF9_42%,#FFFFFF_56%)]'
                  : 'bg-slate-900'
              }`}
            >
              <ResilientImage
                src={activeSlide.url}
                alt={activeSlide.title}
                className={`max-h-[70vh] w-auto max-w-full object-contain ${
                  activeSlide.isArchitecturalCutout ? 'mix-blend-multiply' : ''
                }`}
              />
            </div>

            <button
              type="button"
              onClick={handleNext}
              aria-label="ภาพถัดไป"
              className="hidden sm:inline-flex items-center justify-center w-11 h-11 rounded-lg bg-white/10 hover:bg-white/25 text-white border border-white/20 ml-4 cursor-pointer shrink-0"
            >
              <ChevronRight className="w-5 h-5" aria-hidden="true" />
            </button>
          </div>

          <div className="text-center space-y-2">
            <p className="text-xs sm:text-sm text-white/85">{activeSlide.subtitle}</p>
            <div className="flex items-center justify-center gap-2 overflow-x-auto pb-1">
              {slides.map((slide, idx) => (
                <button
                  key={slide.id}
                  type="button"
                  onClick={() => setActiveIndex(idx)}
                  aria-label={slide.title}
                  className={`w-16 h-10 rounded-md overflow-hidden border-2 shrink-0 cursor-pointer transition-all ${
                    idx === safeIndex
                      ? 'border-amber-300 opacity-100'
                      : 'border-white/25 opacity-60 hover:opacity-100'
                  } ${
                    slide.isArchitecturalCutout
                      ? 'bg-[linear-gradient(180deg,#7CBCEB_0%,#D9EEFC_38%,#FFFFFF_55%)]'
                      : 'bg-slate-800'
                  }`}
                >
                  <ResilientImage
                    src={slide.url}
                    alt={slide.title}
                    className={`w-full h-full object-cover ${slide.objectPositionClass} ${
                      slide.isArchitecturalCutout ? 'mix-blend-multiply' : ''
                    }`}
                  />
                </button>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
