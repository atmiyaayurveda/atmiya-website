import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeft,
  ChevronDown,
  FileCheck2,
  Heart,
  MessageCircle,
  Minus,
  Plus,
  ShieldCheck,
  Stethoscope,
  Truck,
  ZoomIn,
} from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import {
  getSingleHerbEntry,
  LAST_CLINICAL_REVIEW_DATE,
  REVIEWED_BY_PHYSICIANS,
  SELLER_STATUTORY_DETAILS,
} from '../data/singleHerbsRegistry.ts';
import { formatLabelField, formatProductPrice } from '../utils/display.ts';
import {
  getCompliantPackSize,
  getEffectiveProductDescription,
  getProductCardSummary,
  getProductDisplayTitle,
  hasVerifiedQualityProof,
} from '../utils/productSeoHelpers.ts';
import { calculateShippingForQty } from '../utils/shipping.ts';
import { trackEvent } from '../utils/analytics.ts';
import { CONSENT_CHANGED_EVENT, getStoredCookieConsent } from '../utils/cookies.ts';
import { ProductVisualFrame } from '../components/BotanicalArt.tsx';
import { GoldSeparator } from '../components/LuxuryChrome.tsx';
import { ProductCard } from '../components/ProductCard.tsx';
import { RelatedGuidesBar } from '../components/RelatedGuidesBar.tsx';
import { ShopComingSoon } from '../components/ShopComingSoon.tsx';

type TabKey =
  | 'overview'
  | 'composition'
  | 'usage'
  | 'quality'
  | 'ayurveda'
  | 'reviewed'
  | 'faqs'
  | 'seller';

const TAB_ITEMS: Array<{ key: TabKey; label: string }> = [
  { key: 'overview', label: 'Overview' },
  { key: 'composition', label: 'Composition & Label' },
  { key: 'usage', label: 'How to Use & Precautions' },
  { key: 'quality', label: 'Quality & Testing' },
  { key: 'ayurveda', label: 'Ayurvedic Background' },
  { key: 'reviewed', label: 'Reviewed By' },
  { key: 'faqs', label: 'FAQs' },
  { key: 'seller', label: 'Shipping, Returns & Seller' },
];

