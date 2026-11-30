import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
  Images,
  Link2,
  MapPin,
  Plus,
  Search,
  Settings2,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { PRESET_INSTITUTIONAL_IMAGES } from '../data/initialInstitutionalData';
import {
  ActivityGalleryCategory,
  ActivityGalleryItem,
  ActivityGalleryLink,
  UserRole,
} from '../types/medicalSchool';
import {
  compressAvatarFileToDataUrl,
  sanitizeAvatarUrlInput,
  sanitizeExternalLinkUrl,
} from '../utils/imageUtils';
import { ResilientImage } from './ResilientImage';

interface ActivityGalleryPanelProps {
  role: UserRole;
  isAuthenticated?: boolean;
  galleryItems: ActivityGalleryItem[];
  onSaveGalleryItems?: (next: ActivityGalleryItem[]) => void;
  onOpenAdminGallery?: () => void;
}

const GALLERY_CATEGORIES: Array<'ทั้งหมด' | ActivityGalleryCategory> = [
  'ทั้งหมด',
  'อบรม Simulation',
  'กิจกรรมวิชาการ',
  'บริการชุมชน/ปฐมนิเทศ',
  'ผลงานและรางวัล',
];

const SELECTABLE_CATEGORIES: ActivityGalleryCategory[] = [
  'อบรม Simulation',
  'กิจกรรมวิชาการ',
  'บริการชุมชน/ปฐมนิเทศ',
  'ผลงานและรางวัล',
];

function collectItemPhotos(item: ActivityGalleryItem): string[] {
  const photos = [item.imageUrl, ...(item.extraImageUrls ?? [])].filter(
    (u): u is string => typeof u === 'string' && u.trim().length > 0
  );
  return Array.from(new Set(photos));
}

