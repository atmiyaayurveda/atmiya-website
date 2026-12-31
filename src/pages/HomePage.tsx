import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  Instagram,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Sparkles,
} from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { RelatedGuidesBar } from '../components/RelatedGuidesBar.tsx';
import type { Product } from '../types.ts';
import {
  formatClinicAddress,
  formatClinicHours,
  hasVerifiedMapsUrl,
} from '../utils/display.ts';
import { trackEvent } from '../utils/analytics.ts';
import { AeoFaqSection } from '../components/AeoFaqSection.tsx';
import { DoctorPortraitFrame } from '../components/BotanicalArt.tsx';
import { ComingSoonSection } from '../components/ComingSoonSection.tsx';
import { CountingStatsSection } from '../components/CountingStatsSection.tsx';
import { GeneralEnquiryForm } from '../components/GeneralEnquiryForm.tsx';
import { HerbShowcase3D } from '../components/HerbShowcase3D.tsx';
import { HeroSection } from '../components/HeroSection.tsx';
import { GoldSeparator, MagneticButton, RevealSupport } from '../components/LuxuryChrome.tsx';
import { ProductCard } from '../components/ProductCard.tsx';
import { ShopComingSoon } from '../components/ShopComingSoon.tsx';
import { ApothecaryPreorderCountdown } from '../components/ApothecaryPreorderCountdown.tsx';

const SHOWCASE_HERB_META: Array<{
  variant: 'ashwagandha' | 'jatamansi' | 'pudina' | 'guduchi';
  modelUrl: string;
  doshaTag: string;
  partLabel: string;
  fallbackName: string;
  fallbackBotanical: string;
  fallbackContext: string;
}> = [
  {
    variant: 'ashwagandha',
    modelUrl: '/models/ashwagandha.glb',
    doshaTag: 'Balances Vata & Kapha',
    partLabel: 'Root (Moola)',
    fallbackName: 'Ashwagandha',
    fallbackBotanical: 'Withania somnifera',
    fallbackContext:
      'Revered in classical Ayurvedic texts as a Rasayana (rejuvenative tonic), Ashwagandha root is traditionally valued for supporting resilience to everyday stress, calm nervous system balance, and physical vitality.',
  },
  {
    variant: 'jatamansi',
    modelUrl: '/models/jatamansi.glb',
    doshaTag: 'Calms Vata & Pitta',
    partLabel: 'Rhizome & Root',
    fallbackName: 'Jatamansi',
    fallbackBotanical: 'Nardostachys jatamansi',
    fallbackContext:
      'An aromatic high-altitude Himalayan root traditionally used in Ayurveda for grounding, restful sleep routines, and emotional stillness.',
  },
  {
    variant: 'pudina',
    modelUrl: '/models/pudina.glb',
    doshaTag: 'Cools Pitta & Kapha',
    partLabel: 'Leaf (Patra)',
    fallbackName: 'Pudina',
    fallbackBotanical: 'Mentha spicata',
    fallbackContext:
      'Cooling aromatic foliage traditionally appreciated in Ayurvedic culinary and apothecary practice for gentle digestive comfort and freshness.',
  },
  {
    variant: 'guduchi',
    modelUrl: '/models/guduchi.glb',
    doshaTag: 'Tridosha Rasayana',
    partLabel: 'Stem (Kanda)',
    fallbackName: 'Guduchi',
    fallbackBotanical: 'Tinospora cordifolia',
    fallbackContext:
      'Known in classical treatises as Amrita, traditionally referenced for supporting systemic balance, seasonal adaptability, and gentle digestive harmony.',
  },
];

