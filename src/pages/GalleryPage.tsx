import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Film,
  Image as ImageIcon,
  Sparkles,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import type { GalleryItem } from '../types.ts';
import { GoldSeparator, MagneticButton } from '../components/LuxuryChrome.tsx';

function getEmbedVideoUrl(rawUrl: string): string | null {
  try {
    const u = new URL(rawUrl);
    const host = u.hostname.replace(/^www\./, '');
    if (host === 'youtube.com' || host === 'm.youtube.com') {
      if (u.pathname === '/watch') {
        const v = u.searchParams.get('v');
        return v ? `https://www.youtube.com/embed/${v}` : null;
      }
      if (u.pathname.startsWith('/shorts/') || u.pathname.startsWith('/embed/')) {
        const id = u.pathname.split('/')[2];
        return id ? `https://www.youtube.com/embed/${id}` : null;
      }
    }
    if (host === 'youtu.be') {
      const id = u.pathname.slice(1).split('/')[0];
      return id ? `https://www.youtube.com/embed/${id}` : null;
    }
    if (host === 'vimeo.com') {
      const id = u.pathname.slice(1).split('/')[0];
      return id && /^\d+$/.test(id) ? `https://player.vimeo.com/video/${id}` : null;
    }
  } catch {
    return null;
  }
  return null;
}

const CATEGORIES: Array<'All' | GalleryItem['category']> = [
  'All',
  'Testimonial',
  'Clinic & Care',
  'Formulations',
  'Events',
];