export function ActivityGalleryPanel({
  role,
  isAuthenticated = false,
  galleryItems,
  onSaveGalleryItems,
  onOpenAdminGallery,
}: ActivityGalleryPanelProps) {
  const [categoryFilter, setCategoryFilter] = useState<'ทั้งหมด' | ActivityGalleryCategory>(
    'ทั้งหมด'
  );
  const [searchQuery, setSearchQuery] = useState('');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [lightboxPhotoIndex, setLightboxPhotoIndex] = useState<number>(0);

  // Quick Add / Link Upload Modal state (Admin)
  const [editorOpen, setEditorOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftCategory, setDraftCategory] = useState<ActivityGalleryCategory>('กิจกรรมวิชาการ');
  const [draftDateLabel, setDraftDateLabel] = useState('25 พ.ย. 2569');
  const [draftLocation, setDraftLocation] = useState(
    'อาคารศูนย์แพทยศาสตรศึกษาชั้นคลินิก รพ.สุรินทร์'
  );
  const [draftOrganizer, setDraftOrganizer] = useState(
    'ศูนย์แพทยศาสตรศึกษาชั้นคลินิก รพ.สุรินทร์'
  );
  const [draftCaption, setDraftCaption] = useState('');
  const [draftFeatured, setDraftFeatured] = useState(false);
  const [draftCoverUrl, setDraftCoverUrl] = useState('');
  const [draftExtraImages, setDraftExtraImages] = useState<string[]>([]);
  const [draftExternalLinks, setDraftExternalLinks] = useState<ActivityGalleryLink[]>([]);
  const [editorError, setEditorError] = useState<string | null>(null);

  const coverFileRef = useRef<HTMLInputElement | null>(null);
  const extraFileRef = useRef<HTMLInputElement | null>(null);

  const canManageGallery = Boolean(isAuthenticated && role === 'admin' && onSaveGalleryItems);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return galleryItems.filter((item) => {
      const matchCat = categoryFilter === 'ทั้งหมด' || item.category === categoryFilter;
      const matchSearch =
        !q ||
        item.title.toLowerCase().includes(q) ||
        item.caption.toLowerCase().includes(q) ||
        item.location.toLowerCase().includes(q) ||
        item.organizerUnit.toLowerCase().includes(q) ||
        (item.externalLinks ?? []).some((lnk) => lnk.label.toLowerCase().includes(q));
      return matchCat && matchSearch;
    });
  }, [galleryItems, categoryFilter, searchQuery]);

  const activeLightboxItem =
    lightboxIndex !== null ? filteredItems[lightboxIndex] ?? null : null;
  const activeAlbumPhotos = useMemo(
    () => (activeLightboxItem ? collectItemPhotos(activeLightboxItem) : []),
    [activeLightboxItem]
  );

  useEffect(() => {
    setLightboxPhotoIndex(0);
  }, [lightboxIndex]);

  useEffect(() => {
    if (lightboxIndex === null) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxIndex(null);
      } else if (e.key === 'ArrowRight') {
        if (activeAlbumPhotos.length > 1 && lightboxPhotoIndex < activeAlbumPhotos.length - 1) {
          setLightboxPhotoIndex((p) => p + 1);
        } else {
          setLightboxIndex((prev) =>
            prev === null ? null : (prev + 1) % filteredItems.length
          );
        }
      } else if (e.key === 'ArrowLeft') {
        if (activeAlbumPhotos.length > 1 && lightboxPhotoIndex > 0) {
          setLightboxPhotoIndex((p) => p - 1);
        } else {
          setLightboxIndex((prev) =>
            prev === null ? null : (prev - 1 + filteredItems.length) % filteredItems.length
          );
        }
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [lightboxIndex, lightboxPhotoIndex, activeAlbumPhotos.length, filteredItems.length]);

  const openCreateModal = () => {
    setEditingId(null);
    setDraftTitle('');
    setDraftCategory('กิจกรรมวิชาการ');
    setDraftDateLabel('25 พ.ย. 2569');
    setDraftLocation('อาคารศูนย์แพทยศาสตรศึกษาชั้นคลินิก รพ.สุรินทร์');
    setDraftOrganizer('ศูนย์แพทยศาสตรศึกษาชั้นคลินิก รพ.สุรินทร์');
    setDraftCaption('');
    setDraftFeatured(false);
    setDraftCoverUrl(PRESET_INSTITUTIONAL_IMAGES[0]?.url ?? '');
    setDraftExtraImages(['']);
    setDraftExternalLinks([{ label: 'ดูอัลบั้มภาพเพิ่มเติม (Google Drive / Photos)', url: '' }]);
    setEditorError(null);
    setEditorOpen(true);
  };

  const openEditLinksModal = (item: ActivityGalleryItem) => {
    setEditingId(item.id);
    setDraftTitle(item.title);
    setDraftCategory(item.category);
    setDraftDateLabel(item.dateLabel);
    setDraftLocation(item.location);
    setDraftOrganizer(item.organizerUnit);
    setDraftCaption(item.caption);
    setDraftFeatured(Boolean(item.featured));
    setDraftCoverUrl(item.imageUrl);
    setDraftExtraImages(
      item.extraImageUrls && item.extraImageUrls.length > 0 ? [...item.extraImageUrls] : ['']
    );
    setDraftExternalLinks(
      item.externalLinks && item.externalLinks.length > 0
        ? item.externalLinks.map((lnk) => ({ ...lnk }))
        : [{ label: 'ดูอัลบั้มภาพเพิ่มเติม (Google Drive / Photos)', url: '' }]
    );
    setEditorError(null);
    setEditorOpen(true);
  };

  const handleSaveEditor = (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveGalleryItems) return;
    setEditorError(null);

    const titleTrimmed = draftTitle.trim();
    if (!titleTrimmed) {
      setEditorError('กรุณาระบุหัวข้อภาพกิจกรรม');
      return;
    }

    const cleanCover = sanitizeAvatarUrlInput(draftCoverUrl);
    if (!cleanCover) {
      setEditorError(
        'กรุณาระบุลิงก์ภาพปกที่ถูกต้อง (รองรับ https://, http://, ./, / หรืออัปโหลดไฟล์)'
      );
      return;
    }

    const cleanExtraImages: string[] = [];
    for (const rawImg of draftExtraImages) {
      const t = rawImg.trim();
      if (!t) continue;
      const sanitized = sanitizeAvatarUrlInput(t);
      if (!sanitized) {
        setEditorError(`ลิงก์รูปภาพเพิ่มเติมไม่ถูกต้อง: ${t}`);
        return;
      }
      if (sanitized !== cleanCover && !cleanExtraImages.includes(sanitized)) {
        cleanExtraImages.push(sanitized);
      }
    }

    const cleanExternalLinks: ActivityGalleryLink[] = [];
    for (const lnk of draftExternalLinks) {
      const u = lnk.url.trim();
      if (!u) continue;
      const sanitizedUrl = sanitizeExternalLinkUrl(u);
      if (!sanitizedUrl) {
        setEditorError(`ลิงก์ภายนอกไม่ถูกต้อง (ต้องขึ้นต้นด้วย https:// หรือ http://): ${u}`);
        return;
      }
      cleanExternalLinks.push({
        label: lnk.label.trim() || 'ดูอัลบั้ม / ลิงก์เพิ่มเติม',
        url: sanitizedUrl,
      });
    }

    const nextItem: ActivityGalleryItem = {
      id: editingId ?? `gal-${Date.now()}`,
      title: titleTrimmed,
      category: draftCategory,
      dateLabel: draftDateLabel.trim() || 'พ.ย. 2569',
      location: draftLocation.trim() || 'ศูนย์แพทยศาสตรศึกษาชั้นคลินิก รพ.สุรินทร์',
      organizerUnit: draftOrganizer.trim() || 'ศูนย์แพทยศาสตรศึกษาชั้นคลินิก รพ.สุรินทร์',
      caption: draftCaption.trim() || titleTrimmed,
      imageUrl: cleanCover,
      featured: draftFeatured,
      extraImageUrls: cleanExtraImages.length > 0 ? cleanExtraImages : undefined,
      externalLinks: cleanExternalLinks.length > 0 ? cleanExternalLinks : undefined,
    };

    if (editingId) {
      onSaveGalleryItems(
        galleryItems.map((item) => (item.id === editingId ? nextItem : item))
      );
    } else {
      onSaveGalleryItems([nextItem, ...galleryItems]);
    }
    setEditorOpen(false);
  };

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

          {canManageGallery && (
            <button
              type="button"
              onClick={openCreateModal}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#0F766E] hover:bg-[#0D625C] rounded-lg cursor-pointer whitespace-nowrap"
            >
              <Link2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>อัปลิงก์ / เพิ่มภาพกิจกรรม</span>
            </button>
          )}

          {canManageGallery && onOpenAdminGallery && (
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
          {filteredItems.map((item, idx) => {
            const albumPhotos = collectItemPhotos(item);
            const links = item.externalLinks ?? [];

            return (
              <article
                key={item.id}
                className="rounded-2xl border border-sky-100 bg-white overflow-hidden flex flex-col justify-between group hover:border-[#0284C7]/70 transition-all shadow-xs"
              >
                <div>
                  <button
                    type="button"
                    onClick={() => setLightboxIndex(idx)}
                    className="relative block w-full aspect-[4/3] bg-sky-50 overflow-hidden cursor-pointer text-left"
                    aria-label={`ขยายภาพ ${item.title}`}
                  >
                    <ResilientImage
                      src={item.imageUrl}
                      alt={item.title}
                      className="w-full h-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                    />
                    {albumPhotos.length > 1 && (
                      <span className="absolute bottom-2.5 right-2.5 inline-flex items-center gap-1 px-2 py-1 text-[11px] font-semibold bg-[#04183B]/85 text-white rounded-md backdrop-blur-xs">
                        <Images className="w-3 h-3 text-[#38BDF8]" aria-hidden="true" />
                        <span className="tabular-nums">{albumPhotos.length} ภาพ</span>
                      </span>
                    )}
                  </button>
                  <div className="p-5 space-y-2.5">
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

                    {links.length > 0 && (
                      <div className="pt-1 flex flex-wrap gap-1.5">
                        {links.map((lnk, linkIdx) => (
                          <a
                            key={`${item.id}-lnk-${linkIdx}`}
                            href={lnk.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#08347A] bg-sky-50 hover:bg-sky-100 border border-sky-200 rounded-md transition-colors"
                          >
                            <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
                            <span className="truncate max-w-[200px]">{lnk.label}</span>
                          </a>
                        ))}
                      </div>
                    )}
                  </div>
                </div>

                <div className="px-5 py-3 bg-sky-50/60 border-t border-sky-100 flex items-center justify-between gap-2 text-[11px] text-slate-600">
                  <span className="inline-flex items-center gap-1 truncate min-w-0">
                    <MapPin className="w-3.5 h-3.5 text-[#0284C7] shrink-0" aria-hidden="true" />
                    <span className="truncate">{item.location}</span>
                  </span>
                  <div className="flex items-center gap-2.5 shrink-0">
                    {canManageGallery && (
                      <button
                        type="button"
                        onClick={() => openEditLinksModal(item)}
                        className="inline-flex items-center gap-1 font-semibold text-[#0F766E] hover:underline whitespace-nowrap cursor-pointer"
                      >
                        <Link2 className="w-3 h-3" aria-hidden="true" />
                        <span>อัปลิงก์/เพิ่มรูป</span>
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => setLightboxIndex(idx)}
                      className="font-semibold text-[#08347A] hover:underline whitespace-nowrap cursor-pointer"
                    >
                      ดูภาพขนาดใหญ่
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Interactive Multi-Photo Lightbox Modal */}
      {activeLightboxItem && lightboxIndex !== null && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/85 backdrop-blur-sm p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={activeLightboxItem.title}
        >
          <div className="bg-white rounded-2xl max-w-4xl w-full overflow-hidden shadow-2xl border border-sky-200 animate-med-fade-up max-h-[92vh] flex flex-col">
            <div className="px-5 py-3.5 bg-[#04183B] text-white flex items-center justify-between gap-3 shrink-0">
              <div className="min-w-0">
                <div className="text-xs text-[#7DD3FC]">
                  {activeLightboxItem.category} · {activeLightboxItem.dateLabel} · อัลบั้ม{' '}
                  {lightboxIndex + 1}/{filteredItems.length}
                  {activeAlbumPhotos.length > 1
                    ? ` (ภาพที่ ${lightboxPhotoIndex + 1}/${activeAlbumPhotos.length})`
                    : ''}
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

            <div className="relative bg-slate-950 flex items-center justify-center max-h-[55vh] overflow-hidden shrink-0">
              <ResilientImage
                src={activeAlbumPhotos[lightboxPhotoIndex] ?? activeLightboxItem.imageUrl}
                alt={activeLightboxItem.title}
                className="max-h-[55vh] w-auto object-contain"
              />
              {(filteredItems.length > 1 || activeAlbumPhotos.length > 1) && (
                <>
                  <button
                    type="button"
                    onClick={() => {
                      if (activeAlbumPhotos.length > 1 && lightboxPhotoIndex > 0) {
                        setLightboxPhotoIndex((p) => p - 1);
                      } else {
                        setLightboxIndex(
                          (lightboxIndex - 1 + filteredItems.length) % filteredItems.length
                        );
                      }
                    }}
                    aria-label="ภาพก่อนหน้า"
                    className="absolute left-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-xl bg-slate-900/80 text-white hover:bg-[#08347A] flex items-center justify-center cursor-pointer"
                  >
                    <ChevronLeft className="w-5 h-5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      if (
                        activeAlbumPhotos.length > 1 &&
                        lightboxPhotoIndex < activeAlbumPhotos.length - 1
                      ) {
                        setLightboxPhotoIndex((p) => p + 1);
                      } else {
                        setLightboxIndex((lightboxIndex + 1) % filteredItems.length);
                      }
                    }}
                    aria-label="ภาพถัดไป"
                    className="absolute right-3 top-1/2 -translate-y-1/2 w-10 h-10 rounded-xl bg-slate-900/80 text-white hover:bg-[#08347A] flex items-center justify-center cursor-pointer"
                  >
                    <ChevronRight className="w-5 h-5" />
                  </button>
                </>
              )}
            </div>

            {activeAlbumPhotos.length > 1 && (
              <div className="px-5 py-2.5 bg-slate-900 flex items-center gap-2 overflow-x-auto shrink-0">
                {activeAlbumPhotos.map((photoUrl, pIdx) => (
                  <button
                    key={`${photoUrl}-${pIdx}`}
                    type="button"
                    onClick={() => setLightboxPhotoIndex(pIdx)}
                    aria-label={`ดูภาพที่ ${pIdx + 1}`}
                    className={`w-16 h-12 rounded-lg overflow-hidden border-2 shrink-0 cursor-pointer transition-all ${
                      lightboxPhotoIndex === pIdx
                        ? 'border-[#38BDF8] ring-2 ring-[#38BDF8]/40'
                        : 'border-slate-700 opacity-70 hover:opacity-100'
                    }`}
                  >
                    <ResilientImage
                      src={photoUrl}
                      alt={`${activeLightboxItem.title} #${pIdx + 1}`}
                      className="w-full h-full object-cover"
                    />
                  </button>
                ))}
              </div>
            )}

            <div className="p-5 space-y-3 bg-white overflow-y-auto">
              <p className="text-sm text-slate-700 leading-relaxed">
                {activeLightboxItem.caption}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-slate-500">
                <span>สถานที่: {activeLightboxItem.location}</span>
                <span>หน่วยงานจัดกิจกรรม: {activeLightboxItem.organizerUnit}</span>
              </div>
              {activeLightboxItem.externalLinks && activeLightboxItem.externalLinks.length > 0 && (
                <div className="pt-2 border-t border-slate-100 flex flex-wrap items-center gap-2">
                  <span className="text-xs font-semibold text-slate-600">ลิงก์เพิ่มเติม:</span>
                  {activeLightboxItem.externalLinks.map((lnk, idx) => (
                    <a
                      key={`lb-lnk-${idx}`}
                      href={lnk.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#08347A] hover:bg-[#0D58CF] rounded-lg transition-colors"
                    >
                      <ExternalLink className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>{lnk.label}</span>
                    </a>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Quick Admin Modal: Upload Images / Add External Links */}
      {editorOpen && canManageGallery && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/65 backdrop-blur-xs p-3 sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label="อัปลิงก์และเพิ่มภาพกิจกรรม"
        >
          <div className="bg-white rounded-2xl max-w-2xl w-full max-h-[90vh] flex flex-col overflow-hidden shadow-2xl border border-sky-200">
            <div className="px-5 py-4 bg-[#04183B] text-white flex items-center justify-between gap-3 shrink-0">
              <div className="flex items-center gap-2.5">
                <Link2 className="w-5 h-5 text-[#38BDF8]" aria-hidden="true" />
                <div>
                  <h3 className="text-sm sm:text-base font-bold">
                    {editingId
                      ? 'อัปลิงก์และเพิ่มรูปในอัลบั้มกิจกรรม'
                      : 'เพิ่มภาพกิจกรรมใหม่ / อัปลิงก์เพิ่มเติม'}
                  </h3>
                  <p className="text-[11px] text-sky-200">
                    รองรับการอัปโหลดรูปภาพ วางลิงก์รูปภาพหลายภาพ และแนบลิงก์อัลบั้ม/วิดีโอภายนอก
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setEditorOpen(false)}
                aria-label="ปิดหน้าต่าง"
                className="p-1.5 text-sky-200 hover:text-white rounded-lg hover:bg-white/10 cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEditor} className="p-5 space-y-5 overflow-y-auto">
              {/* Cover Image */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-slate-800">
                    ภาพปกกิจกรรมหลัก (URL หรืออัปโหลดไฟล์)
                  </span>
                  <div className="flex items-center gap-1.5">
                    <input
                      ref={coverFileRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        try {
                          setEditorError(null);
                          const dataUrl = await compressAvatarFileToDataUrl(file, 960, 0.84);
                          setDraftCoverUrl(dataUrl);
                        } catch (err) {
                          setEditorError(
                            err instanceof Error ? err.message : 'ไม่สามารถอัปโหลดรูปได้'
                          );
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => coverFileRef.current?.click()}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-white bg-[#08347A] hover:bg-[#0D58CF] rounded-lg cursor-pointer"
                    >
                      <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>อัปโหลดภาพปก</span>
                    </button>
                  </div>
                </div>

                <div className="flex items-center gap-3">
                  <div className="w-24 h-16 rounded-lg overflow-hidden bg-slate-200 border border-slate-300 shrink-0">
                    {draftCoverUrl.trim() ? (
                      <ResilientImage
                        src={draftCoverUrl}
                        alt={draftTitle || 'ตัวอย่างภาพปก'}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center text-[10px] text-slate-500">
                        ไม่มีภาพ
                      </div>
                    )}
                  </div>
                  <input
                    type="text"
                    value={draftCoverUrl}
                    onChange={(e) => setDraftCoverUrl(e.target.value)}
                    placeholder="วาง URL ภาพปก (https://... หรือ ./assets/...)"
                    className="flex-1 px-3 py-2 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                  />
                </div>
              </div>

              {/* Extra Photo Links */}
              <div className="rounded-xl border border-sky-200 bg-sky-50/40 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-[#04183B]">
                      ลิงก์รูปภาพเพิ่มเติมในอัลบั้ม ({draftExtraImages.filter((u) => u.trim()).length} รูป)
                    </div>
                    <div className="text-[11px] text-slate-500">
                      ผู้เข้าชมสามารถกดเลื่อนดูทุกภาพในหน้าต่างขยายได้
                    </div>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <input
                      ref={extraFileRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = '';
                        if (!file) return;
                        try {
                          setEditorError(null);
                          const dataUrl = await compressAvatarFileToDataUrl(file, 960, 0.84);
                          setDraftExtraImages((prev) => [
                            ...prev.filter((u) => u.trim().length > 0),
                            dataUrl,
                          ]);
                        } catch (err) {
                          setEditorError(
                            err instanceof Error ? err.message : 'ไม่สามารถอัปโหลดรูปได้'
                          );
                        }
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => extraFileRef.current?.click()}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-medium text-[#08347A] bg-white border border-sky-200 hover:bg-sky-50 rounded-lg cursor-pointer"
                    >
                      <Upload className="w-3 h-3" aria-hidden="true" />
                      <span>อัปโหลดรูปเพิ่ม</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => setDraftExtraImages((prev) => [...prev, ''])}
                      className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-white bg-[#0F766E] hover:bg-[#0D625C] rounded-lg cursor-pointer"
                    >
                      <Plus className="w-3 h-3" aria-hidden="true" />
                      <span>เพิ่มช่องลิงก์รูป</span>
                    </button>
                  </div>
                </div>

                <div className="space-y-2">
                  {draftExtraImages.map((imgUrl, idx) => (
                    <div key={`extra-img-${idx}`} className="flex items-center gap-2">
                      <input
                        type="text"
                        value={imgUrl}
                        onChange={(e) => {
                          const val = e.target.value;
                          setDraftExtraImages((prev) =>
                            prev.map((item, i) => (i === idx ? val : item))
                          );
                        }}
                        placeholder={`ลิงก์รูปเพิ่มเติม #${idx + 1} (https://...)`}
                        className="flex-1 px-3 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setDraftExtraImages((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label="ลบช่องลิงก์รูปนี้"
                        className="p-1.5 text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* External Album / Video / Drive Links */}
              <div className="rounded-xl border border-teal-200 bg-teal-50/30 p-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <div className="text-xs font-semibold text-[#04183B]">
                      ลิงก์ภายนอกเพิ่มเติม (อัลบั้ม Google Photos / Drive / Facebook / YouTube)
                    </div>
                    <div className="text-[11px] text-slate-500">
                      แสดงเป็นปุ่มให้ผู้เข้าชมกดเปิดดูอัลบั้มเต็ม วิดีโอ หรือเอกสารประกอบกิจกรรม
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      setDraftExternalLinks((prev) => [
                        ...prev,
                        { label: 'ดูลิงก์เพิ่มเติม', url: '' },
                      ])
                    }
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-[11px] font-semibold text-white bg-[#08347A] hover:bg-[#0D58CF] rounded-lg cursor-pointer"
                  >
                    <Plus className="w-3 h-3" aria-hidden="true" />
                    <span>เพิ่มลิงก์ภายนอก</span>
                  </button>
                </div>

                <div className="space-y-2">
                  {draftExternalLinks.map((lnk, idx) => (
                    <div
                      key={`ext-lnk-${idx}`}
                      className="grid grid-cols-1 sm:grid-cols-12 gap-2 items-center"
                    >
                      <input
                        type="text"
                        value={lnk.label}
                        onChange={(e) => {
                          const val = e.target.value;
                          setDraftExternalLinks((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, label: val } : item))
                          );
                        }}
                        placeholder="ชื่อปุ่มลิงก์ (เช่น อัลบั้ม Google Drive)"
                        className="sm:col-span-5 px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg"
                      />
                      <input
                        type="text"
                        value={lnk.url}
                        onChange={(e) => {
                          const val = e.target.value;
                          setDraftExternalLinks((prev) =>
                            prev.map((item, i) => (i === idx ? { ...item, url: val } : item))
                          );
                        }}
                        placeholder="https://drive.google.com/... หรือ https://..."
                        className="sm:col-span-6 px-3 py-1.5 text-xs font-mono bg-white border border-slate-300 rounded-lg"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setDraftExternalLinks((prev) => prev.filter((_, i) => i !== idx))
                        }
                        aria-label="ลบลิงก์ภายนอกนี้"
                        className="sm:col-span-1 inline-flex items-center justify-center p-1.5 text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 rounded-lg cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>

              {/* Activity Metadata */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    หัวข้อภาพกิจกรรม <span className="text-rose-600">*</span>
                  </label>
                  <input
                    type="text"
                    required
                    value={draftTitle}
                    onChange={(e) => setDraftTitle(e.target.value)}
                    placeholder="เช่น โครงการอบรม Simulation Ward Round"
                    className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    หมวดหมู่กิจกรรม
                  </label>
                  <select
                    value={draftCategory}
                    onChange={(e) => setDraftCategory(e.target.value as ActivityGalleryCategory)}
                    className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg"
                  >
                    {SELECTABLE_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    วันที่จัดกิจกรรม
                  </label>
                  <input
                    type="text"
                    value={draftDateLabel}
                    onChange={(e) => setDraftDateLabel(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">สถานที่</label>
                  <input
                    type="text"
                    value={draftLocation}
                    onChange={(e) => setDraftLocation(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    หน่วยงานผู้จัด
                  </label>
                  <input
                    type="text"
                    value={draftOrganizer}
                    onChange={(e) => setDraftOrganizer(e.target.value)}
                    className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    คำบรรยายภาพกิจกรรม
                  </label>
                  <textarea
                    rows={2}
                    value={draftCaption}
                    onChange={(e) => setDraftCaption(e.target.value)}
                    placeholder="รายละเอียดสั้นๆ ของกิจกรรม..."
                    className="w-full px-3 py-2 text-xs sm:text-sm bg-white border border-slate-300 rounded-lg"
                  />
                </div>

                <div className="sm:col-span-2">
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-800 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={draftFeatured}
                      onChange={(e) => setDraftFeatured(e.target.checked)}
                      className="rounded border-slate-300 text-[#0F766E]"
                    />
                    <span>ปักหมุดเป็นกิจกรรมเด่น (Featured)</span>
                  </label>
                </div>
              </div>

              {editorError && (
                <div className="text-xs font-medium text-rose-700 bg-rose-50 border border-rose-200 rounded-lg px-3 py-2">
                  {editorError}
                </div>
              )}

              <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setEditorOpen(false)}
                  className="px-4 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
                >
                  ยกเลิก
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 text-xs font-semibold text-white bg-[#08347A] hover:bg-[#0D58CF] rounded-lg cursor-pointer"
                >
                  {editingId ? 'บันทึกภาพและลิงก์เพิ่มเติม' : 'เพิ่มภาพกิจกรรม'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
