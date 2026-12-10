import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  DoctorScheduleConfig,
  JournalArticle,
  Product,
  ProductCategory,
  SlotLockRecord,
  StoreSettings,
} from '../src/types.ts';
import { DEFAULT_DOCTOR_SCHEDULES } from './seedData.ts';
import { getDb, saveDb } from './store.ts';

interface FirebaseConfig {
  projectId: string;
  firestoreDatabaseId: string;
  apiKey?: string;
}

function loadFirebaseConfig(): FirebaseConfig | null {
  try {
    const cfgPath = path.resolve(process.cwd(), 'firebase-applet-config.json');
    if (!fs.existsSync(cfgPath)) return null;
    const raw = JSON.parse(fs.readFileSync(cfgPath, 'utf-8')) as Partial<FirebaseConfig>;
    if (!raw.projectId || !raw.firestoreDatabaseId) return null;
    return {
      projectId: raw.projectId,
      firestoreDatabaseId: raw.firestoreDatabaseId,
      apiKey: typeof raw.apiKey === 'string' ? raw.apiKey : undefined,
    };
  } catch {
    return null;
  }
}

const firebaseCfg = loadFirebaseConfig();

export function getFirestoreRestBaseUrl(): string | null {
  if (!firebaseCfg) return null;
  return `https://firestore.googleapis.com/v1/projects/${firebaseCfg.projectId}/databases/${firebaseCfg.firestoreDatabaseId}/documents`;
}

function withApiKey(url: string): string {
  if (!firebaseCfg?.apiKey) return url;
  const sep = url.includes('?') ? '&' : '?';
  return `${url}${sep}key=${encodeURIComponent(firebaseCfg.apiKey)}`;
}

async function runFirestoreCollectionQuery(
  baseUrl: string,
  collectionId: string,
  limit = 200,
): Promise<Array<{ name: string; fields?: Record<string, Record<string, unknown>> }>> {
  const resp = await fetch(withApiKey(`${baseUrl}:runQuery`), {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      structuredQuery: {
        from: [{ collectionId }],
        limit,
      },
    }),
    signal: AbortSignal.timeout(10000),
  });
  if (!resp.ok) return [];
  const rows = (await resp.json()) as Array<{
    document?: { name: string; fields?: Record<string, Record<string, unknown>> };
  }>;
  if (!Array.isArray(rows)) return [];
  return rows
    .map((r) => r.document)
    .filter((d): d is { name: string; fields?: Record<string, Record<string, unknown>> } =>
      Boolean(d && d.name),
    );
}

// Decode Firestore REST Value JSON into plain JS values
function decodeFirestoreValue(val: Record<string, unknown> | undefined): unknown {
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

function decodeFirestoreFields(fields: Record<string, Record<string, unknown>> | undefined): Record<string, unknown> {
  const out: Record<string, unknown> = {};
  if (!fields) return out;
  for (const [k, v] of Object.entries(fields)) {
    out[k] = decodeFirestoreValue(v);
  }
  return out;
}

const imageMemCache = new Map<string, { mimeType: string; buffer: Buffer }>();

export function cacheImageInMemory(imageId: string, mimeType: string, buffer: Buffer): void {
  imageMemCache.set(imageId, { mimeType, buffer });
}

export async function fetchProductImageBytes(
  imageId: string,
): Promise<{ mimeType: string; buffer: Buffer } | null> {
  if (!/^[a-zA-Z0-9_\-]+$/.test(imageId)) return null;

  const cached = imageMemCache.get(imageId);
  if (cached) return cached;

  const baseUrl = getFirestoreRestBaseUrl();
  if (!baseUrl) return null;

  try {
    const resp = await fetch(withApiKey(`${baseUrl}/product_images/${encodeURIComponent(imageId)}`), {
      signal: AbortSignal.timeout(10000),
    });
    if (!resp.ok) return null;
    const json = (await resp.json()) as { fields?: Record<string, Record<string, unknown>> };
    const decoded = decodeFirestoreFields(json.fields);
    const dataUrl = typeof decoded.dataUrl === 'string' ? decoded.dataUrl : '';
    const match = /^data:(image\/(?:webp|jpeg|jpg|png));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) return null;
    const mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
    const buffer = Buffer.from(match[2], 'base64');
    imageMemCache.set(imageId, { mimeType, buffer });
    return { mimeType, buffer };
  } catch {
    return null;
  }
}

