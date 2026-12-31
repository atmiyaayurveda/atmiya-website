import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Bookmark,
  CheckCircle2,
  Heart,
  MessageCircle,
  Minus,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { formatProductPrice } from '../utils/display.ts';
import { DoctorPortraitFrame, ProductVisualFrame } from './BotanicalArt.tsx';
import { CONSENT_CHANGED_EVENT, getStoredCookieConsent } from '../utils/cookies.ts';
import { useIsOverLightSection } from '../utils/glassTheme.ts';

export const Overlays: React.FC = () => {
  const {
    products,
    articles,
    cart,
    savedForLater,
    wishlist,
    settings,
    currentPath,
    cartOpen,
    setCartOpen,
    searchOpen,
    setSearchOpen,
    quickViewProduct,
    setQuickViewProduct,
    activeDoctor,
    setActiveDoctor,
    updateCartQty,
    removeFromCart,
    saveItemForLater,
    moveSavedToCart,
    addToCart,
    toggleWishlist,
    navigate,
    toastMessage,
  } = useStore();

  const [query, setQuery] = useState('');
  const [hasConsentChoice, setHasConsentChoice] = useState(() =>
    typeof window !== 'undefined' ? Boolean(getStoredCookieConsent()) : true,
  );
  useEffect(() => {
    const sync = () => setHasConsentChoice(Boolean(getStoredCookieConsent()));
    sync();
    window.addEventListener(CONSENT_CHANGED_EVENT, sync);
    return () => window.removeEventListener(CONSENT_CHANGED_EVENT, sync);
  }, []);

  const whatsappOverLight = useIsOverLightSection(
    () => {
      const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
      const h = typeof window !== 'undefined' ? window.innerHeight : 800;
      const isLg = w >= 1024;
      const y = isLg ? h - 38 : Math.max(80, h - 108);
      return [
        { x: Math.max(20, w - 145), y },
        { x: Math.max(20, w - 105), y },
        { x: Math.max(20, w - 65), y },
      ];
    },
    [currentPath],
    true,
  );

  const cartLines = useMemo(() => {
    return cart
      .map((item) => {
        const product = products.find((p) => p.id === item.productId);
        return product ? { ...item, product } : null;
      })
      .filter((x): x is { productId: string; quantity: number; product: (typeof products)[number] } =>
        Boolean(x),
      );
  }, [cart, products]);

  const unverifiedInCart = cartLines.some(
    (l) => l.product.price === null || l.product.price <= 0 || !l.product.inStock || l.product.stockCount <= 1,
  );
  const subtotal = cartLines.reduce(
    (sum, line) => sum + (line.product.price || 0) * line.quantity,
    0,
  );

  const productsVisible = settings.showProductsOnWebsite !== false;

  const searchResults = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) {
      return {
        matchedProducts: productsVisible ? products.slice(0, 6) : [],
        matchedArticles: [],
      };
    }
    return {
      matchedProducts: productsVisible
        ? products.filter(
            (p) =>
              p.name.toLowerCase().includes(q) ||
              p.category.toLowerCase().includes(q) ||
              p.shortDescription.toLowerCase().includes(q),
          )
        : [],
      matchedArticles: articles.filter(
        (a) =>
          a.title.toLowerCase().includes(q) ||
          a.category.toLowerCase().includes(q) ||
          a.excerpt.toLowerCase().includes(q),
      ),
    };
  }, [query, products, articles, productsVisible]);

  const hideFloatingWhatsApp =
    cartOpen ||
    searchOpen ||
    Boolean(quickViewProduct) ||
    currentPath === '/checkout' ||
    currentPath === '/cart';

  return (
    <>
      {/* Slide-Out Obsidian Liquid Glass Shopping Bag Drawer */}
      {cartOpen && (
        <div className="fixed inset-0 z-50 flex justify-end">
          <div
            className="fixed inset-0 bg-[#170B1C]/70 backdrop-blur-sm"
            onClick={() => setCartOpen(false)}
            aria-hidden="true"
          />
          <aside
            aria-label="Shopping bag"
            data-lenis-prevent
            className="relative w-full max-w-md obsidian-glass bg-[#08050F]/35 text-[#FFFFFF] border-l border-white/30 h-full rounded-l-3xl flex flex-col shadow-2xl"
          >
            <div className="px-6 py-5 border-b border-white/15 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <ShoppingBag className="w-4 h-4 text-[#C5A059]" />
                <h2 className="font-editorial text-2xl font-semibold text-[#FFFFFF]">Shopping Bag</h2>
              </div>
              <button
                type="button"
                onClick={() => setCartOpen(false)}
                aria-label="Close shopping bag"
                className="w-10 h-10 rounded-full inline-flex items-center justify-center text-[#FFFFFF] bg-white/10 hover:border-[#C5A059] border border-white/20 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-6 py-5 space-y-5">
              {cartLines.length === 0 ? (
                <div className="py-16 text-center space-y-4">
                  <p className="font-editorial text-2xl text-[#FFFFFF]">
                    Your shopping bag is empty.
                  </p>
                  <p className="text-sm text-[#D6D1E0]">
                    Explore Atmiya Ayurveda’s botanical formulations or schedule a personalised
                    consultation.
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setCartOpen(false);
                      navigate('/shop');
                    }}
                    className="min-h-[44px] px-6 py-3 plum-pill-btn text-xs font-nav tracking-[0.08em] uppercase font-semibold"
                  >
                    Explore Formulations
                  </button>
                </div>
              ) : (
                cartLines.map(({ product, quantity }) => (
                  <div
                    key={product.id}
                    className="flex gap-4 pb-5 border-b border-white/15"
                  >
                    <div className="w-20 h-24 shrink-0 rounded-2xl bg-white/5 border border-white/15 overflow-hidden">
                      <ProductVisualFrame
                        imageUrl={product.imageUrl}
                        name={product.name}
                        packSize={product.packSize}
                        className="w-full h-full"
                      />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setCartOpen(false);
                            navigate(`/product/${product.slug}`);
                          }}
                          className="font-editorial text-lg font-semibold text-[#FFFFFF] text-left truncate hover:text-[#DFC285] transition-colors"
                        >
                          {product.name}
                        </button>
                        <span className="text-sm font-numeric font-semibold text-[#DFC285] shrink-0">
                          {product.price !== null
                            ? `₹${(product.price * quantity).toLocaleString('en-IN')}`
                            : formatProductPrice(product.price)}
                        </span>
                      </div>
                      <p className="text-xs font-nav text-[#D6D1E0] mt-0.5">
                        {product.packSize}
                      </p>

                      <div className="mt-3 flex items-center justify-between gap-2">
                        <div className="inline-flex items-center rounded-full border border-white/20 bg-white/8">
                          <button
                            type="button"
                            onClick={() => updateCartQty(product.id, quantity - 1)}
                            aria-label={`Decrease quantity of ${product.name}`}
                            className="w-9 h-9 inline-flex items-center justify-center text-[#FFFFFF] hover:text-[#DFC285] rounded-l-full"
                          >
                            <Minus className="w-3.5 h-3.5" />
                          </button>
                          <span className="w-8 text-center text-xs font-numeric font-semibold text-[#FFFFFF]">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            onClick={() => updateCartQty(product.id, quantity + 1)}
                            aria-label={`Increase quantity of ${product.name}`}
                            className="w-9 h-9 inline-flex items-center justify-center text-[#FFFFFF] hover:text-[#DFC285] rounded-r-full"
                          >
                            <Plus className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => saveItemForLater(product.id)}
                            aria-label={`Save ${product.name} for later`}
                            className="p-2 text-xs text-[#D6D1E0] hover:text-[#FFFFFF]"
                            title="Save for later"
                          >
                            <Bookmark className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => removeFromCart(product.id)}
                            aria-label={`Remove ${product.name}`}
                            className="p-2 text-xs text-[#D6D1E0] hover:text-[#FF789A]"
                            title="Remove"
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                ))
              )}

              {savedForLater.length > 0 && (
                <div className="pt-4">
                  <p className="text-xs font-nav tracking-[0.12em] uppercase text-[#DFC285] mb-3">
                    Saved for Later ({savedForLater.length})
                  </p>
                  <div className="space-y-2.5">
                    {savedForLater.map((item) => {
                      const prod = products.find((p) => p.id === item.productId);
                      if (!prod) return null;
                      return (
                        <div
                          key={prod.id}
                          className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-white/5 border border-white/15"
                        >
                          <span className="text-sm text-[#FFFFFF] font-medium truncate">
                            {prod.name}
                          </span>
                          <button
                            type="button"
                            onClick={() => moveSavedToCart(prod.id)}
                            className="text-xs font-nav uppercase tracking-[0.06em] text-[#DFC285] hover:text-[#FFFFFF] underline whitespace-nowrap"
                          >
                            Move to Bag
                          </button>
                        </div>
                      );
                    })}
                  </div>
                </div>
              )}
            </div>

            {cartLines.length > 0 && (
              <div className="p-6 bg-white/6 backdrop-blur-xl border-t border-white/15 space-y-4 rounded-bl-3xl">
                <div className="flex items-center justify-between text-sm">
                  <span className="text-[#D6D1E0]">Subtotal</span>
                  <span className="font-numeric font-semibold text-[#FFFFFF]">
                    ₹{subtotal.toLocaleString('en-IN')}
                  </span>
                </div>
                <p className="text-xs text-[#D6D1E0]">
                  Complimentary shipping on orders of ₹
                  {settings.freeShippingThreshold.toLocaleString('en-IN')} and above.
                </p>
                {unverifiedInCart && (
                  <p className="text-xs text-[#FFE69A] bg-[#C5A059]/15 border border-[#C5A059]/40 rounded-xl p-2.5">
                    One or more items lack a verified INR price. Checkout is disabled until verified
                    prices are added.
                  </p>
                )}
                <div className="grid grid-cols-2 gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      setCartOpen(false);
                      navigate('/cart');
                    }}
                    className="min-h-[44px] px-4 py-3 ivory-pill-btn text-xs font-nav tracking-[0.08em] uppercase font-semibold"
                  >
                    View Bag
                  </button>
                  <button
                    type="button"
                    disabled={unverifiedInCart}
                    onClick={() => {
                      setCartOpen(false);
                      navigate('/checkout');
                    }}
                    className="min-h-[44px] px-4 py-3 plum-pill-btn text-xs font-nav tracking-[0.08em] uppercase font-semibold disabled:opacity-45 disabled:cursor-not-allowed"
                  >
                    Checkout
                  </button>
                </div>
              </div>
            )}
          </aside>
        </div>
      )}

      {/* Search Overlay */}
      {searchOpen && (
        <div className="fixed inset-0 z-50 flex items-start justify-center pt-12 sm:pt-20 px-4">
          <div
            className="fixed inset-0 bg-[#170B1C]/70 backdrop-blur-sm"
            onClick={() => setSearchOpen(false)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label="Search Atmiya Ayurveda"
            data-lenis-prevent
            className="relative w-full max-w-2xl obsidian-glass bg-[#08050F]/35 text-[#FFFFFF] border border-white/30 rounded-[24px] p-6 sm:p-8 max-h-[82vh] overflow-y-auto shadow-2xl"
          >
            <div className="flex items-center justify-between gap-4 pb-4 border-b border-white/15">
              <div className="flex items-center gap-3 flex-1">
                <Search className="w-5 h-5 text-[#C5A059] shrink-0" strokeWidth={1.5} />
                <input
                  type="search"
                  autoFocus
                  value={query}
                  onChange={(e) => setQuery(e.target.value)}
                  placeholder="Search formulations or essays"
                  className="w-full bg-transparent text-[#FFFFFF] placeholder:text-white/50 focus:outline-none text-base"
                />
              </div>
              <button
                type="button"
                onClick={() => setSearchOpen(false)}
                aria-label="Close search"
                className="w-10 h-10 rounded-full inline-flex items-center justify-center text-[#FFFFFF] bg-white/10 hover:border-[#C5A059] border border-white/20 transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-6 space-y-6">
              <div>
                <p className="text-xs font-nav tracking-[0.14em] uppercase text-[#DFC285] font-semibold mb-3">
                  Formulations ({searchResults.matchedProducts.length})
                </p>
                {searchResults.matchedProducts.length === 0 ? (
                  <p className="text-sm text-[#D6D1E0]">
                    No formulations matched &quot;{query}&quot;.
                  </p>
                ) : (
                  <div className="divide-y divide-white/15">
                    {searchResults.matchedProducts.slice(0, 8).map((prod) => (
                      <button
                        key={prod.id}
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          navigate(`/product/${prod.slug}`);
                        }}
                        className="w-full py-3 flex items-center justify-between gap-4 text-left hover:bg-white/10 rounded-xl px-3 transition-colors"
                      >
                        <div>
                          <p className="font-editorial text-xl text-[#FFFFFF] font-medium">
                            {prod.name}
                          </p>
                          <p className="text-xs font-nav text-[#D6D1E0]">
                            {prod.category} · {prod.packSize}
                          </p>
                        </div>
                        <span className="text-sm font-numeric font-semibold text-[#DFC285]">
                          {formatProductPrice(prod.price)}
                        </span>
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {searchResults.matchedArticles.length > 0 && (
                <div>
                  <p className="text-xs font-nav tracking-[0.14em] uppercase text-[#DFC285] font-semibold mb-3">
                    Ayurvedic Blogs ({searchResults.matchedArticles.length})
                  </p>
                  <div className="divide-y divide-white/15">
                    {searchResults.matchedArticles.slice(0, 4).map((art) => (
                      <button
                        key={art.id}
                        type="button"
                        onClick={() => {
                          setSearchOpen(false);
                          navigate(`/blogs/${art.slug}`);
                        }}
                        className="w-full py-3 flex items-center justify-between gap-4 text-left hover:bg-white/10 rounded-xl px-3 transition-colors"
                      >
                        <div>
                          <p className="font-editorial text-lg text-[#FFFFFF]">{art.title}</p>
                          <p className="text-xs font-nav text-[#D6D1E0]">
                            {art.category} · {art.readTime}
                          </p>
                        </div>
                        <ArrowRight className="w-4 h-4 text-[#C5A059]" />
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Quick View Modal */}
      {quickViewProduct && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#170B1C]/70 backdrop-blur-sm"
            onClick={() => setQuickViewProduct(null)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={quickViewProduct.name}
            data-lenis-prevent
            className="relative w-full max-w-3xl obsidian-glass bg-[#08050F]/35 text-[#FFFFFF] border border-white/30 rounded-[28px] grid grid-cols-1 md:grid-cols-2 overflow-hidden max-h-[90vh] overflow-y-auto shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setQuickViewProduct(null)}
              aria-label="Close quick view"
              className="absolute top-3.5 right-3.5 z-10 w-10 h-10 rounded-full inline-flex items-center justify-center bg-white/10 hover:border-[#C5A059] border border-white/20 text-[#FFFFFF] transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="relative min-h-[280px] bg-gradient-to-b from-white/[0.06] to-[#08060E]/80 md:border-r md:border-white/15 flex flex-col p-6">
              <ProductVisualFrame
                imageUrl={quickViewProduct.imageUrl}
                name={quickViewProduct.name}
                packSize={quickViewProduct.packSize}
                className="w-full h-full min-h-[260px]"
              />
            </div>

            <div className="p-6 sm:p-8 flex flex-col justify-between space-y-5">
              <div>
                <p className="text-xs font-nav uppercase tracking-[0.12em] text-[#DFC285] font-semibold">
                  {quickViewProduct.category} · {quickViewProduct.packSize}
                </p>
                <h2 className="font-editorial text-3xl font-semibold text-[#FFFFFF] mt-1">
                  {quickViewProduct.name}
                </h2>
                <p className="text-lg font-numeric font-semibold text-[#DFC285] mt-2">
                  {formatProductPrice(quickViewProduct.price)}
                </p>
                <p className="mt-4 text-sm text-[#E2DFEB] leading-relaxed">
                  {quickViewProduct.fullDescription}
                </p>
                {quickViewProduct.requiresConsultation && (
                  <p className="mt-4 text-xs text-[#DFC285] bg-[#2F1837] border border-[#C5A059]/45 rounded-xl p-3 font-medium">
                    Practitioner Consultation Notice: This formulation is recommended alongside
                    personalised Ayurvedic guidance.
                  </p>
                )}
              </div>

              <div className="space-y-3 pt-4 border-t border-white/15">
                <div className="flex items-center gap-2.5">
                  {quickViewProduct.price !== null && quickViewProduct.inStock && quickViewProduct.stockCount > 1 ? (
                    <button
                      type="button"
                      onClick={() => {
                        addToCart(quickViewProduct.id, 1);
                        setQuickViewProduct(null);
                      }}
                      className="flex-1 min-h-[44px] px-5 py-3 plum-pill-btn text-xs font-nav tracking-[0.08em] uppercase font-semibold"
                    >
                      Add to Bag
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        setQuickViewProduct(null);
                        navigate('/consultations');
                      }}
                      className="flex-1 min-h-[44px] px-5 py-3 plum-pill-btn text-xs font-nav tracking-[0.08em] uppercase font-semibold"
                    >
                      Book Consultation to Enquire
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => toggleWishlist(quickViewProduct.id)}
                    aria-label="Toggle wishlist"
                    className="w-11 h-11 rounded-full inline-flex items-center justify-center ivory-pill-btn"
                  >
                    <Heart
                      className={`w-4 h-4 ${
                        wishlist.includes(quickViewProduct.id)
                          ? 'fill-[#C5A059] text-[#C5A059]'
                          : ''
                      }`}
                    />
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => {
                    const slug = quickViewProduct.slug;
                    setQuickViewProduct(null);
                    navigate(`/product/${slug}`);
                  }}
                  className="w-full min-h-[44px] px-5 py-2.5 ivory-pill-btn text-xs font-nav tracking-[0.08em] uppercase font-semibold"
                >
                  View Full Label &amp; Details
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Doctor Profile Modal */}
      {activeDoctor && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-[#170B1C]/70 backdrop-blur-sm"
            onClick={() => setActiveDoctor(null)}
            aria-hidden="true"
          />
          <div
            role="dialog"
            aria-modal="true"
            aria-label={activeDoctor.name}
            data-lenis-prevent
            className="relative w-full max-w-3xl obsidian-glass bg-[#08050F]/35 text-[#FFFFFF] border border-white/30 rounded-[28px] grid grid-cols-1 md:grid-cols-12 overflow-hidden max-h-[90vh] overflow-y-auto shadow-2xl"
          >
            <button
              type="button"
              onClick={() => setActiveDoctor(null)}
              aria-label="Close doctor profile"
              className="absolute top-3.5 right-3.5 z-10 w-10 h-10 rounded-full inline-flex items-center justify-center bg-white/10 hover:border-[#C5A059] border border-white/20 text-[#FFFFFF] transition-colors"
            >
              <X className="w-5 h-5" />
            </button>

            <div className="md:col-span-5 p-4">
              <DoctorPortraitFrame
                photoUrl={activeDoctor.photoUrl}
                name={activeDoctor.name}
                initials={activeDoctor.name.includes('Sahaj') ? 'Dr. S.S.' : 'Dr. P.S.'}
              />
            </div>

            <div className="md:col-span-7 p-6 sm:p-8 flex flex-col justify-between space-y-5">
              <div>
                <p className="text-xs font-nav tracking-[0.14em] uppercase text-[#C5A059] font-semibold">
                  {activeDoctor.role}
                </p>
                <h2 className="font-editorial text-3xl font-semibold text-[#FFFFFF] mt-1">
                  {activeDoctor.name}
                </h2>
                <p className="text-sm text-[#D6D1E0] mt-0.5">{activeDoctor.title}</p>

                <div className="mt-4 pt-4 border-t border-white/15">
                  <p className="text-xs font-nav tracking-[0.12em] uppercase text-[#DFC285] font-semibold mb-2">
                    Verified Qualifications
                  </p>
                  <ul className="space-y-1 text-sm text-[#FFFFFF]">
                    {activeDoctor.qualifications.map((q) => (
                      <li key={q}>· {q}</li>
                    ))}
                  </ul>
                </div>

                <p className="mt-4 text-sm text-[#E2DFEB] leading-relaxed">{activeDoctor.bio}</p>

                <div className="mt-4">
                  <p className="text-xs font-nav tracking-[0.12em] uppercase text-[#DFC285] font-semibold mb-2">
                    Areas of Consultation
                  </p>
                  <ul className="space-y-1 text-sm text-[#E2DFEB]">
                    {activeDoctor.consultationFocus.map((f) => (
                      <li key={f}>· {f}</li>
                    ))}
                  </ul>
                </div>
              </div>

              <button
                type="button"
                onClick={() => {
                  setActiveDoctor(null);
                  navigate('/consultations');
                }}
                className="w-full min-h-[44px] px-5 py-3 plum-pill-btn text-xs font-nav tracking-[0.08em] uppercase font-semibold"
              >
                Book a Consultation
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Floating WhatsApp action sits cleanly above the mobile navigation dock (hidden while cookie banner is open). */}
      {!hideFloatingWhatsApp && hasConsentChoice && (
        <a
          href="https://wa.me/919769113556?text=Hello%20Atmiya%20Ayurveda%2C%20I%20would%20like%20to%20enquire%20about%20a%20personalised%20consultation."
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Chat with Atmiya Ayurveda on WhatsApp"
          data-ios-glass-chrome="1"
          className={`inline-flex fixed bottom-[calc(86px+env(safe-area-inset-bottom,0px))] right-4 lg:bottom-5 lg:right-5 z-[49] items-center gap-[9px] rounded-full px-[15px] py-[9px] md:px-5 md:py-[11px] ios-glass font-nav font-semibold tracking-[0.04em] hover:-translate-y-0.5 ${
            whatsappOverLight ? 'ios-glass--light text-[#231128]' : 'text-[#FFFFFF]'
          }`}
        >
          <MessageCircle
            className={`w-[18px] h-[18px] md:w-5 md:h-5 shrink-0 ${
              whatsappOverLight ? 'text-[#231128]' : 'text-[#FFFFFF]'
            }`}
            strokeWidth={1.75}
          />
          <span className="text-[13px] md:text-[14px] leading-none whitespace-nowrap">
            WhatsApp Enquiry
          </span>
        </a>
      )}

      {/* Quiet Toast Feedback */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-24 lg:bottom-8 left-1/2 -translate-x-1/2 z-[60] bg-[#231128] rounded-full text-[#F7F2E8] border border-[#C5A059]/55 shadow-2xl px-5 py-2.5 text-xs sm:text-sm max-w-[90vw] flex items-center gap-2"
        >
          <CheckCircle2 className="w-4 h-4 text-[#C5A059] shrink-0" />
          <span className="truncate">{toastMessage}</span>
        </div>
      )}
    </>
  );
};
