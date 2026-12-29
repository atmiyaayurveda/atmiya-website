import React, { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Heart, MessageCircle, Minus, Plus, ShieldCheck, Truck, ZoomIn } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { formatLabelField, formatProductPrice } from '../utils/display.ts';
import { getEffectiveProductDescription, getProductDisplayTitle } from '../utils/productSeoHelpers.ts';
import { calculateShippingForQty } from '../utils/shipping.ts';
import { trackEvent } from '../utils/analytics.ts';
import { CONSENT_CHANGED_EVENT, getStoredCookieConsent } from '../utils/cookies.ts';
import { ProductVisualFrame } from '../components/BotanicalArt.tsx';
import { GoldSeparator } from '../components/LuxuryChrome.tsx';
import { ProductCard } from '../components/ProductCard.tsx';
import { RelatedGuidesBar } from '../components/RelatedGuidesBar.tsx';
import { ShopComingSoon } from '../components/ShopComingSoon.tsx';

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
      trackEvent('view_item', {
        product_id: product.id,
        product_slug: product.slug,
        price: product.price ?? 0,
      });
    }
  }, [product, productsVisible, markRecentlyViewed]);

  if (!productsVisible) {
    return (
      <div className="bg-transparent text-[#FFFFFF] pt-28 pb-20 min-h-screen px-4 sm:px-6">
        <div className="max-w-7xl mx-auto">
          <ShopComingSoon />
        </div>
      </div>
    );
  }

  if (!product) {
    return (
      <div className="bg-transparent text-[#FFFFFF] pt-32 pb-24 max-w-3xl mx-auto px-6 text-center">
        <div className="obsidian-glass rounded-[28px] p-10 space-y-4">
          <h1 className="font-editorial text-4xl text-[#FFFFFF]">Formulation Not Found</h1>
          <p className="text-sm text-[#D6D1E0]">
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

  const displayTitle = getProductDisplayTitle(product);
  const effectiveDescription = getEffectiveProductDescription(product);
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

  const related = products
    .filter((p) => p.id !== product.id && p.category === product.category)
    .slice(0, 3);

  const sellerEntries = [
    ['Manufacturer', product.manufacturer],
    ['Marketer', product.marketer],
    ['AYUSH Licence', product.ayushLicense],
    ['Legal Seller Name', product.legalSellerName],
    ['Seller Address', product.sellerAddress],
    ['GSTIN', product.gstin],
    ['Tax Information', product.taxInclusiveText],
  ].filter(([, val]) => Boolean(val && String(val).trim()));

  const visibleReviews = Array.isArray(product.reviews)
    ? product.reviews.filter((r) => r && r.author && r.comment)
    : [];

  return (
    <div className="bg-transparent text-[#FFFFFF] pt-24 sm:pt-28 pb-28 lg:pb-20 min-h-screen px-4 sm:px-6">
      <div className="max-w-7xl mx-auto">
        <a
          href="/shop"
          onClick={(e) => {
            if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
              e.preventDefault();
              navigate('/shop');
            }
          }}
          className="inline-flex items-center gap-2 text-xs font-nav text-[#E7D3A1] hover:text-[#FFFFFF] min-h-[44px] transition-colors font-medium"
        >
          <ArrowLeft className="w-4 h-4" strokeWidth={1.5} />
          Back to Shop
        </a>

        {/* Contiguous PDP Split */}
        <div className="mt-4 grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-14 items-start">
          {/* Left: Gallery */}
          <div className="lg:col-span-6 space-y-4 lg:sticky lg:top-28">
            <div className="relative obsidian-glass rounded-[24px] aspect-[4/4] overflow-hidden p-6">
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
                  packSize={product.packSize}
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

            {images.length > 1 && (
              <div className="flex gap-3 overflow-x-auto pb-1">
                {images.map((url, idx) => (
                  <button
                    key={url + idx}
                    type="button"
                    onClick={() => setActiveImageIdx(idx)}
                    className={`w-20 h-20 rounded-2xl bg-white/6 backdrop-blur-md border shrink-0 overflow-hidden ${
                      idx === activeImageIdx ? 'border-[#D4AF37] ring-2 ring-[#D4AF37]/40' : 'border-white/20'
                    }`}
                  >
                    <img
                      src={url}
                      alt={`Atmiya Ayurveda ${displayTitle} view ${idx + 1}`}
                      width={80}
                      height={80}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-contain p-2"
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* Right: Purchase & Official Label Details */}
          <div className="lg:col-span-6 space-y-6">
            <div className="obsidian-glass rounded-[24px] p-6 sm:p-8 space-y-6">
              <div>
                <p className="text-xs font-nav text-[#D6D1E0] font-medium">
                  {product.category} ·{' '}
                  <span
                    className={
                      !effectivelyInStock
                        ? 'inline-block px-2.5 py-0.5 rounded-full bg-[#DC2626]/25 border border-[#FCA5A5]/50 text-[#FECACA] font-semibold'
                        : isLowStock
                        ? 'inline-block px-2.5 py-0.5 rounded-full bg-[#EA580C]/30 border border-[#FDE68A]/60 text-[#FEF08A] font-semibold'
                        : 'text-[#E7D3A1]'
                    }
                  >
                    {!effectivelyInStock ? 'Out of Stock' : isLowStock ? 'Few products left' : 'Available'}
                  </span>
                </p>
                <h1 className="font-editorial text-4xl sm:text-5xl font-semibold text-[#FFFFFF] mt-1">
                  {displayTitle}
                </h1>
                <div className="mt-4 flex items-baseline justify-between gap-4 pb-5 border-b border-white/15">
                  <span className="text-2xl font-numeric font-semibold text-[#E7D3A1]">
                    {formatProductPrice(product.price)}
                  </span>
                  <span className="text-xs font-nav text-[#D6D1E0]">
                    Pack Size: {product.packSize}
                  </span>
                </div>
              </div>

              <p className="text-base text-[#E2DFEB] leading-relaxed">
                {effectiveDescription}
              </p>

              {product.requiresConsultation && (
                <div className="p-4 rounded-2xl bg-[#C82B52]/15 border border-[#C82B52]/35 flex items-start gap-3">
                  <ShieldCheck className="w-5 h-5 text-[#D4AF37] shrink-0 mt-0.5" />
                  <div className="text-xs text-[#E2DFEB] leading-relaxed">
                    <p className="font-nav font-semibold text-[#FFFFFF] uppercase tracking-[0.06em]">
                      Practitioner Guidance Requirement
                    </p>
                    <p className="mt-1">
                      Atmiya Ayurveda recommends personalised physician guidance prior to using this
                      formulation. Do not discontinue prescribed treatment without consulting your
                      treating physician.
                    </p>
                  </div>
                </div>
              )}

              {/* Quantity & Purchase Controls */}
              {canPurchase ? (
                <div className="space-y-3 pt-2">
                  <div className="flex items-center gap-4">
                    <span className="text-xs font-nav tracking-[0.08em] uppercase text-[#E7D3A1] font-semibold">
                      Quantity
                    </span>
                    <div className="inline-flex items-center rounded-full border border-white/20 bg-white/8">
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                        aria-label="Decrease quantity"
                        className="w-11 h-11 inline-flex items-center justify-center text-[#FFFFFF] hover:text-[#E7D3A1] rounded-l-full"
                      >
                        <Minus className="w-4 h-4" />
                      </button>
                      <span className="w-10 text-center text-sm font-numeric font-semibold text-[#FFFFFF]">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => setQuantity((q) => Math.min(20, q + 1))}
                        aria-label="Increase quantity"
                        className="w-11 h-11 inline-flex items-center justify-center text-[#FFFFFF] hover:text-[#E7D3A1] rounded-r-full"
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
                          isWishlisted ? 'fill-[#C82B52] text-[#C82B52]' : ''
                        }`}
                      />
                    </button>
                  </div>
                  <a
                    href={whatsappProductUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => trackEvent('whatsapp_enquiry_click', { product_slug: product.slug })}
                    className="inline-flex items-center justify-center gap-2 w-full sm:w-auto min-h-[42px] px-5 py-2.5 rounded-full border border-[#D4AF37]/40 bg-white/[0.04] hover:bg-white/[0.08] text-xs font-nav text-[#E7D3A1] font-medium transition-colors"
                  >
                    <MessageCircle className="w-4 h-4" />
                    Ask about this product on WhatsApp
                  </a>
                  <div className="rounded-2xl border border-white/15 bg-white/[0.04] p-4 space-y-2 text-xs text-[#D6D1E0]">
                    <div className="flex items-center gap-2 text-[#E7D3A1] font-nav font-semibold uppercase tracking-[0.06em]">
                      <Truck className="w-4 h-4 shrink-0" />
                      <span>Delivery &amp; Payment Options</span>
                    </div>
                    <p>
                      <strong className="text-[#FFFFFF]">Online Payment (UPI, Cards, Net Banking):</strong>{' '}
                      Shipping ₹{prepaidShipping.toLocaleString('en-IN')}
                      {hasVerifiedPrice ? ` · Total ₹${((product.price || 0) * quantity + prepaidShipping).toLocaleString('en-IN')}` : ''}
                    </p>
                    {settings.codEnabled && (
                      <p>
                        <strong className="text-[#FFFFFF]">Cash on Delivery (COD):</strong>{' '}
                        Shipping ₹{codShipping.toLocaleString('en-IN')}
                        {hasVerifiedPrice ? ` · Total ₹${((product.price || 0) * quantity + codShipping).toLocaleString('en-IN')}` : ''}
                      </p>
                    )}
                    <p className="text-[11px] text-[#E7D3A1]/95 pt-1 border-t border-white/10">
                      Dispatched from Mumbai. Shipping charges are shown in your shopping bag and at checkout.
                    </p>
                    <p className="text-[11px] text-[#D6D1E0]/90 pt-1 border-t border-white/10">
                      Damaged or incorrect shipments must be reported within 48 hours of delivery. Opened or
                      unsealed products cannot be returned unless damaged, defective or incorrect.{' '}
                      <a
                        href="/refund-policy"
                        onClick={(e) => {
                          if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                            e.preventDefault();
                            navigate('/refund-policy');
                          }
                        }}
                        className="text-[#E7D3A1] underline underline-offset-2"
                      >
                        Read Refund Policy
                      </a>
                    </p>
                  </div>
                  {cartError ? (
                    <p
                      id="pdp-cart-error"
                      role="alert"
                      className="text-xs text-[#FFB4C4] font-nav pt-1"
                    >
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
                        className={`w-4 h-4 ${
                          isWishlisted ? 'fill-[#C82B52] text-[#C82B52]' : ''
                        }`}
                      />
                      {isWishlisted ? 'Saved' : 'Wishlist'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            {/* Official Label Information */}
            <div className="obsidian-glass rounded-[24px] divide-y divide-white/15">
              {[
                [
                  'Ingredients',
                  formatLabelField(
                    product.ingredients,
                    'Classical herbal formulation prepared per clinic monograph; full batch composition is provided on bottle packaging and during consultation.',
                  ),
                ],
                [
                  'Usage Instructions',
                  formatLabelField(
                    product.usageInstructions,
                    'Take as directed on the bottle label or alongside personalised physician guidance from Atmiya Ayurveda.',
                  ),
                ],
                ['Storage Instructions', product.storageInstructions],
                ['Relevant Precautions', product.precautions],
              ].map(([label, text]) => (
                <div key={label} className="p-6">
                  <h2 className="text-xs font-nav font-medium text-[#D4AF37]">
                    {label}
                  </h2>
                  <p className="mt-2 text-sm text-[#E2DFEB] leading-relaxed">{text}</p>
                </div>
              ))}
            </div>
            {/* Clinic Physicians Guidance */}
            <div className="obsidian-glass rounded-[24px] p-6 space-y-3">
              <h2 className="text-xs font-nav font-medium text-[#D4AF37]">
                Clinical Guidance at Atmiya Ayurveda
              </h2>
              <p className="text-xs text-[#D6D1E0] leading-relaxed">
                For personalised dosage or constitutional suitability, book a consultation with our Ayurvedic physicians:
              </p>
              <div className="flex flex-wrap gap-3 text-xs">
                <a
                  href="/doctors/dr-sahaj-shah"
                  onClick={(e) => {
                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                      e.preventDefault();
                      navigate('/doctors/dr-sahaj-shah');
                    }
                  }}
                  className="text-[#E7D3A1] underline underline-offset-2 hover:text-[#FFFFFF]"
                >
                  Dr. Sahaj S. Shah (B.A.M.S., M.S. Surgery (Ayurveda))
                </a>
                <span className="text-white/30">·</span>
                <a
                  href="/doctors/dr-pranita-shah"
                  onClick={(e) => {
                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                      e.preventDefault();
                      navigate('/doctors/dr-pranita-shah');
                    }
                  }}
                  className="text-[#E7D3A1] underline underline-offset-2 hover:text-[#FFFFFF]"
                >
                  Dr. Pranita S. Shah (B.A.M.S., M.D. Kayachikitsa)
                </a>
                <span className="text-white/30">·</span>
                <a
                  href="/consultations"
                  onClick={(e) => {
                    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                      e.preventDefault();
                      navigate('/consultations');
                    }
                  }}
                  className="text-[#E7D3A1] underline underline-offset-2 hover:text-[#FFFFFF]"
                >
                  Book Consultation
                </a>
              </div>
            </div>

            {sellerEntries.length > 0 && (
              <div className="obsidian-glass rounded-[24px] p-6 space-y-2.5">
                <h2 className="text-xs font-nav font-medium text-[#D4AF37]">
                  Manufacturer &amp; Seller Details
                </h2>
                <dl className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#E2DFEB]">
                  {sellerEntries.map(([label, val]) => (
                    <div key={String(label)}>
                      <dt className="text-[#D6D1E0]/80">{label}</dt>
                      <dd className="font-medium text-[#FFFFFF]">{String(val)}</dd>
                    </div>
                  ))}
                </dl>
              </div>
            )}

            {visibleReviews.length > 0 && (
              <div className="obsidian-glass rounded-[24px] p-6 space-y-3">
                <h2 className="text-xs font-nav font-medium text-[#D4AF37]">
                  Customer Reviews
                </h2>
                <div className="space-y-3">
                  {visibleReviews.map((rev, i) => (
                    <div key={i} className="border-t border-white/10 pt-3 first:border-t-0 first:pt-0 text-xs">
                      <p className="font-semibold text-[#FFFFFF]">
                        {rev.author} · {rev.rating}/5
                      </p>
                      <p className="text-[#E2DFEB] mt-1">{rev.comment}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Sticky Mobile Purchase Bar (hidden while cookie banner is open to prevent overlap) */}
        {canPurchase && hasConsentChoice && (
          <div className="lg:hidden fixed bottom-[calc(env(safe-area-inset-bottom,0px)+142px)] left-3 right-3 z-40 obsidian-glass rounded-full p-2 border border-[#D4AF37]/40 shadow-2xl flex items-center gap-2">
            <span className="pl-3 text-sm font-numeric font-semibold text-[#E7D3A1] shrink-0">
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
            <h2 className="font-editorial text-3xl font-medium text-[#FFFFFF] mb-8">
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
            product.slug === 'ashwagandha'
              ? ['/guides/ghan-vati-and-churna', '/blogs/ashwagandha-side-effects-and-precautions', '/blogs/ayurvedic-medicine-storage-and-expiry']
              : product.slug === 'brahmi'
                ? ['/guides/ghan-vati-and-churna', '/blogs/brahmi-bacopa-and-gotu-kola', '/blogs/ayurvedic-medicine-storage-and-expiry']
                : product.slug === 'giloy'
                  ? ['/guides/ghan-vati-and-churna', '/blogs/giloy-side-effects-and-precautions', '/blogs/ayurvedic-medicine-storage-and-expiry']
                  : product.slug === 'shatavari-ghan-tablet'
                    ? ['/guides/ghan-vati-and-churna', '/blogs/shatavari-side-effects-and-precautions', '/blogs/ayurvedic-medicine-storage-and-expiry']
                    : ['/guides/ghan-vati-and-churna', '/blogs/ayurvedic-medicine-storage-and-expiry', '/faqs']
          }
        />
      </div>
    </div>
  );
};
