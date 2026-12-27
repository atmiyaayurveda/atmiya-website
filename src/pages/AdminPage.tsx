import React, { useCallback, useEffect, useRef, useState } from 'react';
import { signInWithPopup, signOut as firebaseSignOut } from 'firebase/auth';
import {
  Calendar,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Cloud,
  Copy,
  Download,
  ExternalLink,
  Eye,
  FileText,
  Film,
  Image as ImageIcon,
  Lock,
  Mail,
  MapPin,
  Phone,
  Plus,
  RefreshCw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Sparkles,
  Stethoscope,
  Trash2,
  Truck,
  Upload,
  User,
  UserPlus,
  Users,
  X,
  Zap,
} from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { safeJson } from '../utils/api.ts';
import {
  auth,
  FIREBASE_PROJECT_ID,
  FIREBASE_PROJECT_NUMBER,
  googleProvider,
  googleSwitchAccountProvider,
  isBootstrapAdminEmail,
} from '../firebase.ts';
import {
  deleteArticleFromFirestore,
  deleteCouponFromFirestore,
  deleteProductFromFirestore,
  deleteSlotLockFromFirestore,
  deleteStaffUserFromFirestore,
  isVerifiedAdminSignedIn,
  saveAdminCredentialsToFirestore,
  saveArticleToFirestore,
  saveConsultationToFirestore,
  saveCouponToFirestore,
  saveCustomerToFirestore,
  saveOrderToFirestore,
  saveProductToFirestore,
  saveSettingsToFirestore,
  saveSlotLockToFirestore,
  saveStaffUserToFirestore,
  syncAdminDatabaseWithFirestore,
  uploadProductImageToFirestore,
} from '../services/firestoreSync.ts';
import { buildApiHeaders } from '../utils/cookies.ts';
import { compressImageToDataUrl } from '../utils/imageCompress.ts';
import { downloadAssessmentPdf } from '../utils/assessmentPdf.ts';
import { DEFAULT_SHIPPING_TIERS } from '../utils/shipping.ts';
import { AdminOverview, type AdminDateRangeKey } from '../components/admin/AdminOverview.tsx';
import {
  AdminAnalyticsView,
  AdminFulfilmentView,
  AdminGalleryView,
} from '../components/admin/AdminSubViews.tsx';
import {
  DEFAULT_ABOUT_US_CONFIG,
  DEFAULT_POLICIES_CONTENT,
  POLICY_PAGES_META,
} from '../data/aboutDefaults.ts';
import { ORDER_STATUSES } from '../types.ts';
import type {
  AboutUsConfig,
  ConsultationEnquiry,
  CouponCode,
  CustomerUser,
  DoctorProfile,
  DoctorScheduleConfig,
  GalleryItem,
  JournalArticle,
  OrderRecord,
  Product,
  ProductCategory,
  SavedAddress,
  SavedAssessmentResult,
  SlotLockRecord,
  StaffMember,
  StaffSessionInfo,
  PoliciesContentConfig,
  StaffPermission,
  StoreSettings,
} from '../types.ts';

const PERMISSION_OPTIONS: Array<{ key: StaffPermission; label: string }> = [
  { key: 'products:edit', label: 'Update Stock, Prices, Photos & Product Details' },
  { key: 'products:create', label: 'Add New Products' },
  { key: 'products:delete', label: 'Remove Products' },
  { key: 'orders:view', label: 'View Orders & Export CSV' },
  { key: 'orders:status', label: 'Update Order Status & Email Clinic' },
  { key: 'enquiries:manage', label: 'View & Manage Consultation Enquiries' },
  { key: 'journal:manage', label: 'Publish & Delete Journal Articles' },
];

const CATEGORIES: ProductCategory[] = [
  'Digestive Wellness',
  'Mind & Emotional Well-being',
  "Women's Wellness",
  'Respiratory Wellness',
  'Skin & Hair Care',
  'Daily Wellness',
  'Herbal Oils',
];

const buildLockDocId = (dId?: string, dt?: string, ts?: string) =>
  dId && dt && ts
    ? `${dId}_${dt}_${ts.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '')}`
    : null;

const ENQUIRY_STATUSES = [
  'Pending Payment',
  'Confirmed (Slot Booked)',
  'Enquiry Received (Pending Clinic Review)',
  'Scheduled by Clinic',
  'Completed',
  'Cancelled',
  'Payment Failed',
  'Closed',
];

export const AdminPage: React.FC = () => {
  const {
    authReady,
    firebaseUser,
    firebaseAuthReady,
    adminAutoConnecting,
    adminToken,
    staffSession,
    setStaffSession,
    logoutStaff,
    refreshCatalog,
    doctors,
    navigate,
    showToast,
  } = useStore();
  const isAuthenticated = Boolean(adminToken || staffSession);
  const [requiresSetup, setRequiresSetup] = useState(false);
  const [statusLoading, setStatusLoading] = useState(true);
  const [loginIdentifier, setLoginIdentifier] = useState('');
  const [passcode, setPasscode] = useState('');
  const [authError, setAuthError] = useState<string | null>(null);

  const [cloudSyncing, setCloudSyncing] = useState(false);
  const [cloudSyncedAt, setCloudSyncedAt] = useState<string | null>(null);
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);
  const autoSyncedUidRef = useRef<string | null>(null);
  const lastAutoSyncMsRef = useRef<number>(0);

  const [tab, setTab] = useState<
    | 'overview'
    | 'products'
    | 'orders'
    | 'fulfilment'
    | 'customers'
    | 'consultations'
    | 'enquiries'
    | 'assessments'
    | 'journal'
    | 'gallery'
    | 'about'
    | 'terms'
    | 'analytics'
    | 'settings'
    | 'team'
  >('overview');
  const [galEditingId, setGalEditingId] = useState<string | null>(null);
  const [galMediaType, setGalMediaType] = useState<'image' | 'video'>('image');
  const [galUrl, setGalUrl] = useState('');
  const [galTitle, setGalTitle] = useState('');
  const [galPersonName, setGalPersonName] = useState('');
  const [galCategory, setGalCategory] = useState<GalleryItem['category']>('Testimonial');
  const [galCaption, setGalCaption] = useState('');
  const [galPublished, setGalPublished] = useState(true);
  const [galUploading, setGalUploading] = useState(false);
  const [galFilter, setGalFilter] = useState<'all' | 'image' | 'video'>('all');
  const [consultStatusFilter, setConsultStatusFilter] = useState<string>('all');
  const [consultDoctorFilter, setConsultDoctorFilter] = useState<string>('all');
  const [consultModeFilter, setConsultModeFilter] = useState<string>('all');
  const [confirmDeleteConsultId, setConfirmDeleteConsultId] = useState<string | null>(null);
  const [adminDark, setAdminDark] = useState<boolean>(() => {
    try {
      return window.localStorage.getItem('atmiya_admin_theme') === 'dark';
    } catch {
      return false;
    }
  });
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [dateRange, setDateRange] = useState<AdminDateRangeKey>('30d');
  const [fulfilmentSyncing, setFulfilmentSyncing] = useState(false);
  const [dateMenuOpen, setDateMenuOpen] = useState(false);
  const [notifMenuOpen, setNotifMenuOpen] = useState(false);
  const [globalSearch, setGlobalSearch] = useState('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    try {
      window.localStorage.setItem('atmiya_admin_theme', adminDark ? 'dark' : 'light');
    } catch {
      // ignore storage errors
    }
  }, [adminDark]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInputRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  const [products, setProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<OrderRecord[]>([]);
  const [customers, setCustomers] = useState<CustomerUser[]>([]);
  const [enquiries, setEnquiries] = useState<ConsultationEnquiry[]>([]);
  const [assessmentResults, setAssessmentResults] = useState<SavedAssessmentResult[]>([]);
  const [assessmentSearch, setAssessmentSearch] = useState('');
  const [selectedCustomerId, setSelectedCustomerId] = useState<string | null>(null);
  const [customerSearch, setCustomerSearch] = useState('');
  const [customerFilter, setCustomerFilter] = useState<'all' | 'registered' | 'with-orders' | 'with-enquiries'>('all');
  const [customerModalTab, setCustomerModalTab] = useState<'orders' | 'consultations' | 'profile'>('orders');
  const [addCustomerOpen, setAddCustomerOpen] = useState(false);
  const [newCustName, setNewCustName] = useState('');
  const [newCustEmail, setNewCustEmail] = useState('');
  const [newCustPhone, setNewCustPhone] = useState('');
  const [newCustPass, setNewCustPass] = useState('');
  const [addingCustomer, setAddingCustomer] = useState(false);
  const [coupons, setCoupons] = useState<CouponCode[]>([]);
  const [articles, setArticles] = useState<JournalArticle[]>([]);
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [savingPageContent, setSavingPageContent] = useState(false);
  const [orderDateRange, setOrderDateRange] = useState<
    'all' | 'today' | 'yesterday' | 'last7' | 'last30' | 'thisMonth' | 'lastMonth' | 'custom'
  >('all');
  const [orderDateFrom, setOrderDateFrom] = useState('');
  const [orderDateTo, setOrderDateTo] = useState('');
  const [orderRangeMenuOpen, setOrderRangeMenuOpen] = useState(false);
  const [shiprocketOrder, setShiprocketOrder] = useState<OrderRecord | null>(null);
  const [srWeightKg, setSrWeightKg] = useState('0.5');
  const [srLengthCm, setSrLengthCm] = useState('15');
  const [srBreadthCm, setSrBreadthCm] = useState('10');
  const [srHeightCm, setSrHeightCm] = useState('8');
  const [srPickupLocation, setSrPickupLocation] = useState('Primary');
  const [srSubmitting, setSrSubmitting] = useState(false);
  const [srError, setSrError] = useState('');
  const [launchingOrderId, setLaunchingOrderId] = useState<string | null>(null);
  const [confirmDeleteOrderId, setConfirmDeleteOrderId] = useState<string | null>(null);
  const [deletingOrderId, setDeletingOrderId] = useState<string | null>(null);
  const [createOrderOpen, setCreateOrderOpen] = useState(false);
  const [creatingOrder, setCreatingOrder] = useState(false);
  const [createOrderError, setCreateOrderError] = useState('');
  const [coName, setCoName] = useState('');
  const [coPhone, setCoPhone] = useState('');
  const [coEmail, setCoEmail] = useState('');
  const [coHouse, setCoHouse] = useState('');
  const [coStreet, setCoStreet] = useState('');
  const [coLandmark, setCoLandmark] = useState('');
  const [coPin, setCoPin] = useState('');
  const [coCity, setCoCity] = useState('');
  const [coState, setCoState] = useState('Maharashtra');
  const [coCountry, setCoCountry] = useState('India');
  const [coNotes, setCoNotes] = useState('');
  const [coPaymentMethod, setCoPaymentMethod] = useState<'cod' | 'cashfree'>('cod');
  const [coShippingCharge, setCoShippingCharge] = useState('0');
  const [coDiscountAmount, setCoDiscountAmount] = useState('0');
  const [coLaunchShiprocket, setCoLaunchShiprocket] = useState(false);
  const [coItems, setCoItems] = useState<Array<{ productId: string; quantity: number }>>([]);

  const saveAdminSettingsPatch = async (nextSettings: StoreSettings, toastMessage: string) => {
    setSavingPageContent(true);
    try {
      const resp = await fetch('/api/admin/settings', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: buildApiHeaders(adminToken, {
          'Content-Type': 'application/json',
        }),
        body: JSON.stringify(nextSettings),
      });
      const d = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        showToast(d.error || 'Could not save settings.');
        return;
      }
      const saved = (d.settings || nextSettings) as StoreSettings;
      setSettings(saved);
      if (isVerifiedAdminSignedIn()) {
        try {
          await saveSettingsToFirestore(saved);
        } catch {
          // Local store.json save succeeded; cloud rules may still need deployment
        }
      }
      await refreshCatalog();
      showToast(toastMessage);
    } finally {
      setSavingPageContent(false);
    }
  };
  const [managers, setManagers] = useState<StaffMember[]>([]);
  const [currentAdminId, setCurrentAdminId] = useState<string | null>(null);
  const [envPasscodeActive, setEnvPasscodeActive] = useState(false);

  const [emailConfig, setEmailConfig] = useState<{
    configured: boolean;
    provider: string;
    targetEmail: string;
  } | null>(null);
  const [sendingTestEmail, setSendingTestEmail] = useState(false);
  const [testEmailFeedback, setTestEmailFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);
  const [summary, setSummary] = useState({
    totalOrders: 0,
    activeOrders: 0,
    totalRevenue: 0,
    totalEnquiries: 0,
  });

  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [quickEdits, setQuickEdits] = useState<
    Record<string, { price: string; stockCount: string; inStock: boolean }>
  >({});
  const [savingQuickId, setSavingQuickId] = useState<string | null>(null);
  const [newProductOpen, setNewProductOpen] = useState(false);
  const [newProdName, setNewProdName] = useState('');
  const [newProdCategory, setNewProdCategory] = useState<ProductCategory>('Daily Wellness');
  const [newProdPrice, setNewProdPrice] = useState('');
  const [newProdPack, setNewProdPack] = useState('');
  const [newProdStock, setNewProdStock] = useState('0');
  const [newProdInStock, setNewProdInStock] = useState(true);
  const [newProdPublished, setNewProdPublished] = useState(true);
  const [newProdImageUrl, setNewProdImageUrl] = useState<string | null>(null);
  const [newProdShortDesc, setNewProdShortDesc] = useState('');
  const [newProdIngredients, setNewProdIngredients] = useState('');
  const [newProdUsage, setNewProdUsage] = useState('');
  const [savingNewProduct, setSavingNewProduct] = useState(false);
  const [savingEditedProduct, setSavingEditedProduct] = useState(false);

  const [newCouponCode, setNewCouponCode] = useState('');
  const [newCouponType, setNewCouponType] = useState<'percent' | 'flat'>('percent');
  const [newCouponValue, setNewCouponValue] = useState('10');
  const [newCouponMin, setNewCouponMin] = useState('0');

  const [newConsultCouponCode, setNewConsultCouponCode] = useState('');
  const [newConsultCouponType, setNewConsultCouponType] = useState<'percent' | 'flat'>('percent');
  const [newConsultCouponValue, setNewConsultCouponValue] = useState('10');
  const [newConsultCouponMin, setNewConsultCouponMin] = useState('0');

  const [artTitle, setArtTitle] = useState('');
  const [artCat, setArtCat] = useState('Ayurvedic Education');
  const [artExcerpt, setArtExcerpt] = useState('');
  const [artBody, setArtBody] = useState('');
  const [artImageUrl, setArtImageUrl] = useState('');
  const [artUploading, setArtUploading] = useState(false);
  const [editingArticle, setEditingArticle] = useState<JournalArticle | null>(null);
  const [editArtUploading, setEditArtUploading] = useState(false);
  const [doctorPhotoUploading, setDoctorPhotoUploading] = useState<'doc-sahaj' | 'doc-pranita' | null>(null);
  const [savingDoctorPhotoId, setSavingDoctorPhotoId] = useState<'doc-sahaj' | 'doc-pranita' | null>(null);
  const [doctorDrafts, setDoctorDrafts] = useState<
    Partial<
      Record<
        'doc-sahaj' | 'doc-pranita',
        {
          name: string;
          role: string;
          title: string;
          qualificationsText: string;
          bio: string;
          consultationFocusText: string;
          photoUrl: string;
        }
      >
    >
  >({});

  useEffect(() => {
    setDoctorDrafts((prev) => {
      const next = { ...prev };
      let changed = false;
      for (const docId of ['doc-sahaj', 'doc-pranita'] as const) {
        if (next[docId]) continue;
        const meta = doctors.find((d) => d.id === docId);
        const prof = settings?.doctorProfiles?.[docId];
        const photo =
          settings?.doctorPhotos && docId in settings.doctorPhotos
            ? settings.doctorPhotos[docId] ?? ''
            : prof?.photoUrl ?? meta?.photoUrl ?? '';
        if (!meta && !prof) continue;
        next[docId] = {
          name:
            prof?.name ||
            meta?.name ||
            (docId === 'doc-sahaj' ? 'Dr. Sahaj S. Shah' : 'Dr. Pranita S. Shah'),
          role:
            prof?.role ||
            meta?.role ||
            (docId === 'doc-sahaj'
              ? 'Founder & Director — Atmiya Ayurveda'
              : 'Co-Founder — Atmiya Ayurveda'),
          title: prof?.title || meta?.title || '',
          qualificationsText: (prof?.qualifications || meta?.qualifications || []).join('\n'),
          bio: prof?.bio || meta?.bio || '',
          consultationFocusText: (prof?.consultationFocus || meta?.consultationFocus || []).join('\n'),
          photoUrl: photo,
        };
        changed = true;
      }
      return changed ? next : prev;
    });
  }, [doctors, settings]);

  // Admin Credentials & Manager Creation State
  const [adminIdInput, setAdminIdInput] = useState('');
  const [adminCurrentPass, setAdminCurrentPass] = useState('');
  const [adminNewPass, setAdminNewPass] = useState('');
  const [adminCredFeedback, setAdminCredFeedback] = useState<{
    ok: boolean;
    message: string;
  } | null>(null);

  const [mgrName, setMgrName] = useState('');
  const [mgrUsername, setMgrUsername] = useState('');
  const [mgrPassword, setMgrPassword] = useState('');
  const [mgrPermissions, setMgrPermissions] = useState<StaffPermission[]>([
    'products:edit',
    'products:create',
    'products:delete',
  ]);
  const [mgrFeedback, setMgrFeedback] = useState<{ ok: boolean; message: string } | null>(null);
  const [mgrEditDrafts, setMgrEditDrafts] = useState<
    Record<string, { active: boolean; permissions: StaffPermission[]; newPassword: string }>
  >({});

  // Admin Consultations: Backdated/Direct Booking, Reschedule & Doctor Availability State
  const [adminBookOpen, setAdminBookOpen] = useState(false);
  const [adminBookName, setAdminBookName] = useState('');
  const [adminBookPhone, setAdminBookPhone] = useState('');
  const [adminBookEmail, setAdminBookEmail] = useState('');
  const [adminBookCity, setAdminBookCity] = useState('Mumbai');
  const [adminBookMode, setAdminBookMode] = useState<'in-person' | 'video'>('in-person');
  const [adminBookFollowUp, setAdminBookFollowUp] = useState(false);
  const [adminBookDoctorId, setAdminBookDoctorId] = useState<'doc-sahaj' | 'doc-pranita'>('doc-sahaj');
  const [adminBookDate, setAdminBookDate] = useState(() =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date()),
  );
  const [adminBookSlot, setAdminBookSlot] = useState('10:00 AM');
  const [adminBookPayStatus, setAdminBookPayStatus] = useState<'paid' | 'pending'>('paid');
  const [adminBookMsg, setAdminBookMsg] = useState('');
  const [adminBookNotify, setAdminBookNotify] = useState(false);
  const [adminBookingBusy, setAdminBookingBusy] = useState(false);

  const [rescheduleTarget, setRescheduleTarget] = useState<{
    id: string;
    doctorId: 'doc-sahaj' | 'doc-pranita';
    date: string;
    timeSlot: string;
  } | null>(null);

  const [scheduleEditorDocId, setScheduleEditorDocId] = useState<'doc-sahaj' | 'doc-pranita'>('doc-sahaj');
  const [newSlotInput, setNewSlotInput] = useState('02:30 PM');
  const [newBlockDateInput, setNewBlockDateInput] = useState('');
  const [perDateSlotEditDate, setPerDateSlotEditDate] = useState('');
  const [savingSchedules, setSavingSchedules] = useState(false);

  useEffect(() => {
    fetch('/api/admin/status', {
      credentials: 'same-origin',
      headers: buildApiHeaders(adminToken),
    })
      .then((r) => safeJson<{ requiresSetup?: boolean; authenticated?: boolean; staffSession?: StaffSessionInfo }>(r, {}))
      .then((d) => {
        setRequiresSetup(Boolean(d.requiresSetup));
        if (d.authenticated && d.staffSession) {
          setStaffSession(adminToken, d.staffSession);
        }
      })
      .finally(() => setStatusLoading(false));
  }, [adminToken, setStaffSession]);

  const loadDashboard = useCallback(async () => {
    if (!isAuthenticated) return;
    const resp = await fetch('/api/admin/dashboard', {
      credentials: 'same-origin',
      headers: buildApiHeaders(adminToken),
    });
    if (!resp.ok) {
      if (resp.status === 401 || resp.status === 403) {
        setStaffSession(null, null);
      }
      return;
    }
    const d = await safeJson<Record<string, any>>(resp, {});
    if (d.staffSession) {
      setStaffSession(adminToken, d.staffSession);
    }
    const prods: Product[] = d.products || [];
    setProducts(prods);
    const nextQuick: Record<string, { price: string; stockCount: string; inStock: boolean }> = {};
    for (const p of prods) {
      nextQuick[p.id] = {
        price: p.price === null ? '' : String(p.price),
        stockCount: String(p.stockCount ?? 0),
        inStock: Boolean(p.inStock),
      };
    }
    setQuickEdits(nextQuick);
    setOrders(d.orders || []);
    setCustomers(d.customers || []);
    setEnquiries(d.enquiries || []);
    setAssessmentResults(d.assessmentResults || []);
    setCoupons(d.coupons || []);
    setArticles(d.articles || []);
    setSettings(d.settings || null);
    setEmailConfig(d.emailConfig || null);
    setCurrentAdminId(d.adminId || null);
    setAdminIdInput((prev) => prev || d.adminId || '');
    setEnvPasscodeActive(Boolean(d.envPasscodeActive));
    const mgrs: StaffMember[] = d.managers || [];
    setManagers(mgrs);
    const nextDrafts: Record<
      string,
      { active: boolean; permissions: StaffPermission[]; newPassword: string }
    > = {};
    for (const m of mgrs) {
      nextDrafts[m.id] = {
        active: m.active,
        permissions: [...m.permissions],
        newPassword: '',
      };
    }
    setMgrEditDrafts(nextDrafts);
    if (d.summary) setSummary(d.summary);
  }, [adminToken, isAuthenticated, setStaffSession]);

  useEffect(() => {
    if (!isAuthenticated || tab !== 'orders') return;
    let cancelled = false;
    const syncActiveShiprocketOrders = async () => {
      const targets = orders.filter(
        (o) => o.shiprocket?.orderId && o.status !== 'Delivered' && o.status !== 'Cancelled',
      );
      if (targets.length === 0) return;
      let anyChanged = false;
      for (const o of targets) {
        if (cancelled) return;
        const resp = await fetch(`/api/admin/orders/${o.id}/shiprocket-sync`, {
          method: 'POST',
          credentials: 'same-origin',
          headers: buildApiHeaders(adminToken),
        }).catch(() => null);
        if (resp && resp.ok) {
          const d = await resp.json().catch(() => ({}));
          if (d.statusChanged) {
            anyChanged = true;
            if (isVerifiedAdminSignedIn() && d.order) {
              await saveOrderToFirestore(d.order).catch(() => {});
            }
          }
        }
      }
      if (!cancelled && anyChanged) {
        await loadDashboard();
      }
    };
    syncActiveShiprocketOrders();
    const timer = window.setInterval(syncActiveShiprocketOrders, 300_000);
    return () => {
      cancelled = true;
      window.clearInterval(timer);
    };
  }, [adminToken, isAuthenticated, loadDashboard, orders, tab]);

  const changeOrderStatus = async (order: OrderRecord, status: string) => {
    try {
      const resp = await fetch(`/api/admin/orders/${order.id}`, {
        method: 'PUT',
        credentials: 'same-origin',
        headers: buildApiHeaders(adminToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({ status }),
      });
      const data = await safeJson<{ order?: OrderRecord; error?: string }>(resp);
      if (!resp.ok || !data.order) {
        showToast(data.error || 'Could not update the order status.');
        return;
      }
      const updated = data.order;
      setOrders((current) => current.map((entry) => entry.id === updated.id ? updated : entry));
      showToast(`Order ${order.reference} status is ${updated.status}.`);
    } catch {
      showToast('Could not confirm the order status update.');
    }
  };

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    if (!isAuthenticated || tab !== 'orders') return;
    const controller = new AbortController();
    const refreshOrders = async () => {
      if (document.visibilityState === 'hidden') return;
      try {
        const resp = await fetch('/api/admin/orders', {
          credentials: 'same-origin',
          headers: buildApiHeaders(adminToken),
          cache: 'no-store',
          signal: controller.signal,
        });
        if (!resp.ok) return;
        const data = await safeJson<{ orders?: OrderRecord[] }>(resp);
        if (!controller.signal.aborted && Array.isArray(data.orders)) setOrders(data.orders);
      } catch {
        // Keep the current list until the next successful refresh.
      }
    };
    void refreshOrders();
    const timer = window.setInterval(refreshOrders, 300_000);
    return () => {
      controller.abort();
      window.clearInterval(timer);
    };
  }, [adminToken, isAuthenticated, tab]);

  const runCloudSync = useCallback(
    async (silent = false) => {
      if (!isAuthenticated || staffSession?.role !== 'admin' || !isVerifiedAdminSignedIn()) {
        return;
      }
      setCloudSyncing(true);
      setCloudSyncError(null);
      try {
        const snapResp = await fetch('/api/admin/sync-snapshot', {
          credentials: 'same-origin',
          headers: buildApiHeaders(adminToken),
        });
        if (!snapResp.ok) {
          throw new Error('Could not read server snapshot for cloud sync.');
        }
        const snapshot = await snapResp.json();
        const merged = await syncAdminDatabaseWithFirestore(snapshot);
        const hydrateResp = await fetch('/api/admin/hydrate', {
          method: 'POST',
          credentials: 'same-origin',
          headers: buildApiHeaders(adminToken, { 'Content-Type': 'application/json' }),
          body: JSON.stringify(merged),
        });
        if (!hydrateResp.ok) {
          throw new Error('Could not hydrate server store from cloud database.');
        }
        await loadDashboard();
        await refreshCatalog();
        lastAutoSyncMsRef.current = Date.now();
        setCloudSyncedAt(new Date().toLocaleTimeString('en-IN'));
        if (!silent) {
          showToast('Cloud database synced successfully.');
        }
      } catch (err) {
        const rawMsg = err instanceof Error ? err.message : 'Cloud database sync failed.';
        let displayMsg = rawMsg;
        try {
          const parsed = JSON.parse(rawMsg) as {
            error?: string;
            operationType?: string;
            path?: string | null;
            authInfo?: { email?: string | null };
          };
          if (parsed && parsed.error) {
            const loc = parsed.path ? ` on ${parsed.path}` : '';
            const op = parsed.operationType ? `${parsed.operationType} ` : '';
            const who = parsed.authInfo?.email ? ` (${parsed.authInfo.email})` : '';
            displayMsg = `Firestore ${op}failed${loc}${who}: ${parsed.error}`;
          }
        } catch {
          // rawMsg is already plain text
        }
        setCloudSyncError(displayMsg);
        if (!silent) {
          showToast(displayMsg);
        }
      } finally {
        setCloudSyncing(false);
      }
    },
    [adminToken, isAuthenticated, loadDashboard, refreshCatalog, showToast, staffSession?.role],
  );

  useEffect(() => {
    if (
      firebaseAuthReady &&
      firebaseUser &&
      firebaseUser.emailVerified &&
      isBootstrapAdminEmail(firebaseUser.email) &&
      isAuthenticated &&
      staffSession?.role === 'admin' &&
      autoSyncedUidRef.current !== firebaseUser.uid
    ) {
      autoSyncedUidRef.current = firebaseUser.uid;
      void runCloudSync(true);
    }
  }, [firebaseAuthReady, firebaseUser, isAuthenticated, runCloudSync, staffSession?.role]);

  useEffect(() => {
    if (!isAuthenticated || staffSession?.role !== 'admin') return;
    const maybeResync = () => {
      if (document.visibilityState === 'hidden') return;
      if (!isVerifiedAdminSignedIn()) return;
      if (Date.now() - lastAutoSyncMsRef.current < 60_000) return;
      void runCloudSync(true);
    };
    window.addEventListener('focus', maybeResync);
    document.addEventListener('visibilitychange', maybeResync);
    return () => {
      window.removeEventListener('focus', maybeResync);
      document.removeEventListener('visibilitychange', maybeResync);
    };
  }, [isAuthenticated, runCloudSync, staffSession?.role]);

  const handleConnectGoogleCloud = async (
    loginAsAdminIfNeeded = false,
    useAccountChooser = false,
  ) => {
    setAuthError(null);
    setCloudSyncError(null);
    try {
      const provider = useAccountChooser ? googleSwitchAccountProvider : googleProvider;
      const cred = await signInWithPopup(auth, provider);
      if (!cred.user.emailVerified || !isBootstrapAdminEmail(cred.user.email)) {
        setCloudSyncError(
          `Signed in as ${cred.user.email || 'unknown'}, which is not an authorized Admin email (qaah720@gmail.com or atmiyaayurveda@gmail.com).`,
        );
        await firebaseSignOut(auth).catch(() => {});
        return;
      }
      try {
        window.sessionStorage.removeItem('atmiya_admin_locked');
        window.localStorage.setItem('atmiya_admin_fb', '1');
      } catch {
        // ignore storage errors
      }
      if (loginAsAdminIfNeeded || !isAuthenticated) {
        const idToken = await cred.user.getIdToken();
        const resp = await fetch('/api/auth/google', {
          method: 'POST',
          credentials: 'same-origin',
          headers: buildApiHeaders(null, { 'Content-Type': 'application/json' }),
          body: JSON.stringify({ idToken, mode: 'admin' }),
        });
        const d = await safeJson<{ error?: string; token?: string; staffSession?: StaffSessionInfo }>(resp);
        if (!resp.ok) {
          setAuthError(d.error || 'Could not sign in as Admin with Google.');
          return;
        }
        setStaffSession(d.token || null, d.staffSession || null);
        setRequiresSetup(false);
      }
      autoSyncedUidRef.current = cred.user.uid;
      showToast(`Google Cloud Database connected (${cred.user.email}).`);
      window.setTimeout(() => {
        void runCloudSync(false);
      }, 250);
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Google connection was cancelled.';
      if (!msg.includes('popup-closed-by-user')) {
        setAuthError(msg);
        setCloudSyncError(msg);
      }
    }
  };

  const handleResumeExistingGoogleAdmin = async () => {
    if (!auth.currentUser || !auth.currentUser.emailVerified || !isBootstrapAdminEmail(auth.currentUser.email)) {
      await handleConnectGoogleCloud(true, false);
      return;
    }
    setAuthError(null);
    setCloudSyncError(null);
    try {
      const idToken = await auth.currentUser.getIdToken();
      const resp = await fetch('/api/auth/google', {
        method: 'POST',
        credentials: 'same-origin',
        headers: buildApiHeaders(null, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({ idToken, mode: 'admin' }),
      });
      const d = await safeJson<{ error?: string; token?: string; staffSession?: StaffSessionInfo }>(resp);
      if (!resp.ok) {
        setAuthError(d.error || 'Could not sign in as Admin with Google.');
        return;
      }
      try {
        window.sessionStorage.removeItem('atmiya_admin_locked');
        window.localStorage.setItem('atmiya_admin_fb', '1');
      } catch {
        // ignore storage errors
      }
      setStaffSession(d.token || null, d.staffSession || null);
      setRequiresSetup(false);
      autoSyncedUidRef.current = auth.currentUser.uid;
      showToast(`Signed in as Admin (${auth.currentUser.email}).`);
      window.setTimeout(() => {
        void runCloudSync(false);
      }, 250);
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Could not complete Google admin sign-in.');
    }
  };

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const resp = await fetch('/api/admin/bootstrap', {
      method: 'POST',
      credentials: 'same-origin',
      headers: buildApiHeaders(null, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ adminId: loginIdentifier, password: passcode }),
    });
    const d = await safeJson<{ error?: string; token?: string; staffSession?: StaffSessionInfo }>(resp);
    if (!resp.ok) {
      setAuthError(d.error || 'Could not claim administrator credentials.');
      return;
    }
    setStaffSession(d.token || null, d.staffSession || null);
    setRequiresSetup(false);
    setPasscode('');
    setLoginIdentifier('');
  };

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError(null);
    const resp = await fetch('/api/admin/login', {
      method: 'POST',
      credentials: 'same-origin',
      headers: buildApiHeaders(null, { 'Content-Type': 'application/json' }),
      body: JSON.stringify({ identifier: loginIdentifier, password: passcode }),
    });
    const d = await safeJson<{ error?: string; token?: string; staffSession?: StaffSessionInfo }>(resp);
    if (!resp.ok) {
      setAuthError(d.error || 'Invalid credentials.');
      return;
    }
    setStaffSession(d.token || null, d.staffSession || null);
    setPasscode('');
    setLoginIdentifier('');
  };

  const handleImageUpload = async (file: File, onSuccess: (url: string) => void) => {
    if (!isAuthenticated) return;
    if (file.size > 12 * 1024 * 1024) {
      showToast('Image size must not exceed 12 MB.');
      return;
    }
    try {
      const compressed = await compressImageToDataUrl(file);
      const imageId = `img-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;

      let finalUrl = '';
      if (isVerifiedAdminSignedIn()) {
        try {
          finalUrl = await uploadProductImageToFirestore(imageId, compressed);
        } catch {
          finalUrl = '';
        }
      }

      const resp = await fetch('/api/admin/upload', {
        method: 'POST',
        credentials: 'same-origin',
        headers: buildApiHeaders(adminToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({ dataUrl: compressed.dataUrl, imageId }),
      });
      const contentType = resp.headers.get('content-type') || '';
      const d = contentType.includes('application/json') ? await resp.json() : {};

      if (finalUrl) {
        onSuccess(finalUrl);
        showToast('Product photograph saved permanently to cloud database.');
      } else if (resp.ok && d.url) {
        onSuccess(d.url);
        showToast('Uploaded locally. Connect Google Cloud Sync above so photos never disappear.');
      } else {
        showToast(d.error || `Upload failed (${resp.status}).`);
      }
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Error uploading photograph.');
    }
  };

  const [savingProductVisibility, setSavingProductVisibility] = useState(false);
  const [publishingAll, setPublishingAll] = useState(false);
  const [savingLiveId, setSavingLiveId] = useState<string | null>(null);

  const handleToggleShowProductsOnWebsite = async (checked: boolean) => {
    if (!settings || !isAuthenticated || savingProductVisibility) return;
    const prevSettings = settings;
    const nextSettings: StoreSettings = { ...settings, showProductsOnWebsite: checked };
    setSettings(nextSettings);
    setSavingProductVisibility(true);
    try {
      const resp = await fetch('/api/admin/settings', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: buildApiHeaders(adminToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify(nextSettings),
      });
      const d = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        setSettings(prevSettings);
        showToast(d.error || 'Could not update website product visibility.');
        return;
      }
      const saved = (d.settings || nextSettings) as StoreSettings;
      setSettings(saved);
      if (isVerifiedAdminSignedIn()) {
        await saveSettingsToFirestore(saved);
      }
      await refreshCatalog();
      showToast(
        checked
          ? 'Products are now visible on website.'
          : 'Products hidden — Shop section now shows Coming Soon.',
      );
    } finally {
      setSavingProductVisibility(false);
    }
  };

  const handlePublishAllProducts = async () => {
    if (!isAuthenticated || publishingAll) return;
    setPublishingAll(true);
    try {
      const resp = await fetch('/api/admin/products/publish-all', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: buildApiHeaders(adminToken),
      });
      const d = await resp.json().catch(() => ({}));
      if (resp.ok) {
        if (Array.isArray(d.products)) {
          setProducts(d.products);
        } else {
          setProducts((prev) => prev.map((p) => ({ ...p, published: true })));
        }
        showToast('All products are now live on the website.');
        void refreshCatalog();
      } else {
        showToast(d.error || 'Could not make all products live.');
      }
    } catch {
      showToast('Could not make all products live. Check your connection.');
    } finally {
      setPublishingAll(false);
    }
  };

  const handleToggleProductLive = async (product: Product, live: boolean) => {
    if (!isAuthenticated) return;
    setSavingLiveId(product.id);
    try {
      const resp = await fetch(`/api/admin/products/${product.id}`, {
        method: 'PUT',
        credentials: 'same-origin',
        headers: buildApiHeaders(adminToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({ published: live }),
      });
      const d = await resp.json().catch(() => ({}));
      if (resp.ok && d.product) {
        setProducts((prev) => prev.map((p) => (p.id === d.product.id ? d.product : p)));
        showToast(live ? `${product.name} is now live.` : `${product.name} hidden from website.`);
        if (isVerifiedAdminSignedIn()) {
          void saveProductToFirestore(d.product).catch(() => {});
        }
        void refreshCatalog();
      } else {
        showToast(d.error || `Could not update ${product.name}.`);
      }
    } catch {
      showToast('Could not update product visibility. Check your connection.');
    } finally {
      setSavingLiveId(null);
    }
  };

  const handleSaveDoctorPhoto = async (
    doctorId: 'doc-sahaj' | 'doc-pranita',
    photoUrl: string | null,
  ) => {
    if (!isAuthenticated) return;
    setSavingDoctorPhotoId(doctorId);
    try {
      const resp = await fetch('/api/admin/doctor-photos', {
        method: 'PUT',
        credentials: 'same-origin',
        headers: buildApiHeaders(adminToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({ doctorId, photoUrl }),
      });
      const d = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        showToast(d.error || 'Could not save doctor portrait.');
        return;
      }
      const nextSettings =
        d.settings || (settings ? { ...settings, doctorPhotos: d.doctorPhotos } : null);
      if (nextSettings) setSettings(nextSettings);
      if (isVerifiedAdminSignedIn() && nextSettings) {
        try {
          await saveSettingsToFirestore(nextSettings);
        } catch {
          // Local database already saved; keep UI consistent
        }
      }
      await refreshCatalog();
      showToast(
        photoUrl
          ? 'Doctor portrait updated in Clinical Leadership.'
          : 'Doctor portrait cleared back to initials.',
      );
    } finally {
      setSavingDoctorPhotoId(null);
    }
  };

  const handleSaveDoctorProfile = async (
    doctorId: 'doc-sahaj' | 'doc-pranita',
    overridePhotoUrl?: string | null,
  ) => {
    if (!isAuthenticated) return;
    const draft = doctorDrafts[doctorId];
    const meta = doctors.find((d) => d.id === doctorId);
    const resolvedPhotoUrl =
      overridePhotoUrl !== undefined
        ? overridePhotoUrl
        : draft?.photoUrl?.trim()
        ? draft.photoUrl.trim()
        : null;

    const payload = {
      name: (draft?.name ?? meta?.name ?? '').trim(),
      role: (draft?.role ?? meta?.role ?? '').trim(),
      title: (draft?.title ?? meta?.title ?? '').trim(),
      qualifications: (draft?.qualificationsText ?? (meta?.qualifications || []).join('\n'))
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      bio: (draft?.bio ?? meta?.bio ?? '').trim(),
      consultationFocus: (
        draft?.consultationFocusText ?? (meta?.consultationFocus || []).join('\n')
      )
        .split('\n')
        .map((s) => s.trim())
        .filter(Boolean),
      photoUrl: resolvedPhotoUrl,
    };

    setSavingDoctorPhotoId(doctorId);
    try {
      const resp = await fetch(`/api/admin/doctors/${doctorId}`, {
        method: 'PUT',
        credentials: 'same-origin',
        headers: buildApiHeaders(adminToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify(payload),
      });
      const d = await resp.json().catch(() => ({}));
      if (!resp.ok) {
        showToast(d.error || 'Could not save doctor profile.');
        return;
      }
      const nextSettings: StoreSettings | null = d.settings || settings;
      if (nextSettings) setSettings(nextSettings);

      const savedDoc: DoctorProfile | undefined = d.doctor;
      if (savedDoc) {
        setDoctorDrafts((prev) => ({
          ...prev,
          [doctorId]: {
            name: savedDoc.name,
            role: savedDoc.role,
            title: savedDoc.title,
            qualificationsText: savedDoc.qualifications.join('\n'),
            bio: savedDoc.bio,
            consultationFocusText: savedDoc.consultationFocus.join('\n'),
            photoUrl: savedDoc.photoUrl ?? '',
          },
        }));
      }

      if (isVerifiedAdminSignedIn() && nextSettings) {
        try {
          await saveSettingsToFirestore(nextSettings);
        } catch {
          // Local database already updated; continue UI refresh cleanly
        }
      }
      await refreshCatalog();
      showToast(
        `${savedDoc?.name || 'Doctor'} profile & portrait saved to database.`,
      );
    } finally {
      setSavingDoctorPhotoId(null);
    }
  };

  const handleSaveEditedProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProduct || !isAuthenticated || savingEditedProduct) return;
    setSavingEditedProduct(true);
    const prevProducts = products;
    const optimistic = editingProduct;
    try {
      const resp = await fetch(`/api/admin/products/${optimistic.id}`, {
        method: 'PUT',
        credentials: 'same-origin',
        headers: buildApiHeaders(adminToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify(optimistic),
      });
      const d = await resp.json().catch(() => ({}));
      if (resp.ok) {
        const savedProd: Product = d.product || optimistic;
        setProducts((prev) => prev.map((p) => (p.id === savedProd.id ? savedProd : p)));
        setEditingProduct(null);
        showToast('Product updated.');
        void refreshCatalog();
      } else {
        setProducts(prevProducts);
        showToast(d.error || 'Could not update product.');
      }
    } catch {
      setProducts(prevProducts);
      showToast('Could not update product. Check your connection.');
    } finally {
      setSavingEditedProduct(false);
    }
  };

  const handleCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAuthenticated || savingNewProduct) return;
    const cleanName = newProdName.trim();
    if (!cleanName) {
      showToast('Please enter a product name.');
      return;
    }
    setSavingNewProduct(true);
    try {
      const slug = cleanName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, '-')
        .replace(/^-|-$/g, '') || `prod-${Date.now()}`;
      const shortDesc =
        newProdShortDesc.trim() || 'Official description to be verified by Atmiya Ayurveda.';
      const resp = await fetch('/api/admin/products', {
        method: 'POST',
        credentials: 'same-origin',
        headers: buildApiHeaders(adminToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          name: cleanName,
          slug,
          category: newProdCategory,
          price: newProdPrice !== '' ? Number(newProdPrice) : null,
          packSize: newProdPack.trim() || '[ADD PACK SIZE]',
          inStock: newProdInStock,
          stockCount: Number(newProdStock || 0),
          imageUrl: newProdImageUrl,
          galleryUrls: [],
          shortDescription: shortDesc,
          fullDescription: shortDesc,
          ingredients:
            newProdIngredients.trim() || '[ADD VERIFIED INGREDIENTS FROM OFFICIAL LABEL]',
          usageInstructions:
            newProdUsage.trim() ||
            '[ADD USAGE INSTRUCTIONS FROM OFFICIAL LABEL] Please consult an Atmiya Ayurveda physician for personalised guidance.',
          storageInstructions: 'Store in a cool, dry place away from direct sunlight.',
          precautions: 'Consult a qualified Ayurvedic physician before use if pregnant or nursing.',
          requiresConsultation: false,
          labTestedHeavyMetals: true,
          noPreservatives: true,
          published: newProdPublished,
        }),
      });
      const d = await resp.json().catch(() => ({}));
      if (resp.ok) {
        if (d.product) {
          setProducts((prev) =>
            [...prev, d.product].sort((a, b) => a.name.localeCompare(b.name)),
          );
        }
        setNewProductOpen(false);
        setNewProdName('');
        setNewProdPrice('');
        setNewProdPack('');
        setNewProdStock('0');
        setNewProdInStock(true);
        setNewProdPublished(true);
        setNewProdImageUrl(null);
        setNewProdShortDesc('');
        setNewProdIngredients('');
        setNewProdUsage('');
        showToast('Product added.');
        void refreshCatalog();
      } else {
        showToast(d.error || 'Permission denied or invalid product data.');
      }
    } catch {
      showToast('Could not save product. Check your connection.');
    } finally {
      setSavingNewProduct(false);
    }
  };

  const handleQuickSaveProduct = async (product: Product) => {
    if (!isAuthenticated) return;
    const draft = quickEdits[product.id];
    if (!draft) return;
    setSavingQuickId(product.id);
    try {
      const resp = await fetch(`/api/admin/products/${product.id}`, {
        method: 'PUT',
        credentials: 'same-origin',
        headers: buildApiHeaders(adminToken, { 'Content-Type': 'application/json' }),
        body: JSON.stringify({
          price: draft.price.trim() === '' ? null : Number(draft.price),
          stockCount: Math.max(0, Number(draft.stockCount || 0)),
          inStock: draft.inStock,
        }),
      });
      const d = await resp.json().catch(() => ({}));
      if (resp.ok) {
        if (d.product) {
          setProducts((prev) => prev.map((p) => (p.id === d.product.id ? d.product : p)));
        }
        showToast(`${product.name} price & stock updated.`);
        if (isVerifiedAdminSignedIn() && d.product) {
          void saveProductToFirestore(d.product).catch(() => {});
        }
        void refreshCatalog();
      } else {
        showToast(d.error || 'Could not update product.');
      }
    } finally {
      setSavingQuickId(null);
    }
  };

  const handleDeleteProduct = async (id: string) => {
    if (!isAuthenticated) return;
    const prevProducts = products;
    setProducts((prev) => prev.filter((p) => p.id !== id));
    const resp = await fetch(`/api/admin/products/${id}`, {
      method: 'DELETE',
      credentials: 'same-origin',
      headers: buildApiHeaders(adminToken),
    });
    if (!resp.ok) {
      setProducts(prevProducts);
      const d = await resp.json().catch(() => ({}));
      showToast(d.error || 'Permission denied.');
      return;
    }
    showToast('Product removed.');
    void refreshCatalog();
  };

  const handleExportCsv = async () => {
    if (!isAuthenticated) return;
    if (orderDateRange === 'all' && !normalizedGlobalSearch) {
      const resp = await fetch('/api/admin/orders/export.csv', {
        credentials: 'same-origin',
        headers: buildApiHeaders(adminToken),
      });
      if (!resp.ok) return;
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'atmiya-ayurveda-orders.csv';
      a.click();
      URL.revokeObjectURL(url);
      return;
    }
    const esc = (v: unknown) => {
      const s = String(v ?? '');
      return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const headers = [
      'Reference',
      'Created At (IST)',
      'Customer',
      'Phone',
      'Email',
      'Address',
      'Items',
      'Subtotal',
      'Discount',
      'Shipping',
      'Tax',
      'Total',
      'Payment Method',
      'Payment Status',
      'Order Status',
      'Shiprocket Order ID',
      'AWB',
    ];
    const rows = visibleOrders.map((o) => {
      const a = o.customer.shippingAddress;
      const addr = [a.houseNo, a.street, a.landmark, a.city, a.state, a.pinCode, a.country]
        .filter(Boolean)
        .join(', ');
      const itemsText = o.items.map((i) => `${i.name} (${i.packSize}) x${i.quantity}`).join('; ');
      const istTime = new Date(o.createdAt).toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
      return [
        o.reference,
        istTime,
        o.customer.fullName,
        o.customer.phone,
        o.customer.email,
        addr,
        itemsText,
        o.subtotal,
        o.discountAmount,
        o.shippingCharge,
        o.taxAmount,
        o.totalAmount,
        o.paymentMethod.toUpperCase(),
        o.paymentStatus,
        o.status,
        o.shiprocket?.orderId || '',
        o.shiprocket?.awbCode || '',
      ]
        .map(esc)
        .join(',');
    });
    const csv = [headers.map(esc).join(','), ...rows].join('\r\n');
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `atmiya-ayurveda-orders-${orderDateRange}.csv`;
    a.click();
    URL.revokeObjectURL(url);
    showToast(`Exported ${visibleOrders.length} order(s) to CSV.`);
  };

  const handleExportCustomersCsv = async () => {
    if (!isAuthenticated) return;
    try {
      const resp = await fetch('/api/admin/customers/export.csv', {
        credentials: 'same-origin',
        headers: buildApiHeaders(adminToken),
      });
      if (!resp.ok) {
        const err = await resp.json().catch(() => ({}));
        showToast(err.error || 'Failed to export customers CSV.');
        return;
      }
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'atmiya-ayurveda-customers.csv';
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      showToast('Failed to export customers CSV.');
    }
  };

  const handleDownloadBackup = async (endpoint: string, filename: string) => {
    if (!isAuthenticated) return;
    try {
      const resp = await fetch(endpoint, {
        credentials: 'same-origin',
        headers: buildApiHeaders(adminToken),
      });
      if (!resp.ok) {
        const d = await resp.json().catch(() => ({}));
        showToast(d.error || 'Could not download backup.');
        return;
      }
      const blob = await resp.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      URL.revokeObjectURL(url);
      showToast(`Downloaded ${filename}`);
    } catch {
      showToast('Download failed due to a network error.');
    }
  };

  const unifiedCustomers = React.useMemo(() => {
    const map = new Map<
      string,
      {
        id: string;
        name: string;
        email: string;
        phone: string;
        isRegistered: boolean;
        createdAt: string;
        addresses: SavedAddress[];
        orders: OrderRecord[];
        enquiries: ConsultationEnquiry[];
        totalSpent: number;
      }
    >();

    for (const c of customers) {
      const emailLower = (c.email || '').trim().toLowerCase();
      if (!emailLower) continue;
      map.set(emailLower, {
        id: c.id,
        name: c.name || 'Valued Customer',
        email: c.email,
        phone: c.phone || '',
        isRegistered: true,
        createdAt: c.createdAt || new Date().toISOString(),
        addresses: [...(c.addresses || [])],
        orders: [],
        enquiries: [],
        totalSpent: 0,
      });
    }

    for (const o of orders) {
      const emailLower = (o.customer?.email || '').trim().toLowerCase();
      if (!emailLower) continue;
      let record = map.get(emailLower);
      if (!record) {
        record = {
          id: o.userId || `guest-${emailLower}`,
          name: o.customer.fullName || 'Guest Customer',
          email: o.customer.email,
          phone: o.customer.phone || '',
          isRegistered: false,
          createdAt: o.createdAt,
          addresses: [],
          orders: [],
          enquiries: [],
          totalSpent: 0,
        };
        map.set(emailLower, record);
      }
      record.orders.push(o);
      if (o.status !== 'Cancelled' && o.status !== 'Payment Failed') {
        record.totalSpent += o.totalAmount;
      }
      const addr = o.customer.shippingAddress;
      if (addr && addr.houseNo) {
        const addrExists = record.addresses.some(
          (a) => a.houseNo === addr.houseNo && a.street === addr.street && a.pinCode === addr.pinCode,
        );
        if (!addrExists) {
          record.addresses.push({
            id: `addr-${record.addresses.length + 1}`,
            label: 'Order Address',
            fullName: o.customer.fullName,
            phone: o.customer.phone,
            houseNo: addr.houseNo,
            street: addr.street,
            landmark: addr.landmark,
            pinCode: addr.pinCode,
            city: addr.city,
            state: addr.state,
            country: addr.country,
          });
        }
      }
    }

    for (const enq of enquiries) {
      const emailLower = (enq.email || '').trim().toLowerCase();
      if (!emailLower) continue;
      let record = map.get(emailLower);
      if (!record) {
        record = {
          id: `enquiry-user-${emailLower}`,
          name: enq.fullName || 'Consultation Patient',
          email: enq.email,
          phone: enq.phone || '',
          isRegistered: false,
          createdAt: enq.createdAt,
          addresses: [],
          orders: [],
          enquiries: [],
          totalSpent: 0,
        };
        map.set(emailLower, record);
      }
      record.enquiries.push(enq);
    }

    return Array.from(map.values()).sort((a, b) => {
      const dateA = a.orders[0]?.createdAt || a.createdAt;
      const dateB = b.orders[0]?.createdAt || b.createdAt;
      return new Date(dateB).getTime() - new Date(dateA).getTime();
    });
  }, [customers, orders, enquiries]);

  const filteredCustomers = React.useMemo(() => {
    return unifiedCustomers.filter((c) => {
      if (customerFilter === 'registered' && !c.isRegistered) return false;
      if (customerFilter === 'with-orders' && c.orders.length === 0) return false;
      if (customerFilter === 'with-enquiries' && c.enquiries.length === 0) return false;

      if (!customerSearch.trim()) return true;
      const q = customerSearch.trim().toLowerCase();
      return (
        c.name.toLowerCase().includes(q) ||
        c.email.toLowerCase().includes(q) ||
        c.phone.includes(q) ||
        c.addresses.some(
          (a) =>
            a.city.toLowerCase().includes(q) ||
            a.state.toLowerCase().includes(q) ||
            a.pinCode.includes(q),
        ) ||
        c.orders.some((o) => o.reference.toLowerCase().includes(q)) ||
        c.enquiries.some(
          (e) => e.reference.toLowerCase().includes(q) || e.city.toLowerCase().includes(q),
        )
      );
    });
  }, [unifiedCustomers, customerFilter, customerSearch]);

  const activeCustomer = React.useMemo(() => {
    if (!selectedCustomerId) return null;
    return (
      unifiedCustomers.find(
        (c) => c.id === selectedCustomerId || c.email.toLowerCase() === selectedCustomerId.toLowerCase(),
      ) || null
    );
  }, [unifiedCustomers, selectedCustomerId]);

  const logoSrc = adminDark
    ? '/assets/atmiya/tm-hexagon-ivory.png'
    : '/assets/aistudio/atmiya_logo_tm_final_f6b51070.png';

  if (!authReady || statusLoading || (!isAuthenticated && adminAutoConnecting)) {
    return (
      <div className={`admin-shell isolate z-0 relative min-h-screen flex items-center justify-center p-6 ${adminDark ? 'dark' : ''}`}>
        <div className="fixed inset-0 -z-20 sunrise-aurora-bg" aria-hidden="true" />
        <div className="fixed inset-0 -z-10 sunrise-aurora-bloom pointer-events-none" aria-hidden="true" />
        <div className="max-w-md w-full sunrise-glass rounded-3xl p-10 text-center space-y-2">
          <img
            src={logoSrc}
            alt="Atmiya Ayurveda Logo"
            className="w-14 h-14 mx-auto object-contain rounded-2xl mb-3"
          />
          <p className="font-display-admin text-2xl font-semibold text-[#1c1512] dark:text-[#faf3ed]">
            {adminAutoConnecting ? 'Connecting Cloud Workspace...' : 'Loading Workspace...'}
          </p>
          <p className="text-xs text-[#5c5049] dark:text-[#d6c2b6]">
            {adminAutoConnecting
              ? 'Verifying your connected Google administrator account automatically'
              : 'Preparing Atmiya Ayurveda administration console'}
          </p>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return (
      <div className={`admin-shell isolate z-0 relative min-h-screen flex items-center justify-center p-5 sm:p-8 ${adminDark ? 'dark' : ''}`}>
        <div className="fixed inset-0 -z-20 sunrise-aurora-bg" aria-hidden="true" />
        <div className="fixed inset-0 -z-10 sunrise-aurora-bloom pointer-events-none" aria-hidden="true" />

        <div className="max-w-md w-full sunrise-glass rounded-3xl p-8 sm:p-9 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 text-[#1c1512] dark:text-[#faf3ed]">
              <img
                src={logoSrc}
                alt="Atmiya Ayurveda Logo"
                className="w-11 h-11 object-contain rounded-xl shrink-0"
              />
              <div>
                <h1 className="font-display-admin text-2xl font-bold text-[#1c1512] dark:text-[#faf3ed]">
                  {requiresSetup ? 'Claim Admin Access' : 'Clinic Administration'}
                </h1>
                <p className="text-xs text-[#8a7768] dark:text-[#a89284]">Atmiya Ayurveda Management Console</p>
              </div>
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setAdminDark((d) => !d)}
                aria-label={adminDark ? 'Switch to light mode' : 'Switch to dark mode'}
                title={adminDark ? 'Switch to light mode' : 'Switch to dark mode'}
                className="sunrise-btn-soft rounded-2xl w-9 h-9 inline-flex items-center justify-center text-[#5c5049] dark:text-[#faf3ed]"
              >
                {adminDark ? (
                  <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <circle cx="12" cy="12" r="4" />
                    <path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z" />
                  </svg>
                )}
              </button>
              <button
                type="button"
                onClick={() => navigate('/')}
                className="sunrise-btn-soft rounded-2xl px-3 h-9 text-xs font-medium text-[#5c5049] dark:text-[#faf3ed] whitespace-nowrap"
              >
                Storefront
              </button>
            </div>
          </div>

          <p className="text-xs text-[#5c5049] dark:text-[#d6c2b6] leading-relaxed">
            {requiresSetup
              ? 'First-run setup: Choose an Admin Login ID (e.g. qaah720@gmail.com) and password (minimum 8 characters).'
              : 'Sign in with your Admin ID or Manager ID and password.'}
          </p>

          {authError && (
            <p className="p-3 rounded-2xl bg-[#fb7185]/14 border border-[#fb7185]/35 text-xs text-[#be123c] dark:bg-[#fb7185]/20 dark:text-[#fda4af] font-medium">
              {authError}
            </p>
          )}

          <form onSubmit={requiresSetup ? handleBootstrap : handleLogin} className="space-y-3.5">
            <input
              type="text"
              required={requiresSetup}
              value={loginIdentifier}
              onChange={(e) => setLoginIdentifier(e.target.value)}
              placeholder={
                requiresSetup
                  ? 'Admin Login ID (e.g. qaah720@gmail.com)'
                  : 'Admin / Manager ID (or leave blank for passcode)'
              }
              className="w-full min-h-[44px] px-4 py-2 rounded-2xl sunrise-input text-sm"
            />
            <input
              type="password"
              required
              minLength={8}
              value={passcode}
              onChange={(e) => setPasscode(e.target.value)}
              placeholder={requiresSetup ? 'Create administrator password (min 8 chars)' : 'Enter password'}
              className="w-full min-h-[44px] px-4 py-2 rounded-2xl sunrise-input text-sm"
            />
            <button
              type="submit"
              className="w-full min-h-[46px] rounded-2xl sunrise-btn-coral text-xs tracking-[0.06em] uppercase font-semibold"
            >
              {requiresSetup ? 'Create Admin Account & Enter' : 'Sign In to Dashboard'}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const isAdmin = staffSession?.role === 'admin';
  const hasPerm = (perm: StaffPermission) =>
    isAdmin || Boolean(staffSession?.permissions.includes(perm));

  type SidebarGroup = 'STORE MANAGEMENT' | 'CLINIC MANAGEMENT' | 'WEBSITE MANAGEMENT' | 'SYSTEM';

  const visibleTabs: Array<{
    key: typeof tab;
    group: SidebarGroup;
    label: string;
    shortLabel: string;
    badge?: string | number;
    icon: React.ReactNode;
  }> = [
    {
      key: 'overview',
      group: 'STORE MANAGEMENT',
      label: 'Overview',
      shortLabel: 'Overview',
      icon: (
        <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <rect x="3" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="3" width="7" height="7" rx="1.5" />
          <rect x="14" y="14" width="7" height="7" rx="1.5" />
          <rect x="3" y="14" width="7" height="7" rx="1.5" />
        </svg>
      ),
    },
    {
      key: 'products',
      group: 'STORE MANAGEMENT',
      label: 'Products',
      shortLabel: 'Products',
      badge: products.length,
      icon: (
        <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="m7.5 4.27 9 5.15" />
          <path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z" />
          <path d="m3.3 7 8.7 5 8.7-5M12 22V12" />
        </svg>
      ),
    },
    ...(hasPerm('orders:view') || hasPerm('orders:status')
      ? [
          {
            key: 'orders' as const,
            group: 'STORE MANAGEMENT' as const,
            label: 'Orders',
            shortLabel: 'Orders',
            badge: orders.length,
            icon: (
              <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M4 2v20l2-1 2 1 2-1 2 1 2-1 2 1 2-1 2 1V2l-2 1-2-1-2 1-2-1-2 1-2-1-2 1Z" />
                <path d="M8 8h8M8 12h8M8 16h5" />
              </svg>
            ),
          },
          {
            key: 'fulfilment' as const,
            group: 'STORE MANAGEMENT' as const,
            label: 'Fulfilment',
            shortLabel: 'Fulfilment',
            badge: orders.filter((o) => o.status === 'Confirmed' || o.status === 'Preparing').length || undefined,
            icon: <Truck className="w-[18px] h-[18px]" strokeWidth={1.8} />,
          },
        ]
      : []),
    ...(hasPerm('orders:view') || isAdmin
      ? [
          {
            key: 'customers' as const,
            group: 'STORE MANAGEMENT' as const,
            label: 'Customers',
            shortLabel: 'Customers',
            badge: unifiedCustomers.length,
            icon: (
              <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
                <circle cx="9" cy="7" r="4" />
                <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
                <path d="M16 3.13a4 4 0 0 1 0 7.75" />
              </svg>
            ),
          },
        ]
      : []),
    ...(hasPerm('enquiries:manage')
      ? [
          {
            key: 'consultations' as const,
            group: 'CLINIC MANAGEMENT' as const,
            label: 'Consultations',
            shortLabel: 'Consults',
            badge: enquiries.length,
            icon: <Stethoscope className="w-[18px] h-[18px]" strokeWidth={1.8} />,
          },
          {
            key: 'enquiries' as const,
            group: 'CLINIC MANAGEMENT' as const,
            label: 'Schedules',
            shortLabel: 'Schedules',
            icon: (
              <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <path d="M16 2v4M8 2v4M3 10h18" />
              </svg>
            ),
          },
          {
            key: 'assessments' as const,
            group: 'CLINIC MANAGEMENT' as const,
            label: 'Assessments',
            shortLabel: 'Assessments',
            badge: assessmentResults.length,
            icon: (
              <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2" />
                <rect x="9" y="3" width="6" height="4" rx="1" />
                <path d="m9 14 2 2 4-4" />
              </svg>
            ),
          },
        ]
      : []),
    ...(hasPerm('journal:manage')
      ? [
          {
            key: 'journal' as const,
            group: 'WEBSITE MANAGEMENT' as const,
            label: 'Blogs',
            shortLabel: 'Blogs',
            badge: articles.length,
            icon: (
              <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z" />
                <path d="M14 2v6h6M8 13h8M8 17h5" />
              </svg>
            ),
          },
        ]
      : []),
    {
      key: 'gallery',
      group: 'WEBSITE MANAGEMENT',
      label: 'Gallery',
      shortLabel: 'Gallery',
      badge: (settings?.galleryItems || []).length,
      icon: <ImageIcon className="w-[18px] h-[18px]" strokeWidth={1.8} />,
    },
    ...(isAdmin
      ? [
          {
            key: 'about' as const,
            group: 'WEBSITE MANAGEMENT' as const,
            label: 'About Us',
            shortLabel: 'About Us',
            icon: (
              <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <path d="M12 16v-4M12 8h.01" />
              </svg>
            ),
          },
          {
            key: 'terms' as const,
            group: 'WEBSITE MANAGEMENT' as const,
            label: 'Policies & Terms',
            shortLabel: 'Policies',
            icon: (
              <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M9 11l3 3L22 4" />
                <path d="M21 12v7a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11" />
              </svg>
            ),
          },
        ]
      : []),
    {
      key: 'analytics',
      group: 'SYSTEM',
      label: 'Analytics',
      shortLabel: 'Analytics',
      icon: (
        <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M3 3v18h18" />
          <path d="m19 9-5 5-4-4-3 3" />
        </svg>
      ),
    },
    ...(isAdmin
      ? [
          {
            key: 'settings' as const,
            group: 'SYSTEM' as const,
            label: 'Settings',
            shortLabel: 'Settings',
            icon: (
              <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="3" />
                <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9c.26.6.82 1 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1Z" />
              </svg>
            ),
          },
          {
            key: 'team' as const,
            group: 'SYSTEM' as const,
            label: 'Team & Access',
            shortLabel: 'Team',
            badge: managers.length,
            icon: (
              <svg viewBox="0 0 24 24" className="w-[18px] h-[18px]" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
                <path d="m9 12 2 2 4-4" />
              </svg>
            ),
          },
        ]
      : []),
  ];

  const sidebarGroups: SidebarGroup[] = [
    'STORE MANAGEMENT',
    'CLINIC MANAGEMENT',
    'WEBSITE MANAGEMENT',
    'SYSTEM',
  ];

  const activeTabInfo = visibleTabs.find((t) => t.key === tab) || visibleTabs[0];
  const currentHr = new Date().getHours();
  const greetingPrefix =
    currentHr < 12 ? 'Good morning' : currentHr < 17 ? 'Good afternoon' : 'Good evening';
  const formattedToday = new Intl.DateTimeFormat('en-IN', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(new Date());

  const dateRangeLabel =
    dateRange === 'today'
      ? 'Today'
      : dateRange === '7d'
      ? 'Last 7 days'
      : dateRange === '30d'
      ? 'Last 30 days'
      : dateRange === '90d'
      ? 'This quarter'
      : 'This year';

  const cloudConnected = Boolean(
    firebaseUser && firebaseUser.emailVerified && isBootstrapAdminEmail(firebaseUser.email)
  );
  const cashfreeActive =
    orders.some((o) => o.paymentMethod === 'cashfree' && o.paymentStatus === 'paid') ||
    enquiries.some((e) => e.paymentStatus === 'paid');
  const whatsappDelivered =
    orders.some(
      (o) => o.notificationStatus?.whatsappSent || o.notificationStatus?.statusUpdate?.whatsappSent
    ) || enquiries.some((e) => e.notificationStatus?.whatsappSent);

  const pendingOrdersCount = orders.filter(
    (o) => o.status === 'Pending Payment' || o.status === 'Confirmed' || o.status === 'Preparing',
  ).length;
  const pendingEnquiriesCount = enquiries.filter((e) => e.status.includes('Pending')).length;
  const hasNotifications = pendingOrdersCount > 0 || pendingEnquiriesCount > 0;
  const staffInitials = (staffSession?.name || staffSession?.identifier || 'AA')
    .split(/\s+/)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const normalizedGlobalSearch = globalSearch.trim().toLowerCase();
  const visibleProducts = normalizedGlobalSearch
    ? products.filter(
        (p) =>
          p.name.toLowerCase().includes(normalizedGlobalSearch) ||
          p.category.toLowerCase().includes(normalizedGlobalSearch) ||
          p.packSize.toLowerCase().includes(normalizedGlobalSearch),
      )
    : products;
  const getOrderIstYmd = (iso: string) =>
    new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(iso));

  const getIstBounds = () => {
    const todayYmd = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
    const shiftYmd = (days: number) => {
      const d = new Date(`${todayYmd}T12:00:00+05:30`);
      d.setUTCDate(d.getUTCDate() + days);
      return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(d);
    };
    const [yr, mo] = todayYmd.split('-').map(Number);
    if (orderDateRange === 'today') return { from: todayYmd, to: todayYmd };
    if (orderDateRange === 'yesterday') {
      const y = shiftYmd(-1);
      return { from: y, to: y };
    }
    if (orderDateRange === 'last7') return { from: shiftYmd(-6), to: todayYmd };
    if (orderDateRange === 'last30') return { from: shiftYmd(-29), to: todayYmd };
    if (orderDateRange === 'thisMonth') {
      return { from: `${yr}-${String(mo).padStart(2, '0')}-01`, to: todayYmd };
    }
    if (orderDateRange === 'lastMonth') {
      const prevMo = mo === 1 ? 12 : mo - 1;
      const prevYr = mo === 1 ? yr - 1 : yr;
      const lastDay = new Date(Date.UTC(prevYr, prevMo, 0)).getUTCDate();
      return {
        from: `${prevYr}-${String(prevMo).padStart(2, '0')}-01`,
        to: `${prevYr}-${String(prevMo).padStart(2, '0')}-${String(lastDay).padStart(2, '0')}`,
      };
    }
    if (orderDateRange === 'custom') {
      return { from: orderDateFrom || '0000-01-01', to: orderDateTo || '9999-12-31' };
    }
    return null;
  };

  const activeOrderBounds = getIstBounds();
  const visibleOrders = orders.filter((o) => {
    if (activeOrderBounds) {
      const ymd = getOrderIstYmd(o.createdAt);
      if (ymd < activeOrderBounds.from || ymd > activeOrderBounds.to) return false;
    }
    if (!normalizedGlobalSearch) return true;
    return (
      o.reference.toLowerCase().includes(normalizedGlobalSearch) ||
      o.customer.fullName.toLowerCase().includes(normalizedGlobalSearch) ||
      o.customer.email.toLowerCase().includes(normalizedGlobalSearch) ||
      o.items.some((i) => i.name.toLowerCase().includes(normalizedGlobalSearch))
    );
  });

  return (
    <div className={`admin-shell isolate z-0 relative min-h-screen ${adminDark ? 'dark' : ''}`}>
      {/* Warm Cream Textile Canvas */}
      <div className="fixed inset-0 -z-20 sunrise-aurora-bg" aria-hidden="true" />

      {/* Mobile Slide-Over Sidebar Drawer */}
      {mobileSidebarOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-[#20182E]/55 backdrop-blur-xs"
            onClick={() => setMobileSidebarOpen(false)}
          />
          <aside className="relative z-10 w-[268px] max-w-[85vw] h-full textile-sidebar flex flex-col justify-between py-5 px-3.5 overflow-y-auto">
            <div className="space-y-4">
              <div className="flex items-center justify-between px-1">
                <button
                  type="button"
                  onClick={() => {
                    setTab('overview');
                    setMobileSidebarOpen(false);
                  }}
                  className="flex items-center gap-2.5 text-left"
                >
                  <img
                    src="/assets/atmiya/tm-hexagon-ivory.png"
                    alt="Atmiya Ayurveda Logo"
                    className="w-9 h-9 object-contain rounded-xl shrink-0"
                  />
                  <div>
                    <p className="font-display-admin text-sm font-bold text-[#FFFCF7]">
                      Atmiya Ayurveda
                    </p>
                    <p className="text-[11px] text-[#A89BB9]">Admin Console</p>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(false)}
                  aria-label="Close navigation"
                  className="w-8 h-8 rounded-xl inline-flex items-center justify-center text-[#CFC6DB] hover:bg-white/10"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <nav className="space-y-4">
                {sidebarGroups.map((groupName) => {
                  const groupItems = visibleTabs.filter((t) => t.group === groupName);
                  if (groupItems.length === 0) return null;
                  return (
                    <div key={groupName} className="space-y-1">
                      <p className="px-2.5 text-[10px] font-mono-admin uppercase tracking-[0.14em] text-[#8E81A2]">
                        {groupName}
                      </p>
                      {groupItems.map((item) => {
                        const active = tab === item.key;
                        return (
                          <button
                            key={item.key}
                            type="button"
                            onClick={() => {
                              setTab(item.key);
                              setMobileSidebarOpen(false);
                            }}
                            className={`w-full h-10 px-3 rounded-xl inline-flex items-center justify-between gap-2.5 text-left transition-colors ${
                              active
                                ? 'bg-white/14 text-[#FFFCF7]'
                                : 'text-[#BFB6CC] hover:text-[#FFFCF7] hover:bg-white/8'
                            }`}
                          >
                            <span className="inline-flex items-center gap-2.5 min-w-0">
                              <span className="shrink-0">{item.icon}</span>
                              <span className="text-[13px] font-medium truncate">{item.label}</span>
                            </span>
                            {item.badge !== undefined && (
                              <span className="text-[10px] font-mono-admin px-1.5 py-0.5 rounded-md bg-white/10 text-[#E7D3A1]">
                                {item.badge}
                              </span>
                            )}
                          </button>
                        );
                      })}
                    </div>
                  );
                })}
              </nav>
            </div>

            <div className="pt-4 border-t border-white/10 space-y-2">
              <button
                type="button"
                onClick={() => navigate('/')}
                className="w-full h-10 px-3 rounded-xl inline-flex items-center gap-2.5 text-[#BFB6CC] hover:text-[#FFFCF7] hover:bg-white/8 text-[13px]"
              >
                <ExternalLink className="w-4 h-4" />
                Open Storefront
              </button>
            </div>
          </aside>
        </div>
      )}

      <div className="max-w-[1520px] mx-auto p-3 sm:p-5 lg:p-6 flex gap-5 lg:gap-6 items-start">
        {/* 01. Fixed Dark Plum-Navy Vertical Sidebar (#20182E) */}
        <aside
          aria-label="Admin workspace navigation"
          className={`hidden lg:flex shrink-0 sticky top-5 h-[calc(100vh-2.5rem)] textile-sidebar rounded-[26px] flex-col justify-between py-4 px-3 z-30 transition-all duration-200 ${
            sidebarCollapsed ? 'w-[80px] items-center' : 'w-[252px]'
          }`}
        >
          <div className={`flex flex-col gap-4 w-full flex-1 min-h-0 ${sidebarCollapsed ? 'items-center' : ''}`}>
            <div
              className={`flex items-center w-full ${
                sidebarCollapsed ? 'flex-col gap-2.5' : 'justify-between gap-2 px-1'
              }`}
            >
              <button
                type="button"
                onClick={() => setTab('overview')}
                title="Atmiya Ayurveda Overview"
                aria-label="Atmiya Ayurveda Overview"
                className={`flex items-center gap-3 min-w-0 text-left group ${
                  sidebarCollapsed ? 'justify-center' : ''
                }`}
              >
                <img
                  src="/assets/atmiya/tm-hexagon-ivory.png"
                  alt="Atmiya Ayurveda Logo"
                  className="w-9 h-9 object-contain rounded-xl shrink-0 transition-transform group-hover:-translate-y-0.5"
                />
                {!sidebarCollapsed && (
                  <div className="min-w-0 leading-tight">
                    <p className="font-display-admin text-sm font-bold text-[#FFFCF7] truncate">
                      Atmiya Ayurveda
                    </p>
                    <p className="text-[11px] text-[#A89BB9] truncate">
                      Mumbai Clinic &amp; Store
                    </p>
                  </div>
                )}
              </button>

              <button
                type="button"
                onClick={() => setSidebarCollapsed((c) => !c)}
                title={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                aria-label={sidebarCollapsed ? 'Expand sidebar' : 'Collapse sidebar'}
                className="w-8 h-8 rounded-xl inline-flex items-center justify-center text-[#BFB6CC] hover:text-[#FFFCF7] hover:bg-white/10 transition-colors shrink-0"
              >
                {sidebarCollapsed ? (
                  <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect width="18" height="18" x="3" y="3" rx="2" />
                    <path d="M9 3v18M14 9l3 3-3 3" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                    <rect width="18" height="18" x="3" y="3" rx="2" />
                    <path d="M9 3v18M16 15l-3-3 3-3" />
                  </svg>
                )}
              </button>
            </div>

            <nav
              data-lenis-prevent
              className={`flex flex-col gap-3 w-full flex-1 min-h-0 overflow-y-auto pr-0.5 no-scrollbar my-1 ${
                sidebarCollapsed ? 'items-center' : ''
              }`}
            >
              {sidebarGroups.map((groupName) => {
                const groupItems = visibleTabs.filter((t) => t.group === groupName);
                if (groupItems.length === 0) return null;
                return (
                  <div key={groupName} className={`space-y-1 ${sidebarCollapsed ? 'flex flex-col items-center' : 'w-full'}`}>
                    {!sidebarCollapsed && (
                      <p className="px-2.5 pt-1 text-[10px] font-mono-admin uppercase tracking-[0.14em] text-[#8E81A2]">
                        {groupName}
                      </p>
                    )}
                    {groupItems.map((item) => {
                      const active = tab === item.key;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => setTab(item.key)}
                          title={item.label}
                          aria-label={item.label}
                          aria-current={active ? 'page' : undefined}
                          className={`rounded-xl inline-flex items-center shrink-0 transition-all ${
                            sidebarCollapsed
                              ? 'w-11 h-11 justify-center'
                              : 'w-full h-10 px-2.5 justify-between gap-2 text-left'
                          } ${
                            active
                              ? 'bg-white/14 text-[#FFFCF7] shadow-[inset_0_1px_0_rgba(255,255,255,0.12)]'
                              : 'text-[#BFB6CC] hover:text-[#FFFCF7] hover:bg-white/8'
                          }`}
                        >
                          <span className="inline-flex items-center gap-2.5 min-w-0">
                            <span className={`shrink-0 transition-transform ${active ? 'scale-105 text-[#E7D3A1]' : ''}`}>
                              {item.icon}
                            </span>
                            {!sidebarCollapsed && (
                              <span className="text-[13px] font-medium truncate whitespace-nowrap">
                                {item.label}
                              </span>
                            )}
                          </span>
                          {!sidebarCollapsed && item.badge !== undefined && (
                            <span
                              className={`text-[10px] font-mono-admin px-1.5 py-0.5 rounded-md ${
                                active
                                  ? 'bg-[#D7A52D] text-[#20182E] font-semibold'
                                  : 'bg-white/10 text-[#D6CFE0]'
                              }`}
                            >
                              {item.badge}
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                );
              })}
            </nav>
          </div>

          <div className={`flex flex-col gap-2 w-full pt-3 border-t border-white/10 ${sidebarCollapsed ? 'items-center' : ''}`}>
            <button
              type="button"
              onClick={() => navigate('/')}
              title="Open Storefront Website"
              aria-label="Open Storefront Website"
              className={`rounded-xl inline-flex items-center text-[#BFB6CC] hover:text-[#FFFCF7] hover:bg-white/8 transition-colors ${
                sidebarCollapsed ? 'w-11 h-11 justify-center' : 'w-full h-9 px-2.5 gap-2.5 text-left'
              }`}
            >
              <ExternalLink className="w-4 h-4 shrink-0" />
              {!sidebarCollapsed && (
                <span className="text-[13px] font-medium truncate whitespace-nowrap">Storefront</span>
              )}
            </button>

            <button
              type="button"
              onClick={async () => {
                await logoutStaff();
                showToast('Staff session locked.');
              }}
              title={`Lock session (${staffSession?.name || 'Admin'})`}
              aria-label="Lock staff session"
              className={`rounded-xl inline-flex items-center transition-all ${
                sidebarCollapsed
                  ? 'w-10 h-10 justify-center rounded-full bg-[#394C9A] text-[#FFFCF7] font-semibold text-xs border border-white/25'
                  : 'w-full px-2.5 py-2 gap-2.5 bg-white/8 hover:bg-white/14 text-left'
              }`}
            >
              {sidebarCollapsed ? (
                staffInitials
              ) : (
                <>
                  <span className="w-8 h-8 rounded-full bg-[#394C9A] text-[#FFFCF7] font-semibold text-xs flex items-center justify-center shrink-0">
                    {staffInitials}
                  </span>
                  <span className="min-w-0 flex-1 leading-tight">
                    <span className="block text-xs font-semibold text-[#FFFCF7] truncate">
                      {staffSession?.name || 'Admin'}
                    </span>
                    <span className="block text-[10px] text-[#A89BB9] truncate">
                      Lock session
                    </span>
                  </span>
                  <Lock className="w-3.5 h-3.5 text-[#A89BB9] shrink-0" />
                </>
              )}
            </button>
          </div>
        </aside>

        {/* Main Column */}
        <div className="flex-1 min-w-0 space-y-5">
          {/* 02. DASHBOARD HEADER */}
          <header className="space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div className="flex items-start gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setMobileSidebarOpen(true)}
                  aria-label="Open navigation menu"
                  className="lg:hidden mt-1 w-10 h-10 rounded-xl bg-[#20182E] text-[#FFFCF7] inline-flex items-center justify-center shrink-0"
                >
                  <svg viewBox="0 0 24 24" className="w-5 h-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
                    <path d="M4 7h16M4 12h16M4 17h16" />
                  </svg>
                </button>
                <div className="min-w-0">
                  <p className="text-xs font-medium text-[#6E657A]">{formattedToday}</p>
                  <h1 className="font-display-admin text-2xl sm:text-3xl font-bold text-[#20182E] tracking-tight truncate">
                    {tab === 'overview'
                      ? `${greetingPrefix}, ${staffSession?.name || 'Admin'}`
                      : activeTabInfo?.label || 'Overview'}
                  </h1>
                  <p className="text-xs text-[#6E657A] truncate mt-0.5">
                    Atmiya Ayurveda · Andheri West &amp; Malad West · {products.length} formulations · {orders.length} orders
                  </p>
                </div>
              </div>

              {/* Right Utilities: Search, Bell, Profile */}
              <div className="flex flex-wrap items-center gap-2.5">
                <label className="h-[40px] bg-[#FFFCF7] border border-[#E4DDD0] rounded-full px-3.5 flex items-center gap-2 w-44 sm:w-60 cursor-text shadow-xs">
                  <Search className="w-3.5 h-3.5 text-[#6E657A] shrink-0" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={globalSearch}
                    onChange={(e) => {
                      const val = e.target.value;
                      setGlobalSearch(val);
                      if (tab === 'customers') setCustomerSearch(val);
                    }}
                    placeholder="Search orders, items..."
                    aria-label="Search dashboard"
                    className="w-full bg-transparent text-xs text-[#20182E] placeholder-[#8E8499] focus:outline-none"
                  />
                  {globalSearch ? (
                    <button
                      type="button"
                      onClick={() => {
                        setGlobalSearch('');
                        if (tab === 'customers') setCustomerSearch('');
                      }}
                      aria-label="Clear search"
                      className="text-[#8E8499] hover:text-[#20182E]"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <kbd className="font-mono-admin text-[10px] px-1.5 py-0.5 rounded bg-[#F5EFE5] text-[#6E657A] hidden sm:inline shrink-0">
                      ⌘K
                    </kbd>
                  )}
                </label>

                <div className="relative">
                  <button
                    type="button"
                    onClick={() => {
                      setNotifMenuOpen((v) => !v);
                      setDateMenuOpen(false);
                    }}
                    aria-label="Notifications"
                    className="w-10 h-10 bg-[#FFFCF7] border border-[#E4DDD0] rounded-full inline-flex items-center justify-center text-[#20182E] hover:border-[#20182E] transition-colors relative"
                  >
                    <svg viewBox="0 0 24 24" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
                      <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
                    </svg>
                    {hasNotifications && (
                      <span className="absolute top-2 right-2.5 w-2 h-2 rounded-full bg-[#C85E4E] ring-2 ring-[#FFFCF7]" />
                    )}
                  </button>

                  {notifMenuOpen && (
                    <div className="absolute right-0 mt-2 w-72 bg-[#FFFCF7] border border-[#E4DDD0] rounded-2xl p-4 z-40 space-y-3 shadow-lg">
                      <div className="flex items-center justify-between">
                        <p className="font-display-admin text-sm font-semibold text-[#20182E]">
                          Clinic &amp; Store Alerts
                        </p>
                        <button
                          type="button"
                          onClick={() => setNotifMenuOpen(false)}
                          className="text-xs text-[#6E657A] hover:text-[#20182E]"
                        >
                          Close
                        </button>
                      </div>
                      <div className="space-y-2 text-xs">
                        {hasPerm('orders:view') && (
                          <button
                            type="button"
                            onClick={() => {
                              setTab('orders');
                              setNotifMenuOpen(false);
                            }}
                            className="w-full text-left p-2.5 rounded-xl bg-[#F8F3EA] hover:bg-[#EFE7D8] flex items-center justify-between transition-colors"
                          >
                            <span className="text-[#20182E] font-medium">Active orders in queue</span>
                            <span className="font-mono-admin font-semibold text-[#394C9A]">
                              {pendingOrdersCount}
                            </span>
                          </button>
                        )}
                        {hasPerm('enquiries:manage') && (
                          <button
                            type="button"
                            onClick={() => {
                              setTab('consultations');
                              setNotifMenuOpen(false);
                            }}
                            className="w-full text-left p-2.5 rounded-xl bg-[#F8F3EA] hover:bg-[#EFE7D8] flex items-center justify-between transition-colors"
                          >
                            <span className="text-[#20182E] font-medium">Pending consultations</span>
                            <span className="font-mono-admin font-semibold text-[#C85E4E]">
                              {pendingEnquiriesCount}
                            </span>
                          </button>
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="h-[40px] bg-[#FFFCF7] border border-[#E4DDD0] rounded-full pl-1.5 pr-2 inline-flex items-center gap-2">
                  <div className="w-7 h-7 rounded-full bg-[#20182E] text-[#FFFCF7] font-semibold text-[11px] flex items-center justify-center shrink-0">
                    {staffInitials}
                  </div>
                  <div className="hidden sm:block text-left leading-tight pr-1">
                    <p className="text-xs font-semibold text-[#20182E] truncate max-w-[110px]">
                      {staffSession?.name || 'Admin'}
                    </p>
                    <p className="text-[10px] text-[#6E657A]">{isAdmin ? 'Primary Admin' : 'Manager'}</p>
                  </div>
                  <button
                    type="button"
                    onClick={async () => {
                      await logoutStaff();
                      showToast('Staff session locked.');
                    }}
                    title="Lock session"
                    aria-label="Lock session"
                    className="w-7 h-7 rounded-full inline-flex items-center justify-center text-[#6E657A] hover:text-[#C85E4E] hover:bg-[#F5EFE5] transition-colors"
                  >
                    <Lock className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>

            {/* Header Row 2: Pill Date Range Selector + Quick Add Product */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-1.5">
                {(
                  [
                    ['today', 'Today'],
                    ['7d', 'Last 7 days'],
                    ['30d', 'Last 30 days'],
                    ['90d', 'This quarter'],
                    ['1y', 'This year'],
                  ] as const
                ).map(([k, lbl]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setDateRange(k)}
                    className={`px-3.5 py-1.5 rounded-full text-xs font-medium transition-colors ${
                      dateRange === k
                        ? 'bg-[#FFFCF7] text-[#20182E] border border-[#20182E] shadow-xs font-semibold'
                        : 'bg-[#FFFCF7]/65 text-[#544B61] border border-[#E4DDD0] hover:bg-[#FFFCF7]'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>

              {hasPerm('products:create') && (
                <button
                  type="button"
                  onClick={() => {
                    setTab('products');
                    setNewProductOpen(true);
                  }}
                  className="h-9 px-4 rounded-full bg-[#20182E] text-[#FFFCF7] text-xs font-semibold inline-flex items-center gap-1.5 hover:bg-[#2F2442] transition-colors shadow-sm"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Add product
                </button>
              )}
            </div>
          </header>

          {/* 03. DATABASE & INTEGRATIONS STATUS STRIP */}
          <div className="textile-status-strip rounded-2xl px-4 py-3 flex flex-col xl:flex-row xl:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs">
              <div className="inline-flex items-center gap-2 pr-2 border-r border-white/15">
                <span className="font-semibold text-[#FFFCF7]">Connections</span>
                <span className="text-[11px] font-mono-admin text-[#A89BB9]">
                  {cloudSyncedAt ? `Synced ${cloudSyncedAt}` : 'Live'}
                </span>
              </div>

              {[
                {
                  label: 'Cloudflare D1',
                  sub: cloudSyncError
                    ? 'Sync error'
                    : cloudConnected
                    ? `Cloud active`
                    : 'Local + standby',
                  tone: cloudSyncError ? 'red' : cloudConnected ? 'green' : 'amber',
                },
                {
                  label: 'Online store',
                  sub: settings?.showProductsOnWebsite !== false ? 'Live' : 'Coming Soon',
                  tone: settings?.showProductsOnWebsite !== false ? 'green' : 'amber',
                },
                {
                  label: 'Cashfree payments',
                  sub: cashfreeActive ? 'Verified' : 'Ready',
                  tone: cashfreeActive ? 'green' : 'amber',
                },
                {
                  label: 'Consultations',
                  sub: pendingEnquiriesCount > 0 ? `${pendingEnquiriesCount} pending` : 'Active',
                  tone: 'green',
                },
                {
                  label: 'Email',
                  sub: emailConfig?.configured ? 'Configured' : 'Pending',
                  tone: emailConfig?.configured ? 'green' : 'amber',
                },
                {
                  label: 'WhatsApp',
                  sub: whatsappDelivered ? 'Delivered' : 'Standby',
                  tone: whatsappDelivered ? 'green' : 'amber',
                },
              ].map((conn) => (
                <div key={conn.label} className="inline-flex items-center gap-2">
                  <span className="relative flex h-2 w-2">
                    <span
                      className={`animate-ping absolute inline-flex h-full w-full rounded-full opacity-60 ${
                        conn.tone === 'green'
                          ? 'bg-emerald-400'
                          : conn.tone === 'red'
                          ? 'bg-rose-400'
                          : 'bg-amber-400'
                      }`}
                    />
                    <span
                      className={`relative inline-flex rounded-full h-2 w-2 ${
                        conn.tone === 'green'
                          ? 'bg-emerald-400'
                          : conn.tone === 'red'
                          ? 'bg-rose-500'
                          : 'bg-amber-400'
                      }`}
                    />
                  </span>
                  <span className="text-[#FFFCF7] font-medium">{conn.label}</span>
                  <span className="text-[#A89BB9] text-[11px]">{conn.sub}</span>
                </div>
              ))}
            </div>

            {isAdmin && (
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                {cloudConnected ? (
                  <>
                    <button
                      type="button"
                      disabled={cloudSyncing}
                      onClick={() => runCloudSync(false)}
                      className="h-8 px-3 rounded-lg bg-white/12 hover:bg-white/20 text-[#FFFCF7] text-xs font-medium inline-flex items-center gap-1.5 disabled:opacity-50"
                    >
                      <RefreshCw className={`w-3 h-3 ${cloudSyncing ? 'animate-spin' : ''}`} />
                      {cloudSyncing ? 'Syncing...' : 'Sync Now'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleConnectGoogleCloud(true, true)}
                      className="h-8 px-3 rounded-lg border border-white/15 hover:bg-white/10 text-[#E6DEC9] text-xs font-medium"
                    >
                      Switch Account
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={() => handleConnectGoogleCloud(false, false)}
                    className="h-8 px-3 rounded-lg bg-[#D7A52D] text-[#20182E] text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Cloud className="w-3.5 h-3.5" />
                    Connect Cloud DB
                  </button>
                )}
              </div>
            )}
          </div>

          {cloudSyncError && (
            <p className="text-xs text-[#C85E4E] font-medium px-1">{cloudSyncError}</p>
          )}

          {/* OVERVIEW ANALYTICS DASHBOARD TAB */}
          {tab === 'overview' && (
            <AdminOverview
              orders={orders}
              products={products}
              enquiries={enquiries}
              settings={settings}
              customersCount={unifiedCustomers.length}
              dateRange={dateRange}
              searchQuery={globalSearch}
              canViewOrders={hasPerm('orders:view') || hasPerm('orders:status')}
              onNavigateTab={(targetTab) => setTab(targetTab)}
              onInspectProduct={(p) => {
                setTab('products');
                setEditingProduct(p);
              }}
            />
          )}

          {tab === 'fulfilment' && (
            <AdminFulfilmentView
              orders={orders}
              syncingShiprocket={fulfilmentSyncing}
              onSyncShiprocket={async () => {
                const targets = orders.filter(
                  (o) => o.shiprocket?.orderId && o.status !== 'Delivered' && o.status !== 'Cancelled'
                );
                if (targets.length === 0) {
                  showToast('No active Shiprocket orders to sync.');
                  return;
                }
                setFulfilmentSyncing(true);
                let syncedCount = 0;
                for (const o of targets) {
                  const resp = await fetch(`/api/admin/orders/${o.id}/shiprocket-sync`, {
                    method: 'POST',
                    credentials: 'same-origin',
                    headers: buildApiHeaders(adminToken),
                  }).catch(() => null);
                  if (resp?.ok) syncedCount += 1;
                }
                await loadDashboard();
                setFulfilmentSyncing(false);
                showToast(`Synced ${syncedCount} Shiprocket shipments.`);
              }}
              onOpenOrderModal={(o) => {
                setGlobalSearch(o.reference);
                setTab('orders');
              }}
              onLaunchShiprocket={(o) => {
                setShiprocketOrder(o);
                setSrWeightKg('0.5');
                setSrLengthCm('15');
                setSrBreadthCm('10');
                setSrHeightCm('8');
                setSrError('');
              }}
              onGoToOrders={() => setTab('orders')}
            />
          )}

          {tab === 'gallery' && (
            <AdminGalleryView
              products={products}
              onEditProduct={(p) => {
                setTab('products');
                setEditingProduct(p);
              }}
            />
          )}

          {tab === 'analytics' && (
            <AdminAnalyticsView
              orders={orders}
              products={products}
              enquiries={enquiries}
              settings={settings}
            />
          )}

        {/* PRODUCTS TAB */}
        {tab === 'products' && (
          <div className="space-y-6">
            {isAdmin && settings && (
              <div className="sunrise-glass rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-3 border border-white/25 dark:border-white/10">
                <div className="flex items-center justify-between gap-3 w-full">
                  <div className="space-y-0.5">
                    <span className="block text-sm font-semibold text-[#1c1512] dark:text-[#faf3ed]">
                      Show Products on Website
                    </span>
                    <span className="block text-xs text-[#5c5049] dark:text-[#d6c2b6]">
                      ON: products display on the website &amp; shop. OFF: Shop shows Coming Soon.
                    </span>
                  </div>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.showProductsOnWebsite !== false}
                    disabled={savingProductVisibility}
                    onClick={() => handleToggleShowProductsOnWebsite(settings.showProductsOnWebsite === false)}
                    className={`relative inline-flex items-center gap-2 shrink-0 h-8 w-20 rounded-full p-1 transition-colors cursor-pointer disabled:opacity-50 ${
                      settings.showProductsOnWebsite !== false
                        ? 'bg-emerald-600 text-white'
                        : 'bg-zinc-400 dark:bg-zinc-700 text-white'
                    }`}
                  >
                    <span
                      className={`inline-block w-6 h-6 rounded-full bg-white shadow transform transition-transform ${
                        settings.showProductsOnWebsite !== false ? 'translate-x-12' : 'translate-x-0'
                      }`}
                    />
                    <span
                      className={`absolute text-[10px] font-bold uppercase tracking-wider ${
                        settings.showProductsOnWebsite !== false ? 'left-2.5' : 'right-2.5'
                      }`}
                    >
                      {settings.showProductsOnWebsite !== false ? 'ON' : 'OFF'}
                    </span>
                  </button>
                </div>
                <span
                  className={`inline-flex items-center px-3 py-1 rounded-full text-[11px] font-semibold uppercase tracking-[0.08em] shrink-0 ${
                    settings.showProductsOnWebsite !== false
                      ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                      : 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30'
                  }`}
                >
                  {settings.showProductsOnWebsite !== false ? 'Products Live' : 'Coming Soon Active'}
                </span>
              </div>
            )}

            {hasPerm('products:edit') && (
              <div className="sunrise-glass rounded-2xl p-4 sm:p-5 border border-white/25 dark:border-white/10">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                  <div className="flex items-start justify-between gap-3 w-full">
                    <div className="space-y-0.5">
                      <span className="block text-sm font-semibold text-[#1c1512] dark:text-[#faf3ed]">
                        Make All Products Live
                      </span>
                      <span className="block text-xs text-[#5c5049] dark:text-[#d6c2b6]">
                        One-tap to publish every product on the website. Use the Live toggle on each
                        row below to hide just one.
                      </span>
                    </div>
                    <span
                      className={`inline-flex items-center px-3 py-1 rounded-full text-[11px] font-semibold uppercase tracking-[0.08em] shrink-0 ${
                        products.every((p) => p.published !== false)
                          ? 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30'
                          : 'bg-amber-500/15 text-amber-800 dark:text-amber-300 border border-amber-500/30'
                      }`}
                    >
                      {products.filter((p) => p.published !== false).length}/{products.length} Live
                    </span>
                  </div>
                  <button
                    type="button"
                    disabled={publishingAll}
                    onClick={() => handlePublishAllProducts()}
                    className="min-h-[44px] px-5 py-2 rounded-xl sunrise-btn-coral text-xs uppercase tracking-[0.1em] inline-flex items-center gap-2 shrink-0 disabled:opacity-50"
                  >
                    <Zap className="w-4 h-4" />
                    {publishingAll ? 'Publishing…' : 'Make All Live'}
                  </button>
                </div>
              </div>
            )}

            <div className="flex flex-wrap justify-between items-center gap-3">
              <p className="text-xs text-[#8a7768] dark:text-[#a89284]">
                {hasPerm('products:edit')
                  ? 'Quick-update INR prices and stock directly in the table, or click Edit for packaging photos and full product details.'
                  : 'View-only catalogue list.'}
              </p>
              {hasPerm('products:create') && (
                <button
                  type="button"
                  onClick={() => setNewProductOpen((v) => !v)}
                  className="min-h-[44px] px-4 py-2 rounded-xl sunrise-btn-coral text-xs tracking-[0.1em] uppercase inline-flex items-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  Add Product
                </button>
              )}
            </div>

            {newProductOpen && hasPerm('products:create') && (
              <form
                onSubmit={handleCreateProduct}
                className="sunrise-glass rounded-3xl border-2 border-[#394C9A]/45 p-6 space-y-4"
              >
                <div className="flex justify-between items-center">
                  <h2 className="font-display-admin text-2xl text-[#1c1512] dark:text-[#faf3ed]">
                    Add New Product
                  </h2>
                  <button
                    type="button"
                    onClick={() => setNewProductOpen(false)}
                    className="text-xs uppercase text-[#394C9A] dark:text-[#5B6EC4] underline"
                  >
                    Cancel
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <label className="block space-y-1">
                    <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">Name *</span>
                    <input
                      required
                      value={newProdName}
                      onChange={(e) => setNewProdName(e.target.value)}
                      placeholder="e.g., Acid Shanti"
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl sunrise-input"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">Verified Price (₹)</span>
                    <input
                      type="number"
                      min="0"
                      value={newProdPrice}
                      onChange={(e) => setNewProdPrice(e.target.value)}
                      placeholder="e.g., 275"
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl sunrise-input"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">Pack Size</span>
                    <input
                      value={newProdPack}
                      onChange={(e) => setNewProdPack(e.target.value)}
                      placeholder="e.g., 60 Tab"
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl sunrise-input"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">Category</span>
                    <select
                      value={newProdCategory}
                      onChange={(e) => setNewProdCategory(e.target.value as ProductCategory)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl sunrise-input"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">Stock Count</span>
                    <input
                      type="number"
                      min="0"
                      value={newProdStock}
                      onChange={(e) => setNewProdStock(e.target.value)}
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl sunrise-input"
                    />
                  </label>
                  <div className="flex items-center gap-3 flex-wrap">
                    {newProdImageUrl && (
                      <img
                        src={newProdImageUrl}
                        alt={newProdName || 'New product'}
                        className="w-12 h-12 object-contain sunrise-glass-soft rounded-xl p-1 shrink-0"
                      />
                    )}
                    <label className="min-h-[44px] px-4 py-2 rounded-xl sunrise-btn-soft text-xs uppercase tracking-[0.08em] inline-flex items-center gap-2 cursor-pointer">
                      <Upload className="w-4 h-4" />
                      {newProdImageUrl ? 'Replace Photo' : 'Upload Photo'}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="sr-only"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) {
                            handleImageUpload(file, (url) => {
                              setNewProdImageUrl(url);
                            });
                          }
                        }}
                      />
                    </label>
                    {newProdImageUrl && (
                      <button
                        type="button"
                        onClick={() => setNewProdImageUrl(null)}
                        className="text-xs text-red-700 dark:text-rose-400 underline"
                      >
                        Remove Photo
                      </button>
                    )}
                    <label className="inline-flex items-center gap-2 text-xs text-[#5c5049] dark:text-[#d6c2b6]">
                      <input
                        type="checkbox"
                        checked={newProdInStock}
                        onChange={(e) => setNewProdInStock(e.target.checked)}
                        className="accent-[#394C9A]"
                      />
                      In Stock
                    </label>
                    <label className="inline-flex items-center gap-2 text-xs text-[#5c5049] dark:text-[#d6c2b6]">
                      <input
                        type="checkbox"
                        checked={newProdPublished}
                        onChange={(e) => setNewProdPublished(e.target.checked)}
                        className="accent-emerald-600"
                      />
                      Live
                    </label>
                  </div>
                </div>

                <label className="block space-y-1">
                  <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">Approved Short Description</span>
                  <input
                    value={newProdShortDesc}
                    onChange={(e) => setNewProdShortDesc(e.target.value)}
                    placeholder="Digestive comfort formulation. Official label description..."
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl sunrise-input"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1">
                    <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">Official Ingredients</span>
                    <textarea
                      rows={2}
                      value={newProdIngredients}
                      onChange={(e) => setNewProdIngredients(e.target.value)}
                      placeholder="Ingredients from official label..."
                      className="w-full px-3 py-2 rounded-xl sunrise-input"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">Official Usage Instructions</span>
                    <textarea
                      rows={2}
                      value={newProdUsage}
                      onChange={(e) => setNewProdUsage(e.target.value)}
                      placeholder="Usage instructions from official label..."
                      className="w-full px-3 py-2 rounded-xl sunrise-input"
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={savingNewProduct}
                  className="min-h-[44px] px-6 py-2.5 rounded-xl sunrise-btn-coral text-xs uppercase tracking-[0.12em] disabled:opacity-60"
                >
                  {savingNewProduct ? 'Saving...' : 'Save Product'}
                </button>
              </form>
            )}

            {editingProduct && (
              <form
                onSubmit={handleSaveEditedProduct}
                className="sunrise-glass rounded-3xl border-2 border-[#394C9A]/45 p-6 space-y-4"
              >
                <div className="flex justify-between items-center">
                  <h2 className="font-display-admin text-2xl text-[#1c1512] dark:text-[#faf3ed]">
                    Edit: {editingProduct.name}
                  </h2>
                  <button
                    type="button"
                    onClick={() => setEditingProduct(null)}
                    className="text-xs uppercase text-[#394C9A] dark:text-[#5B6EC4] underline"
                  >
                    Cancel
                  </button>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                  <label className="block space-y-1">
                    <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">Name</span>
                    <input
                      value={editingProduct.name}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, name: e.target.value })
                      }
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl sunrise-input"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">Verified Price (₹)</span>
                    <input
                      type="number"
                      min="0"
                      value={editingProduct.price ?? ''}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          price: e.target.value === '' ? null : Number(e.target.value),
                        })
                      }
                      placeholder="[ADD PRICE]"
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl sunrise-input"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">Pack Size</span>
                    <input
                      value={editingProduct.packSize}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, packSize: e.target.value })
                      }
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl sunrise-input"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">Category</span>
                    <select
                      value={editingProduct.category}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          category: e.target.value as ProductCategory,
                        })
                      }
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl sunrise-input"
                    >
                      {CATEGORIES.map((c) => (
                        <option key={c}>{c}</option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">Stock Count</span>
                    <input
                      type="number"
                      min="0"
                      value={editingProduct.stockCount}
                      onChange={(e) =>
                        setEditingProduct({
                          ...editingProduct,
                          stockCount: Number(e.target.value),
                        })
                      }
                      className="w-full min-h-[44px] px-3 py-2 rounded-xl sunrise-input"
                    />
                  </label>
                  <div className="flex items-center gap-3 flex-wrap">
                    {editingProduct.imageUrl && (
                      <img
                        src={editingProduct.imageUrl}
                        alt={editingProduct.name}
                        className="w-12 h-12 object-contain sunrise-glass-soft rounded-xl p-1 shrink-0"
                      />
                    )}
                    <label className="min-h-[44px] px-4 py-2 rounded-xl sunrise-btn-soft text-xs uppercase tracking-[0.08em] inline-flex items-center gap-2 cursor-pointer">
                      <Upload className="w-4 h-4" />
                      {editingProduct.imageUrl ? 'Replace Photo' : 'Upload Photo'}
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        className="sr-only"
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          const targetId = editingProduct.id;
                          if (file) {
                            handleImageUpload(file, async (url) => {
                              setEditingProduct((prev) => (prev ? { ...prev, imageUrl: url } : null));
                              if (isAuthenticated) {
                                const resp = await fetch(`/api/admin/products/${targetId}`, {
                                  method: 'PUT',
                                  credentials: 'same-origin',
                                  headers: buildApiHeaders(adminToken, {
                                    'Content-Type': 'application/json',
                                  }),
                                  body: JSON.stringify({ imageUrl: url }),
                                });
                                const d = await resp.json().catch(() => ({}));
                                if (d.product) {
                                  setProducts((prev) =>
                                    prev.map((p) => (p.id === d.product.id ? d.product : p)),
                                  );
                                }
                                showToast('Product photograph saved to live website.');
                                void refreshCatalog();
                              }
                            });
                          }
                        }}
                      />
                    </label>
                    {editingProduct.imageUrl && (
                      <button
                        type="button"
                        onClick={() => setEditingProduct({ ...editingProduct, imageUrl: null })}
                        className="text-xs text-red-700 dark:text-rose-400 underline"
                      >
                        Remove Photo
                      </button>
                    )}
                    <label className="inline-flex items-center gap-2 text-xs text-[#5c5049] dark:text-[#d6c2b6]">
                      <input
                        type="checkbox"
                        checked={editingProduct.inStock}
                        onChange={(e) =>
                          setEditingProduct({ ...editingProduct, inStock: e.target.checked })
                        }
                        className="accent-[#394C9A]"
                      />
                      In Stock
                    </label>
                  </div>
                </div>

                <label className="block space-y-1">
                  <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">Approved Short Description</span>
                  <input
                    value={editingProduct.shortDescription}
                    onChange={(e) =>
                      setEditingProduct({ ...editingProduct, shortDescription: e.target.value })
                    }
                    className="w-full min-h-[44px] px-3 py-2 rounded-xl sunrise-input"
                  />
                </label>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <label className="block space-y-1">
                    <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">Official Ingredients</span>
                    <textarea
                      rows={2}
                      value={editingProduct.ingredients}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, ingredients: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl sunrise-input"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">Official Usage Instructions</span>
                    <textarea
                      rows={2}
                      value={editingProduct.usageInstructions}
                      onChange={(e) =>
                        setEditingProduct({ ...editingProduct, usageInstructions: e.target.value })
                      }
                      className="w-full px-3 py-2 rounded-xl sunrise-input"
                    />
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={savingEditedProduct}
                  className="min-h-[44px] px-6 py-2.5 rounded-xl sunrise-btn-coral text-xs uppercase tracking-[0.12em] disabled:opacity-60"
                >
                  {savingEditedProduct ? 'Saving...' : 'Save Product Changes'}
                </button>
              </form>
            )}

            <div className="sunrise-glass rounded-3xl overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-white/35 dark:border-white/10 text-xs uppercase tracking-[0.08em] text-[#8a7768] dark:text-[#a89284]">
                  <tr>
                    <th className="p-4">Photo</th>
                    <th className="p-4">Product</th>
                    <th className="p-4">Category</th>
                    <th className="p-4">Pack</th>
                    <th className="p-4">Price (₹)</th>
                    <th className="p-4">Stock Qty</th>
                    <th className="p-4">Status</th>
                    <th className="p-4">Live</th>
                    <th className="p-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-white/55 dark:divide-white/10">
                  {visibleProducts.map((p) => {
                    const draft = quickEdits[p.id] || {
                      price: p.price === null ? '' : String(p.price),
                      stockCount: String(p.stockCount ?? 0),
                      inStock: Boolean(p.inStock),
                    };
                    const dirty =
                      draft.price !== (p.price === null ? '' : String(p.price)) ||
                      draft.stockCount !== String(p.stockCount ?? 0) ||
                      draft.inStock !== Boolean(p.inStock);
                    return (
                      <tr key={p.id} className="hover:bg-white/25 dark:hover:bg-white/5 transition-colors">
                        <td className="p-4">
                          {p.imageUrl ? (
                            <img
                              src={p.imageUrl}
                              alt={p.name}
                              className="w-10 h-10 object-contain sunrise-glass-soft rounded-lg p-0.5"
                            />
                          ) : (
                            <span className="text-[11px] text-[#8a7768] dark:text-[#a89284]">Pending</span>
                          )}
                        </td>
                        <td className="p-4 font-medium text-[#1c1512] dark:text-[#faf3ed]">{p.name}</td>
                        <td className="p-4 text-xs text-[#8a7768] dark:text-[#a89284]">{p.category}</td>
                        <td className="p-4 text-xs text-[#5c5049] dark:text-[#d6c2b6]">{p.packSize}</td>
                        <td className="p-4 tabular-nums">
                          {hasPerm('products:edit') ? (
                            <input
                              type="number"
                              min="0"
                              aria-label={`${p.name} price`}
                              placeholder="[ADD PRICE]"
                              value={draft.price}
                              onChange={(e) =>
                                setQuickEdits((prev) => ({
                                  ...prev,
                                  [p.id]: { ...draft, price: e.target.value },
                                }))
                              }
                              className="w-24 min-h-[36px] px-2 py-1 rounded-lg sunrise-input text-xs tabular-nums"
                            />
                          ) : (
                            <span className="font-medium text-[#1c1512] dark:text-[#faf3ed]">
                              {p.price !== null ? `₹${p.price.toLocaleString('en-IN')}` : '[ADD PRICE]'}
                            </span>
                          )}
                        </td>
                        <td className="p-4 tabular-nums">
                          {hasPerm('products:edit') ? (
                            <input
                              type="number"
                              min="0"
                              aria-label={`${p.name} stock count`}
                              value={draft.stockCount}
                              onChange={(e) =>
                                setQuickEdits((prev) => ({
                                  ...prev,
                                  [p.id]: { ...draft, stockCount: e.target.value },
                                }))
                              }
                              className="w-20 min-h-[36px] px-2 py-1 rounded-lg sunrise-input text-xs tabular-nums"
                            />
                          ) : (
                            <span className="text-xs text-[#5c5049] dark:text-[#d6c2b6]">{p.stockCount}</span>
                          )}
                        </td>
                        <td className="p-4 text-xs text-[#5c5049] dark:text-[#d6c2b6]">
                          {hasPerm('products:edit') ? (
                            <label className="inline-flex items-center gap-1.5 cursor-pointer">
                              <input
                                type="checkbox"
                                checked={draft.inStock}
                                onChange={(e) =>
                                  setQuickEdits((prev) => ({
                                    ...prev,
                                    [p.id]: { ...draft, inStock: e.target.checked },
                                  }))
                                }
                                className="accent-[#394C9A]"
                              />
                              <span>{draft.inStock ? 'In Stock' : 'Out'}</span>
                            </label>
                          ) : p.inStock ? (
                            'In Stock'
                          ) : (
                            'Out of Stock'
                          )}
                        </td>
                        <td className="p-4 text-xs text-[#5c5049] dark:text-[#d6c2b6]">
                          {hasPerm('products:edit') ? (
                            <button
                              type="button"
                              role="switch"
                              aria-checked={p.published !== false}
                              aria-label={`Toggle ${p.name} live on website`}
                              disabled={savingLiveId === p.id}
                              onClick={() => handleToggleProductLive(p, p.published === false)}
                              className={`relative inline-flex items-center shrink-0 h-6 w-12 rounded-full p-0.5 transition-colors cursor-pointer disabled:opacity-50 ${
                                p.published !== false
                                  ? 'bg-emerald-600 text-white'
                                  : 'bg-zinc-400 dark:bg-zinc-700 text-white'
                              }`}
                            >
                              <span
                                className={`inline-block w-4 h-4 rounded-full bg-white shadow transform transition-transform ${
                                  p.published !== false ? 'translate-x-6' : 'translate-x-0'
                                }`}
                              />
                            </button>
                          ) : (
                            <span
                              className={
                                p.published !== false
                                  ? 'text-emerald-700 dark:text-emerald-300'
                                  : 'text-amber-700 dark:text-amber-300'
                              }
                            >
                              {p.published !== false ? 'Live' : 'Hidden'}
                            </span>
                          )}
                        </td>
                        <td className="p-4 text-right space-x-3 whitespace-nowrap">
                          {hasPerm('products:edit') && dirty && (
                            <button
                              type="button"
                              disabled={savingQuickId === p.id}
                              onClick={() => handleQuickSaveProduct(p)}
                              className="px-2.5 py-1 rounded-lg sunrise-btn-coral text-[11px] uppercase tracking-[0.08em]"
                            >
                              {savingQuickId === p.id ? 'Saving...' : 'Save'}
                            </button>
                          )}
                          {hasPerm('products:edit') && (
                            <button
                              type="button"
                              onClick={() => {
                                setEditingProduct(p);
                                window.scrollTo({ top: 180, behavior: 'smooth' });
                              }}
                              className="text-xs uppercase tracking-[0.08em] text-[#394C9A] dark:text-[#5B6EC4] underline"
                            >
                              Edit
                            </button>
                          )}
                          {hasPerm('products:delete') && (
                            <button
                              type="button"
                              onClick={() => handleDeleteProduct(p.id)}
                              aria-label={`Delete ${p.name}`}
                              className="text-xs text-red-700 dark:text-rose-400"
                            >
                              <Trash2 className="w-4 h-4 inline" />
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}

        {/* ORDERS TAB */}
        {tab === 'orders' && (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="relative flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setOrderRangeMenuOpen((prev) => !prev)}
                  className="min-h-[44px] px-4 py-2 rounded-xl sunrise-btn-soft text-xs font-medium inline-flex items-center gap-2.5"
                >
                  <Calendar className="w-4 h-4 text-[#394C9A]" />
                  <span>
                    {
                      (
                        {
                          all: 'All Time',
                          today: 'Today',
                          yesterday: 'Yesterday',
                          last7: 'Last 7 days',
                          last30: 'Last 30 days',
                          thisMonth: 'This Month',
                          lastMonth: 'Last Month',
                          custom: 'Custom',
                        } as const
                      )[orderDateRange]
                    }
                  </span>
                  <ChevronDown className="w-4 h-4 opacity-70" />
                </button>

                {orderRangeMenuOpen && (
                  <div className="absolute left-0 top-[calc(100%+6px)] z-40 w-52 rounded-2xl sunrise-glass bg-white/95 dark:bg-[#1a110e]/95 border border-black/10 dark:border-white/15 shadow-2xl p-1.5 space-y-0.5">
                    {(
                      [
                        ['all', 'All Time'],
                        ['today', 'Today'],
                        ['yesterday', 'Yesterday'],
                        ['last7', 'Last 7 days'],
                        ['last30', 'Last 30 days'],
                        ['thisMonth', 'This Month'],
                        ['lastMonth', 'Last Month'],
                        ['custom', 'Custom'],
                      ] as const
                    ).map(([key, label]) => (
                      <button
                        key={key}
                        type="button"
                        onClick={() => {
                          setOrderDateRange(key);
                          setOrderRangeMenuOpen(false);
                        }}
                        className={`w-full px-3 py-2 rounded-xl text-xs flex items-center justify-between text-left transition-colors ${
                          orderDateRange === key
                            ? 'bg-[#394C9A]/12 text-[#394C9A] font-semibold'
                            : 'text-[#1c1512] dark:text-[#faf3ed] hover:bg-black/5 dark:hover:bg-white/10'
                        }`}
                      >
                        <span>{label}</span>
                        {orderDateRange === key && <Check className="w-3.5 h-3.5 text-[#394C9A]" />}
                      </button>
                    ))}
                  </div>
                )}

                {orderDateRange === 'custom' && (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="date"
                      value={orderDateFrom}
                      onChange={(e) => setOrderDateFrom(e.target.value)}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl sunrise-input text-xs"
                      aria-label="From date"
                    />
                    <span className="text-xs text-[#8a7768]">to</span>
                    <input
                      type="date"
                      value={orderDateTo}
                      onChange={(e) => setOrderDateTo(e.target.value)}
                      className="min-h-[40px] px-3 py-1.5 rounded-xl sunrise-input text-xs"
                      aria-label="To date"
                    />
                  </div>
                )}
              </div>

              <div className="flex flex-wrap justify-end gap-2">
              {hasPerm('orders:status') && (
                <button
                  type="button"
                  onClick={() => {
                    const firstPriced = products.find((p) => typeof p.price === 'number' && p.price > 0);
                    setCoItems(firstPriced ? [{ productId: firstPriced.id, quantity: 1 }] : []);
                    setCoShippingCharge(String(settings?.shippingCharge ?? 0));
                    setCoDiscountAmount('0');
                    setCreateOrderError('');
                    setCreateOrderOpen(true);
                  }}
                  className="min-h-[44px] px-4 py-2 rounded-xl sunrise-btn-coral text-xs tracking-[0.1em] uppercase inline-flex items-center gap-2"
                >
                  <Plus className="w-4 h-4" />
                  Create New Order
                </button>
              )}
              <button
                type="button"
                onClick={async () => {
                  const targets = orders.filter(
                    (o) => o.shiprocket?.orderId && o.status !== 'Delivered' && o.status !== 'Cancelled',
                  );
                  if (targets.length === 0) {
                    showToast('No active Shiprocket orders to sync.');
                    return;
                  }
                  let updatedCount = 0;
                  let syncedCount = 0;
                  for (const o of targets) {
                    const resp = await fetch(`/api/admin/orders/${o.id}/shiprocket-sync`, {
                      method: 'POST',
                      credentials: 'same-origin',
                      headers: buildApiHeaders(adminToken),
                    }).catch(() => null);
                    if (!resp?.ok) continue;
                    const d = await resp.json().catch(() => ({}));
                    if (d.synced) syncedCount += 1;
                    if (d.statusChanged) updatedCount += 1;
                  }
                  await loadDashboard();
                  showToast(`Shiprocket synced ${syncedCount} of ${targets.length} orders. ${updatedCount} statuses changed.`);
                }}
                className="min-h-[44px] px-4 py-2 rounded-xl sunrise-btn-soft text-xs tracking-[0.1em] uppercase inline-flex items-center gap-2"
              >
                <RefreshCw className="w-4 h-4" />
                Sync All Shiprocket
              </button>
              <button
                type="button"
                onClick={handleExportCsv}
                className="min-h-[44px] px-4 py-2 rounded-xl sunrise-btn-soft text-xs tracking-[0.1em] uppercase inline-flex items-center gap-2"
              >
                <Download className="w-4 h-4" />
                Export Orders CSV
              </button>
              </div>
            </div>

            {visibleOrders.length === 0 ? (
              <div className="sunrise-glass rounded-3xl p-10 text-center text-sm text-[#5c5049] dark:text-[#d6c2b6]">
                {globalSearch ? 'No orders match your search.' : 'No customer orders recorded yet.'}
              </div>
            ) : (
              visibleOrders.map((o) => {
                const isLaunchedToShiprocket = Boolean(o.shiprocket?.orderId);
                const statusUpdate = o.notificationStatus?.statusUpdate ?? o.shiprocket?.statusNotification;
                return (
                <div
                  key={o.id}
                  className={`rounded-2xl p-5 flex flex-col sm:flex-row justify-between gap-4 transition-colors backdrop-blur-xl ${
                    isLaunchedToShiprocket
                      ? 'border-2 border-emerald-500 bg-emerald-600/25 dark:bg-emerald-900/75 shadow-[0_0_28px_-4px_rgba(16,185,129,0.55)]'
                      : 'sunrise-glass'
                  }`}
                >
                  <div className="space-y-1 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-semibold text-[#1c1512] dark:text-[#faf3ed] tabular-nums">{o.reference}</p>
                      {isLaunchedToShiprocket && (
                        <span className="inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[11px] font-semibold bg-emerald-600 text-white">
                          <CheckCircle2 className="w-3 h-3" />
                          Launched on Shiprocket
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#5c5049] dark:text-[#d6c2b6]">
                      {o.customer.fullName} · {o.customer.phone} · {o.customer.email}
                    </p>
                    <p className="text-xs text-[#8a7768] dark:text-[#a89284]">
                      Address: {o.customer.shippingAddress.houseNo}, {o.customer.shippingAddress.street}
                      {o.customer.shippingAddress.landmark ? `, ${o.customer.shippingAddress.landmark}` : ''},{' '}
                      {o.customer.shippingAddress.city}, {o.customer.shippingAddress.state} —{' '}
                      {o.customer.shippingAddress.pinCode}
                    </p>
                    {o.customer.orderNotes && (
                      <p className="text-xs italic text-[#5c5049] dark:text-[#d6c2b6]">Note: {o.customer.orderNotes}</p>
                    )}
                    <p className="text-xs text-[#8a7768] dark:text-[#a89284]">
                      {o.items.map((i) => `${i.name} × ${i.quantity}`).join(', ')} — Total: ₹
                      {o.totalAmount.toLocaleString('en-IN')} ({o.paymentMethod.toUpperCase()})
                    </p>
                    <p className="text-[11px] text-[#8a7768] dark:text-[#a89284]">
                      Clinic Email Notification:{' '}
                      {o.notificationStatus.businessEmail === 'sent'
                        ? 'Sent to atmiyaayurveda@gmail.com'
                        : 'Pending SMTP configuration in server secrets'}
                    </p>
                    {o.shiprocket?.orderId && (
                      <p className="text-[11px] text-emerald-700 dark:text-emerald-400 font-medium inline-flex items-center gap-2 flex-wrap">
                        <span>
                          Shiprocket Order #{o.shiprocket.orderId}
                          {o.shiprocket.shipmentId ? ` · Shipment #${o.shiprocket.shipmentId}` : ''}
                          {o.shiprocket.status ? ` (${o.shiprocket.status})` : ''}
                        </span>
                        <a
                          href={`https://app.shiprocket.in/seller/orders/details/${o.shiprocket.orderId}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="underline inline-flex items-center gap-1 text-[#394C9A] dark:text-[#5B6EC4]"
                        >
                          Open in Shiprocket <ExternalLink className="w-3 h-3" />
                        </a>
                      </p>
                    )}
                    {statusUpdate?.status === o.status && (
                      <p className="text-[11px] text-[#5c5049] dark:text-[#d6c2b6]">
                        Status update · Email {o.customer.email ? (statusUpdate.emailSent ? 'sent' : 'pending') : 'unavailable'}
                        {' · '}WhatsApp {o.customer.phone ? (statusUpdate.whatsappSent ? 'sent' : 'pending') : 'unavailable'}
                      </p>
                    )}
                  </div>
                  {hasPerm('orders:status') && (
                    <div className="flex flex-col sm:items-end gap-2 self-start">
                      <select
                        value={o.status}
                        onChange={(e) => void changeOrderStatus(o, e.target.value)}
                        className="min-h-[44px] px-3 py-2 rounded-xl sunrise-input text-xs"
                      >
                        {ORDER_STATUSES.map((s) => (
                          <option key={s}>{s}</option>
                        ))}
                      </select>
                      {o.shiprocket?.orderId ? (
                        <div className="flex flex-wrap items-center gap-2">
                          <button
                            type="button"
                            disabled
                            className="min-h-[38px] px-3.5 py-2 rounded-xl sunrise-btn-soft text-xs uppercase tracking-[0.08em] inline-flex items-center gap-1.5 opacity-75 cursor-not-allowed"
                          >
                            <CheckCircle2 className="w-3.5 h-3.5 text-emerald-600 dark:text-emerald-400" />
                            Shipped to Shiprocket
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const resp = await fetch(`/api/admin/orders/${o.id}/shiprocket-sync`, {
                                method: 'POST',
                                credentials: 'same-origin',
                                headers: buildApiHeaders(adminToken),
                              });
                              const d = await resp.json().catch(() => ({}));
                              await loadDashboard();
                              if (resp.ok && d.synced) {
                                showToast(
                                  d.statusChanged
                                    ? `Synced ${o.reference}: ${d.order?.status}.`
                                    : `Synced ${o.reference}: status is ${d.order?.status}.`,
                                );
                              } else {
                                showToast(d.error || 'No new Shiprocket update yet.');
                              }
                            }}
                            className="min-h-[38px] px-3 py-2 rounded-xl sunrise-btn-soft text-xs uppercase tracking-[0.08em] inline-flex items-center gap-1.5"
                          >
                            <RefreshCw className="w-3.5 h-3.5" />
                            Sync Status
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setShiprocketOrder(o);
                            setSrWeightKg('0.5');
                            setSrLengthCm('15');
                            setSrBreadthCm('10');
                            setSrHeightCm('8');
                            setSrError('');
                          }}
                          className="min-h-[38px] px-3.5 py-2 rounded-xl sunrise-btn-coral text-xs uppercase tracking-[0.08em] inline-flex items-center gap-1.5"
                        >
                          <Truck className="w-3.5 h-3.5" />
                          Launch Shiprocket
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={async () => {
                          const resp = await fetch(`/api/admin/orders/${o.id}/resend-email`, {
                            method: 'POST',
                            credentials: 'same-origin',
                            headers: buildApiHeaders(adminToken),
                          });
                          const d = await resp.json().catch(() => ({}));
                          if (isVerifiedAdminSignedIn() && d.order) {
                            await saveOrderToFirestore(d.order);
                          }
                          await loadDashboard();
                          if (resp.ok) {
                            showToast(`Order ${o.reference} emailed to atmiyaayurveda@gmail.com.`);
                          } else {
                            showToast(d.error || 'Could not send order email.');
                          }
                        }}
                        className="text-xs uppercase tracking-[0.08em] text-[#394C9A] dark:text-[#5B6EC4] underline"
                      >
                        Email Order to Clinic
                      </button>
                      {confirmDeleteOrderId === o.id ? (
                        <div className="flex items-center gap-2 pt-1">
                          <button
                            type="button"
                            disabled={deletingOrderId === o.id}
                            onClick={async () => {
                              setDeletingOrderId(o.id);
                              try {
                                const resp = await fetch(`/api/admin/orders/${o.id}`, {
                                  method: 'DELETE',
                                  credentials: 'same-origin',
                                  headers: buildApiHeaders(adminToken),
                                });
                                const d = await resp.json().catch(() => ({}));
                                if (!resp.ok) {
                                  showToast(d.error || 'Could not delete order.');
                                  return;
                                }
                                setConfirmDeleteOrderId(null);
                                await loadDashboard();
                                showToast(`Order ${o.reference} deleted.`);
                              } catch {
                                showToast('Network error while deleting order.');
                              } finally {
                                setDeletingOrderId(null);
                              }
                            }}
                            className="px-3 py-1.5 rounded-lg bg-red-600 hover:bg-red-700 text-white text-[11px] font-semibold uppercase tracking-wider disabled:opacity-50"
                          >
                            {deletingOrderId === o.id ? 'Deleting...' : 'Confirm Delete'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteOrderId(null)}
                            className="px-2.5 py-1.5 rounded-lg sunrise-btn-soft text-[11px] uppercase tracking-wider"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteOrderId(o.id)}
                          className="text-xs uppercase tracking-[0.08em] text-red-600 dark:text-rose-400 hover:underline inline-flex items-center gap-1 pt-1"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                          Delete Order
                        </button>
                      )}
                    </div>
                  )}
                </div>
                );
              })
            )}
          </div>
        )}

        {/* CUSTOMERS TAB */}
        {tab === 'customers' && (
          <div className="space-y-6">
            {/* Header, Search & Filter Controls */}
            <div className="sunrise-glass rounded-2xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
              <div className="relative flex-1 max-w-md">
                <Search className="w-4 h-4 text-[#8a7768] absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search by customer name, email, phone, city, or order ref..."
                  value={customerSearch}
                  onChange={(e) => setCustomerSearch(e.target.value)}
                  className="w-full min-h-[42px] pl-10 pr-4 py-2 rounded-xl sunrise-input text-xs"
                />
              </div>

              <div className="flex flex-wrap items-center gap-2 text-xs">
                {[
                  ['all', `All (${unifiedCustomers.length})`],
                  ['registered', `Registered (${unifiedCustomers.filter((c) => c.isRegistered).length})`],
                  ['with-orders', `With Orders (${unifiedCustomers.filter((c) => c.orders.length > 0).length})`],
                  ['with-enquiries', `With Enquiries (${unifiedCustomers.filter((c) => c.enquiries.length > 0).length})`],
                ].map(([val, label]) => (
                  <button
                    key={val}
                    type="button"
                    onClick={() => setCustomerFilter(val as typeof customerFilter)}
                    className={`min-h-[38px] px-3.5 py-1.5 rounded-xl text-xs uppercase tracking-wider transition-all ${
                      customerFilter === val ? 'sunrise-btn-coral' : 'sunrise-btn-soft'
                    }`}
                  >
                    {label}
                  </button>
                ))}
                <button
                  type="button"
                  onClick={handleExportCustomersCsv}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl sunrise-btn-soft text-xs uppercase tracking-wider inline-flex items-center gap-1.5"
                >
                  <Download className="w-3.5 h-3.5" />
                  Export CSV
                </button>
                <button
                  type="button"
                  onClick={() => setAddCustomerOpen((v) => !v)}
                  className="min-h-[38px] px-4 py-1.5 rounded-xl sunrise-btn-coral text-xs uppercase tracking-wider inline-flex items-center gap-1.5"
                >
                  <UserPlus className="w-3.5 h-3.5" />
                  Add Customer
                </button>
              </div>
            </div>

            {addCustomerOpen && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setAddingCustomer(true);
                  try {
                    const resp = await fetch('/api/admin/customers', {
                      method: 'POST',
                      credentials: 'same-origin',
                      headers: buildApiHeaders(adminToken, { 'Content-Type': 'application/json' }),
                      body: JSON.stringify({
                        name: newCustName,
                        email: newCustEmail,
                        phone: newCustPhone,
                        password: newCustPass || undefined,
                      }),
                    });
                    const d = await resp.json().catch(() => ({}));
                    if (!resp.ok) {
                      showToast(d.error || 'Could not create customer.');
                    } else {
                      if (isVerifiedAdminSignedIn() && d.customer) {
                        const snapRes = await fetch('/api/admin/sync-snapshot', {
                          credentials: 'same-origin',
                          headers: buildApiHeaders(adminToken),
                        });
                        const snapJson = await snapRes.json().catch(() => ({}));
                        const fullCust = Array.isArray(snapJson.users)
                          ? snapJson.users.find((u: { id: string }) => u.id === d.customer.id)
                          : null;
                        await saveCustomerToFirestore(fullCust || d.customer, 'admin_created');
                      }
                      setNewCustName('');
                      setNewCustEmail('');
                      setNewCustPhone('');
                      setNewCustPass('');
                      setAddCustomerOpen(false);
                      await loadDashboard();
                      showToast(`Customer "${d.customer?.name}" added and saved.`);
                    }
                  } finally {
                    setAddingCustomer(false);
                  }
                }}
                className="sunrise-glass rounded-2xl p-5 grid grid-cols-1 sm:grid-cols-5 gap-3"
              >
                <input
                  required
                  placeholder="Full Name *"
                  value={newCustName}
                  onChange={(e) => setNewCustName(e.target.value)}
                  className="min-h-[42px] px-3 py-2 rounded-xl sunrise-input text-xs"
                />
                <input
                  required
                  type="email"
                  placeholder="Email Address *"
                  value={newCustEmail}
                  onChange={(e) => setNewCustEmail(e.target.value)}
                  className="min-h-[42px] px-3 py-2 rounded-xl sunrise-input text-xs"
                />
                <input
                  placeholder="Phone (10 digits)"
                  value={newCustPhone}
                  onChange={(e) => setNewCustPhone(e.target.value)}
                  className="min-h-[42px] px-3 py-2 rounded-xl sunrise-input text-xs"
                />
                <input
                  type="password"
                  minLength={8}
                  placeholder="Password (optional, min 8)"
                  value={newCustPass}
                  onChange={(e) => setNewCustPass(e.target.value)}
                  className="min-h-[42px] px-3 py-2 rounded-xl sunrise-input text-xs"
                />
                <button
                  type="submit"
                  disabled={addingCustomer}
                  className="min-h-[42px] rounded-xl sunrise-btn-coral text-xs uppercase tracking-wider disabled:opacity-50"
                >
                  {addingCustomer ? 'Saving...' : 'Save Customer'}
                </button>
              </form>
            )}

            {/* Customers List / Table */}
            {filteredCustomers.length === 0 ? (
              <div className="sunrise-glass rounded-3xl p-12 text-center text-sm text-[#8a7768] dark:text-[#a89284] space-y-2">
                <Users className="w-8 h-8 text-[#8a7768] dark:text-[#a89284] mx-auto" />
                <p className="font-medium text-[#1c1512] dark:text-[#faf3ed]">No customers found matching your criteria.</p>
                <p className="text-xs text-[#8a7768] dark:text-[#a89284]">
                  {customerSearch ? 'Try a different search query or clear the filter.' : 'Customer records will appear here as users register or place orders.'}
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {filteredCustomers.map((cust) => {
                  const latestOrder = cust.orders[0];
                  const latestEnquiry = cust.enquiries[0];
                  return (
                    <div
                      key={cust.id}
                      className="sunrise-glass rounded-2xl p-5 hover:border-[#394C9A]/45 transition-all flex flex-col justify-between space-y-4 shadow-xs"
                    >
                      <div className="space-y-3">
                        {/* Top row: Avatar & Account status */}
                        <div className="flex items-start justify-between gap-3">
                          <div className="flex items-center gap-3">
                            <div className="w-11 h-11 rounded-2xl bg-[#394C9A] text-white font-display-admin text-lg font-semibold flex items-center justify-center shadow-xs shrink-0">
                              {cust.name.slice(0, 2).toUpperCase() || 'CU'}
                            </div>
                            <div className="min-w-0">
                              <h3 className="font-semibold text-sm text-[#1c1512] dark:text-[#faf3ed] truncate">{cust.name}</h3>
                              <span
                                className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-semibold tracking-wider uppercase ${
                                  cust.isRegistered
                                    ? 'bg-emerald-100 text-emerald-800 border border-emerald-300 dark:bg-emerald-400/18 dark:text-emerald-300 dark:border-emerald-400/30'
                                    : 'bg-white/70 text-[#5c5049] border border-white/60 dark:bg-white/10 dark:text-[#d6c2b6] dark:border-white/15'
                                }`}
                              >
                                {cust.isRegistered ? 'Registered' : 'Guest Buyer'}
                              </span>
                            </div>
                          </div>
                        </div>

                        {/* Contact details */}
                        <div className="space-y-1 text-xs text-[#8a7768] dark:text-[#a89284]">
                          <p className="flex items-center gap-2 truncate">
                            <Mail className="w-3.5 h-3.5 text-[#8a7768] dark:text-[#a89284] shrink-0" />
                            <span className="truncate">{cust.email}</span>
                          </p>
                          {cust.phone && (
                            <p className="flex items-center gap-2">
                              <Phone className="w-3.5 h-3.5 text-[#8a7768] dark:text-[#a89284] shrink-0" />
                              <span>{cust.phone}</span>
                            </p>
                          )}
                          {cust.addresses[0] && (
                            <p className="flex items-center gap-2 truncate text-[11px] text-[#8a7768] dark:text-[#a89284]">
                              <MapPin className="w-3.5 h-3.5 text-[#8a7768] dark:text-[#a89284] shrink-0" />
                              <span className="truncate">
                                {cust.addresses[0].city}, {cust.addresses[0].state}
                              </span>
                            </p>
                          )}
                        </div>

                        {/* Stats summary strip */}
                        <div className="grid grid-cols-2 gap-2 pt-2 border-t border-white/35 dark:border-white/10 text-xs">
                          <div className="p-2.5 rounded-xl bg-white/75 dark:bg-white/6 border border-white/35 dark:border-white/10">
                            <p className="text-[10px] uppercase tracking-wider text-[#8a7768] dark:text-[#a89284] font-medium">Orders</p>
                            <p className="font-semibold text-[#1c1512] dark:text-[#faf3ed] mt-0.5">
                              {cust.orders.length} order(s)
                            </p>
                            <p className="text-[10px] text-emerald-700 dark:text-emerald-300 font-medium">
                              ₹{cust.totalSpent.toLocaleString('en-IN')}
                            </p>
                          </div>
                          <div className="p-2.5 rounded-xl bg-white/75 dark:bg-white/6 border border-white/35 dark:border-white/10">
                            <p className="text-[10px] uppercase tracking-wider text-[#8a7768] dark:text-[#a89284] font-medium">Consultations</p>
                            <p className="font-semibold text-[#1c1512] dark:text-[#faf3ed] mt-0.5">
                              {cust.enquiries.length} enquiry
                            </p>
                            <p className="text-[10px] text-[#394C9A] dark:text-[#5B6EC4] font-medium">
                              {latestEnquiry ? latestEnquiry.status.split(' ')[0] : 'None'}
                            </p>
                          </div>
                        </div>

                        {latestOrder && (
                          <div className="text-[11px] text-[#5c5049] dark:text-[#d6c2b6] bg-white/45 dark:bg-white/5 p-2 rounded-lg border border-white/45 dark:border-white/10 flex items-center justify-between">
                            <span className="truncate">Latest: <strong className="text-[#1c1512] dark:text-[#faf3ed]">{latestOrder.reference}</strong></span>
                            <span className="px-2 py-0.5 bg-[#394C9A]/14 text-[#2C3B7A] dark:bg-[#394C9A]/20 dark:text-[#5B6EC4] rounded-full font-semibold text-[10px]">{latestOrder.status}</span>
                          </div>
                        )}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          setSelectedCustomerId(cust.id);
                          setCustomerModalTab(cust.orders.length > 0 ? 'orders' : cust.enquiries.length > 0 ? 'consultations' : 'profile');
                        }}
                        className="w-full min-h-[40px] px-4 py-2 rounded-xl sunrise-btn-coral text-xs uppercase tracking-wider font-medium flex items-center justify-center gap-1.5"
                      >
                        <Eye className="w-3.5 h-3.5" />
                        View Customer &amp; History
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* CUSTOMER DETAIL MODAL */}
        {activeCustomer && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#1c1512]/40 dark:bg-black/65 backdrop-blur-md">
            <div className="relative w-full max-w-4xl max-h-[92vh] sunrise-glass bg-white/92 dark:bg-[#1a110e]/95 backdrop-blur-2xl rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-white/80 dark:border-white/15">
              {/* Header */}
              <div className="p-5 sm:p-6 border-b border-white/65 dark:border-white/10 flex items-start justify-between gap-4 bg-white/55 dark:bg-white/4">
                <div className="flex items-center gap-3 sm:gap-4">
                  <div className="w-12 h-12 sm:w-14 sm:h-14 rounded-2xl bg-[#394C9A] text-white flex items-center justify-center font-display-admin text-xl sm:text-2xl font-semibold shadow-md shrink-0">
                    {activeCustomer.name.slice(0, 2).toUpperCase() || 'CU'}
                  </div>
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <h2 className="font-display-admin text-2xl font-semibold text-[#1c1512] dark:text-[#faf3ed] truncate">
                        {activeCustomer.name}
                      </h2>
                      <span
                        className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider ${
                          activeCustomer.isRegistered
                            ? 'bg-emerald-100 text-emerald-800 border border-emerald-300 dark:bg-emerald-400/18 dark:text-emerald-300 dark:border-emerald-400/30'
                            : 'bg-white/70 text-[#5c5049] border border-white/60 dark:bg-white/10 dark:text-[#d6c2b6] dark:border-white/15'
                        }`}
                      >
                        {activeCustomer.isRegistered ? 'Registered Account' : 'Guest Buyer'}
                      </span>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 sm:gap-4 text-xs text-[#8a7768] dark:text-[#a89284] mt-1">
                      <a
                        href={`mailto:${activeCustomer.email}`}
                        className="inline-flex items-center gap-1.5 hover:text-[#394C9A] dark:hover:text-[#5B6EC4] underline"
                      >
                        <Mail className="w-3.5 h-3.5" />
                        {activeCustomer.email}
                      </a>
                      {activeCustomer.phone && (
                        <a
                          href={`tel:${activeCustomer.phone}`}
                          className="inline-flex items-center gap-1.5 hover:text-[#394C9A] dark:hover:text-[#5B6EC4] underline"
                        >
                          <Phone className="w-3.5 h-3.5" />
                          {activeCustomer.phone}
                        </a>
                      )}
                      {activeCustomer.createdAt && (
                        <span className="inline-flex items-center gap-1 text-[#8a7768] dark:text-[#a89284]">
                          <Calendar className="w-3.5 h-3.5" />
                          Member since:{' '}
                          {new Date(activeCustomer.createdAt).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setSelectedCustomerId(null)}
                  className="p-2 rounded-xl text-[#8a7768] dark:text-[#a89284] hover:text-[#1c1512] dark:hover:text-[#faf3ed] hover:bg-white/60 dark:hover:bg-white/10 transition-colors"
                  aria-label="Close modal"
                >
                  <X className="w-5 h-5" />
                </button>
              </div>

              {/* KPI Strip */}
              <div className="grid grid-cols-3 gap-3 p-4 sm:p-5 bg-white/45 dark:bg-white/4 border-b border-white/30 dark:border-white/10 text-xs">
                <div className="p-3 rounded-xl bg-white/90 dark:bg-white/6 border border-white/40 dark:border-white/10 shadow-xs">
                  <p className="text-[10px] uppercase tracking-wider text-[#8a7768] dark:text-[#a89284] font-medium">Orders Placed</p>
                  <p className="text-xl font-semibold text-[#1c1512] dark:text-[#faf3ed] mt-0.5 tabular-nums">
                    {activeCustomer.orders.length}
                  </p>
                  <p className="text-[11px] text-emerald-700 dark:text-emerald-300 font-medium mt-0.5">
                    ₹{activeCustomer.totalSpent.toLocaleString('en-IN')} total spent
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-white/90 dark:bg-white/6 border border-white/40 dark:border-white/10 shadow-xs">
                  <p className="text-[10px] uppercase tracking-wider text-[#8a7768] dark:text-[#a89284] font-medium">Consultations</p>
                  <p className="text-xl font-semibold text-[#1c1512] dark:text-[#faf3ed] mt-0.5 tabular-nums">
                    {activeCustomer.enquiries.length}
                  </p>
                  <p className="text-[11px] text-[#394C9A] dark:text-[#5B6EC4] font-medium mt-0.5">
                    {activeCustomer.enquiries.filter((e) => e.status.includes('Pending')).length} pending review
                  </p>
                </div>
                <div className="p-3 rounded-xl bg-white/90 dark:bg-white/6 border border-white/40 dark:border-white/10 shadow-xs">
                  <p className="text-[10px] uppercase tracking-wider text-[#8a7768] dark:text-[#a89284] font-medium">Delivery Addresses</p>
                  <p className="text-xl font-semibold text-[#1c1512] dark:text-[#faf3ed] mt-0.5 tabular-nums">
                    {activeCustomer.addresses.length}
                  </p>
                  <p className="text-[11px] text-[#8a7768] dark:text-[#a89284] mt-0.5">Locations recorded</p>
                </div>
              </div>

              {/* Navigation Tabs */}
              <div className="flex border-b border-white/35 dark:border-white/10 px-5 sm:px-6 gap-4 sm:gap-6 text-xs uppercase tracking-wider font-semibold bg-white dark:bg-[#1f1411]">
                <button
                  type="button"
                  onClick={() => setCustomerModalTab('orders')}
                  className={`py-3.5 border-b-2 transition-all inline-flex items-center gap-1.5 ${
                    customerModalTab === 'orders'
                      ? 'border-[#394C9A] text-[#394C9A] dark:text-[#5B6EC4]'
                      : 'border-transparent text-[#8a7768] dark:text-[#a89284] hover:text-[#1c1512] dark:hover:text-[#faf3ed]'
                  }`}
                >
                  <ShoppingBag className="w-3.5 h-3.5" />
                  Orders ({activeCustomer.orders.length})
                </button>
                <button
                  type="button"
                  onClick={() => setCustomerModalTab('consultations')}
                  className={`py-3.5 border-b-2 transition-all inline-flex items-center gap-1.5 ${
                    customerModalTab === 'consultations'
                      ? 'border-[#394C9A] text-[#394C9A] dark:text-[#5B6EC4]'
                      : 'border-transparent text-[#8a7768] dark:text-[#a89284] hover:text-[#1c1512] dark:hover:text-[#faf3ed]'
                  }`}
                >
                  <Stethoscope className="w-3.5 h-3.5" />
                  Consultation Enquiries ({activeCustomer.enquiries.length})
                </button>
                <button
                  type="button"
                  onClick={() => setCustomerModalTab('profile')}
                  className={`py-3.5 border-b-2 transition-all inline-flex items-center gap-1.5 ${
                    customerModalTab === 'profile'
                      ? 'border-[#394C9A] text-[#394C9A] dark:text-[#5B6EC4]'
                      : 'border-transparent text-[#8a7768] dark:text-[#a89284] hover:text-[#1c1512] dark:hover:text-[#faf3ed]'
                  }`}
                >
                  <User className="w-3.5 h-3.5" />
                  Addresses &amp; Contact ({activeCustomer.addresses.length})
                </button>
              </div>

              {/* Tab Content Panel */}
              <div className="flex-1 overflow-y-auto p-5 sm:p-6 space-y-4 max-h-[50vh]">
                {/* 1. ORDERS LIST */}
                {customerModalTab === 'orders' && (
                  <div className="space-y-4">
                    {activeCustomer.orders.length === 0 ? (
                      <div className="p-8 text-center text-sm text-[#8a7768] dark:text-[#a89284] bg-white/55 dark:bg-white/5 rounded-2xl border border-dashed border-white/50 dark:border-white/15">
                        No orders recorded for this customer yet.
                      </div>
                    ) : (
                      activeCustomer.orders.map((o) => (
                        <div
                          key={o.id}
                          className="p-5 rounded-2xl bg-white dark:bg-white/6 border border-white/40 dark:border-white/10 shadow-xs space-y-3"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/25 dark:border-white/10 pb-3">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="font-semibold text-[#1c1512] dark:text-[#faf3ed] tabular-nums text-sm">
                                {o.reference}
                              </span>
                              <span className="text-xs text-[#8a7768] dark:text-[#a89284]">
                                ·{' '}
                                {new Date(o.createdAt).toLocaleString('en-IN', {
                                  day: 'numeric',
                                  month: 'short',
                                  year: 'numeric',
                                  hour: '2-digit',
                                  minute: '2-digit',
                                })}
                              </span>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                                  o.paymentStatus === 'paid'
                                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-400/18 dark:text-emerald-300'
                                    : o.paymentStatus === 'cod_pending'
                                    ? 'bg-amber-100 text-amber-800 dark:bg-amber-400/20 dark:text-amber-300'
                                    : 'bg-red-100 text-red-800 dark:bg-rose-400/20 dark:text-rose-300'
                                }`}
                              >
                                {o.paymentMethod.toUpperCase()} · {o.paymentStatus}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase ${
                                  o.status === 'Delivered'
                                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-400/18 dark:text-emerald-300'
                                    : o.status === 'Cancelled'
                                    ? 'bg-red-100 text-red-800 dark:bg-rose-400/20 dark:text-rose-300'
                                    : 'bg-[#D7A52D]/16 text-[#b45309] dark:bg-[#D7A52D]/20 dark:text-[#fbbf24]'
                                }`}
                              >
                                {o.status}
                              </span>
                            </div>
                          </div>

                          {/* Items Breakdown */}
                          <div className="space-y-1.5 text-xs text-[#5c5049] dark:text-[#d6c2b6]">
                            {o.items.map((item, idx) => (
                              <div
                                key={idx}
                                className="flex justify-between items-center py-1 border-b border-white/20 dark:border-white/10 last:border-b-0"
                              >
                                <span>
                                  {item.name} ({item.packSize}) × <strong>{item.quantity}</strong>
                                </span>
                                <span className="font-medium tabular-nums">
                                  ₹{item.lineTotal.toLocaleString('en-IN')}
                                </span>
                              </div>
                            ))}
                          </div>

                          {/* Order Totals & Address */}
                          <div className="flex flex-col sm:flex-row justify-between items-start sm:items-end gap-3 pt-2 border-t border-white/25 dark:border-white/10 text-xs">
                            <div className="text-[#8a7768] dark:text-[#a89284] space-y-0.5">
                              <p className="font-medium text-[#5c5049] dark:text-[#d6c2b6]">Shipping Address:</p>
                              <p>
                                {o.customer.shippingAddress.houseNo}, {o.customer.shippingAddress.street},{' '}
                                {o.customer.shippingAddress.city}, {o.customer.shippingAddress.state} -{' '}
                                {o.customer.shippingAddress.pinCode}
                              </p>
                            </div>
                            <div className="text-right shrink-0">
                              <span className="text-xs text-[#8a7768] dark:text-[#a89284]">Order Total: </span>
                              <span className="text-base font-semibold text-[#1c1512] dark:text-[#faf3ed] tabular-nums">
                                ₹{o.totalAmount.toLocaleString('en-IN')}
                              </span>
                            </div>
                          </div>

                          {/* Actions */}
                          {hasPerm('orders:status') && (
                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-white/25 dark:border-white/10">
                              <div className="flex items-center gap-2">
                                <span className="text-[11px] text-[#8a7768] dark:text-[#a89284]">Update Status:</span>
                                <select
                                  value={o.status}
                                  onChange={(e) => void changeOrderStatus(o, e.target.value)}
                                  className="min-h-[34px] px-2.5 py-1 rounded-lg sunrise-input text-xs"
                                >
                                  {ORDER_STATUSES.map((s) => (
                                    <option key={s}>{s}</option>
                                  ))}
                                </select>
                              </div>
                              <button
                                type="button"
                                onClick={async () => {
                                  const resp = await fetch(`/api/admin/orders/${o.id}/resend-email`, {
                                    method: 'POST',
                                    credentials: 'same-origin',
                                    headers: buildApiHeaders(adminToken),
                                  });
                                  const d = await resp.json().catch(() => ({}));
                                  if (isVerifiedAdminSignedIn() && d.order) {
                                    await saveOrderToFirestore(d.order);
                                  }
                                  await loadDashboard();
                                  if (resp.ok) {
                                    showToast(`Order ${o.reference} details emailed to clinic.`);
                                  } else {
                                    showToast(d.error || 'Failed to email order.');
                                  }
                                }}
                                className="text-xs text-[#394C9A] dark:text-[#5B6EC4] hover:text-[#1c1512] dark:hover:text-[#faf3ed] underline font-medium"
                              >
                                Email Order Details
                              </button>
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}

                {/* 2. CONSULTATIONS LIST */}
                {customerModalTab === 'consultations' && (
                  <div className="space-y-4">
                    {activeCustomer.enquiries.length === 0 ? (
                      <div className="p-8 text-center text-sm text-[#8a7768] dark:text-[#a89284] bg-white/55 dark:bg-white/5 rounded-2xl border border-dashed border-white/50 dark:border-white/15">
                        No consultation enquiries submitted by this customer.
                      </div>
                    ) : (
                      activeCustomer.enquiries.map((enq) => (
                        <div
                          key={enq.id}
                          className="p-5 rounded-2xl bg-white dark:bg-white/6 border border-white/40 dark:border-white/10 shadow-xs space-y-3"
                        >
                          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/25 dark:border-white/10 pb-3">
                            <div>
                              <span className="font-semibold text-[#1c1512] dark:text-[#faf3ed] text-sm">
                                {enq.consultationType}
                              </span>
                              <span className="text-xs text-[#8a7768] dark:text-[#a89284] ml-2">
                                ({enq.reference}) · {enq.city}
                              </span>
                            </div>
                            <span
                              className={`px-2.5 py-0.5 rounded-full text-[10px] font-semibold ${
                                enq.status.includes('Completed')
                                  ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-400/18 dark:text-emerald-300'
                                  : enq.status.includes('Scheduled')
                                  ? 'bg-[#394C9A]/14 text-[#2C3B7A] dark:bg-[#394C9A]/20 dark:text-[#5B6EC4]'
                                  : 'bg-amber-100 text-amber-800 dark:bg-amber-400/20 dark:text-amber-300'
                              }`}
                            >
                              {enq.status}
                            </span>
                          </div>

                          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-[#8a7768] dark:text-[#a89284]">
                            {enq.doctorName && (
                              <p>
                                <strong>Doctor:</strong> {enq.doctorName}
                              </p>
                            )}
                            <p>
                              <strong>Appointment Date:</strong> {enq.preferredDate || 'Flexible'}
                              {enq.timeSlot ? ` · ${enq.timeSlot}` : ''}
                            </p>
                            {typeof enq.feeAmount === 'number' && (
                              <p>
                                <strong>Fee &amp; Payment:</strong> ₹{enq.feeAmount.toLocaleString('en-IN')} ({enq.paymentStatus || 'pending'})
                              </p>
                            )}
                            <p>
                              <strong>Submitted On:</strong>{' '}
                              {new Date(enq.createdAt).toLocaleDateString('en-IN', {
                                day: 'numeric',
                                month: 'short',
                                year: 'numeric',
                              })}
                            </p>
                          </div>

                          {enq.message && (
                            <div className="p-3 rounded-xl bg-white/60 dark:bg-white/5 border border-white/40 dark:border-white/10 text-xs text-[#5c5049] dark:text-[#d6c2b6] space-y-1">
                              <p className="font-semibold text-[#1c1512] dark:text-[#faf3ed] text-[11px] uppercase tracking-wider">
                                Patient Health Concern:
                              </p>
                              <p className="italic leading-relaxed">"{enq.message}"</p>
                            </div>
                          )}

                          {hasPerm('enquiries:manage') && (
                            <div className="flex items-center justify-between pt-2 border-t border-white/25 dark:border-white/10">
                              <span className="text-xs text-[#8a7768] dark:text-[#a89284]">Update Clinic Status:</span>
                              <select
                                value={enq.status}
                                onChange={async (e) => {
                                  const nextSt = e.target.value;
                                  const oldLockId = buildLockDocId(
                                    enq.doctorId,
                                    enq.preferredDate,
                                    enq.timeSlot,
                                  );
                                  const resp = await fetch(`/api/admin/enquiries/${enq.id}`, {
                                    method: 'PUT',
                                    credentials: 'same-origin',
                                    headers: buildApiHeaders(adminToken, {
                                      'Content-Type': 'application/json',
                                    }),
                                    body: JSON.stringify({ status: nextSt }),
                                  });
                                  const d = await resp.json().catch(() => ({}));
                                  if (!resp.ok) {
                                    showToast(d.error || 'Could not update consultation status.');
                                    return;
                                  }
                                  if (isVerifiedAdminSignedIn()) {
                                    if (d.enquiry) await saveConsultationToFirestore(d.enquiry);
                                    if (
                                      nextSt === 'Cancelled' ||
                                      nextSt === 'Closed' ||
                                      nextSt === 'Payment Failed'
                                    ) {
                                      if (oldLockId) {
                                        await deleteSlotLockFromFirestore(oldLockId).catch(() => {});
                                      }
                                    } else if (d.slotLock) {
                                      await saveSlotLockToFirestore(d.slotLock);
                                    }
                                  }
                                  await loadDashboard();
                                  showToast('Consultation status updated.');
                                }}
                                className="min-h-[34px] px-2.5 py-1 rounded-lg sunrise-input text-xs"
                              >
                                <option>Pending Payment</option>
                                <option>Confirmed (Slot Booked)</option>
                                <option>Enquiry Received (Pending Clinic Review)</option>
                                <option>Scheduled by Clinic</option>
                                <option>Completed</option>
                                <option>Cancelled</option>
                                <option>Payment Failed</option>
                                <option>Closed</option>
                              </select>
                            </div>
                          )}
                        </div>
                      ))
                    )}
                  </div>
                )}

                {/* 3. PROFILE & SAVED ADDRESSES */}
                {customerModalTab === 'profile' && (
                  <div className="space-y-5">
                    <div className="p-5 rounded-2xl bg-white dark:bg-white/6 border border-white/40 dark:border-white/10 shadow-xs space-y-3">
                      <h4 className="font-semibold text-sm text-[#1c1512] dark:text-[#faf3ed]">Contact &amp; Account Details</h4>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div className="space-y-1">
                          <span className="text-[#8a7768] dark:text-[#a89284]">Full Name</span>
                          <p className="font-medium text-[#1c1512] dark:text-[#faf3ed]">{activeCustomer.name}</p>
                        </div>
                        <div className="space-y-1">
                          <span className="text-[#8a7768] dark:text-[#a89284]">Email Address</span>
                          <p className="font-medium text-[#1c1512] dark:text-[#faf3ed]">{activeCustomer.email}</p>
                        </div>
                        <div className="space-y-1">
                          <span className="text-[#8a7768] dark:text-[#a89284]">Primary Phone</span>
                          <p className="font-medium text-[#1c1512] dark:text-[#faf3ed]">{activeCustomer.phone || 'Not recorded'}</p>
                        </div>
                        <div className="space-y-1">
                          <span className="text-[#8a7768] dark:text-[#a89284]">Account Type</span>
                          <p className="font-medium text-[#1c1512] dark:text-[#faf3ed]">
                            {activeCustomer.isRegistered ? 'Registered Member' : 'Guest Checkout'}
                          </p>
                        </div>
                      </div>
                    </div>

                    <div className="space-y-3">
                      <h4 className="font-semibold text-sm text-[#1c1512] dark:text-[#faf3ed]">
                        Saved / Recorded Shipping Addresses ({activeCustomer.addresses.length})
                      </h4>
                      {activeCustomer.addresses.length === 0 ? (
                        <p className="text-xs text-[#8a7768] dark:text-[#a89284] italic p-4 bg-white/55 dark:bg-white/5 rounded-xl">
                          No delivery addresses recorded yet.
                        </p>
                      ) : (
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          {activeCustomer.addresses.map((addr, idx) => (
                            <div
                              key={addr.id || idx}
                              className="p-4 rounded-xl bg-white dark:bg-white/6 border border-white/40 dark:border-white/10 shadow-xs text-xs space-y-1.5"
                            >
                              <div className="flex items-center justify-between">
                                <span className="font-semibold text-[#1c1512] dark:text-[#faf3ed]">{addr.label || `Address ${idx + 1}`}</span>
                                <span className="text-[10px] bg-white/70 dark:bg-white/10 text-[#5c5049] dark:text-[#d6c2b6] px-2 py-0.5 rounded-full font-medium">
                                  {addr.city}
                                </span>
                              </div>
                              <p className="text-[#5c5049] dark:text-[#d6c2b6] font-medium">{addr.fullName || activeCustomer.name}</p>
                              {addr.phone && <p className="text-[#8a7768] dark:text-[#a89284]">Phone: {addr.phone}</p>}
                              <p className="text-[#8a7768] dark:text-[#a89284] leading-relaxed">
                                {addr.houseNo}, {addr.street}
                                {addr.landmark ? `, ${addr.landmark}` : ''}
                                <br />
                                {addr.city}, {addr.state} - <strong>{addr.pinCode}</strong>
                                <br />
                                {addr.country || 'India'}
                              </p>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Footer */}
              <div className="p-4 border-t border-white/35 dark:border-white/10 bg-white/55 dark:bg-white/4 flex justify-end">
                <button
                  type="button"
                  onClick={() => setSelectedCustomerId(null)}
                  className="min-h-[40px] px-6 py-2 rounded-xl sunrise-btn-soft text-xs uppercase tracking-wider font-semibold"
                >
                  Close Customer View
                </button>
              </div>
            </div>
          </div>
        )}

        {/* USER CONSULTATIONS MANAGEMENT TAB */}
        {tab === 'consultations' && (() => {
          const q = globalSearch.trim().toLowerCase();
          const filteredConsultations = enquiries.filter((enq) => {
            if (consultStatusFilter !== 'all' && enq.status !== consultStatusFilter) return false;
            if (consultDoctorFilter !== 'all' && enq.doctorId !== consultDoctorFilter) return false;
            if (consultModeFilter !== 'all' && enq.consultationMode !== consultModeFilter) return false;
            if (q) {
              return (
                enq.fullName.toLowerCase().includes(q) ||
                enq.reference.toLowerCase().includes(q) ||
                enq.email.toLowerCase().includes(q) ||
                enq.phone.toLowerCase().includes(q) ||
                enq.city.toLowerCase().includes(q) ||
                (enq.doctorName || '').toLowerCase().includes(q)
              );
            }
            return true;
          });
          const confirmedCount = enquiries.filter((e) => e.status === 'Confirmed (Slot Booked)').length;
          const pendingCount = enquiries.filter(
            (e) => e.status === 'Enquiry Received (Pending Clinic Review)' || e.status === 'Pending Payment',
          ).length;
          const completedCount = enquiries.filter((e) => e.status === 'Completed').length;

          return (
            <div className="space-y-6">
              <div className="sunrise-glass rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-display-admin text-2xl text-[#1c1512] dark:text-[#faf3ed] flex items-center gap-2">
                    <Stethoscope className="w-5 h-5 text-[#394C9A]" />
                    User Consultations &amp; Patient Details
                  </h2>
                  <p className="text-xs text-[#5c5049] dark:text-[#d6c2b6] mt-0.5">
                    View full patient consultation details, filter bookings, update status or payment, reschedule, or delete consultations.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setTab('enquiries');
                    setAdminBookOpen(true);
                  }}
                  className="min-h-[42px] px-5 py-2 rounded-xl sunrise-btn-coral text-xs uppercase tracking-wider font-semibold inline-flex items-center gap-2 shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  Book New Consultation
                </button>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="sunrise-glass rounded-2xl p-4">
                  <p className="text-[11px] uppercase tracking-wider text-[#8a7768] dark:text-[#a89284]">Total</p>
                  <p className="text-2xl font-bold text-[#1c1512] dark:text-[#faf3ed] mt-1">{enquiries.length}</p>
                </div>
                <div className="sunrise-glass rounded-2xl p-4">
                  <p className="text-[11px] uppercase tracking-wider text-emerald-700 dark:text-emerald-400">Confirmed</p>
                  <p className="text-2xl font-bold text-emerald-700 dark:text-emerald-300 mt-1">{confirmedCount}</p>
                </div>
                <div className="sunrise-glass rounded-2xl p-4">
                  <p className="text-[11px] uppercase tracking-wider text-amber-700 dark:text-amber-400">Pending</p>
                  <p className="text-2xl font-bold text-amber-700 dark:text-amber-300 mt-1">{pendingCount}</p>
                </div>
                <div className="sunrise-glass rounded-2xl p-4">
                  <p className="text-[11px] uppercase tracking-wider text-[#394C9A]">Completed</p>
                  <p className="text-2xl font-bold text-[#1c1512] dark:text-[#faf3ed] mt-1">{completedCount}</p>
                </div>
              </div>

              <div className="sunrise-glass rounded-2xl p-4 grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                <select
                  value={consultStatusFilter}
                  onChange={(e) => setConsultStatusFilter(e.target.value)}
                  className="min-h-[40px] px-3 rounded-xl sunrise-input"
                >
                  <option value="all">All Statuses</option>
                  {ENQUIRY_STATUSES.map((st) => (
                    <option key={st} value={st}>{st}</option>
                  ))}
                </select>
                <select
                  value={consultDoctorFilter}
                  onChange={(e) => setConsultDoctorFilter(e.target.value)}
                  className="min-h-[40px] px-3 rounded-xl sunrise-input"
                >
                  <option value="all">All Doctors</option>
                  <option value="doc-sahaj">Dr. Sahaj Shah</option>
                  <option value="doc-pranita">Dr. Pranita Shah</option>
                </select>
                <select
                  value={consultModeFilter}
                  onChange={(e) => setConsultModeFilter(e.target.value)}
                  className="min-h-[40px] px-3 rounded-xl sunrise-input"
                >
                  <option value="all">All Modes</option>
                  <option value="in-person">In-Person (Clinic)</option>
                  <option value="video">Online Video</option>
                </select>
              </div>

              {filteredConsultations.length === 0 ? (
                <div className="sunrise-glass rounded-3xl p-10 text-center text-sm text-[#8a7768] dark:text-[#a89284]">
                  No consultations match the current filters.
                </div>
              ) : (
                <div className="space-y-4">
                  {filteredConsultations.map((enq) => {
                    const isInactive =
                      enq.status === 'Cancelled' ||
                      enq.status === 'Closed' ||
                      enq.status === 'Payment Failed';
                    return (
                      <div key={enq.id} className="sunrise-glass rounded-2xl p-5 space-y-4">
                        <div className="flex flex-col lg:flex-row justify-between gap-4">
                          <div className="space-y-2 text-sm">
                            <div className="flex flex-wrap items-center gap-2">
                              <p className="font-semibold text-base text-[#1c1512] dark:text-[#faf3ed]">
                                {enq.fullName}
                              </p>
                              <span className="px-2 py-0.5 rounded-full text-[11px] font-mono bg-black/5 dark:bg-white/10 text-[#5c5049] dark:text-[#d6c2b6]">
                                {enq.reference}
                              </span>
                              {typeof enq.feeAmount === 'number' && (
                                <span
                                  className={`px-2.5 py-0.5 rounded-full text-[11px] font-semibold ${
                                    enq.paymentStatus === 'paid'
                                      ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300'
                                      : 'bg-amber-500/20 text-amber-800 dark:text-amber-300'
                                  }`}
                                >
                                  ₹{enq.feeAmount.toLocaleString('en-IN')} · {enq.paymentStatus || 'pending'}
                                </span>
                              )}
                              {enq.isFollowUp && (
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-indigo-500/15 text-indigo-700 dark:text-indigo-300">
                                  Follow-up
                                </span>
                              )}
                            </div>

                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-1 text-xs text-[#5c5049] dark:text-[#d6c2b6]">
                              <p>
                                <strong>Consultation:</strong> {enq.consultationType || 'General Consultation'}
                                {enq.consultationMode ? ` (${enq.consultationMode})` : ''}
                              </p>
                              <p>
                                <strong>Doctor:</strong> {enq.doctorName || 'Clinic Assigned'}
                              </p>
                              <p>
                                <strong>Date &amp; Slot:</strong> {enq.preferredDate || 'Flexible'}
                                {enq.timeSlot ? ` at ${enq.timeSlot}` : ''}
                              </p>
                              <p>
                                <strong>City:</strong> {enq.city || '—'}
                              </p>
                              <p>
                                <strong>Phone:</strong>{' '}
                                <a href={`tel:${enq.phone}`} className="underline text-[#394C9A] dark:text-[#5B6EC4]">
                                  {enq.phone}
                                </a>
                              </p>
                              <p>
                                <strong>Email:</strong>{' '}
                                <a href={`mailto:${enq.email}`} className="underline text-[#394C9A] dark:text-[#5B6EC4]">
                                  {enq.email}
                                </a>
                              </p>
                            </div>

                            {enq.message && (
                              <div className="p-3 rounded-xl bg-black/5 dark:bg-white/5 text-xs text-[#5c5049] dark:text-[#d6c2b6]">
                                <strong className="block text-[10px] uppercase tracking-wider opacity-75 mb-0.5">
                                  Patient Notes / Chief Complaint
                                </strong>
                                {enq.message}
                              </div>
                            )}

                            <p className="text-[11px] text-[#8a7768] dark:text-[#a89284]">
                              Submitted: {new Date(enq.createdAt).toLocaleString('en-IN')}
                            </p>
                          </div>

                          <div className="flex flex-col sm:items-end gap-2 shrink-0">
                            <select
                              value={enq.status}
                              onChange={async (e) => {
                                const nextStatus = e.target.value;
                                const resp = await fetch(`/api/admin/enquiries/${enq.id}`, {
                                  method: 'PUT',
                                  credentials: 'same-origin',
                                  headers: buildApiHeaders(adminToken, { 'Content-Type': 'application/json' }),
                                  body: JSON.stringify({ status: nextStatus }),
                                });
                                const d = await resp.json().catch(() => ({}));
                                if (resp.ok) {
                                  if (isVerifiedAdminSignedIn() && d.enquiry) {
                                    await saveConsultationToFirestore(d.enquiry);
                                  }
                                  await loadDashboard();
                                  showToast(`Consultation ${enq.reference} updated to ${nextStatus}.`);
                                }
                              }}
                              className="min-h-[40px] px-3 py-2 rounded-xl sunrise-input text-xs font-medium"
                            >
                              {ENQUIRY_STATUSES.map((st) => (
                                <option key={st} value={st}>{st}</option>
                              ))}
                            </select>

                            <div className="flex flex-wrap items-center gap-2">
                              {enq.paymentStatus !== 'paid' && (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    const resp = await fetch(`/api/admin/enquiries/${enq.id}`, {
                                      method: 'PUT',
                                      credentials: 'same-origin',
                                      headers: buildApiHeaders(adminToken, { 'Content-Type': 'application/json' }),
                                      body: JSON.stringify({ paymentStatus: 'paid', status: 'Confirmed (Slot Booked)' }),
                                    });
                                    if (resp.ok) {
                                      await loadDashboard();
                                      showToast(`Marked ${enq.reference} as Paid & Confirmed.`);
                                    }
                                  }}
                                  className="px-3 py-1.5 rounded-xl bg-emerald-600 text-white text-[11px] font-semibold uppercase tracking-wider"
                                >
                                  Mark Paid
                                </button>
                              )}

                              {!isInactive && enq.timeSlot && enq.preferredDate && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setTab('enquiries');
                                    setRescheduleTarget({
                                      id: enq.id,
                                      doctorId: enq.doctorId || 'doc-sahaj',
                                      date: enq.preferredDate,
                                      timeSlot: enq.timeSlot || '10:00 AM',
                                    });
                                  }}
                                  className="px-3 py-1.5 rounded-xl sunrise-btn-soft text-[11px] font-semibold uppercase tracking-wider"
                                >
                                  Reschedule
                                </button>
                              )}

                              {confirmDeleteConsultId === enq.id ? (
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={async () => {
                                      const resp = await fetch(`/api/admin/enquiries/${enq.id}`, {
                                        method: 'DELETE',
                                        credentials: 'same-origin',
                                        headers: buildApiHeaders(adminToken),
                                      });
                                      if (resp.ok) {
                                        setConfirmDeleteConsultId(null);
                                        await loadDashboard();
                                        showToast(`Consultation ${enq.reference} deleted.`);
                                      }
                                    }}
                                    className="px-2.5 py-1.5 rounded-lg bg-red-600 text-white text-[11px] font-semibold"
                                  >
                                    Confirm
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setConfirmDeleteConsultId(null)}
                                    className="px-2.5 py-1.5 rounded-lg sunrise-btn-soft text-[11px]"
                                  >
                                    Cancel
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteConsultId(enq.id)}
                                  className="px-2.5 py-1.5 rounded-xl text-red-600 dark:text-rose-400 hover:bg-red-500/10 text-[11px] font-semibold inline-flex items-center gap-1"
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                  Delete
                                </button>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        })()}

        {/* ENQUIRIES & APPOINTMENTS TAB */}
        {tab === 'enquiries' && (
          <div className="space-y-6">
            {/* Toolbar: Book Backdated/Direct Appointment */}
            <div className="sunrise-glass rounded-3xl p-5 sm:p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <h2 className="font-display-admin text-2xl text-[#1c1512] dark:text-[#faf3ed] flex items-center gap-2">
                  <Calendar className="w-5 h-5 text-[#394C9A]" />
                  Appointments, Schedules &amp; Doctor Availability
                </h2>
                <p className="text-xs text-[#5c5049] dark:text-[#d6c2b6] mt-0.5">
                  Booked slots stay locked until appointment time (reopening automatically on cancellation or rescheduling). Only Admin Panel can book backdated appointments.
                </p>
              </div>
              {hasPerm('enquiries:manage') && (
                <button
                  type="button"
                  onClick={() => setAdminBookOpen((v) => !v)}
                  className="min-h-[42px] px-5 py-2 rounded-xl sunrise-btn-coral text-xs uppercase tracking-wider font-semibold inline-flex items-center gap-2 shrink-0"
                >
                  <Plus className="w-4 h-4" />
                  {adminBookOpen ? 'Close Booking Form' : 'Book Appointment (Incl. Backdated)'}
                </button>
              )}
            </div>

            {/* Admin Backdated / Direct Appointment Form */}
            {adminBookOpen && hasPerm('enquiries:manage') && (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setAdminBookingBusy(true);
                  try {
                    const feeAmount =
                      adminBookMode === 'in-person'
                        ? adminBookFollowUp
                          ? 500
                          : 1500
                        : adminBookFollowUp
                        ? 350
                        : 1000;
                    const resp = await fetch('/api/admin/consultations', {
                      method: 'POST',
                      credentials: 'same-origin',
                      headers: buildApiHeaders(adminToken, { 'Content-Type': 'application/json' }),
                      body: JSON.stringify({
                        fullName: adminBookName,
                        phone: adminBookPhone,
                        email: adminBookEmail,
                        city: adminBookCity,
                        consultationMode: adminBookMode,
                        isFollowUp: adminBookFollowUp,
                        feeAmount,
                        doctorId: adminBookDoctorId,
                        preferredDate: adminBookDate,
                        timeSlot: adminBookSlot,
                        paymentStatus: adminBookPayStatus,
                        message: adminBookMsg,
                        sendNotification: adminBookNotify,
                      }),
                    });
                    const d = (await resp.json().catch(() => ({}))) as {
                      error?: string;
                      enquiry?: ConsultationEnquiry;
                      slotLock?: SlotLockRecord | null;
                    };
                    if (!resp.ok) {
                      showToast(d.error || 'Could not create appointment.');
                      return;
                    }
                    if (isVerifiedAdminSignedIn() && d.enquiry) {
                      await saveConsultationToFirestore(d.enquiry);
                      if (d.slotLock) await saveSlotLockToFirestore(d.slotLock);
                    }
                    setAdminBookName('');
                    setAdminBookPhone('');
                    setAdminBookEmail('');
                    setAdminBookMsg('');
                    setAdminBookOpen(false);
                    await loadDashboard();
                    showToast(`Appointment ${d.enquiry?.reference || ''} booked for ${adminBookDate} at ${adminBookSlot}.`);
                  } finally {
                    setAdminBookingBusy(false);
                  }
                }}
                className="sunrise-glass rounded-3xl p-6 space-y-4 border border-[#394C9A]/30"
              >
                <div className="flex items-center justify-between border-b border-white/25 dark:border-white/10 pb-3">
                  <h3 className="font-display-admin text-xl text-[#1c1512] dark:text-[#faf3ed]">
                    Book Appointment (Past / Backdated or Upcoming Dates Allowed)
                  </h3>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 text-xs">
                  <label className="block space-y-1">
                    <span className="uppercase font-semibold text-[#8a7768] dark:text-[#a89284]">Patient Name *</span>
                    <input
                      required
                      value={adminBookName}
                      onChange={(e) => setAdminBookName(e.target.value)}
                      placeholder="Full name"
                      className="w-full min-h-[40px] px-3 rounded-xl sunrise-input"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="uppercase font-semibold text-[#8a7768] dark:text-[#a89284]">Phone *</span>
                    <input
                      required
                      value={adminBookPhone}
                      onChange={(e) => setAdminBookPhone(e.target.value)}
                      placeholder="+91 98XXXXXXXX"
                      className="w-full min-h-[40px] px-3 rounded-xl sunrise-input"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="uppercase font-semibold text-[#8a7768] dark:text-[#a89284]">Email *</span>
                    <input
                      type="email"
                      required
                      value={adminBookEmail}
                      onChange={(e) => setAdminBookEmail(e.target.value)}
                      placeholder="patient@example.com"
                      className="w-full min-h-[40px] px-3 rounded-xl sunrise-input"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="uppercase font-semibold text-[#8a7768] dark:text-[#a89284]">City</span>
                    <input
                      value={adminBookCity}
                      onChange={(e) => setAdminBookCity(e.target.value)}
                      placeholder="Mumbai"
                      className="w-full min-h-[40px] px-3 rounded-xl sunrise-input"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="uppercase font-semibold text-[#8a7768] dark:text-[#a89284]">Doctor *</span>
                    <select
                      value={adminBookDoctorId}
                      onChange={(e) => setAdminBookDoctorId(e.target.value as 'doc-sahaj' | 'doc-pranita')}
                      className="w-full min-h-[40px] px-3 rounded-xl sunrise-input"
                    >
                      <option value="doc-sahaj">Dr. Sahaj S. Shah</option>
                      <option value="doc-pranita">Dr. Pranita S. Shah</option>
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="uppercase font-semibold text-[#8a7768] dark:text-[#a89284]">Mode &amp; Fee *</span>
                    <select
                      value={
                        adminBookMode === 'in-person'
                          ? adminBookFollowUp
                            ? 'in-person-followup'
                            : 'in-person-first'
                          : adminBookFollowUp
                          ? 'video-followup'
                          : 'video-first'
                      }
                      onChange={(e) => {
                        const v = e.target.value;
                        if (v === 'in-person-first') {
                          setAdminBookMode('in-person');
                          setAdminBookFollowUp(false);
                        } else if (v === 'in-person-followup') {
                          setAdminBookMode('in-person');
                          setAdminBookFollowUp(true);
                        } else if (v === 'video-followup') {
                          setAdminBookMode('video');
                          setAdminBookFollowUp(true);
                        } else {
                          setAdminBookMode('video');
                          setAdminBookFollowUp(false);
                        }
                      }}
                      className="w-full min-h-[40px] px-3 rounded-xl sunrise-input"
                    >
                      <option value="in-person-first">First-Time In-Person Consultation (₹1,500)</option>
                      <option value="in-person-followup">Followup Appointment In-Person (₹500)</option>
                      <option value="video-first">First-Time Video Consultation (₹1,000)</option>
                      <option value="video-followup">Followup Appointment Video (₹350)</option>
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="uppercase font-semibold text-[#8a7768] dark:text-[#a89284]">Date (Past or Future) *</span>
                    <input
                      type="date"
                      required
                      value={adminBookDate}
                      onChange={(e) => setAdminBookDate(e.target.value)}
                      className="w-full min-h-[40px] px-3 rounded-xl sunrise-input"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="uppercase font-semibold text-[#8a7768] dark:text-[#a89284]">Time Slot *</span>
                    <select
                      value={adminBookSlot}
                      onChange={(e) => setAdminBookSlot(e.target.value)}
                      className="w-full min-h-[40px] px-3 rounded-xl sunrise-input"
                    >
                      {(
                        settings?.doctorSchedules?.find((s) => s.doctorId === adminBookDoctorId)?.slots || [
                          '10:00 AM', '10:30 AM', '11:00 AM', '11:30 AM', '12:00 PM',
                          '04:00 PM', '04:30 PM', '05:00 PM', '05:30 PM', '06:00 PM', '06:30 PM', '07:00 PM',
                        ]
                      ).map((slot) => (
                        <option key={slot} value={slot}>
                          {slot}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block space-y-1">
                    <span className="uppercase font-semibold text-[#8a7768] dark:text-[#a89284]">Payment Status</span>
                    <select
                      value={adminBookPayStatus}
                      onChange={(e) => setAdminBookPayStatus(e.target.value as 'paid' | 'pending')}
                      className="w-full min-h-[40px] px-3 rounded-xl sunrise-input"
                    >
                      <option value="paid">Paid / Settled at Clinic</option>
                      <option value="pending">Pending Payment</option>
                    </select>
                  </label>
                </div>
                <label className="block space-y-1 text-xs">
                  <span className="uppercase font-semibold text-[#8a7768] dark:text-[#a89284]">Clinic Note</span>
                  <input
                    value={adminBookMsg}
                    onChange={(e) => setAdminBookMsg(e.target.value)}
                    placeholder="Optional note or backdated visit reference"
                    className="w-full min-h-[40px] px-3 rounded-xl sunrise-input"
                  />
                </label>
                <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs text-[#5c5049] dark:text-[#d6c2b6] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={adminBookNotify}
                      onChange={(e) => setAdminBookNotify(e.target.checked)}
                      className="accent-[#394C9A]"
                    />
                    Send confirmation email to patient &amp; atmiyaayurveda@gmail.com
                  </label>
                  <button
                    type="submit"
                    disabled={adminBookingBusy}
                    className="min-h-[42px] px-6 py-2 rounded-xl sunrise-btn-coral text-xs uppercase tracking-wider font-semibold disabled:opacity-50"
                  >
                    {adminBookingBusy ? 'Saving...' : 'Confirm & Lock Slot'}
                  </button>
                </div>
              </form>
            )}

            {/* Doctor Availability & Slots Manager */}
            {settings && hasPerm('enquiries:manage') && (() => {
              const schedules: DoctorScheduleConfig[] = settings.doctorSchedules && settings.doctorSchedules.length > 0
                ? settings.doctorSchedules
                : [
                    {
                      doctorId: 'doc-sahaj',
                      availableDays: [0, 1, 2, 3, 4, 5, 6],
                      slots: ['10:00 AM', '10:30 AM', '11:00 AM', '11:30 AM', '12:00 PM', '04:00 PM', '04:30 PM', '05:00 PM', '05:30 PM', '06:00 PM', '06:30 PM', '07:00 PM'],
                      blockedDates: [],
                      blockedSlots: {},
                    },
                    {
                      doctorId: 'doc-pranita',
                      availableDays: [0, 1, 2, 3, 4, 5, 6],
                      slots: ['10:00 AM', '10:30 AM', '11:00 AM', '11:30 AM', '12:00 PM', '04:00 PM', '04:30 PM', '05:00 PM', '05:30 PM', '06:00 PM', '06:30 PM', '07:00 PM'],
                      blockedDates: [],
                      blockedSlots: {},
                    },
                  ];
              const activeSched = schedules.find((s) => s.doctorId === scheduleEditorDocId) || schedules[0];
              const updateSched = (updated: DoctorScheduleConfig) => {
                const nextList = schedules.map((s) => (s.doctorId === updated.doctorId ? updated : s));
                setSettings({ ...settings, doctorSchedules: nextList });
              };
              const weekdayNames = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
              const perDateBlocked = perDateSlotEditDate ? activeSched.blockedSlots?.[perDateSlotEditDate] || [] : [];

              return (
                <div className="sunrise-glass rounded-3xl p-6 space-y-5">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/25 dark:border-white/10 pb-3">
                    <div>
                      <h3 className="font-display-admin text-xl text-[#1c1512] dark:text-[#faf3ed]">
                        Modify Doctor Availability &amp; Time Slots
                      </h3>
                      <p className="text-xs text-[#5c5049] dark:text-[#d6c2b6]">
                        Changes update the live Consultations calendar &amp; slot options immediately after saving.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {(['doc-sahaj', 'doc-pranita'] as const).map((docId) => (
                        <button
                          key={docId}
                          type="button"
                          onClick={() => setScheduleEditorDocId(docId)}
                          className={`px-3.5 py-2 rounded-xl text-xs font-semibold transition-all ${
                            scheduleEditorDocId === docId
                              ? 'sunrise-btn-coral'
                              : 'sunrise-btn-glass'
                          }`}
                        >
                          {docId === 'doc-sahaj' ? 'Dr. Sahaj S. Shah' : 'Dr. Pranita S. Shah'}
                        </button>
                      ))}
                      {staffSession?.role === 'admin' && (
                        <button
                          type="button"
                          onClick={() => {
                            setTab('settings');
                            window.setTimeout(() => {
                              document
                                .getElementById('clinical-leadership-portraits')
                                ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                            }, 80);
                          }}
                          className="px-3.5 py-2 rounded-xl sunrise-btn-glass text-xs font-semibold inline-flex items-center gap-1.5"
                        >
                          <Upload className="w-3.5 h-3.5 text-[#394C9A]" />
                          Doctor Portraits
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Available Weekdays */}
                  <div className="space-y-2">
                    <p className="text-xs uppercase font-semibold text-[#8a7768] dark:text-[#a89284]">
                      Weekly Working Days
                    </p>
                    <div className="flex flex-wrap gap-2">
                      {weekdayNames.map((dayName, dayIdx) => {
                        const enabled = activeSched.availableDays.includes(dayIdx);
                        return (
                          <button
                            key={dayName}
                            type="button"
                            onClick={() => {
                              const nextDays = enabled
                                ? activeSched.availableDays.filter((d) => d !== dayIdx)
                                : [...activeSched.availableDays, dayIdx].sort((a, b) => a - b);
                              updateSched({ ...activeSched, availableDays: nextDays });
                            }}
                            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold border transition-all ${
                              enabled
                                ? 'bg-emerald-500/18 border-emerald-400/50 text-emerald-700 dark:text-emerald-200'
                                : 'bg-white/40 dark:bg-white/5 border-white/30 dark:border-white/10 text-[#8a7768]'
                            }`}
                          >
                            {dayName}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Clinic Slots List & Add Custom Slot */}
                  <div className="space-y-2">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <p className="text-xs uppercase font-semibold text-[#8a7768] dark:text-[#a89284]">
                        Consultation Time Slots ({activeSched.slots.length})
                      </p>
                      <div className="flex items-center gap-2">
                        <input
                          value={newSlotInput}
                          onChange={(e) => setNewSlotInput(e.target.value)}
                          placeholder="e.g. 02:30 PM"
                          className="min-h-[36px] px-3 rounded-xl sunrise-input text-xs w-32"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            const formatted = newSlotInput.trim().toUpperCase();
                            if (!/^\d{1,2}:\d{2}\s*(AM|PM)$/.test(formatted)) {
                              showToast('Use format like 02:30 PM or 10:15 AM.');
                              return;
                            }
                            if (activeSched.slots.includes(formatted)) return;
                            updateSched({ ...activeSched, slots: [...activeSched.slots, formatted] });
                            setNewSlotInput('');
                          }}
                          className="min-h-[36px] px-3 py-1.5 rounded-xl sunrise-btn-glass text-xs font-semibold"
                        >
                          + Add Slot
                        </button>
                      </div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {activeSched.slots.map((slot) => (
                        <span
                          key={slot}
                          className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-white/75 dark:bg-white/8 border border-white/40 dark:border-white/15 text-xs font-medium text-[#1c1512] dark:text-[#faf3ed] tabular-nums"
                        >
                          {slot}
                          <button
                            type="button"
                            title="Remove slot"
                            onClick={() => {
                              if (activeSched.slots.length <= 1) {
                                showToast('At least one slot is required.');
                                return;
                              }
                              updateSched({
                                ...activeSched,
                                slots: activeSched.slots.filter((s) => s !== slot),
                              });
                            }}
                            className="text-rose-500 hover:text-rose-400"
                          >
                            <X className="w-3.5 h-3.5" />
                          </button>
                        </span>
                      ))}
                    </div>
                  </div>

                  {/* Specific Leave / Blocked Dates & Per-Date Slot Toggles */}
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-5 pt-2 border-t border-white/25 dark:border-white/10">
                    <div className="space-y-2">
                      <p className="text-xs uppercase font-semibold text-[#8a7768] dark:text-[#a89284]">
                        Blocked Dates (Doctor Unavailable)
                      </p>
                      <div className="flex items-center gap-2">
                        <input
                          type="date"
                          value={newBlockDateInput}
                          onChange={(e) => setNewBlockDateInput(e.target.value)}
                          className="min-h-[36px] px-3 rounded-xl sunrise-input text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (!/^\d{4}-\d{2}-\d{2}$/.test(newBlockDateInput)) return;
                            if (activeSched.blockedDates.includes(newBlockDateInput)) return;
                            updateSched({
                              ...activeSched,
                              blockedDates: [...activeSched.blockedDates, newBlockDateInput].sort(),
                            });
                            setNewBlockDateInput('');
                          }}
                          className="min-h-[36px] px-3 py-1.5 rounded-xl sunrise-btn-glass text-xs font-semibold"
                        >
                          + Block Date
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {activeSched.blockedDates.length === 0 ? (
                          <span className="text-xs text-[#8a7768]">No blocked leave dates.</span>
                        ) : (
                          activeSched.blockedDates.map((bd) => (
                            <span
                              key={bd}
                              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-rose-500/14 text-rose-700 dark:text-rose-300 text-xs"
                            >
                              {bd}
                              <button
                                type="button"
                                onClick={() =>
                                  updateSched({
                                    ...activeSched,
                                    blockedDates: activeSched.blockedDates.filter((d) => d !== bd),
                                  })
                                }
                              >
                                <X className="w-3 h-3" />
                              </button>
                            </span>
                          ))
                        )}
                      </div>
                    </div>

                    <div className="space-y-2">
                      <p className="text-xs uppercase font-semibold text-[#8a7768] dark:text-[#a89284]">
                        Disable Specific Slots on a Date
                      </p>
                      <input
                        type="date"
                        value={perDateSlotEditDate}
                        onChange={(e) => setPerDateSlotEditDate(e.target.value)}
                        className="min-h-[36px] px-3 rounded-xl sunrise-input text-xs"
                      />
                      {perDateSlotEditDate && (
                        <div className="flex flex-wrap gap-1.5 pt-1">
                          {activeSched.slots.map((slot) => {
                            const isOff = perDateBlocked.includes(slot);
                            return (
                              <button
                                key={slot}
                                type="button"
                                onClick={() => {
                                  const nextForDate = isOff
                                    ? perDateBlocked.filter((s) => s !== slot)
                                    : [...perDateBlocked, slot];
                                  const nextMap = { ...(activeSched.blockedSlots || {}) };
                                  if (nextForDate.length === 0) delete nextMap[perDateSlotEditDate];
                                  else nextMap[perDateSlotEditDate] = nextForDate;
                                  updateSched({ ...activeSched, blockedSlots: nextMap });
                                }}
                                className={`px-2.5 py-1 rounded-lg text-[11px] border ${
                                  isOff
                                    ? 'bg-rose-500/20 border-rose-400/50 text-rose-600 dark:text-rose-300 line-through'
                                    : 'bg-emerald-500/14 border-emerald-400/35 text-emerald-700 dark:text-emerald-200'
                                }`}
                              >
                                {slot}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  </div>

                  <div className="flex justify-end pt-1">
                    <button
                      type="button"
                      disabled={savingSchedules}
                      onClick={async () => {
                        setSavingSchedules(true);
                        try {
                          const resp = await fetch('/api/admin/doctor-schedules', {
                            method: 'PUT',
                            credentials: 'same-origin',
                            headers: buildApiHeaders(adminToken, { 'Content-Type': 'application/json' }),
                            body: JSON.stringify({ doctorSchedules: schedules }),
                          });
                          const d = await resp.json().catch(() => ({}));
                          if (!resp.ok) {
                            showToast(d.error || 'Failed to save doctor availability.');
                            return;
                          }
                          if (isVerifiedAdminSignedIn() && d.settings) {
                            await saveSettingsToFirestore(d.settings);
                          }
                          await refreshCatalog();
                          showToast('Doctor availability & time slots updated.');
                        } finally {
                          setSavingSchedules(false);
                        }
                      }}
                      className="min-h-[42px] px-6 py-2 rounded-xl sunrise-btn-coral text-xs uppercase tracking-wider font-semibold"
                    >
                      {savingSchedules ? 'Saving...' : 'Save Doctor Availability & Slots'}
                    </button>
                  </div>
                </div>
              );
            })()}

            {/* Appointments List */}
            {enquiries.length === 0 ? (
              <div className="sunrise-glass rounded-3xl p-10 text-center text-sm text-[#8a7768] dark:text-[#a89284]">
                No consultation enquiries or appointments yet.
              </div>
            ) : (
              enquiries.map((enq) => {
                const isRescheduling = rescheduleTarget?.id === enq.id;
                const isInactive =
                  enq.status === 'Cancelled' ||
                  enq.status === 'Closed' ||
                  enq.status === 'Payment Failed';

                return (
                  <div key={enq.id} className="sunrise-glass rounded-2xl p-5 space-y-3">
                    <div className="flex flex-col sm:flex-row justify-between gap-4">
                      <div className="space-y-1 text-sm">
                        <div className="flex flex-wrap items-center gap-2">
                          <p className="font-semibold text-[#1c1512] dark:text-[#faf3ed]">
                            {enq.fullName} ({enq.reference})
                          </p>
                          {typeof enq.feeAmount === 'number' && (
                            <span className="px-2 py-0.5 rounded-full text-[11px] font-semibold bg-[#394C9A]/14 text-[#2C3B7A] dark:bg-[#394C9A]/20 dark:text-[#5B6EC4] tabular-nums">
                              ₹{enq.feeAmount.toLocaleString('en-IN')} · {enq.paymentStatus || 'pending'}
                            </span>
                          )}
                          {enq.timeSlot && enq.preferredDate ? (
                            <span
                              className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                                isInactive || enq.paymentStatus === 'pending'
                                  ? 'bg-rose-500/15 text-rose-600 dark:text-rose-300'
                                  : 'bg-emerald-500/15 text-emerald-700 dark:text-emerald-300'
                              }`}
                            >
                              {isInactive
                                ? 'Slot Open'
                                : enq.paymentStatus === 'pending'
                                ? 'Awaiting Payment'
                                : 'Slot Locked'}
                            </span>
                          ) : (
                            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-black/5 dark:bg-white/10 text-[#5c5049] dark:text-[#d6c2b6]">
                              General Enquiry
                            </span>
                          )}
                        </div>
                        <p className="text-xs text-[#5c5049] dark:text-[#d6c2b6]">
                          {[
                            enq.consultationType,
                            enq.doctorName,
                            enq.preferredDate
                              ? `${enq.preferredDate}${enq.timeSlot ? ` at ${enq.timeSlot}` : ''}`
                              : null,
                            enq.city,
                          ]
                            .filter(Boolean)
                            .join(' · ')}
                        </p>
                        <p className="text-xs text-[#8a7768] dark:text-[#a89284]">
                          {enq.phone} · {enq.email}
                        </p>
                        {enq.message && (
                          <p className="text-xs italic text-[#5c5049] dark:text-[#d6c2b6]">
                            "{enq.message}"
                          </p>
                        )}
                      </div>

                      {hasPerm('enquiries:manage') && (
                        <div className="flex flex-wrap items-start gap-2 shrink-0">
                          {enq.timeSlot && (
                            <button
                              type="button"
                              onClick={() =>
                                setRescheduleTarget(
                                  isRescheduling
                                    ? null
                                    : {
                                        id: enq.id,
                                        doctorId: enq.doctorId || 'doc-sahaj',
                                        date: enq.preferredDate,
                                        timeSlot: enq.timeSlot || '10:00 AM',
                                      },
                                )
                              }
                              className="min-h-[38px] px-3 py-1.5 rounded-xl sunrise-btn-glass text-xs font-semibold"
                            >
                              {isRescheduling ? 'Cancel Edit' : 'Reschedule'}
                            </button>
                          )}

                          {!isInactive && enq.timeSlot && enq.preferredDate && (
                            <button
                              type="button"
                              onClick={async () => {
                                const oldLockId = buildLockDocId(
                                  enq.doctorId,
                                  enq.preferredDate,
                                  enq.timeSlot,
                                );
                                const resp = await fetch(`/api/admin/enquiries/${enq.id}`, {
                                  method: 'PUT',
                                  credentials: 'same-origin',
                                  headers: buildApiHeaders(adminToken, {
                                    'Content-Type': 'application/json',
                                  }),
                                  body: JSON.stringify({ status: 'Cancelled' }),
                                });
                                const d = await resp.json().catch(() => ({}));
                                if (resp.ok && isVerifiedAdminSignedIn()) {
                                  if (d.enquiry) await saveConsultationToFirestore(d.enquiry);
                                  if (oldLockId) await deleteSlotLockFromFirestore(oldLockId).catch(() => {});
                                }
                                await loadDashboard();
                                showToast('Appointment cancelled and slot reopened.');
                              }}
                              className="min-h-[38px] px-3 py-1.5 rounded-xl bg-rose-500/15 border border-rose-400/35 text-rose-700 dark:text-rose-200 text-xs font-semibold"
                            >
                              Cancel &amp; Open Slot
                            </button>
                          )}

                          <select
                            value={enq.status}
                            onChange={async (e) => {
                              const nextSt = e.target.value;
                              const oldLockId = buildLockDocId(
                                enq.doctorId,
                                enq.preferredDate,
                                enq.timeSlot,
                              );
                              const resp = await fetch(`/api/admin/enquiries/${enq.id}`, {
                                method: 'PUT',
                                credentials: 'same-origin',
                                headers: buildApiHeaders(adminToken, {
                                  'Content-Type': 'application/json',
                                }),
                                body: JSON.stringify({ status: nextSt }),
                              });
                              const d = await resp.json().catch(() => ({}));
                              if (!resp.ok) {
                                showToast(d.error || 'Could not update status.');
                                return;
                              }
                              if (isVerifiedAdminSignedIn()) {
                                if (d.enquiry) await saveConsultationToFirestore(d.enquiry);
                                if (nextSt === 'Cancelled' || nextSt === 'Closed' || nextSt === 'Payment Failed') {
                                  if (oldLockId) await deleteSlotLockFromFirestore(oldLockId).catch(() => {});
                                } else if (d.slotLock) {
                                  await saveSlotLockToFirestore(d.slotLock);
                                }
                              }
                              await loadDashboard();
                            }}
                            className="min-h-[38px] px-3 py-1.5 rounded-xl sunrise-input text-xs"
                          >
                            <option>Pending Payment</option>
                            <option>Confirmed (Slot Booked)</option>
                            <option>Enquiry Received (Pending Clinic Review)</option>
                            <option>Scheduled by Clinic</option>
                            <option>Completed</option>
                            <option>Cancelled</option>
                            <option>Payment Failed</option>
                            <option>Closed</option>
                          </select>
                        </div>
                      )}
                    </div>

                    {/* Inline Reschedule Bar */}
                    {isRescheduling && rescheduleTarget && (
                      <div className="pt-3 border-t border-white/25 dark:border-white/10 flex flex-wrap items-end gap-3 text-xs">
                        <label className="space-y-1">
                          <span className="uppercase font-semibold text-[#8a7768]">Doctor</span>
                          <select
                            value={rescheduleTarget.doctorId}
                            onChange={(e) =>
                              setRescheduleTarget({
                                ...rescheduleTarget,
                                doctorId: e.target.value as 'doc-sahaj' | 'doc-pranita',
                              })
                            }
                            className="min-h-[36px] px-3 rounded-xl sunrise-input block"
                          >
                            <option value="doc-sahaj">Dr. Sahaj S. Shah</option>
                            <option value="doc-pranita">Dr. Pranita S. Shah</option>
                          </select>
                        </label>
                        <label className="space-y-1">
                          <span className="uppercase font-semibold text-[#8a7768]">New Date (Any)</span>
                          <input
                            type="date"
                            value={rescheduleTarget.date}
                            onChange={(e) =>
                              setRescheduleTarget({ ...rescheduleTarget, date: e.target.value })
                            }
                            className="min-h-[36px] px-3 rounded-xl sunrise-input block"
                          />
                        </label>
                        <label className="space-y-1">
                          <span className="uppercase font-semibold text-[#8a7768]">New Time Slot</span>
                          <select
                            value={rescheduleTarget.timeSlot}
                            onChange={(e) =>
                              setRescheduleTarget({ ...rescheduleTarget, timeSlot: e.target.value })
                            }
                            className="min-h-[36px] px-3 rounded-xl sunrise-input block"
                          >
                            {(
                              settings?.doctorSchedules?.find((s) => s.doctorId === rescheduleTarget.doctorId)
                                ?.slots || [
                                '10:00 AM', '10:30 AM', '11:00 AM', '11:30 AM', '12:00 PM',
                                '04:00 PM', '04:30 PM', '05:00 PM', '05:30 PM', '06:00 PM', '06:30 PM', '07:00 PM',
                              ]
                            ).map((slot) => (
                              <option key={slot} value={slot}>
                                {slot}
                              </option>
                            ))}
                          </select>
                        </label>
                        <button
                          type="button"
                          onClick={async () => {
                            const oldLockId = buildLockDocId(
                              enq.doctorId,
                              enq.preferredDate,
                              enq.timeSlot,
                            );
                            const resp = await fetch(`/api/admin/enquiries/${enq.id}`, {
                              method: 'PUT',
                              credentials: 'same-origin',
                              headers: buildApiHeaders(adminToken, { 'Content-Type': 'application/json' }),
                              body: JSON.stringify({
                                doctorId: rescheduleTarget.doctorId,
                                preferredDate: rescheduleTarget.date,
                                timeSlot: rescheduleTarget.timeSlot,
                                status: isInactive ? 'Confirmed (Slot Booked)' : enq.status,
                              }),
                            });
                            const d = await resp.json().catch(() => ({}));
                            if (!resp.ok) {
                              showToast(d.error || 'Could not reschedule slot.');
                              return;
                            }
                            if (isVerifiedAdminSignedIn()) {
                              if (oldLockId) await deleteSlotLockFromFirestore(oldLockId).catch(() => {});
                              if (d.enquiry) await saveConsultationToFirestore(d.enquiry);
                              if (d.slotLock) await saveSlotLockToFirestore(d.slotLock);
                            }
                            setRescheduleTarget(null);
                            await loadDashboard();
                            showToast('Appointment rescheduled — previous slot opened & new slot locked.');
                          }}
                          className="min-h-[36px] px-4 py-1.5 rounded-xl sunrise-btn-coral font-semibold"
                        >
                          Save Reschedule
                        </button>
                      </div>
                    )}
                  </div>
                );
              })
            )}
          </div>
        )}

        {/* ABOUT US EDITOR TAB */}
        {tab === 'about' && settings && (() => {
          const about: AboutUsConfig = {
            ...DEFAULT_ABOUT_US_CONFIG,
            ...(settings.aboutUs || {}),
          };
          const updateAbout = (patch: Partial<AboutUsConfig>) =>
            setSettings({
              ...settings,
              aboutUs: { ...about, ...patch },
            });
          const updateStepList = (
            field: 'consultationSteps' | 'uniquePoints' | 'fivePointSteps' | 'whyChoosePoints',
            idx: number,
            key: 'title' | 'body',
            val: string,
          ) => {
            const list = [...about[field]];
            list[idx] = { ...list[idx], [key]: val };
            updateAbout({ [field]: list });
          };

          return (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveAdminSettingsPatch(
                  { ...settings, aboutUs: about },
                  'About Us page content saved and synced.',
                );
              }}
              className="space-y-6"
            >
              <div className="sunrise-glass rounded-3xl p-6 sm:p-7 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-display-admin text-2xl text-[#1c1512] dark:text-[#faf3ed]">
                    About Us Page Editor
                  </h2>
                  <p className="text-xs text-[#6f5e53] dark:text-[#b49f92] mt-1">
                    Controls the live <code className="font-mono">/about</code> and{' '}
                    <code className="font-mono">/about-us</code> page sections.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() => updateAbout(DEFAULT_ABOUT_US_CONFIG)}
                    className="min-h-[42px] px-4 py-2 rounded-full border border-[#D4AF37]/40 text-xs font-semibold text-[#5f4d41] dark:text-[#e7d3a1] hover:bg-white/10"
                  >
                    Reset to Reference Copy
                  </button>
                  <button
                    type="submit"
                    disabled={savingPageContent}
                    className="min-h-[42px] px-6 py-2 sunrise-btn-primary text-xs font-semibold uppercase tracking-wider disabled:opacity-60"
                  >
                    {savingPageContent ? 'Saving...' : 'Save About Us'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="sunrise-glass rounded-3xl p-6 space-y-4">
                  <h3 className="font-display-admin text-xl text-[#1c1512] dark:text-[#faf3ed]">
                    Hero &amp; Who We Are
                  </h3>
                  <label className="block space-y-1">
                    <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">Eyebrow Label</span>
                    <input
                      type="text"
                      value={about.eyebrow}
                      onChange={(e) => updateAbout({ eyebrow: e.target.value })}
                      className="w-full min-h-[42px] px-3 rounded-xl sunrise-input text-sm"
                    />
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">Headline</span>
                      <input
                        type="text"
                        value={about.heroTitle}
                        onChange={(e) => updateAbout({ heroTitle: e.target.value })}
                        className="w-full min-h-[42px] px-3 rounded-xl sunrise-input text-sm"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">Gold Italic Accent</span>
                      <input
                        type="text"
                        value={about.heroTitleAccent}
                        onChange={(e) => updateAbout({ heroTitleAccent: e.target.value })}
                        className="w-full min-h-[42px] px-3 rounded-xl sunrise-input text-sm"
                      />
                    </label>
                  </div>
                  <label className="block space-y-1">
                    <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">Hero Subtitle</span>
                    <textarea
                      rows={3}
                      value={about.heroSubtitle}
                      onChange={(e) => updateAbout({ heroSubtitle: e.target.value })}
                      className="w-full p-3 rounded-xl sunrise-input text-sm"
                    />
                  </label>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">Who We Are Label</span>
                      <input
                        type="text"
                        value={about.whoWeAreHeading}
                        onChange={(e) => updateAbout({ whoWeAreHeading: e.target.value })}
                        className="w-full min-h-[42px] px-3 rounded-xl sunrise-input text-sm"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">Who We Are Title</span>
                      <input
                        type="text"
                        value={about.whoWeAreTitle}
                        onChange={(e) => updateAbout({ whoWeAreTitle: e.target.value })}
                        className="w-full min-h-[42px] px-3 rounded-xl sunrise-input text-sm"
                      />
                    </label>
                  </div>
                  <label className="block space-y-1">
                    <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">
                      Who We Are Story (blank line splits paragraphs)
                    </span>
                    <textarea
                      rows={5}
                      value={about.whoWeAreBody}
                      onChange={(e) => updateAbout({ whoWeAreBody: e.target.value })}
                      className="w-full p-3 rounded-xl sunrise-input text-sm"
                    />
                  </label>
                </div>

                <div className="sunrise-glass rounded-3xl p-6 space-y-4">
                  <h3 className="font-display-admin text-xl text-[#1c1512] dark:text-[#faf3ed]">
                    Vision, Mission &amp; Consultation Fees
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <label className="block space-y-1">
                      <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">Vision Title</span>
                      <input
                        type="text"
                        value={about.visionTitle}
                        onChange={(e) => updateAbout({ visionTitle: e.target.value })}
                        className="w-full min-h-[42px] px-3 rounded-xl sunrise-input text-sm"
                      />
                    </label>
                    <label className="block space-y-1">
                      <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">Mission Title</span>
                      <input
                        type="text"
                        value={about.missionTitle}
                        onChange={(e) => updateAbout({ missionTitle: e.target.value })}
                        className="w-full min-h-[42px] px-3 rounded-xl sunrise-input text-sm"
                      />
                    </label>
                  </div>
                  <label className="block space-y-1">
                    <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">Vision Statement</span>
                    <textarea
                      rows={2}
                      value={about.visionText}
                      onChange={(e) => updateAbout({ visionText: e.target.value })}
                      className="w-full p-3 rounded-xl sunrise-input text-sm"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">Mission Statement</span>
                    <textarea
                      rows={2}
                      value={about.missionText}
                      onChange={(e) => updateAbout({ missionText: e.target.value })}
                      className="w-full p-3 rounded-xl sunrise-input text-sm"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">Fees Section Heading</span>
                    <input
                      type="text"
                      value={about.feesHeading}
                      onChange={(e) => updateAbout({ feesHeading: e.target.value })}
                      className="w-full min-h-[42px] px-3 rounded-xl sunrise-input text-sm"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">Fees Note</span>
                    <textarea
                      rows={3}
                      value={about.feesNote}
                      onChange={(e) => updateAbout({ feesNote: e.target.value })}
                      className="w-full p-3 rounded-xl sunrise-input text-sm"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">
                      Fee Tiers (one per line)
                    </span>
                    <textarea
                      rows={3}
                      value={about.feeTiers.join('\n')}
                      onChange={(e) =>
                        updateAbout({
                          feeTiers: e.target.value
                            .split('\n')
                            .map((s) => s.trim())
                            .filter(Boolean),
                        })
                      }
                      className="w-full p-3 rounded-xl sunrise-input text-sm"
                    />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                <div className="sunrise-glass rounded-3xl p-6 space-y-3">
                  <h3 className="font-display-admin text-xl text-[#1c1512] dark:text-[#faf3ed]">
                    Dr. Sahaj Shah Bio (About Page)
                  </h3>
                  <textarea
                    rows={7}
                    value={about.sahajBio}
                    onChange={(e) => updateAbout({ sahajBio: e.target.value })}
                    className="w-full p-3 rounded-xl sunrise-input text-sm"
                  />
                </div>
                <div className="sunrise-glass rounded-3xl p-6 space-y-3">
                  <h3 className="font-display-admin text-xl text-[#1c1512] dark:text-[#faf3ed]">
                    Dr. Pranita Shah Bio (About Page)
                  </h3>
                  <textarea
                    rows={7}
                    value={about.pranitaBio}
                    onChange={(e) => updateAbout({ pranitaBio: e.target.value })}
                    className="w-full p-3 rounded-xl sunrise-input text-sm"
                  />
                </div>
              </div>

              <div className="sunrise-glass rounded-3xl p-6 space-y-4">
                <h3 className="font-display-admin text-xl text-[#1c1512] dark:text-[#faf3ed]">
                  How a Consultation Unfolds ({about.consultationSteps.length} Steps)
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {about.consultationSteps.map((step, idx) => (
                    <div key={idx} className="rounded-2xl border border-white/10 bg-white/5 p-4 space-y-2">
                      <input
                        type="text"
                        value={step.title}
                        onChange={(e) => updateStepList('consultationSteps', idx, 'title', e.target.value)}
                        placeholder={`Step ${idx + 1} Title`}
                        className="w-full min-h-[38px] px-3 rounded-lg sunrise-input text-sm font-medium"
                      />
                      <textarea
                        rows={2}
                        value={step.body}
                        onChange={(e) => updateStepList('consultationSteps', idx, 'body', e.target.value)}
                        placeholder={`Step ${idx + 1} Description`}
                        className="w-full p-2.5 rounded-lg sunrise-input text-xs"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="sunrise-glass rounded-3xl p-6 space-y-4">
                <h3 className="font-display-admin text-xl text-[#1c1512] dark:text-[#faf3ed]">
                  Why We’re Unique &amp; Five-Point Process
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                  {about.uniquePoints.map((pt, idx) => (
                    <div key={idx} className="rounded-2xl border border-white/10 bg-white/5 p-4 space-y-2">
                      <input
                        type="text"
                        value={pt.title}
                        onChange={(e) => updateStepList('uniquePoints', idx, 'title', e.target.value)}
                        className="w-full min-h-[38px] px-3 rounded-lg sunrise-input text-sm font-medium"
                      />
                      <textarea
                        rows={3}
                        value={pt.body}
                        onChange={(e) => updateStepList('uniquePoints', idx, 'body', e.target.value)}
                        className="w-full p-2.5 rounded-lg sunrise-input text-xs"
                      />
                    </div>
                  ))}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
                  {about.fivePointSteps.map((pt, idx) => (
                    <div key={idx} className="rounded-2xl border border-white/10 bg-white/5 p-4 space-y-2">
                      <input
                        type="text"
                        value={pt.title}
                        onChange={(e) => updateStepList('fivePointSteps', idx, 'title', e.target.value)}
                        className="w-full min-h-[38px] px-3 rounded-lg sunrise-input text-sm font-medium"
                      />
                      <textarea
                        rows={3}
                        value={pt.body}
                        onChange={(e) => updateStepList('fivePointSteps', idx, 'body', e.target.value)}
                        className="w-full p-2.5 rounded-lg sunrise-input text-xs"
                      />
                    </div>
                  ))}
                </div>
              </div>

              <div className="sunrise-glass rounded-3xl p-6 space-y-4">
                <h3 className="font-display-admin text-xl text-[#1c1512] dark:text-[#faf3ed]">
                  First Consultation &amp; Why Choose Us
                </h3>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <label className="block space-y-1">
                    <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">First Visit Intro</span>
                    <textarea
                      rows={3}
                      value={about.firstVisitIntro}
                      onChange={(e) => updateAbout({ firstVisitIntro: e.target.value })}
                      className="w-full p-3 rounded-xl sunrise-input text-sm"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">
                      What to Expect Bullets (one per line)
                    </span>
                    <textarea
                      rows={4}
                      value={about.whatToExpect.join('\n')}
                      onChange={(e) =>
                        updateAbout({
                          whatToExpect: e.target.value
                            .split('\n')
                            .map((s) => s.trim())
                            .filter(Boolean),
                        })
                      }
                      className="w-full p-3 rounded-xl sunrise-input text-xs"
                    />
                  </label>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {about.whyChoosePoints.map((pt, idx) => (
                    <div key={idx} className="rounded-2xl border border-white/10 bg-white/5 p-4 space-y-2">
                      <input
                        type="text"
                        value={pt.title}
                        onChange={(e) => updateStepList('whyChoosePoints', idx, 'title', e.target.value)}
                        className="w-full min-h-[38px] px-3 rounded-lg sunrise-input text-sm font-medium"
                      />
                      <textarea
                        rows={2}
                        value={pt.body}
                        onChange={(e) => updateStepList('whyChoosePoints', idx, 'body', e.target.value)}
                        className="w-full p-2.5 rounded-lg sunrise-input text-xs"
                      />
                    </div>
                  ))}
                </div>
              </div>
            </form>
          );
        })()}

        {/* TERMS & CONDITIONS / POLICIES EDITOR TAB */}
        {tab === 'terms' && settings && (() => {
          const policies: PoliciesContentConfig = {
            ...DEFAULT_POLICIES_CONTENT,
            ...(settings.policiesContent || {}),
          };

          return (
            <form
              onSubmit={(e) => {
                e.preventDefault();
                saveAdminSettingsPatch(
                  { ...settings, policiesContent: policies },
                  'All policy pages saved and synced.',
                );
              }}
              className="space-y-6"
            >
              <div className="sunrise-glass rounded-3xl p-6 sm:p-7 flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="font-display-admin text-2xl text-[#1c1512] dark:text-[#faf3ed]">
                    Terms &amp; Policies
                  </h2>
                  <p className="text-xs text-[#6f5e53] dark:text-[#b49f92] mt-1">
                    Edit the content for each legal &amp; policy page below and click Save.
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      setSettings({
                        ...settings,
                        policiesContent: { ...DEFAULT_POLICIES_CONTENT },
                      })
                    }
                    className="min-h-[42px] px-4 py-2 rounded-full border border-[#D4AF37]/40 text-xs font-semibold text-[#5f4d41] dark:text-[#e7d3a1] hover:bg-white/10"
                  >
                    Reset Defaults
                  </button>
                  <button
                    type="submit"
                    disabled={savingPageContent}
                    className="min-h-[42px] px-6 py-2 sunrise-btn-primary text-xs font-semibold uppercase tracking-wider disabled:opacity-60"
                  >
                    {savingPageContent ? 'Saving...' : 'Save All Policies'}
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {POLICY_PAGES_META.map((page) => (
                  <div key={page.key} className="sunrise-glass rounded-3xl p-6 space-y-3 flex flex-col">
                    <div className="flex items-center justify-between gap-2">
                      <h3 className="font-display-admin text-xl text-[#1c1512] dark:text-[#faf3ed]">
                        {page.title}
                      </h3>
                      <code className="text-[11px] font-mono text-[#8a7768] dark:text-[#a89284]">
                        {page.path}
                      </code>
                    </div>
                    <textarea
                      rows={6}
                      value={policies[page.key] ?? DEFAULT_POLICIES_CONTENT[page.key]}
                      onChange={(e) =>
                        setSettings({
                          ...settings,
                          policiesContent: {
                            ...policies,
                            [page.key]: e.target.value,
                          },
                        })
                      }
                      placeholder={`Enter ${page.title} content...`}
                      className="w-full p-3.5 rounded-2xl sunrise-input text-sm leading-relaxed"
                    />
                    <div className="flex items-center justify-end pt-1">
                      <button
                        type="button"
                        disabled={savingPageContent}
                        onClick={() =>
                          saveAdminSettingsPatch(
                            {
                              ...settings,
                              policiesContent: {
                                ...policies,
                                [page.key]: policies[page.key] ?? DEFAULT_POLICIES_CONTENT[page.key],
                              },
                            },
                            `${page.title} saved to database.`,
                          )
                        }
                        className="min-h-[38px] px-5 py-1.5 sunrise-btn-primary text-xs font-semibold uppercase tracking-wider disabled:opacity-60"
                      >
                        {savingPageContent ? 'Saving...' : `Save ${page.title}`}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </form>
          );
        })()}

        {/* SETTINGS & COUPONS TAB */}
        {tab === 'settings' && settings && (
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const resp = await fetch('/api/admin/settings', {
                  method: 'PUT',
                  credentials: 'same-origin',
                  headers: buildApiHeaders(adminToken, {
                    'Content-Type': 'application/json',
                  }),
                  body: JSON.stringify(settings),
                });
                const d = await resp.json().catch(() => ({}));
                if (!resp.ok) {
                  showToast(d.error || 'Could not save clinic and shipping settings.');
                  return;
                }
                if (isVerifiedAdminSignedIn()) {
                  await saveSettingsToFirestore(d.settings || settings);
                }
                await refreshCatalog();
                showToast('Clinic and shipping settings saved.');
              }}
              className="sunrise-glass rounded-3xl p-6 sm:p-7 space-y-4"
            >
              <h2 className="font-display-admin text-2xl text-[#1c1512] dark:text-[#faf3ed]">Shipping, Tax &amp; Clinic Details</h2>
              <div className="space-y-3">
                <span className="block text-xs uppercase tracking-wider text-[#8a7768] dark:text-[#a89284] font-semibold">
                  Shipping Charges by Product Quantity (3 Tiers)
                </span>
                <div className="space-y-2.5">
                  {[0, 1, 2].map((idx) => {
                    const baseTiers =
                      settings.shippingTiers && settings.shippingTiers.length >= 3
                        ? settings.shippingTiers
                        : DEFAULT_SHIPPING_TIERS;
                    const tier = baseTiers[idx] || DEFAULT_SHIPPING_TIERS[idx];
                    const updateTier = (
                      patch: Partial<{ maxProducts: number; prepaidCharge: number; codCharge: number }>,
                    ) => {
                      const next = [0, 1, 2].map((i) => {
                        const existing = baseTiers[i] || DEFAULT_SHIPPING_TIERS[i];
                        if (i !== idx) return existing;
                        return {
                          maxProducts: patch.maxProducts ?? existing.maxProducts,
                          prepaidCharge: patch.prepaidCharge ?? existing.prepaidCharge,
                          codCharge: patch.codCharge ?? existing.codCharge,
                        };
                      });
                      setSettings({ ...settings, shippingTiers: next });
                    };
                    return (
                      <div key={idx} className="grid grid-cols-3 gap-2.5">
                        <label className="block space-y-1">
                          <span className="text-[11px] uppercase text-[#8a7768] dark:text-[#a89284]">
                            Tier {idx + 1} — Quantity
                          </span>
                          <input
                            type="number"
                            min={1}
                            value={tier.maxProducts}
                            onChange={(e) =>
                              updateTier({ maxProducts: Math.max(1, Number(e.target.value) || 1) })
                            }
                            className="w-full min-h-[44px] px-3 rounded-xl sunrise-input"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-[11px] uppercase text-[#8a7768] dark:text-[#a89284]">
                            Tier {idx + 1} — Prepaid (₹)
                          </span>
                          <input
                            type="number"
                            min={0}
                            value={tier.prepaidCharge}
                            onChange={(e) =>
                              updateTier({ prepaidCharge: Math.max(0, Number(e.target.value) || 0) })
                            }
                            className="w-full min-h-[44px] px-3 rounded-xl sunrise-input"
                          />
                        </label>
                        <label className="block space-y-1">
                          <span className="text-[11px] uppercase text-[#8a7768] dark:text-[#a89284]">
                            Tier {idx + 1} — COD (₹)
                          </span>
                          <input
                            type="number"
                            min={0}
                            value={tier.codCharge}
                            onChange={(e) =>
                              updateTier({ codCharge: Math.max(0, Number(e.target.value) || 0) })
                            }
                            className="w-full min-h-[44px] px-3 rounded-xl sunrise-input"
                          />
                        </label>
                      </div>
                    );
                  })}
                </div>
              </div>
              <div className="flex items-center justify-between gap-3 py-1">
                <span className="text-sm text-[#5c5049] dark:text-[#d6c2b6]">
                  Show Products on Website (OFF = Shop Coming Soon)
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={settings.showProductsOnWebsite !== false}
                  disabled={savingProductVisibility}
                  onClick={() => handleToggleShowProductsOnWebsite(settings.showProductsOnWebsite === false)}
                  className={`relative inline-flex items-center shrink-0 h-8 w-20 rounded-full p-1 transition-colors cursor-pointer disabled:opacity-50 ${
                    settings.showProductsOnWebsite !== false
                      ? 'bg-emerald-600 text-white'
                      : 'bg-zinc-400 dark:bg-zinc-700 text-white'
                  }`}
                >
                  <span
                    className={`inline-block w-6 h-6 rounded-full bg-white shadow transform transition-transform ${
                      settings.showProductsOnWebsite !== false ? 'translate-x-12' : 'translate-x-0'
                    }`}
                  />
                  <span
                    className={`absolute text-[10px] font-bold uppercase tracking-wider ${
                      settings.showProductsOnWebsite !== false ? 'left-2.5' : 'right-2.5'
                    }`}
                  >
                    {settings.showProductsOnWebsite !== false ? 'ON' : 'OFF'}
                  </span>
                </button>
              </div>
              <div className="flex items-center justify-between gap-3 py-1">
                <span className="text-sm text-[#5c5049] dark:text-[#d6c2b6]">
                  Enable Cash on Delivery (COD)
                </span>
                <button
                  type="button"
                  role="switch"
                  aria-checked={Boolean(settings.codEnabled)}
                  onClick={() => {
                    const nextCod = !settings.codEnabled;
                    const nextSettings = { ...settings, codEnabled: nextCod };
                    setSettings(nextSettings);
                    void saveAdminSettingsPatch(
                      nextSettings,
                      nextCod ? 'Cash on Delivery enabled.' : 'Cash on Delivery disabled.',
                    );
                  }}
                  className={`relative inline-flex items-center shrink-0 h-8 w-20 rounded-full p-1 transition-colors cursor-pointer ${
                    settings.codEnabled
                      ? 'bg-emerald-600 text-white'
                      : 'bg-zinc-400 dark:bg-zinc-700 text-white'
                  }`}
                >
                  <span
                    className={`inline-block w-6 h-6 rounded-full bg-white shadow transform transition-transform ${
                      settings.codEnabled ? 'translate-x-12' : 'translate-x-0'
                    }`}
                  />
                  <span
                    className={`absolute text-[10px] font-bold uppercase tracking-wider ${
                      settings.codEnabled ? 'left-2.5' : 'right-2.5'
                    }`}
                  >
                    {settings.codEnabled ? 'ON' : 'OFF'}
                  </span>
                </button>
              </div>
              <label className="block space-y-1">
                <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">Confirmed Clinic Hours</span>
                <input
                  value={settings.clinicHours}
                  onChange={(e) => setSettings({ ...settings, clinicHours: e.target.value })}
                  className="w-full min-h-[44px] px-3 rounded-xl sunrise-input"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">Complete Clinic Address</span>
                <input
                  value={settings.clinicAddress}
                  onChange={(e) => setSettings({ ...settings, clinicAddress: e.target.value })}
                  className="w-full min-h-[44px] px-3 rounded-xl sunrise-input"
                />
              </label>
              <label className="block space-y-1">
                <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">Verified Google Maps Link</span>
                <input
                  value={settings.googleMapsUrl}
                  onChange={(e) => setSettings({ ...settings, googleMapsUrl: e.target.value })}
                  className="w-full min-h-[44px] px-3 rounded-xl sunrise-input"
                />
              </label>
              <button
                type="submit"
                className="min-h-[44px] px-6 py-2.5 rounded-xl sunrise-btn-coral text-xs uppercase tracking-[0.12em]"
              >
                Save Settings
              </button>
            </form>

            {/* THE APOTHECARY FEATURED PRODUCTS & PRE-ORDER MANAGER */}
            <div className="sunrise-glass rounded-3xl p-6 sm:p-7 space-y-5">
              <div className="space-y-1">
                <h2 className="font-display-admin text-2xl text-[#1c1512] dark:text-[#faf3ed] flex items-center gap-2">
                  <ShoppingBag className="w-5 h-5 text-[#394C9A]" />
                  The Apothecary Section (Products / Pre-Order)
                </h2>
                <p className="text-sm text-[#5c5049] dark:text-[#d6c2b6]">
                  Choose whether The Apothecary section on the homepage displays the 3 featured products or the Pre-Order Countdown timer.
                </p>
              </div>

              {/* Mode Selector */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                {[
                  { key: 'products' as const, label: 'Show 3 Featured Products' },
                  { key: 'preorder' as const, label: 'Show Pre-Order Countdown' },
                ].map((opt) => {
                  const active = (settings.apothecaryMode || 'products') === opt.key;
                  return (
                    <button
                      key={opt.key}
                      type="button"
                      onClick={() => setSettings({ ...settings, apothecaryMode: opt.key })}
                      className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-semibold uppercase tracking-wider border transition ${
                        active
                          ? 'bg-[#6b4423] text-white border-[#6b4423] dark:bg-[#D4AF37] dark:text-[#1A0D20] dark:border-[#D4AF37]'
                          : 'bg-white/60 dark:bg-white/5 border-[#d8cdc2] dark:border-white/15 text-[#1c1512] dark:text-[#faf3ed]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  );
                })}
              </div>

              {(settings.apothecaryMode || 'products') === 'preorder' ? (
                <div className="rounded-2xl border border-[#d8cdc2] dark:border-white/15 p-4 bg-white/40 dark:bg-white/[0.03] space-y-3">
                  <label className="block space-y-1">
                    <span className="text-xs uppercase font-semibold text-[#8a7768] dark:text-[#a89284]">
                      Pre-Order Start Date &amp; Time (Countdown Target)
                    </span>
                    <input
                      type="datetime-local"
                      value={settings.apothecaryPreorderDate || ''}
                      onChange={(e) =>
                        setSettings({ ...settings, apothecaryPreorderDate: e.target.value })
                      }
                      className="w-full min-h-[44px] px-3 rounded-xl sunrise-input text-sm"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs uppercase font-semibold text-[#8a7768] dark:text-[#a89284]">
                      Headline Text
                    </span>
                    <input
                      type="text"
                      value={settings.apothecaryPreorderHeadline ?? 'The wait ends soon.'}
                      onChange={(e) =>
                        setSettings({ ...settings, apothecaryPreorderHeadline: e.target.value })
                      }
                      placeholder="The wait ends soon."
                      className="w-full min-h-[44px] px-3 rounded-xl sunrise-input text-sm"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs uppercase font-semibold text-[#8a7768] dark:text-[#a89284]">
                      Subtitle Text
                    </span>
                    <input
                      type="text"
                      value={settings.apothecaryPreorderSubtitle ?? 'Pre order starts in'}
                      onChange={(e) =>
                        setSettings({ ...settings, apothecaryPreorderSubtitle: e.target.value })
                      }
                      placeholder="Pre order starts in"
                      className="w-full min-h-[44px] px-3 rounded-xl sunrise-input text-sm"
                    />
                  </label>
                </div>
              ) : (
                <div className="space-y-3">
                  {[0, 1, 2].map((slotIndex) => {
                    const currentFeatured = settings.featuredProductIds || ['prod-acid-shanti', 'prod-ashwagandha-ghan-tablet', 'prod-blissmaya'];
                    const selectedId = currentFeatured[slotIndex] || '';
                    return (
                      <label key={slotIndex} className="block space-y-1">
                        <span className="text-xs uppercase font-semibold text-[#8a7768] dark:text-[#a89284]">
                          Apothecary Card #{slotIndex + 1}
                        </span>
                        <select
                          value={selectedId}
                          onChange={(e) => {
                            const nextIds = [...currentFeatured];
                            nextIds[slotIndex] = e.target.value;
                            setSettings({ ...settings, featuredProductIds: nextIds.filter(Boolean) });
                          }}
                          className="w-full min-h-[44px] px-3 rounded-xl sunrise-input text-sm"
                        >
                          <option value="">-- Choose Product --</option>
                          {products.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.name} ({p.category}) {p.price !== null ? `₹${p.price}` : '[Price TBA]'}
                            </option>
                          ))}
                        </select>
                      </label>
                    );
                  })}
                </div>
              )}

              <div className="pt-2 flex items-center justify-between gap-3">
                {(settings.apothecaryMode || 'products') === 'products' ? (
                  <button
                    type="button"
                    onClick={async () => {
                      const defaultFeatured = ['prod-acid-shanti', 'prod-ashwagandha-ghan-tablet', 'prod-blissmaya'];
                      const updated = { ...settings, featuredProductIds: defaultFeatured };
                      await saveAdminSettingsPatch(updated, 'Default Apothecary products restored.');
                    }}
                    className="min-h-[40px] px-4 py-1.5 rounded-xl sunrise-btn-glass text-xs uppercase tracking-wider"
                  >
                    Reset Defaults
                  </button>
                ) : (
                  <span />
                )}
                <button
                  type="button"
                  disabled={savingPageContent}
                  onClick={() =>
                    saveAdminSettingsPatch(
                      settings,
                      'The Apothecary section settings saved and synced.',
                    )
                  }
                  className="min-h-[44px] px-6 py-2.5 rounded-xl sunrise-btn-coral text-xs uppercase tracking-[0.12em] disabled:opacity-60"
                >
                  {savingPageContent ? 'Saving...' : 'Save Apothecary Selection'}
                </button>
              </div>
            </div>

            {/* COMING SOON SHOWCASE (1–3 CUSTOM PNG/IMAGES & COMPACT COPY) */}
            <div className="lg:col-span-2 sunrise-glass rounded-3xl p-6 sm:p-7 space-y-5">
              {(() => {
                const cs = settings.comingSoon || {
                  enabled: true,
                  count: 1 as const,
                  headlineTop: 'A NEW HERBAL FORMULA IS',
                  headlineAccent: 'COMING SOON',
                  subtitle: 'Rooted in Ayurveda. Crafted with care.',
                  badgeText: 'COMING SOON',
                  ctaText: 'Notify Me',
                  imageUrls: [],
                  productIds: [],
                };
                const updateCs = (patch: Partial<typeof cs>) => {
                  setSettings((prev) =>
                    prev
                      ? {
                          ...prev,
                          comingSoon: { ...(prev.comingSoon || cs), ...patch },
                        }
                      : prev,
                  );
                };

                return (
                  <>
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-white/25 dark:border-white/10 pb-4">
                      <div>
                        <h2 className="font-display-admin text-2xl text-[#1c1512] dark:text-[#faf3ed] flex items-center gap-2">
                          <Sparkles className="w-5 h-5 text-[#394C9A]" />
                          Coming Soon Showcase (Home Page)
                        </h2>
                        <p className="text-sm text-[#5c5049] dark:text-[#d6c2b6]">
                          Upload a custom PNG or image (transparent PNG recommended) and customize the text for the minimal Coming Soon section.
                        </p>
                      </div>
                      <div className="inline-flex items-center gap-2.5 shrink-0">
                        <span className="text-xs font-semibold text-[#1c1512] dark:text-[#faf3ed]">
                          Show on Home Page
                        </span>
                        <button
                          type="button"
                          role="switch"
                          aria-checked={cs.enabled !== false}
                          onClick={() => {
                            const nextEnabled = cs.enabled === false;
                            const nextCs = { ...cs, enabled: nextEnabled };
                            updateCs({ enabled: nextEnabled });
                            void saveAdminSettingsPatch(
                              { ...settings, comingSoon: nextCs },
                              nextEnabled
                                ? 'Coming Soon showcase turned ON.'
                                : 'Coming Soon showcase turned OFF.',
                            );
                          }}
                          className={`relative inline-flex items-center shrink-0 h-8 w-20 rounded-full p-1 transition-colors cursor-pointer ${
                            cs.enabled !== false
                              ? 'bg-emerald-600 text-white'
                              : 'bg-zinc-400 dark:bg-zinc-700 text-white'
                          }`}
                        >
                          <span
                            className={`inline-block w-6 h-6 rounded-full bg-white shadow transform transition-transform ${
                              cs.enabled !== false ? 'translate-x-12' : 'translate-x-0'
                            }`}
                          />
                          <span
                            className={`absolute text-[10px] font-bold uppercase tracking-wider ${
                              cs.enabled !== false ? 'left-2.5' : 'right-2.5'
                            }`}
                          >
                            {cs.enabled !== false ? 'ON' : 'OFF'}
                          </span>
                        </button>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                      <label className="block space-y-1">
                        <span className="text-xs uppercase font-semibold text-[#8a7768] dark:text-[#a89284]">
                          Headline Top
                        </span>
                        <input
                          type="text"
                          value={cs.headlineTop}
                          onChange={(e) => updateCs({ headlineTop: e.target.value })}
                          placeholder="A NEW HERBAL FORMULA IS"
                          className="w-full min-h-[44px] px-3 rounded-xl sunrise-input text-sm"
                        />
                      </label>

                      <label className="block space-y-1">
                        <span className="text-xs uppercase font-semibold text-[#8a7768] dark:text-[#a89284]">
                          Gold Accent Headline
                        </span>
                        <input
                          type="text"
                          value={cs.headlineAccent}
                          onChange={(e) => updateCs({ headlineAccent: e.target.value })}
                          placeholder="COMING SOON"
                          className="w-full min-h-[44px] px-3 rounded-xl sunrise-input text-sm"
                        />
                      </label>

                      <label className="block space-y-1">
                        <span className="text-xs uppercase font-semibold text-[#8a7768] dark:text-[#a89284]">
                          Button Text
                        </span>
                        <input
                          type="text"
                          value={cs.ctaText}
                          onChange={(e) => updateCs({ ctaText: e.target.value })}
                          placeholder="Notify Me"
                          className="w-full min-h-[44px] px-3 rounded-xl sunrise-input text-sm"
                        />
                      </label>

                      <label className="block space-y-1 md:col-span-3">
                        <span className="text-xs uppercase font-semibold text-[#8a7768] dark:text-[#a89284]">
                          Italic Subtitle
                        </span>
                        <input
                          type="text"
                          value={cs.subtitle}
                          onChange={(e) => updateCs({ subtitle: e.target.value })}
                          placeholder="Rooted in Ayurveda. Crafted with care."
                          className="w-full min-h-[44px] px-3 rounded-xl sunrise-input text-sm"
                        />
                      </label>
                    </div>

                    {(() => {
                      const currentUrl = (cs.imageUrls || [])[0] || '';
                      return (
                        <div className="rounded-2xl border border-white/25 dark:border-white/10 p-4 space-y-3 bg-white/20 dark:bg-white/5">
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs uppercase font-semibold text-[#8a7768] dark:text-[#a89284]">
                              Coming Soon Image / PNG
                            </span>
                            {currentUrl && (
                              <button
                                type="button"
                                onClick={() => updateCs({ imageUrls: [] })}
                                className="text-[11px] text-red-700 dark:text-rose-400 font-medium"
                              >
                                Clear
                              </button>
                            )}
                          </div>

                          <div className="flex flex-col sm:flex-row items-center gap-4">
                            {currentUrl && (
                              <div className="w-28 h-28 rounded-xl bg-[#240D2D] flex items-center justify-center p-2 overflow-hidden shrink-0">
                                <img
                                  src={currentUrl}
                                  alt="Coming soon preview"
                                  className="max-h-full max-w-full object-contain"
                                />
                              </div>
                            )}

                            <div className="flex-1 w-full space-y-2.5">
                              <label className="block">
                                <span className="inline-flex items-center justify-center px-4 min-h-[40px] rounded-xl sunrise-btn-glass text-xs font-semibold cursor-pointer">
                                  Upload PNG / Image
                                </span>
                                <input
                                  type="file"
                                  accept="image/*"
                                  className="hidden"
                                  onChange={async (e) => {
                                    const file = e.target.files?.[0];
                                    if (!file) return;
                                    await handleImageUpload(file, (url) => {
                                      updateCs({ imageUrls: [url], count: 1 });
                                    });
                                  }}
                                />
                              </label>

                              <input
                                type="text"
                                value={currentUrl}
                                onChange={(e) =>
                                  updateCs({
                                    imageUrls: e.target.value ? [e.target.value] : [],
                                    count: 1,
                                  })
                                }
                                placeholder="Or paste /db-image/... or PNG URL"
                                className="w-full min-h-[38px] px-3 rounded-xl sunrise-input text-xs"
                              />
                            </div>
                          </div>
                        </div>
                      );
                    })()}

                    <div className="flex justify-end pt-2">
                      <button
                        type="button"
                        onClick={async () => {
                          const resp = await fetch('/api/admin/settings', {
                            method: 'PUT',
                            credentials: 'same-origin',
                            headers: buildApiHeaders(adminToken, {
                              'Content-Type': 'application/json',
                            }),
                            body: JSON.stringify(settings),
                          });
                          if (!resp.ok) {
                            showToast('Could not save Coming Soon settings.');
                            return;
                          }
                          const d = await resp.json().catch(() => ({}));
                          if (isVerifiedAdminSignedIn()) {
                            await saveSettingsToFirestore(d.settings || settings);
                          }
                          await refreshCatalog();
                          showToast('Coming Soon showcase updated on homepage.');
                        }}
                        className="min-h-[44px] px-6 py-2.5 rounded-xl sunrise-btn-coral text-xs uppercase tracking-[0.12em]"
                      >
                        Save Coming Soon Showcase
                      </button>
                    </div>
                  </>
                );
              })()}
            </div>

            {/* CLINICAL LEADERSHIP — DOCTOR PROFILES & PORTRAITS */}
            <div
              id="clinical-leadership-portraits"
              className="lg:col-span-2 sunrise-glass rounded-3xl p-6 sm:p-7 space-y-5"
            >
              <div className="space-y-1 border-b border-white/25 dark:border-white/10 pb-4">
                <h2 className="font-display-admin text-2xl text-[#1c1512] dark:text-[#faf3ed] flex items-center gap-2">
                  <Stethoscope className="w-5 h-5 text-[#394C9A]" />
                  Clinical Leadership — Doctor Profiles &amp; Portraits
                </h2>
                <p className="text-sm text-[#5c5049] dark:text-[#d6c2b6]">
                  Edit doctor names, roles, qualifications, biographies, focus areas, and portraits. Click Save Profile &amp; Portrait to store both text and image in the database immediately.
                </p>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                {(['doc-sahaj', 'doc-pranita'] as const).map((docId) => {
                  const docMeta = doctors.find((d) => d.id === docId);
                  const fallbackName =
                    docMeta?.name ||
                    (docId === 'doc-sahaj' ? 'Dr. Sahaj S. Shah' : 'Dr. Pranita S. Shah');
                  const fallbackRole =
                    docMeta?.role ||
                    (docId === 'doc-sahaj'
                      ? 'Founder & Director — Atmiya Ayurveda'
                      : 'Co-Founder — Atmiya Ayurveda');
                  const fallbackPhoto =
                    settings.doctorPhotos && docId in settings.doctorPhotos
                      ? settings.doctorPhotos[docId] ?? ''
                      : docMeta?.photoUrl ?? '';
                  const draft = doctorDrafts[docId] || {
                    name: fallbackName,
                    role: fallbackRole,
                    title: docMeta?.title || '',
                    qualificationsText: (docMeta?.qualifications || []).join('\n'),
                    bio: docMeta?.bio || '',
                    consultationFocusText: (docMeta?.consultationFocus || []).join('\n'),
                    photoUrl: fallbackPhoto,
                  };
                  const updateDraft = (patch: Partial<typeof draft>) => {
                    setDoctorDrafts((prev) => ({
                      ...prev,
                      [docId]: { ...draft, ...patch },
                    }));
                  };
                  const initials = docId === 'doc-sahaj' ? 'Dr. S.S.' : 'Dr. P.S.';
                  const currentPhoto = draft.photoUrl;
                  const isBusy =
                    doctorPhotoUploading === docId || savingDoctorPhotoId === docId;

                  return (
                    <div
                      key={docId}
                      className="sunrise-glass-soft rounded-2xl p-5 space-y-5 border border-white/20 dark:border-white/10"
                    >
                      <div className="flex flex-col sm:flex-row gap-5 items-start">
                        <div className="w-28 sm:w-32 aspect-[4/5] rounded-2xl overflow-hidden shrink-0 border border-white/25 bg-gradient-to-b from-[#3E132D]/90 to-[#220718]/95 flex flex-col items-center justify-center text-center shadow-md">
                          {currentPhoto ? (
                            <img
                              src={currentPhoto}
                              alt={draft.name || fallbackName}
                              referrerPolicy="no-referrer"
                              className="w-full h-full object-cover object-top"
                            />
                          ) : (
                            <div className="p-3 space-y-1">
                              <span className="inline-flex w-12 h-12 rounded-full border border-[#E4AA91]/40 items-center justify-center font-editorial text-sm font-semibold text-[#FDEEDA] bg-[#E4AA91]/15">
                                {initials}
                              </span>
                              <p className="text-[10px] text-[#E4AA91]/85 leading-tight">
                                No Portrait
                              </p>
                            </div>
                          )}
                        </div>

                        <div className="flex-1 w-full space-y-3">
                          <div>
                            <p className="text-[11px] uppercase tracking-wider font-semibold text-[#394C9A] dark:text-[#5B6EC4]">
                              {draft.role || fallbackRole}
                            </p>
                            <h3 className="font-display-admin text-xl text-[#1c1512] dark:text-[#faf3ed]">
                              {draft.name || fallbackName}
                            </h3>
                          </div>

                          <div className="flex flex-wrap items-center gap-2">
                            <label className="inline-flex items-center gap-2 min-h-[40px] px-4 py-2 rounded-xl sunrise-btn-coral text-xs uppercase tracking-wider font-semibold cursor-pointer">
                              <Upload className="w-3.5 h-3.5" />
                              {doctorPhotoUploading === docId
                                ? 'Uploading...'
                                : currentPhoto
                                ? 'Replace Portrait'
                                : 'Upload Portrait'}
                              <input
                                type="file"
                                accept="image/png,image/jpeg,image/webp"
                                disabled={isBusy}
                                className="hidden"
                                onChange={async (e) => {
                                  const file = e.target.files?.[0];
                                  e.currentTarget.value = '';
                                  if (!file) return;
                                  setDoctorPhotoUploading(docId);
                                  try {
                                    await handleImageUpload(file, async (url) => {
                                      updateDraft({ photoUrl: url });
                                      await handleSaveDoctorProfile(docId, url);
                                    });
                                  } finally {
                                    setDoctorPhotoUploading(null);
                                  }
                                }}
                              />
                            </label>

                            {currentPhoto && (
                              <button
                                type="button"
                                disabled={isBusy}
                                onClick={async () => {
                                  updateDraft({ photoUrl: '' });
                                  await handleSaveDoctorProfile(docId, null);
                                }}
                                className="min-h-[40px] px-3.5 py-2 rounded-xl sunrise-btn-glass text-xs text-rose-700 dark:text-rose-300 font-semibold disabled:opacity-50"
                              >
                                Remove
                              </button>
                            )}
                          </div>

                          <input
                            type="text"
                            value={currentPhoto}
                            onChange={(e) => {
                              const val = e.target.value;
                              updateDraft({ photoUrl: val });
                              setSettings({
                                ...settings,
                                doctorPhotos: {
                                  ...(settings.doctorPhotos || {}),
                                  [docId]: val,
                                },
                              });
                            }}
                            placeholder="Portrait URL (/db-image/..., /uploads/..., or https://...)"
                            className="w-full min-h-[38px] px-3 rounded-xl sunrise-input text-xs"
                          />
                        </div>
                      </div>

                      <div className="space-y-3 pt-3 border-t border-white/15">
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <label className="block space-y-1">
                            <span className="text-[11px] uppercase font-semibold text-[#8a7768] dark:text-[#a89284]">
                              Doctor Name
                            </span>
                            <input
                              type="text"
                              value={draft.name}
                              onChange={(e) => updateDraft({ name: e.target.value })}
                              className="w-full min-h-[40px] px-3 rounded-xl sunrise-input text-sm"
                            />
                          </label>
                          <label className="block space-y-1">
                            <span className="text-[11px] uppercase font-semibold text-[#8a7768] dark:text-[#a89284]">
                              Role Badge
                            </span>
                            <input
                              type="text"
                              value={draft.role}
                              onChange={(e) => updateDraft({ role: e.target.value })}
                              className="w-full min-h-[40px] px-3 rounded-xl sunrise-input text-sm"
                            />
                          </label>
                        </div>

                        <label className="block space-y-1">
                          <span className="text-[11px] uppercase font-semibold text-[#8a7768] dark:text-[#a89284]">
                            Clinical Title
                          </span>
                          <input
                            type="text"
                            value={draft.title}
                            onChange={(e) => updateDraft({ title: e.target.value })}
                            className="w-full min-h-[40px] px-3 rounded-xl sunrise-input text-sm"
                          />
                        </label>

                        <label className="block space-y-1">
                          <span className="text-[11px] uppercase font-semibold text-[#8a7768] dark:text-[#a89284]">
                            Biography
                          </span>
                          <textarea
                            rows={3}
                            value={draft.bio}
                            onChange={(e) => updateDraft({ bio: e.target.value })}
                            className="w-full px-3 py-2 rounded-xl sunrise-input text-sm"
                          />
                        </label>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                          <label className="block space-y-1">
                            <span className="text-[11px] uppercase font-semibold text-[#8a7768] dark:text-[#a89284]">
                              Qualifications (one per line)
                            </span>
                            <textarea
                              rows={3}
                              value={draft.qualificationsText}
                              onChange={(e) => updateDraft({ qualificationsText: e.target.value })}
                              className="w-full px-3 py-2 rounded-xl sunrise-input text-xs"
                            />
                          </label>
                          <label className="block space-y-1">
                            <span className="text-[11px] uppercase font-semibold text-[#8a7768] dark:text-[#a89284]">
                              Consultation Focus (one per line)
                            </span>
                            <textarea
                              rows={3}
                              value={draft.consultationFocusText}
                              onChange={(e) =>
                                updateDraft({ consultationFocusText: e.target.value })
                              }
                              className="w-full px-3 py-2 rounded-xl sunrise-input text-xs"
                            />
                          </label>
                        </div>

                        <div className="flex justify-end pt-1">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => handleSaveDoctorProfile(docId)}
                            className="min-h-[44px] px-5 py-2.5 rounded-xl sunrise-btn-coral text-xs uppercase tracking-[0.12em] font-semibold disabled:opacity-50"
                          >
                            {savingDoctorPhotoId === docId
                              ? 'Saving to Database...'
                              : 'Save Profile & Portrait'}
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="sunrise-glass rounded-3xl p-6 sm:p-7 space-y-6">
              <div>
                <h2 className="font-display-admin text-2xl text-[#1c1512] dark:text-[#faf3ed]">Coupon Codes (Once Per Account)</h2>
                <p className="text-xs text-[#8a7768] dark:text-[#b8a395] mt-1">
                  Each coupon can be redeemed once per customer ID/email. Checkout coupons work only on store orders; Consultation coupons work only on appointment bookings.
                </p>
              </div>

              {/* Checkout Coupons Section */}
              <div className="space-y-3 pt-2 border-t border-white/30 dark:divide-white/10">
                <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#394C9A] dark:text-[#5B6EC4]">
                  Checkout Coupons (Store Orders Only)
                </h3>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const couponPayload = {
                      code: newCouponCode.trim().toUpperCase(),
                      type: newCouponType,
                      value: Math.max(1, Number(newCouponValue)),
                      minSubtotal: Math.max(0, Number(newCouponMin)),
                      active: true,
                      scope: 'checkout' as const,
                    };
                    const resp = await fetch('/api/admin/coupons', {
                      method: 'POST',
                      credentials: 'same-origin',
                      headers: buildApiHeaders(adminToken, {
                        'Content-Type': 'application/json',
                      }),
                      body: JSON.stringify(couponPayload),
                    });
                    if (!resp.ok) {
                      const errData = await resp.json().catch(() => ({}));
                      showToast(errData.error || 'Could not add checkout coupon.');
                      return;
                    }
                    if (isVerifiedAdminSignedIn()) {
                      await saveCouponToFirestore(couponPayload);
                    }
                    showToast(`Checkout coupon ${couponPayload.code} added.`);
                    setNewCouponCode('');
                    await loadDashboard();
                  }}
                  className="grid grid-cols-2 gap-3"
                >
                  <input
                    required
                    placeholder="Code (e.g. WELCOME10)"
                    value={newCouponCode}
                    onChange={(e) => setNewCouponCode(e.target.value)}
                    className="min-h-[44px] px-3 rounded-xl sunrise-input"
                  />
                  <select
                    value={newCouponType}
                    onChange={(e) => setNewCouponType(e.target.value as 'percent' | 'flat')}
                    className="min-h-[44px] px-3 rounded-xl sunrise-input"
                  >
                    <option value="percent">Percent (%)</option>
                    <option value="flat">Flat (₹)</option>
                  </select>
                  <input
                    type="number"
                    min="1"
                    placeholder="Value"
                    value={newCouponValue}
                    onChange={(e) => setNewCouponValue(e.target.value)}
                    className="min-h-[44px] px-3 rounded-xl sunrise-input"
                  />
                  <input
                    type="number"
                    min="0"
                    placeholder="Min Subtotal ₹"
                    value={newCouponMin}
                    onChange={(e) => setNewCouponMin(e.target.value)}
                    className="min-h-[44px] px-3 rounded-xl sunrise-input"
                  />
                  <button
                    type="submit"
                    className="col-span-2 min-h-[44px] rounded-xl sunrise-btn-coral text-xs uppercase tracking-[0.1em]"
                  >
                    Add Checkout Coupon
                  </button>
                </form>

                <div className="divide-y divide-white/30 dark:divide-white/10">
                  {coupons
                    .filter((c) => (c.scope || 'checkout') === 'checkout')
                    .map((c) => (
                      <div key={c.code} className="py-2.5 flex justify-between items-center text-sm text-[#5c5049] dark:text-[#d6c2b6]">
                        <span>
                          <strong className="text-[#1c1512] dark:text-[#faf3ed]">{c.code}</strong> ·{' '}
                          {c.type === 'percent' ? `${c.value}% off` : `₹${c.value} off`} (min ₹
                          {c.minSubtotal})
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            const resp = await fetch(`/api/admin/coupons/${c.code}`, {
                              method: 'DELETE',
                              credentials: 'same-origin',
                              headers: buildApiHeaders(adminToken),
                            });
                            if (resp.ok && isVerifiedAdminSignedIn()) {
                              await deleteCouponFromFirestore(c.code);
                            }
                            await loadDashboard();
                          }}
                          className="text-xs text-red-700 dark:text-rose-400"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  {coupons.filter((c) => (c.scope || 'checkout') === 'checkout').length === 0 && (
                    <p className="py-2 text-xs text-[#8a7768] dark:text-[#b8a395]">No checkout coupons added.</p>
                  )}
                </div>
              </div>

              {/* Consultation Coupons Section */}
              <div className="space-y-3 pt-4 border-t border-white/30 dark:border-white/10">
                <h3 className="text-xs font-semibold uppercase tracking-[0.14em] text-[#394C9A] dark:text-[#5B6EC4]">
                  Consultation Coupons (Appointments Only)
                </h3>
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    const couponPayload = {
                      code: newConsultCouponCode.trim().toUpperCase(),
                      type: newConsultCouponType,
                      value: Math.max(1, Number(newConsultCouponValue)),
                      minSubtotal: Math.max(0, Number(newConsultCouponMin)),
                      active: true,
                      scope: 'consultation' as const,
                    };
                    const resp = await fetch('/api/admin/coupons', {
                      method: 'POST',
                      credentials: 'same-origin',
                      headers: buildApiHeaders(adminToken, {
                        'Content-Type': 'application/json',
                      }),
                      body: JSON.stringify(couponPayload),
                    });
                    if (!resp.ok) {
                      const errData = await resp.json().catch(() => ({}));
                      showToast(errData.error || 'Could not add consultation coupon.');
                      return;
                    }
                    if (isVerifiedAdminSignedIn()) {
                      await saveCouponToFirestore(couponPayload);
                    }
                    showToast(`Consultation coupon ${couponPayload.code} added.`);
                    setNewConsultCouponCode('');
                    await loadDashboard();
                  }}
                  className="grid grid-cols-2 gap-3"
                >
                  <input
                    required
                    placeholder="Code (e.g. CONSULT10)"
                    value={newConsultCouponCode}
                    onChange={(e) => setNewConsultCouponCode(e.target.value)}
                    className="min-h-[44px] px-3 rounded-xl sunrise-input"
                  />
                  <select
                    value={newConsultCouponType}
                    onChange={(e) => setNewConsultCouponType(e.target.value as 'percent' | 'flat')}
                    className="min-h-[44px] px-3 rounded-xl sunrise-input"
                  >
                    <option value="percent">Percent (%)</option>
                    <option value="flat">Flat (₹)</option>
                  </select>
                  <input
                    type="number"
                    min="1"
                    placeholder="Value"
                    value={newConsultCouponValue}
                    onChange={(e) => setNewConsultCouponValue(e.target.value)}
                    className="min-h-[44px] px-3 rounded-xl sunrise-input"
                  />
                  <input
                    type="number"
                    min="0"
                    placeholder="Min Fee ₹"
                    value={newConsultCouponMin}
                    onChange={(e) => setNewConsultCouponMin(e.target.value)}
                    className="min-h-[44px] px-3 rounded-xl sunrise-input"
                  />
                  <button
                    type="submit"
                    className="col-span-2 min-h-[44px] rounded-xl sunrise-btn-coral text-xs uppercase tracking-[0.1em]"
                  >
                    Add Consultation Coupon
                  </button>
                </form>

                <div className="divide-y divide-white/30 dark:divide-white/10">
                  {coupons
                    .filter((c) => c.scope === 'consultation')
                    .map((c) => (
                      <div key={c.code} className="py-2.5 flex justify-between items-center text-sm text-[#5c5049] dark:text-[#d6c2b6]">
                        <span>
                          <strong className="text-[#1c1512] dark:text-[#faf3ed]">{c.code}</strong> ·{' '}
                          {c.type === 'percent' ? `${c.value}% off` : `₹${c.value} off`} (min ₹
                          {c.minSubtotal})
                        </span>
                        <button
                          type="button"
                          onClick={async () => {
                            const resp = await fetch(`/api/admin/coupons/${c.code}`, {
                              method: 'DELETE',
                              credentials: 'same-origin',
                              headers: buildApiHeaders(adminToken),
                            });
                            if (resp.ok && isVerifiedAdminSignedIn()) {
                              await deleteCouponFromFirestore(c.code);
                            }
                            await loadDashboard();
                          }}
                          className="text-xs text-red-700 dark:text-rose-400"
                        >
                          Remove
                        </button>
                      </div>
                    ))}
                  {coupons.filter((c) => c.scope === 'consultation').length === 0 && (
                    <p className="py-2 text-xs text-[#8a7768] dark:text-[#b8a395]">No consultation coupons added.</p>
                  )}
                </div>
              </div>
            </div>

            <div className="lg:col-span-2 sunrise-glass rounded-3xl p-6 sm:p-7 space-y-4">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="font-display-admin text-2xl text-[#1c1512] dark:text-[#faf3ed] flex items-center gap-2">
                    <Mail className="w-5 h-5 text-[#394C9A]" />
                    Order &amp; Consultation Email Alerts
                  </h2>
                  <p className="text-sm text-[#5c5049] dark:text-[#d6c2b6]">
                    All completed purchases and consultation booking enquiries send full customer, item, address, and contact details to{' '}
                    <strong className="text-[#1c1512] dark:text-[#faf3ed]">{emailConfig?.targetEmail || 'atmiyaayurveda@gmail.com'}</strong>.
                  </p>
                </div>
                <button
                  type="button"
                  disabled={sendingTestEmail}
                  onClick={async () => {
                    setSendingTestEmail(true);
                    setTestEmailFeedback(null);
                    try {
                      const resp = await fetch('/api/admin/test-email', {
                        method: 'POST',
                        credentials: 'same-origin',
                        headers: buildApiHeaders(adminToken),
                      });
                      const d = await resp.json();
                      if (resp.ok && d.ok) {
                        setTestEmailFeedback({
                          ok: true,
                          message: d.message || 'Test email sent successfully.',
                        });
                        showToast('Test notification email sent.');
                      } else {
                        setTestEmailFeedback({
                          ok: false,
                          message: d.error || 'Email delivery failed.',
                        });
                      }
                    } catch {
                      setTestEmailFeedback({
                        ok: false,
                        message: 'Could not reach server to test email delivery.',
                      });
                    } finally {
                      setSendingTestEmail(false);
                    }
                  }}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl sunrise-btn-coral text-xs uppercase tracking-[0.12em] disabled:opacity-50 shrink-0"
                >
                  {sendingTestEmail ? 'Sending Test...' : 'Send Test Email'}
                </button>
              </div>

              <div className="sunrise-glass-soft rounded-2xl p-4 text-xs text-[#5c5049] dark:text-[#d6c2b6] space-y-1.5">
                <p>
                  <strong className="text-[#1c1512] dark:text-[#faf3ed]">Server Email Status:</strong>{' '}
                  {emailConfig?.configured
                    ? `Active (${emailConfig.provider === 'gmail_smtp' ? 'Gmail SMTP' : emailConfig.provider})`
                    : 'Not yet configured — configure server environment secrets to enable live Gmail delivery'}
                </p>
                <p>
                  To send live emails via Gmail without exposing credentials in the browser, add{' '}
                  <code>SMTP_USER</code> (e.g. <code>atmiyaayurveda@gmail.com</code>) and{' '}
                  <code>SMTP_PASS</code> (a 16-character Google Account App Password generated with 2-Step Verification enabled) in the AI Studio Secrets panel.
                </p>
              </div>

              {testEmailFeedback && (
                <p
                  className={`text-sm font-medium ${
                    testEmailFeedback.ok ? 'text-[#394C9A] dark:text-[#5B6EC4]' : 'text-red-700 dark:text-rose-400'
                  }`}
                >
                  {testEmailFeedback.message}
                </p>
              )}
            </div>

            {/* IMPACT & COUNTING NUMBERS SECTION */}
            <div className="lg:col-span-2 sunrise-glass rounded-3xl p-6 sm:p-7 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/30 dark:border-white/10">
                <div>
                  <h2 className="font-display-admin text-2xl text-[#1c1512] dark:text-[#faf3ed] flex items-center gap-2">
                    <Sparkles className="w-5 h-5 text-[#394C9A]" />
                    Impact &amp; Counting Numbers
                  </h2>
                  <p className="text-sm text-[#5c5049] dark:text-[#d6c2b6] mt-0.5">
                    Customize the live animated counter milestones and labels shown on the storefront homepage.
                  </p>
                </div>
                <div className="flex items-center gap-2 flex-wrap">
                  <button
                    type="button"
                    onClick={() => {
                      setSettings({
                        ...settings,
                        impactStats: [
                          { id: 'customers', value: '25K+', label: 'Happy Customers' },
                          { id: 'cities', value: '6+', label: 'Cities' },
                          { id: 'associations', value: '6+', label: 'Associations' },
                          { id: 'experience', value: '15+', label: 'Years Experience' },
                        ],
                      });
                      showToast('Default numbers restored. Click Save to persist.');
                    }}
                    className="min-h-[40px] px-3.5 py-1.5 rounded-xl sunrise-btn-glass text-xs uppercase tracking-[0.08em]"
                  >
                    Reset Defaults
                  </button>
                  <button
                    type="button"
                    disabled={Boolean(settings.impactStats && settings.impactStats.length >= 6)}
                    onClick={() => {
                      const cur = settings.impactStats && settings.impactStats.length > 0
                        ? settings.impactStats
                        : [
                            { id: 'customers', value: '25K+', label: 'Happy Customers' },
                            { id: 'cities', value: '6+', label: 'Cities' },
                            { id: 'associations', value: '6+', label: 'Associations' },
                            { id: 'experience', value: '15+', label: 'Years Experience' },
                          ];
                      setSettings({
                        ...settings,
                        impactStats: [
                          ...cur,
                          {
                            id: `stat-${Date.now()}`,
                            value: '100+',
                            label: 'New Milestone',
                          },
                        ],
                      });
                    }}
                    className="min-h-[40px] px-3.5 py-1.5 rounded-xl sunrise-btn-coral text-xs uppercase tracking-[0.08em] disabled:opacity-50"
                  >
                    + Add Milestone
                  </button>
                </div>
              </div>

              {/* Grid of editable stat items */}
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
                {(settings.impactStats && settings.impactStats.length > 0
                  ? settings.impactStats
                  : [
                      { id: 'customers', value: '25K+', label: 'Happy Customers' },
                      { id: 'cities', value: '6+', label: 'Cities' },
                      { id: 'associations', value: '6+', label: 'Associations' },
                      { id: 'experience', value: '15+', label: 'Years Experience' },
                    ]
                ).map((stat, idx) => (
                  <div
                    key={stat.id || idx}
                    className="sunrise-glass-soft rounded-2xl p-4 space-y-3 relative flex flex-col justify-between border border-white/20 dark:border-white/10"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold tracking-wider uppercase text-[#8a7768] dark:text-[#a89284]">
                        Counter #{idx + 1}
                      </span>
                      {((settings.impactStats?.length ?? 4) > 1) && (
                        <button
                          type="button"
                          onClick={() => {
                            const cur = settings.impactStats && settings.impactStats.length > 0
                              ? settings.impactStats
                              : [
                                  { id: 'customers', value: '25K+', label: 'Happy Customers' },
                                  { id: 'cities', value: '6+', label: 'Cities' },
                                  { id: 'associations', value: '6+', label: 'Associations' },
                                  { id: 'experience', value: '15+', label: 'Years Experience' },
                                ];
                            const updated = cur.filter((_, i) => i !== idx);
                            setSettings({ ...settings, impactStats: updated });
                          }}
                          className="text-red-600 dark:text-rose-400 hover:opacity-80 p-1"
                          title="Remove counter"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    <div className="space-y-3">
                      <label className="block space-y-1">
                        <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">
                          Number / Suffix (e.g. 25K+, 6+, 15+)
                        </span>
                        <input
                          type="text"
                          value={stat.value}
                          onChange={(e) => {
                            const cur = [
                              ...(settings.impactStats && settings.impactStats.length > 0
                                ? settings.impactStats
                                : [
                                    { id: 'customers', value: '25K+', label: 'Happy Customers' },
                                    { id: 'cities', value: '6+', label: 'Cities' },
                                    { id: 'associations', value: '6+', label: 'Associations' },
                                    { id: 'experience', value: '15+', label: 'Years Experience' },
                                  ]),
                            ];
                            cur[idx] = { ...cur[idx], value: e.target.value };
                            setSettings({ ...settings, impactStats: cur });
                          }}
                          placeholder="e.g. 25K+"
                          className="w-full min-h-[40px] px-3 font-bold text-lg rounded-xl sunrise-input"
                        />
                      </label>

                      <label className="block space-y-1">
                        <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">
                          Label Text
                        </span>
                        <input
                          type="text"
                          value={stat.label}
                          onChange={(e) => {
                            const cur = [
                              ...(settings.impactStats && settings.impactStats.length > 0
                                ? settings.impactStats
                                : [
                                    { id: 'customers', value: '25K+', label: 'Happy Customers' },
                                    { id: 'cities', value: '6+', label: 'Cities' },
                                    { id: 'associations', value: '6+', label: 'Associations' },
                                    { id: 'experience', value: '15+', label: 'Years Experience' },
                                  ]),
                            ];
                            cur[idx] = { ...cur[idx], label: e.target.value };
                            setSettings({ ...settings, impactStats: cur });
                          }}
                          placeholder="e.g. Happy Customers"
                          className="w-full min-h-[40px] px-3 text-sm rounded-xl sunrise-input"
                        />
                      </label>
                    </div>

                    {/* Live Preview Card matching liquid glass aesthetic */}
                    <div className="mt-2 p-3 rounded-xl bg-gradient-to-b from-[#3E132D]/90 to-[#220718]/95 border border-white/20 text-center shadow-md relative overflow-hidden">
                      <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-white/[0.08] to-transparent" />
                      <div className="text-[10px] tracking-wider uppercase text-[#E4AA91] mb-0.5">Live Glass Preview</div>
                      <div className="font-bold text-2xl text-[#FFF8EE] leading-none drop-shadow-sm font-editorial">{stat.value || '0'}</div>
                      <div className="text-xs font-semibold uppercase tracking-wider text-[#E4AA91] mt-1 truncate">{stat.label || 'Label'}</div>
                    </div>
                  </div>
                ))}
              </div>

              <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-2">
                <p className="text-xs text-[#8a7768] dark:text-[#a89284]">
                  Changes are instantly previewed in the cards above and will animate smoothly on the storefront once saved.
                </p>
                <button
                  type="button"
                  onClick={async () => {
                    const statsToSave =
                      settings.impactStats && settings.impactStats.length > 0
                        ? settings.impactStats
                        : [
                            { id: 'customers', value: '25K+', label: 'Happy Customers' },
                            { id: 'cities', value: '6+', label: 'Cities' },
                            { id: 'associations', value: '6+', label: 'Associations' },
                            { id: 'experience', value: '15+', label: 'Years Experience' },
                          ];
                    const updatedSettings = { ...settings, impactStats: statsToSave };
                    const resp = await fetch('/api/admin/settings', {
                      method: 'PUT',
                      credentials: 'same-origin',
                      headers: buildApiHeaders(adminToken, {
                        'Content-Type': 'application/json',
                      }),
                      body: JSON.stringify(updatedSettings),
                    });
                    const d = await resp.json().catch(() => ({}));
                    if (resp.ok && isVerifiedAdminSignedIn()) {
                      await saveSettingsToFirestore(d.settings || updatedSettings);
                    }
                    setSettings(d.settings || updatedSettings);
                    await refreshCatalog();
                    showToast('Counting numbers saved and updated on homepage!');
                  }}
                  className="min-h-[44px] px-6 py-2.5 rounded-xl sunrise-btn-coral text-xs uppercase tracking-[0.12em] shrink-0"
                >
                  Save Counting Numbers
                </button>
              </div>
            </div>
          </div>
        )}

        {/* ASSESSMENT RESULTS TAB */}
        {tab === 'assessments' && (
          <div className="space-y-6">
            <div className="sunrise-card rounded-[28px] p-6 sm:p-8 space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h2 className="font-editorial text-2xl text-[#392448]">
                    Assessment Results ({assessmentResults.length})
                  </h2>
                  <p className="text-xs text-[#6B5A7A] mt-1">
                    Submitted Ayurvedic and wellness self-assessment reports with date, time, user name, and PDF download.
                  </p>
                </div>
                <div className="relative w-full sm:w-72">
                  <Search className="w-4 h-4 text-[#8C7A9B] absolute left-3.5 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={assessmentSearch}
                    onChange={(e) => setAssessmentSearch(e.target.value)}
                    placeholder="Search user or assessment..."
                    className="w-full min-h-[40px] pl-9 pr-4 py-2 rounded-xl ivory-input text-xs"
                  />
                </div>
              </div>

              {assessmentResults.length === 0 ? (
                <div className="rounded-2xl border border-[#E8DFD0] bg-[#FFFCF5]/60 p-10 text-center text-sm text-[#6B5A7A]">
                  No assessment results recorded yet.
                </div>
              ) : (
                <div className="space-y-3">
                  {assessmentResults
                    .filter((r) => {
                      const q = assessmentSearch.trim().toLowerCase();
                      if (!q) return true;
                      return (
                        r.userName.toLowerCase().includes(q) ||
                        (r.userEmail || '').toLowerCase().includes(q) ||
                        r.participant.name.toLowerCase().includes(q) ||
                        r.assessmentTitle.toLowerCase().includes(q) ||
                        r.summaryText.toLowerCase().includes(q)
                      );
                    })
                    .map((r) => (
                      <div
                        key={r.id}
                        className="rounded-2xl border border-[#E8DFD0] bg-[#FFFCF5]/80 p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4"
                      >
                        <div className="space-y-1.5">
                          <div className="flex flex-wrap items-center gap-2 text-[11px] font-nav uppercase tracking-[0.12em] text-[#7A658B]">
                            <span className="font-semibold text-[#392448]">
                              {new Date(r.createdAt).toLocaleString('en-IN', {
                                dateStyle: 'medium',
                                timeStyle: 'short',
                              })}
                            </span>
                            <span>•</span>
                            <span className="font-semibold text-[#50345F]">
                              User: {r.userName}
                              {r.userEmail ? ` (${r.userEmail})` : ''}
                            </span>
                            {r.participant.name && r.participant.name !== r.userName && (
                              <>
                                <span>•</span>
                                <span>Participant: {r.participant.name}</span>
                              </>
                            )}
                          </div>
                          <h3 className="font-editorial text-xl text-[#392448]">{r.assessmentTitle}</h3>
                          <p className="text-xs text-[#50345F] leading-relaxed">{r.summaryText}</p>
                        </div>

                        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                          <button
                            type="button"
                            onClick={() => downloadAssessmentPdf(r)}
                            className="min-h-[40px] px-4 py-2 rounded-xl sunrise-btn-coral text-xs uppercase tracking-[0.1em] inline-flex items-center gap-1.5"
                          >
                            <Download className="w-3.5 h-3.5" /> Result PDF
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const res = await fetch(`/api/admin/assessment-results/${encodeURIComponent(r.id)}`, {
                                method: 'DELETE',
                                credentials: 'same-origin',
                                headers: buildApiHeaders(adminToken),
                              });
                              if (res.ok) {
                                setAssessmentResults((prev) => prev.filter((item) => item.id !== r.id));
                                showToast('Assessment result removed.');
                              }
                            }}
                            className="min-h-[40px] px-3 py-2 rounded-xl border border-red-300 text-red-600 hover:bg-red-50 text-xs inline-flex items-center gap-1"
                            title="Delete assessment result"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    ))}
                </div>
              )}
            </div>
          </div>
        )}

        {/* GALLERY & TESTIMONIALS TAB */}
        {tab === 'gallery' && settings && (() => {
          const galleryList: GalleryItem[] = Array.isArray(settings.galleryItems)
            ? settings.galleryItems
            : [];

          const resetGalleryForm = () => {
            setGalEditingId(null);
            setGalMediaType('image');
            setGalUrl('');
            setGalTitle('');
            setGalPersonName('');
            setGalCategory('Testimonial');
            setGalCaption('');
            setGalPublished(true);
          };

          const handleUploadGalleryMedia = async (file: File) => {
            const isVideo = file.type.startsWith('video/');
            const isImage = file.type.startsWith('image/');
            if (!isVideo && !isImage) {
              showToast('Please select an image (PNG/JPEG/WebP) or video (MP4/WebM/MOV) file.');
              return;
            }
            if (isImage && file.size > 12 * 1024 * 1024) {
              showToast('Image size must not exceed 12 MB.');
              return;
            }
            if (isVideo && file.size > 8 * 1024 * 1024) {
              showToast('Direct video upload is limited to 8 MB. For larger videos, paste a YouTube or MP4 URL.');
              return;
            }
            setGalUploading(true);
            try {
              let dataUrl = '';
              if (isImage) {
                const compressed = await compressImageToDataUrl(file);
                dataUrl = compressed.dataUrl;
                setGalMediaType('image');
              } else {
                setGalMediaType('video');
                dataUrl = await new Promise<string>((resolve, reject) => {
                  const reader = new FileReader();
                  reader.onload = () => resolve(String(reader.result || ''));
                  reader.onerror = () => reject(new Error('Failed to read video file.'));
                  reader.readAsDataURL(file);
                });
              }

              const mediaId = `gal-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
              const resp = await fetch('/api/admin/upload-media', {
                method: 'POST',
                credentials: 'same-origin',
                headers: buildApiHeaders(adminToken, { 'Content-Type': 'application/json' }),
                body: JSON.stringify({ dataUrl, id: mediaId }),
              });
              const d = await resp.json().catch(() => ({}));
              if (resp.ok && d.url) {
                setGalUrl(d.url);
                showToast(`${isVideo ? 'Video' : 'Image'} uploaded! Fill in the title and save to publish.`);
              } else {
                showToast(d.error || `Upload failed (${resp.status}).`);
              }
            } catch (err) {
              showToast(err instanceof Error ? err.message : 'Error uploading media.');
            } finally {
              setGalUploading(false);
            }
          };

          const handleSaveGalleryItem = async (e: React.FormEvent) => {
            e.preventDefault();
            const cleanUrl = galUrl.trim();
            const cleanTitle = galTitle.trim();
            if (!cleanUrl || !cleanTitle) {
              showToast('Please upload/enter a media URL and a title.');
              return;
            }
            let nextList: GalleryItem[];
            if (galEditingId) {
              nextList = galleryList.map((item) =>
                item.id === galEditingId
                  ? {
                      ...item,
                      mediaType: galMediaType,
                      url: cleanUrl,
                      title: cleanTitle,
                      personName: galPersonName.trim() || undefined,
                      category: galCategory,
                      caption: galCaption.trim() || undefined,
                      published: galPublished,
                    }
                  : item,
              );
            } else {
              const newItem: GalleryItem = {
                id: `gal-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
                mediaType: galMediaType,
                url: cleanUrl,
                title: cleanTitle,
                personName: galPersonName.trim() || undefined,
                category: galCategory,
                caption: galCaption.trim() || undefined,
                published: galPublished,
                createdAt: new Date().toISOString(),
              };
              nextList = [newItem, ...galleryList];
            }
            await saveAdminSettingsPatch(
              { ...settings, galleryItems: nextList },
              galEditingId ? 'Gallery item updated.' : 'Gallery item added and published.',
            );
            resetGalleryForm();
          };

          const handleToggleGalleryPublished = async (id: string) => {
            const nextList = galleryList.map((item) =>
              item.id === id ? { ...item, published: item.published === false } : item,
            );
            await saveAdminSettingsPatch(
              { ...settings, galleryItems: nextList },
              'Gallery visibility updated.',
            );
          };

          const handleDeleteGalleryItem = async (id: string) => {
            const nextList = galleryList.filter((item) => item.id !== id);
            await saveAdminSettingsPatch(
              { ...settings, galleryItems: nextList },
              'Gallery item deleted.',
            );
            if (galEditingId === id) resetGalleryForm();
          };

          const handleMoveGalleryItem = async (idx: number, dir: -1 | 1) => {
            const target = idx + dir;
            if (target < 0 || target >= galleryList.length) return;
            const nextList = [...galleryList];
            const [moved] = nextList.splice(idx, 1);
            nextList.splice(target, 0, moved);
            await saveAdminSettingsPatch(
              { ...settings, galleryItems: nextList },
              'Gallery order updated.',
            );
          };

          const visibleGallery = galleryList.filter((item) =>
            galFilter === 'all' ? true : item.mediaType === galFilter,
          );

          return (
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
              <form
                onSubmit={handleSaveGalleryItem}
                className="lg:col-span-5 sunrise-glass rounded-3xl p-6 sm:p-7 space-y-4 h-fit"
              >
                <div className="flex items-center justify-between gap-2">
                  <div>
                    <h2 className="font-display-admin text-2xl text-[#1c1512] dark:text-[#faf3ed]">
                      {galEditingId ? 'Edit Gallery Item' : 'Add Gallery Media'}
                    </h2>
                    <p className="text-xs text-[#6f5e53] dark:text-[#b49f92] mt-0.5">
                      Upload testimonial videos, patient photos, or clinic moments for <code className="font-mono">/gallery</code>.
                    </p>
                  </div>
                  <a
                    href="/gallery"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 text-xs font-semibold text-[#6b4423] dark:text-[#E7D3A1] hover:underline"
                  >
                    View Page <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>

                {/* Media Type Toggle */}
                <div className="grid grid-cols-2 gap-2">
                  {(['image', 'video'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setGalMediaType(t)}
                      className={`min-h-[42px] rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 border transition ${
                        galMediaType === t
                          ? 'bg-[#6b4423] text-white border-[#6b4423] dark:bg-[#D4AF37] dark:text-[#1A0D20] dark:border-[#D4AF37]'
                          : 'bg-white/60 dark:bg-white/5 border-[#d8cdc2] dark:border-white/15 text-[#1c1512] dark:text-[#faf3ed]'
                      }`}
                    >
                      {t === 'image' ? <ImageIcon className="w-4 h-4" /> : <Film className="w-4 h-4" />}
                      {t === 'image' ? 'Image / Photo' : 'Video / Testimonial'}
                    </button>
                  ))}
                </div>

                {/* Upload Zone */}
                <div className="rounded-2xl border border-dashed border-[#c99b4f]/60 p-4 bg-white/40 dark:bg-white/[0.03] space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[#1c1512] dark:text-[#faf3ed]">
                      {galMediaType === 'video' ? 'Upload Video (MP4/WebM/MOV, max 8 MB)' : 'Upload Image (PNG/JPEG/WebP, max 12 MB)'}
                    </span>
                    <label className="cursor-pointer inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full bg-[#6b4423] text-white dark:bg-[#D4AF37] dark:text-[#1A0D20] text-xs font-semibold hover:opacity-90">
                      <Upload className="w-3.5 h-3.5" />
                      {galUploading ? 'Uploading...' : `Choose ${galMediaType === 'video' ? 'Video' : 'Image'}`}
                      <input
                        type="file"
                        accept={galMediaType === 'video' ? 'video/mp4,video/webm,video/quicktime' : 'image/png,image/jpeg,image/webp'}
                        disabled={galUploading}
                        onChange={(e) => {
                          const file = e.target.files?.[0];
                          if (file) handleUploadGalleryMedia(file);
                          e.target.value = '';
                        }}
                        className="hidden"
                      />
                    </label>
                  </div>
                  <input
                    type="text"
                    value={galUrl}
                    onChange={(e) => setGalUrl(e.target.value)}
                    placeholder={
                      galMediaType === 'video'
                        ? 'Or paste YouTube / Vimeo / direct MP4 URL...'
                        : 'Or paste image URL (/db-image/... or https://...)'
                    }
                    className="w-full px-3.5 py-2.5 rounded-xl bg-white/80 dark:bg-black/30 border border-[#d8cdc2] dark:border-white/15 text-xs text-[#1c1512] dark:text-[#faf3ed]"
                  />
                </div>

                <div className="space-y-3">
                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#6f5e53] dark:text-[#b49f92] mb-1">
                      Title *
                    </label>
                    <input
                      type="text"
                      required
                      value={galTitle}
                      onChange={(e) => setGalTitle(e.target.value)}
                      placeholder="e.g., Chronic Migraine & Digestive Recovery Story"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/80 dark:bg-black/30 border border-[#d8cdc2] dark:border-white/15 text-sm text-[#1c1512] dark:text-[#faf3ed]"
                    />
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#6f5e53] dark:text-[#b49f92] mb-1">
                        Category
                      </label>
                      <select
                        value={galCategory}
                        onChange={(e) => setGalCategory(e.target.value as GalleryItem['category'])}
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white/80 dark:bg-black/30 border border-[#d8cdc2] dark:border-white/15 text-sm text-[#1c1512] dark:text-[#faf3ed]"
                      >
                        <option value="Testimonial">Testimonial</option>
                        <option value="Clinic & Care">Clinic &amp; Care</option>
                        <option value="Formulations">Formulations</option>
                        <option value="Events">Events</option>
                      </select>
                    </div>
                    <div>
                      <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#6f5e53] dark:text-[#b49f92] mb-1">
                        Patient / Person Name (Optional)
                      </label>
                      <input
                        type="text"
                        value={galPersonName}
                        onChange={(e) => setGalPersonName(e.target.value)}
                        placeholder="e.g., Meera K., Mumbai"
                        className="w-full px-3.5 py-2.5 rounded-xl bg-white/80 dark:bg-black/30 border border-[#d8cdc2] dark:border-white/15 text-sm text-[#1c1512] dark:text-[#faf3ed]"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="block text-[11px] font-semibold uppercase tracking-wider text-[#6f5e53] dark:text-[#b49f92] mb-1">
                      Caption / Description (Optional)
                    </label>
                    <textarea
                      rows={3}
                      value={galCaption}
                      onChange={(e) => setGalCaption(e.target.value)}
                      placeholder="Short note or patient feedback..."
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/80 dark:bg-black/30 border border-[#d8cdc2] dark:border-white/15 text-sm text-[#1c1512] dark:text-[#faf3ed]"
                    />
                  </div>

                  <label className="flex items-center gap-2.5 text-xs font-medium text-[#1c1512] dark:text-[#faf3ed] cursor-pointer">
                    <input
                      type="checkbox"
                      checked={galPublished}
                      onChange={(e) => setGalPublished(e.target.checked)}
                      className="w-4 h-4 accent-[#D4AF37]"
                    />
                    Live on public Gallery page
                  </label>
                </div>

                <div className="flex flex-wrap gap-2.5 pt-2">
                  <button
                    type="submit"
                    disabled={galUploading}
                    className="flex-1 min-h-[44px] px-5 py-2.5 rounded-full bg-[#6b4423] text-white dark:bg-[#D4AF37] dark:text-[#1A0D20] text-xs font-bold uppercase tracking-wider hover:opacity-90 disabled:opacity-50"
                  >
                    {galEditingId ? 'Save Changes' : 'Add to Gallery'}
                  </button>
                  {galEditingId && (
                    <button
                      type="button"
                      onClick={resetGalleryForm}
                      className="min-h-[44px] px-4 py-2.5 rounded-full border border-[#d8cdc2] dark:border-white/20 text-xs font-semibold text-[#1c1512] dark:text-[#faf3ed]"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>

              {/* Right Column: Existing Gallery Media */}
              <div className="lg:col-span-7 space-y-4">
                <div className="sunrise-glass rounded-3xl p-5 flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h3 className="font-display-admin text-xl text-[#1c1512] dark:text-[#faf3ed]">
                      Gallery Items ({galleryList.length})
                    </h3>
                    <p className="text-xs text-[#6f5e53] dark:text-[#b49f92]">
                      Toggle Live/Hidden or reorder how testimonials and photos appear.
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {(['all', 'video', 'image'] as const).map((f) => (
                      <button
                        key={f}
                        type="button"
                        onClick={() => setGalFilter(f)}
                        className={`px-3 py-1.5 rounded-full text-xs font-semibold capitalize ${
                          galFilter === f
                            ? 'bg-[#6b4423] text-white dark:bg-[#D4AF37] dark:text-[#1A0D20]'
                            : 'bg-white/50 dark:bg-white/5 text-[#6f5e53] dark:text-[#b49f92]'
                        }`}
                      >
                        {f}
                      </button>
                    ))}
                  </div>
                </div>

                {visibleGallery.length === 0 ? (
                  <div className="sunrise-glass rounded-3xl p-10 text-center text-sm text-[#6f5e53] dark:text-[#b49f92]">
                    No gallery items yet. Upload an image or testimonial video on the left!
                  </div>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    {visibleGallery.map((item) => {
                      const fullIdx = galleryList.findIndex((g) => g.id === item.id);
                      const isLive = item.published !== false;
                      return (
                        <div
                          key={item.id}
                          className="sunrise-glass rounded-2xl overflow-hidden border border-white/15 flex flex-col justify-between"
                        >
                          <div className="relative aspect-video bg-black/80">
                            {item.mediaType === 'video' ? (
                              item.url.includes('youtube.com') || item.url.includes('youtu.be') || item.url.includes('vimeo.com') ? (
                                <div className="w-full h-full flex flex-col items-center justify-center text-xs text-[#E7D3A1] p-4 text-center gap-1.5">
                                  <Film className="w-7 h-7 text-[#D4AF37]" />
                                  <span className="font-semibold">Embedded Video Link</span>
                                  <span className="truncate max-w-full opacity-75">{item.url}</span>
                                </div>
                              ) : (
                                <video
                                  src={item.url}
                                  controls
                                  preload="metadata"
                                  className="w-full h-full object-cover"
                                />
                              )
                            ) : (
                              <img
                                src={item.url}
                                alt={item.title}
                                className="w-full h-full object-cover"
                              />
                            )}
                            <span className="absolute top-2 left-2 px-2.5 py-0.5 rounded-full bg-black/75 text-[10px] font-semibold uppercase tracking-wider text-[#E7D3A1]">
                              {item.mediaType} · {item.category}
                            </span>
                          </div>

                          <div className="p-4 space-y-2.5">
                            <div>
                              <h4 className="font-semibold text-sm text-[#1c1512] dark:text-[#faf3ed] line-clamp-1">
                                {item.title}
                              </h4>
                              {item.personName && (
                                <p className="text-xs text-[#6b4423] dark:text-[#D4AF37] font-medium">
                                  — {item.personName}
                                </p>
                              )}
                              {item.caption && (
                                <p className="text-xs text-[#6f5e53] dark:text-[#b49f92] line-clamp-2 mt-1">
                                  {item.caption}
                                </p>
                              )}
                            </div>

                            <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-black/10 dark:border-white/10">
                              <button
                                type="button"
                                onClick={() => handleToggleGalleryPublished(item.id)}
                                className={`px-3 py-1 rounded-full text-[11px] font-bold ${
                                  isLive
                                    ? 'bg-emerald-500/20 text-emerald-700 dark:text-emerald-300 border border-emerald-500/35'
                                    : 'bg-amber-500/15 text-amber-700 dark:text-amber-300 border border-amber-500/30'
                                }`}
                              >
                                {isLive ? 'Live' : 'Hidden'}
                              </button>

                              <div className="flex items-center gap-1.5">
                                <button
                                  type="button"
                                  disabled={fullIdx <= 0}
                                  onClick={() => handleMoveGalleryItem(fullIdx, -1)}
                                  className="px-2 py-1 rounded-lg text-xs border border-black/10 dark:border-white/15 disabled:opacity-30"
                                  title="Move Up"
                                >
                                  ↑
                                </button>
                                <button
                                  type="button"
                                  disabled={fullIdx < 0 || fullIdx >= galleryList.length - 1}
                                  onClick={() => handleMoveGalleryItem(fullIdx, 1)}
                                  className="px-2 py-1 rounded-lg text-xs border border-black/10 dark:border-white/15 disabled:opacity-30"
                                  title="Move Down"
                                >
                                  ↓
                                </button>
                                <button
                                  type="button"
                                  onClick={() => {
                                    setGalEditingId(item.id);
                                    setGalMediaType(item.mediaType);
                                    setGalUrl(item.url);
                                    setGalTitle(item.title);
                                    setGalPersonName(item.personName || '');
                                    setGalCategory(item.category);
                                    setGalCaption(item.caption || '');
                                    setGalPublished(item.published !== false);
                                  }}
                                  className="px-2.5 py-1 rounded-lg text-xs font-semibold border border-black/15 dark:border-white/20"
                                >
                                  Edit
                                </button>
                                <button
                                  type="button"
                                  onClick={() => handleDeleteGalleryItem(item.id)}
                                  className="p-1.5 rounded-lg text-rose-500 hover:bg-rose-500/10"
                                  aria-label={`Delete ${item.title}`}
                                >
                                  <Trash2 className="w-3.5 h-3.5" />
                                </button>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          );
        })()}

        {/* JOURNAL TAB */}
        {tab === 'journal' && (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (editingArticle) {
                  const resp = await fetch(`/api/admin/articles/${editingArticle.id}`, {
                    method: 'PUT',
                    credentials: 'same-origin',
                    headers: buildApiHeaders(adminToken, {
                      'Content-Type': 'application/json',
                    }),
                    body: JSON.stringify({
                      title: artTitle,
                      category: artCat,
                      excerpt: artExcerpt,
                      body: artBody,
                      imageUrl: artImageUrl.trim() || undefined,
                    }),
                  });
                  if (resp.ok) {
                    const d = await resp.json().catch(() => ({}));
                    const updatedArt = d.article || {
                      ...editingArticle,
                      title: artTitle,
                      category: artCat,
                      excerpt: artExcerpt,
                      content: artBody.split(/\n\n+/).filter(Boolean),
                      imageUrl: artImageUrl.trim() || undefined,
                    };
                    if (isVerifiedAdminSignedIn()) {
                      await saveArticleToFirestore(updatedArt);
                    }
                    setEditingArticle(null);
                    setArtTitle('');
                    setArtExcerpt('');
                    setArtBody('');
                    setArtImageUrl('');
                    await loadDashboard();
                    await refreshCatalog();
                    showToast('Journal article updated.');
                  } else {
                    showToast('Failed to update article.');
                  }
                } else {
                  const resp = await fetch('/api/admin/articles', {
                    method: 'POST',
                    credentials: 'same-origin',
                    headers: buildApiHeaders(adminToken, {
                      'Content-Type': 'application/json',
                    }),
                    body: JSON.stringify({
                      title: artTitle,
                      category: artCat,
                      excerpt: artExcerpt,
                      body: artBody,
                      imageUrl: artImageUrl.trim() || undefined,
                    }),
                  });
                  if (resp.ok) {
                    const d = await resp.json().catch(() => ({}));
                    const createdArt = d.article || d.articles?.[0];
                    if (isVerifiedAdminSignedIn() && createdArt) {
                      await saveArticleToFirestore(createdArt);
                    }
                    setArtTitle('');
                    setArtExcerpt('');
                    setArtBody('');
                    setArtImageUrl('');
                    await loadDashboard();
                    await refreshCatalog();
                    showToast('Journal article published.');
                  } else {
                    showToast('Failed to publish article.');
                  }
                }
              }}
              className={`lg:col-span-5 sunrise-glass rounded-3xl p-6 sm:p-7 space-y-4 ${
                editingArticle ? 'border-2 border-[#394C9A]/50 ring-2 ring-[#394C9A]/20' : ''
              }`}
            >
              <div className="flex items-center justify-between pb-2 border-b border-white/20 dark:border-white/10">
                <div>
                  <h2 className="font-display-admin text-2xl text-[#1c1512] dark:text-[#faf3ed]">
                    {editingArticle ? 'Edit Essay & Photo' : 'Publish Journal Article'}
                  </h2>
                  <p className="text-xs text-[#8a7768] dark:text-[#a89284]">
                    {editingArticle
                      ? `Editing: ${editingArticle.title.slice(0, 32)}...`
                      : 'Articles appear in the Botanical Journal with optional hero image.'}
                  </p>
                </div>
                {editingArticle && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingArticle(null);
                      setArtTitle('');
                      setArtCat('Ayurvedic Education');
                      setArtExcerpt('');
                      setArtBody('');
                      setArtImageUrl('');
                    }}
                    className="min-h-[36px] px-3 py-1 rounded-xl sunrise-btn-glass text-xs uppercase tracking-wider"
                  >
                    Cancel
                  </button>
                )}
              </div>

              <label className="block space-y-1">
                <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">
                  Article Title *
                </span>
                <input
                  required
                  placeholder="e.g. Understanding Prakriti and Vikriti"
                  value={artTitle}
                  onChange={(e) => setArtTitle(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl sunrise-input"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">
                  Category
                </span>
                <input
                  placeholder="e.g. Ayurvedic Education"
                  value={artCat}
                  onChange={(e) => setArtCat(e.target.value)}
                  className="w-full min-h-[44px] px-3 rounded-xl sunrise-input"
                />
              </label>

              {/* OPTIONAL ESSAY HERO IMAGE */}
              <div className="sunrise-glass-soft rounded-2xl p-4 space-y-3 border border-white/20 dark:border-white/10">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wider text-[#8a7768] dark:text-[#a89284] flex items-center gap-1.5">
                    <ImageIcon className="w-3.5 h-3.5 text-[#394C9A]" />
                    Essay Hero Image (Optional)
                  </span>
                  {artImageUrl && (
                    <button
                      type="button"
                      onClick={() => setArtImageUrl('')}
                      className="text-[11px] text-red-600 dark:text-rose-400 hover:underline inline-flex items-center gap-1"
                    >
                      <Trash2 className="w-3 h-3" />
                      Remove
                    </button>
                  )}
                </div>

                <p className="text-[11px] text-[#8a7768] dark:text-[#a89284] leading-relaxed">
                  When added, this image displays <strong>first at the very top</strong> when readers open the essay.
                </p>

                {artImageUrl ? (
                  <div className="relative aspect-[16/9] rounded-xl overflow-hidden border border-white/20 bg-black/20 shadow-inner group">
                    <img
                      src={artImageUrl}
                      alt="Essay Hero Preview"
                      className="w-full h-full object-cover"
                    />
                    <div className="absolute bottom-2 left-2 right-2 bg-black/60 backdrop-blur-sm px-2.5 py-1 rounded-lg text-[10px] text-white/90 truncate">
                      Image attached · Opens first before text
                    </div>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <label className="relative flex flex-col items-center justify-center p-4 border-2 border-dashed border-white/30 dark:border-white/15 rounded-xl cursor-pointer hover:border-[#394C9A]/50 transition-colors bg-white/5">
                      <Upload className="w-5 h-5 text-[#394C9A] mb-1" />
                      <span className="text-xs text-[#5c5049] dark:text-[#d6c2b6] font-medium text-center">
                        {artUploading ? 'Compressing & uploading...' : 'Upload Image File (WebP, PNG, JPG)'}
                      </span>
                      <span className="text-[10px] text-[#8a7768] dark:text-[#a89284] mt-0.5">
                        Recommended aspect ratio 16:9 or 21:9
                      </span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp"
                        disabled={artUploading}
                        onChange={async (e) => {
                          const file = e.target.files?.[0];
                          if (!file) return;
                          setArtUploading(true);
                          try {
                            await handleImageUpload(file, (url) => {
                              setArtImageUrl(url);
                            });
                          } finally {
                            setArtUploading(false);
                            e.target.value = '';
                          }
                        }}
                        className="sr-only"
                      />
                    </label>

                    <div className="text-center text-[10px] uppercase tracking-wider text-[#8a7768] dark:text-[#a89284]">
                      — or paste image URL —
                    </div>

                    <input
                      placeholder="https://... or /assets/..."
                      value={artImageUrl}
                      onChange={(e) => setArtImageUrl(e.target.value)}
                      className="w-full min-h-[38px] px-3 text-xs rounded-xl sunrise-input"
                    />
                  </div>
                )}
              </div>

              <label className="block space-y-1">
                <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">
                  Short Excerpt *
                </span>
                <textarea
                  required
                  rows={2}
                  placeholder="Summary shown on article cards and search results..."
                  value={artExcerpt}
                  onChange={(e) => setArtExcerpt(e.target.value)}
                  className="w-full p-3 rounded-xl sunrise-input"
                />
              </label>

              <label className="block space-y-1">
                <span className="text-xs uppercase text-[#8a7768] dark:text-[#a89284]">
                  Full Article Content * (paragraphs separated by blank lines)
                </span>
                <textarea
                  required
                  rows={5}
                  placeholder="In classical Ayurveda, health is rooted in natural balance...

Second paragraph follows here..."
                  value={artBody}
                  onChange={(e) => setArtBody(e.target.value)}
                  className="w-full p-3 rounded-xl sunrise-input"
                />
              </label>

              <div className="flex items-center gap-3 pt-1">
                <button
                  type="submit"
                  disabled={artUploading}
                  className="flex-1 min-h-[44px] px-5 py-2.5 rounded-xl sunrise-btn-coral text-xs uppercase tracking-[0.1em] disabled:opacity-50 font-medium"
                >
                  {editingArticle ? 'Update Article & Photo' : 'Publish Article'}
                </button>
                {editingArticle && (
                  <button
                    type="button"
                    onClick={() => {
                      setEditingArticle(null);
                      setArtTitle('');
                      setArtCat('Ayurvedic Education');
                      setArtExcerpt('');
                      setArtBody('');
                      setArtImageUrl('');
                    }}
                    className="min-h-[44px] px-4 py-2.5 rounded-xl sunrise-btn-glass text-xs uppercase tracking-[0.1em]"
                  >
                    Cancel
                  </button>
                )}
              </div>
            </form>

            <div className="lg:col-span-7 space-y-3">
              <div className="flex items-center justify-between pb-1">
                <h3 className="font-display-admin text-xl text-[#1c1512] dark:text-[#faf3ed]">
                  Published Articles ({articles.length})
                </h3>
                <span className="text-xs text-[#8a7768] dark:text-[#a89284]">
                  Click Edit to add or change photos
                </span>
              </div>

              {articles.map((a) => (
                <div
                  key={a.id}
                  className={`sunrise-glass rounded-2xl p-4 sm:p-5 flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 transition-all ${
                    editingArticle?.id === a.id
                      ? 'border-2 border-[#394C9A] ring-2 ring-[#394C9A]/20 bg-[#394C9A]/5'
                      : ''
                  }`}
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    {a.imageUrl ? (
                      <div className="w-20 h-14 sm:w-24 sm:h-16 rounded-xl overflow-hidden border border-white/20 bg-black/20 shrink-0">
                        <img
                          src={a.imageUrl}
                          alt={a.title}
                          className="w-full h-full object-cover"
                        />
                      </div>
                    ) : (
                      <div className="w-20 h-14 sm:w-24 sm:h-16 rounded-xl border border-dashed border-white/20 bg-white/5 shrink-0 flex flex-col items-center justify-center text-[#8a7768] dark:text-[#a89284]">
                        <ImageIcon className="w-4 h-4 opacity-40 mb-0.5" />
                        <span className="text-[9px] uppercase tracking-wider opacity-60">No photo</span>
                      </div>
                    )}
                    <div className="min-w-0 space-y-0.5">
                      <p className="text-xs text-[#8a7768] dark:text-[#a89284]">
                        {a.category} · {a.publishedDate} {a.imageUrl ? '· 📷 Photo attached' : ''}
                      </p>
                      <p className="font-display-admin text-base sm:text-lg text-[#1c1512] dark:text-[#faf3ed] font-medium leading-snug line-clamp-2">
                        {a.title}
                      </p>
                      <p className="text-xs text-[#5c5049] dark:text-[#d6c2b6] line-clamp-1 opacity-80">
                        {a.excerpt}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 self-end sm:self-center shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        setEditingArticle(a);
                        setArtTitle(a.title);
                        setArtCat(a.category);
                        setArtExcerpt(a.excerpt);
                        setArtBody(Array.isArray(a.content) ? a.content.join('\n\n') : a.excerpt);
                        setArtImageUrl(a.imageUrl || '');
                        window.scrollTo({ top: 400, behavior: 'smooth' });
                      }}
                      className="min-h-[36px] px-3 py-1.5 rounded-xl sunrise-btn-glass text-xs uppercase tracking-wider inline-flex items-center gap-1.5"
                    >
                      <ImageIcon className="w-3.5 h-3.5 text-[#394C9A]" />
                      Edit / Photo
                    </button>

                    <button
                      type="button"
                      onClick={async () => {
                        if (!confirm(`Delete article "${a.title}"?`)) return;
                        const resp = await fetch(`/api/admin/articles/${a.id}`, {
                          method: 'DELETE',
                          credentials: 'same-origin',
                          headers: buildApiHeaders(adminToken),
                        });
                        if (resp.ok) {
                          if (isVerifiedAdminSignedIn()) {
                            await deleteArticleFromFirestore(a.id);
                          }
                          if (editingArticle?.id === a.id) {
                            setEditingArticle(null);
                            setArtTitle('');
                            setArtExcerpt('');
                            setArtBody('');
                            setArtImageUrl('');
                          }
                          await loadDashboard();
                          await refreshCatalog();
                          showToast('Article deleted.');
                        }
                      }}
                      className="min-h-[36px] px-3 py-1.5 rounded-xl text-xs text-red-700 dark:text-rose-400 hover:bg-red-500/10 transition-colors"
                    >
                      Delete
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* TEAM & ACCESS CONTROL TAB (ADMIN-ONLY) */}
        {tab === 'team' && isAdmin && (
          <div className="space-y-8">
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
              {/* Primary Admin ID & Password */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setAdminCredFeedback(null);
                  const resp = await fetch('/api/admin/credentials', {
                    method: 'PUT',
                    credentials: 'same-origin',
                    headers: buildApiHeaders(adminToken, {
                      'Content-Type': 'application/json',
                    }),
                    body: JSON.stringify({
                      adminId: adminIdInput,
                      currentPassword: adminCurrentPass,
                      newPassword: adminNewPass || undefined,
                    }),
                  });
                  const d = await resp.json();
                  if (resp.ok) {
                    if (d.staffSession) {
                      setStaffSession(adminToken, d.staffSession);
                    }
                    if (isVerifiedAdminSignedIn()) {
                      const snapRes = await fetch('/api/admin/sync-snapshot', {
                        credentials: 'same-origin',
                        headers: buildApiHeaders(adminToken),
                      });
                      const snapJson = await snapRes.json().catch(() => ({}));
                      if (snapJson.adminCredentials) {
                        await saveAdminCredentialsToFirestore(snapJson.adminCredentials).catch(() => {});
                      }
                    }
                    setCurrentAdminId(d.adminId);
                    setAdminCurrentPass('');
                    setAdminNewPass('');
                    setAdminCredFeedback({
                      ok: true,
                      message: `Admin Login ID updated to "${d.adminId}". You can now sign in with it via normal user login (/account) or /admin.`,
                    });
                    showToast('Admin credentials updated.');
                  } else {
                    setAdminCredFeedback({
                      ok: false,
                      message: d.error || 'Could not update administrator credentials.',
                    });
                  }
                }}
                className="sunrise-glass rounded-3xl p-6 sm:p-7 space-y-4"
              >
                <div className="space-y-1">
                  <h2 className="font-display-admin text-2xl text-[#1c1512] dark:text-[#faf3ed] flex items-center gap-2">
                    <ShieldCheck className="w-5 h-5 text-[#394C9A]" />
                    Primary Admin Login ID &amp; Password
                  </h2>
                  <p className="text-xs text-[#8a7768] dark:text-[#a89284]">
                    Current Admin ID:{' '}
                    <strong className="text-[#1c1512] dark:text-[#faf3ed]">
                      {currentAdminId || 'Default ("admin" or "atmiyaayurveda@gmail.com")'}
                    </strong>
                    . Use this ID and your password to sign in directly from the normal Sign In page (
                    <code>/account</code>) or <code>/admin</code>.
                  </p>
                </div>

                <label className="block space-y-1">
                  <span className="text-xs uppercase tracking-[0.08em] text-[#8a7768] dark:text-[#a89284]">
                    Admin Login ID (Email or Username) *
                  </span>
                  <input
                    required
                    minLength={3}
                    value={adminIdInput}
                    onChange={(e) => setAdminIdInput(e.target.value)}
                    placeholder="e.g. atmiyaayurveda@gmail.com or admin"
                    className="w-full min-h-[44px] px-3 rounded-xl sunrise-input"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs uppercase tracking-[0.08em] text-[#8a7768] dark:text-[#a89284]">
                    Current Admin Password *
                  </span>
                  <input
                    type="password"
                    required
                    value={adminCurrentPass}
                    onChange={(e) => setAdminCurrentPass(e.target.value)}
                    placeholder="Enter current password to confirm"
                    className="w-full min-h-[44px] px-3 rounded-xl sunrise-input"
                  />
                </label>

                <label className="block space-y-1">
                  <span className="text-xs uppercase tracking-[0.08em] text-[#8a7768] dark:text-[#a89284]">
                    New Password (Optional, min 8 chars)
                  </span>
                  <input
                    type="password"
                    minLength={8}
                    disabled={envPasscodeActive}
                    value={adminNewPass}
                    onChange={(e) => setAdminNewPass(e.target.value)}
                    placeholder={
                      envPasscodeActive
                        ? 'Controlled by ADMIN_PASSCODE server secret'
                        : 'Leave blank to keep current password'
                    }
                    className="w-full min-h-[44px] px-3 rounded-xl sunrise-input disabled:opacity-50"
                  />
                </label>

                {adminCredFeedback && (
                  <p
                    className={`text-xs font-medium ${
                      adminCredFeedback.ok ? 'text-[#394C9A] dark:text-[#5B6EC4]' : 'text-red-700 dark:text-rose-400'
                    }`}
                  >
                    {adminCredFeedback.message}
                  </p>
                )}

                <button
                  type="submit"
                  className="min-h-[44px] px-6 py-2.5 rounded-xl sunrise-btn-coral text-xs uppercase tracking-[0.12em]"
                >
                  Save Admin Credentials
                </button>
              </form>

              {/* Create Manager Account */}
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  setMgrFeedback(null);
                  const resp = await fetch('/api/admin/managers', {
                    method: 'POST',
                    credentials: 'same-origin',
                    headers: buildApiHeaders(adminToken, {
                      'Content-Type': 'application/json',
                    }),
                    body: JSON.stringify({
                      name: mgrName,
                      username: mgrUsername,
                      password: mgrPassword,
                      permissions: mgrPermissions,
                      active: true,
                    }),
                  });
                  const d = await resp.json();
                  if (resp.ok) {
                    if (isVerifiedAdminSignedIn() && d.manager?.id) {
                      const snapRes = await fetch('/api/admin/sync-snapshot', {
                        credentials: 'same-origin',
                        headers: buildApiHeaders(adminToken),
                      });
                      const snapJson = await snapRes.json().catch(() => ({}));
                      const fullMgr = Array.isArray(snapJson.staffUsers)
                        ? snapJson.staffUsers.find((s: { id: string }) => s.id === d.manager.id)
                        : null;
                      await saveStaffUserToFirestore(fullMgr || d.manager);
                    }
                    setMgrName('');
                    setMgrUsername('');
                    setMgrPassword('');
                    await loadDashboard();
                    setMgrFeedback({
                      ok: true,
                      message: `Manager "${d.manager.username}" created. They can sign in via /account or /admin.`,
                    });
                    showToast('Manager account created.');
                  } else {
                    setMgrFeedback({
                      ok: false,
                      message: d.error || 'Could not create manager account.',
                    });
                  }
                }}
                className="sunrise-glass rounded-3xl p-6 sm:p-7 space-y-4"
              >
                <div className="space-y-1">
                  <h2 className="font-display-admin text-2xl text-[#1c1512] dark:text-[#faf3ed] flex items-center gap-2">
                    <UserPlus className="w-5 h-5 text-[#394C9A]" />
                    Create Manager ID &amp; Password
                  </h2>
                  <p className="text-xs text-[#8a7768] dark:text-[#a89284]">
                    Grant selected inventory or operational access to your clinic manager. Managers
                    cannot view or modify Admin credentials, shipping/tax settings, or coupons.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <label className="block space-y-1">
                    <span className="text-xs uppercase tracking-[0.08em] text-[#8a7768] dark:text-[#a89284]">
                      Manager Name *
                    </span>
                    <input
                      required
                      value={mgrName}
                      onChange={(e) => setMgrName(e.target.value)}
                      placeholder="e.g. Store Manager"
                      className="w-full min-h-[44px] px-3 rounded-xl sunrise-input"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs uppercase tracking-[0.08em] text-[#8a7768] dark:text-[#a89284]">
                      Manager Login ID *
                    </span>
                    <input
                      required
                      minLength={3}
                      value={mgrUsername}
                      onChange={(e) => setMgrUsername(e.target.value)}
                      placeholder="e.g. manager1 or store@..."
                      className="w-full min-h-[44px] px-3 rounded-xl sunrise-input"
                    />
                  </label>
                </div>

                <label className="block space-y-1">
                  <span className="text-xs uppercase tracking-[0.08em] text-[#8a7768] dark:text-[#a89284]">
                    Manager Password (min 8 chars) *
                  </span>
                  <input
                    type="password"
                    required
                    minLength={8}
                    value={mgrPassword}
                    onChange={(e) => setMgrPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    className="w-full min-h-[44px] px-3 rounded-xl sunrise-input"
                  />
                </label>

                <div className="space-y-2">
                  <p className="text-xs uppercase tracking-[0.08em] text-[#8a7768] dark:text-[#a89284]">
                    Allowed Panel Access
                  </p>
                  <div className="grid grid-cols-1 gap-2 sunrise-glass-soft rounded-2xl p-3.5 text-[#5c5049] dark:text-[#d6c2b6]">
                    {PERMISSION_OPTIONS.map((opt) => (
                      <label key={opt.key} className="inline-flex items-center gap-2.5 text-xs cursor-pointer">
                        <input
                          type="checkbox"
                          checked={mgrPermissions.includes(opt.key)}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setMgrPermissions((prev) => Array.from(new Set([...prev, opt.key])));
                            } else {
                              setMgrPermissions((prev) => prev.filter((p) => p !== opt.key));
                            }
                          }}
                          className="accent-[#394C9A]"
                        />
                        <span>{opt.label}</span>
                      </label>
                    ))}
                  </div>
                </div>

                {mgrFeedback && (
                  <p
                    className={`text-xs font-medium ${
                      mgrFeedback.ok ? 'text-[#394C9A] dark:text-[#5B6EC4]' : 'text-red-700 dark:text-rose-400'
                    }`}
                  >
                    {mgrFeedback.message}
                  </p>
                )}

                <button
                  type="submit"
                  className="min-h-[44px] px-6 py-2.5 rounded-xl sunrise-btn-coral text-xs uppercase tracking-[0.12em]"
                >
                  Create Manager Account
                </button>
              </form>
            </div>

            {/* Existing Managers List */}
            <div className="sunrise-glass rounded-3xl p-6 sm:p-7 space-y-5">
              <h2 className="font-display-admin text-2xl text-[#1c1512] dark:text-[#faf3ed] flex items-center gap-2">
                <Users className="w-5 h-5 text-[#394C9A]" />
                Manager Accounts ({managers.length})
              </h2>

              {managers.length === 0 ? (
                <p className="text-sm text-[#8a7768] dark:text-[#a89284]">
                  No manager accounts created yet. Create one using the form above.
                </p>
              ) : (
                <div className="space-y-5">
                  {managers.map((m) => {
                    const draft = mgrEditDrafts[m.id] || {
                      active: m.active,
                      permissions: m.permissions,
                      newPassword: '',
                    };
                    return (
                      <div
                        key={m.id}
                        className="sunrise-glass-soft rounded-2xl p-5 space-y-4"
                      >
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                          <div>
                            <p className="font-semibold text-[#1c1512] dark:text-[#faf3ed]">
                              {m.name}{' '}
                              <span className="text-xs font-normal text-[#8a7768] dark:text-[#a89284]">
                                (Login ID: <strong>{m.username}</strong>)
                              </span>
                            </p>
                            <p className="text-xs text-[#8a7768] dark:text-[#a89284]">
                              Status: {draft.active ? 'Active' : 'Suspended'}
                            </p>
                          </div>
                          <div className="flex items-center gap-4">
                            <label className="inline-flex items-center gap-2 text-xs text-[#5c5049] dark:text-[#d6c2b6] cursor-pointer">
                              <input
                                type="checkbox"
                                checked={draft.active}
                                onChange={(e) =>
                                  setMgrEditDrafts((prev) => ({
                                    ...prev,
                                    [m.id]: { ...draft, active: e.target.checked },
                                  }))
                                }
                                className="accent-[#394C9A]"
                              />
                              Active Account
                            </label>
                            <button
                              type="button"
                              onClick={async () => {
                                const resp = await fetch(`/api/admin/managers/${m.id}`, {
                                  method: 'DELETE',
                                  credentials: 'same-origin',
                                  headers: buildApiHeaders(adminToken),
                                });
                                if (resp.ok && isVerifiedAdminSignedIn()) {
                                  await deleteStaffUserFromFirestore(m.id);
                                }
                                await loadDashboard();
                                showToast(`Removed manager ${m.username}.`);
                              }}
                              className="text-xs text-red-700 dark:text-rose-400 underline"
                            >
                              Delete
                            </button>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2 text-[#5c5049] dark:text-[#d6c2b6]">
                          {PERMISSION_OPTIONS.map((opt) => (
                            <label key={opt.key} className="inline-flex items-center gap-2 text-xs cursor-pointer">
                              <input
                                type="checkbox"
                                checked={draft.permissions.includes(opt.key)}
                                onChange={(e) => {
                                  const nextPerms = e.target.checked
                                    ? Array.from(new Set([...draft.permissions, opt.key]))
                                    : draft.permissions.filter((p) => p !== opt.key);
                                  setMgrEditDrafts((prev) => ({
                                    ...prev,
                                    [m.id]: { ...draft, permissions: nextPerms },
                                  }));
                                }}
                                className="accent-[#394C9A]"
                              />
                              <span>{opt.label}</span>
                            </label>
                          ))}
                        </div>

                        <div className="flex flex-col sm:flex-row gap-3 pt-2 border-t border-white/30 dark:border-white/10">
                          <input
                            type="password"
                            minLength={8}
                            value={draft.newPassword}
                            onChange={(e) =>
                              setMgrEditDrafts((prev) => ({
                                ...prev,
                                [m.id]: { ...draft, newPassword: e.target.value },
                              }))
                            }
                            placeholder="Optional: New password (min 8 chars)"
                            className="flex-1 min-h-[40px] px-3 rounded-xl sunrise-input text-xs"
                          />
                          <button
                            type="button"
                            onClick={async () => {
                              const resp = await fetch(`/api/admin/managers/${m.id}`, {
                                method: 'PUT',
                                credentials: 'same-origin',
                                headers: buildApiHeaders(adminToken, {
                                  'Content-Type': 'application/json',
                                }),
                                body: JSON.stringify({
                                  active: draft.active,
                                  permissions: draft.permissions,
                                  newPassword: draft.newPassword || undefined,
                                }),
                              });
                              const d = await resp.json();
                              if (resp.ok) {
                                if (isVerifiedAdminSignedIn() && d.manager?.id) {
                                  const snapRes = await fetch('/api/admin/sync-snapshot', {
                                    credentials: 'same-origin',
                                    headers: buildApiHeaders(adminToken),
                                  });
                                  const snapJson = await snapRes.json().catch(() => ({}));
                                  const fullMgr = Array.isArray(snapJson.staffUsers)
                                    ? snapJson.staffUsers.find((s: { id: string }) => s.id === d.manager.id)
                                    : null;
                                  await saveStaffUserToFirestore(fullMgr || d.manager);
                                }
                                await loadDashboard();
                                showToast(`Updated access for ${m.username}.`);
                              } else {
                                showToast(d.error || 'Could not update manager.');
                              }
                            }}
                            className="min-h-[40px] px-5 py-2 rounded-xl sunrise-btn-coral text-xs uppercase tracking-[0.1em]"
                          >
                            Save Manager Access
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Project & Chat Backup Export */}
            <div className="sunrise-glass rounded-3xl p-6 sm:p-7 space-y-4">
              <div className="space-y-1">
                <h2 className="font-display-admin text-2xl text-[#1c1512] dark:text-[#faf3ed] flex items-center gap-2">
                  <Download className="w-5 h-5 text-[#394C9A]" />
                  Project Backup &amp; Chat History Export
                </h2>
                <p className="text-xs text-[#8a7768] dark:text-[#a89284]">
                  Download a complete ZIP archive of all website source code and assets, or export your user prompt history as a plain-text (.txt) file to continue working on another account.
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <button
                  type="button"
                  onClick={() =>
                    handleDownloadBackup('/api/admin/export-project.zip', 'atmiya-ayurveda-project.zip')
                  }
                  className="min-h-[44px] px-5 py-2.5 rounded-xl sunrise-btn-coral text-xs tracking-[0.1em] uppercase inline-flex items-center gap-2"
                >
                  <Download className="w-4 h-4" />
                  Download All Project Files (.zip)
                </button>
                <button
                  type="button"
                  onClick={() =>
                    handleDownloadBackup('/api/admin/export-chat.txt', 'atmiya-ayurveda-user-chat.txt')
                  }
                  className="min-h-[44px] px-5 py-2.5 rounded-xl sunrise-btn-soft text-xs tracking-[0.1em] uppercase inline-flex items-center gap-2"
                >
                  <FileText className="w-4 h-4" />
                  Download User Chat History (.txt)
                </button>
              </div>
            </div>
          </div>
        )}
        </div>
      </div>

      {createOrderOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#1c1512]/50 dark:bg-black/70 backdrop-blur-md">
          <div className="relative w-full max-w-2xl max-h-[92vh] sunrise-glass bg-white/95 dark:bg-[#1a110e]/95 rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-white/80 dark:border-white/15">
            <div className="px-6 py-4 border-b border-black/10 dark:border-white/10 flex items-center justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-[0.12em] text-[#394C9A] font-semibold">
                  Admin Order Entry
                </p>
                <h3 className="font-editorial text-xl font-semibold text-[#1c1512] dark:text-[#faf3ed]">
                  Create New Customer Order
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCreateOrderOpen(false)}
                className="w-9 h-9 rounded-full sunrise-btn-soft inline-flex items-center justify-center"
                aria-label="Close create order modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form
              onSubmit={async (e) => {
                e.preventDefault();
                setCreateOrderError('');
                if (coItems.length === 0) {
                  setCreateOrderError('Please add at least one product.');
                  return;
                }
                setCreatingOrder(true);
                try {
                  const resp = await fetch('/api/admin/orders', {
                    method: 'POST',
                    credentials: 'same-origin',
                    headers: buildApiHeaders(adminToken, { 'Content-Type': 'application/json' }),
                    body: JSON.stringify({
                      customer: {
                        fullName: coName,
                        phone: coPhone,
                        email: coEmail,
                        shippingAddress: {
                          houseNo: coHouse,
                          street: coStreet,
                          landmark: coLandmark,
                          pinCode: coPin,
                          city: coCity,
                          state: coState,
                          country: coCountry,
                        },
                        orderNotes: coNotes,
                      },
                      items: coItems,
                      paymentMethod: coPaymentMethod,
                      paymentStatus: coPaymentMethod === 'cashfree' ? 'paid' : 'cod',
                      shippingCharge: Number(coShippingCharge || 0),
                      discountAmount: Number(coDiscountAmount || 0),
                      launchToShiprocket: coLaunchShiprocket,
                      pickupLocation: srPickupLocation.trim() || 'Primary',
                    }),
                  });
                  const d = await safeJson<{ error?: string; order?: OrderRecord; shiprocketError?: string }>(resp);
                  if (!resp.ok || !d.order) {
                    setCreateOrderError(d.error || 'Could not create order.');
                    return;
                  }
                  if (isVerifiedAdminSignedIn()) {
                    await saveOrderToFirestore(d.order);
                  }
                  await loadDashboard();
                  setCreateOrderOpen(false);
                  setCoName('');
                  setCoPhone('');
                  setCoEmail('');
                  setCoHouse('');
                  setCoStreet('');
                  setCoLandmark('');
                  setCoPin('');
                  setCoCity('');
                  setCoNotes('');
                  showToast(
                    d.shiprocketError
                      ? `Order ${d.order.reference} created, but Shiprocket failed: ${d.shiprocketError}`
                      : d.order.shiprocket?.orderId
                      ? `Order ${d.order.reference} created and launched to Shiprocket.`
                      : `Order ${d.order.reference} created & customer notified via Email & WhatsApp.`,
                  );
                } catch {
                  setCreateOrderError('Network error while creating order.');
                } finally {
                  setCreatingOrder(false);
                }
              }}
              className="p-6 overflow-y-auto space-y-4 text-xs"
            >
              {createOrderError && (
                <p className="p-3 rounded-xl bg-red-500/15 border border-red-500/40 text-red-700 dark:text-rose-300">
                  {createOrderError}
                </p>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="uppercase tracking-wider text-[#5c5049] dark:text-[#d6c2b6]">Customer Name *</span>
                  <input required value={coName} onChange={(e) => setCoName(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl sunrise-input" />
                </label>
                <label className="block space-y-1">
                  <span className="uppercase tracking-wider text-[#5c5049] dark:text-[#d6c2b6]">Phone (WhatsApp) *</span>
                  <input required value={coPhone} onChange={(e) => setCoPhone(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl sunrise-input" />
                </label>
                <label className="block space-y-1">
                  <span className="uppercase tracking-wider text-[#5c5049] dark:text-[#d6c2b6]">Email *</span>
                  <input type="email" required value={coEmail} onChange={(e) => setCoEmail(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl sunrise-input" />
                </label>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <label className="block space-y-1">
                  <span className="uppercase tracking-wider text-[#5c5049] dark:text-[#d6c2b6]">House / Flat No *</span>
                  <input required value={coHouse} onChange={(e) => setCoHouse(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl sunrise-input" />
                </label>
                <label className="block space-y-1">
                  <span className="uppercase tracking-wider text-[#5c5049] dark:text-[#d6c2b6]">Street / Area *</span>
                  <input required value={coStreet} onChange={(e) => setCoStreet(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl sunrise-input" />
                </label>
                <label className="block space-y-1">
                  <span className="uppercase tracking-wider text-[#5c5049] dark:text-[#d6c2b6]">Landmark</span>
                  <input value={coLandmark} onChange={(e) => setCoLandmark(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl sunrise-input" />
                </label>
                <label className="block space-y-1">
                  <span className="uppercase tracking-wider text-[#5c5049] dark:text-[#d6c2b6]">PIN Code *</span>
                  <input required value={coPin} onChange={(e) => setCoPin(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl sunrise-input" />
                </label>
                <label className="block space-y-1">
                  <span className="uppercase tracking-wider text-[#5c5049] dark:text-[#d6c2b6]">City *</span>
                  <input required value={coCity} onChange={(e) => setCoCity(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl sunrise-input" />
                </label>
                <label className="block space-y-1">
                  <span className="uppercase tracking-wider text-[#5c5049] dark:text-[#d6c2b6]">State *</span>
                  <input required value={coState} onChange={(e) => setCoState(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl sunrise-input" />
                </label>
              </div>

              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="uppercase tracking-wider text-[#5c5049] dark:text-[#d6c2b6] font-semibold">Products *</span>
                  <button
                    type="button"
                    onClick={() => {
                      const firstPriced = products.find((p) => typeof p.price === 'number' && p.price > 0);
                      if (firstPriced) setCoItems((prev) => [...prev, { productId: firstPriced.id, quantity: 1 }]);
                    }}
                    className="px-2.5 py-1 rounded-lg sunrise-btn-soft text-[11px]"
                  >
                    + Add Product
                  </button>
                </div>
                {coItems.map((row, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <select
                      value={row.productId}
                      onChange={(e) =>
                        setCoItems((prev) =>
                          prev.map((it, i) => (i === idx ? { ...it, productId: e.target.value } : it)),
                        )
                      }
                      className="flex-1 min-h-[40px] px-3 rounded-xl sunrise-input"
                    >
                      {products
                        .filter((p) => typeof p.price === 'number' && p.price > 0)
                        .map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.packSize}) — ₹{p.price} (Stock: {p.stockCount})
                          </option>
                        ))}
                    </select>
                    <input
                      type="number"
                      min={1}
                      max={50}
                      value={row.quantity}
                      onChange={(e) =>
                        setCoItems((prev) =>
                          prev.map((it, i) => (i === idx ? { ...it, quantity: Math.max(1, Number(e.target.value || 1)) } : it)),
                        )
                      }
                      className="w-20 min-h-[40px] px-2.5 rounded-xl sunrise-input"
                    />
                    <button
                      type="button"
                      onClick={() => setCoItems((prev) => prev.filter((_, i) => i !== idx))}
                      className="p-2 text-red-600 hover:text-red-800"
                      aria-label="Remove product row"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <label className="block space-y-1">
                  <span className="uppercase tracking-wider text-[#5c5049] dark:text-[#d6c2b6]">Payment</span>
                  <select
                    value={coPaymentMethod}
                    onChange={(e) => setCoPaymentMethod(e.target.value === 'cashfree' ? 'cashfree' : 'cod')}
                    className="w-full min-h-[40px] px-3 rounded-xl sunrise-input"
                  >
                    <option value="cod">Cash on Delivery (COD)</option>
                    <option value="cashfree">Prepaid (Paid)</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="uppercase tracking-wider text-[#5c5049] dark:text-[#d6c2b6]">Shipping (₹)</span>
                  <input type="number" min={0} value={coShippingCharge} onChange={(e) => setCoShippingCharge(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl sunrise-input" />
                </label>
                <label className="block space-y-1">
                  <span className="uppercase tracking-wider text-[#5c5049] dark:text-[#d6c2b6]">Discount (₹)</span>
                  <input type="number" min={0} value={coDiscountAmount} onChange={(e) => setCoDiscountAmount(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl sunrise-input" />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="uppercase tracking-wider text-[#5c5049] dark:text-[#d6c2b6]">Order Notes</span>
                <input value={coNotes} onChange={(e) => setCoNotes(e.target.value)} className="w-full min-h-[40px] px-3 rounded-xl sunrise-input" />
              </label>

              <label className="flex items-center gap-2 pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={coLaunchShiprocket}
                  onChange={(e) => setCoLaunchShiprocket(e.target.checked)}
                  className="w-4 h-4 rounded"
                />
                <span className="font-medium text-[#1c1512] dark:text-[#faf3ed]">
                  Directly launch to Shiprocket after creating order
                </span>
              </label>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setCreateOrderOpen(false)}
                  className="min-h-[42px] px-4 py-2 rounded-xl sunrise-btn-soft uppercase tracking-wider"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={creatingOrder}
                  className="min-h-[42px] px-5 py-2 rounded-xl sunrise-btn-coral uppercase tracking-wider font-semibold disabled:opacity-50"
                >
                  {creatingOrder ? 'Creating Order...' : 'Create Order & Notify Customer'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {shiprocketOrder && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-[#1c1512]/50 dark:bg-black/70 backdrop-blur-md">
          <div className="relative w-full max-w-2xl max-h-[92vh] sunrise-glass bg-white/95 dark:bg-[#1a110e]/95 rounded-3xl shadow-2xl flex flex-col overflow-hidden border border-white/80 dark:border-white/15">
            <div className="px-6 py-4 border-b border-black/10 dark:border-white/10 flex items-center justify-between">
              <div>
                <p className="text-[11px] uppercase tracking-[0.12em] text-[#394C9A] font-semibold">
                  Shiprocket Dispatch
                </p>
                <h3 className="font-display-admin text-xl text-[#1c1512] dark:text-[#faf3ed]">
                  {shiprocketOrder.reference}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setShiprocketOrder(null)}
                className="w-9 h-9 rounded-full sunrise-btn-soft inline-flex items-center justify-center"
                aria-label="Close Shiprocket modal"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-5 text-sm">
              <div className="rounded-2xl bg-black/[0.03] dark:bg-white/[0.04] border border-black/10 dark:border-white/10 p-4 space-y-2 text-xs">
                <p className="font-semibold text-[#1c1512] dark:text-[#faf3ed] uppercase tracking-wider text-[11px]">
                  Auto-filled Order Details
                </p>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-[#5c5049] dark:text-[#d6c2b6]">
                  <div><strong>Customer:</strong> {shiprocketOrder.customer.fullName}</div>
                  <div><strong>Phone:</strong> {shiprocketOrder.customer.phone}</div>
                  <div>
                    <strong>Payment:</strong>{' '}
                    {shiprocketOrder.paymentMethod === 'cod' ? 'COD' : 'Prepaid'} (₹
                    {shiprocketOrder.totalAmount.toLocaleString('en-IN')})
                  </div>
                  <div><strong>Order ID:</strong> {shiprocketOrder.reference}</div>
                  <div className="sm:col-span-2">
                    <strong>Address:</strong> {shiprocketOrder.customer.shippingAddress.houseNo},{' '}
                    {shiprocketOrder.customer.shippingAddress.street}
                    {shiprocketOrder.customer.shippingAddress.landmark
                      ? `, ${shiprocketOrder.customer.shippingAddress.landmark}`
                      : ''}
                    , {shiprocketOrder.customer.shippingAddress.city},{' '}
                    {shiprocketOrder.customer.shippingAddress.state} —{' '}
                    {shiprocketOrder.customer.shippingAddress.pinCode}
                  </div>
                </div>
                <div className="pt-2 border-t border-black/10 dark:border-white/10 space-y-1 text-[#5c5049] dark:text-[#d6c2b6]">
                  <strong className="block text-[11px] uppercase tracking-wider">Products</strong>
                  {shiprocketOrder.items.map((item) => (
                    <div key={`${item.productId}-${item.packSize}`} className="flex justify-between gap-2">
                      <span>{item.name} ({item.packSize}) × {item.quantity}</span>
                      <span className="font-medium tabular-nums">₹{item.lineTotal.toLocaleString('en-IN')}</span>
                    </div>
                  ))}
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-xs font-semibold uppercase tracking-wider text-[#1c1512] dark:text-[#faf3ed]">
                  Enter Weight &amp; Package Size
                </p>
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                  <label className="space-y-1 text-xs">
                    <span className="block text-[#5c5049] dark:text-[#d6c2b6]">Weight (kg)</span>
                    <input
                      type="number"
                      step="0.05"
                      min="0.05"
                      value={srWeightKg}
                      onChange={(e) => setSrWeightKg(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl sunrise-input text-sm"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="block text-[#5c5049] dark:text-[#d6c2b6]">Length (cm)</span>
                    <input
                      type="number"
                      step="1"
                      min="1"
                      value={srLengthCm}
                      onChange={(e) => setSrLengthCm(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl sunrise-input text-sm"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="block text-[#5c5049] dark:text-[#d6c2b6]">Breadth (cm)</span>
                    <input
                      type="number"
                      step="1"
                      min="1"
                      value={srBreadthCm}
                      onChange={(e) => setSrBreadthCm(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl sunrise-input text-sm"
                    />
                  </label>
                  <label className="space-y-1 text-xs">
                    <span className="block text-[#5c5049] dark:text-[#d6c2b6]">Height (cm)</span>
                    <input
                      type="number"
                      step="1"
                      min="1"
                      value={srHeightCm}
                      onChange={(e) => setSrHeightCm(e.target.value)}
                      className="w-full min-h-[42px] px-3 rounded-xl sunrise-input text-sm"
                    />
                  </label>
                </div>
                <label className="block space-y-1 text-xs">
                  <span className="block text-[#5c5049] dark:text-[#d6c2b6]">
                    Shiprocket Pickup Location Name (must match your Shiprocket warehouse nickname)
                  </span>
                  <input
                    type="text"
                    value={srPickupLocation}
                    onChange={(e) => setSrPickupLocation(e.target.value)}
                    placeholder="Primary"
                    className="w-full min-h-[42px] px-3 rounded-xl sunrise-input text-sm"
                  />
                </label>
              </div>

              {srError && (
                <div className="rounded-xl bg-red-500/10 border border-red-500/30 px-4 py-3 text-xs text-red-700 dark:text-rose-300">
                  {srError}
                </div>
              )}

              <div className="flex flex-wrap items-center gap-3 pt-1">
                <button
                  type="button"
                  disabled={srSubmitting}
                  onClick={async () => {
                    setSrSubmitting(true);
                    setSrError('');
                    try {
                      const resp = await fetch(`/api/admin/orders/${shiprocketOrder.id}/shiprocket`, {
                        method: 'POST',
                        credentials: 'same-origin',
                        headers: buildApiHeaders(adminToken, { 'Content-Type': 'application/json' }),
                        body: JSON.stringify({
                          weightKg: Number(srWeightKg) || 0.5,
                          lengthCm: Number(srLengthCm) || 15,
                          breadthCm: Number(srBreadthCm) || 10,
                          heightCm: Number(srHeightCm) || 8,
                          pickupLocation: srPickupLocation.trim() || 'Primary',
                        }),
                      });
                      const d = await resp.json().catch(() => ({}));
                      if (!resp.ok) {
                        setSrError(d.error || 'Could not create Shiprocket order.');
                        return;
                      }
                      if (d.order) {
                        setOrders((prev) => prev.map((x) => (x.id === d.order.id ? d.order : x)));
                      }
                      const refLabel = d.shiprocket?.orderId || shiprocketOrder.reference;
                      setShiprocketOrder(null);
                      showToast(`Shiprocket order #${refLabel} created!`);
                      if (d.order && isVerifiedAdminSignedIn()) {
                        await saveOrderToFirestore(d.order).catch(() => {});
                      }
                      await loadDashboard().catch(() => {});
                    } catch {
                      setSrError('Network error while creating Shiprocket order.');
                    } finally {
                      setSrSubmitting(false);
                    }
                  }}
                  className="min-h-[44px] px-5 py-2.5 rounded-xl sunrise-btn-coral text-xs uppercase tracking-[0.1em] font-semibold inline-flex items-center gap-2 disabled:opacity-55"
                >
                  <Truck className="w-4 h-4" />
                  {srSubmitting ? 'Creating on Shiprocket...' : 'Create Shiprocket Order'}
                </button>

                <button
                  type="button"
                  onClick={async () => {
                    const addr = shiprocketOrder.customer.shippingAddress;
                    const summary = [
                      `Order ID: ${shiprocketOrder.reference}`,
                      `Name: ${shiprocketOrder.customer.fullName}`,
                      `Phone: ${shiprocketOrder.customer.phone}`,
                      `Email: ${shiprocketOrder.customer.email}`,
                      `Address: ${addr.houseNo}, ${addr.street}${addr.landmark ? `, ${addr.landmark}` : ''}`,
                      `City: ${addr.city} | State: ${addr.state} | Pincode: ${addr.pinCode}`,
                      `Payment: ${shiprocketOrder.paymentMethod === 'cod' ? 'COD' : 'Prepaid'} | Total: ₹${shiprocketOrder.totalAmount}`,
                      `Weight: ${srWeightKg} kg | Dimensions: ${srLengthCm}x${srBreadthCm}x${srHeightCm} cm`,
                      `Items:\n${shiprocketOrder.items.map((i) => `- ${i.name} (${i.packSize}) x ${i.quantity} = ₹${i.lineTotal}`).join('\n')}`,
                    ].join('\n');
                    try {
                      await navigator.clipboard.writeText(summary);
                      showToast('Order details copied! Opening Shiprocket...');
                    } catch {
                      showToast('Opening Shiprocket...');
                    }
                    window.open('https://app.shiprocket.in/seller/orders/new', '_blank', 'noopener,noreferrer');
                  }}
                  className="min-h-[44px] px-4 py-2.5 rounded-xl sunrise-btn-soft text-xs uppercase tracking-[0.08em] inline-flex items-center gap-2"
                >
                  <Copy className="w-3.5 h-3.5" />
                  Copy &amp; Open Shiprocket
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
