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
  SavedAddress,
  SavedAssessmentResult,
  SlotLockRecord,
  StaffPermission,
  StoreSettings,
} from '../src/types.ts';
import { sanitizeShippingTiers } from '../src/utils/shipping.ts';
import type { AdminConfigRecord, D1Database, Env, StoredStaffUser, StoredUser } from './types.ts';

export function toSafeId(raw: string): string {
  const cleaned = (raw || '').replace(/[^a-zA-Z0-9_\-]/g, '-').slice(0, 128);
  return cleaned || `doc-${Date.now()}`;
}

function safeJsonParse<T>(raw: unknown, fallback: T): T {
  if (typeof raw !== 'string' || !raw) return fallback;
  try {
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export function requireDb(env: Env): D1Database | null {
  return env.DB || null;
}

// ==================== PUBLIC CATALOG (60s ISOLATE CACHE) ====================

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

function rowToProduct(r: Record<string, unknown>): Product {
  return {
    id: String(r.id),
    slug: String(r.slug || r.id),
    name: String(r.name || ''),
    category: (r.category as ProductCategory) || 'Daily Wellness',
    packSize: String(r.pack_size || ''),
    shortDescription: String(r.short_description || ''),
    fullDescription: String(r.full_description || ''),
    price: typeof r.price === 'number' ? r.price : null,
    inStock: Boolean(r.in_stock),
    stockCount: typeof r.stock_count === 'number' ? r.stock_count : 0,
    imageUrl: typeof r.image_url === 'string' && r.image_url ? r.image_url : null,
    model3dUrl: typeof r.model3d_url === 'string' && r.model3d_url ? r.model3d_url : null,
    galleryUrls: safeJsonParse<string[]>(r.gallery_urls_json, []),
    ingredients: String(r.ingredients || ''),
    usageInstructions: String(r.usage_instructions || ''),
    storageInstructions: String(r.storage_instructions || ''),
    precautions: String(r.precautions || ''),
    requiresConsultation: Boolean(r.requires_consultation),
    labTestedHeavyMetals: Boolean(r.lab_tested_heavy_metals),
    noPreservatives: Boolean(r.no_preservatives),
    published: r.published === 0 ? false : true,
    featuredHerbId: typeof r.featured_herb_id === 'string' && r.featured_herb_id ? r.featured_herb_id : undefined,
    updatedAt: String(r.updated_at || new Date().toISOString()),
  };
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

  const db = env.DB;
  if (!db) {
    return {
      products: INITIAL_PRODUCTS,
      articles: INITIAL_ARTICLES,
      settings: INITIAL_SETTINGS,
      doctors: INITIAL_DOCTORS,
      herbs: INITIAL_HERBS,
      slotLocks: [],
    };
  }

  const nowMs = Date.now();
  const [prodRes, artRes, settingsRow, slotRes] = await Promise.all([
    db.prepare('SELECT * FROM products').all(),
    db.prepare('SELECT * FROM articles').all(),
    db.prepare('SELECT data_json FROM settings WHERE id = ?').bind('store').first<{ data_json: string }>(),
    db.prepare('SELECT * FROM booked_slots WHERE locked_until_ms > ?').bind(nowMs).all(),
  ]);

  // 1. Products (merge D1 over seed; respect deleted=1 tombstones)
  const prodMap = new Map<string, Product>();
  for (const p of INITIAL_PRODUCTS) prodMap.set(p.id, p);
  for (const row of prodRes.results || []) {
    const id = String(row.id);
    if (Number(row.deleted) === 1) {
      prodMap.delete(id);
      continue;
    }
    if (!row.name) continue;
    prodMap.set(id, rowToProduct(row));
  }
  const products = Array.from(prodMap.values()).sort((a, b) => a.name.localeCompare(b.name));

  // 2. Articles
  const artMap = new Map<string, JournalArticle>();
  for (const a of INITIAL_ARTICLES) artMap.set(a.id, a);
  for (const row of artRes.results || []) {
    const id = String(row.id);
    if (!row.title) continue;
    artMap.set(id, {
      id,
      slug: String(row.slug || id),
      title: String(row.title),
      category: String(row.category || 'Ayurvedic Education'),
      readTime: String(row.read_time || '4 min read'),
      publishedDate: String(row.published_date || ''),
      excerpt: String(row.excerpt || ''),
      content: safeJsonParse<string[]>(row.content_json, []),
      author: String(row.author || 'Atmiya Ayurveda Editorial'),
      imageUrl: typeof row.image_url === 'string' && row.image_url ? row.image_url : undefined,
    });
  }
  const articles = Array.from(artMap.values());

  // 3. Settings
  let settings: StoreSettings = { ...INITIAL_SETTINGS };
  if (settingsRow?.data_json) {
    const d = safeJsonParse<Record<string, unknown>>(settingsRow.data_json, {});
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
      shippingTiers:
        Array.isArray(d.shippingTiers) && d.shippingTiers.length > 0
          ? sanitizeShippingTiers(d.shippingTiers)
          : INITIAL_SETTINGS.shippingTiers,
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

  // 4. Doctors
  const doctors: DoctorProfile[] = INITIAL_DOCTORS.map((doc) => {
    const docId = doc.id as 'doc-sahaj' | 'doc-pranita';
    const override = settings.doctorProfiles?.[docId];
    const photo =
      (typeof override?.photoUrl === 'string' && override.photoUrl.trim() ? override.photoUrl.trim() : null) ||
      (settings.doctorPhotos && typeof settings.doctorPhotos[docId] === 'string' && settings.doctorPhotos[docId]
        ? settings.doctorPhotos[docId]
        : null) ||
      doc.photoUrl ||
      null;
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
  const slotLocks: SlotLockRecord[] = (slotRes.results || []).map((r) => ({
    id: String(r.id),
    doctorId: r.doctor_id === 'doc-pranita' ? 'doc-pranita' : 'doc-sahaj',
    date: String(r.date || ''),
    timeSlot: String(r.time_slot || ''),
    lockedUntil: String(r.locked_until || ''),
    lockedUntilMs: Number(r.locked_until_ms || 0),
    enquiryReference: String(r.enquiry_reference || ''),
    createdAt: String(r.created_at || new Date().toISOString()),
  }));

  const result = { products, articles, settings, doctors, herbs: INITIAL_HERBS, slotLocks };
  cachedPublicCatalog = { data: result, fetchedAt: Date.now() };
  return result;
}

// ==================== PRODUCTS & ARTICLES & SETTINGS ====================

export async function saveProductD1(db: D1Database, p: Product, createdAt?: string): Promise<void> {
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT OR REPLACE INTO products (
        id, slug, name, category, pack_size, short_description, full_description,
        price, in_stock, stock_count, image_url, model3d_url, gallery_urls_json,
        ingredients, usage_instructions, storage_instructions, precautions,
        requires_consultation, lab_tested_heavy_metals, no_preservatives,
        published, deleted, featured_herb_id, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?, ?)`,
    )
    .bind(
      p.id,
      p.slug || p.id,
      p.name,
      p.category || 'Daily Wellness',
      p.packSize || '',
      p.shortDescription || '',
      p.fullDescription || '',
      typeof p.price === 'number' ? p.price : null,
      p.inStock ? 1 : 0,
      Number(p.stockCount || 0),
      p.imageUrl || null,
      p.model3dUrl || null,
      JSON.stringify(Array.isArray(p.galleryUrls) ? p.galleryUrls : []),
      p.ingredients || '',
      p.usageInstructions || '',
      p.storageInstructions || '',
      p.precautions || '',
      p.requiresConsultation ? 1 : 0,
      p.labTestedHeavyMetals ? 1 : 0,
      p.noPreservatives ? 1 : 0,
      p.published === false ? 0 : 1,
      p.featuredHerbId || null,
      createdAt || now,
      p.updatedAt || now,
    )
    .run();
  invalidatePublicCatalogCache();
}

export async function getProductByIdD1(db: D1Database, id: string): Promise<Product | null> {
  const row = await db.prepare('SELECT * FROM products WHERE id = ? AND deleted = 0').bind(id).first();
  return row ? rowToProduct(row) : null;
}

export async function deleteProductD1(db: D1Database, id: string, isSeed: boolean): Promise<void> {
  if (isSeed) {
    const now = new Date().toISOString();
    await db
      .prepare(
        `INSERT OR REPLACE INTO products (id, slug, name, category, deleted, created_at, updated_at)
         VALUES (?, ?, '', 'Daily Wellness', 1, ?, ?)`,
      )
      .bind(id, id, now, now)
      .run();
  } else {
    await db.prepare('DELETE FROM products WHERE id = ?').bind(id).run();
  }
  invalidatePublicCatalogCache();
}

export async function saveArticleD1(db: D1Database, a: JournalArticle, createdAt?: string): Promise<void> {
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT OR REPLACE INTO articles (
        id, slug, title, category, read_time, published_date, excerpt,
        content_json, author, image_url, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      a.id,
      a.slug || a.id,
      a.title,
      a.category || 'Ayurvedic Education',
      a.readTime || '4 min read',
      a.publishedDate || '',
      a.excerpt || '',
      JSON.stringify(Array.isArray(a.content) ? a.content : []),
      a.author || 'Atmiya Ayurveda Editorial',
      a.imageUrl || null,
      createdAt || now,
      now,
    )
    .run();
  invalidatePublicCatalogCache();
}

export async function deleteArticleD1(db: D1Database, id: string): Promise<void> {
  await db.prepare('DELETE FROM articles WHERE id = ?').bind(id).run();
  invalidatePublicCatalogCache();
}

export async function getSettingsRawD1(db: D1Database): Promise<Record<string, unknown>> {
  const row = await db.prepare('SELECT data_json FROM settings WHERE id = ?').bind('store').first<{ data_json: string }>();
  return row ? safeJsonParse<Record<string, unknown>>(row.data_json, {}) : {};
}

export async function saveSettingsD1(db: D1Database, nextSettings: Record<string, unknown>): Promise<void> {
  const now = new Date().toISOString();
  await db
    .prepare('INSERT OR REPLACE INTO settings (id, data_json, updated_at) VALUES (?, ?, ?)')
    .bind('store', JSON.stringify(nextSettings), now)
    .run();
  invalidatePublicCatalogCache();
}

// ==================== MEDIA (IMAGES & CHUNKED VIDEOS) ====================

const D1_MEDIA_CHUNK_LEN = 75_000;

export async function saveMediaD1(
  db: D1Database,
  mediaId: string,
  mimeType: string,
  rawBase64: string,
): Promise<void> {
  const now = new Date().toISOString();
  if (rawBase64.length <= D1_MEDIA_CHUNK_LEN) {
    await db
      .prepare(
        `INSERT OR REPLACE INTO product_images (id, mime_type, data_url, chunk_count, chunk_data, created_at, updated_at)
         VALUES (?, ?, ?, 0, NULL, ?, ?)`,
      )
      .bind(mediaId, mimeType, `data:${mimeType};base64,${rawBase64}`, now, now)
      .run();
    return;
  }

  const chunkCount = Math.ceil(rawBase64.length / D1_MEDIA_CHUNK_LEN);
  const stmts = [
    db
      .prepare(
        `INSERT OR REPLACE INTO product_images (id, mime_type, data_url, chunk_count, chunk_data, created_at, updated_at)
         VALUES (?, ?, NULL, ?, NULL, ?, ?)`,
      )
      .bind(mediaId, mimeType, chunkCount, now, now),
  ];
  for (let i = 0; i < chunkCount; i++) {
    const slice = rawBase64.slice(i * D1_MEDIA_CHUNK_LEN, (i + 1) * D1_MEDIA_CHUNK_LEN);
    stmts.push(
      db
        .prepare(
          `INSERT OR REPLACE INTO product_images (id, mime_type, data_url, chunk_count, chunk_data, created_at, updated_at)
           VALUES (?, '', NULL, 0, ?, ?, ?)`,
        )
        .bind(`${mediaId}_c${i}`, slice, now, now),
    );
  }
  await db.batch(stmts);
}

export async function getMediaD1(
  db: D1Database,
  mediaId: string,
): Promise<{ mimeType: string; base64Payload: string } | null> {
  const doc = await db.prepare('SELECT * FROM product_images WHERE id = ?').bind(mediaId).first();
  if (!doc) return null;

  const chunkCount = typeof doc.chunk_count === 'number' ? doc.chunk_count : 0;
  if (chunkCount > 0 && typeof doc.mime_type === 'string') {
    const allowedMime = /^(image\/(?:webp|jpeg|jpg|png)|video\/(?:mp4|webm|quicktime))$/.exec(doc.mime_type);
    if (!allowedMime) return null;
    const mimeType = allowedMime[1] === 'image/jpg' ? 'image/jpeg' : allowedMime[1];
    const ids = Array.from({ length: chunkCount }, (_, i) => `${mediaId}_c${i}`);
    const placeholders = ids.map(() => '?').join(',');
    const res = await db
      .prepare(`SELECT id, chunk_data FROM product_images WHERE id IN (${placeholders})`)
      .bind(...ids)
      .all();
    const map = new Map<string, string>();
    for (const r of res.results || []) {
      if (typeof r.chunk_data === 'string') map.set(String(r.id), r.chunk_data);
    }
    const parts: string[] = [];
    for (const cid of ids) {
      const part = map.get(cid);
      if (!part) return null;
      parts.push(part);
    }
    return { mimeType, base64Payload: parts.join('') };
  }

  const dataUrl = typeof doc.data_url === 'string' ? doc.data_url : '';
  const match = /^data:(image\/(?:webp|jpeg|jpg|png)|video\/(?:mp4|webm|quicktime));base64,([A-Za-z0-9+/=]+)$/.exec(
    dataUrl,
  );
  if (!match) return null;
  return {
    mimeType: match[1] === 'image/jpg' ? 'image/jpeg' : match[1],
    base64Payload: match[2],
  };
}

// ==================== COUPONS ====================

export async function loadAllCoupons(env: Env): Promise<CouponCode[]> {
  if (!env.DB) return INITIAL_COUPONS;
  const res = await env.DB.prepare('SELECT * FROM coupons').all();
  if (!res.results || res.results.length === 0) return INITIAL_COUPONS;
  return res.results.map((r) => ({
    code: String(r.code).toUpperCase(),
    type: r.type === 'flat' ? 'flat' : 'percent',
    value: Math.max(1, Number(r.value || 10)),
    minSubtotal: Math.max(0, Number(r.min_subtotal || 0)),
    active: Boolean(r.active),
    scope: r.scope === 'consultation' ? 'consultation' : 'checkout',
  }));
}

export async function loadCouponByCode(env: Env, code: string): Promise<CouponCode | null> {
  const safeCode = (code || '').trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '');
  if (!safeCode) return null;
  if (!env.DB) return INITIAL_COUPONS.find((c) => c.code.toUpperCase() === safeCode) || null;
  const r = await env.DB.prepare('SELECT * FROM coupons WHERE code = ?').bind(safeCode).first();
  if (!r) return null;
  return {
    code: String(r.code).toUpperCase(),
    type: r.type === 'flat' ? 'flat' : 'percent',
    value: Math.max(1, Number(r.value || 10)),
    minSubtotal: Math.max(0, Number(r.min_subtotal || 0)),
    active: Boolean(r.active),
    scope: r.scope === 'consultation' ? 'consultation' : 'checkout',
  };
}

export async function saveCouponD1(db: D1Database, c: CouponCode): Promise<void> {
  await db
    .prepare(
      `INSERT OR REPLACE INTO coupons (code, type, value, min_subtotal, active, scope, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      c.code.toUpperCase(),
      c.type,
      c.value,
      c.minSubtotal,
      c.active ? 1 : 0,
      c.scope || 'checkout',
      new Date().toISOString(),
    )
    .run();
}

export async function deleteCouponD1(db: D1Database, code: string): Promise<void> {
  await db.prepare('DELETE FROM coupons WHERE code = ?').bind(code.toUpperCase()).run();
}

// ==================== USERS & STAFF & ADMIN CONFIG ====================

function rowToStoredUser(r: Record<string, unknown>): StoredUser {
  return {
    id: String(r.id),
    name: String(r.name || 'Customer'),
    email: String(r.email || '').toLowerCase(),
    phone: String(r.phone || ''),
    gender: typeof r.gender === 'string' && r.gender ? r.gender : undefined,
    dob: typeof r.dob === 'string' && r.dob ? r.dob : undefined,
    addresses: safeJsonParse<SavedAddress[]>(r.addresses_json, []),
    wishlist: safeJsonParse<string[]>(r.wishlist_json, []),
    passwordHash: String(r.password_hash || ''),
    passwordUpdatedAt: typeof r.password_updated_at === 'string' ? r.password_updated_at : undefined,
    resetToken: typeof r.reset_token === 'string' ? r.reset_token : undefined,
    resetExpiresAt: typeof r.reset_expires_at === 'number' ? r.reset_expires_at : undefined,
    authProvider:
      r.auth_provider === 'google' || r.auth_provider === 'admin_created'
        ? r.auth_provider
        : 'password',
    createdAt: String(r.created_at || new Date().toISOString()),
  };
}

export async function loadAllUsers(db: D1Database): Promise<StoredUser[]> {
  const res = await db.prepare('SELECT * FROM users ORDER BY created_at DESC').all();
  return (res.results || []).map(rowToStoredUser);
}

export async function loadUserById(db: D1Database, id: string): Promise<StoredUser | null> {
  const r = await db.prepare('SELECT * FROM users WHERE id = ?').bind(id).first();
  return r ? rowToStoredUser(r) : null;
}

export async function loadUserByEmail(db: D1Database, email: string): Promise<StoredUser | null> {
  const r = await db
    .prepare('SELECT * FROM users WHERE LOWER(email) = LOWER(?) LIMIT 1')
    .bind(email.trim())
    .first();
  return r ? rowToStoredUser(r) : null;
}

export async function loadUserByPhone(db: D1Database, phone: string): Promise<StoredUser | null> {
  const r = await db.prepare('SELECT * FROM users WHERE phone = ? LIMIT 1').bind(phone.trim()).first();
  return r ? rowToStoredUser(r) : null;
}

export async function saveUserD1(db: D1Database, user: StoredUser): Promise<void> {
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT OR REPLACE INTO users (
        id, name, email, phone, gender, dob, addresses_json, wishlist_json,
        password_hash, password_updated_at, reset_token, reset_expires_at,
        auth_provider, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      user.id,
      user.name,
      user.email.toLowerCase(),
      user.phone || '',
      user.gender || null,
      user.dob || null,
      JSON.stringify(user.addresses || []),
      JSON.stringify(user.wishlist || []),
      user.passwordHash || '',
      user.passwordUpdatedAt || null,
      user.resetToken || null,
      typeof user.resetExpiresAt === 'number' ? user.resetExpiresAt : null,
      user.authProvider || 'password',
      user.createdAt || now,
      now,
    )
    .run();
}

export async function deleteUserD1(db: D1Database, id: string): Promise<void> {
  await db.prepare('DELETE FROM users WHERE id = ?').bind(id).run();
}

function rowToStaff(r: Record<string, unknown>): StoredStaffUser {
  return {
    id: String(r.id),
    username: String(r.username).toLowerCase(),
    name: String(r.name || 'Staff'),
    active: Boolean(r.active),
    permissions: safeJsonParse<StaffPermission[]>(r.permissions_json, []),
    passwordHash: String(r.password_hash || ''),
    passwordUpdatedAt: typeof r.password_updated_at === 'string' ? r.password_updated_at : undefined,
    resetToken: typeof r.reset_token === 'string' ? r.reset_token : undefined,
    resetExpiresAt: typeof r.reset_expires_at === 'number' ? r.reset_expires_at : undefined,
    createdAt: String(r.created_at || new Date().toISOString()),
    updatedAt: String(r.updated_at || new Date().toISOString()),
  };
}

export async function loadAllStaffUsers(db: D1Database): Promise<StoredStaffUser[]> {
  const res = await db.prepare('SELECT * FROM staff_users').all();
  return (res.results || []).map(rowToStaff);
}

export async function saveStaffUserD1(db: D1Database, s: StoredStaffUser): Promise<void> {
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT OR REPLACE INTO staff_users (
        id, username, name, active, permissions_json, password_hash,
        password_updated_at, reset_token, reset_expires_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      s.id,
      s.username.toLowerCase(),
      s.name,
      s.active ? 1 : 0,
      JSON.stringify(s.permissions || []),
      s.passwordHash || '',
      s.passwordUpdatedAt || null,
      s.resetToken || null,
      typeof s.resetExpiresAt === 'number' ? s.resetExpiresAt : null,
      s.createdAt || now,
      s.updatedAt || now,
    )
    .run();
}

export async function deleteStaffUserD1(db: D1Database, id: string): Promise<void> {
  await db.prepare('DELETE FROM staff_users WHERE id = ?').bind(id).run();
}

export async function loadAdminConfig(db: D1Database): Promise<AdminConfigRecord> {
  const r = await db.prepare('SELECT * FROM admin_config WHERE id = ?').bind('credentials').first();
  if (!r) return { adminId: null, adminPasswordHash: null };
  return {
    adminId: typeof r.admin_id === 'string' && r.admin_id ? r.admin_id : null,
    adminPasswordHash:
      typeof r.admin_password_hash === 'string' && r.admin_password_hash ? r.admin_password_hash : null,
    updatedAt: typeof r.updated_at === 'string' ? r.updated_at : undefined,
    resetToken: typeof r.reset_token === 'string' ? r.reset_token : undefined,
    resetExpiresAt: typeof r.reset_expires_at === 'number' ? r.reset_expires_at : undefined,
  };
}

export async function saveAdminConfigD1(db: D1Database, cfg: AdminConfigRecord): Promise<void> {
  await db
    .prepare(
      `INSERT OR REPLACE INTO admin_config (id, admin_id, admin_password_hash, reset_token, reset_expires_at, updated_at)
       VALUES ('credentials', ?, ?, ?, ?, ?)`,
    )
    .bind(
      cfg.adminId || null,
      cfg.adminPasswordHash || null,
      cfg.resetToken || null,
      typeof cfg.resetExpiresAt === 'number' ? cfg.resetExpiresAt : null,
      cfg.updatedAt || new Date().toISOString(),
    )
    .run();
}

// ==================== ORDERS ====================

function rowToOrder(r: Record<string, unknown>): OrderRecord {
  return {
    id: String(r.id),
    reference: String(r.reference),
    userId: typeof r.user_id === 'string' && r.user_id ? r.user_id : null,
    customer: safeJsonParse<OrderRecord['customer']>(r.customer_json, {} as OrderRecord['customer']),
    items: safeJsonParse<OrderRecord['items']>(r.items_json, []),
    subtotal: Number(r.subtotal || 0),
    discountAmount: Number(r.discount_amount || 0),
    couponCode: typeof r.coupon_code === 'string' ? r.coupon_code : null,
    shippingCharge: Number(r.shipping_charge || 0),
    taxAmount: Number(r.tax_amount || 0),
    totalAmount: Number(r.total_amount || 0),
    paymentMethod: r.payment_method === 'cashfree' ? 'cashfree' : 'cod',
    paymentStatus: (r.payment_status as OrderRecord['paymentStatus']) || 'pending',
    cashfreeOrderId: typeof r.cashfree_order_id === 'string' ? r.cashfree_order_id : undefined,
    cashfreePaymentId: typeof r.cashfree_payment_id === 'string' ? r.cashfree_payment_id : undefined,
    status: (r.status as OrderRecord['status']) || 'Pending Payment',
    notificationStatus: safeJsonParse<OrderRecord['notificationStatus']>(r.notification_status_json, {
      businessEmail: 'not_configured',
      customerEmail: 'not_configured',
      whatsapp: 'not_configured',
    }),
    shiprocket: r.shiprocket_json ? safeJsonParse<OrderRecord['shiprocket']>(r.shiprocket_json, undefined) : undefined,
    createdAt: String(r.created_at || new Date().toISOString()),
    updatedAt: String(r.updated_at || new Date().toISOString()),
  };
}

export async function loadAllOrders(db: D1Database): Promise<OrderRecord[]> {
  const res = await db.prepare('SELECT * FROM orders ORDER BY created_at DESC LIMIT 500').all();
  return (res.results || []).map(rowToOrder);
}

export async function loadOrderByIdD1(db: D1Database, id: string): Promise<OrderRecord | null> {
  const r = await db.prepare('SELECT * FROM orders WHERE id = ?').bind(id).first();
  return r ? rowToOrder(r) : null;
}

export async function loadOrderByReferenceD1(db: D1Database, ref: string): Promise<OrderRecord | null> {
  const r = await db.prepare('SELECT * FROM orders WHERE reference = ? LIMIT 1').bind(ref).first();
  return r ? rowToOrder(r) : null;
}

export async function loadOrderByCashfreeIdD1(db: D1Database, cfId: string): Promise<OrderRecord | null> {
  const r = await db.prepare('SELECT * FROM orders WHERE cashfree_order_id = ? LIMIT 1').bind(cfId).first();
  return r ? rowToOrder(r) : null;
}

export async function loadOrdersByUserIdD1(db: D1Database, userId: string): Promise<OrderRecord[]> {
  const res = await db
    .prepare('SELECT * FROM orders WHERE user_id = ? ORDER BY created_at DESC LIMIT 50')
    .bind(userId)
    .all();
  return (res.results || []).map(rowToOrder);
}

export async function saveOrderD1(db: D1Database, o: OrderRecord): Promise<void> {
  await db
    .prepare(
      `INSERT OR REPLACE INTO orders (
        id, reference, user_id, customer_json, items_json, subtotal, discount_amount,
        coupon_code, shipping_charge, tax_amount, total_amount, payment_method,
        payment_status, cashfree_order_id, cashfree_payment_id, status,
        notification_status_json, shiprocket_json, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      o.id,
      o.reference,
      o.userId || null,
      JSON.stringify(o.customer),
      JSON.stringify(o.items),
      o.subtotal,
      o.discountAmount,
      o.couponCode || null,
      o.shippingCharge,
      o.taxAmount,
      o.totalAmount,
      o.paymentMethod,
      o.paymentStatus,
      o.cashfreeOrderId || null,
      o.cashfreePaymentId || null,
      o.status,
      JSON.stringify(o.notificationStatus || {}),
      o.shiprocket ? JSON.stringify(o.shiprocket) : null,
      o.createdAt,
      o.updatedAt,
    )
    .run();
}

export async function deleteOrderD1(db: D1Database, id: string): Promise<void> {
  await db.prepare('DELETE FROM orders WHERE id = ?').bind(id).run();
}

export async function loadActiveShipmentOrdersD1(db: D1Database): Promise<OrderRecord[]> {
  const res = await db
    .prepare(
      `SELECT * FROM orders
       WHERE shiprocket_json IS NOT NULL
         AND status NOT IN ('Delivered', 'Cancelled', 'Payment Failed')
       ORDER BY created_at DESC LIMIT 200`,
    )
    .all();
  return (res.results || []).map(rowToOrder);
}

// ==================== CONSULTATIONS & SLOTS ====================

function rowToConsultation(r: Record<string, unknown>): ConsultationEnquiry {
  return {
    id: String(r.id),
    reference: String(r.reference),
    userId: typeof r.user_id === 'string' && r.user_id ? r.user_id : undefined,
    fullName: String(r.full_name || ''),
    phone: String(r.phone || ''),
    email: String(r.email || ''),
    city: String(r.city || ''),
    dateOfBirth: typeof r.date_of_birth === 'string' ? r.date_of_birth : undefined,
    consultationType: String(r.consultation_type || ''),
    consultationMode:
      r.consultation_mode === 'in-person' || r.consultation_mode === 'video'
        ? r.consultation_mode
        : undefined,
    isFollowUp: Boolean(r.is_follow_up),
    doctorId: r.doctor_id === 'doc-sahaj' || r.doctor_id === 'doc-pranita' ? r.doctor_id : undefined,
    doctorName: typeof r.doctor_name === 'string' ? r.doctor_name : undefined,
    preferredDate: String(r.preferred_date || ''),
    timeSlot: typeof r.time_slot === 'string' ? r.time_slot : undefined,
    feeAmount: typeof r.fee_amount === 'number' ? r.fee_amount : undefined,
    originalFeeAmount: typeof r.original_fee_amount === 'number' ? r.original_fee_amount : undefined,
    couponCode: typeof r.coupon_code === 'string' ? r.coupon_code : undefined,
    discountAmount: typeof r.discount_amount === 'number' ? r.discount_amount : undefined,
    paymentMethod: r.payment_method === 'cashfree' ? 'cashfree' : undefined,
    paymentStatus: (r.payment_status as ConsultationEnquiry['paymentStatus']) || undefined,
    cashfreeOrderId: typeof r.cashfree_order_id === 'string' ? r.cashfree_order_id : undefined,
    cashfreePaymentId: typeof r.cashfree_payment_id === 'string' ? r.cashfree_payment_id : undefined,
    slotLockedUntil: typeof r.slot_locked_until === 'string' ? r.slot_locked_until : undefined,
    notificationDelivery:
      r.notification_delivery === 'sent' || r.notification_delivery === 'not_configured'
        ? r.notification_delivery
        : undefined,
    message: String(r.message || ''),
    status: (r.status as ConsultationEnquiry['status']) || 'Enquiry Received (Pending Clinic Review)',
    createdAt: String(r.created_at || new Date().toISOString()),
    updatedAt: typeof r.updated_at === 'string' ? r.updated_at : undefined,
  };
}

export async function loadAllConsultations(db: D1Database): Promise<ConsultationEnquiry[]> {
  const res = await db.prepare('SELECT * FROM consultations ORDER BY created_at DESC LIMIT 500').all();
  return (res.results || []).map(rowToConsultation);
}

export async function loadConsultationByIdD1(db: D1Database, id: string): Promise<ConsultationEnquiry | null> {
  const r = await db.prepare('SELECT * FROM consultations WHERE id = ?').bind(id).first();
  return r ? rowToConsultation(r) : null;
}

export async function loadConsultationByReferenceD1(db: D1Database, ref: string): Promise<ConsultationEnquiry | null> {
  const r = await db.prepare('SELECT * FROM consultations WHERE reference = ? LIMIT 1').bind(ref).first();
  return r ? rowToConsultation(r) : null;
}

export async function loadConsultationsByUserIdD1(db: D1Database, userId: string): Promise<ConsultationEnquiry[]> {
  const res = await db
    .prepare('SELECT * FROM consultations WHERE user_id = ? ORDER BY created_at DESC LIMIT 50')
    .bind(userId)
    .all();
  return (res.results || []).map(rowToConsultation);
}

export async function loadConsultationsByEmailD1(db: D1Database, email: string): Promise<ConsultationEnquiry[]> {
  const res = await db
    .prepare('SELECT * FROM consultations WHERE LOWER(email) = LOWER(?) ORDER BY created_at DESC LIMIT 50')
    .bind(email.trim())
    .all();
  return (res.results || []).map(rowToConsultation);
}

export async function saveConsultationD1(db: D1Database, c: ConsultationEnquiry): Promise<void> {
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT OR REPLACE INTO consultations (
        id, reference, user_id, full_name, phone, email, city, date_of_birth,
        consultation_type, consultation_mode, is_follow_up, doctor_id, doctor_name,
        preferred_date, time_slot, fee_amount, original_fee_amount, coupon_code,
        discount_amount, payment_method, payment_status, cashfree_order_id,
        cashfree_payment_id, slot_locked_until, notification_delivery, message,
        status, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      c.id,
      c.reference,
      c.userId || null,
      c.fullName,
      c.phone || '',
      c.email || '',
      c.city || '',
      c.dateOfBirth || null,
      c.consultationType || '',
      c.consultationMode || null,
      c.isFollowUp ? 1 : 0,
      c.doctorId || null,
      c.doctorName || null,
      c.preferredDate || '',
      c.timeSlot || null,
      typeof c.feeAmount === 'number' ? c.feeAmount : null,
      typeof c.originalFeeAmount === 'number' ? c.originalFeeAmount : null,
      c.couponCode || null,
      typeof c.discountAmount === 'number' ? c.discountAmount : null,
      c.paymentMethod || null,
      c.paymentStatus || null,
      c.cashfreeOrderId || null,
      c.cashfreePaymentId || null,
      c.slotLockedUntil || null,
      c.notificationDelivery || null,
      c.message || '',
      c.status,
      c.createdAt || now,
      c.updatedAt || now,
    )
    .run();
}

export async function deleteConsultationD1(db: D1Database, id: string): Promise<void> {
  await db.prepare('DELETE FROM consultations WHERE id = ?').bind(id).run();
}

export async function saveBookedSlotD1(db: D1Database, s: SlotLockRecord): Promise<void> {
  await db
    .prepare(
      `INSERT OR REPLACE INTO booked_slots (
        id, doctor_id, date, time_slot, locked_until, locked_until_ms, enquiry_reference, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(s.id, s.doctorId, s.date, s.timeSlot, s.lockedUntil, s.lockedUntilMs, s.enquiryReference, s.createdAt)
    .run();
  invalidatePublicCatalogCache();
}

export async function deleteBookedSlotD1(db: D1Database, id: string): Promise<void> {
  await db.prepare('DELETE FROM booked_slots WHERE id = ?').bind(id).run();
  invalidatePublicCatalogCache();
}

// ==================== ASSESSMENT RESULTS ====================

function rowToAssessment(r: Record<string, unknown>): SavedAssessmentResult {
  return {
    id: String(r.id),
    userId: typeof r.user_id === 'string' && r.user_id ? r.user_id : null,
    userName: String(r.user_name || 'Guest'),
    userEmail: typeof r.user_email === 'string' && r.user_email ? r.user_email : undefined,
    assessmentId: String(r.assessment_id || ''),
    assessmentTitle: String(r.assessment_title || ''),
    scoringMode:
      r.scoring_mode === 'ayurvedic' || r.scoring_mode === 'inverse'
        ? r.scoring_mode
        : 'direct_with_reverse',
    participant: safeJsonParse<SavedAssessmentResult['participant']>(r.participant_json, {
      name: String(r.user_name || 'Guest'),
    }),
    summaryText: String(r.summary_text || ''),
    standardScores: r.standard_scores_json
      ? safeJsonParse<SavedAssessmentResult['standardScores']>(r.standard_scores_json, undefined)
      : undefined,
    ayurvedicReport: r.ayurvedic_report_json
      ? safeJsonParse<SavedAssessmentResult['ayurvedicReport']>(r.ayurvedic_report_json, undefined)
      : undefined,
    createdAt: String(r.created_at || new Date().toISOString()),
  };
}

export async function loadAssessmentResults(db: D1Database, userId?: string): Promise<SavedAssessmentResult[]> {
  const res = userId
    ? await db
        .prepare('SELECT * FROM assessment_results WHERE user_id = ? ORDER BY created_at DESC LIMIT 50')
        .bind(userId)
        .all()
    : await db.prepare('SELECT * FROM assessment_results ORDER BY created_at DESC LIMIT 200').all();
  return (res.results || []).map(rowToAssessment);
}

export async function saveAssessmentResultD1(db: D1Database, r: SavedAssessmentResult): Promise<void> {
  await db
    .prepare(
      `INSERT OR REPLACE INTO assessment_results (
        id, user_id, user_name, user_email, assessment_id, assessment_title,
        scoring_mode, participant_json, summary_text, standard_scores_json,
        ayurvedic_report_json, created_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    )
    .bind(
      r.id,
      r.userId || null,
      r.userName,
      r.userEmail || null,
      r.assessmentId,
      r.assessmentTitle,
      r.scoringMode,
      JSON.stringify(r.participant),
      r.summaryText,
      r.standardScores ? JSON.stringify(r.standardScores) : null,
      r.ayurvedicReport ? JSON.stringify(r.ayurvedicReport) : null,
      r.createdAt,
    )
    .run();
}

export async function deleteAssessmentResultD1(db: D1Database, id: string): Promise<void> {
  await db.prepare('DELETE FROM assessment_results WHERE id = ?').bind(id).run();
}

// ==================== PREORDER SUBSCRIBERS ====================

export async function savePreorderSubscriberD1(
  db: D1Database,
  sub: { id: string; email: string; name?: string; targetDate?: string },
): Promise<void> {
  const now = new Date().toISOString();
  await db
    .prepare(
      `INSERT OR REPLACE INTO preorder_subscribers (
        id, email, name, target_date, notified, notified_at, created_at, updated_at
      ) VALUES (?, ?, ?, ?, 0, NULL, ?, ?)`,
    )
    .bind(sub.id, sub.email, sub.name || null, sub.targetDate || null, now, now)
    .run();
}

export async function loadPendingPreorderSubscribersD1(
  db: D1Database,
): Promise<Array<{ id: string; email: string; name?: string }>> {
  const res = await db
    .prepare('SELECT id, email, name FROM preorder_subscribers WHERE notified = 0')
    .all();
  return (res.results || []).map((r) => ({
    id: String(r.id),
    email: String(r.email),
    name: typeof r.name === 'string' ? r.name : undefined,
  }));
}

export async function markPreorderSubscriberNotifiedD1(
  db: D1Database,
  id: string,
  notifiedAt: string,
): Promise<void> {
  await db
    .prepare('UPDATE preorder_subscribers SET notified = 1, notified_at = ?, updated_at = ? WHERE id = ?')
    .bind(notifiedAt, notifiedAt, id)
    .run();
}