export const GalleryPage: React.FC = () => {
  const { settings } = useStore();
  const [typeFilter, setTypeFilter] = useState<'all' | 'video' | 'image'>('all');
  const [categoryFilter, setCategoryFilter] = useState<'All' | GalleryItem['category']>('All');
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);

  const items = useMemo(() => {
    const raw = Array.isArray(settings?.galleryItems) ? settings.galleryItems : [];
    return raw.filter((item) => item && item.published !== false && item.url);
  }, [settings?.galleryItems]);

  const filtered = useMemo(() => {
    return items.filter((item) => {
      if (typeFilter !== 'all' && item.mediaType !== typeFilter) return false;
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      return true;
    });
  }, [items, typeFilter, categoryFilter]);

  const imageItems = useMemo(
    () => filtered.filter((item) => item.mediaType === 'image'),
    [filtered],
  );

  useEffect(() => {
    if (lightboxIndex === null) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setLightboxIndex(null);
      else if (e.key === 'ArrowRight') {
        setLightboxIndex((prev) =>
          prev === null || imageItems.length === 0 ? null : (prev + 1) % imageItems.length,
        );
      } else if (e.key === 'ArrowLeft') {
        setLightboxIndex((prev) =>
          prev === null || imageItems.length === 0
            ? null
            : (prev - 1 + imageItems.length) % imageItems.length,
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxIndex, imageItems.length]);

  const activeLightboxItem =
    lightboxIndex !== null && imageItems[lightboxIndex] ? imageItems[lightboxIndex] : null;

  return (
    <div className="bg-transparent text-[#FFFFFF] pt-28 pb-20 min-h-screen px-4 sm:px-6">
      <div className="max-w-7xl mx-auto space-y-10">
        {/* Hero Header */}
        <div className="space-y-4">
          <p className="text-xs font-nav tracking-[0.22em] uppercase text-[#D4AF37] font-semibold">
            Atmiya Ayurveda · Patient Stories &amp; Clinic Moments
          </p>
          <h1 className="font-editorial text-4xl sm:text-5xl lg:text-6xl font-medium text-[#FFFFFF]">
            Clinic <span className="italic text-[#E7D3A1]">Gallery</span> &amp; Testimonials
          </h1>
          <p className="text-sm sm:text-base text-[#D6D1E0] max-w-2xl leading-relaxed">
            Real patient experiences, clinic glimpses from Andheri West &amp; Malad West, and
            thoughtfully crafted Ayurvedic formulations shared with consent.
          </p>
        </div>

        <GoldSeparator />

        {/* Filter Bar */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                { key: 'all', label: `All (${items.length})` },
                {
                  key: 'video',
                  label: `Videos (${items.filter((i) => i.mediaType === 'video').length})`,
                },
                {
                  key: 'image',
                  label: `Images (${items.filter((i) => i.mediaType === 'image').length})`,
                },
              ] as const
            ).map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => setTypeFilter(opt.key)}
                className={`min-h-[38px] px-4 py-1.5 rounded-full text-xs font-nav uppercase tracking-[0.12em] font-semibold transition ${
                  typeFilter === opt.key
                    ? 'plum-pill-btn'
                    : 'bg-white/[0.05] border border-white/20 text-[#E8DFD0] hover:border-[#D4AF37]/50'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {CATEGORIES.map((cat) => (
              <button
                key={cat}
                type="button"
                onClick={() => setCategoryFilter(cat)}
                className={`min-h-[34px] px-3.5 py-1 rounded-full text-[11px] font-nav uppercase tracking-[0.1em] transition ${
                  categoryFilter === cat
                    ? 'bg-[#D4AF37] text-[#1A0D20] font-bold'
                    : 'bg-white/[0.04] border border-white/15 text-[#D6D1E0] hover:border-[#D4AF37]/45'
                }`}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* Gallery Grid */}
        {filtered.length === 0 ? (
          <div className="obsidian-glass rounded-[28px] border border-white/20 p-10 sm:p-14 text-center space-y-5">
            <div className="w-14 h-14 mx-auto rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-center text-[#D4AF37]">
              <Sparkles className="w-6 h-6" />
            </div>
            <div className="space-y-2 max-w-lg mx-auto">
              <h2 className="font-editorial text-2xl sm:text-3xl text-[#FFFFFF]">
                {items.length === 0
                  ? 'Patient Stories & Gallery Coming Soon'
                  : 'No Media Matches This Filter'}
              </h2>
              <p className="text-sm text-[#D6D1E0] leading-relaxed">
                {items.length === 0
                  ? 'Our clinic team is curating verified patient testimonial videos and clinic photographs. Please check back shortly or book a consultation to speak with our physicians.'
                  : 'Try switching back to All media or selecting another category.'}
              </p>
            </div>
            <div className="flex flex-wrap justify-center gap-3 pt-2">
              {items.length > 0 ? (
                <button
                  type="button"
                  onClick={() => {
                    setTypeFilter('all');
                    setCategoryFilter('All');
                  }}
                  className="min-h-[44px] px-6 py-2.5 ivory-pill-btn text-xs font-nav font-semibold"
                >
                  Show All Media
                </button>
              ) : (
                <MagneticButton href="/consultations" variant="primary">
                  <span>Book a Consultation</span>
                  <ArrowRight className="w-4 h-4" />
                </MagneticButton>
              )}
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filtered.map((item) => {
              const embedUrl = item.mediaType === 'video' ? getEmbedVideoUrl(item.url) : null;
              const imgIdx =
                item.mediaType === 'image'
                  ? imageItems.findIndex((img) => img.id === item.id)
                  : -1;

              return (
                <article
                  key={item.id}
                  className="obsidian-glass rounded-[24px] overflow-hidden border border-white/20 hover:border-[#D4AF37]/55 transition flex flex-col justify-between"
                >
                  <div className="relative aspect-[4/3] bg-[#0B0610] overflow-hidden">
                    {item.mediaType === 'video' ? (
                      embedUrl ? (
                        <iframe
                          src={embedUrl}
                          title={item.title}
                          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                          allowFullScreen
                          className="w-full h-full border-0"
                        />
                      ) : (
                        <video
                          src={item.url}
                          controls
                          playsInline
                          preload="metadata"
                          className="w-full h-full object-cover bg-black"
                        />
                      )
                    ) : (
                      <button
                        type="button"
                        onClick={() => setLightboxIndex(imgIdx >= 0 ? imgIdx : 0)}
                        className="w-full h-full block group focus:outline-none"
                        aria-label={`View ${item.title}`}
                      >
                        <img
                          src={item.url}
                          alt={item.title}
                          loading="lazy"
                          decoding="async"
                          className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                        />
                      </button>
                    )}

                    <span className="pointer-events-none absolute top-3 left-3 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-[#0B0610]/80 backdrop-blur-md border border-[#D4AF37]/40 text-[10px] font-nav uppercase tracking-[0.12em] text-[#E7D3A1] font-semibold">
                      {item.mediaType === 'video' ? (
                        <Film className="w-3 h-3 text-[#D4AF37]" />
                      ) : (
                        <ImageIcon className="w-3 h-3 text-[#D4AF37]" />
                      )}
                      {item.category}
                    </span>
                  </div>

                  <div className="p-5 sm:p-6 space-y-2 flex-1 flex flex-col justify-between">
                    <div className="space-y-1.5">
                      <h2 className="font-editorial text-xl sm:text-2xl text-[#FFFFFF] leading-snug">
                        {item.title}
                      </h2>
                      {item.personName && (
                        <p className="text-xs font-nav uppercase tracking-[0.12em] text-[#D4AF37] font-semibold">
                          — {item.personName}
                        </p>
                      )}
                      {item.caption && (
                        <p className="text-sm text-[#D6D1E0] leading-relaxed pt-1">
                          {item.caption}
                        </p>
                      )}
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Image Lightbox */}
      {activeLightboxItem && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activeLightboxItem.title}
          className="fixed inset-0 z-[120] bg-black/90 backdrop-blur-md flex items-center justify-center p-4 sm:p-8"
          onClick={() => setLightboxIndex(null)}
        >
          <div
            className="relative max-w-4xl w-full obsidian-glass rounded-[28px] border border-[#D4AF37]/40 overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              onClick={() => setLightboxIndex(null)}
              aria-label="Close image preview"
              className="absolute top-4 right-4 z-10 w-10 h-10 rounded-full bg-black/70 border border-white/25 text-white hover:border-[#D4AF37] flex items-center justify-center"
            >
              <X className="w-5 h-5" />
            </button>

            {imageItems.length > 1 && (
              <>
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIndex((prev) =>
                      prev === null ? 0 : (prev - 1 + imageItems.length) % imageItems.length,
                    )
                  }
                  aria-label="Previous image"
                  className="absolute left-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-black/70 border border-white/25 text-white hover:border-[#D4AF37] flex items-center justify-center"
                >
                  <ChevronLeft className="w-5 h-5" />
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setLightboxIndex((prev) =>
                      prev === null ? 0 : (prev + 1) % imageItems.length,
                    )
                  }
                  aria-label="Next image"
                  className="absolute right-3 top-1/2 -translate-y-1/2 z-10 w-10 h-10 rounded-full bg-black/70 border border-white/25 text-white hover:border-[#D4AF37] flex items-center justify-center"
                >
                  <ChevronRight className="w-5 h-5" />
                </button>
              </>
            )}

            <div className="bg-black flex items-center justify-center max-h-[70vh]">
              <img
                src={activeLightboxItem.url}
                alt={activeLightboxItem.title}
                className="max-h-[70vh] w-auto object-contain"
              />
            </div>

            <div className="p-5 sm:p-6 space-y-1 border-t border-white/15">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h3 className="font-editorial text-2xl text-[#FFFFFF]">
                  {activeLightboxItem.title}
                </h3>
                <span className="text-[11px] font-nav uppercase tracking-[0.12em] text-[#D4AF37] font-semibold">
                  {activeLightboxItem.category}
                </span>
              </div>
              {activeLightboxItem.personName && (
                <p className="text-xs font-nav text-[#E7D3A1]">
                  — {activeLightboxItem.personName}
                </p>
              )}
              {activeLightboxItem.caption && (
                <p className="text-sm text-[#D6D1E0] pt-1">{activeLightboxItem.caption}</p>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