export async function fetchCouponFromFirestore(
  code: string,
): Promise<{ code: string; type: 'percent' | 'flat'; value: number; minSubtotal: number; active: boolean } | null> {
  const safeCode = code.trim().toUpperCase().replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 40);
  if (!safeCode || !/^[a-zA-Z0-9_\-]+$/.test(safeCode)) return null;

  const baseUrl = getFirestoreRestBaseUrl();
  if (!baseUrl) return null;

  try {
    const resp = await fetch(withApiKey(`${baseUrl}/coupons/${encodeURIComponent(safeCode)}`), {
      signal: AbortSignal.timeout(10000),
    });
    if (!resp.ok) return null;
    const json = (await resp.json()) as { fields?: Record<string, Record<string, unknown>> };
    const decoded = decodeFirestoreFields(json.fields);
    if (!decoded || typeof decoded.active !== 'boolean') return null;
    return {
      code: String(decoded.code || safeCode).toUpperCase(),
      type: decoded.type === 'flat' ? 'flat' : 'percent',
      value: Math.max(1, Number(decoded.value || 10)),
      minSubtotal: Math.max(0, Number(decoded.minSubtotal || 0)),
      active: Boolean(decoded.active),
    };
  } catch {
    return null;
  }
}

export async function hydratePublicCatalogFromFirestore(): Promise<void> {
  const baseUrl = getFirestoreRestBaseUrl();
  if (!baseUrl) return;

  try {
    const db = getDb();
    let changed = false;

    // 1. Hydrate Products (merge custom/updated products over fresh seed)
    const prodDocs = await runFirestoreCollectionQuery(baseUrl, 'products', 200);
    if (prodDocs.length > 0) {
      const merged = new Map<string, Product>();
      for (const p of db.products) merged.set(p.id, p);

      for (const docItem of prodDocs) {
        const docId = docItem.name.split('/').pop() || '';
        const d = decodeFirestoreFields(docItem.fields);
        if (!docId || !d.name) continue;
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
          galleryUrls: Array.isArray(d.galleryUrls) ? d.galleryUrls.map(String) : [],
          ingredients: String(d.ingredients || ''),
          usageInstructions: String(d.usageInstructions || ''),
          storageInstructions: String(d.storageInstructions || ''),
          precautions: String(d.precautions || ''),
          requiresConsultation: Boolean(d.requiresConsultation),
          labTestedHeavyMetals: Boolean(d.labTestedHeavyMetals),
          noPreservatives: Boolean(d.noPreservatives),
          featuredHerbId: typeof d.featuredHerbId === 'string' ? d.featuredHerbId : undefined,
          updatedAt: typeof d.updatedAt === 'string' ? d.updatedAt : new Date().toISOString(),
        };
        const local = merged.get(cloudProd.id);
        if (
          !local ||
          new Date(cloudProd.updatedAt).getTime() >= new Date(local.updatedAt).getTime() ||
          (cloudProd.imageUrl && !local.imageUrl) ||
          (cloudProd.price !== null && local.price === null)
        ) {
          merged.set(cloudProd.id, cloudProd);
          changed = true;
        }
      }
      db.products = Array.from(merged.values());
    }

    // 2. Hydrate Journal Articles
    const artDocs = await runFirestoreCollectionQuery(baseUrl, 'articles', 100);
    if (artDocs.length > 0) {
      const merged = new Map<string, JournalArticle>();
      for (const a of db.articles) merged.set(a.id, a);
      for (const docItem of artDocs) {
        const docId = docItem.name.split('/').pop() || '';
        const d = decodeFirestoreFields(docItem.fields);
        if (!docId || !d.title) continue;
        merged.set(String(d.id || docId), {
          id: String(d.id || docId),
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
        changed = true;
      }
      db.articles = Array.from(merged.values());
    }

    // 3. Hydrate Store Settings
    const setResp = await fetch(withApiKey(`${baseUrl}/settings/store`), {
      signal: AbortSignal.timeout(10000),
    });
    if (setResp.ok) {
      const data = (await setResp.json()) as { fields?: Record<string, Record<string, unknown>> };
      if (data.fields) {
        const d = decodeFirestoreFields(data.fields);
        const rawStats = Array.isArray(d.impactStats) ? d.impactStats : null;
        const hydratedStats = rawStats
          ? rawStats
              .slice(0, 6)
              .map((item, idx) => {
                const rec = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
                return {
                  id: String(rec.id || `stat-${idx + 1}`).slice(0, 40),
                  value: String(rec.value || '').slice(0, 24),
                  label: String(rec.label || '').slice(0, 60),
                };
              })
              .filter((s) => s.value && s.label)
          : null;

        const rawSchedules = Array.isArray(d.doctorSchedules) ? d.doctorSchedules : null;
        const hydratedSchedules: DoctorScheduleConfig[] | undefined = rawSchedules
          ? rawSchedules
              .slice(0, 4)
              .map((s) => {
                const rec = (s && typeof s === 'object' ? s : {}) as Record<string, unknown>;
                const docId = rec.doctorId === 'doc-pranita' ? 'doc-pranita' : 'doc-sahaj';
                return {
                  doctorId: docId,
                  availableDays: Array.isArray(rec.availableDays)
                    ? rec.availableDays.map(Number).filter((n) => n >= 0 && n <= 6)
                    : [0, 1, 2, 3, 4, 5, 6],
                  slots: Array.isArray(rec.slots)
                    ? rec.slots.slice(0, 24).map(String).filter(Boolean)
                    : [],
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

        const rawDoctorPhotos =
          d.doctorPhotos && typeof d.doctorPhotos === 'object'
            ? (d.doctorPhotos as Record<string, unknown>)
            : null;
        const hydratedDoctorPhotos: Partial<Record<'doc-sahaj' | 'doc-pranita', string | null>> | undefined =
          rawDoctorPhotos
            ? {
                'doc-sahaj':
                  typeof rawDoctorPhotos['doc-sahaj'] === 'string' && rawDoctorPhotos['doc-sahaj'].trim()
                    ? rawDoctorPhotos['doc-sahaj'].trim().slice(0, 500)
                    : (db.settings.doctorPhotos?.['doc-sahaj'] ?? null),
                'doc-pranita':
                  typeof rawDoctorPhotos['doc-pranita'] === 'string' && rawDoctorPhotos['doc-pranita'].trim()
                    ? rawDoctorPhotos['doc-pranita'].trim().slice(0, 500)
                    : (db.settings.doctorPhotos?.['doc-pranita'] ?? null),
              }
            : db.settings.doctorPhotos;

        const rawProfiles =
          d.doctorProfiles && typeof d.doctorProfiles === 'object'
            ? (d.doctorProfiles as Record<string, unknown>)
            : null;
        const parseProfileOverride = (raw: unknown) => {
          if (!raw || typeof raw !== 'object') return undefined;
          const rec = raw as Record<string, unknown>;
          return {
            ...(typeof rec.name === 'string' && rec.name.trim() ? { name: rec.name.trim().slice(0, 140) } : {}),
            ...(typeof rec.role === 'string' && rec.role.trim() ? { role: rec.role.trim().slice(0, 180) } : {}),
            ...(typeof rec.title === 'string' && rec.title.trim() ? { title: rec.title.trim().slice(0, 180) } : {}),
            ...(Array.isArray(rec.qualifications)
              ? { qualifications: rec.qualifications.map((q) => String(q).trim()).filter(Boolean).slice(0, 12) }
              : {}),
            ...(typeof rec.bio === 'string' && rec.bio.trim() ? { bio: rec.bio.trim().slice(0, 2000) } : {}),
            ...(Array.isArray(rec.consultationFocus)
              ? { consultationFocus: rec.consultationFocus.map((c) => String(c).trim()).filter(Boolean).slice(0, 12) }
              : {}),
            ...(typeof rec.photoUrl === 'string' && rec.photoUrl.trim()
              ? { photoUrl: rec.photoUrl.trim().slice(0, 500) }
              : {}),
          };
        };
        const hydratedDoctorProfiles = rawProfiles
          ? {
              ...(parseProfileOverride(rawProfiles['doc-sahaj'])
                ? { 'doc-sahaj': parseProfileOverride(rawProfiles['doc-sahaj']) }
                : db.settings.doctorProfiles?.['doc-sahaj']
                ? { 'doc-sahaj': db.settings.doctorProfiles['doc-sahaj'] }
                : {}),
              ...(parseProfileOverride(rawProfiles['doc-pranita'])
                ? { 'doc-pranita': parseProfileOverride(rawProfiles['doc-pranita']) }
                : db.settings.doctorProfiles?.['doc-pranita']
                ? { 'doc-pranita': db.settings.doctorProfiles['doc-pranita'] }
                : {}),
            }
          : db.settings.doctorProfiles;

        const hydratedSettings: StoreSettings = {
          showProductsOnWebsite:
            typeof d.showProductsOnWebsite === 'boolean'
              ? d.showProductsOnWebsite
              : db.settings.showProductsOnWebsite ?? true,
          shippingCharge: Number(d.shippingCharge ?? db.settings.shippingCharge),
          freeShippingThreshold: Number(d.freeShippingThreshold ?? db.settings.freeShippingThreshold),
          taxRatePercent: Number(d.taxRatePercent ?? db.settings.taxRatePercent),
          codEnabled: Boolean(d.codEnabled ?? db.settings.codEnabled),
          clinicHours: String(d.clinicHours || db.settings.clinicHours),
          clinicAddress: String(d.clinicAddress || db.settings.clinicAddress),
          googleMapsUrl: String(d.googleMapsUrl || db.settings.googleMapsUrl),
          impactStats:
            hydratedStats && hydratedStats.length > 0 ? hydratedStats : db.settings.impactStats,
          featuredProductIds: Array.isArray(d.featuredProductIds)
            ? d.featuredProductIds.slice(0, 3).map(String).filter(Boolean)
            : db.settings.featuredProductIds,
          doctorSchedules:
            hydratedSchedules && hydratedSchedules.length > 0
              ? hydratedSchedules
              : db.settings.doctorSchedules || DEFAULT_DOCTOR_SCHEDULES,
          doctorPhotos: hydratedDoctorPhotos || { 'doc-sahaj': null, 'doc-pranita': null },
          ...(hydratedDoctorProfiles && Object.keys(hydratedDoctorProfiles).length > 0
            ? { doctorProfiles: hydratedDoctorProfiles }
            : {}),
        };
        db.settings = hydratedSettings;
        changed = true;
      }
    }

    // 4. Hydrate Active 24-hour Booked Slot Locks (non-PII)
    const slotDocs = await runFirestoreCollectionQuery(baseUrl, 'booked_slots', 200);
    if (slotDocs.length > 0) {
      const now = Date.now();
      const mergedLocks = new Map<string, SlotLockRecord>();
      for (const lock of db.slotLocks || []) {
        if (lock.lockedUntilMs > now) mergedLocks.set(lock.id, lock);
      }
      for (const docItem of slotDocs) {
        const docId = docItem.name.split('/').pop() || '';
        const d = decodeFirestoreFields(docItem.fields);
        const lockedUntilMs = Number(d.lockedUntilMs || 0);
        if (!docId || lockedUntilMs <= now || !d.doctorId || !d.date || !d.timeSlot) continue;
        const doctorId = d.doctorId === 'doc-pranita' ? 'doc-pranita' : 'doc-sahaj';
        mergedLocks.set(docId, {
          id: String(d.id || docId),
          doctorId,
          date: String(d.date),
          timeSlot: String(d.timeSlot),
          lockedUntil: new Date(lockedUntilMs).toISOString(),
          lockedUntilMs,
          enquiryReference: String(d.enquiryReference || ''),
          createdAt: typeof d.createdAt === 'string' ? d.createdAt : new Date().toISOString(),
        });
        changed = true;
      }
      db.slotLocks = Array.from(mergedLocks.values());
    }

    if (changed) {
      saveDb(db);
    }
  } catch (err) {
    console.warn('Firestore startup public hydration skipped:', err instanceof Error ? err.message : err);
  }
}

// ==================== FIREBASE ID TOKEN VERIFICATION ====================

let cachedCerts: { certs: Record<string, string>; expiresAt: number } | null = null;

async function getGoogleSecureTokenCerts(): Promise<Record<string, string>> {
  const now = Date.now();
  if (cachedCerts && cachedCerts.expiresAt > now) {
    return cachedCerts.certs;
  }
  const resp = await fetch(
    'https://www.googleapis.com/robot/v1/metadata/x509/securetoken@system.gserviceaccount.com',
    { signal: AbortSignal.timeout(10000) },
  );
  if (!resp.ok) {
    throw new Error('Unable to fetch Google public certificates for ID token verification.');
  }
  const certs = (await resp.json()) as Record<string, string>;
  const cc = resp.headers.get('cache-control') || '';
  const maxAgeMatch = /max-age=(\d+)/.exec(cc);
  const ttlMs = maxAgeMatch ? Number(maxAgeMatch[1]) * 1000 : 3600 * 1000;
  cachedCerts = { certs, expiresAt: now + ttlMs };
  return certs;
}

export interface VerifiedFirebaseToken {
  uid: string;
  email: string;
  emailVerified: boolean;
  name?: string;
}

export async function verifyFirebaseIdToken(idToken: string): Promise<VerifiedFirebaseToken> {
  if (!firebaseCfg) {
    throw new Error('Firebase configuration is missing on server.');
  }
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('Malformed Firebase ID token.');
  }
  const [headerB64, payloadB64, sigB64] = parts;
  const header = JSON.parse(Buffer.from(headerB64, 'base64url').toString('utf8')) as {
    alg?: string;
    kid?: string;
  };
  const payload = JSON.parse(Buffer.from(payloadB64, 'base64url').toString('utf8')) as {
    aud?: string;
    iss?: string;
    sub?: string;
    exp?: number;
    iat?: number;
    email?: string;
    email_verified?: boolean;
    name?: string;
  };

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('Unsupported Firebase token signing algorithm.');
  }

  const certs = await getGoogleSecureTokenCerts();
  const certPem = certs[header.kid];
  if (!certPem) {
    throw new Error('Unknown Firebase signing key ID.');
  }

  const verifier = crypto.createVerify('RSA-SHA256');
  verifier.update(`${headerB64}.${payloadB64}`);
  verifier.end();
  const validSig = verifier.verify(certPem, Buffer.from(sigB64, 'base64url'));
  if (!validSig) {
    throw new Error('Invalid Firebase ID token signature.');
  }

  const nowSec = Math.floor(Date.now() / 1000);
  if (payload.aud !== firebaseCfg.projectId) {
    throw new Error('Firebase ID token audience mismatch.');
  }
  if (payload.iss !== `https://securetoken.google.com/${firebaseCfg.projectId}`) {
    throw new Error('Firebase ID token issuer mismatch.');
  }
  if (!payload.sub || payload.sub.length > 128) {
    throw new Error('Invalid Firebase subject.');
  }
  if (typeof payload.exp !== 'number' || payload.exp <= nowSec) {
    throw new Error('Firebase ID token has expired.');
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) {
    throw new Error('Invalid Firebase token issued-at timestamp.');
  }
  if (!payload.email || payload.email_verified !== true) {
    throw new Error('Verified Google email address is required.');
  }

  return {
    uid: payload.sub,
    email: payload.email.trim().toLowerCase(),
    emailVerified: true,
    name: payload.name?.trim(),
  };
}

export async function fetchUserConsultationsWithIdToken(
  uid: string,
  idToken: string,
): Promise<Array<{ id: string; status: string; paymentStatus?: string }>> {
  const baseUrl = getFirestoreRestBaseUrl();
  if (!baseUrl || !uid || !idToken) return [];
  try {
    const resp = await fetch(`${baseUrl}:runQuery`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${idToken}`,
      },
      body: JSON.stringify({
        structuredQuery: {
          from: [{ collectionId: 'consultations' }],
          where: {
            fieldFilter: {
              field: { fieldPath: 'userId' },
              op: 'EQUAL',
              value: { stringValue: uid },
            },
          },
          limit: 50,
        },
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!resp.ok) return [];
    const rows = (await resp.json()) as Array<{
      document?: { name: string; fields?: Record<string, Record<string, unknown>> };
    }>;
    if (!Array.isArray(rows)) return [];
    return rows
      .map((r) => r.document)
      .filter((d): d is { name: string; fields?: Record<string, Record<string, unknown>> } =>
        Boolean(d && d.name),
      )
      .map((docItem) => {
        const d = decodeFirestoreFields(docItem.fields);
        return {
          id: String(d.id || docItem.name.split('/').pop() || ''),
          status: String(d.status || ''),
          paymentStatus: typeof d.paymentStatus === 'string' ? d.paymentStatus : undefined,
        };
      });
  } catch {
    return [];
  }
}