export const HomePage: React.FC = () => {
  const { products, herbs, doctors, articles, settings, navigate, setActiveDoctor, refreshCatalog } = useStore();
  const [activeHerbIndex, setActiveHerbIndex] = useState(0);
  const herbScrollRef = useRef<HTMLDivElement>(null);
  const herbCardRefs = useRef<Array<HTMLDivElement | null>>([]);

  const handleHerbScroll = () => {
    const container = herbScrollRef.current;
    if (!container || typeof window === 'undefined' || window.innerWidth >= 1024) return;
    const center = container.scrollLeft + container.clientWidth / 2;
    let closestIdx = 0;
    let minDist = Infinity;
    herbCardRefs.current.forEach((card, idx) => {
      if (!card) return;
      const cardCenter = card.offsetLeft + card.offsetWidth / 2;
      const dist = Math.abs(center - cardCenter);
      if (dist < minDist) {
        minDist = dist;
        closestIdx = idx;
      }
    });
    setActiveHerbIndex((prev) => (prev !== closestIdx ? closestIdx : prev));
  };

  const featuredProducts = useMemo(() => {
    const sorted = [...products].sort((a, b) => a.name.localeCompare(b.name));
    const featuredIds = settings.featuredProductIds;
    if (Array.isArray(featuredIds) && featuredIds.length > 0) {
      const featuredMap = new Map(products.map((p) => [p.id, p]));
      const featuredList = featuredIds
        .map((id) => featuredMap.get(id))
        .filter((p): p is Product => Boolean(p));
      if (featuredList.length > 0) {
        return featuredList;
      }
    }
    return sorted.slice(0, 3);
  }, [products, settings.featuredProductIds]);

  const showcaseHerbs = useMemo(() => {
    return SHOWCASE_HERB_META.map((meta) => {
      const match = herbs.find((h) => h.visualVariant === meta.variant);
      return {
        id: match?.id || `herb-${meta.variant}`,
        commonName: match?.commonName || meta.fallbackName,
        botanicalName: match?.botanicalName || meta.fallbackBotanical,
        plantPartUsed: match?.plantPartUsed || meta.partLabel,
        traditionalContext: (match?.traditionalContext || meta.fallbackContext).replace(/^Clasically\b/, 'Classically'),
        associatedProductSlug: match?.associatedProductSlug || null,
        visualVariant: meta.variant,
        modelUrl: meta.modelUrl,
        doshaTag: meta.doshaTag,
        partLabel: meta.partLabel,
      };
    });
  }, [herbs]);

  const activeHerb = showcaseHerbs[activeHerbIndex] || showcaseHerbs[0];

  const hasVerifiedMap = hasVerifiedMapsUrl(settings.googleMapsUrl);
  const clinicAddressText = formatClinicAddress(settings.clinicAddress);
  const clinicHoursText = formatClinicHours(settings.clinicHours);

  return (
    <div className="relative">
      {/* SECTION 01 — FULL-SCREEN BOTANICAL LUXURY 3D HERO */}
      <HeroSection />

      {/* SECTION 02 — PLUM TRUST STRIP */}
      <section
        aria-label="Atmiya Ayurveda Commitments"
        className="bg-[#231128] text-[#F7F2E8] border-y border-[rgba(247,242,232,0.14)] py-6 px-4 sm:px-6"
      >
        <div className="max-w-7xl mx-auto grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 lg:gap-8">
          {[
            {
              title: 'Lab tested for purity',
              note: 'Independent heavy metal screening.',
              icon: (
                <svg width="20" height="20" viewBox="0 0 28 28" fill="none" aria-hidden="true">
                  <path
                    d="M10 4H18M11 4V11L6 21C5.4 22.2 6.3 24 7.7 24H20.3C21.7 24 22.6 22.2 22 21L17 11V4"
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                    strokeLinejoin="round"
                  />
                  <path d="M8.5 18H19.5" stroke="#D4AF37" strokeWidth="1.5" />
                </svg>
              ),
            },
            {
              title: 'Scientific herbal extracts',
              note: 'Thoughtfully sourced classical botanicals.',
              icon: (
                <svg width="20" height="20" viewBox="0 0 28 28" fill="none" aria-hidden="true">
                  <path
                    d="M14 4C17 10 17 16 14 22C11 16 11 10 14 4Z"
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                  />
                  <path
                    d="M14 22C8 19 5 15 4 10C9 11 12 15 14 22Z"
                    stroke="#D4AF37"
                    strokeWidth="1.5"
                  />
                  <path
                    d="M14 22C20 19 23 15 24 10C19 11 16 15 14 22Z"
                    stroke="#D4AF37"
                    strokeWidth="1.5"
                  />
                </svg>
              ),
            },
            {
              title: 'No preservatives',
              note: 'Clean batches without harsh fillers.',
              icon: (
                <svg width="20" height="20" viewBox="0 0 28 28" fill="none" aria-hidden="true">
                  <circle cx="14" cy="14" r="9.5" stroke="#FFFFFF" strokeWidth="1.5" />
                  <path
                    d="M9.5 14.5L12.5 17.5L18.5 10.5"
                    stroke="#D4AF37"
                    strokeWidth="1.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              ),
            },
            {
              title: 'Personalised guidance',
              note: 'Led by M.D. Ayurvedic physicians.',
              icon: (
                <svg width="20" height="20" viewBox="0 0 28 28" fill="none" aria-hidden="true">
                  <path
                    d="M14 23C14 23 5 17.5 5 11C5 7.7 7.6 5.5 10.5 5.5C12.3 5.5 13.4 6.5 14 7.6C14.6 6.5 15.7 5.5 17.5 5.5C20.4 5.5 23 7.7 23 11C23 17.5 14 23 14 23Z"
                    stroke="#FFFFFF"
                    strokeWidth="1.5"
                  />
                  <circle cx="14" cy="12" r="2" stroke="#D4AF37" strokeWidth="1.5" />
                </svg>
              ),
            },
          ].map((item) => (
            <div key={item.title} className="flex items-start gap-3">
              <div className="shrink-0 w-10 h-10 rounded-full bg-[#2F1837] border border-[rgba(197,160,89,0.32)] flex items-center justify-center">
                {item.icon}
              </div>
              <div>
                <h2 className="text-sm font-nav font-medium text-[#F7F2E8] leading-snug">
                  {item.title}
                </h2>
                <p className="text-xs font-body text-[#D4CAD8] mt-0.5 leading-snug">
                  {item.note}
                </p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* SECTION 03 — STICKY SPLIT SHOWCASE WITH INTERACTIVE 3D HERBS */}
      <section
        id="botanical-exhibition"
        className="bg-[#231128] text-[#F7F2E8] py-20 sm:py-24 px-4 sm:px-6"
      >
        <div className="max-w-7xl mx-auto">
          <div className="max-w-3xl mb-12">
            <p className="text-xs font-nav tracking-[0.08em] text-[#DFC285] font-medium">
              The Art of Ayurveda
            </p>
            <h2 className="font-editorial text-4xl sm:text-6xl font-medium text-[#F7F2E8] mt-2">
              Nature. <span className="text-[#DFC285]">Knowledge.</span> Care.
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
            {/* Left Sticky 3D Showcase Box */}
            {activeHerb && (
              <div
                data-lg-surface="0"
                data-lg-light="0"
                data-lg-veil="0.9"
                className="lg:col-span-6 lg:sticky lg:top-24 z-[20] rounded-[24px] p-5 sm:p-6 border border-white/25 overflow-hidden"
              >
                <div className="relative z-[2] flex flex-col">
                  <div className="relative w-full h-[320px] sm:h-[420px] rounded-2xl overflow-hidden">
                    <HerbShowcase3D
                      modelUrl={activeHerb.modelUrl}
                      fallbackVariant={activeHerb.visualVariant}
                    />
                  </div>

                  <div className="pt-4 mt-2 border-t border-white/15 flex flex-wrap items-baseline justify-between gap-2">
                    <div>
                      <p className="text-xs font-nav text-[#D4AF37] font-medium">
                        {String(activeHerbIndex + 1).padStart(2, '0')} · {activeHerb.partLabel}
                      </p>
                      <h3 className="font-editorial text-2xl sm:text-3xl font-medium text-[#FFFFFF] mt-0.5">
                        {activeHerb.commonName}{' '}
                        <span className="text-[#E7D3A1] text-xl sm:text-2xl font-normal">
                          ({activeHerb.botanicalName})
                        </span>
                      </h3>
                    </div>
                    <span className="text-xs font-nav text-[#D6D1E0]">
                      Drag to rotate · Hover card to switch
                    </span>
                  </div>
                </div>
              </div>
            )}

            {/* Right Herb Cards (Hover on desktop or Swipe horizontally on mobile to switch 3D model) */}
            <div className="lg:col-span-6">
              <div
                ref={herbScrollRef}
                onScroll={handleHerbScroll}
                className="flex lg:flex-col gap-4 overflow-x-auto lg:overflow-visible snap-x snap-mandatory no-scrollbar pb-2 lg:pb-0"
              >
                {showcaseHerbs.map((herb, idx) => {
                  const isActive = idx === activeHerbIndex;
                  return (
                    <div
                      key={herb.id}
                      ref={(el) => {
                        herbCardRefs.current[idx] = el;
                      }}
                      role="button"
                      tabIndex={0}
                      onMouseEnter={() => setActiveHerbIndex(idx)}
                      onFocus={() => setActiveHerbIndex(idx)}
                      onClick={() => {
                        setActiveHerbIndex(idx);
                        if (typeof window !== 'undefined' && window.innerWidth < 1024) {
                          herbCardRefs.current[idx]?.scrollIntoView({
                            behavior: 'smooth',
                            block: 'nearest',
                            inline: 'center',
                          });
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault();
                          setActiveHerbIndex(idx);
                        }
                      }}
                      className={`obsidian-glass min-w-[82vw] sm:min-w-[340px] lg:min-w-0 snap-center text-left rounded-[24px] p-6 border transition-[border-color,background-color,box-shadow] duration-200 cursor-pointer outline-none ${
                        isActive
                          ? 'border-[#D4AF37]/80 shadow-[0_20px_52px_-16px_rgba(200,43,82,0.38)]'
                          : 'border-white/20 hover:border-[#D4AF37]/60'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-nav text-[#D4AF37] font-medium">
                          {String(idx + 1).padStart(2, '0')} · {herb.partLabel}
                        </span>
                        <span className="text-xs font-nav text-[#D6D1E0]">
                          {herb.doshaTag}
                        </span>
                      </div>

                      <h3 className="mt-3 font-editorial text-2xl sm:text-3xl font-medium text-[#FFFFFF]">
                        {herb.commonName}{' '}
                        <span className="text-[#E7D3A1] font-normal text-xl sm:text-2xl">
                          ({herb.botanicalName})
                        </span>
                      </h3>

                      <p className="mt-2.5 text-sm text-[#E2DFEB] leading-relaxed">
                        {herb.traditionalContext}
                      </p>

                      <div className="mt-4 pt-2">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            if (herb.associatedProductSlug) {
                              navigate(`/product/${herb.associatedProductSlug}`);
                            } else {
                              navigate('/shop');
                            }
                          }}
                          className="inline-flex items-center gap-2 text-xs font-nav text-[#E7D3A1] hover:text-[#FFFFFF] font-medium transition-colors"
                        >
                          <span>Explore Herb</span>
                          <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Mobile Swipe Indicators */}
              <div className="flex lg:hidden items-center justify-center gap-2 pt-3" aria-label="Herb showcase slides">
                {showcaseHerbs.map((herb, idx) => (
                  <button
                    key={`dot-${herb.id}`}
                    type="button"
                    aria-label={`View ${herb.commonName}`}
                    onClick={() => {
                      setActiveHerbIndex(idx);
                      herbCardRefs.current[idx]?.scrollIntoView({
                        behavior: 'smooth',
                        block: 'nearest',
                        inline: 'center',
                      });
                    }}
                    className={`h-1.5 rounded-full transition-[width,background-color] duration-200 ${
                      idx === activeHerbIndex ? 'w-6 bg-[#D4AF37]' : 'w-1.5 bg-white/30'
                    }`}
                  />
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 04 — CURATED PRODUCT COLLECTION (IVORY CANVAS) */}
      <section
        id="collection"
        className="bg-[#F7F3EB] text-[#1D1520] border-t border-[rgba(29,21,32,0.10)] py-20 sm:py-24 px-4 sm:px-6"
      >
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col lg:flex-row lg:items-end justify-between gap-6 pb-8">
            <div>
              <p className="text-xs font-nav tracking-[0.08em] text-[#7D5B1C] font-semibold">
                The Apothecary
              </p>
              <h2 className="font-editorial text-4xl sm:text-5xl font-medium text-[#1D1520] mt-2">
                Curated Herbal <span className="text-[#7D5B1C]">Formulations</span>
              </h2>
              <p className="mt-2 text-sm text-[#4B404F] max-w-xl">
                Arranged alphabetically with verified clinic pricing and preparation notes. Items prepared bespoke display Price on Consultation.
              </p>
            </div>
          </div>

          <GoldSeparator className="mb-10" />

          {settings.apothecaryMode === 'preorder' ? (
            <ApothecaryPreorderCountdown
              targetDate={settings.apothecaryPreorderDate}
              headline={settings.apothecaryPreorderHeadline}
              subtitle={settings.apothecaryPreorderSubtitle}
              onExpired={() => void refreshCatalog()}
            />
          ) : settings.showProductsOnWebsite === false ? (
            <ShopComingSoon compact />
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
              {featuredProducts.map((product) => (
                <ProductCard key={product.id} product={product} />
              ))}
            </div>
          )}
        </div>
      </section>

      {/* SECTION 05 — DYNAMIC IMPACT & MILESTONE STATS */}
      <CountingStatsSection />

      {/* SECTION 06 — MEET OUR DOCTORS */}
      <section className="bg-[#EFE9DC] text-[#1D1520] border-b border-[rgba(29,21,32,0.10)] py-20 sm:py-24 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto">
          <div className="max-w-2xl pb-10">
            <p className="text-xs font-nav tracking-[0.08em] text-[#7D5B1C] font-semibold">
              Clinical Leadership
            </p>
            <h2 className="font-editorial text-4xl sm:text-5xl font-medium text-[#1D1520] mt-2">
              Meet Our <span className="text-[#7D5B1C]">Doctors</span>
            </h2>
            <p className="mt-3 text-sm sm:text-base text-[#4B404F] leading-relaxed">
              Experienced postgraduate Ayurvedic practitioners leading Atmiya Ayurveda with clinical
              rigour, empathy, and individual attention.
            </p>
          </div>

          <div className="space-y-8">
            {doctors.map((doc, idx) => (
              <div
                key={doc.id}
                className="ivory-card grid grid-cols-1 lg:grid-cols-12 gap-8 items-center rounded-[24px] p-6 sm:p-8"
              >
                <div className={`lg:col-span-4 ${idx % 2 === 1 ? 'lg:order-2' : ''}`}>
                  <DoctorPortraitFrame
                    photoUrl={doc.photoUrl}
                    name={doc.name}
                    initials={doc.name.includes('Sahaj') ? 'Dr. S.S.' : 'Dr. P.S.'}
                  />
                </div>

                <div className={`lg:col-span-8 space-y-5 ${idx % 2 === 1 ? 'lg:order-1' : ''}`}>
                  <div>
                    <p className="text-xs font-nav text-[#7D5B1C] font-semibold">
                      {doc.role}
                    </p>
                    <h3 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#1D1520] mt-1">
                      {doc.name}
                    </h3>
                    <p className="text-sm font-nav text-[#4B404F] mt-1">{doc.title}</p>
                  </div>

                  <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm font-medium text-[#1D1520] border-y border-[rgba(29,21,32,0.10)] py-3">
                    {doc.qualifications.map((q, qIdx) => (
                      <React.Fragment key={q}>
                        {qIdx > 0 && (
                          <span className="text-[#7D5B1C]" aria-hidden="true">
                            ·
                          </span>
                        )}
                        <span>{q}</span>
                      </React.Fragment>
                    ))}
                  </div>

                  <p className="text-base text-[#4B404F] leading-relaxed">{doc.bio}</p>

                  <div className="flex flex-wrap items-center gap-3.5 pt-2">
                    <button
                      type="button"
                      onClick={() => setActiveDoctor(doc)}
                      className="min-h-[48px] px-6 py-3 rounded-full ivory-pill-btn text-xs font-nav uppercase tracking-[0.08em] font-semibold"
                    >
                      View Profile
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/consultations')}
                      className="min-h-[48px] px-6 py-3 rounded-full plum-pill-btn text-xs font-nav uppercase tracking-[0.08em] font-semibold"
                    >
                      Book a Consultation
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* COMING SOON LIQUID GLASS SHOWCASE */}
      <ComingSoonSection />

      {/* SECTION 07 — THE ATMIYA DIFFERENCE (OLIVE MIST) */}
      <section className="bg-[#E8EBDC] text-[#1D1520] py-20 sm:py-24 px-4 sm:px-6 border-t border-[rgba(29,21,32,0.10)]">
        <div className="max-w-7xl mx-auto">
          <div className="text-center max-w-2xl mx-auto mb-12">
            <p className="text-xs font-nav tracking-[0.08em] text-[#6B7A45] font-semibold">
              Our Commitments
            </p>
            <h2 className="font-editorial text-4xl sm:text-5xl font-medium text-[#1D1520] mt-2">
              The Atmiya <span className="text-[#7D5B1C]">Difference</span>
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 rounded-[24px] overflow-hidden ivory-card">
            <div className="p-6 sm:p-10 bg-[#FCFAF6] border-b md:border-b-0 md:border-r border-[rgba(29,21,32,0.10)] space-y-5">
              <h3 className="font-editorial text-3xl text-[#4B404F] font-medium">
                What we don’t believe in
              </h3>
              <ul className="space-y-3 text-sm text-[#4B404F]">
                {[
                  'Creating artificial urgency or FOMO',
                  'Random promotional offers',
                  'Unnecessary product recommendations',
                  'Multiple unsolicited reminders',
                  'Unnecessary follow-up calls',
                  'Fancy packaging over formulation purity',
                ].map((item) => (
                  <li key={item} className="pb-3 border-b border-[rgba(29,21,32,0.08)] last:border-b-0 last:pb-0">
                    — {item}
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-6 sm:p-10 bg-[#231128] text-[#F7F2E8] space-y-5">
              <h3 className="font-editorial text-3xl text-[#DFC285] font-medium">
                What we believe in
              </h3>
              <ul className="space-y-3 text-sm text-[#F7F2E8]">
                {[
                  'Quality botanical formulations',
                  'Personalised recommendations',
                  'Mindful living and rhythm',
                  'Clear patient education',
                  'Thoughtful consultations',
                  'Meaningful clinical follow-ups',
                ].map((item) => (
                  <li key={item} className="pb-3 border-b border-[rgba(247,242,232,0.14)] last:border-b-0 last:pb-0">
                    <span className="text-[#A3AE7E] mr-2">✓</span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 08 — GENERAL ENQUIRY */}
      <section className="bg-[#F7F3EB] text-[#1D1520] py-20 sm:py-24 px-4 sm:px-6 border-t border-[rgba(29,21,32,0.10)]">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
          <div className="lg:col-span-5 ivory-card rounded-[24px] p-6 sm:p-8 space-y-6">
            <div className="rounded-2xl overflow-hidden border border-[rgba(29,21,32,0.10)] bg-[#EFE9DC]">
              <img
                src="/assets/atmiya/pulse-reading-marma.webp"
                alt="Traditional Nadi Pariksha pulse assessment and Marma therapy at Atmiya Ayurveda"
                loading="lazy"
                decoding="async"
                className="w-full h-56 object-cover object-center"
              />
            </div>

            <div className="space-y-2">
              <p className="text-xs font-nav tracking-[0.08em] text-[#7D5B1C] font-semibold">
                Write to Our Clinic
              </p>
              <h2 className="font-editorial text-4xl sm:text-5xl font-medium text-[#1D1520] leading-tight">
                Your Health. Your Journey.{' '}
                <span className="text-[#7D5B1C]">Your Ayurveda.</span>
              </h2>
              <p className="text-base text-[#4B404F] leading-relaxed pt-1">
                Have a question about our formulations, clinic hours in Andheri West, Mumbai, or
                personalised care? Send us a general enquiry and our team will reply with care.
              </p>
            </div>

            <ul className="divide-y divide-[rgba(29,21,32,0.10)] border-y border-[rgba(29,21,32,0.10)]">
              {[
                'Formulation & ingredient questions',
                'Personalised guidance from our clinic team',
                'In-person clinic & online visit information',
                'Order, shipping & packaging support',
              ].map((item) => (
                <li key={item} className="py-3 text-sm text-[#1D1520] flex items-center gap-3">
                  <Sparkles className="w-4 h-4 text-[#7D5B1C] shrink-0" strokeWidth={1.5} />
                  <span>{item}</span>
                </li>
              ))}
            </ul>

            <div className="flex flex-wrap gap-3 pt-1">
              <a
                href="/ayurvedic-clinic-andheri-west"
                className="text-xs font-nav uppercase tracking-[0.1em] text-[#7D5B1C] hover:text-[#231128] font-semibold inline-flex items-center gap-1.5"
              >
                <MapPin className="w-3.5 h-3.5" strokeWidth={1.5} />
                Our Andheri West Clinic
              </a>
              <a
                href="/ayurvedic-clinic-malad-west"
                className="text-xs font-nav uppercase tracking-[0.1em] text-[#7D5B1C] hover:text-[#231128] font-semibold inline-flex items-center gap-1.5"
              >
                <MapPin className="w-3.5 h-3.5" strokeWidth={1.5} />
                Our Malad West Clinic
              </a>
              <a
                href="/nadi-pariksha-mumbai"
                className="text-xs font-nav uppercase tracking-[0.1em] text-[#7D5B1C] hover:text-[#231128] font-semibold inline-flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" strokeWidth={1.5} />
                Nadi Pariksha in Mumbai
              </a>
            </div>
          </div>

          <div className="lg:col-span-7">
            <GeneralEnquiryForm />
          </div>
        </div>
      </section>

      {/* SECTION 09 — BOTANICAL JOURNAL */}
      <section className="bg-[#EFE9DC] text-[#1D1520] py-20 sm:py-24 px-4 sm:px-6 border-t border-[rgba(29,21,32,0.10)]">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 pb-8">
            <div>
              <p className="text-xs font-nav tracking-[0.08em] text-[#7D5B1C] font-semibold">
                Ayurveda Education
              </p>
              <h2 className="font-editorial text-4xl sm:text-5xl font-medium text-[#1D1520] mt-2">
                Ayurvedic <span className="text-[#7D5B1C]">Blogs</span>
              </h2>
            </div>
            <button
              type="button"
              onClick={() => navigate('/blogs')}
              className="min-h-[48px] px-6 py-3 rounded-full plum-pill-btn text-xs font-nav uppercase tracking-[0.08em] font-semibold inline-flex items-center gap-2"
            >
              <span>Read All Articles</span>
              <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
            </button>
          </div>

          <GoldSeparator className="mb-10" />

          <RevealSupport>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
              {articles.slice(0, 4).map((article, idx) => (
              <article
                key={article.id}
                className="ivory-card flex flex-col justify-between rounded-[24px] hover:border-[#C5A059] p-6 transition-[border-color,box-shadow,transform] duration-200"
              >
                <div>
                  <div className="flex items-center justify-between gap-2 pb-4 border-b border-[rgba(29,21,32,0.10)]">
                    <span className="text-xs font-nav font-semibold text-[#7D5B1C] truncate">
                      {article.category}
                    </span>
                    <span className="text-xs font-numeric text-[#695D6D] shrink-0">
                      {String(idx + 1).padStart(2, '0')} · {article.readTime}
                    </span>
                  </div>
                  <h3 className="font-editorial text-2xl font-medium text-[#1D1520] mt-4 leading-snug">
                    {article.title}
                  </h3>
                  <p className="mt-3 text-sm text-[#4B404F] leading-relaxed">
                    {article.excerpt}
                  </p>
                </div>

                <button
                  type="button"
                  onClick={() => navigate(`/blogs/${article.slug}`)}
                  className="mt-6 pt-4 border-t border-[rgba(29,21,32,0.10)] inline-flex items-center justify-between text-xs font-nav font-semibold text-[#231128] hover:text-[#7D5B1C] transition-colors"
                >
                  Read essay
                  <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </article>
            ))}
            </div>
          </RevealSupport>
        </div>
      </section>

      {/* SECTION 10 — DEEP PLUM CTA BANNER */}
      <section className="bg-[#231128] text-[#F7F2E8] py-16 sm:py-20 px-4 sm:px-6 border-y border-[rgba(197,160,89,0.32)]">
        <div className="max-w-5xl mx-auto text-center space-y-5">
          <p className="text-xs font-nav tracking-[0.08em] text-[#DFC285] font-medium">
            Personalised Care
          </p>
          <h2 className="font-editorial text-3xl sm:text-5xl font-medium text-[#F7F2E8]">
            Begin with a <span className="text-[#DFC285]">thoughtful conversation.</span>
          </h2>
          <p className="text-sm sm:text-base text-[#D4CAD8] max-w-2xl mx-auto">
            In-person consultations in Andheri West, Mumbai and guided online video sessions
            tailored to your individual constitution.
          </p>
          <div className="pt-2 flex flex-wrap justify-center gap-4">
            <MagneticButton href="/consultations" variant="gold-solid">
              <span>Book a Consultation</span>
              <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
            </MagneticButton>
            <MagneticButton href="/shop" variant="secondary">
              <span>Browse Apothecary</span>
            </MagneticButton>
          </div>
        </div>
      </section>

      {/* SECTION 11 — HOURS & LOCATION + DIRECT CONTACT */}
      <section className="bg-[#F7F3EB] text-[#1D1520] py-20 sm:py-24 px-4 sm:px-6">
        <div className="max-w-7xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
          <div className="lg:col-span-6 bg-[#2F1837] text-[#F7F2E8] rounded-[24px] border border-[rgba(247,242,232,0.14)] p-6 sm:p-8 space-y-6">
            <div>
              <p className="text-xs font-nav tracking-[0.08em] text-[#DFC285] font-medium">
                Hours &amp; Location
              </p>
              <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#F7F2E8] mt-1">
                Atmiya Ayurveda Clinic
              </h2>
            </div>

            <div className="space-y-4 text-sm text-[#D4CAD8]">
              <div className="flex items-start gap-3">
                <MapPin className="w-4 h-4 text-[#DFC285] shrink-0 mt-1" strokeWidth={1.5} />
                <div>
                  <p className="font-semibold text-[#F7F2E8]">
                    Andheri West, Mumbai, Maharashtra, India
                  </p>
                  <p className="text-xs text-[#D4CAD8] mt-0.5">{clinicAddressText}</p>
                </div>
              </div>

              <div className="flex items-start gap-3">
                <Calendar className="w-4 h-4 text-[#DFC285] shrink-0 mt-1" strokeWidth={1.5} />
                <div>
                  <p className="font-semibold text-[#F7F2E8]">Clinic Timings</p>
                  <p className="text-xs text-[#D4CAD8] mt-0.5">{clinicHoursText}</p>
                  <p className="text-xs text-[#A99BB0] mt-1">
                    In-person consultations · Online consultations
                  </p>
                </div>
              </div>
            </div>

            <div className="flex flex-wrap gap-3 pt-2">
              {/* Contextual crawlable landing links */}
              <a
                href="/ayurvedic-clinic-andheri-west"
                className="min-h-[42px] px-4 py-2 ivory-pill-btn text-xs font-nav font-semibold inline-flex items-center gap-2"
              >
                <MapPin className="w-4 h-4" strokeWidth={1.5} />
                Our Andheri West Clinic
              </a>
              <a
                href="/ayurvedic-clinic-malad-west"
                className="min-h-[42px] px-4 py-2 ivory-pill-btn text-xs font-nav font-semibold inline-flex items-center gap-2"
              >
                <MapPin className="w-4 h-4" strokeWidth={1.5} />
                Our Malad West Clinic
              </a>
              <a
                href="/nadi-pariksha-mumbai"
                className="min-h-[42px] px-4 py-2 ivory-pill-btn text-xs font-nav font-semibold inline-flex items-center gap-2"
              >
                <Sparkles className="w-4 h-4" strokeWidth={1.5} />
                Nadi Pariksha in Mumbai
              </a>

              {hasVerifiedMap && (
                <a
                  href={settings.googleMapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="min-h-[42px] px-4 py-2 ivory-pill-btn text-xs font-nav font-semibold inline-flex items-center gap-2"
                >
                  Get Directions
                </a>
              )}

              <a
                href="tel:+919769113556"
                className="min-h-[42px] px-4 py-2 ivory-pill-btn text-xs font-nav font-semibold inline-flex items-center gap-2"
              >
                <Phone className="w-4 h-4" strokeWidth={1.5} />
                Call Clinic
              </a>

              <a
                href="https://wa.me/919769113556"
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[42px] px-4 py-2 ivory-pill-btn text-xs font-nav font-semibold inline-flex items-center gap-2"
              >
                <MessageCircle className="w-4 h-4" strokeWidth={1.5} />
                WhatsApp Enquiry
              </a>

              <button
                type="button"
                onClick={() => navigate('/consultations')}
                className="min-h-[42px] px-5 py-2 plum-pill-btn text-xs font-nav font-semibold"
              >
                Book Consultation
              </button>
            </div>
          </div>

          <div className="lg:col-span-6 obsidian-glass rounded-[24px] border border-white/20 p-6 sm:p-8 space-y-6">
            <div className="rounded-2xl bg-white/[0.04] text-white p-6 border border-white/15">
              <p className="text-xs font-nav tracking-[0.08em] text-[#D4AF37] font-medium">
                Direct Contact
              </p>
              <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#FFFFFF] mt-1">
                Connect with Atmiya Ayurveda
              </h2>
            </div>

            <div className="divide-y divide-white/15 text-sm">
              <a
                href="https://wa.me/919769365699"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackEvent('whatsapp_enquiry_click', { location: 'home' })}
                className="py-3.5 flex items-center justify-between text-[#FFFFFF] hover:text-[#E7D3A1] transition-colors"
              >
                <span className="inline-flex items-center gap-3">
                  <MessageCircle className="w-4 h-4 text-[#D4AF37]" strokeWidth={1.5} />
                  WhatsApp
                </span>
                <span className="font-numeric font-medium">+91 97693 65699</span>
              </a>

              <a
                href="tel:+919769113556"
                onClick={() => trackEvent('phone_enquiry_click', { location: 'home' })}
                className="py-3.5 flex items-center justify-between text-[#FFFFFF] hover:text-[#E7D3A1] transition-colors"
              >
                <span className="inline-flex items-center gap-3">
                  <Phone className="w-4 h-4 text-[#D4AF37]" strokeWidth={1.5} />
                  Call Clinic
                </span>
                <span className="font-numeric font-medium">+91 97691 13556</span>
              </a>

              <a
                href="mailto:contact@atmiyaayurveda.com"
                className="py-3.5 flex items-center justify-between text-[#FFFFFF] hover:text-[#E7D3A1] transition-colors"
              >
                <span className="inline-flex items-center gap-3">
                  <Mail className="w-4 h-4 text-[#D4AF37]" strokeWidth={1.5} />
                  Email
                </span>
                <span className="font-medium">contact@atmiyaayurveda.com</span>
              </a>

              <a
                href="https://www.instagram.com/atmiyaayurveda/"
                target="_blank"
                rel="noopener noreferrer"
                className="py-3.5 flex items-center justify-between text-[#FFFFFF] hover:text-[#E7D3A1] transition-colors"
              >
                <span className="inline-flex items-center gap-3">
                  <Instagram className="w-4 h-4 text-[#D4AF37]" strokeWidth={1.5} />
                  Instagram
                </span>
                <span className="font-medium">@atmiyaayurveda</span>
              </a>

              <div className="py-3.5 flex items-center justify-between text-[#FFFFFF]">
                <span className="inline-flex items-center gap-3">
                  <MapPin className="w-4 h-4 text-[#D4AF37]" strokeWidth={1.5} />
                  Locations
                </span>
                <span className="font-medium">Andheri West &amp; Malad West, Mumbai</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* SECTION 09 — FREQUENTLY ASKED QUESTIONS (AEO) */}
      <section className="bg-[#F7F3EB] text-[#1D1520] py-16 sm:py-20 px-4 sm:px-6 border-t border-[rgba(29,21,32,0.10)]">
        <AeoFaqSection />
        <RelatedGuidesBar
          className="max-w-7xl mx-auto mt-10"
          heading="Help & Visit Guides"
          paths={['/faqs', '/guides/first-ayurvedic-visit', '/guides/ayurvedic-tablets-comparison']}
        />
      </section>
    </div>
  );
};