export const ProductDetailPage: React.FC<{ slug: string }> = ({ slug }) => {
  const {
    products,
    wishlist,
    settings,
    toggleWishlist,
    addToCart,
    markRecentlyViewed,
    navigate,
  } = useStore();
  const productsVisible = settings.showProductsOnWebsite !== false;

  const product = useMemo(
    () => products.find((p) => p.slug === slug) || null,
    [products, slug],
  );

  const [quantity, setQuantity] = useState(1);
  const [activeImageIdx, setActiveImageIdx] = useState(0);
  const [zoomed, setZoomed] = useState(false);
  const [cartError, setCartError] = useState('');
  const [activeTab, setActiveTab] = useState<TabKey>('overview');
  const [openAccordions, setOpenAccordions] = useState<Record<TabKey, boolean>>({
    overview: true,
    composition: true,
    usage: false,
    quality: false,
    ayurveda: false,
    reviewed: false,
    faqs: false,
    seller: false,
  });
  const [hasConsentChoice, setHasConsentChoice] = useState(() => Boolean(getStoredCookieConsent()));

  useEffect(() => {
    const onConsent = () => setHasConsentChoice(Boolean(getStoredCookieConsent()));
    window.addEventListener(CONSENT_CHANGED_EVENT, onConsent);
    return () => window.removeEventListener(CONSENT_CHANGED_EVENT, onConsent);
  }, []);

  useEffect(() => {
    if (product && productsVisible) {
      markRecentlyViewed(product.id);
      setQuantity(1);
      setActiveImageIdx(0);
      setCartError('');
      setZoomed(false);
      setActiveTab('overview');
      trackEvent('view_item', {
        product_id: product.id,
        product_slug: product.slug,
        price: product.price ?? 0,
      });
    }
  }, [product, productsVisible, markRecentlyViewed]);

  if (!productsVisible) {
    return (
      <div className="bg-[#F7F3EB] text-[#1D1520] pt-28 pb-20 min-h-screen px-4 sm:px-6">
        <div className="max-w-7xl mx-auto">
          <ShopComingSoon />
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="bg-[#F7F3EB] text-[#1D1520] pt-32 pb-24 max-w-3xl mx-auto px-6 text-center">
        <div className="ivory-card rounded-[28px] p-10 space-y-4">
          <h1 className="font-editorial text-4xl text-[#1D1520]">Formulation Not Found</h1>
          <p className="text-sm text-[#4B404F]">
            The requested formulation could not be found in the current catalogue.
          </p>
          <button
            type="button"
            onClick={() => navigate('/shop')}
            className="min-h-[44px] px-6 py-3 plum-pill-btn text-xs font-nav tracking-[0.1em] uppercase font-semibold"
          >
            Return to Shop
          </button>
        </div>
      </div>
    );
  }

  const herb = getSingleHerbEntry(product.slug);
  const displayTitle = getProductDisplayTitle(product);
  const packSizeDisplay = getCompliantPackSize(product);
  const shortSummary = getProductCardSummary(product);
  const effectiveDescription = getEffectiveProductDescription(product);
  const verifiedQuality = hasVerifiedQualityProof(product);
  const prepaidShipping = calculateShippingForQty(quantity, false, settings.shippingTiers);
  const codShipping = calculateShippingForQty(quantity, true, settings.shippingTiers);
  const whatsappProductUrl = `https://wa.me/919769365699?text=${encodeURIComponent(
    `Hello Atmiya Ayurveda, I have a question about ${displayTitle} (https://atmiyaayurveda.com/product/${product.slug}).`,
  )}`;
  const hasVerifiedPrice = typeof product.price === 'number' && product.price > 0;
  const effectivelyInStock = product.inStock && product.stockCount > 1;
  const isLowStock = effectivelyInStock && product.stockCount <= 10;
  const canPurchase = hasVerifiedPrice && effectivelyInStock;
  const isWishlisted = wishlist.includes(product.id);
  const images = [product.imageUrl, ...product.galleryUrls].filter(Boolean) as string[];
  const displayImage = images[activeImageIdx] || product.imageUrl;
  const imageViewLabels = ['Front', 'Back', 'Label Close-Up'];

  const related = products
    .filter((p) => p.id !== product.id && p.category === product.category)
    .slice(0, 3);

  const optionalManufacturerEntries = [
    ['Manufacturer', product.manufacturer],
    ['Marketer', product.marketer],
    ['AYUSH Mfg. Licence No.', product.ayushLicense],
    ['Registered Address', product.sellerAddress],
  ].filter(([, val]) => Boolean(val && String(val).trim()));

  const toggleAccordion = (key: TabKey) => {
    setOpenAccordions((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const handleLinkNav = (e: React.MouseEvent<HTMLAnchorElement>, path: string) => {
    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      navigate(path);
    }
  };

  const renderTabBody = (key: TabKey) => {
    switch (key) {
      case 'overview':
        return (
          <div className="space-y-4 text-sm text-[#4B404F] leading-relaxed">
            <p>{effectiveDescription}</p>
            {herb && (
              <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[rgba(29,21,32,0.10)] text-xs">
                <div>
                  <dt className="text-[#695D6D]">Common Name &amp; Synonyms</dt>
                  <dd className="text-[#1D1520] font-medium mt-0.5">
                    {herb.commonName} ({herb.synonyms.join(', ')})
                  </dd>
                </div>
                <div>
                  <dt className="text-[#695D6D]">Botanical Name</dt>
                  <dd className="text-[#1D1520] font-medium italic mt-0.5">{herb.botanicalName}</dd>
                </div>
                <div>
                  <dt className="text-[#695D6D]">Plant Part &amp; Form</dt>
                  <dd className="text-[#1D1520] font-medium mt-0.5">
                    {herb.plantPart} · {herb.form}
                  </dd>
                </div>
                <div>
                  <dt className="text-[#695D6D]">Pack Size &amp; Strength</dt>
                  <dd className="text-[#1D1520] font-medium mt-0.5">
                    {packSizeDisplay} · {herb.extractQuantity}
                  </dd>
                </div>
              </dl>
            )}
            {herb?.speciesNote && (
              <div className="rounded-xl border border-[#C5A059]/45 bg-[#EFE9DC] p-3.5 text-xs text-[#1D1520]">
                <strong className="text-[#7D5B1C] font-semibold">Botanical Identity Note:</strong>{' '}
                {herb.speciesNote}
              </div>
            )}
            <div className="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-[rgba(29,21,32,0.10)] text-xs">
              <p className="text-[#4B404F]">{SELLER_STATUTORY_DETAILS.consultationSummary}</p>
              <a
                href="/online-consultation"
                onClick={(e) => handleLinkNav(e, '/online-consultation')}
                className="text-[#7D5B1C] font-semibold underline underline-offset-2 hover:text-[#231128]"
              >
                Talk to a doctor →
              </a>
            </div>
          </div>
        );

      case 'composition':
        return (
          <div className="space-y-4 text-sm text-[#4B404F] leading-relaxed">
            <div>
              <h3 className="text-xs font-nav uppercase tracking-[0.06em] text-[#7D5B1C] font-semibold">
                Label Composition
              </h3>
              <p className="mt-1.5 text-[#1D1520]">
                {formatLabelField(
                  herb?.verbatimIngredients || product.ingredients,
                  'Full batch composition is printed on the bottle label.',
                )}
              </p>
              {(product.extractFootnote || herb?.extractFootnote) && (
                <p className="mt-1.5 text-xs text-[#695D6D]">
                  {product.extractFootnote || herb?.extractFootnote}
                </p>
              )}
            </div>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-3 border-t border-[rgba(29,21,32,0.10)] text-xs">
              <div>
                <dt className="text-[#695D6D]">Botanical Species</dt>
                <dd className="text-[#1D1520] font-medium italic mt-0.5">
                  {herb?.botanicalName || 'As printed on bottle label'}
                </dd>
              </div>
              <div>
                <dt className="text-[#695D6D]">Plant Part &amp; Extract Form</dt>
                <dd className="text-[#1D1520] font-medium mt-0.5">
                  {herb ? `${herb.plantPart} · ${herb.extractQuantity}` : 'As per bottle label'}
                </dd>
              </div>
              <div>
                <dt className="text-[#695D6D]">Net Quantity</dt>
                <dd className="text-[#1D1520] font-medium mt-0.5">{packSizeDisplay}</dd>
              </div>
              <div>
                <dt className="text-[#695D6D]">MRP (Inclusive of all taxes)</dt>
                <dd className="text-[#1D1520] font-medium mt-0.5">
                  {formatProductPrice(product.price)}
                </dd>
              </div>
              <div>
                <dt className="text-[#695D6D]">Batch No. &amp; Expiry</dt>
                <dd className="text-[#1D1520] font-medium mt-0.5">
                  {SELLER_STATUTORY_DETAILS.batchLabelNote}
                </dd>
              </div>
              <div>
                <dt className="text-[#695D6D]">Country of Origin</dt>
                <dd className="text-[#1D1520] font-medium mt-0.5">
                  {product.countryOfOrigin || SELLER_STATUTORY_DETAILS.countryOfOrigin}
                </dd>
              </div>
              {optionalManufacturerEntries.map(([label, value]) => (
                <div key={String(label)}>
                  <dt className="text-[#695D6D]">{label}</dt>
                  <dd className="text-[#1D1520] font-medium mt-0.5">{String(value)}</dd>
                </div>
              ))}
            </dl>
          </div>
        );

      case 'usage':
        return (
          <div className="space-y-4 text-sm text-[#4B404F] leading-relaxed">
            <div>
              <h3 className="text-xs font-nav uppercase tracking-[0.06em] text-[#7D5B1C] font-semibold">
                Suggested Adult Usage
              </h3>
              <p className="mt-1.5 text-[#1D1520]">
                {formatLabelField(
                  herb?.usageInstructions || product.usageInstructions,
                  'Take as directed on the bottle label or by a qualified Ayurvedic physician.',
                )}
              </p>
            </div>
            <div className="pt-3 border-t border-[rgba(29,21,32,0.10)]">
              <h3 className="text-xs font-nav uppercase tracking-[0.06em] text-[#7D5B1C] font-semibold">
                Storage Instructions
              </h3>
              <p className="mt-1.5">{herb?.storageInstructions || product.storageInstructions}</p>
            </div>
            <div className="pt-3 border-t border-[rgba(29,21,32,0.10)]">
              <h3 className="text-xs font-nav uppercase tracking-[0.06em] text-[#7D5B1C] font-semibold">
                Precautions, Contraindications &amp; Drug Interactions
              </h3>
              <p className="mt-1.5">{herb?.precautions || product.precautions}</p>
            </div>
            <p className="text-xs text-[#231128] bg-[#EFE9DC] border border-[#C5A059]/45 rounded-xl p-3 font-medium">
              {SELLER_STATUTORY_DETAILS.medicalDisclaimer}
            </p>
          </div>
        );

      case 'quality':
        return (
          <div className="space-y-3 text-sm text-[#4B404F] leading-relaxed">
            {verifiedQuality ? (
              <>
                <div className="flex flex-wrap gap-2">
                  {product.labTestedHeavyMetals && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E8EBDC] border border-[#A3AE7E] text-xs text-[#6B7A45] font-semibold">
                      <FileCheck2 className="w-3.5 h-3.5" />
                      Heavy-Metal &amp; Microbial Tested (Batch COA on File)
                    </span>
                  )}
                  {product.noPreservatives && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EFE9DC] border border-[rgba(29,21,32,0.14)] text-xs text-[#231128] font-medium">
                      No Added Artificial Preservatives (Label Verified)
                    </span>
                  )}
                </div>
                {product.coaUrl && (
                  <p className="text-xs">
                    <a
                      href={product.coaUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[#7D5B1C] font-semibold underline underline-offset-2"
                    >
                      View Batch Certificate of Analysis (COA)
                    </a>
                  </p>
                )}
              </>
            ) : (
              <p className="text-xs text-[#4B404F] leading-relaxed">
                Batch Certificate of Analysis (COA) and additive/heavy-metal verification records
                are published here only when the current batch test report is on file. Quality
                assertions are withheld until verified batch documentation is uploaded.
              </p>
            )}
          </div>
        );

      case 'ayurveda':
        return (
          <div className="space-y-3 text-sm text-[#4B404F] leading-relaxed">
            <p className="text-[#1D1520]">{herb?.classicalContext || effectiveDescription}</p>
            {herb?.classicalTexts?.length ? (
              <p className="text-xs text-[#4B404F]">
                <strong className="text-[#1D1520]">Referenced First Schedule Texts:</strong>{' '}
                {herb.classicalTexts.join(' · ')}
              </p>
            ) : null}
            <p className="text-xs text-[#7D5B1C] italic border-t border-[rgba(29,21,32,0.10)] pt-2.5">
              {SELLER_STATUTORY_DETAILS.classicalDisclaimer}
            </p>
          </div>
        );

      case 'reviewed':
        return (
          <div className="space-y-3 text-xs text-[#4B404F] leading-relaxed">
            <p>
              Factual label summary, classical references, and clinical precaution notes on this
              page were reviewed for editorial accuracy by Atmiya Ayurveda&apos;s qualified Ayurvedic
              physicians (NCISM editorial attribution only — not an endorsement or efficacy claim):
            </p>
            <ul className="space-y-2">
              {REVIEWED_BY_PHYSICIANS.map((doc) => (
                <li key={doc.path} className="flex flex-wrap items-baseline gap-x-2">
                  <a
                    href={doc.path}
                    onClick={(e) => handleLinkNav(e, doc.path)}
                    className="text-[#7D5B1C] font-semibold underline underline-offset-2 hover:text-[#231128]"
                  >
                    {doc.name}
                  </a>
                  <span className="text-[#4B404F]">— {doc.qualifications}</span>
                </li>
              ))}
            </ul>
            <p className="text-[#695D6D]">
              Last clinical review: <strong className="text-[#1D1520]">{LAST_CLINICAL_REVIEW_DATE}</strong>
            </p>
            <div className="pt-2 border-t border-[rgba(29,21,32,0.10)] flex flex-wrap gap-4">
              <a
                href="/online-consultation"
                onClick={(e) => handleLinkNav(e, '/online-consultation')}
                className="text-[#7D5B1C] font-semibold underline underline-offset-2 hover:text-[#231128]"
              >
                Book Online Consultation (₹1,000)
              </a>
              <a
                href="/consultations"
                onClick={(e) => handleLinkNav(e, '/consultations')}
                className="text-[#7D5B1C] font-semibold underline underline-offset-2 hover:text-[#231128]"
              >
                Mumbai Clinic Appointments (₹1,500)
              </a>
            </div>
          </div>
        );

      case 'faqs':
        return (
          <div className="space-y-4 text-sm text-[#4B404F]">
            {(herb?.faqs || []).map((faq) => (
              <div key={faq.question} className="border-t border-[rgba(29,21,32,0.10)] pt-3 first:border-t-0 first:pt-0">
                <h3 className="text-sm font-semibold text-[#1D1520]">{faq.question}</h3>
                <p className="mt-1 text-xs text-[#4B404F] leading-relaxed">{faq.answer}</p>
              </div>
            ))}
          </div>
        );

      case 'seller':
        return (
          <div className="space-y-4 text-xs text-[#4B404F] leading-relaxed">
            <div>
              <h3 className="font-nav uppercase tracking-[0.06em] text-[#7D5B1C] font-semibold">
                Shipping &amp; Payment (India)
              </h3>
              <p className="mt-1">{SELLER_STATUTORY_DETAILS.shippingSummary}</p>
            </div>
            <div className="pt-2 border-t border-[rgba(29,21,32,0.10)]">
              <h3 className="font-nav uppercase tracking-[0.06em] text-[#7D5B1C] font-semibold">
                Returns &amp; Refunds
              </h3>
              <p className="mt-1">
                {SELLER_STATUTORY_DETAILS.returnsSummary}{' '}
                <a
                  href="/refund-policy"
                  onClick={(e) => handleLinkNav(e, '/refund-policy')}
                  className="text-[#7D5B1C] font-semibold underline underline-offset-2"
                >
                  Refund Policy
                </a>{' '}
                ·{' '}
                <a
                  href="/shipping-policy"
                  onClick={(e) => handleLinkNav(e, '/shipping-policy')}
                  className="text-[#7D5B1C] font-semibold underline underline-offset-2"
                >
                  Shipping Policy
                </a>
              </p>
            </div>
            <dl className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2 border-t border-[rgba(29,21,32,0.10)]">
              <div>
                <dt className="text-[#695D6D]">Legal Seller</dt>
                <dd className="text-[#1D1520] font-medium mt-0.5">
                  {product.legalSellerName || SELLER_STATUTORY_DETAILS.legalSellerName}
                </dd>
              </div>
              <div>
                <dt className="text-[#695D6D]">GSTIN</dt>
                <dd className="text-[#1D1520] font-medium mt-0.5">
                  {product.gstin || SELLER_STATUTORY_DETAILS.gstin}
                </dd>
              </div>
              <div>
                <dt className="text-[#695D6D]">Grievance Officer</dt>
                <dd className="text-[#1D1520] font-medium mt-0.5">
                  {SELLER_STATUTORY_DETAILS.grievanceOfficer} ({SELLER_STATUTORY_DETAILS.grievanceEmail})
                </dd>
              </div>
              <div>
                <dt className="text-[#695D6D]">Grievance Resolution</dt>
                <dd className="text-[#1D1520] font-medium mt-0.5">
                  {SELLER_STATUTORY_DETAILS.grievanceTimeline}
                </dd>
              </div>
            </dl>
          </div>
        );
    }
  };

  return (
    <div className="bg-[#F7F3EB] text-[#1D1520] pt-24 sm:pt-28 pb-28 lg:pb-20 min-h-screen px-4 sm:px-6">
      <div className="max-w-7xl mx-auto">
        <a
          href="/shop"
          onClick={(e) => handleLinkNav(e, '/shop')}
          className="inline-flex items-center gap-2 text-xs font-nav text-[#7D5B1C] hover:text-[#231128] min-h-[44px] transition-colors font-semibold"
        >
          <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
          Back to Shop
        </a>

        {/* Above-the-Fold Split */}
        <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Left: Gallery */}
          <div className="lg:col-span-6 space-y-4 lg:sticky lg:top-28">
            <div className="relative bg-[#EFE9DC] border border-[rgba(29,21,32,0.10)] rounded-[24px] aspect-[4/4] overflow-hidden p-6">
              {(isLowStock || !effectivelyInStock) && (
                <div className="absolute top-4 left-4 z-20 pointer-events-none">
                  <span
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-nav font-bold uppercase tracking-wider backdrop-blur-md border ${
                      !effectivelyInStock
                        ? 'bg-[#DC2626] border-[#FCA5A5] text-[#FFFFFF] shadow-[0_4px_16px_rgba(220,38,38,0.55)]'
                        : 'bg-gradient-to-r from-[#EA580C] to-[#D97706] border-[#FDE68A] text-[#FFFFFF] shadow-[0_4px_18px_rgba(234,88,12,0.65)]'
                    }`}
                  >
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        !effectivelyInStock ? 'bg-[#FECACA]' : 'bg-[#FEF08A] animate-pulse'
                      }`}
                    />
                    {!effectivelyInStock ? 'Out of Stock' : 'Few products left'}
                  </span>
                </div>
              )}
              <div
                onClick={() => displayImage && setZoomed((z) => !z)}
                className={`w-full h-full transition-transform duration-300 ${
                  displayImage ? 'cursor-zoom-in' : ''
                } ${zoomed ? 'scale-125 cursor-zoom-out' : 'scale-100'}`}
              >
                <ProductVisualFrame
                  imageUrl={displayImage}
                  name={displayTitle}
                  packSize={packSizeDisplay}
                  className="w-full h-full"
                  priority
                />
              </div>
              {displayImage && (
                <button
                  type="button"
                  onClick={() => setZoomed((z) => !z)}
                  aria-label="Toggle image zoom"
                  className="absolute bottom-4 right-4 w-11 h-11 rounded-full ivory-pill-btn inline-flex items-center justify-center"
                >
                  <ZoomIn className="w-4 h-4" />
                </button>
              )}
            </div>

            {images.length > 1 ? (
              <div className="flex gap-3 overflow-x-auto pb-1">
                {images.map((url, idx) => (
                  <button
                    key={url + idx}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    className={`px-2 py-1.5 rounded-2xl bg-[#FCFAF6] border shrink-0 flex flex-col items-center gap-1 ${
                      idx === activeImageIdx ? 'border-[#C5A059] ring-2 ring-[#C5A059]/35' : 'border-[rgba(29,21,32,0.12)]'
                    }`}
                  >
                    <img
                      src={url}
                      alt={`Atmiya Ayurveda ${displayTitle} ${imageViewLabels[idx] || `view ${idx + 1}`}`}
                      width={64}
                      height={64}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-16 h-16 object-contain"
                    />
                    <span className="text-[10px] font-nav text-[#231128] font-medium">
                      {imageViewLabels[idx] || `View ${idx + 1}`}
                    </span>
                  </button>
                ))}
              </div>
            ) : (
              <p className="text-[11px] font-nav text-[#695D6D]">
                Front pack view shown. Back &amp; label close-up views appear here once uploaded.
              </p>
            )}
          </div>

          {/* Right: Purchase & Primary Identity */}
          <div className="lg:col-span-6 space-y-6">
            <div className="ivory-card rounded-[24px] p-6 sm:p-8 space-y-5">
              <div>
                <p className="text-xs font-nav text-[#695D6D] font-medium">
                  {product.category}
                  {herb ? ` · ${herb.plantPart}` : ''} ·{' '}
                  <span
                    className={
                      !effectivelyInStock
                        ? 'inline-block px-2.5 py-0.5 rounded-full bg-[#991B1B]/12 border border-[#991B1B]/30 text-[#991B1B] font-semibold'
                        : isLowStock
                        ? 'inline-block px-2.5 py-0.5 rounded-full bg-[#C5A059]/20 border border-[#7D5B1C]/35 text-[#7D5B1C] font-semibold'
                        : 'text-[#6B7A45] font-semibold'
                    }
                  >
                    {!effectivelyInStock ? 'Out of Stock' : isLowStock ? 'Few products left' : 'In Stock'}
                  </span>
                </p>
                <h1 className="font-editorial text-4xl sm:text-5xl font-semibold text-[#1D1520] mt-1">
                  {displayTitle}
                </h1>
                {herb && (
                  <p className="mt-1.5 text-sm text-[#7D5B1C] font-medium">
                    <span className="italic">{herb.botanicalName}</span> · {herb.extractQuantity} ·{' '}
                    {packSizeDisplay}
                  </p>
                )}

                <div className="mt-4 flex flex-wrap items-baseline justify-between gap-4 pb-5 border-b border-[rgba(29,21,32,0.10)]">
                  <div>
                    <span className="text-2xl font-numeric font-semibold text-[#1D1520]">
                      {formatProductPrice(product.price)}
                    </span>
                    <span className="ml-2 text-xs text-[#695D6D]">MRP (incl. of all taxes)</span>
                  </div>
                  <span className="text-xs font-nav text-[#4B404F]">
                    Pack Size: {packSizeDisplay}
                  </span>
                </div>
              </div>

              <p className="text-base text-[#4B404F] leading-relaxed">{shortSummary}</p>

              {herb?.speciesNote && (
                <div className="p-3.5 rounded-2xl bg-[#EFE9DC] border border-[#C5A059]/45 text-xs text-[#1D1520] leading-relaxed">
                  <strong className="text-[#7D5B1C] font-semibold">Botanical Identity Note:</strong>{' '}
                  {herb.speciesNote}
                </div>
              )}

              {verifiedQuality && (
                <div className="flex flex-wrap gap-2">
                  {product.labTestedHeavyMetals && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#E8EBDC] border border-[#A3AE7E] text-xs text-[#6B7A45] font-semibold">
                      <FileCheck2 className="w-3.5 h-3.5" />
                      Batch COA Tested
                    </span>
                  )}
                  {product.noPreservatives && (
                    <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#EFE9DC] border border-[rgba(29,21,32,0.12)] text-xs text-[#231128] font-medium">
                      No Added Preservatives
                    </span>
                  )}
                </div>
              )}

              {product.requiresConsultation && (
                <div className="p-4 rounded-2xl bg-[#EFE9DC] border border-[#C5A059]/40 flex items-start gap-3">
                  <ShieldCheck className="w-5 h-5 text-[#7D5B1C] shrink-0 mt-0.5" />
                  <div className="text-xs text-[#4B404F] leading-relaxed">
                    <p className="font-nav font-semibold text-[#1D1520] uppercase tracking-[0.06em]">
                      Practitioner Guidance Notice
                    </p>
                    <p className="mt-1">
                      Consult a qualified Ayurvedic physician for personalised dosing and
                      suitability. {SELLER_STATUTORY_DETAILS.medicalDisclaimer}
                    </p>
                  </div>
                </div>
              )}

              {/* Quantity & Purchase Controls */}
              {canPurchase ? (
                <div className="space-y-3 pt-1">
                  <div className="flex items-center gap-4">
                    <span className="text-xs font-nav tracking-[0.08em] uppercase text-[#7D5B1C] font-semibold">
                      Quantity
                    </span>
                    <div className="inline-flex items-center rounded-full border border-[rgba(29,21,32,0.16)] bg-[#EFE9DC]">
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        aria-label="Decrease quantity"
                        className="w-11 h-11 inline-flex items-center justify-center text-[#231128] hover:text-[#7D5B1C] rounded-l-full"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="w-10 text-center text-sm font-numeric font-semibold text-[#1D1520]">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                        aria-label="Increase quantity"
                        className="w-11 h-11 inline-flex items-center justify-center text-[#231128] hover:text-[#7D5B1C] rounded-r-full"
                      >
                        <Plus className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  <div className="flex flex-col sm:flex-row gap-3 pt-2">
                    <button
                      type="button"
                      onClick={() => {
                        const res = addToCart(product.id, quantity);
                        setCartError(res.ok ? '' : res.reason || 'Unable to add this item to your bag.');
                      }}
                      className="flex-1 min-h-[48px] px-6 py-3.5 plum-pill-btn text-xs font-nav tracking-[0.1em] uppercase font-semibold"
                    >
                      Add to Shopping Bag
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const res = addToCart(product.id, quantity);
                        if (res.ok) {
                          setCartError('');
                          navigate('/checkout');
                        } else {
                          setCartError(res.reason || 'Unable to add this item to your bag.');
                        }
                      }}
                      className="flex-1 min-h-[48px] px-6 py-3.5 ivory-pill-btn text-xs font-nav tracking-[0.1em] uppercase font-semibold"
                    >
                      Buy Now
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleWishlist(product.id)}
                      aria-label="Toggle wishlist"
                      className="min-w-[48px] min-h-[48px] ivory-pill-btn inline-flex items-center justify-center"
                    >
                      <Heart
                        className={`w-4 h-4 ${
                          isWishlisted ? 'fill-[#C5A059] text-[#C5A059]' : ''
                        }`}
                      />
                    </button>
                  </div>

                  <div className="flex flex-wrap gap-2.5 pt-1">
                    <a
                      href="/online-consultation"
                      onClick={(e) => handleLinkNav(e, '/online-consultation')}
                      className="inline-flex items-center justify-center gap-2 flex-1 sm:flex-initial min-h-[44px] px-5 py-2.5 rounded-full border border-[#C5A059] bg-[#EFE9DC] hover:bg-[#E5DCCB] text-xs font-nav text-[#231128] font-semibold transition-colors"
                    >
                      <Stethoscope className="w-4 h-4 text-[#7D5B1C]" />
                      Talk to a Doctor (₹1,000 Online)
                    </a>
                    <a
                      href={whatsappProductUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      onClick={() => trackEvent('whatsapp_enquiry_click', { product_slug: product.slug })}
                      className="inline-flex items-center justify-center gap-2 flex-1 sm:flex-initial min-h-[44px] px-5 py-2.5 rounded-full border border-[rgba(29,21,32,0.16)] bg-[#FCFAF6] hover:bg-[#EFE9DC] text-xs font-nav text-[#231128] font-medium transition-colors"
                    >
                      <MessageCircle className="w-4 h-4 text-[#6B7A45]" />
                      Ask on WhatsApp
                    </a>
                  </div>

                  <div className="rounded-2xl border border-[rgba(29,21,32,0.10)] bg-[#EFE9DC] p-4 space-y-2 text-xs text-[#4B404F]">
                    <div className="flex items-center gap-2 text-[#7D5B1C] font-nav font-semibold uppercase tracking-[0.06em]">
                      <Truck className="w-4 h-4 shrink-0" />
                      <span>Delivery &amp; Payment Options</span>
                    </div>
                    <p>
                      <strong className="text-[#1D1520]">Online Payment (Cashfree — UPI, Cards, Net Banking):</strong>{' '}
                      Shipping ₹{prepaidShipping.toLocaleString('en-IN')}
                      {hasVerifiedPrice
                        ? ` · Total ₹${((product.price || 0) * quantity + prepaidShipping).toLocaleString('en-IN')}`
                        : ''}
                    </p>
                    {settings.codEnabled && (
                      <p>
                        <strong className="text-[#1D1520]">Cash on Delivery (COD):</strong>{' '}
                        Shipping ₹{codShipping.toLocaleString('en-IN')}
                        {hasVerifiedPrice
                          ? ` · Total ₹${((product.price || 0) * quantity + codShipping).toLocaleString('en-IN')}`
                          : ''}
                      </p>
                    )}
                    <p className="text-[11px] text-[#4B404F] pt-1 border-t border-[rgba(29,21,32,0.10)]">
                      Dispatched from Mumbai in 1–2 business days via Shiprocket (3–7 business days India delivery).
                    </p>
                  </div>

                  {cartError ? (
                    <p id="pdp-cart-error" role="alert" className="text-xs text-[#991B1B] font-nav pt-1">
                      {cartError}
                    </p>
                  ) : null}
                </div>
              ) : (
                <div className="space-y-3 pt-2">
                  <p className="text-xs text-[#FFE69A] bg-[#D4AF37]/15 border border-[#D4AF37]/40 rounded-xl p-3">
                    {!effectivelyInStock
                      ? 'This formulation is currently out of stock.'
                      : 'Checkout is disabled because the verified INR price has not yet been entered in the official catalogue.'}
                  </p>
                  <div className="flex flex-col sm:flex-row gap-3">
                    <button
                      type="button"
                      onClick={() => navigate('/consultations')}
                      className="flex-1 min-h-[48px] px-6 py-3.5 plum-pill-btn text-xs font-nav tracking-[0.1em] uppercase font-semibold"
                    >
                      Book Consultation / Enquire
                    </button>
                    <button
                      type="button"
                      onClick={() => toggleWishlist(product.id)}
                      className="min-h-[48px] px-5 py-3.5 ivory-pill-btn text-xs font-nav tracking-[0.08em] uppercase font-semibold inline-flex items-center justify-center gap-2"
                    >
                      <Heart
                        className={`w-4 h-4 ${isWishlisted ? 'fill-[#C5A059] text-[#C5A059]' : ''}`}
                      />
                      {isWishlisted ? 'Saved' : 'Wishlist'}
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* 8-Tab Desktop / Accessible Mobile Accordion Product Information */}
        <section className="mt-12 ivory-card rounded-[24px] p-4 sm:p-8" aria-label="Product Information">
          <div
            role="tablist"
            aria-label="Product details sections"
            className="hidden md:flex flex-wrap gap-2 border-b border-[rgba(29,21,32,0.10)] pb-4 mb-6"
          >
            {TAB_ITEMS.map((tab) => {
              const selected = activeTab === tab.key;
              return (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  id={`pdp-tab-${tab.key}`}
                  aria-selected={selected}
                  aria-controls={`pdp-panel-${tab.key}`}
                  onClick={() => setActiveTab(tab.key)}
                  className={`min-h-[44px] px-4 py-2 rounded-full text-xs font-nav font-medium transition-colors ${
                    selected
                      ? 'bg-[#231128] text-[#F7F2E8] font-semibold'
                      : 'bg-[#EFE9DC] text-[#231128] hover:bg-[#E5DCCB]'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="divide-y divide-[rgba(29,21,32,0.10)] md:divide-y-0">
            {TAB_ITEMS.map((tab) => {
              const isOpenMobile = openAccordions[tab.key];
              const isActiveDesktop = activeTab === tab.key;
              return (
                <div key={tab.key} className="py-2 md:py-0">
                  <button
                    type="button"
                    aria-expanded={isOpenMobile}
                    aria-controls={`pdp-panel-${tab.key}`}
                    onClick={() => toggleAccordion(tab.key)}
                    className="md:hidden w-full min-h-[44px] py-2.5 flex items-center justify-between text-left text-sm font-nav font-semibold text-[#231128]"
                  >
                    <span>{tab.label}</span>
                    <ChevronDown
                      className={`w-4 h-4 shrink-0 transition-transform ${
                        isOpenMobile ? 'rotate-180' : ''
                      }`}
                    />
                  </button>
                  <div
                    id={`pdp-panel-${tab.key}`}
                    role="tabpanel"
                    aria-labelledby={`pdp-tab-${tab.key}`}
                    className={`${isOpenMobile ? 'block pb-4' : 'hidden'} ${
                      isActiveDesktop ? 'md:block' : 'md:hidden'
                    }`}
                  >
                    <h2 className="hidden md:block text-sm font-nav uppercase tracking-[0.06em] text-[#7D5B1C] font-semibold mb-3">
                      {tab.label}
                    </h2>
                    {renderTabBody(tab.key)}
                  </div>
                </div>
              );
            })}
          </div>
        </section>

        {/* Sticky Mobile Purchase Bar (hidden while cookie banner is open to prevent overlap) */}
        {canPurchase && hasConsentChoice && (
          <div className="lg:hidden fixed bottom-[calc(env(safe-area-inset-bottom,0px)+142px)] left-3 right-3 z-40 bg-[#FCFAF6]/95 backdrop-blur-md rounded-full p-2 border border-[#C5A059] shadow-2xl flex items-center gap-2">
            <span className="pl-3 text-sm font-numeric font-semibold text-[#1D1520] shrink-0">
              {formatProductPrice(product.price)}
            </span>
            <button
              type="button"
              onClick={() => {
                const res = addToCart(product.id, quantity);
                setCartError(res.ok ? '' : res.reason || 'Unable to add this item to your bag.');
              }}
              className="flex-1 min-h-[40px] px-3 py-2 plum-pill-btn text-[11px] font-nav uppercase tracking-[0.08em] font-semibold"
            >
              Add to Bag
            </button>
            <button
              type="button"
              onClick={() => {
                const res = addToCart(product.id, quantity);
                if (res.ok) {
                  setCartError('');
                  navigate('/checkout');
                } else {
                  setCartError(res.reason || 'Unable to add this item to your bag.');
                }
              }}
              className="flex-1 min-h-[40px] px-3 py-2 ivory-pill-btn text-[11px] font-nav uppercase tracking-[0.08em] font-semibold"
            >
              Buy Now
            </button>
          </div>
        )}

        {/* Related Formulations */}
        {related.length > 0 && (
          <section className="mt-20 pt-12">
            <GoldSeparator className="mb-10" />
            <h2 className="font-editorial text-3xl font-medium text-[#1D1520] mb-8">
              Related Formulations in {product.category}
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-8">
              {related.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}

        <RelatedGuidesBar
          className="mt-10"
          heading="Related Herb & Label Guides"
          paths={
            herb?.relatedGuidePaths || [
              '/guides/ghan-vati-and-churna',
              '/blogs/ayurvedic-medicine-storage-and-expiry',
              '/faqs',
            ]
          }
        />
      </div>
    </div>
  );
};
