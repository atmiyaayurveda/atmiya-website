import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { onAuthStateChanged, signOut as firebaseSignOut, type User as FirebaseUser } from 'firebase/auth';
import { auth, isBootstrapAdminEmail } from '../firebase.ts';
import { fetchPublicCatalogFromFirestore } from '../services/firestoreSync.ts';
import { safeJson } from '../utils/api.ts';
import { INITIAL_DOCTORS, INITIAL_HERBS } from '../../server/seedData.ts';
import type {
  CartItem,
  CustomerUser,
  DoctorProfile,
  HerbSpecimen,
  JournalArticle,
  Product,
  StaffSessionInfo,
  StoreSettings,
} from '../types.ts';
import {
  buildApiHeaders,
  clearOptionalCookiesAndStorage,
  CONSENT_CHANGED_EVENT,
  type CookieConsentState,
  getCookieJson,
  getStoredCookieConsent,
  setCookieJson,
} from '../utils/cookies.ts';

interface StoreContextValue {
  products: Product[];
  herbs: HerbSpecimen[];
  doctors: DoctorProfile[];
  articles: JournalArticle[];
  settings: StoreSettings;
  cashfreeConfigured: boolean;
  cashfreeEnv: 'sandbox' | 'production';
  loading: boolean;
  refreshCatalog: () => Promise<void>;

  // Navigation
  currentPath: string;
  navigate: (path: string) => void;

  // Cart & Wishlist & Recently Viewed
  cart: CartItem[];
  savedForLater: CartItem[];
  wishlist: string[];
  recentlyViewed: string[];
  cartCount: number;
  cartBounceKey: number;
  cartAnnouncement: string;
  addToCart: (productId: string, quantity?: number) => { ok: boolean; reason?: string };
  updateCartQty: (productId: string, quantity: number) => { ok: boolean; reason?: string };
  removeFromCart: (productId: string) => void;
  saveItemForLater: (productId: string) => void;
  moveSavedToCart: (productId: string) => void;
  clearCart: () => void;
  toggleWishlist: (productId: string) => void;
  markRecentlyViewed: (productId: string) => void;

  // Drawers & Modals
  cartOpen: boolean;
  setCartOpen: (open: boolean) => void;
  searchOpen: boolean;
  setSearchOpen: (open: boolean) => void;
  quickViewProduct: Product | null;
  setQuickViewProduct: (product: Product | null) => void;
  activeDoctor: DoctorProfile | null;
  setActiveDoctor: (doctor: DoctorProfile | null) => void;

  // Auth (HttpOnly persistent cookies + Firebase Auth)
  authReady: boolean;
  firebaseUser: FirebaseUser | null;
  firebaseAuthReady: boolean;
  adminAutoConnecting: boolean;
  customerToken: string | null;
  customerUser: CustomerUser | null;
  setCustomerSession: (token: string | null, user: CustomerUser | null) => void;
  logoutCustomer: () => Promise<void>;
  adminToken: string | null;
  setAdminToken: (token: string | null) => void;
  staffSession: StaffSessionInfo | null;
  setStaffSession: (token: string | null, session: StaffSessionInfo | null) => void;
  logoutStaff: () => Promise<void>;

