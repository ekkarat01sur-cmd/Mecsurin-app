import { useEffect, useMemo, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Search,
  Settings2,
  X,
} from 'lucide-react';
import {
  ActivityGalleryCategory,
  ActivityGalleryItem,
  UserRole,
} from '../types/medicalSchool';
import { ResilientImage } from './ResilientImage';

interface ActivityGalleryPanelProps {
  role: UserRole;
  galleryItems: ActivityGalleryItem[];
  onOpenAdminGallery?: () => void;
}

const GALLERY_CATEGORIES: Array<'ทั้งหมด' | ActivityGalleryCategory> = [
  'ทั้งหมด',
  'อบรม Simulation',
  'กิจกรรมวิชาการ',
  'บริการชุมชน/ปฐมนิเทศ',
  'ผลงานและรางวัล',
];

export function ActivityGalleryPanel({
  role,
  galleryItems,
  onOpenAdminGallery,
}: ActivityGalleryPanelProps) {
  const [categoryFilter, setCategoryFilter] = useState<'ทั้งหมด' | ActivityGalleryCategory>(
    'ทั้งหมด'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return galleryItems.filter((item) => {
      const matchCat = categoryFilter === 'ทั้งหมด' || item.category === categoryFilter;
      const matchSearch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.caption.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q) ||
        item.organizerUnit.toLowerCase().includes(q);
      return matchCat && matchSearch;
    });
  }, [galleryItems, categoryFilter, searchQuery]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      else if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev + 1) % filteredItems.length
        );
      } else if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) =>
          prev === null ? null : (prev - 1 + filteredItems.length) % filteredItems.length
        );
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [lightboxIndex, filteredItems.length]);

  const activeLightboxItem =
    lightboxIndex !== null ? filteredItems[lightboxIndex] ?? null : null;

  return (
    <section
      id="home-section-gallery"
      className="clinical-surface rounded-2xl p-6 sm:p-8 space-y-6 animate-med-fade-up"
    >
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-5 border-b border-sky-100">
        <div className="flex items-start gap-3.5">
          <div className="w-10 h-10 rounded-xl bg-[#04183B] text-[#38BDF8] flex items-center justify-center shrink-0">
            <Camera className="w-5 h-5" aria-hidden="true" />
          </div>
          <div>
            <div className="text-xs font-semibold text-[#0284C7]">
              ประมวลภาพความประทับใจ โครงการอบรม และกิจกรรมวิชาการ ({galleryItems.length} อัลบั้ม)
            </div>
            <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#04183B] mt-0.5">
              ภาพกิจกรรมต่างๆ ศูนย์แพทยศาสตรศึกษาชั้นคลินิก
            </h2>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <Search
              className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2"
              aria-hidden="true"
            />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="ค้นหาภาพกิจกรรม สถานที่..."
              className="pl-8 pr-3 py-1.5 text-xs bg-white border border-sky-200 rounded-lg w-52"
            />
          </div>

          {role === 'admin' && onOpenAdminGallery && (
            <button
              type="button"
              onClick={onOpenAdminGallery}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-[#08347A] bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Settings2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>จัดการคลังภาพ (CRUD)</span>
            </button>
          )}
        </div>
      </div>

      {/* Category Filter */}
      <div className="flex flex-wrap items-center gap-1.5">
        {GALLERY_CATEGORIES.map((cat) => (
          <button
            key={cat}
            type="button"
            onClick={() => {
              setCategoryFilter(cat);
              setLightboxIndex(null);
            }}
            className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors cursor-pointer whitespace-nowrap ${
              categoryFilter === cat
                ? 'bg-[#08347A] text-white border-[#08347A]'
                : 'bg-white text-slate-700 border-sky-200 hover:bg-sky-50'
            }`}
          >
            {cat}
          </button>
        ))}
      </div>

      {filteredItems.length === 0 ? (
        <div className="py-12 text-center text-sm text-slate-500">
          ไม่พบภาพกิจกรรมในหมวดหมู่หรือคำค้นหาที่เลือก
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredItems.map((item, idx) => (
            <article
              key={item.id}
              className="rounded-2xl border border-sky-100 bg-white overflow-hidden flex flex-col justify-between group hover:border-[#0284C7]/70 transition-all shadow-xs"
            >
              <div>
                <button
                  type="button"
                  onClick={() => setLightboxIndex(idx)}
                  className="block w-full aspect-[4/3] bg-sky-50 overflow-hidden cursor-pointer text-left"
                  aria-label={`ขยายภาพ ${item.title}`}
                >
                  <ResilientImage
                    src={item.imageUrl}
                    alt={item.title}
                    className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />
                </button>
                <div className="p-5 space-y-2">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500">
                    <span className="font-semibold text-[#0284C7]">{item.category}</span>
                    <span aria-hidden="true">·</span>
                    <span className="tabular-nums">{item.dateLabel}</span>
                    {item.featured && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="font-semibold text-amber-700">กิจกรรมเด่น</span>
                      </>
                    )}
                  </div>
                  <h3 className="text-base font-bold text-[#04183B] leading-snug">
                    {item.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    {item.caption}
                  </p>
                </div>
              </div>

              <div className="px-5 py-3 bg-sky-50/60 border-t border-sky-100 flex items-center justify-between gap-2 text-[11px] text-slate-600">
                <span className="inline-flex items-center gap-1 truncate">
                  <MapPin className="w-3.5 h-3.5 text-[#0284C7] shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.location}</span>
                </span>
                <button
                  type="button"
                  onClick={() => setLightboxIndex(idx)}
                  className="font-semibold text-[#08347A] hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                >
                  ดูภาพขนาดใหญ่
                </button>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* Interactive Lightbox Modal */}
      {activeLightboxItem && lightboxIndex !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={activeLightboxItem.title}
        >
          <div className="bg-white rounded-2xl max-w-4xl w-full overflow-hidden shadow-2xl border border-sky-200 animate-med-fade-up">
            <div className="px-5 py-3.5 bg-[#04183B] text-white flex items-center justify-between gap-3">
              <div className="min-w-0">
                <div className="text-xs text-[#7DD3FC]">
                  {activeLightboxItem.category} · {activeLightboxItem.dateLabel} ({lightboxIndex + 1}/{filteredItems.length})
                </div>
                <div className="text-sm sm:text-base font-bold truncate">
                  {activeLightboxItem.title}
                </div>
              </div>
              <button
                type="button"
                onClick={() => setLightboxIndex(null)}
                aria-label="ปิดภาพขยาย"
                className="p-1.5 text-sky-200 hover:text-white rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="relative bg-slate-950 flex items-center justify-center max-h-[65vh] overflow-hidden">
              <ResilientImage
                src={activeLightboxItem.imageUrl}
                alt={activeLightboxItem.title}
                className="max-h-[65vh] w-auto object-contain"
              />
              {filteredItems.length > 1 && (
                <>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIndex(
                        (lightboxIndex - 1 + filteredItems.length) % filteredItems.length
                      )
                    }
                    aria-label="ภาพก่อนหน้า"
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-slate-900/75 text-white hover:bg-[#08347A] flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setLightboxIndex((lightboxIndex + 1) % filteredItems.length)
                    }
                    aria-label="ภาพถัดไป"
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-full bg-slate-900/75 text-white hover:bg-[#08347A] flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            <div className="p-5 space-y-2 bg-white">
              <p className="text-sm text-slate-700 leading-relaxed">
                {activeLightboxItem.caption}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                <span>สถานที่: {activeLightboxItem.location}</span>
                <span>หน่วยงานจัดกิจกรรม: {activeLightboxItem.organizerUnit}</span>
              </div>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
