import React, { useEffect, useMemo, useState } from 'react';
import {
  AlertCircle,
  ArrowRight,
  CheckCircle2,
  CreditCard,
  MapPin,
  Minus,
  Plus,
  Shield,
  Star,
  Tag,
  Trash2,
  Truck,
} from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { auth } from '../firebase.ts';
import { saveCustomerToFirestore, saveOrderToFirestore } from '../services/firestoreSync.ts';
import type { CouponCode, CustomerUser, OrderRecord, PaymentMethod, SavedAddress } from '../types.ts';
import { ProductVisualFrame } from '../components/BotanicalArt.tsx';
import { buildApiHeaders } from '../utils/cookies.ts';
import { safeJson } from '../utils/api.ts';
import { formatProductPrice } from '../utils/display.ts';
import { calculateShippingForQty } from '../utils/shipping.ts';

function useActiveCoupons(scope: 'checkout' | 'consultation' = 'checkout'): CouponCode[] {
  const [coupons, setCoupons] = useState<CouponCode[]>([]);
  useEffect(() => {
    let cancelled = false;
    fetch(`/api/coupons/active?scope=${encodeURIComponent(scope)}`, { credentials: 'same-origin' })
      .then((r) => (r.ok ? safeJson<{ coupons?: CouponCode[] }>(r, { coupons: [] }) : { coupons: [] }))
      .then((d) => {
        if (!cancelled && Array.isArray(d.coupons)) {
          setCoupons(d.coupons);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [scope]);
  return coupons;
}

const ActiveCouponsList: React.FC<{
  coupons: CouponCode[];
  subtotal: number;
  appliedCode?: string | null;
  onApply: (code: string) => void;
}> = ({ coupons, subtotal, appliedCode, onApply }) => {
  if (coupons.length === 0) return null;

  return (
    <div className="space-y-2 pt-1">
      <p className="text-[11px] font-nav uppercase tracking-[0.16em] text-[#E7D3A1] flex items-center gap-1.5">
        <Tag className="w-3.5 h-3.5 text-[#D4AF37]" />
        Available Offers
      </p>
      <div className="space-y-2">
        {coupons.map((c) => {
          const isApplied = appliedCode?.toUpperCase() === c.code.toUpperCase();
          const meetsMin = subtotal >= c.minSubtotal;
          const remaining = Math.max(0, Math.ceil(c.minSubtotal - subtotal));
          const discountLabel = c.type === 'percent' ? `${c.value}% OFF` : `₹${c.value.toLocaleString('en-IN')} OFF`;
          const conditionLabel =
            c.minSubtotal > 0
              ? `Min. order ₹${c.minSubtotal.toLocaleString('en-IN')}`
              : 'No minimum order';

          return (
            <div
              key={c.code}
              className={`rounded-2xl border px-3.5 py-2.5 flex items-center justify-between gap-3 transition-colors ${
                isApplied
                  ? 'border-emerald-400/50 bg-emerald-500/15'
                  : meetsMin
                  ? 'border-[#D4AF37]/45 bg-white/[0.06]'
                  : 'border-white/15 bg-white/[0.03]'
              }`}
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <span className="font-mono text-xs font-bold tracking-wider text-[#FFE69A] bg-[#D4AF37]/15 px-2 py-0.5 rounded-md border border-[#D4AF37]/35">
                    {c.code}
                  </span>
                  <span className="text-xs font-semibold text-[#FFFFFF]">{discountLabel}</span>
                </div>
                <p className="text-[11px] text-[#D6D1E0] mt-1">
                  {meetsMin
                    ? conditionLabel
                    : `Requires ${conditionLabel.toLowerCase()} · Add ₹${remaining.toLocaleString('en-IN')} more`}
                </p>
              </div>
              {isApplied ? (
                <span className="text-[11px] font-nav uppercase tracking-[0.1em] font-semibold text-emerald-300 shrink-0">
                  Applied
                </span>
              ) : meetsMin ? (
                <button
                  type="button"
                  onClick={() => onApply(c.code)}
                  className="min-h-[34px] px-3.5 rounded-full plum-pill-btn text-[11px] font-nav uppercase tracking-[0.1em] font-semibold shrink-0 transition"
                >
                  Apply
                </button>
              ) : (
                <span className="text-[10px] font-nav uppercase tracking-[0.08em] text-[#D6D1E0]/80 text-right shrink-0">
                  Min ₹{c.minSubtotal.toLocaleString('en-IN')}
                </span>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const CartPage: React.FC = () => {
  const {
    products,
    cart,
    savedForLater,
    settings,
    loading,
    customerToken,
    customerUser,
    updateCartQty,
    removeFromCart,
    saveItemForLater,
    moveSavedToCart,
    navigate,
  } = useStore();

  const activeCoupons = useActiveCoupons('checkout');
  const [couponInput, setCouponInput] = useState('');
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountAmount: number } | null>(
    null,
  );
  const [couponError, setCouponError] = useState<string | null>(null);

  const lines = useMemo(
    () =>
      cart
        .map((item) => {
          const product = products.find((p) => p.id === item.productId);
          return product ? { ...item, product } : null;
        })
        .filter((x): x is { productId: string; quantity: number; product: (typeof products)[number] } =>
          Boolean(x),
        ),
    [cart, products],
  );

  const totalQuantity = lines.reduce((sum, l) => sum + l.quantity, 0);

  const subtotal = lines.reduce((sum, l) => sum + (l.product.price || 0) * l.quantity, 0);
  const unverifiedInCart = lines.some(
    (l) => l.product.price === null || l.product.price <= 0 || !l.product.inStock,
  );
  const discount = appliedCoupon?.discountAmount || 0;
  const netSubtotal = Math.max(0, subtotal - discount);

  const shipping = calculateShippingForQty(totalQuantity, false, settings.shippingTiers);
  const tax = Math.round(((netSubtotal * settings.taxRatePercent) / 100) * 100) / 100;
  const total = Math.round((netSubtotal + shipping + tax) * 100) / 100;

  const applyCouponCode = async (rawCode: string) => {
    setCouponError(null);
    const trimmed = rawCode.trim();
    if (!trimmed) return;
    setCouponInput(trimmed.toUpperCase());
    try {
      const resp = await fetch('/api/coupons/validate', {
        method: 'POST',
        credentials: 'same-origin',
        headers: buildApiHeaders(customerToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          code: trimmed,
          subtotal,
          scope: 'checkout',
          email: customerUser?.email || '',
          phone: customerUser?.phone || '',
        }),
      });
      const data = await safeJson<{ error?: string; coupon?: CouponCode; discountAmount?: number }>(resp);
      if (!resp.ok || !data.coupon) {
        setAppliedCoupon(null);
        setCouponError(data.error || 'Coupon code is not valid.');
      } else {
        setAppliedCoupon({ code: data.coupon.code, discountAmount: Number(data.discountAmount || 0) });
        setCouponInput(data.coupon.code);
      }
    } catch {
      setCouponError('Unable to validate coupon right now.');
    }
  };

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    await applyCouponCode(couponInput);
  };

  return (
    <div className="bg-transparent text-[#FFFFFF] pt-28 pb-20 min-h-screen px-4 sm:px-6">
      <div className="max-w-7xl mx-auto">
        <div className="pb-8 border-b border-white/15">
          <p className="text-xs font-nav tracking-[0.22em] uppercase text-[#D4AF37] font-semibold">
            Your Selection
          </p>
          <h1 className="font-editorial text-4xl sm:text-5xl font-medium text-[#FFFFFF] mt-1">
            Shopping Bag
          </h1>
        </div>

        {loading && cart.length > 0 && lines.length === 0 ? (
          <div className="mt-10 obsidian-glass rounded-[28px] p-12 text-center space-y-3">
            <p className="font-editorial text-3xl text-[#FFFFFF]">Loading your shopping bag...</p>
          </div>
        ) : lines.length === 0 ? (
          <div className="mt-10 obsidian-glass rounded-[28px] p-12 text-center space-y-5">
            <p className="font-editorial text-3xl text-[#FFFFFF]">Your shopping bag is empty.</p>
            <button
              type="button"
              onClick={() => navigate('/shop')}
              className="min-h-[44px] px-7 py-3 plum-pill-btn text-xs font-nav tracking-[0.12em] uppercase font-semibold"
            >
              Browse Formulations
            </button>
          </div>
        ) : (
          <div className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start">
            <div className="lg:col-span-8 space-y-4">
              {lines.map(({ product, quantity }) => (
                <div
                  key={product.id}
                  className="obsidian-glass rounded-[28px] p-5 flex flex-col sm:flex-row gap-5 items-start sm:items-center"
                >
                  <div className="w-24 h-28 bg-white/5 border border-white/15 rounded-2xl shrink-0 overflow-hidden">
                    <ProductVisualFrame
                      imageUrl={product.imageUrl}
                      name={product.name}
                      packSize={product.packSize}
                      className="w-full h-full"
                    />
                  </div>
                  <div className="flex-1 min-w-0">
                    <p className="text-xs font-nav uppercase tracking-[0.12em] text-[#E7D3A1]">
                      {product.category} · {product.packSize}
                    </p>
                    <button
                      type="button"
                      onClick={() => navigate(`/product/${product.slug}`)}
                      className="font-editorial text-2xl font-semibold text-[#FFFFFF] text-left hover:text-[#E7D3A1] transition-colors"
                    >
                      {product.name}
                    </button>
                    <p className="text-sm font-numeric font-medium text-[#E7D3A1] mt-1">
                      {product.price !== null
                        ? `₹${product.price.toLocaleString('en-IN')} each`
                        : formatProductPrice(product.price)}
                    </p>
                  </div>

                  <div className="flex items-center gap-4 self-end sm:self-center">
                    <div className="inline-flex items-center bg-white/8 border border-white/20 rounded-full">
                      <button
                        type="button"
                        onClick={() => updateCartQty(product.id, quantity - 1)}
                        aria-label="Decrease quantity"
                        className="w-10 h-10 inline-flex items-center justify-center text-[#FFFFFF] hover:text-[#E7D3A1]"
                      >
                        <Minus className="w-3.5 h-3.5" />
                      </button>
                      <span className="w-9 text-center text-sm font-numeric font-semibold text-[#FFFFFF]">
                        {quantity}
                      </span>
                      <button
                        type="button"
                        onClick={() => updateCartQty(product.id, quantity + 1)}
                        aria-label="Increase quantity"
                        className="w-10 h-10 inline-flex items-center justify-center text-[#FFFFFF] hover:text-[#E7D3A1]"
                      >
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    </div>

                    <span className="min-w-[80px] text-right font-numeric font-semibold text-[#FFFFFF]">
                      {product.price !== null
                        ? `₹${(product.price * quantity).toLocaleString('en-IN')}`
                        : formatProductPrice(product.price)}
                    </span>

                    <div className="flex flex-col gap-1">
                      <button
                        type="button"
                        onClick={() => saveItemForLater(product.id)}
                        className="text-[11px] font-nav uppercase tracking-[0.06em] text-[#E7D3A1] hover:text-[#FFFFFF] underline"
                      >
                        Save
                      </button>
                      <button
                        type="button"
                        onClick={() => removeFromCart(product.id)}
                        aria-label={`Remove ${product.name}`}
                        className="text-[11px] font-nav uppercase tracking-[0.06em] text-[#FF8BA7] hover:text-[#FFFFFF] inline-flex items-center gap-1"
                      >
                        <Trash2 className="w-3 h-3" />
                        Remove
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>

            <aside className="lg:col-span-4 obsidian-glass rounded-[28px] p-6 sm:p-8 space-y-5">
              <h2 className="font-editorial text-2xl font-semibold text-[#FFFFFF]">Order Summary</h2>

              <form onSubmit={handleApplyCoupon} className="flex gap-2">
                <input
                  type="text"
                  value={couponInput}
                  onChange={(e) => setCouponInput(e.target.value)}
                  placeholder="Coupon code (optional)"
                  aria-label="Coupon code"
                  className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl ivory-input text-sm"
                />
                <button
                  type="submit"
                  className="min-h-[44px] px-4 py-2 ivory-pill-btn text-xs font-nav tracking-[0.1em] uppercase font-semibold whitespace-nowrap"
                >
                  Apply
                </button>
              </form>
              {couponError && <p className="text-xs text-[#FF8BA7]">{couponError}</p>}
              {appliedCoupon && (
                <p className="text-xs text-emerald-300 font-medium">
                  Coupon {appliedCoupon.code} applied (−₹
                  {appliedCoupon.discountAmount.toLocaleString('en-IN')}).
                </p>
              )}
              <ActiveCouponsList
                coupons={activeCoupons}
                subtotal={subtotal}
                appliedCode={appliedCoupon?.code}
                onApply={(code) => void applyCouponCode(code)}
              />

              <div className="space-y-2.5 pt-3 border-t border-white/15 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#D6D1E0]">Subtotal</span>
                  <span className="font-numeric font-medium text-[#FFFFFF]">
                    ₹{subtotal.toLocaleString('en-IN')}
                  </span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-emerald-300 font-medium">
                    <span>Coupon Discount</span>
                    <span className="font-numeric">−₹{discount.toLocaleString('en-IN')}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-[#D6D1E0]">Shipping</span>
                  <span className="font-numeric font-medium text-[#FFFFFF]">
                    {shipping === 0 ? 'Complimentary' : `₹${shipping.toLocaleString('en-IN')}`}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span className="text-[#D6D1E0]">Applicable Taxes</span>
                  <span className="font-numeric font-medium text-[#FFFFFF]">
                    ₹{tax.toLocaleString('en-IN')}
                  </span>
                </div>
                <div className="flex justify-between pt-3 border-t border-white/15 text-base font-semibold text-[#FFFFFF]">
                  <span>Total Payable</span>
                  <span className="font-numeric text-[#E7D3A1]">
                    ₹{total.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              {unverifiedInCart && (
                <p className="text-xs text-[#FFE69A] bg-[#D4AF37]/15 border border-[#D4AF37]/40 rounded-xl p-3">
                  Checkout is disabled because one or more formulations lack a verified INR price.
                </p>
              )}

              <button
                type="button"
                disabled={unverifiedInCart}
                onClick={() =>
                  navigate(
                    appliedCoupon
                      ? `/checkout?coupon=${encodeURIComponent(appliedCoupon.code)}`
                      : '/checkout',
                  )
                }
                className="w-full min-h-[48px] px-6 py-3.5 plum-pill-btn text-xs font-nav tracking-[0.12em] uppercase font-semibold disabled:opacity-45 disabled:cursor-not-allowed inline-flex items-center justify-center gap-2"
              >
                Proceed to Checkout
                <ArrowRight className="w-4 h-4" />
              </button>
            </aside>
          </div>
        )}

        {savedForLater.length > 0 && (
          <div className="mt-12 obsidian-glass rounded-[28px] p-6 sm:p-8">
            <h2 className="font-editorial text-2xl text-[#FFFFFF] mb-4">Saved for Later</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
              {savedForLater.map((s) => {
                const prod = products.find((p) => p.id === s.productId);
                if (!prod) return null;
                return (
                  <div
                    key={prod.id}
                    className="bg-white/6 border border-white/15 rounded-2xl p-4 flex justify-between items-center gap-3"
                  >
                    <div>
                      <p className="font-editorial text-lg text-[#FFFFFF]">{prod.name}</p>
                      <p className="text-xs font-numeric text-[#E7D3A1]">
                        {formatProductPrice(prod.price)}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => moveSavedToCart(prod.id)}
                      className="text-xs font-nav uppercase tracking-[0.08em] text-[#E7D3A1] hover:text-[#FFFFFF] underline shrink-0"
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
    </div>
  );
};

export const CheckoutPage: React.FC = () => {
  const {
    products,
    cart,
    settings,
    cashfreeConfigured,
    cashfreeEnv,
    customerToken,
    customerUser,
    setCustomerSession,
    showToast,
    clearCart,
    refreshCatalog,
    navigate,
  } = useStore();

  const initialCoupon = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('coupon') || '';
  }, []);

  const savedAddresses = useMemo(() => {
    const list = customerUser?.addresses || [];
    return [...list].sort((a, b) => (a.isPrimary ? -1 : b.isPrimary ? 1 : 0));
  }, [customerUser]);
  const defaultAddr = savedAddresses.find((a) => a.isPrimary) || savedAddresses[0];
  const [selectedAddressId, setSelectedAddressId] = useState<string>(defaultAddr?.id || 'new');
  const [saveAddressForFuture, setSaveAddressForFuture] = useState<boolean>(!defaultAddr);
  const [addressTag, setAddressTag] = useState<'Home' | 'Office' | 'Family' | 'Other'>('Home');
  const [customAddressTag, setCustomAddressTag] = useState('');
  const [makePrimaryAddress, setMakePrimaryAddress] = useState<boolean>(savedAddresses.length === 0);
  const [savingPrimaryId, setSavingPrimaryId] = useState<string | null>(null);

  const [fullName, setFullName] = useState(defaultAddr?.fullName || customerUser?.name || '');
  const [phone, setPhone] = useState(defaultAddr?.phone || customerUser?.phone || '');
  const [email, setEmail] = useState(customerUser?.email || '');
  const [houseNo, setHouseNo] = useState(defaultAddr?.houseNo || '');
  const [street, setStreet] = useState(defaultAddr?.street || '');
  const [landmark, setLandmark] = useState(defaultAddr?.landmark || '');
  const [pinCode, setPinCode] = useState(defaultAddr?.pinCode || '');
  const [city, setCity] = useState(defaultAddr?.city || '');
  const [stateName, setStateName] = useState(defaultAddr?.state || 'Maharashtra');
  const [country, setCountry] = useState(defaultAddr?.country || 'India');
  const [billingDifferent, setBillingDifferent] = useState(false);
  const [billingAddress, setBillingAddress] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [consent, setConsent] = useState(false);

  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(
    cashfreeConfigured ? 'cashfree' : 'cod',
  );
  const activeCoupons = useActiveCoupons('checkout');
  const [couponInput, setCouponInput] = useState(initialCoupon);
  const [appliedCoupon, setAppliedCoupon] = useState<{ code: string; discountAmount: number } | null>(
    null,
  );
  const [couponError, setCouponError] = useState<string | null>(null);
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!customerUser) return;
    const addr = customerUser.addresses?.find((a) => a.isPrimary) || customerUser.addresses?.[0];
    setFullName((prev) => prev || addr?.fullName || customerUser.name || '');
    setPhone((prev) => prev || addr?.phone || customerUser.phone || '');
    setEmail((prev) => prev || customerUser.email || '');
    if (addr) {
      setSelectedAddressId((prev) => (prev === 'new' ? addr.id : prev));
      setSaveAddressForFuture(false);
      setHouseNo((prev) => prev || addr.houseNo || '');
      setStreet((prev) => prev || addr.street || '');
      setLandmark((prev) => prev || addr.landmark || '');
      setPinCode((prev) => prev || addr.pinCode || '');
      setCity((prev) => prev || addr.city || '');
      setStateName((prev) => prev || addr.state || 'Maharashtra');
      setCountry((prev) => prev || addr.country || 'India');
    }
  }, [customerUser]);

  // Auto-fill city and state from PIN code using India Post API
  useEffect(() => {
    const cleanPin = pinCode.trim();
    if (!/^\d{6}$/.test(cleanPin)) return;

    const controller = new AbortController();
    fetch(`https://api.postalpincode.in/pincode/${cleanPin}`, { signal: controller.signal })
      .then((r) => r.json())
      .then((data) => {
        if (
          Array.isArray(data) &&
          data[0]?.Status === 'Success' &&
          Array.isArray(data[0].PostOffice) &&
          data[0].PostOffice.length > 0
        ) {
          const po = data[0].PostOffice[0];
          const district = po.District || po.Block || po.Circle || '';
          const state = po.State || '';
          if (district) setCity(district);
          if (state) setStateName(state);
        }
      })
      .catch(() => {
        // Ignore network/abort errors
      });
    return () => controller.abort();
  }, [pinCode]);

  const applySavedAddress = (addr: SavedAddress) => {
    setSelectedAddressId(addr.id);
    setSaveAddressForFuture(false);
    setFullName(addr.fullName || customerUser?.name || '');
    setPhone(addr.phone || customerUser?.phone || '');
    setHouseNo(addr.houseNo || '');
    setStreet(addr.street || '');
    setLandmark(addr.landmark || '');
    setPinCode(addr.pinCode || '');
    setCity(addr.city || '');
    setStateName(addr.state || 'Maharashtra');
    setCountry(addr.country || 'India');
  };

  const startNewAddress = () => {
    setSelectedAddressId('new');
    setSaveAddressForFuture(true);
    setMakePrimaryAddress(savedAddresses.length === 0);
    setHouseNo('');
    setStreet('');
    setLandmark('');
    setPinCode('');
    setCity('');
  };

  const handleSetPrimaryAddress = async (addrId: string) => {
    if (!customerUser) return;
    setSavingPrimaryId(addrId);
    try {
      const resp = await fetch(`/api/account/addresses/${encodeURIComponent(addrId)}/primary`, {
        method: 'PUT',
        credentials: 'same-origin',
        headers: buildApiHeaders(customerToken),
      });
      const d = await safeJson<{ user?: CustomerUser }>(resp, {});
      if (resp.ok && d.user) {
        setCustomerSession(customerToken, d.user);
        showToast('Primary delivery address updated.');
      }
    } finally {
      setSavingPrimaryId(null);
    }
  };

  const lines = useMemo(
    () =>
      cart
        .map((item) => {
          const product = products.find((p) => p.id === item.productId);
          return product ? { ...item, product } : null;
        })
        .filter((x): x is { productId: string; quantity: number; product: (typeof products)[number] } =>
          Boolean(x),
        ),
    [cart, products],
  );

  const totalQuantity = lines.reduce((sum, l) => sum + l.quantity, 0);

  const unverifiedInCart = lines.some(
    (l) => l.product.price === null || l.product.price <= 0 || !l.product.inStock,
  );
  const subtotal = lines.reduce((sum, l) => sum + (l.product.price || 0) * l.quantity, 0);

  const discount = appliedCoupon?.discountAmount || 0;
  const netSubtotal = Math.max(0, subtotal - discount);

  const prepaidShipping = calculateShippingForQty(totalQuantity, false, settings.shippingTiers);
  const codShipping = calculateShippingForQty(totalQuantity, true, settings.shippingTiers);
  const shipping = paymentMethod === 'cod' ? codShipping : prepaidShipping;
  const tax = Math.round(((netSubtotal * settings.taxRatePercent) / 100) * 100) / 100;
  const total = Math.round((netSubtotal + shipping + tax) * 100) / 100;

  const validateCouponCode = async (rawCode: string, currentSubtotal: number) => {
    const trimmed = rawCode.trim();
    if (!trimmed) {
      setAppliedCoupon(null);
      setCouponError(null);
      return;
    }
    setValidatingCoupon(true);
    setCouponError(null);
    try {
      const resp = await fetch('/api/coupons/validate', {
        method: 'POST',
        credentials: 'same-origin',
        headers: buildApiHeaders(customerToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          code: trimmed,
          subtotal: currentSubtotal,
          scope: 'checkout',
          email,
          phone,
        }),
      });
      const data = await safeJson<{ error?: string; coupon?: CouponCode; discountAmount?: number }>(resp);
      if (!resp.ok || !data.coupon) {
        setAppliedCoupon(null);
        setCouponError(data.error || 'Coupon code is not valid.');
      } else {
        setAppliedCoupon({ code: data.coupon.code, discountAmount: Number(data.discountAmount || 0) });
        setCouponInput(data.coupon.code);
      }
    } catch {
      setCouponError('Unable to validate coupon right now.');
    } finally {
      setValidatingCoupon(false);
    }
  };

  useEffect(() => {
    if (initialCoupon && subtotal > 0) {
      void validateCouponCode(initialCoupon, subtotal);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [initialCoupon, subtotal]);

  const handleApplyCoupon = () => {
    void validateCouponCode(couponInput, subtotal);
  };

  const handleRemoveCoupon = () => {
    setAppliedCoupon(null);
    setCouponInput('');
    setCouponError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (lines.length === 0) {
      setError('Your shopping bag is empty.');
      return;
    }
    if (unverifiedInCart) {
      setError('Checkout is disabled for items without a verified INR price.');
      return;
    }
    const missing: string[] = [];
    if (!fullName.trim()) missing.push('Full Name');
    if (!phone.trim()) missing.push('Mobile Number');
    if (!email.trim()) missing.push('Email Address');
    if (!houseNo.trim()) missing.push('House/Flat No.');
    if (!street.trim()) missing.push('Street/Area');
    if (!pinCode.trim()) missing.push('PIN Code');
    if (!city.trim()) missing.push('City');
    if (!stateName.trim()) missing.push('State');
    if (!country.trim()) missing.push('Country');
    if (billingDifferent && !billingAddress.trim()) missing.push('Billing Address');
    if (!consent) missing.push('Terms & Disclaimer consent');

    if (missing.length > 0) {
      setError(`Missing: ${missing.join(', ')}.`);
      return;
    }
    setSubmitting(true);
    try {
      const idempotencyKey =
        typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
          ? crypto.randomUUID()
          : `ord-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      const headers = buildApiHeaders(customerToken, {
        'Content-Type': 'application/json',
        'Idempotency-Key': idempotencyKey,
      });

      const resp = await fetch('/api/orders/create', {
        method: 'POST',
        credentials: 'same-origin',
        headers,
        body: JSON.stringify({
          items: cart,
          couponCode: appliedCoupon?.code || null,
          paymentMethod,
          consent,
          customer: {
            fullName,
            phone,
            email,
            shippingAddress: {
              houseNo,
              street,
              landmark,
              pinCode,
              city,
              state: stateName,
              country,
            },
            billingAddressDifferent: billingDifferent,
            billingAddress: billingDifferent ? billingAddress : undefined,
            orderNotes,
          },
        }),
      });
      const rawText = await resp.text();
      let data: {
        error?: string;
        order?: OrderRecord;
        cashfree?: { paymentSessionId?: string; environment?: string };
      } = {};
      try {
        data = rawText ? JSON.parse(rawText) : {};
      } catch {
        data = {
          error: `Server returned an unexpected response (HTTP ${resp.status}). Please try again.`,
        };
      }

      if (!resp.ok || !data.order) {
        setError(data.error || `Could not complete checkout (HTTP ${resp.status}). Please check your entries.`);
        return;
      }

      const createdOrder: OrderRecord = data.order;
      let latestUser = customerUser;
      if (customerUser && saveAddressForFuture) {
        const finalTag =
          addressTag === 'Other'
            ? customAddressTag.trim() || 'Other'
            : addressTag;
        try {
          const addrResp = await fetch('/api/account/addresses', {
            method: 'POST',
            credentials: 'same-origin',
            headers: buildApiHeaders(customerToken, { 'Content-Type': 'application/json' }),
            body: JSON.stringify({
              label: finalTag,
              fullName,
              phone,
              houseNo,
              street,
              landmark,
              pinCode,
              city,
              state: stateName,
              country,
              isPrimary: makePrimaryAddress || savedAddresses.length === 0,
            }),
          });
          const addrData = await safeJson<{ user?: CustomerUser }>(addrResp, {});
          if (addrResp.ok && addrData.user) {
            latestUser = addrData.user;
            setCustomerSession(customerToken, addrData.user);
          }
        } catch {
          // Non-blocking address save
        }
      }
      if (auth.currentUser && auth.currentUser.emailVerified && createdOrder.userId === auth.currentUser.uid) {
        try {
          if (latestUser) {
            await saveCustomerToFirestore(latestUser, 'google');
          }
          await saveOrderToFirestore(createdOrder);
        } catch (syncErr) {
          console.warn('Firestore order backup deferred:', syncErr);
        }
      }
      if (paymentMethod === 'cashfree' && data.cashfree?.paymentSessionId) {
        const sessionId = data.cashfree.paymentSessionId;
        const cfMode = data.cashfree.environment || 'sandbox';
        const existingCashfree = (window as unknown as {
          Cashfree?: (opts: { mode: string }) => {
            checkout: (opts: { paymentSessionId: string; redirectTarget: string }) => unknown;
          };
        }).Cashfree;

        if (existingCashfree) {
          const cf = existingCashfree({ mode: cfMode });
          await Promise.resolve(
            cf.checkout({
              paymentSessionId: sessionId,
              redirectTarget: '_self',
            }),
          );
          return;
        }

        await new Promise<void>((resolve, reject) => {
          const script = document.createElement('script');
          script.src = 'https://sdk.cashfree.com/js/v3/cashfree.js';
          script.async = true;
          script.onload = async () => {
            try {
              const CashfreeFn = (window as unknown as {
                Cashfree?: (opts: { mode: string }) => {
                  checkout: (opts: { paymentSessionId: string; redirectTarget: string }) => unknown;
                };
              }).Cashfree;
              if (CashfreeFn) {
                const cf = CashfreeFn({ mode: cfMode });
                await Promise.resolve(
                  cf.checkout({
                    paymentSessionId: sessionId,
                    redirectTarget: '_self',
                  }),
                );
              } else {
                navigate(`/order-confirmation?order_ref=${encodeURIComponent(createdOrder.reference)}`);
              }
              resolve();
            } catch (cfErr) {
              reject(cfErr);
            }
          };
          script.onerror = () => reject(new Error('Unable to load Cashfree payment SDK. Please check your connection or disable ad-blockers.'));
          document.body.appendChild(script);
        });
        return;
      }

      clearCart();
      void refreshCatalog();
      window.sessionStorage.setItem('atmiya_last_order', JSON.stringify(createdOrder));
      navigate(`/order-confirmation?order_ref=${encodeURIComponent(createdOrder.reference)}`);
    } catch (err) {
      setError(
        err instanceof Error && err.message && err.message !== 'Failed to fetch'
          ? err.message
          : 'Network error while submitting your order. Please check your connection and try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="bg-transparent text-[#FFFFFF] pt-28 pb-20 min-h-screen px-4 sm:px-6">
      <div className="max-w-7xl mx-auto">
        <div className="pb-8 border-b border-white/15 flex flex-col sm:flex-row sm:items-end justify-between gap-4">
          <div>
            <p className="text-xs font-nav tracking-[0.22em] uppercase text-[#D4AF37] font-semibold">
              Secure Checkout
            </p>
            <h1 className="font-editorial text-4xl sm:text-5xl font-medium text-[#FFFFFF] mt-1">
              Delivery &amp; Payment
            </h1>
          </div>
          {!customerUser && (
            <button
              type="button"
              onClick={() => navigate('/account')}
              className="text-xs font-nav uppercase tracking-[0.1em] text-[#E7D3A1] hover:text-[#FFFFFF] underline"
            >
              Sign in for saved addresses (Guest Checkout active)
            </button>
          )}
        </div>

        <form
          onSubmit={handleSubmit}
          className="mt-10 grid grid-cols-1 lg:grid-cols-12 gap-10 items-start"
          noValidate
        >
          <div className="lg:col-span-7 obsidian-glass rounded-[28px] p-6 sm:p-8 space-y-6">
            <h2 className="font-editorial text-2xl font-semibold text-[#FFFFFF]">
              Contact &amp; Delivery Address
            </h2>

            {customerUser && savedAddresses.length > 0 && (
              <div className="space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs font-nav uppercase tracking-[0.12em] text-[#E7D3A1] font-semibold inline-flex items-center gap-1.5">
                    <MapPin className="w-3.5 h-3.5" />
                    Saved Addresses (Slide to Select)
                  </p>
                  <button
                    type="button"
                    onClick={startNewAddress}
                    className="text-xs text-[#E7D3A1] underline hover:text-[#FFFFFF]"
                  >
                    + Add New Address
                  </button>
                </div>

                <div className="flex gap-3 overflow-x-auto pb-2 snap-x">
                  {savedAddresses.map((addr) => {
                    const isSelected = selectedAddressId === addr.id;
                    return (
                      <div
                        key={addr.id}
                        role="button"
                        tabIndex={0}
                        onClick={() => applySavedAddress(addr)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter' || e.key === ' ') {
                            e.preventDefault();
                            applySavedAddress(addr);
                          }
                        }}
                        className={`snap-start shrink-0 w-64 rounded-2xl p-3.5 border text-left transition-all cursor-pointer space-y-1.5 ${
                          isSelected
                            ? 'bg-[#D4AF37]/15 border-[#D4AF37] shadow-[0_0_16px_rgba(212,175,55,0.25)]'
                            : 'bg-white/[0.04] border-white/15 hover:border-[#D4AF37]/50'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="px-2.5 py-0.5 rounded-full text-[10px] font-nav uppercase tracking-wider font-semibold bg-white/10 text-[#E7D3A1]">
                            {addr.label || 'Saved'}
                          </span>
                          {addr.isPrimary ? (
                            <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-[#D4AF37]">
                              <Star className="w-3 h-3 fill-[#D4AF37]" /> Primary
                            </span>
                          ) : (
                            <button
                              type="button"
                              disabled={savingPrimaryId === addr.id}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSetPrimaryAddress(addr.id);
                              }}
                              className="text-[10px] text-[#D6D1E0] underline hover:text-[#E7D3A1]"
                            >
                              {savingPrimaryId === addr.id ? 'Saving...' : 'Make Primary'}
                            </button>
                          )}
                        </div>
                        <p className="text-xs font-semibold text-[#FFFFFF] truncate">
                          {addr.fullName}
                        </p>
                        <p className="text-[11px] text-[#D6D1E0]/85 line-clamp-2 leading-snug">
                          {addr.houseNo}, {addr.street}, {addr.city} — {addr.pinCode}
                        </p>
                        <p className="text-[10px] text-[#D6D1E0]/70 tabular-nums">{addr.phone}</p>
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    onClick={startNewAddress}
                    className={`snap-start shrink-0 w-44 rounded-2xl p-3.5 border border-dashed flex flex-col items-center justify-center gap-1.5 text-xs transition-all ${
                      selectedAddressId === 'new'
                        ? 'bg-[#D4AF37]/15 border-[#D4AF37] text-[#E7D3A1]'
                        : 'bg-white/[0.02] border-white/25 text-[#D6D1E0] hover:border-[#D4AF37]/60'
                    }`}
                  >
                    <Plus className="w-5 h-5" />
                    <span className="font-semibold">New Address</span>
                  </button>
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="block space-y-1.5 sm:col-span-2">
                <span className="text-xs font-nav uppercase tracking-[0.08em] text-[#E7D3A1]">
                  Full Name *
                </span>
                <input
                  type="text"
                  required
                  value={fullName}
                  onChange={(e) => setFullName(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl ivory-input"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-nav uppercase tracking-[0.08em] text-[#E7D3A1]">
                  Mobile Number *
                </span>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl ivory-input"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-nav uppercase tracking-[0.08em] text-[#E7D3A1]">
                  Email Address *
                </span>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl ivory-input"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-nav uppercase tracking-[0.08em] text-[#E7D3A1]">
                  House / Flat No. *
                </span>
                <input
                  type="text"
                  required
                  value={houseNo}
                  onChange={(e) => setHouseNo(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl ivory-input"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-nav uppercase tracking-[0.08em] text-[#E7D3A1]">
                  Building / Street *
                </span>
                <input
                  type="text"
                  required
                  value={street}
                  onChange={(e) => setStreet(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl ivory-input"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-nav uppercase tracking-[0.08em] text-[#E7D3A1]">
                  Landmark (Optional)
                </span>
                <input
                  type="text"
                  value={landmark}
                  onChange={(e) => setLandmark(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl ivory-input"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-nav uppercase tracking-[0.08em] text-[#E7D3A1]">
                  PIN Code *
                </span>
                <input
                  type="text"
                  required
                  value={pinCode}
                  onChange={(e) => setPinCode(e.target.value)}
                  placeholder="400053"
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl ivory-input font-numeric"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-nav uppercase tracking-[0.08em] text-[#E7D3A1]">
                  City *
                </span>
                <input
                  type="text"
                  required
                  value={city}
                  onChange={(e) => setCity(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl ivory-input"
                />
              </label>

              <label className="block space-y-1.5">
                <span className="text-xs font-nav uppercase tracking-[0.08em] text-[#E7D3A1]">
                  State *
                </span>
                <input
                  type="text"
                  required
                  value={stateName}
                  onChange={(e) => setStateName(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl ivory-input"
                />
              </label>

              <label className="block space-y-1.5 sm:col-span-2">
                <span className="text-xs font-nav uppercase tracking-[0.08em] text-[#E7D3A1]">
                  Country *
                </span>
                <input
                  type="text"
                  required
                  value={country}
                  onChange={(e) => setCountry(e.target.value)}
                  className="w-full min-h-[44px] px-3.5 py-2 rounded-xl ivory-input"
                />
              </label>
            </div>

            {customerUser && (
              <div className="rounded-2xl bg-white/[0.04] border border-white/15 p-4 space-y-3 text-xs">
                <label className="flex items-center gap-2.5 cursor-pointer text-[#FFFFFF] font-medium">
                  <input
                    type="checkbox"
                    checked={saveAddressForFuture}
                    onChange={(e) => setSaveAddressForFuture(e.target.checked)}
                    className="w-4 h-4 accent-[#D4AF37]"
                  />
                  <span>Save this address for future checkouts</span>
                </label>

                {saveAddressForFuture && (
                  <div className="space-y-3 pt-1">
                    <div className="space-y-1.5">
                      <span className="block text-[11px] font-nav uppercase tracking-wider text-[#E7D3A1]">
                        Address Tag
                      </span>
                      <div className="flex flex-wrap gap-2">
                        {(['Home', 'Office', 'Family', 'Other'] as const).map((tagOption) => (
                          <button
                            key={tagOption}
                            type="button"
                            onClick={() => setAddressTag(tagOption)}
                            className={`px-3.5 py-1.5 rounded-full text-xs font-nav uppercase tracking-wider border transition-colors ${
                              addressTag === tagOption
                                ? 'bg-[#D4AF37] text-[#24152F] border-[#D4AF37] font-semibold'
                                : 'bg-white/5 text-[#D6D1E0] border-white/20 hover:border-[#D4AF37]/50'
                            }`}
                          >
                            {tagOption}
                          </button>
                        ))}
                      </div>
                      {addressTag === 'Other' && (
                        <input
                          type="text"
                          value={customAddressTag}
                          onChange={(e) => setCustomAddressTag(e.target.value)}
                          placeholder="Enter custom tag (e.g. Clinic, Parents)"
                          className="mt-2 w-full min-h-[40px] px-3 py-1.5 rounded-xl ivory-input text-xs"
                        />
                      )}
                    </div>

                    <label className="flex items-center gap-2.5 cursor-pointer text-[#D6D1E0]">
                      <input
                        type="checkbox"
                        checked={makePrimaryAddress}
                        onChange={(e) => setMakePrimaryAddress(e.target.checked)}
                        className="w-4 h-4 accent-[#D4AF37]"
                      />
                      <span>Make this my Primary address</span>
                    </label>
                  </div>
                )}
              </div>
            )}

            <label className="flex items-center gap-2.5 text-sm text-[#E2DFEB] cursor-pointer">
              <input
                type="checkbox"
                checked={billingDifferent}
                onChange={(e) => setBillingDifferent(e.target.checked)}
                className="w-4 h-4 accent-[#C82B52]"
              />
              Use a different billing address
            </label>

            {billingDifferent && (
              <textarea
                rows={2}
                value={billingAddress}
                onChange={(e) => setBillingAddress(e.target.value)}
                placeholder="Enter complete billing address"
                className="w-full px-3.5 py-2.5 rounded-xl ivory-input"
              />
            )}

            <label className="block space-y-1.5">
              <span className="text-xs font-nav uppercase tracking-[0.08em] text-[#E7D3A1]">
                Order Notes (Optional)
              </span>
              <textarea
                rows={2}
                value={orderNotes}
                onChange={(e) => setOrderNotes(e.target.value)}
                placeholder="Delivery preferences or practitioner reference"
                className="w-full px-3.5 py-2.5 rounded-xl ivory-input"
              />
            </label>
          </div>

          <div className="lg:col-span-5 space-y-6">
            <div className="obsidian-glass rounded-[28px] p-6 sm:p-8 space-y-5">
              <h2 className="font-editorial text-2xl font-semibold text-[#FFFFFF]">Payment Method</h2>

              <div className="space-y-3">
                <label
                  className={`block p-4 rounded-2xl border cursor-pointer transition-[border-color,background-color,box-shadow] duration-200 ${
                    paymentMethod === 'cashfree'
                      ? 'bg-gradient-to-br from-[#C82B52]/25 to-[#392448]/60 text-[#FFFFFF] border-[#D4AF37] shadow-[0_12px_28px_-10px_rgba(200,43,82,0.35)]'
                      : 'bg-white/[0.05] border-white/20 hover:border-[#D4AF37]/60 text-[#FFFFFF]'
                  }`}
                >
                  <div className="flex items-start gap-3">
                    <input
                      type="radio"
                      name="paymentMethod"
                      checked={paymentMethod === 'cashfree'}
                      onChange={() => setPaymentMethod('cashfree')}
                      className="mt-1 accent-[#D4AF37]"
                    />
                    <div>
                      <div className="flex items-center justify-between gap-2 font-medium text-sm">
                        <span className="flex items-center gap-2">
                          <CreditCard className="w-4 h-4 text-[#D4AF37]" />
                          Cashfree Online Payment ({cashfreeEnv})
                        </span>
                        <span className="text-xs font-numeric text-[#E7D3A1]">
                          Shipping ₹{prepaidShipping.toLocaleString('en-IN')}
                        </span>
                      </div>
                      <p className="text-xs mt-1 text-[#D6D1E0]">
                        UPI, Debit &amp; Credit Cards, and Net Banking via Cashfree server-verified
                        checkout.
                      </p>
                      {!cashfreeConfigured && (
                        <p className="text-[11px] text-[#E7D3A1] mt-1.5">
                          Requires server environment keys (`CASHFREE_APP_ID`, `CASHFREE_SECRET_KEY`).
                        </p>
                      )}
                    </div>
                  </div>
                </label>

                {settings.codEnabled && (
                  <label
                    className={`block p-4 rounded-2xl border cursor-pointer transition-[border-color,background-color,box-shadow] duration-200 ${
                      paymentMethod === 'cod'
                        ? 'bg-gradient-to-br from-[#C82B52]/25 to-[#392448]/60 text-[#FFFFFF] border-[#D4AF37] shadow-[0_12px_28px_-10px_rgba(200,43,82,0.35)]'
                        : 'bg-white/[0.05] border-white/20 hover:border-[#D4AF37]/60 text-[#FFFFFF]'
                    }`}
                  >
                    <div className="flex items-start gap-3">
                      <input
                        type="radio"
                        name="paymentMethod"
                        checked={paymentMethod === 'cod'}
                        onChange={() => setPaymentMethod('cod')}
                        className="mt-1 accent-[#D4AF37]"
                      />
                      <div>
                        <div className="flex items-center justify-between gap-2 font-medium text-sm">
                          <span className="flex items-center gap-2">
                            <Truck className="w-4 h-4 text-[#D4AF37]" />
                            Cash on Delivery (COD)
                          </span>
                          <span className="text-xs font-numeric text-[#E7D3A1]">
                            Shipping ₹{codShipping.toLocaleString('en-IN')}
                          </span>
                        </div>
                        <p className="text-xs mt-1 text-[#D6D1E0]">
                          Pay ₹{total.toLocaleString('en-IN')} upon delivery.
                        </p>
                      </div>
                    </div>
                  </label>
                )}
              </div>

              <div className="pt-4 border-t border-white/15 space-y-2.5">
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleApplyCoupon();
                      }
                    }}
                    placeholder="Coupon code (optional)"
                    aria-label="Coupon code"
                    className="flex-1 min-h-[44px] px-3.5 py-2 rounded-xl ivory-input text-sm uppercase"
                  />
                  {appliedCoupon ? (
                    <button
                      type="button"
                      onClick={handleRemoveCoupon}
                      className="min-h-[44px] px-4 py-2 ivory-pill-btn text-xs font-nav tracking-[0.1em] uppercase font-semibold whitespace-nowrap"
                    >
                      Remove
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={validatingCoupon || !couponInput.trim()}
                      onClick={handleApplyCoupon}
                      className="min-h-[44px] px-4 py-2 ivory-pill-btn text-xs font-nav tracking-[0.1em] uppercase font-semibold whitespace-nowrap disabled:opacity-45"
                    >
                      {validatingCoupon ? 'Checking...' : 'Apply'}
                    </button>
                  )}
                </div>
                {couponError && <p className="text-xs text-[#FF8BA7]">{couponError}</p>}
                {appliedCoupon && (
                  <p className="text-xs text-emerald-300 font-medium">
                    Coupon {appliedCoupon.code} applied (−₹
                    {appliedCoupon.discountAmount.toLocaleString('en-IN')}).
                  </p>
                )}
                <ActiveCouponsList
                  coupons={activeCoupons}
                  subtotal={subtotal}
                  appliedCode={appliedCoupon?.code}
                  onApply={(code) => {
                    setCouponInput(code);
                    void validateCouponCode(code, subtotal);
                  }}
                />
              </div>

              <div className="pt-4 border-t border-white/15 space-y-2 text-sm">
                <div className="flex justify-between">
                  <span className="text-[#D6D1E0]">Items ({lines.length})</span>
                  <span className="font-numeric text-[#FFFFFF]">
                    ₹{subtotal.toLocaleString('en-IN')}
                  </span>
                </div>
                {discount > 0 && (
                  <div className="flex justify-between text-emerald-300 font-medium">
                    <span>Coupon Discount ({appliedCoupon?.code})</span>
                    <span className="font-numeric">−₹{discount.toLocaleString('en-IN')}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span className="text-[#D6D1E0]">
                    Shipping ({totalQuantity} {totalQuantity === 1 ? 'item' : 'items'} •{' '}
                    {paymentMethod === 'cod' ? 'COD' : 'Prepaid'})
                  </span>
                  <span className="font-numeric text-[#FFFFFF]">
                    {shipping === 0 ? 'Complimentary' : `₹${shipping.toLocaleString('en-IN')}`}
                  </span>
                </div>
                {tax > 0 && (
                  <div className="flex justify-between">
                    <span className="text-[#D6D1E0]">Applicable Taxes</span>
                    <span className="font-numeric text-[#FFFFFF]">
                      ₹{tax.toLocaleString('en-IN')}
                    </span>
                  </div>
                )}
                <div className="flex justify-between font-semibold text-base text-[#FFFFFF] pt-2 border-t border-white/15">
                  <span>Payable Total</span>
                  <span className="font-numeric text-[#E7D3A1]">
                    ₹{total.toLocaleString('en-IN')}
                  </span>
                </div>
              </div>

              <label className="flex items-start gap-2.5 text-xs text-[#D6D1E0] cursor-pointer">
                <input
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                  className="mt-0.5 w-4 h-4 accent-[#C82B52] shrink-0"
                />
                <span>
                  I accept the Terms, Privacy Policy, and Medical Disclaimer, and confirm my
                  delivery details are accurate.
                </span>
              </label>

              {error && (
                <div
                  role="alert"
                  className="p-3.5 rounded-xl bg-[#C82B52]/20 border border-[#C82B52]/50 text-xs text-[#FFB3C6] flex items-start gap-2.5"
                >
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span>{error}</span>
                </div>
              )}

              <button
                type="submit"
                disabled={submitting || unverifiedInCart || lines.length === 0}
                className="w-full min-h-[48px] px-6 py-3.5 plum-pill-btn text-xs font-nav tracking-[0.14em] uppercase font-semibold disabled:opacity-45"
              >
                {submitting
                  ? 'Processing Order...'
                  : paymentMethod === 'cashfree'
                  ? 'Proceed to Cashfree Payment'
                  : 'Place Cash on Delivery Order'}
              </button>

              <p className="text-[11px] text-[#D6D1E0] flex items-center gap-1.5 justify-center">
                <Shield className="w-3.5 h-3.5 text-[#D4AF37]" />
                Server-side price &amp; signature validation enabled.
              </p>
            </div>
          </div>
        </form>
      </div>
    </div>
  );
};

export const OrderConfirmationPage: React.FC = () => {
  const { navigate, clearCart, refreshCatalog } = useStore();
  const orderRef = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('order_ref')?.trim() || '';
  }, []);

  const [initialState] = useState<{ order: OrderRecord | null; shouldVerify: boolean }>(() => {
    let cached: OrderRecord | null = null;
    try {
      const raw = window.sessionStorage.getItem('atmiya_last_order');
      if (raw) {
        const parsed = JSON.parse(raw) as OrderRecord;
        if (!orderRef || parsed.reference === orderRef) {
          cached = parsed;
        }
      }
    } catch {
      cached = null;
    }
    const needsVerify = Boolean(
      orderRef &&
        !(cached && cached.reference === orderRef && (cached.paymentMethod === 'cod' || cached.paymentStatus === 'paid')),
    );
    return { order: cached, shouldVerify: needsVerify };
  });

  const [order, setOrder] = useState<OrderRecord | null>(initialState.order);
  const [verifying, setVerifying] = useState<boolean>(initialState.shouldVerify);

  useEffect(() => {
    if (!orderRef || !initialState.shouldVerify) {
      setVerifying(false);
      return;
    }

    let cancelled = false;
    setVerifying(true);
    fetch('/api/payments/verify', {
      method: 'POST',
      credentials: 'same-origin',
      headers: buildApiHeaders(null, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ orderReference: orderRef }),
    })
      .then((r) => safeJson<{ order?: OrderRecord }>(r, {}))
      .then((d) => {
        if (cancelled) return;
        if (d.order) {
          setOrder(d.order);
          try {
            window.sessionStorage.setItem('atmiya_last_order', JSON.stringify(d.order));
          } catch {
            // ignore storage errors
          }
          if (d.order.paymentStatus === 'paid') {
            clearCart();
            void refreshCatalog();
          }
        }
      })
      .catch(() => {})
      .finally(() => {
        if (!cancelled) setVerifying(false);
      });

    return () => {
      cancelled = true;
    };
  }, [orderRef, initialState.shouldVerify, clearCart]);

  if (verifying) {
    return (
      <div className="bg-transparent text-[#FFFFFF] pt-36 pb-24 text-center max-w-xl mx-auto px-6">
        <div className="obsidian-glass rounded-[28px] p-10">
          <p className="font-editorial text-3xl text-[#FFFFFF]">Verifying payment status...</p>
        </div>
      </div>
    );
  }

  if (!order) {
    return (
      <div className="bg-transparent text-[#FFFFFF] pt-36 pb-24 text-center max-w-xl mx-auto px-6">
        <div className="obsidian-glass rounded-[28px] p-10 space-y-4">
          <h1 className="font-editorial text-4xl text-[#FFFFFF]">Order Summary Unavailable</h1>
          <p className="text-sm text-[#D6D1E0]">
            You can track an existing order from your customer account page using your order
            reference number.
          </p>
          <button
            type="button"
            onClick={() => navigate('/account')}
            className="min-h-[44px] px-6 py-3 plum-pill-btn text-xs font-nav tracking-[0.12em] uppercase font-semibold"
          >
            Go to Order Tracking
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-transparent text-[#FFFFFF] pt-28 pb-20 min-h-screen px-4 sm:px-6">
      <div className="max-w-3xl mx-auto">
        <div className="obsidian-glass rounded-[28px] p-8 sm:p-10 space-y-6">
          <div className="flex items-center gap-3">
            <CheckCircle2 className="w-7 h-7 text-[#D4AF37] shrink-0" />
            <div>
              <p className="text-xs font-nav tracking-[0.16em] uppercase text-[#E7D3A1] font-semibold">
                Order Reference · {order.reference}
              </p>
              <h1 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#FFFFFF]">
                {order.status === 'Payment Failed'
                  ? 'Payment Pending / Failed'
                  : 'Order Received — Preparing Shipment'}
              </h1>
            </div>
          </div>

          <div className="border-y border-white/15 py-4 space-y-2 text-sm text-[#E2DFEB]">
            {order.items.map((item) => (
              <div key={item.productId} className="flex justify-between">
                <span>
                  {item.name} × {item.quantity}
                </span>
                <span className="font-numeric font-medium text-[#FFFFFF]">
                  ₹{item.lineTotal.toLocaleString('en-IN')}
                </span>
              </div>
            ))}
            <div className="flex justify-between pt-3 border-t border-white/15 font-semibold text-[#FFFFFF]">
              <span>Total Payable ({order.paymentMethod.toUpperCase()})</span>
              <span className="font-numeric text-[#E7D3A1]">
                ₹{order.totalAmount.toLocaleString('en-IN')}
              </span>
            </div>
          </div>

          <div className="text-xs text-[#D6D1E0] space-y-1">
            <p>
              Delivery to: {order.customer.fullName}, {order.customer.shippingAddress.houseNo},{' '}
              {order.customer.shippingAddress.street}, {order.customer.shippingAddress.city} —{' '}
              {order.customer.shippingAddress.pinCode}
            </p>
            <p>
              {order.notificationStatus.customerEmail === 'sent'
                ? `A confirmation email has been sent to ${order.customer.email}, and our clinic team has been notified.`
                : 'Your order is recorded with our clinic dispatch team. For any delivery enquiries, contact +91 9769113556 or contact@atmiyaayurveda.com.'}
            </p>
          </div>

          <div className="flex flex-wrap gap-3 pt-2">
            {order.status === 'Payment Failed' && (
              <button
                type="button"
                onClick={() => navigate('/checkout')}
                className="min-h-[44px] px-6 py-3 plum-pill-btn text-xs font-nav tracking-[0.12em] uppercase font-semibold"
              >
                Retry Payment
              </button>
            )}
            <button
              type="button"
              onClick={() => navigate('/shop')}
              className="min-h-[44px] px-6 py-3 ivory-pill-btn text-xs font-nav tracking-[0.12em] uppercase font-semibold"
            >
              Continue Browsing
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