  // Quiet feedback notice
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const DEFAULT_SETTINGS: StoreSettings = {
  showProductsOnWebsite: true,
  shippingCharge: 80,
  freeShippingThreshold: 1500,
  taxRatePercent: 0,
  codEnabled: true,
  clinicHours: '[ADD CONFIRMED CONSULTATION HOURS]',
  clinicAddress: 'Andheri West, Mumbai, Maharashtra, India. [ADD COMPLETE CLINIC ADDRESS]',
  googleMapsUrl: '[ADD VERIFIED GOOGLE MAPS LINK]',
  impactStats: [
    { id: 'customers', value: '25K+', label: 'Happy Customers' },
    { id: 'cities', value: '6+', label: 'Cities' },
    { id: 'associations', value: '6+', label: 'Associations' },
    { id: 'experience', value: '15+', label: 'Years Experience' },
  ],
  featuredProductIds: ['prod-acid-shanti', 'prod-ashwagandha-ghan-tablet', 'prod-blissmaya'],
  doctorPhotos: { 'doc-sahaj': null, 'doc-pranita': null },
};

const StoreContext = createContext<StoreContextValue | null>(null);

function readPersisted<T>(cookieKey: string, storageKey: string, fallback: T): T {
  const fromCookie = getCookieJson<T>(cookieKey);
  if (fromCookie !== null) return fromCookie;
  try {
    const raw = window.localStorage.getItem(storageKey);
    return raw ? (JSON.parse(raw) as T) : fallback;
  } catch {
    return fallback;
  }
}

export const StoreProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [products, setProducts] = useState<Product[]>([]);
  const [herbs, setHerbs] = useState<HerbSpecimen[]>([]);
  const [doctors, setDoctors] = useState<DoctorProfile[]>([]);
  const [articles, setArticles] = useState<JournalArticle[]>([]);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [cashfreeConfigured, setCashfreeConfigured] = useState(false);
  const [cashfreeEnv, setCashfreeEnv] = useState<'sandbox' | 'production'>('sandbox');
  const [loading, setLoading] = useState(true);
  const [cartBounceKey, setCartBounceKey] = useState(0);
  const [cartAnnouncement, setCartAnnouncement] = useState('');

  const [currentPath, setCurrentPath] = useState<string>(() => window.location.pathname || '/');
  const [cart, setCart] = useState<CartItem[]>(() =>
    readPersisted<CartItem[]>('atmiya_cart', 'atmiya_cart_v1', []),
  );
  const [savedForLater, setSavedForLater] = useState<CartItem[]>(() =>
    readPersisted<CartItem[]>('atmiya_saved', 'atmiya_saved_v1', []),
  );
  const [preferencesConsent, setPreferencesConsent] = useState<boolean>(
    () => getStoredCookieConsent()?.preferences === true,
  );
  const [wishlist, setWishlist] = useState<string[]>(() =>
    getStoredCookieConsent()?.preferences === true
      ? readPersisted<string[]>('atmiya_wishlist', 'atmiya_wishlist_v1', [])
      : [],
  );
  const [recentlyViewed, setRecentlyViewed] = useState<string[]>(() =>
    getStoredCookieConsent()?.preferences === true
      ? readPersisted<string[]>('atmiya_recent', 'atmiya_recent_v1', [])
      : [],
  );

  const [cartOpen, setCartOpen] = useState(false);
  const [searchOpen, setSearchOpen] = useState(false);
  const [quickViewProduct, setQuickViewProduct] = useState<Product | null>(null);
  const [activeDoctor, setActiveDoctor] = useState<DoctorProfile | null>(null);

  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<FirebaseUser | null>(null);
  const [firebaseAuthReady, setFirebaseAuthReady] = useState(false);
  const [adminAutoConnecting, setAdminAutoConnecting] = useState(false);
  const [customerToken, setCustomerToken] = useState<string | null>(null);
  const [customerUser, setCustomerUser] = useState<CustomerUser | null>(null);
  const [adminToken, setAdminTokenState] = useState<string | null>(null);
  const [staffSession, setStaffSessionState] = useState<StaffSessionInfo | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  const setAdminToken = useCallback((token: string | null) => {
    setAdminTokenState(token);
    if (!token) {
      setStaffSessionState(null);
    }
  }, []);

  const setStaffSession = useCallback((token: string | null, session: StaffSessionInfo | null) => {
    if (session) {
      try {
        window.sessionStorage.removeItem('atmiya_admin_locked');
      } catch {
        // ignore storage errors
      }
    }
    setAdminTokenState(token);
    setStaffSessionState(session);
  }, []);

