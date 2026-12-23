import firebaseConfig from '../firebase-applet-config.json' with { type: 'json' };
import {
  DEFAULT_DOCTOR_SCHEDULES,
  INITIAL_ARTICLES,
  INITIAL_COUPONS,
  INITIAL_DOCTORS,
  INITIAL_HERBS,
  INITIAL_PRODUCTS,
  INITIAL_SETTINGS,
} from '../server/seedData.ts';
import type {
  ConsultationEnquiry,
  CouponCode,
  DoctorProfile,
  DoctorScheduleConfig,
  JournalArticle,
  OrderRecord,
  Product,
  ProductCategory,
  SavedAssessmentResult,
  SlotLockRecord,
  StoreSettings,
} from '../src/types.ts';
import { getServiceAccountAccessToken } from './crypto.ts';
import { DEFAULT_SHIPPING_TIERS, sanitizeShippingTiers } from '../src/utils/shipping.ts';
import type { AdminConfigRecord, Env, StoredStaffUser, StoredUser } from './types.ts';

const FIRESTORE_BASE = `https://firestore.googleapis.com/v1/projects/${firebaseConfig.projectId}/databases/${firebaseConfig.firestoreDatabaseId}/documents`;

function withApiKey(url: string): string {
  if (!firebaseConfig.apiKey) return url;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}key=${encodeURIComponent(firebaseConfig.apiKey)}`;
}

function buildHeaders(accessToken?: string | null): Record<string, string> {
  const headers: Record<string, string> = { 'Content-Type': 'application/json' };
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
  }
  return headers;
}

function buildUrl(path: string, accessToken?: string | null): string {
  const url = `${FIRESTORE_BASE}${path}`;
  return accessToken ? url : withApiKey(url);
}

// ==================== CODEC ====================

export function decodeFirestoreValue(val: Record<string, unknown> | undefined): unknown {
  if (!val || typeof val !== 'object') return null;
  if ('nullValue' in val) return null;
  if ('stringValue' in val) return String(val.stringValue);
  if ('booleanValue' in val) return Boolean(val.booleanValue);
  if ('integerValue' in val) return Number(val.integerValue);
  if ('doubleValue' in val) return Number(val.doubleValue);
  if ('timestampValue' in val) return String(val.timestampValue);
  if ('arrayValue' in val) {
    const arr = (val.arrayValue as { values?: Record<string, unknown>[] })?.values;
    return Array.isArray(arr) ? arr.map(decodeFirestoreValue) : [];
  }
  if ('mapValue' in val) {
    const fields = (val.mapValue as { fields?: Record<string, Record<string, unknown>> })?.fields;
    return fields ? decodeFirestoreFields(fields) : {};
  }
  return null;
}

export function decodeFirestoreFields(
  fields: Record<string, Record<string, unknown>> | undefined,
): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!fields) return out;
  for (const [k, v] of Object.entries(fields)) {
    out[k] = decodeFirestoreValue(v);
  }
  return out;
}

const TIMESTAMP_KEYS = new Set(['createdAt', 'updatedAt']);

export function encodeFirestoreValue(val: unknown, keyHint?: string): Record<string, unknown> {
  if (val === null || val === undefined) {
    return { nullValue: null };
  }
  if (typeof val === 'boolean') {
    return { booleanValue: val };
  }
  if (typeof val === 'number') {
    if (!Number.isFinite(val)) return { nullValue: null };
    if (Number.isInteger(val)) return { integerValue: String(val) };
    return { doubleValue: val };
  }
  if (typeof val === 'string') {
    if (keyHint && TIMESTAMP_KEYS.has(keyHint) && /^\d{4}-\d{2}-\d{2}T/.test(val)) {
      return { timestampValue: val };
    }
    return { stringValue: val };
  }
  if (val instanceof Date) {
    return { timestampValue: val.toISOString() };
  }
  if (Array.isArray(val)) {
    return {
      arrayValue: {
        values: val.map((item) => encodeFirestoreValue(item)),
      },
    };
  }
  if (typeof val === 'object') {
    const fields: Record<string, Record<string, unknown>> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      if (v !== undefined) {
        fields[k] = encodeFirestoreValue(v, k);
      }
    }
    return { mapValue: { fields } };
  }
  return { stringValue: String(val) };
}

export function encodeFirestoreFields(
  obj: Record<string, unknown>,
): Record<string, Record<string, unknown>> {
  const fields: Record<string, Record<string, unknown>> = {};
  for (const [k, v] of Object.entries(obj)) {
    if (v !== undefined) {
      fields[k] = encodeFirestoreValue(v, k);
    }
  }
  return fields;
}

// ==================== LOW-LEVEL REST OPS ====================

export async function fsGetDoc(
  docPath: string,
  accessToken?: string | null,
): Promise<Record<string, unknown> | null> {
  return (await fsGetVersionedDoc(docPath, accessToken))?.data ?? null;
}

export async function fsGetVersionedDoc(
  docPath: string,
  accessToken?: string | null,
): Promise<{ data: Record<string, unknown>; updateTime: string } | null> {
  try {
    const cleanPath = docPath.startsWith('/') ? docPath : `/${docPath}`;
    const resp = await fetch(buildUrl(cleanPath, accessToken), {
      headers: buildHeaders(accessToken),
    });
    if (!resp.ok) return null;
    const json = (await resp.json()) as { fields?: Record<string, Record<string, unknown>>; updateTime: string };
    if (!json.fields) return null;
    return { data: decodeFirestoreFields(json.fields), updateTime: json.updateTime };
  } catch {
    return null;
  }
}

export async function fsSetDoc(
  docPath: string,
  data: Record<string, unknown>,
  accessToken: string,
): Promise<boolean> {
  try {
    const cleanPath = docPath.startsWith('/') ? docPath : `/${docPath}`;
    const resp = await fetch(buildUrl(cleanPath, accessToken), {
      method: 'PATCH',
      headers: buildHeaders(accessToken),
      body: JSON.stringify({ fields: encodeFirestoreFields(data) }),
    });
    return resp.ok;
  } catch {
    return false;
  }
}

export async function fsPatchDoc(
  docPath: string,
  data: Record<string, unknown>,
  accessToken: string,
  updateTime?: string,
): Promise<boolean> {
  try {
    const cleanPath = docPath.startsWith('/') ? docPath : `/${docPath}`;
    const keys = Object.keys(data).filter((k) => data[k] !== undefined);
    if (keys.length === 0) return true;
    const params = new URLSearchParams();
    for (const k of keys) params.append('updateMask.fieldPaths', k);
    if (updateTime) params.set('currentDocument.updateTime', updateTime);
    const resp = await fetch(`${FIRESTORE_BASE}${cleanPath}?${params.toString()}`, {
      method: 'PATCH',
      headers: buildHeaders(accessToken),
      body: JSON.stringify({ fields: encodeFirestoreFields(data) }),
    });
    return resp.ok;
  } catch {
    return false;
  }
}

export async function fsDeleteDoc(docPath: string, accessToken: string): Promise<boolean> {
  try {
    const cleanPath = docPath.startsWith('/') ? docPath : `/${docPath}`;
    const resp = await fetch(buildUrl(cleanPath, accessToken), {
      method: 'DELETE',
      headers: buildHeaders(accessToken),
    });
    return resp.ok || resp.status === 404;
  } catch {
    return false;
  }
}

export async function fsListCollection(
  collectionId: string,
  accessToken?: string | null,
  limit = 200,
): Promise<Array<{ id: string; data: Record<string, unknown> }>> {
  try {
    const resp = await fetch(buildUrl(':runQuery', accessToken), {
      method: 'POST',
      headers: buildHeaders(accessToken),
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId }],
          limit,
        },
      }),
    });
    if (!resp.ok) return [];
    const rows = (await resp.json()) as Array<{
      document?: { name: string; fields?: Record<string, Record<string, unknown>> };
    }>;
    if (!Array.isArray(rows)) return [];
    const out: Array<{ id: string; data: Record<string, unknown> }> = [];
    for (const r of rows) {
      if (r.document?.name && r.document.fields) {
        const id = r.document.name.split('/').pop() || '';
        if (id) {
          out.push({ id, data: decodeFirestoreFields(r.document.fields) });
        }
      }
    }
    return out;
  } catch {
    return [];
  }
}

export async function* listShipmentOrders(accessToken: string) {
  let pageToken = '';
  do {
    const params = new URLSearchParams({ pageSize: '200' });
    params.append('mask.fieldPaths', 'status');
    params.append('mask.fieldPaths', 'shiprocket');
    params.append('mask.fieldPaths', 'notificationStatus.statusUpdate');
    if (pageToken) params.set('pageToken', pageToken);
    const resp = await fetch(buildUrl(`/orders?${params}`, accessToken), {
      headers: buildHeaders(accessToken),
    });
    if (!resp.ok) throw new Error(`Could not list shipment orders (HTTP ${resp.status}).`);
    const page = await resp.json() as {
      documents?: Array<{ name: string; fields?: Record<string, Record<string, unknown>> }>;
      nextPageToken?: string;
    };
    for (const doc of page.documents ?? []) {
      yield { id: doc.name.split('/').pop()!, order: decodeFirestoreFields(doc.fields) as unknown as OrderRecord };
    }
    pageToken = page.nextPageToken || '';
  } while (pageToken);
}

export async function fsQueryEq(
  collectionId: string,
  fieldPath: string,
  value: string | number,
  accessToken: string,
  limit = 100,
): Promise<Array<{ id: string; data: Record<string, unknown> }>> {
  try {
    const resp = await fetch(buildUrl(':runQuery', accessToken), {
      method: 'POST',
      headers: buildHeaders(accessToken),
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId }],
          where: {
            fieldFilter: {
              field: { fieldPath },
              op: 'EQUAL',
              value: encodeFirestoreValue(value),
            },
          },
          limit,
        },
      }),
    });
    if (!resp.ok) return [];
    const rows = (await resp.json()) as Array<{
      document?: { name: string; fields?: Record<string, Record<string, unknown>> };
    }>;
    if (!Array.isArray(rows)) return [];
    const out: Array<{ id: string; data: Record<string, unknown> }> = [];
    for (const r of rows) {
      if (r.document?.name && r.document.fields) {
        const id = r.document.name.split('/').pop() || '';
        if (id) {
          out.push({ id, data: decodeFirestoreFields(r.document.fields) });
        }
      }
    }
    return out;
  } catch {
    return [];
  }
}

// ==================== DOMAIN HELPERS ====================

export function toSafeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return cleaned || `doc-${Date.now()}`;
}

let cachedPublicCatalog: {
  data: {
    products: Product[];
    articles: JournalArticle[];
    settings: StoreSettings;
    doctors: DoctorProfile[];
    herbs: typeof INITIAL_HERBS;
    slotLocks: SlotLockRecord[];
  };
  fetchedAt: number;
} | null = null;
const PUBLIC_CATALOG_TTL_MS = 60_000;

export function invalidatePublicCatalogCache(): void {
  cachedPublicCatalog = null;
}

export async function loadPublicCatalog(env: Env): Promise<{
  products: Product[];
  articles: JournalArticle[];
  settings: StoreSettings;
  doctors: DoctorProfile[];
  herbs: typeof INITIAL_HERBS;
  slotLocks: SlotLockRecord[];
}> {
  if (cachedPublicCatalog && Date.now() - cachedPublicCatalog.fetchedAt < PUBLIC_CATALOG_TTL_MS) {
    return cachedPublicCatalog.data;
  }
  const token = await getServiceAccountAccessToken(env);
  const [prodDocs, artDocs, settingsDoc, slotDocs] = await Promise.all([
    fsListCollection('products', token, 200),
    fsListCollection('articles', token, 100),
    fsGetDoc('/settings/store', token),
    fsListCollection('booked_slots', token, 200),
  ]);

  // 1. Products (merge Firestore over seed)
  const prodMap = new Map<string, Product>();
  for (const p of INITIAL_PRODUCTS) prodMap.set(p.id, p);
  for (const { id: docId, data: d } of prodDocs) {
    if (d.deleted === true) {
      prodMap.delete(docId);
      continue;
    }
    if (!d.name) continue;
    const cloudProd: Product = {
      id: String(d.id || docId),
      slug: String(d.slug || docId),
      name: String(d.name),
      category: (d.category as ProductCategory) || 'Daily Wellness',
      packSize: String(d.packSize || ''),
      shortDescription: String(d.shortDescription || ''),
      fullDescription: String(d.fullDescription || ''),
      price: typeof d.price === 'number' ? d.price : null,
      inStock: Boolean(d.inStock),
      stockCount: typeof d.stockCount === 'number' ? d.stockCount : 0,
      imageUrl: typeof d.imageUrl === 'string' && d.imageUrl ? d.imageUrl : null,
      model3dUrl: typeof d.model3dUrl === 'string' && d.model3dUrl ? d.model3dUrl : null,
      galleryUrls: Array.isArray(d.galleryUrls) ? d.galleryUrls.map(String) : [],
      ingredients: String(d.ingredients || ''),
      usageInstructions: String(d.usageInstructions || ''),
      storageInstructions: String(d.storageInstructions || ''),
      precautions: String(d.precautions || ''),
      requiresConsultation: Boolean(d.requiresConsultation),
      labTestedHeavyMetals: Boolean(d.labTestedHeavyMetals),
      noPreservatives: Boolean(d.noPreservatives),
      published: d.published === false ? false : true,
      featuredHerbId: typeof d.featuredHerbId === 'string' ? d.featuredHerbId : undefined,
      updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : new Date().toISOString(),
    };
    const local = prodMap.get(cloudProd.id);
    if (
      !local ||
      new Date(cloudProd.updatedAt).getTime() >= new Date(local.updatedAt).getTime() ||
      (cloudProd.imageUrl && !local.imageUrl) ||
      (cloudProd.price !== null && local.price === null)
    ) {
      prodMap.set(cloudProd.id, cloudProd);
    }
  }
  const products = Array.from(prodMap.values()).sort((a, b) => a.name.localeCompare(b.name));

  // 2. Articles
  const artMap = new Map<string, JournalArticle>();
  for (const a of INITIAL_ARTICLES) artMap.set(a.id, a);
  for (const { id: docId, data: d } of artDocs) {
    if (!d.title) continue;
    const id = String(d.id || docId);
    artMap.set(id, {
      id,
      slug: String(d.slug || docId),
      title: String(d.title),
      category: String(d.category || 'Ayurvedic Education'),
      readTime: String(d.readTime || '4 min read'),
      publishedDate: String(d.publishedDate || ''),
      excerpt: String(d.excerpt || ''),
      content: Array.isArray(d.content) ? d.content.map(String) : [],
      author: String(d.author || 'Atmiya Ayurveda Editorial'),
      imageUrl: typeof d.imageUrl === 'string' && d.imageUrl ? String(d.imageUrl) : undefined,
    });
  }
  const articles = Array.from(artMap.values());

  // 3. Settings
  let settings: StoreSettings = { ...INITIAL_SETTINGS };
  if (settingsDoc) {
    const d = settingsDoc;
    const rawSchedules = Array.isArray(d.doctorSchedules) ? d.doctorSchedules : null;
    const hydratedSchedules: DoctorScheduleConfig[] | undefined = rawSchedules
      ? rawSchedules.slice(0, 4).map((s) => {
          const rec = (s && typeof s === 'object' ? s : {}) as Record<string, unknown>;
          return {
            doctorId: rec.doctorId === 'doc-pranita' ? 'doc-pranita' : 'doc-sahaj',
            availableDays: Array.isArray(rec.availableDays)
              ? rec.availableDays.map(Number).filter((n) => n >= 0 && n <= 6)
              : [0, 1, 2, 3, 4, 5, 6],
            slots: Array.isArray(rec.slots) ? rec.slots.slice(0, 24).map(String).filter(Boolean) : [],
            blockedDates: Array.isArray(rec.blockedDates)
              ? rec.blockedDates.slice(0, 60).map(String).filter(Boolean)
              : [],
            blockedSlots:
              rec.blockedSlots && typeof rec.blockedSlots === 'object'
                ? (rec.blockedSlots as Record<string, string[]>)
                : {},
          };
        })
      : undefined;

    settings = {
      ...INITIAL_SETTINGS,
      showProductsOnWebsite:
        typeof d.showProductsOnWebsite === 'boolean'
          ? d.showProductsOnWebsite
          : INITIAL_SETTINGS.showProductsOnWebsite ?? true,
      apothecaryMode: d.apothecaryMode === 'preorder' ? 'preorder' : 'products',
      apothecaryPreorderDate:
        typeof d.apothecaryPreorderDate === 'string' ? d.apothecaryPreorderDate : '',
      apothecaryPreorderHeadline:
        typeof d.apothecaryPreorderHeadline === 'string' ? d.apothecaryPreorderHeadline : '',
      apothecaryPreorderSubtitle:
        typeof d.apothecaryPreorderSubtitle === 'string' ? d.apothecaryPreorderSubtitle : '',
      shippingCharge: Number(d.shippingCharge ?? INITIAL_SETTINGS.shippingCharge),
      freeShippingThreshold: Number(d.freeShippingThreshold ?? INITIAL_SETTINGS.freeShippingThreshold),
      shippingTiers: Array.isArray(d.shippingTiers) && d.shippingTiers.length > 0
        ? sanitizeShippingTiers(d.shippingTiers)
        : DEFAULT_SHIPPING_TIERS,
      taxRatePercent: Number(d.taxRatePercent ?? INITIAL_SETTINGS.taxRatePercent),
      codEnabled: Boolean(d.codEnabled ?? INITIAL_SETTINGS.codEnabled),
      clinicHours: String(d.clinicHours || INITIAL_SETTINGS.clinicHours),
      clinicAddress: String(d.clinicAddress || INITIAL_SETTINGS.clinicAddress),
      googleMapsUrl: String(d.googleMapsUrl || INITIAL_SETTINGS.googleMapsUrl),
      impactStats:
        Array.isArray(d.impactStats) && d.impactStats.length > 0
          ? (d.impactStats as StoreSettings['impactStats'])
          : INITIAL_SETTINGS.impactStats,
      featuredProductIds:
        Array.isArray(d.featuredProductIds) && d.featuredProductIds.length > 0
          ? d.featuredProductIds.slice(0, 3).map(String).filter(Boolean)
          : INITIAL_SETTINGS.featuredProductIds,
      doctorSchedules:
        hydratedSchedules && hydratedSchedules.length > 0
          ? hydratedSchedules
          : DEFAULT_DOCTOR_SCHEDULES,
      doctorPhotos:
        d.doctorPhotos && typeof d.doctorPhotos === 'object'
          ? (d.doctorPhotos as StoreSettings['doctorPhotos'])
          : INITIAL_SETTINGS.doctorPhotos,
      doctorProfiles:
        d.doctorProfiles && typeof d.doctorProfiles === 'object'
          ? (d.doctorProfiles as StoreSettings['doctorProfiles'])
          : INITIAL_SETTINGS.doctorProfiles,
      aboutUs: d.aboutUs && typeof d.aboutUs === 'object' ? (d.aboutUs as StoreSettings['aboutUs']) : undefined,
      termsContent:
        d.termsContent && typeof d.termsContent === 'object'
          ? (d.termsContent as StoreSettings['termsContent'])
          : undefined,
      policiesContent:
        d.policiesContent && typeof d.policiesContent === 'object'
          ? (d.policiesContent as StoreSettings['policiesContent'])
          : undefined,
      galleryItems: Array.isArray(d.galleryItems)
        ? (d.galleryItems as StoreSettings['galleryItems'])
        : [],
      comingSoon:
        d.comingSoon && typeof d.comingSoon === 'object'
          ? (d.comingSoon as StoreSettings['comingSoon'])
          : undefined,
    };

    if (settings.apothecaryMode === 'preorder' && settings.apothecaryPreorderDate) {
      const targetMs = Date.parse(settings.apothecaryPreorderDate);
      if (!Number.isNaN(targetMs) && Date.now() >= targetMs) {
        settings.apothecaryMode = 'products';
        settings.showProductsOnWebsite = true;
      }
    }
  }

  // 4. Merged Doctors
  const doctors: DoctorProfile[] = INITIAL_DOCTORS.map((doc) => {
    const docId = doc.id as 'doc-sahaj' | 'doc-pranita';
    const override = settings.doctorProfiles?.[docId];
    const photo =
      settings.doctorPhotos && docId in settings.doctorPhotos
        ? (settings.doctorPhotos[docId] ?? null)
        : override?.photoUrl !== undefined
        ? override.photoUrl
        : (doc.photoUrl ?? null);
    return {
      ...doc,
      name: override?.name || doc.name,
      role: override?.role || doc.role,
      title: override?.title || doc.title,
      qualifications:
        override?.qualifications && override.qualifications.length > 0
          ? override.qualifications
          : doc.qualifications,
      bio: override?.bio || doc.bio,
      consultationFocus:
        override?.consultationFocus && override.consultationFocus.length > 0
          ? override.consultationFocus
          : doc.consultationFocus,
      photoUrl: photo,
    };
  });

  // 5. Slot locks
  const now = Date.now();
  const slotLocks: SlotLockRecord[] = [];
  for (const { id: docId, data: d } of slotDocs) {
    const lockedUntilMs = Number(d.lockedUntilMs || 0);
    if (lockedUntilMs <= now || !d.doctorId || !d.date || !d.timeSlot) continue;
    slotLocks.push({
      id: String(d.id || docId),
      doctorId: d.doctorId === 'doc-pranita' ? 'doc-pranita' : 'doc-sahaj',
      date: String(d.date),
      timeSlot: String(d.timeSlot),
      lockedUntil: new Date(lockedUntilMs).toISOString(),
      lockedUntilMs,
      enquiryReference: String(d.enquiryReference || ''),
      createdAt: typeof d.createdAt === 'string' ? d.createdAt : new Date().toISOString(),
    });
  }

  const result = { products, articles, settings, doctors, herbs: INITIAL_HERBS, slotLocks };
  if (settingsDoc || prodDocs.length > 0) {
    cachedPublicCatalog = { data: result, fetchedAt: Date.now() };
  } else if (cachedPublicCatalog) {
    return cachedPublicCatalog.data;
  }
  return result;
}

export async function loadAllCoupons(env: Env): Promise<CouponCode[]> {
  const token = await getServiceAccountAccessToken(env);
  if (!token) return INITIAL_COUPONS;
  const docs = await fsListCollection('coupons', token, 100);
  if (docs.length === 0) return INITIAL_COUPONS;
  const map = new Map<string, CouponCode>();
  for (const c of INITIAL_COUPONS) map.set(c.code.toUpperCase(), c);
  for (const { id, data: d } of docs) {
    const code = String(d.code || id).toUpperCase();
    map.set(code, {
      code,
      type: d.type === 'flat' ? 'flat' : 'percent',
      value: Math.max(1, Number(d.value || 10)),
      minSubtotal: Math.max(0, Number(d.minSubtotal || 0)),
      active: Boolean(d.active),
      scope: d.scope === 'consultation' ? 'consultation' : 'checkout',
    });
  }
  return Array.from(map.values());
}

export async function loadCouponByCode(env: Env, code: string): Promise<CouponCode | null> {
  const safeCode = toSafeId(code.trim().toUpperCase()).slice(0, 40);
  const token = await getServiceAccountAccessToken(env);
  const doc = await fsGetDoc(`/coupons/${encodeURIComponent(safeCode)}`, token);
  if (doc && typeof doc.active === 'boolean') {
    return {
      code: String(doc.code || safeCode).toUpperCase(),
      type: doc.type === 'flat' ? 'flat' : 'percent',
      value: Math.max(1, Number(doc.value || 10)),
      minSubtotal: Math.max(0, Number(doc.minSubtotal || 0)),
      active: Boolean(doc.active),
      scope: doc.scope === 'consultation' ? 'consultation' : 'checkout',
    };
  }
  return INITIAL_COUPONS.find((c) => c.code.toUpperCase() === safeCode) || null;
}

export async function loadAllUsers(accessToken: string): Promise<StoredUser[]> {
  const userDocs = await fsListCollection('users', accessToken, 500);
  const privList = await Promise.all(
    userDocs.map((u) => fsGetDoc(`/users/${encodeURIComponent(u.id)}/private/info`, accessToken)),
  );
  const out: StoredUser[] = [];
  for (let i = 0; i < userDocs.length; i++) {
    const { id, data: u } = userDocs[i];
    const priv = privList[i] || {};
    out.push({
      id: String(u.id || id),
      name: String(u.name || 'Customer'),
      email: String(priv.email || u.email || '').toLowerCase(),
      phone: String(priv.phone || u.phone || ''),
      gender: (u.gender as StoredUser['gender']) || (priv.gender as StoredUser['gender']),
      dob: typeof priv.dob === 'string' ? priv.dob : typeof u.dob === 'string' ? u.dob : undefined,
      addresses: Array.isArray(priv.addresses) ? (priv.addresses as StoredUser['addresses']) : [],
      wishlist: Array.isArray(u.wishlist) ? u.wishlist.map(String) : [],
      passwordHash: String(priv.passwordHash || ''),
      passwordUpdatedAt: typeof priv.passwordUpdatedAt === 'string' ? priv.passwordUpdatedAt : undefined,
      resetToken: typeof priv.resetToken === 'string' ? priv.resetToken : undefined,
      resetExpiresAt: typeof priv.resetExpiresAt === 'number' ? priv.resetExpiresAt : undefined,
      authProvider: (u.authProvider as StoredUser['authProvider']) || 'password',
      createdAt: typeof u.createdAt === 'string' ? u.createdAt : new Date().toISOString(),
    });
  }
  return out;
}

export async function loadUserById(userId: string, accessToken: string): Promise<StoredUser | null> {
  const safeId = toSafeId(userId);
  const [u, priv] = await Promise.all([
    fsGetDoc(`/users/${encodeURIComponent(safeId)}`, accessToken),
    fsGetDoc(`/users/${encodeURIComponent(safeId)}/private/info`, accessToken),
  ]);
  if (!u && !priv) return null;
  return {
    id: String(u?.id || safeId),
    name: String(u?.name || 'Customer'),
    email: String(priv?.email || u?.email || '').toLowerCase(),
    phone: String(priv?.phone || u?.phone || ''),
    gender: (u?.gender as StoredUser['gender']) || (priv?.gender as StoredUser['gender']),
    dob: typeof priv?.dob === 'string' ? priv.dob : typeof u?.dob === 'string' ? u.dob : undefined,
    addresses: Array.isArray(priv?.addresses) ? (priv.addresses as StoredUser['addresses']) : [],
    wishlist: Array.isArray(u?.wishlist) ? u.wishlist.map(String) : [],
    passwordHash: String(priv?.passwordHash || ''),
    passwordUpdatedAt: typeof priv?.passwordUpdatedAt === 'string' ? priv.passwordUpdatedAt : undefined,
    resetToken: typeof priv?.resetToken === 'string' ? priv.resetToken : undefined,
    resetExpiresAt: typeof priv?.resetExpiresAt === 'number' ? priv.resetExpiresAt : undefined,
    authProvider: (u?.authProvider as StoredUser['authProvider']) || 'password',
    createdAt: typeof u?.createdAt === 'string' ? u.createdAt : new Date().toISOString(),
  };
}

export async function saveCustomerSplit(
  user: StoredUser,
  accessToken: string,
): Promise<boolean> {
  const safeId = toSafeId(user.id);
  const nowIso = new Date().toISOString();
  const ok1 = await fsSetDoc(
    `/users/${encodeURIComponent(safeId)}`,
    {
      id: safeId,
      name: String(user.name || 'Customer').slice(0, 140),
      role: 'customer',
      authProvider: user.authProvider || 'password',
      wishlist: Array.isArray(user.wishlist) ? user.wishlist.slice(0, 100) : [],
      ...(user.gender ? { gender: user.gender } : {}),
      createdAt: user.createdAt || nowIso,
      updatedAt: nowIso,
    },
    accessToken,
  );
  const privPayload: Record<string, unknown> = {
    userId: safeId,
    email: String(user.email || '').toLowerCase().slice(0, 200),
    phone: String(user.phone || '').slice(0, 30),
    addresses: Array.isArray(user.addresses) ? user.addresses.slice(0, 20) : [],
    ...(user.dob ? { dob: user.dob } : {}),
    ...(user.passwordHash ? { passwordHash: user.passwordHash } : {}),
    ...(user.passwordUpdatedAt ? { passwordUpdatedAt: user.passwordUpdatedAt } : {}),
    ...(user.resetToken !== undefined ? { resetToken: user.resetToken || null } : {}),
    ...(user.resetExpiresAt !== undefined ? { resetExpiresAt: user.resetExpiresAt || null } : {}),
    createdAt: user.createdAt || nowIso,
    updatedAt: nowIso,
  };
  const ok2 = await fsSetDoc(
    `/users/${encodeURIComponent(safeId)}/private/info`,
    privPayload,
    accessToken,
  );
  return ok1 && ok2;
}

export async function loadAdminConfig(accessToken: string): Promise<AdminConfigRecord> {
  const d = await fsGetDoc('/admin_config/credentials', accessToken);
  return {
    adminId: typeof d?.adminId === 'string' ? d.adminId : null,
    adminPasswordHash: typeof d?.adminPasswordHash === 'string' ? d.adminPasswordHash : null,
    updatedAt: typeof d?.updatedAt === 'string' ? d.updatedAt : undefined,
    resetToken: typeof d?.resetToken === 'string' ? d.resetToken : undefined,
    resetExpiresAt: typeof d?.resetExpiresAt === 'number' ? d.resetExpiresAt : undefined,
  };
}

export async function loadAllStaffUsers(accessToken: string): Promise<StoredStaffUser[]> {
  const docs = await fsListCollection('staff_users', accessToken, 100);
  return docs.map(({ id, data: d }) => ({
    id: String(d.id || id),
    username: String(d.username || id),
    name: String(d.name || 'Manager'),
    active: Boolean(d.active),
    permissions: Array.isArray(d.permissions)
      ? (d.permissions as StoredStaffUser['permissions'])
      : [],
    passwordHash: String(d.passwordHash || ''),
    passwordUpdatedAt: typeof d.passwordUpdatedAt === 'string' ? d.passwordUpdatedAt : undefined,
    resetToken: typeof d.resetToken === 'string' ? d.resetToken : undefined,
    resetExpiresAt: typeof d.resetExpiresAt === 'number' ? d.resetExpiresAt : undefined,
    createdAt: typeof d.createdAt === 'string' ? d.createdAt : new Date().toISOString(),
    updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : new Date().toISOString(),
  }));
}

export async function loadAllOrders(accessToken: string): Promise<OrderRecord[]> {
  const docs = await fsListCollection('orders', accessToken, 300);
  return docs
    .map(({ id, data: d }) => ({
      id: String(d.id || id),
      reference: String(d.reference || id),
      userId: d.userId && d.userId !== 'guest' ? String(d.userId) : null,
      customer: d.customer as OrderRecord['customer'],
      items: Array.isArray(d.items) ? (d.items as OrderRecord['items']) : [],
      subtotal: Number(d.subtotal || 0),
      discountAmount: Number(d.discountAmount || 0),
      couponCode: typeof d.couponCode === 'string' ? d.couponCode : null,
      shippingCharge: Number(d.shippingCharge || 0),
      taxAmount: Number(d.taxAmount || 0),
      totalAmount: Number(d.totalAmount || 0),
      paymentMethod: (d.paymentMethod === 'cashfree' ? 'cashfree' : 'cod') as OrderRecord['paymentMethod'],
      paymentStatus: (d.paymentStatus as OrderRecord['paymentStatus']) || 'pending',
      cashfreeOrderId: typeof d.cashfreeOrderId === 'string' ? d.cashfreeOrderId : undefined,
      cashfreePaymentId: typeof d.cashfreePaymentId === 'string' ? d.cashfreePaymentId : undefined,
      status: (d.status as OrderRecord['status']) || 'Pending Payment',
      notificationStatus: (d.notificationStatus as OrderRecord['notificationStatus']) || {
        businessEmail: 'not_configured',
        customerEmail: 'not_configured',
        whatsapp: 'not_configured',
      },
      shiprocket: d.shiprocket ? (d.shiprocket as OrderRecord['shiprocket']) : undefined,
      createdAt: typeof d.createdAt === 'string' ? d.createdAt : new Date().toISOString(),
      updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : new Date().toISOString(),
    }))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function loadAllConsultations(accessToken: string): Promise<ConsultationEnquiry[]> {
  const docs = await fsListCollection('consultations', accessToken, 300);
  return docs
    .map(({ id, data: d }) => ({
      id: String(d.id || id),
      reference: String(d.reference || id),
      userId: d.userId && d.userId !== 'guest' ? String(d.userId) : null,
      fullName: String(d.fullName || 'Patient'),
      phone: String(d.phone || ''),
      email: String(d.email || ''),
      city: String(d.city || ''),
      consultationType: String(d.consultationType || ''),
      consultationMode: d.consultationMode as ConsultationEnquiry['consultationMode'],
      isFollowUp: typeof d.isFollowUp === 'boolean' ? d.isFollowUp : undefined,
      doctorId: d.doctorId as ConsultationEnquiry['doctorId'],
      doctorName: typeof d.doctorName === 'string' ? d.doctorName : undefined,
      preferredDate: String(d.preferredDate || ''),
      timeSlot: typeof d.timeSlot === 'string' ? d.timeSlot : undefined,
      feeAmount: typeof d.feeAmount === 'number' ? d.feeAmount : undefined,
      paymentMethod: d.paymentMethod as ConsultationEnquiry['paymentMethod'],
      paymentStatus: d.paymentStatus as ConsultationEnquiry['paymentStatus'],
      cashfreeOrderId: typeof d.cashfreeOrderId === 'string' ? d.cashfreeOrderId : undefined,
      cashfreePaymentId: typeof d.cashfreePaymentId === 'string' ? d.cashfreePaymentId : undefined,
      slotLockedUntil: typeof d.slotLockedUntil === 'string' ? d.slotLockedUntil : undefined,
      message: String(d.message || ''),
      status: (d.status as ConsultationEnquiry['status']) || 'Enquiry Received (Pending Clinic Review)',
      createdAt: typeof d.createdAt === 'string' ? d.createdAt : new Date().toISOString(),
    }))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}

export async function loadAssessmentResults(
  accessToken: string,
  userId?: string,
): Promise<SavedAssessmentResult[]> {
  const docs = userId
    ? await fsQueryEq('assessment_results', 'userId', toSafeId(userId), accessToken, 50)
    : await fsListCollection('assessment_results', accessToken, 200);
  return docs
    .map(({ id, data: d }) => ({
      id: String(d.id || id),
      userId: d.userId ? String(d.userId) : null,
      userName: String(d.userName || ''),
      userEmail: typeof d.userEmail === 'string' ? d.userEmail : undefined,
      assessmentId: String(d.assessmentId || ''),
      assessmentTitle: String(d.assessmentTitle || ''),
      scoringMode: (
        d.scoringMode === 'ayurvedic' || d.scoringMode === 'inverse' || d.scoringMode === 'direct_with_reverse'
          ? d.scoringMode
          : 'ayurvedic'
      ) as SavedAssessmentResult['scoringMode'],
      participant: (d.participant as SavedAssessmentResult['participant']) || {
        name: String(d.userName || ''),
      },
      summaryText: String(d.summaryText || d.summary || ''),
      standardScores: Array.isArray(d.standardScores)
        ? (d.standardScores as SavedAssessmentResult['standardScores'])
        : undefined,
      ayurvedicReport: (d.ayurvedicReport as SavedAssessmentResult['ayurvedicReport']) || undefined,
      createdAt: typeof d.createdAt === 'string' ? d.createdAt : new Date().toISOString(),
    }))
    .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
}