  const toastTimerRef = useRef<number | null>(null);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    toastTimerRef.current = window.setTimeout(() => {
      setToastMessage(null);
      toastTimerRef.current = null;
    }, 2800);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  const refreshCatalog = useCallback(async () => {
    try {
      const bootResp = await fetch('/api/bootstrap', { credentials: 'same-origin' }).catch(() => null);
      const cloudData =
        bootResp && bootResp.ok
          ? {
              products: [] as Product[],
              articles: [] as JournalArticle[],
              settings: null as StoreSettings | null,
            }
          : await fetchPublicCatalogFromFirestore().catch(() => ({
              products: [] as Product[],
              articles: [] as JournalArticle[],
              settings: null as StoreSettings | null,
            }));
      const data =
        bootResp && bootResp.ok
          ? await safeJson<{
              products?: Product[];
              herbs?: HerbSpecimen[];
              doctors?: DoctorProfile[];
              articles?: JournalArticle[];
              settings?: StoreSettings;
              cashfreeConfigured?: boolean;
              cashfreeEnv?: string;
            }>(bootResp, {})
          : {};
      const serverProds: Product[] = data.products || [];
      if (cloudData.products.length > 0) {
        const mergedMap = new Map<string, Product>();
        for (const p of serverProds) mergedMap.set(p.id, p);
        for (const cp of cloudData.products) {
          const sp = mergedMap.get(cp.id);
          if (
            !sp ||
            (cp.imageUrl && !sp.imageUrl) ||
            (cp.price !== null && sp.price === null) ||
            new Date(cp.updatedAt || 0).getTime() >= new Date(sp.updatedAt || 0).getTime()
          ) {
            mergedMap.set(cp.id, cp);
          }
        }
        setProducts(
          Array.from(mergedMap.values())
            .filter((p) => p.published !== false)
            .sort((a, b) => a.name.localeCompare(b.name)),
        );
      } else {
        setProducts(serverProds.filter((p) => p.published !== false));
      }

      const effectiveDoctorPhotos: Partial<Record<'doc-sahaj' | 'doc-pranita', string | null>> = {
        'doc-sahaj':
          data.settings?.doctorPhotos?.['doc-sahaj'] ??
          cloudData.settings?.doctorPhotos?.['doc-sahaj'] ??
          null,
        'doc-pranita':
          data.settings?.doctorPhotos?.['doc-pranita'] ??
          cloudData.settings?.doctorPhotos?.['doc-pranita'] ??
          null,
      };
      const effectiveDoctorProfiles = {
        ...(cloudData.settings?.doctorProfiles || {}),
        ...(data.settings?.doctorProfiles || {}),
      };
      const rawDoctors: DoctorProfile[] =
        Array.isArray(data.doctors) && data.doctors.length > 0 ? data.doctors : INITIAL_DOCTORS;
      setHerbs(Array.isArray(data.herbs) && data.herbs.length > 0 ? data.herbs : INITIAL_HERBS);
      setDoctors(
        rawDoctors.map((doc) => {
          const docId = doc.id as 'doc-sahaj' | 'doc-pranita';
          const prof = effectiveDoctorProfiles[docId];
          const photo =
            (typeof prof?.photoUrl === 'string' && prof.photoUrl.trim() ? prof.photoUrl.trim() : null) ||
            (typeof effectiveDoctorPhotos[docId] === 'string' && effectiveDoctorPhotos[docId]
              ? effectiveDoctorPhotos[docId]
              : null) ||
            doc.photoUrl ||
            null;
          return {
            ...doc,
            name: prof?.name || doc.name,
            role: prof?.role || doc.role,
            title: prof?.title || doc.title,
            qualifications:
              prof?.qualifications && prof.qualifications.length > 0
                ? prof.qualifications
                : doc.qualifications,
            bio: prof?.bio || doc.bio,
            consultationFocus:
              prof?.consultationFocus && prof.consultationFocus.length > 0
                ? prof.consultationFocus
                : doc.consultationFocus,
            photoUrl: photo,
          };
        }),
      );
      if (cloudData.articles.length > 0) {
        const artMap = new Map<string, JournalArticle>();
        for (const a of (data.articles || []) as JournalArticle[]) artMap.set(a.id, a);
        for (const ca of cloudData.articles) artMap.set(ca.id, ca);
        setArticles(Array.from(artMap.values()));
      } else {
        setArticles(data.articles || []);
      }
      const mergedSettings = cloudData.settings || data.settings;
      if (mergedSettings) {
        setSettings({
          ...DEFAULT_SETTINGS,
          ...mergedSettings,
          showProductsOnWebsite:
            typeof data.settings?.showProductsOnWebsite === 'boolean'
              ? data.settings.showProductsOnWebsite
              : typeof mergedSettings.showProductsOnWebsite === 'boolean'
              ? mergedSettings.showProductsOnWebsite
              : true,
          impactStats:
            mergedSettings.impactStats && mergedSettings.impactStats.length > 0
              ? mergedSettings.impactStats
              : data.settings?.impactStats && data.settings.impactStats.length > 0
              ? data.settings.impactStats
              : DEFAULT_SETTINGS.impactStats,
          featuredProductIds:
            Array.isArray(mergedSettings.featuredProductIds) && mergedSettings.featuredProductIds.length > 0
              ? mergedSettings.featuredProductIds
              : Array.isArray(data.settings?.featuredProductIds) && data.settings.featuredProductIds.length > 0
              ? data.settings.featuredProductIds
              : DEFAULT_SETTINGS.featuredProductIds,
          comingSoon: data.settings?.comingSoon || mergedSettings.comingSoon,
          shippingTiers:
            Array.isArray(data.settings?.shippingTiers) && data.settings.shippingTiers.length > 0
              ? data.settings.shippingTiers
              : Array.isArray(mergedSettings.shippingTiers) && mergedSettings.shippingTiers.length > 0
              ? mergedSettings.shippingTiers
              : DEFAULT_SETTINGS.shippingTiers,
          aboutUs: data.settings?.aboutUs || mergedSettings.aboutUs,
          termsContent: data.settings?.termsContent || mergedSettings.termsContent,
          policiesContent:
            data.settings?.policiesContent || mergedSettings.policiesContent
              ? {
                  ...(mergedSettings.policiesContent || {}),
                  ...(data.settings?.policiesContent || {}),
                }
              : undefined,
          doctorPhotos: effectiveDoctorPhotos,
          ...(Object.keys(effectiveDoctorProfiles).length > 0
            ? { doctorProfiles: effectiveDoctorProfiles }
            : {}),
        });
      }
      setCashfreeConfigured(Boolean(data.cashfreeConfigured));
      setCashfreeEnv(data.cashfreeEnv === 'production' ? 'production' : 'sandbox');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, (fbUser) => {
      setFirebaseUser(fbUser);
      setFirebaseAuthReady(true);
    });
    return () => unsub();
  }, []);

  useEffect(() => {
    refreshCatalog();
    fetch('/api/auth/session', { credentials: 'same-origin' })
      .then((r) =>
        r.ok
          ? safeJson<{ customer?: CustomerUser | null; staffSession?: StaffSessionInfo | null } | null>(r, null)
          : null,
      )
      .then((d) => {
        if (!d) return;
        if (d.customer) {
          setCustomerUser(d.customer);
          if (Array.isArray(d.customer.wishlist) && d.customer.wishlist.length > 0) {
            const cw = d.customer.wishlist;
            setWishlist((prev) => Array.from(new Set([...prev, ...cw])));
          }
        }
        if (d.staffSession) {
          setStaffSessionState(d.staffSession);
        }
      })
      .catch(() => {})
      .finally(() => setAuthReady(true));
  }, [refreshCatalog]);

  useEffect(() => {
    if (!authReady || !firebaseAuthReady) return;
    if (customerUser || !firebaseUser || !firebaseUser.emailVerified) return;
    let shouldRestore = false;
    try {
      shouldRestore = window.localStorage.getItem('atmiya_cust_fb') === '1';
    } catch {
      shouldRestore = false;
    }
    if (!shouldRestore) return;

    let cancelled = false;
    (async () => {
      try {
        const idToken = await firebaseUser.getIdToken();
        const resp = await fetch('/api/auth/google', {
          method: 'POST',
          credentials: 'same-origin',
          headers: buildApiHeaders(null, { 'Content-Type': 'application/json' }),
          body: JSON.stringify({ idToken, mode: 'customer' }),
        });
        const data = await safeJson<{ token?: string; user?: CustomerUser }>(resp, {});
        if (!cancelled && resp.ok && data.user) {
          setCustomerToken(data.token || null);
          setCustomerUser(data.user);
          if (Array.isArray(data.user.wishlist) && data.user.wishlist.length > 0) {
            const uw = data.user.wishlist;
            setWishlist((prev) => Array.from(new Set([...prev, ...uw])));
          }
        }
      } catch {
        // Ignore silent restore error
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, firebaseAuthReady, firebaseUser, customerUser]);

  useEffect(() => {
    if (!authReady || !firebaseAuthReady) return;
    if (staffSession || !firebaseUser || !firebaseUser.emailVerified) return;
    if (!isBootstrapAdminEmail(firebaseUser.email)) return;

    let isExplicitlyLocked = false;
    try {
      isExplicitlyLocked = window.sessionStorage.getItem('atmiya_admin_locked') === '1';
    } catch {
      isExplicitlyLocked = false;
    }
    if (isExplicitlyLocked) return;

    let cancelled = false;
    setAdminAutoConnecting(true);
    (async () => {
      try {
        const idToken = await firebaseUser.getIdToken();
        const resp = await fetch('/api/auth/google', {
          method: 'POST',
          credentials: 'same-origin',
          headers: buildApiHeaders(null, { 'Content-Type': 'application/json' }),
          body: JSON.stringify({ idToken, mode: 'admin' }),
        });
        const data = await safeJson<{ token?: string; staffSession?: StaffSessionInfo }>(resp, {});
        if (!cancelled && resp.ok && data.staffSession) {
          setAdminTokenState(data.token || null);
          setStaffSessionState(data.staffSession);
          try {
            window.localStorage.setItem('atmiya_admin_fb', '1');
          } catch {
            // ignore
          }
        }
      } catch {
        // Ignore silent admin auto-connect failure
      } finally {
        if (!cancelled) {
          setAdminAutoConnecting(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [authReady, firebaseAuthReady, firebaseUser, staffSession]);

  useEffect(() => {
    setCookieJson('atmiya_cart', cart);
    try {
      window.localStorage.setItem('atmiya_cart_v1', JSON.stringify(cart));
    } catch {
      // ignore storage quota errors
    }
  }, [cart]);

  useEffect(() => {
    setCookieJson('atmiya_saved', savedForLater);
    try {
      window.localStorage.setItem('atmiya_saved_v1', JSON.stringify(savedForLater));
    } catch {
      // ignore
    }
  }, [savedForLater]);

  useEffect(() => {
    const onConsentChanged = (e: Event) => {
      const detail = (e as CustomEvent<CookieConsentState>).detail;
      const allowed = Boolean(detail?.preferences);
      setPreferencesConsent(allowed);
      if (!allowed) {
        clearOptionalCookiesAndStorage();
        setWishlist([]);
        setRecentlyViewed([]);
      }
    };
    window.addEventListener(CONSENT_CHANGED_EVENT, onConsentChanged);
    return () => window.removeEventListener(CONSENT_CHANGED_EVENT, onConsentChanged);
  }, []);

  useEffect(() => {
    if (!preferencesConsent) return;
    setCookieJson('atmiya_wishlist', wishlist);
    try {
      window.localStorage.setItem('atmiya_wishlist_v1', JSON.stringify(wishlist));
    } catch {
      // ignore
    }
  }, [wishlist, preferencesConsent]);

  useEffect(() => {
    if (!preferencesConsent) return;
    setCookieJson('atmiya_recent', recentlyViewed);
    try {
      window.localStorage.setItem('atmiya_recent_v1', JSON.stringify(recentlyViewed));
    } catch {
      // ignore
    }
  }, [recentlyViewed, preferencesConsent]);

  useEffect(() => {
    const onPopState = () => {
      setCurrentPath(window.location.pathname || '/');
      window.scrollTo({ top: 0, behavior: 'auto' });
    };
    window.addEventListener('popstate', onPopState);
    return () => window.removeEventListener('popstate', onPopState);
  }, []);

  const navigate = useCallback((nextPath: string) => {
    const [rawPath, hashPart] = nextPath.split('#');
    const targetPathname = rawPath.split('?')[0] || '/';
    const currentFull = `${window.location.pathname}${window.location.search}`;
    if (currentFull !== (rawPath || '/')) {
      window.history.pushState({}, '', nextPath);
      setCurrentPath(targetPathname);
    }
    if (hashPart) {
      window.setTimeout(() => {
        const el = document.getElementById(hashPart);
        const lenis = (window as Window & { __LENIS__?: { scrollTo?: (target: HTMLElement | number, opts?: { offset?: number; immediate?: boolean }) => void } }).__LENIS__;
        if (el) {
          if (lenis?.scrollTo) lenis.scrollTo(el, { offset: -96 });
          else el.scrollIntoView({ behavior: 'smooth' });
        }
      }, 60);
    } else {
      const lenis = (window as Window & { __LENIS__?: { scrollTo?: (target: number, opts?: { immediate?: boolean }) => void } }).__LENIS__;
      if (lenis?.scrollTo) {
        lenis.scrollTo(0, { immediate: true });
      } else {
        window.scrollTo({ top: 0, behavior: 'auto' });
      }
    }
  }, []);

  const addToCart = useCallback(
    (productId: string, quantity = 1) => {
      const safeQty = Math.trunc(quantity);
      if (!Number.isFinite(quantity) || !Number.isInteger(safeQty) || safeQty < 1 || safeQty > 20) {
        return { ok: false, reason: 'Please enter a valid whole-number quantity between 1 and 20.' };
      }
      if (settings.showProductsOnWebsite === false) {
        return { ok: false, reason: 'Formulations are currently in Coming Soon mode.' };
      }
      const product = products.find((p) => p.id === productId);
      if (!product) return { ok: false, reason: 'Product not found.' };
      if (!product.inStock || product.stockCount <= 1) {
        return { ok: false, reason: `${product.name} is currently out of stock.` };
      }
      if (product.price === null || product.price <= 0) {
        return { ok: false, reason: `Verified price pending for ${product.name}.` };
      }
      const existing = cart.find((i) => i.productId === productId);
      const currentQty = existing?.quantity || 0;
      const requestedTotal = currentQty + safeQty;
      if (requestedTotal > 20) {
        return { ok: false, reason: `Maximum 20 units per formulation per order.` };
      }
      if (product.stockCount > 0 && requestedTotal > product.stockCount) {
        return { ok: false, reason: `Only ${product.stockCount} unit(s) available in stock.` };
      }

      const nextCart = existing
        ? cart.map((i) => (i.productId === productId ? { ...i, quantity: requestedTotal } : i))
        : [...cart, { productId, quantity: safeQty }];
      const nextCount = nextCart.reduce((sum, item) => sum + item.quantity, 0);
      setCart(nextCart);
      setCartBounceKey((k) => k + 1);
      setCartAnnouncement(
        `Added ${product.name} to bag. Shopping bag now has ${nextCount} item${nextCount === 1 ? '' : 's'}.`,
      );
      showToast(`Item added: ${product.name}`);
      return { ok: true };
    },
    [products, cart, settings.showProductsOnWebsite, showToast],
  );

  const updateCartQty = useCallback(
    (productId: string, quantity: number) => {
      if (!Number.isFinite(quantity)) {
        return { ok: false, reason: 'Invalid quantity.' };
      }
      const safeQty = Math.trunc(quantity);
      if (safeQty <= 0) {
        setCart((prev) => prev.filter((i) => i.productId !== productId));
        return { ok: true };
      }
      if (safeQty > 20) {
        return { ok: false, reason: 'Maximum 20 units allowed per formulation.' };
      }
      const product = products.find((p) => p.id === productId);
      if (product && (!product.inStock || product.stockCount <= 1)) {
        return { ok: false, reason: `${product.name} is currently out of stock.` };
      }
      if (product && product.stockCount > 0 && safeQty > product.stockCount) {
        return { ok: false, reason: `Only ${product.stockCount} unit(s) available.` };
      }
      setCart((prev) =>
        prev.map((i) => (i.productId === productId ? { ...i, quantity: safeQty } : i)),
      );
      return { ok: true };
    },
    [products],
  );

  const removeFromCart = useCallback((productId: string) => {
    setCart((prev) => prev.filter((i) => i.productId !== productId));
  }, []);

  const saveItemForLater = useCallback(
    (productId: string) => {
      const target = cart.find((i) => i.productId === productId);
      if (!target) return;
      setCart((prev) => prev.filter((i) => i.productId !== productId));
      setSavedForLater((prev) =>
        prev.some((i) => i.productId === productId) ? prev : [...prev, target],
      );
      showToast('Saved for later.');
    },
    [cart, showToast],
  );

  const moveSavedToCart = useCallback((productId: string) => {
    setSavedForLater((prev) => {
      const item = prev.find((i) => i.productId === productId);
      if (item) {
        setCart((c) => {
          const exists = c.find((x) => x.productId === productId);
          return exists ? c : [...c, item];
        });
      }
      return prev.filter((i) => i.productId !== productId);
    });
  }, []);

  const clearCart = useCallback(() => setCart([]), []);

  const toggleWishlist = useCallback(
    (productId: string) => {
      setWishlist((prev) => {
        const exists = prev.includes(productId);
        const next = exists ? prev.filter((id) => id !== productId) : [...prev, productId];
        if (customerToken || customerUser) {
          fetch('/api/account/wishlist', {
            method: 'PUT',
            credentials: 'same-origin',
            headers: buildApiHeaders(customerToken, { 'Content-Type': 'application/json' }),
            body: JSON.stringify({ wishlist: next }),
          }).catch(() => {});
        }
        showToast(exists ? 'Removed from wishlist.' : 'Added to wishlist.');
        return next;
      });
    },
    [customerToken, customerUser, showToast],
  );

  const markRecentlyViewed = useCallback((productId: string) => {
    setRecentlyViewed((prev) => [productId, ...prev.filter((id) => id !== productId)].slice(0, 6));
  }, []);

  const setCustomerSession = useCallback((token: string | null, user: CustomerUser | null) => {
    setCustomerToken(token);
    setCustomerUser(user);
    if (user?.wishlist && user.wishlist.length > 0) {
      setWishlist((prev) => Array.from(new Set([...prev, ...user.wishlist])));
    }
  }, []);

  const logoutCustomer = useCallback(async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
        headers: buildApiHeaders(customerToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({ scope: 'customer' }),
      });
    } catch {
      // ignore network error while clearing local state
    }
    try {
      window.localStorage.removeItem('atmiya_cust_fb');
    } catch {
      // ignore storage errors
    }
    if (auth.currentUser && !isBootstrapAdminEmail(auth.currentUser.email)) {
      await firebaseSignOut(auth).catch(() => {});
    }
    setCustomerToken(null);
    setCustomerUser(null);
  }, [customerToken]);

  const logoutStaff = useCallback(async () => {
    try {
      window.sessionStorage.setItem('atmiya_admin_locked', '1');
    } catch {
      // ignore storage errors
    }
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'same-origin',
        headers: buildApiHeaders(adminToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({ scope: 'staff' }),
      });
    } catch {
      // ignore network error while clearing local state
    }
    setAdminTokenState(null);
    setStaffSessionState(null);
  }, [adminToken]);

  const cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);

  return (
    <StoreContext.Provider
      value={{
        products,
        herbs,
        doctors,
        articles,
        settings,
        cashfreeConfigured,
        cashfreeEnv,
        loading,
        refreshCatalog,
        currentPath,
        navigate,
        cart,
        savedForLater,
        wishlist,
        recentlyViewed,
        cartCount,
        cartBounceKey,
        cartAnnouncement,
        addToCart,
        updateCartQty,
        removeFromCart,
        saveItemForLater,
        moveSavedToCart,
        clearCart,
        toggleWishlist,
        markRecentlyViewed,
        cartOpen,
        setCartOpen,
        searchOpen,
        setSearchOpen,
        quickViewProduct,
        setQuickViewProduct,
        activeDoctor,
        setActiveDoctor,
        authReady,
        firebaseUser,
        firebaseAuthReady,
        adminAutoConnecting,
        customerToken,
        customerUser,
        setCustomerSession,
        logoutCustomer,
        adminToken,
        setAdminToken,
        staffSession,
        setStaffSession,
        logoutStaff,
        toastMessage,
        showToast,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
};

export function useStore(): StoreContextValue {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used inside StoreProvider');
  return ctx;
}
