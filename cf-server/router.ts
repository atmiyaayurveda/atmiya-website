import { INITIAL_COUPONS } from '../server/seedData.ts';
import type {
  CartItem,
  ConsultationEnquiry,
  CouponCode,
  CustomerUser,
  JournalArticle,
  OrderItemSnapshot,
  OrderRecord,
  Product,
  SavedAssessmentResult,
  SlotLockRecord,
  StaffMember,
  StaffPermission,
  StaffSessionInfo,
  StoreSettings,
} from '../src/types.ts';
import {
  cleanEnv,
  getLastServiceAccountError,
  getServiceAccountAccessToken,
  getSessionSecret,
  hashPassword,
  hasServiceAccountConfig,
  randomHex,
  signToken,
  timingSafeEqualStrings,
  verifyFirebaseIdToken,
  verifyHmacSha256Base64,
  verifyPassword,
  verifyToken,
} from './crypto.ts';
import {
  fsDeleteDoc,
  fsGetDoc,
  fsPatchDoc,
  fsQueryEq,
  fsSetDoc,
  invalidatePublicCatalogCache,
  loadAdminConfig,
  loadAllConsultations,
  loadAllCoupons,
  loadAllOrders,
  loadAllStaffUsers,
  loadAllUsers,
  loadAssessmentResults,
  loadCouponByCode,
  loadPublicCatalog,
  loadUserById,
  saveCustomerSplit,
  toSafeId,
} from './firestore.ts';
import {
  dispatchConsultationNotificationCf,
  dispatchOrderNotificationsCf,
  dispatchOrderStatusUpdateCf,
  dispatchPreorderNotificationsCf,
  sendPasswordResetOtpEmailCf,
  sendTestEmailCf,
} from './notifications.ts';
import { INITIAL_PRODUCTS } from '../server/seedData.ts';
import {
  createShiprocketAdhocOrder,
  fetchShiprocketTracking,
  mapShiprocketStatusToOrderStatus,
} from '../server/shiprocket.ts';
import { readAdminOrderUpdate, readShiprocketWebhook } from '../server/shiprocketSync.ts';
import { findShiprocketOrder, updateShiprocketOrder } from './shiprocketSync.ts';
import { calculateShippingForQty, sanitizeShippingTiers } from '../src/utils/shipping.ts';
import {
  ALL_STAFF_PERMISSIONS,
  BOOTSTRAP_ADMIN_EMAILS,
  type Env,
  type StoredStaffUser,
  type StoredUser,
  type TokenPayload,
} from './types.ts';

const CUSTOMER_COOKIE = 'atmiya_cust_session';
const STAFF_COOKIE = 'atmiya_staff_session';
const RECEIPT_COOKIE = 'atmiya_order_receipt';
const SESSION_TTL = 60 * 60 * 24 * 7;

const loginRateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkAdminRateLimit(req: Request, identifier: string): boolean {
  const ip =
    req.headers.get('cf-connecting-ip') ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown';
  const key = `admin-login:${ip}:${identifier}`;
  const now = Date.now();
  const windowMs = 15 * 60 * 1000;
  const bucket = loginRateBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    loginRateBuckets.set(key, { count: 1, resetAt: now + windowMs });
    return true;
  }
  if (bucket.count >= 10) {
    return false;
  }
  bucket.count += 1;
  return true;
}

function isStrongPassword(password: string): boolean {
  if (typeof password !== 'string' || password.length < 8 || password.length > 128) return false;
  return (
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /[0-9]/.test(password) &&
    /[^A-Za-z0-9\s]/.test(password)
  );
}

function generate6DigitOtp(): string {
  const arr = new Uint32Array(1);
  crypto.getRandomValues(arr);
  return String(100000 + (arr[0] % 900000));
}

async function sha256Hex(input: string): Promise<string> {
  const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(input));
  const bytes = new Uint8Array(digest);
  let out = '';
  for (let i = 0; i < bytes.length; i++) out += bytes[i].toString(16).padStart(2, '0');
  return out;
}

const otpRateBuckets = new Map<string, { count: number; resetAt: number }>();

function checkOtpRateLimit(req: Request, scope: string, email: string): boolean {
  const ip =
    req.headers.get('cf-connecting-ip') ||
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ||
    'unknown';
  const key = `${scope}:${ip}:${email}`;
  const now = Date.now();
  const bucket = otpRateBuckets.get(key);
  if (!bucket || bucket.resetAt <= now) {
    otpRateBuckets.set(key, { count: 1, resetAt: now + 15 * 60 * 1000 });
    return true;
  }
  if (bucket.count >= 5) return false;
  bucket.count += 1;
  return true;
}

function getBinding(env: Env, key: keyof Env): string | undefined {
  const direct = env[key];
  if (typeof direct === 'string' && direct.length > 0) return direct;
  if (typeof process !== 'undefined' && process.env && typeof process.env[key as string] === 'string') {
    return process.env[key as string];
  }
  return undefined;
}

function jsonRes(
  body: unknown,
  status = 200,
  extraHeaders: Record<string, string> = {},
  setCookies: string[] = [],
): Response {
  const headers = new Headers({
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    ...extraHeaders,
  });
  for (const c of setCookies) headers.append('Set-Cookie', c);
  return new Response(JSON.stringify(body), { status, headers });
}

function sanitizeText(val: unknown, maxLen = 300): string {
  if (typeof val !== 'string') return '';
  return val.replace(/[\u0000-\u001F\u007F]/g, '').trim().slice(0, maxLen);
}

const MIN_ADVANCE_BOOKING_DAYS = 7;

function getIstDateOffsetYmd(daysAhead = 0): string {
  const istMs = Date.now() + 5.5 * 60 * 60 * 1000 + daysAhead * 24 * 60 * 60 * 1000;
  return new Date(istMs).toISOString().slice(0, 10);
}

function getAppointmentTimestampMs(dateYmd: string, timeStr: string): number {
  const m = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(timeStr.trim());
  if (!m) return Date.parse(`${dateYmd}T23:59:59+05:30`);
  let hour = Number(m[1]);
  const minute = Number(m[2]);
  const ampm = m[3].toUpperCase();
  if (ampm === 'PM' && hour < 12) hour += 12;
  if (ampm === 'AM' && hour === 12) hour = 0;
  const hh = String(hour).padStart(2, '0');
  const mm = String(minute).padStart(2, '0');
  return Date.parse(`${dateYmd}T${hh}:${mm}:00+05:30`);
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && email.length <= 160;
}

function isValidPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

function parseCookies(req: Request): Record<string, string> {
  const raw = req.headers.get('cookie') || '';
  const out: Record<string, string> = {};
  for (const part of raw.split(';')) {
    const idx = part.indexOf('=');
    if (idx <= 0) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    try {
      out[k] = decodeURIComponent(v);
    } catch {
      out[k] = v;
    }
  }
  return out;
}

function buildSessionCookie(name: string, value: string, maxAge: number, req: Request): string {
  const isHttps = new URL(req.url).protocol === 'https:';
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAge}`,
  ];
  if (isHttps) parts.push('Secure');
  return parts.join('; ');
}

function clearSessionCookie(name: string, req: Request): string {
  return buildSessionCookie(name, '', 0, req);
}

function getBearerToken(req: Request): string | null {
  const authHeader = req.headers.get('authorization') || '';
  if (authHeader.toLowerCase().startsWith('bearer ')) {
    return authHeader.slice(7).trim();
  }
  return null;
}

function isAllowedOrigin(originCandidate: string, req: Request, env: Env): boolean {
  try {
    const parsed = new URL(originCandidate);
    const originHost = parsed.host.toLowerCase();
    const envUrl = cleanEnv(env.APP_URL || env.PUBLIC_URL);
    if (envUrl) {
      try {
        if (new URL(envUrl).host.toLowerCase() === originHost) return true;
      } catch {
        // ignore
      }
    }
    if (originHost === 'atmiyaayurveda.com' || originHost === 'www.atmiyaayurveda.com') {
      return parsed.protocol === 'https:';
    }
    if (originHost.endsWith('.pages.dev') && parsed.protocol === 'https:') {
      return true;
    }
    const reqHost = (req.headers.get('x-forwarded-host') || new URL(req.url).host).toLowerCase();
    if (reqHost && originHost === reqHost) return true;
    return originHost.startsWith('localhost:') || originHost.startsWith('127.0.0.1:');
  } catch {
    return false;
  }
}

function isCsrfSafe(req: Request, env: Env): boolean {
  const origin = req.headers.get('origin');
  if (origin) return isAllowedOrigin(origin, req, env);
  const referer = req.headers.get('referer');
  if (referer) return isAllowedOrigin(referer, req, env);
  return true;
}

function resolvePublicOrigin(req: Request, env: Env): string {
  const envUrl = cleanEnv(env.APP_URL || env.PUBLIC_URL);
  if (envUrl && envUrl !== 'MY_APP_URL') return envUrl.replace(/\/$/, '');
  return new URL(req.url).origin;
}

function getCashfreeConfig(env: Env) {
  const appId = cleanEnv(env.CASHFREE_APP_ID);
  const secretKey = cleanEnv(env.CASHFREE_SECRET_KEY);
  const webhookSecret = cleanEnv(env.CASHFREE_WEBHOOK_SECRET) || secretKey;
  const rawEnv = cleanEnv(env.CASHFREE_ENV).toLowerCase();
  let cfEnv: 'production' | 'sandbox' = rawEnv === 'production' ? 'production' : 'sandbox';
  if (!rawEnv && secretKey.startsWith('cfsk_ma_prod_') && !appId.toUpperCase().startsWith('TEST')) {
    cfEnv = 'production';
  }
  return { appId, secretKey, webhookSecret, env: cfEnv };
}

function getCashfreeBaseUrl(cfEnv: 'production' | 'sandbox'): string {
  return cfEnv === 'production' ? 'https://api.cashfree.com/pg' : 'https://sandbox.cashfree.com/pg';
}

function sanitizeUser(u: StoredUser): CustomerUser {
  return {
    id: u.id,
    name: u.name,
    email: u.email,
    phone: u.phone,
    gender: u.gender,
    dob: u.dob,
    addresses: u.addresses || [],
    wishlist: u.wishlist || [],
    createdAt: u.createdAt,
  };
}

function sanitizeStaff(s: StoredStaffUser): StaffMember {
  return {
    id: s.id,
    username: s.username,
    name: s.name,
    active: s.active,
    permissions: s.permissions,
    createdAt: s.createdAt,
    updatedAt: s.updatedAt,
  };
}

function csvCell(val: unknown): string {
  const s = String(val ?? '').replace(/"/g, '""');
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return `"${safe}"`;
}

async function readJsonBody(req: Request): Promise<Record<string, unknown>> {
  try {
    const text = await req.text();
    if (!text.trim()) return {};
    const parsed = JSON.parse(text);
    return parsed && typeof parsed === 'object' ? (parsed as Record<string, unknown>) : {};
  } catch {
    return {};
  }
}

async function getAuthTokens(req: Request, env: Env): Promise<{
  customerPayload: TokenPayload | null;
  staffPayload: TokenPayload | null;
}> {
  const secret = await getSessionSecret(env);
  const cookies = parseCookies(req);
  const bearer = getBearerToken(req);

  const custToken = bearer || cookies[CUSTOMER_COOKIE];
  const staffToken = bearer || cookies[STAFF_COOKIE];

  const [p1, p2] = await Promise.all([verifyToken(custToken, secret), verifyToken(staffToken, secret)]);
  return {
    customerPayload: p1 && p1.role === 'customer' ? p1 : null,
    staffPayload: p2 && (p2.role === 'admin' || p2.role === 'manager') ? p2 : null,
  };
}

function resolveStaffSessionFromPayload(
  payload: TokenPayload | null,
  adminId: string | null,
  staffUsers: StoredStaffUser[],
  env: Env,
): StaffSessionInfo | null {
  if (!payload) return null;
  if (payload.role === 'admin') {
    return {
      role: 'admin',
      identifier: payload.email || adminId || cleanEnv(env.ADMIN_ID) || 'admin',
      name: payload.name || 'Atmiya Administrator',
      permissions: ALL_STAFF_PERMISSIONS,
    };
  }
  if (payload.role === 'manager') {
    const staff = staffUsers.find((s) => s.id === payload.sub && s.active);
    if (!staff) return null;
    return {
      role: 'manager',
      identifier: staff.username,
      name: staff.name,
      permissions: staff.permissions,
    };
  }
  return null;
}

function computeTotals(
  items: CartItem[],
  products: Product[],
  coupons: CouponCode[],
  settings: StoreSettings,
  couponCode?: string | null,
  paymentMethod: 'cashfree' | 'cod' = 'cod',
):
  | { error: string }
  | {
      snapshots: OrderItemSnapshot[];
      subtotal: number;
      discountAmount: number;
      appliedCoupon: string | null;
      shippingCharge: number;
      taxAmount: number;
      totalAmount: number;
    } {
  if (!Array.isArray(items) || items.length === 0) {
    return { error: 'Your cart is empty.' };
  }
  const snapshots: OrderItemSnapshot[] = [];
  let subtotal = 0;
  for (const item of items) {
    const prod = products.find((p) => p.id === item.productId);
    if (!prod) return { error: `Product not found: ${item.productId}` };
    if (!prod.inStock || prod.stockCount <= 1) {
      return { error: `${prod.name} is currently out of stock.` };
    }
    if (prod.price === null || prod.price <= 0) {
      return { error: `${prod.name} requires consultation pricing confirmation.` };
    }
    const qty = Math.max(1, Math.min(50, Math.round(Number(item.quantity || 1))));
    if (qty > prod.stockCount) {
      return { error: `Only ${prod.stockCount} unit(s) of ${prod.name} available.` };
    }
    const lineTotal = prod.price * qty;
    subtotal += lineTotal;
    snapshots.push({
      productId: prod.id,
      name: prod.name,
      packSize: prod.packSize,
      unitPrice: prod.price,
      quantity: qty,
      lineTotal,
      imageUrl: prod.imageUrl || prod.galleryUrls?.[0] || null,
    });
  }

  let discountAmount = 0;
  let appliedCoupon: string | null = null;
  if (couponCode && couponCode.trim()) {
    const normalized = couponCode.trim().toUpperCase();
    const c = coupons.find((x) => x.code.toUpperCase() === normalized && x.active);
    if (!c) return { error: 'Invalid or inactive coupon code.' };
    if (subtotal < c.minSubtotal) {
      return { error: `Minimum order of ₹${c.minSubtotal} required for coupon ${c.code}.` };
    }
    discountAmount =
      c.type === 'percent' ? Math.round((subtotal * c.value) / 100) : Math.min(subtotal, c.value);
    appliedCoupon = c.code;
  }

  const discountedSubtotal = Math.max(0, subtotal - discountAmount);
  const totalQuantity = snapshots.reduce((sum, s) => sum + s.quantity, 0);
  const shippingCharge = calculateShippingForQty(
    totalQuantity,
    paymentMethod === 'cod',
    settings.shippingTiers,
  );
  const taxAmount = Math.round((discountedSubtotal * Math.max(0, settings.taxRatePercent)) / 100);
  const totalAmount = Math.max(1, discountedSubtotal + shippingCharge + taxAmount);

  return {
    snapshots,
    subtotal,
    discountAmount,
    appliedCoupon,
    shippingCharge,
    taxAmount,
    totalAmount,
  };
}

async function deductOrderInventory(
  items: OrderItemSnapshot[],
  products: Product[],
  saToken: string | null,
): Promise<void> {
  if (!saToken || !Array.isArray(items) || items.length === 0) return;
  const nowIso = new Date().toISOString();
  for (const snap of items) {
    const safeId = toSafeId(snap.productId);
    const seedProd = products.find((p) => p.id === snap.productId);
    const existingDoc = await fsGetDoc(`/products/${encodeURIComponent(safeId)}`, saToken);
    const currentStock =
      typeof existingDoc?.stockCount === 'number'
        ? existingDoc.stockCount
        : seedProd?.stockCount ?? 0;
    const nextStock = Math.max(0, currentStock - Math.max(1, Math.round(Number(snap.quantity || 1))));
    const nextInStock = nextStock > 1;
    if (existingDoc) {
      await fsPatchDoc(
        `/products/${encodeURIComponent(safeId)}`,
        { stockCount: nextStock, inStock: nextInStock, updatedAt: nowIso },
        saToken,
      );
    } else if (seedProd) {
      await fsSetDoc(
        `/products/${encodeURIComponent(safeId)}`,
        { ...seedProd, id: safeId, stockCount: nextStock, inStock: nextInStock, createdAt: nowIso, updatedAt: nowIso },
        saToken,
      );
    }
  }
}

export async function handleApiRequest(
  req: Request,
  env: Env,
  pathSegments: string[],
): Promise<Response> {
  const method = req.method.toUpperCase();
  const route = '/' + pathSegments.join('/');

  if (method === 'OPTIONS') {
    return new Response(null, { status: 204 });
  }

  try {
    // ==================== PUBLIC CATALOG & CONFIG ====================
    if (method === 'GET' && route === '/bootstrap') {
      const catalog = await loadPublicCatalog(env);
      const cf = getCashfreeConfig(env);
      return jsonRes({
        products: catalog.products,
        herbs: catalog.herbs,
        doctors: catalog.doctors,
        articles: catalog.articles,
        settings: catalog.settings,
        cashfreeConfigured: Boolean(cf.appId && cf.secretKey),
        cashfreeEnv: cf.env,
      });
    }

    if (method === 'GET' && route === '/products') {
      const catalog = await loadPublicCatalog(env);
      return jsonRes({ products: catalog.products });
    }

    if (method === 'GET' && route === '/coupons/active') {
      const url = new URL(req.url);
      const scopeParam = url.searchParams.get('scope');
      const scope = scopeParam === 'consultation' || scopeParam === 'checkout' ? scopeParam : null;
      const coupons = await loadAllCoupons(env);
      const active = coupons
        .filter((c) => {
          if (!c.active) return false;
          if (!scope) return true;
          const couponScope = c.scope || 'checkout';
          return couponScope === scope;
        })
        .map((c) => ({
          code: c.code,
          type: c.type,
          value: c.value,
          minSubtotal: c.minSubtotal,
          scope: c.scope || 'checkout',
        }));
      return jsonRes({ coupons: active });
    }

    // Pincode lookup proxy (avoids CORS issues with India Post API)
    if (method === 'GET' && route.startsWith('/pincode/')) {
      const pinCode = route.split('/pincode/')[1]?.trim();
      if (!pinCode || !/^\d{6}$/.test(pinCode)) {
        return jsonRes({ error: 'Valid 6-digit PIN code required.' }, 400);
      }
      try {
        const resp = await fetch(`https://api.postalpincode.in/pincode/${encodeURIComponent(pinCode)}`);
        if (!resp.ok) {
          return jsonRes({ error: 'Pincode service unavailable.' }, 502);
        }
        const data = await resp.json();
        if (
          Array.isArray(data) &&
          data[0]?.Status === 'Success' &&
          Array.isArray(data[0].PostOffice) &&
          data[0].PostOffice.length > 0
        ) {
          const po = data[0].PostOffice[0];
          return jsonRes({
            city: po.District || po.Block || po.Circle || '',
            state: po.State || '',
            country: po.Country || 'India',
          });
        }
        return jsonRes({ error: 'PIN code not found.' }, 404);
      } catch {
        return jsonRes({ error: 'Pincode lookup failed.' }, 502);
      }
    }

    if (method === 'POST' && route === '/coupons/validate') {
      const body = await readJsonBody(req);
      const code = sanitizeText(body.code, 40).toUpperCase();
      const subtotal = Number(body.subtotal || 0);
      const scope = body.scope === 'consultation' || body.scope === 'checkout' ? body.scope : null;
      if (!code) return jsonRes({ error: 'Coupon code is required.' }, 400);
      const coupon = await loadCouponByCode(env, code);
      if (!coupon || !coupon.active) {
        return jsonRes({ error: 'Invalid or expired coupon code.' }, 404);
      }
      const couponScope = coupon.scope || 'checkout';
      if (scope && couponScope !== scope) {
        return jsonRes(
          {
            error: `Coupon ${coupon.code} is only valid for ${
              couponScope === 'consultation' ? 'consultation bookings' : 'product checkout'
            }.`,
          },
          400,
        );
      }
      if (subtotal < coupon.minSubtotal) {
        return jsonRes(
          { error: `Minimum order value of ₹${coupon.minSubtotal} required for ${coupon.code}.` },
          400,
        );
      }
      const discountAmount =
        coupon.type === 'percent'
          ? Math.round((subtotal * coupon.value) / 100)
          : Math.min(subtotal, coupon.value);
      return jsonRes({
        valid: true,
        coupon,
        discountAmount,
      });
    }

    // ==================== AI CHAT ====================
    if (method === 'POST' && route === '/chat') {
      const body = await readJsonBody(req);
      const rawMessages = Array.isArray(body.messages) ? body.messages : [];
      const parsedMessages = rawMessages
        .slice(-12)
        .map((m) => {
          const rec = (m && typeof m === 'object' ? m : {}) as { role?: unknown; content?: unknown };
          const role: 'user' | 'model' = rec.role === 'assistant' || rec.role === 'model' ? 'model' : 'user';
          const text = sanitizeText(rec.content, 512);
          return text ? { role, parts: [{ text }] } : null;
        })
        .filter((x): x is { role: 'user' | 'model'; parts: Array<{ text: string }> } => Boolean(x));

      const singleMessage = sanitizeText(body.message, 512);
      const rawContents =
        parsedMessages.length > 0
          ? parsedMessages
          : singleMessage
            ? [{ role: 'user' as const, parts: [{ text: singleMessage }] }]
            : [];

      // Gemini requires contents to start with a 'user' turn
      while (rawContents.length > 0 && rawContents[0].role !== 'user') {
        rawContents.shift();
      }
      const contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
      for (const item of rawContents) {
        const last = contents[contents.length - 1];
        if (last && last.role === item.role) {
          last.parts[0].text = `${last.parts[0].text}\n${item.parts[0].text}`;
        } else {
          contents.push({ role: item.role, parts: [{ text: item.parts[0].text }] });
        }
      }

      if (contents.length === 0) {
        return jsonRes({ error: 'Message is required.' }, 400);
      }

      const lastUserMsg = [...contents].reverse().find((c) => c.role === 'user')?.parts?.[0]?.text || '';
      const lowerQ = lastUserMsg.toLowerCase();

      if (/\b(my\s+order|my\s+orders|track\s+my\s+order|order\s+status)\b/i.test(lowerQ)) {
        const { customerPayload } = await getAuthTokens(req, env);
        const saToken = await getServiceAccountAccessToken(env);
        if (!customerPayload) {
          return jsonRes({
            reply:
              'To view your personal order history, please sign in on the Account page (/account) or use Track an Order there. For help with an order, you can also message our team on WhatsApp at +91 97693 65699: https://wa.me/919769365699',
          });
        }
        if (saToken) {
          const orderDocs = await fsQueryEq('orders', 'userId', customerPayload.sub, saToken, 10);
          if (orderDocs.length === 0) {
            return jsonRes({
              reply:
                "I checked your account, and you don't have any placed orders yet. You can explore our formulations in the Shop (/shop) or message WhatsApp +91 97693 65699: https://wa.me/919769365699",
            });
          }
          const lines = orderDocs.slice(0, 5).map(({ data }) => {
            const o = data as unknown as OrderRecord;
            return `- **${o.reference}** (${o.status}) — ₹${Number(o.totalAmount || 0).toLocaleString('en-IN')} (${String(o.paymentMethod || 'cod').toUpperCase()})`;
          });
          return jsonRes({
            reply: `Here are your recent orders:\n${lines.join('\n')}\n\nYou can view full details in your Account page (/account) or message WhatsApp +91 97693 65699: https://wa.me/919769365699`,
          });
        }
      }

      if (/\b(my\s+appointment|my\s+appointments|my\s+consultation|my\s+consultations|my\s+booking)\b/i.test(lowerQ)) {
        const { customerPayload } = await getAuthTokens(req, env);
        const saToken = await getServiceAccountAccessToken(env);
        if (!customerPayload) {
          return jsonRes({
            reply:
              'To view your booked appointments, please sign in on the Account page (/account) under the Appointments tab. Need help? Message us on WhatsApp at +91 97693 65699: https://wa.me/919769365699',
          });
        }
        if (saToken) {
          const apptDocs = await fsQueryEq('consultations', 'userId', customerPayload.sub, saToken, 10);
          if (apptDocs.length === 0) {
            return jsonRes({
              reply:
                "You don't have any consultation bookings on your account yet. You can book online at /consultations or message WhatsApp +91 97693 65699: https://wa.me/919769365699",
            });
          }
          const lines = apptDocs.slice(0, 5).map(({ data }) => {
            const a = data as unknown as ConsultationEnquiry;
            return `- **${a.reference}** (${a.status})${a.doctorName ? ` with ${a.doctorName}` : ''}${a.preferredDate ? ` on ${a.preferredDate}` : ''}${a.timeSlot ? ` at ${a.timeSlot}` : ''}`;
          });
          return jsonRes({
            reply: `Here are your recent consultations:\n${lines.join('\n')}\n\nFor rescheduling or updates, message WhatsApp +91 97693 65699: https://wa.me/919769365699`,
          });
        }
      }

      const geminiKey = cleanEnv(env.GEMINI_API_KEY);
      if (!geminiKey) {
        return jsonRes({
          reply:
            "Sorry, I'm having trouble responding right now. You can message the Atmiya Ayurveda team on WhatsApp at +91 97693 65699: https://wa.me/919769365699",
        });
      }
      const catalog = await loadPublicCatalog(env);
      const prodLines = catalog.products
        .slice(0, 25)
        .map(
          (p) =>
            `- ${p.name} (${p.category}, ${p.packSize}): ${
              p.price ? `₹${p.price}` : 'Consultation pricing'
            } | ${p.shortDescription}`,
        )
        .join('\n');
      const systemPrompt = `You are "Atmiya", the warm, caring virtual Ayurveda assistant for Atmiya Ayurveda (https://atmiyaayurveda.com), led by Dr. Sahaj Shah and Dr. Pranita Shah (15+ years experience). Never diagnose or prescribe; gently suggest a consultation. Official contact: WhatsApp/phone +91 97693 65699 (https://wa.me/919769365699) and email contact@atmiyaayurveda.com. Clinics in Mumbai: Andheri West (Amboli) and Malad West (by prior appointment, 10:00 am–2:00 pm & 4:00 pm–8:00 pm). Online video consultations across India & globally. Fees: in-person with pulse reading ₹1,500; online first consultation ₹1,000; follow-up ₹750.\n\nAvailable Formulations:\n${prodLines}`;

      let replyText = '';
      for (const modelName of ['gemini-flash-lite-latest', 'gemini-2.5-flash']) {
        const gemResp = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/${modelName}:generateContent?key=${encodeURIComponent(
            geminiKey,
          )}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              systemInstruction: { parts: [{ text: systemPrompt }] },
              contents,
              generationConfig: { temperature: 0.4, maxOutputTokens: 1024 },
            }),
          },
        ).catch(() => null);
        if (gemResp && gemResp.ok) {
          const gemData = (await gemResp.json().catch(() => ({}))) as {
            candidates?: Array<{ content?: { parts?: Array<{ text?: string }> } }>;
          };
          const candidate = gemData.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
          if (candidate) {
            replyText = candidate;
            break;
          }
        }
      }
      const reply =
        replyText ||
        "Sorry, I'm having trouble responding right now. You can message the Atmiya Ayurveda team on WhatsApp at +91 97693 65699: https://wa.me/919769365699";
      return jsonRes({ reply });
    }

    // ==================== AUTHENTICATION ====================
    if (method === 'POST' && route === '/auth/register') {
      const body = await readJsonBody(req);
      if (typeof body.website === 'string' && body.website.trim().length > 0) {
        return jsonRes({ error: 'Unable to process submission.' }, 400);
      }
      const name = sanitizeText(body.name, 120);
      const email = sanitizeText(body.email, 160).toLowerCase();
      const phone = sanitizeText(body.phone, 24);
      const gender = sanitizeText(body.gender, 30) as CustomerUser['gender'];
      const dob = sanitizeText(body.dob, 30);
      const password = typeof body.password === 'string' ? body.password : '';

      if (!name || !isValidEmail(email) || !isValidPhone(phone) || password.length < 8) {
        return jsonRes(
          { error: 'Please provide valid name, email, 10-digit phone, and password (8+ characters).' },
          400,
        );
      }

      const saToken = await getServiceAccountAccessToken(env);
      if (!saToken) {
        return jsonRes(
          {
            error:
              'Server database credentials (FIREBASE_SERVICE_ACCOUNT_JSON) are not configured on Cloudflare yet. Please use Google Sign-In or configure the Firebase Service Account.',
          },
          503,
        );
      }

      const [users, adminCfg, staffUsers] = await Promise.all([
        loadAllUsers(saToken),
        loadAdminConfig(saToken),
        loadAllStaffUsers(saToken),
      ]);

      if (
        users.some((u) => u.email.toLowerCase() === email) ||
        (adminCfg.adminId && adminCfg.adminId.toLowerCase() === email) ||
        staffUsers.some((s) => s.username.toLowerCase() === email)
      ) {
        return jsonRes({ error: 'An account with this email already exists.' }, 409);
      }

      const nowIso = new Date().toISOString();
      const user: StoredUser = {
        id: `usr-${crypto.randomUUID()}`,
        name,
        email,
        phone,
        gender: gender || undefined,
        dob: dob || undefined,
        addresses: [],
        wishlist: [],
        passwordHash: await hashPassword(password),
        passwordUpdatedAt: nowIso,
        authProvider: 'password',
        createdAt: nowIso,
      };
      const saved = await saveCustomerSplit(user, saToken);
      if (!saved) {
        return jsonRes({ error: 'Failed to save account to database. Please try again.' }, 500);
      }

      const secret = await getSessionSecret(env);
      const token = await signToken({ sub: user.id, role: 'customer', email: user.email }, secret, SESSION_TTL);
      const cookie = buildSessionCookie(CUSTOMER_COOKIE, token, SESSION_TTL, req);
      return jsonRes({ token, user: sanitizeUser(user) }, 201, {}, [cookie]);
    }

    if (method === 'POST' && route === '/auth/login') {
      const body = await readJsonBody(req);
      const identifier = sanitizeText(body.identifier || body.email, 160).toLowerCase();
      const password = typeof body.password === 'string' ? body.password : '';
      if (!identifier || !password) {
        return jsonRes({ error: 'Please enter a valid email and password.' }, 400);
      }

      const saToken = await getServiceAccountAccessToken(env);
      if (!saToken) {
        return jsonRes(
          {
            error:
              'Server database credentials (FIREBASE_SERVICE_ACCOUNT_JSON) are not configured on Cloudflare yet. Please sign in with Google or add the Firebase Service Account.',
          },
          503,
        );
      }

      const users = await loadAllUsers(saToken);
      const user = users.find((u) => u.email.toLowerCase() === identifier);
      if (!user || !(await verifyPassword(password, user.passwordHash))) {
        return jsonRes({ error: 'Incorrect email or password.' }, 401);
      }

      const secret = await getSessionSecret(env);
      const token = await signToken({ sub: user.id, role: 'customer', email: user.email }, secret, SESSION_TTL);
      const cookie = buildSessionCookie(CUSTOMER_COOKIE, token, SESSION_TTL, req);
      return jsonRes({ token, role: 'customer', user: sanitizeUser(user) }, 200, {}, [cookie]);
    }

    if (method === 'POST' && route === '/auth/google') {
      const body = await readJsonBody(req);
      const idToken = typeof body.idToken === 'string' ? body.idToken.trim() : '';
      const mode = body.mode === 'admin' ? 'admin' : 'customer';
      if (!idToken) return jsonRes({ error: 'Google ID token is required.' }, 400);

      let verified;
      try {
        verified = await verifyFirebaseIdToken(idToken);
      } catch (err) {
        return jsonRes(
          { error: err instanceof Error ? err.message : 'Google authentication verification failed.' },
          401,
        );
      }

      const saToken = await getServiceAccountAccessToken(env);
      const secret = await getSessionSecret(env);

      if (mode === 'admin') {
        const adminCfg = saToken ? await loadAdminConfig(saToken) : { adminId: null, adminPasswordHash: null };
        const allowedAdmins = new Set([
          ...BOOTSTRAP_ADMIN_EMAILS,
          ...(adminCfg.adminId ? [adminCfg.adminId.toLowerCase()] : []),
          ...(cleanEnv(env.ADMIN_ID) ? [cleanEnv(env.ADMIN_ID).toLowerCase()] : []),
        ]);
        if (!allowedAdmins.has(verified.email)) {
          return jsonRes(
            { error: 'This account is not authorized as an Atmiya Ayurveda administrator.' },
            403,
          );
        }
        const token = await signToken(
          { sub: 'admin', role: 'admin', email: verified.email, name: verified.name || 'Atmiya Administrator' },
          secret,
          SESSION_TTL,
        );
        const staffSession: StaffSessionInfo = {
          role: 'admin',
          identifier: verified.email,
          name: verified.name || 'Atmiya Administrator',
          permissions: ALL_STAFF_PERMISSIONS,
        };
        const cookie = buildSessionCookie(STAFF_COOKIE, token, SESSION_TTL, req);
        return jsonRes({ token, role: 'admin', staffSession }, 200, {}, [cookie]);
      }

      // Customer Google Sign-In
      let user: StoredUser | null = null;
      if (saToken) {
        const users = await loadAllUsers(saToken);
        user =
          users.find((u) => u.id === verified.uid || u.email.toLowerCase() === verified.email) || null;
        if (!user) {
          user = {
            id: verified.uid,
            name: sanitizeText(verified.name || verified.email.split('@')[0], 120) || 'Valued Customer',
            email: verified.email,
            phone: '',
            addresses: [],
            wishlist: [],
            passwordHash: await hashPassword(randomHex(24)),
            authProvider: 'google',
            createdAt: new Date().toISOString(),
          };
          await saveCustomerSplit(user, saToken);
        }
      } else {
        user = {
          id: verified.uid,
          name: sanitizeText(verified.name || verified.email.split('@')[0], 120) || 'Valued Customer',
          email: verified.email,
          phone: '',
          addresses: [],
          wishlist: [],
          passwordHash: '',
          authProvider: 'google',
          createdAt: new Date().toISOString(),
        };
      }

      const token = await signToken(
        { sub: user.id, role: 'customer', email: user.email, name: user.name },
        secret,
        SESSION_TTL,
      );
      const cookie = buildSessionCookie(CUSTOMER_COOKIE, token, SESSION_TTL, req);
      return jsonRes({ token, role: 'customer', user: sanitizeUser(user) }, 200, {}, [cookie]);
    }

    if (method === 'GET' && route === '/auth/session') {
      const { customerPayload, staffPayload } = await getAuthTokens(req, env);
      const saToken = await getServiceAccountAccessToken(env);

      let customer: CustomerUser | null = null;
      if (customerPayload) {
        if (saToken) {
          const u = await loadUserById(customerPayload.sub, saToken);
          if (u) customer = sanitizeUser(u);
        } else {
          customer = {
            id: customerPayload.sub,
            name: customerPayload.name || 'Valued Customer',
            email: customerPayload.email || '',
            phone: '',
            addresses: [],
            wishlist: [],
            createdAt: new Date().toISOString(),
          };
        }
      }

      let staffSession: StaffSessionInfo | null = null;
      if (staffPayload) {
        const [adminCfg, staffUsers] = saToken
          ? await Promise.all([loadAdminConfig(saToken), loadAllStaffUsers(saToken)])
          : [{ adminId: null, adminPasswordHash: null }, []];
        staffSession = resolveStaffSessionFromPayload(staffPayload, adminCfg.adminId, staffUsers, env);
      }

      return jsonRes({ customer, staffSession });
    }

    if (method === 'POST' && route === '/auth/logout') {
      if (!isCsrfSafe(req, env)) {
        return jsonRes({ error: 'Cross-site request validation failed.' }, 403);
      }
      const body = await readJsonBody(req);
      const scope = body.scope === 'customer' || body.scope === 'staff' ? body.scope : 'all';
      const cookies: string[] = [];
      if (scope === 'customer' || scope === 'all') cookies.push(clearSessionCookie(CUSTOMER_COOKIE, req));
      if (scope === 'staff' || scope === 'all') cookies.push(clearSessionCookie(STAFF_COOKIE, req));
      return jsonRes({ ok: true }, 200, {}, cookies);
    }

    if (method === 'POST' && route === '/auth/request-reset') {
      const body = await readJsonBody(req);
      const email = sanitizeText(body.email, 160).toLowerCase();
      if (!isValidEmail(email)) {
        return jsonRes({ error: 'Please provide a valid email address.' }, 400);
      }
      if (!checkOtpRateLimit(req, 'otp-req', email)) {
        return jsonRes({ error: 'Too many OTP requests. Please try again in 15 minutes.' }, 429);
      }
      const saToken = await getServiceAccountAccessToken(env);
      if (!saToken) {
        return jsonRes({ error: 'Database service account not configured.' }, 503);
      }
      const users = await loadAllUsers(saToken);
      const user = users.find((u) => u.email.toLowerCase() === email);
      if (user) {
        const otp = generate6DigitOtp();
        user.resetToken = await sha256Hex(`${email}:${otp}`);
        user.resetExpiresAt = Date.now() + 15 * 60 * 1000;
        await saveCustomerSplit(user, saToken);
        const mailRes = await sendPasswordResetOtpEmailCf(env, email, otp);
        if (mailRes.status === 'not_configured') {
          return jsonRes(
            { error: 'Email service (RESEND_API_KEY) is not configured on the server. Please configure it to send OTP emails.' },
            503,
          );
        }
        if (mailRes.status === 'failed') {
          return jsonRes({ error: 'Unable to send OTP email right now. Please try again shortly.' }, 502);
        }
      }
      return jsonRes({
        ok: true,
        otpSent: true,
        message:
          'If an account exists for that email, a 6-digit verification OTP has been sent to your email address (valid for 15 minutes).',
      });
    }

    if (method === 'POST' && route === '/auth/verify-reset-otp') {
      const body = await readJsonBody(req);
      const email = sanitizeText(body.email, 160).toLowerCase();
      const otp = sanitizeText(body.otp, 32);
      if (!isValidEmail(email) || !/^\d{6}$/.test(otp)) {
        return jsonRes({ error: 'Valid email and 6-digit OTP are required.' }, 400);
      }
      if (!checkOtpRateLimit(req, 'otp-verify', email)) {
        return jsonRes({ error: 'Too many incorrect OTP attempts. Please request a new OTP after 15 minutes.' }, 429);
      }
      const saToken = await getServiceAccountAccessToken(env);
      if (!saToken) {
        return jsonRes({ error: 'Database service account not configured.' }, 503);
      }
      const users = await loadAllUsers(saToken);
      const user = users.find((u) => u.email.toLowerCase() === email);
      const expectedHash = await sha256Hex(`${email}:${otp}`);
      const otpMatches = Boolean(
        user?.resetToken && timingSafeEqualStrings(user.resetToken, expectedHash),
      );
      if (!user || !otpMatches || !user.resetExpiresAt || user.resetExpiresAt < Date.now()) {
        return jsonRes({ error: 'Invalid or expired OTP. Please check the code or request a new one.' }, 400);
      }
      return jsonRes({
        ok: true,
        verified: true,
        message: 'OTP verified. Please enter your new password.',
      });
    }

    if (method === 'POST' && route === '/auth/reset-password') {
      const body = await readJsonBody(req);
      const email = sanitizeText(body.email, 160).toLowerCase();
      const otpOrToken = sanitizeText(body.otp || body.token, 128);
      const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
      if (!isValidEmail(email) || !otpOrToken || !isStrongPassword(newPassword)) {
        return jsonRes(
          {
            error:
              'Password must be 8+ characters and include uppercase, lowercase, a number, and a special character.',
          },
          400,
        );
      }
      if (!checkOtpRateLimit(req, 'otp-verify', email)) {
        return jsonRes({ error: 'Too many incorrect OTP attempts. Please request a new OTP after 15 minutes.' }, 429);
      }
      const saToken = await getServiceAccountAccessToken(env);
      if (!saToken) {
        return jsonRes({ error: 'Database service account not configured.' }, 503);
      }
      const users = await loadAllUsers(saToken);
      const user = users.find((u) => u.email.toLowerCase() === email);
      const expectedHash = await sha256Hex(`${email}:${otpOrToken}`);
      const otpMatches = Boolean(
        user?.resetToken &&
          (timingSafeEqualStrings(user.resetToken, expectedHash) ||
            timingSafeEqualStrings(user.resetToken, otpOrToken)),
      );
      if (!user || !otpMatches || !user.resetExpiresAt || user.resetExpiresAt < Date.now()) {
        return jsonRes({ error: 'Invalid or expired OTP. Please check the code or request a new one.' }, 400);
      }
      user.passwordHash = await hashPassword(newPassword);
      user.passwordUpdatedAt = new Date().toISOString();
      user.resetToken = undefined;
      user.resetExpiresAt = undefined;
      await saveCustomerSplit(user, saToken);
      const secret = await getSessionSecret(env);
      const sessionToken = await signToken({ sub: user.id, role: 'customer', email: user.email }, secret, SESSION_TTL);
      return jsonRes(
        { ok: true, message: 'Password successfully updated.', token: sessionToken, user: sanitizeUser(user) },
        200,
        {},
        [buildSessionCookie(CUSTOMER_COOKIE, sessionToken, SESSION_TTL, req)],
      );
    }

    // ==================== CUSTOMER ACCOUNT ====================
    if (route.startsWith('/account')) {
      const { customerPayload } = await getAuthTokens(req, env);
      if (!customerPayload) return jsonRes({ error: 'Authentication required.' }, 401);
      const saToken = await getServiceAccountAccessToken(env);
      if (!saToken) {
        if (method === 'GET' && route === '/account/me') {
          return jsonRes({
            user: {
              id: customerPayload.sub,
              name: customerPayload.name || 'Valued Customer',
              email: customerPayload.email || '',
              phone: '',
              addresses: [],
              wishlist: [],
              createdAt: new Date().toISOString(),
            },
            orders: [],
            enquiries: [],
            assessmentResults: [],
          });
        }
        return jsonRes({ error: 'Server database credentials not configured.' }, 503);
      }

      const user = await loadUserById(customerPayload.sub, saToken);
      if (!user) return jsonRes({ error: 'Account not found.' }, 404);

      if (method === 'GET' && route === '/account/me') {
        const [orders, enquiries, assessmentResults] = await Promise.all([
          loadAllOrders(saToken),
          loadAllConsultations(saToken),
          loadAssessmentResults(saToken, user.id),
        ]);
        const myOrders = orders.filter(
          (o) => o.userId === user.id || o.customer?.email?.toLowerCase() === user.email.toLowerCase(),
        );
        const myEnquiries = enquiries.filter(
          (e) => e.userId === user.id || e.email?.toLowerCase() === user.email.toLowerCase(),
        );
        return jsonRes({
          user: sanitizeUser(user),
          orders: myOrders,
          enquiries: myEnquiries,
          assessmentResults,
        });
      }

      if (method === 'PUT' && route === '/account/profile') {
        const body = await readJsonBody(req);
        if (body.name) user.name = sanitizeText(body.name, 120) || user.name;
        if (body.phone !== undefined) user.phone = sanitizeText(body.phone, 24);
        if (body.gender !== undefined) user.gender = sanitizeText(body.gender, 30) as CustomerUser['gender'];
        if (body.dob !== undefined) user.dob = sanitizeText(body.dob, 30);
        await saveCustomerSplit(user, saToken);
        return jsonRes({ user: sanitizeUser(user) });
      }

      if (method === 'PUT' && route === '/account/password') {
        const body = await readJsonBody(req);
        const currentPassword = typeof body.currentPassword === 'string' ? body.currentPassword : '';
        const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
        if (!isStrongPassword(newPassword)) {
          return jsonRes(
            {
              error:
                'New password must be 8+ characters and include uppercase, lowercase, a number, and a special character.',
            },
            400,
          );
        }
        if (user.passwordHash && !(await verifyPassword(currentPassword, user.passwordHash))) {
          return jsonRes({ error: 'Current password is incorrect.' }, 400);
        }
        user.passwordHash = await hashPassword(newPassword);
        user.passwordUpdatedAt = new Date().toISOString();
        await saveCustomerSplit(user, saToken);
        return jsonRes({ ok: true, message: 'Password updated successfully.' });
      }

      if (method === 'POST' && route === '/account/addresses') {
        const body = await readJsonBody(req);
        const existing = Array.isArray(user.addresses) ? user.addresses : [];
        const makePrimary = Boolean(body.isPrimary) || existing.length === 0;
        const addr = {
          id: `addr-${randomHex(6)}`,
          label: sanitizeText(body.label || 'Home', 40),
          fullName: sanitizeText(body.fullName || user.name, 120),
          phone: sanitizeText(body.phone || user.phone, 24),
          houseNo: sanitizeText(body.houseNo, 100),
          street: sanitizeText(body.street, 200),
          landmark: sanitizeText(body.landmark, 160),
          pinCode: sanitizeText(body.pinCode, 12),
          city: sanitizeText(body.city, 100),
          state: sanitizeText(body.state, 100),
          country: sanitizeText(body.country || 'India', 80),
          isPrimary: makePrimary,
        };
        const normalizedExisting = makePrimary
          ? existing.map((a) => ({ ...a, isPrimary: false }))
          : existing;
        user.addresses = (makePrimary ? [addr, ...normalizedExisting] : [...normalizedExisting, addr]).slice(0, 20);
        await saveCustomerSplit(user, saToken);
        return jsonRes({ user: sanitizeUser(user) });
      }

      if (method === 'PUT' && route.startsWith('/account/addresses/') && route.endsWith('/primary')) {
        const addrId = route.replace('/account/addresses/', '').replace('/primary', '');
        const existing = Array.isArray(user.addresses) ? user.addresses : [];
        if (!existing.some((a) => a.id === addrId)) {
          return jsonRes({ error: 'Address not found.' }, 404);
        }
        const reordered = existing.map((a) => ({ ...a, isPrimary: a.id === addrId }));
        reordered.sort((a, b) => (a.isPrimary ? -1 : b.isPrimary ? 1 : 0));
        user.addresses = reordered;
        await saveCustomerSplit(user, saToken);
        return jsonRes({ user: sanitizeUser(user) });
      }

      if (method === 'DELETE' && route.startsWith('/account/addresses/')) {
        const addrId = route.replace('/account/addresses/', '');
        const next = (user.addresses || []).filter((a) => a.id !== addrId);
        if (next.length > 0 && !next.some((a) => a.isPrimary)) {
          next[0] = { ...next[0], isPrimary: true };
        }
        user.addresses = next;
        await saveCustomerSplit(user, saToken);
        return jsonRes({ user: sanitizeUser(user) });
      }

      if (method === 'PUT' && route === '/account/wishlist') {
        const body = await readJsonBody(req);
        const wishlist = Array.isArray(body.wishlist)
          ? body.wishlist.slice(0, 100).map((x) => String(x))
          : [];
        user.wishlist = wishlist;
        await saveCustomerSplit(user, saToken);
        return jsonRes({ wishlist: user.wishlist });
      }

      if (method === 'DELETE' && route === '/account') {
        await fsDeleteDoc(`/users/${encodeURIComponent(toSafeId(user.id))}/private/info`, saToken);
        await fsDeleteDoc(`/users/${encodeURIComponent(toSafeId(user.id))}`, saToken);
        return jsonRes({ ok: true }, 200, {}, [clearSessionCookie(CUSTOMER_COOKIE, req)]);
      }
    }

    if (method === 'POST' && route === '/assessments/results') {
      const { customerPayload } = await getAuthTokens(req, env);
      if (!customerPayload) return jsonRes({ error: 'Authentication required.' }, 401);
      const saToken = await getServiceAccountAccessToken(env);
      if (!saToken) return jsonRes({ error: 'Database service account not configured.' }, 503);
      const user = await loadUserById(customerPayload.sub, saToken);
      const body = await readJsonBody(req);
      const id = `asmt-${randomHex(8)}`;
      const scoringMode =
        body.scoringMode === 'ayurvedic' || body.scoringMode === 'inverse' || body.scoringMode === 'direct_with_reverse'
          ? body.scoringMode
          : 'ayurvedic';
      const participant =
        body.participant && typeof body.participant === 'object'
          ? (body.participant as SavedAssessmentResult['participant'])
          : { name: user?.name || customerPayload.name || 'Customer' };
      const record: SavedAssessmentResult = {
        id,
        userId: customerPayload.sub,
        userName: user?.name || customerPayload.name || 'Customer',
        userEmail: user?.email || customerPayload.email || '',
        assessmentId: sanitizeText(body.assessmentId, 80),
        assessmentTitle: sanitizeText(body.assessmentTitle, 160),
        scoringMode,
        participant,
        summaryText: sanitizeText(body.summaryText || body.summary, 1500),
        standardScores: Array.isArray(body.standardScores)
          ? (body.standardScores as SavedAssessmentResult['standardScores'])
          : undefined,
        ayurvedicReport:
          body.ayurvedicReport && typeof body.ayurvedicReport === 'object'
            ? (body.ayurvedicReport as SavedAssessmentResult['ayurvedicReport'])
            : undefined,
        createdAt: new Date().toISOString(),
      };
      await fsSetDoc(`/assessment_results/${id}`, record as unknown as Record<string, unknown>, saToken);
      return jsonRes({ result: record }, 201);
    }

    // ==================== CONSULTATIONS & ENQUIRIES ====================
    if (method === 'GET' && route === '/consultations/slots') {
      const url = new URL(req.url);
      const doctorId = url.searchParams.get('doctorId') === 'doc-pranita' ? 'doc-pranita' : 'doc-sahaj';
      const date = sanitizeText(url.searchParams.get('date') || '', 20);
      const adminMode = url.searchParams.get('adminMode') === '1';
      const minBookableDate = getIstDateOffsetYmd(MIN_ADVANCE_BOOKING_DAYS);
      if (!adminMode && (!date || date < minBookableDate)) {
        return jsonRes({
          doctorId,
          date,
          doctorAvailable: false,
          unavailableReason: `Minimum ${MIN_ADVANCE_BOOKING_DAYS} days advance booking is required. For urgent consultations, contact us on WhatsApp (+91 97693 65699) or the Atmiya chatbot.`,
          slots: [],
        });
      }
      const catalog = await loadPublicCatalog(env);
      const schedule = catalog.settings.doctorSchedules?.find((s) => s.doctorId === doctorId);
      const allSlots = schedule?.slots || [];
      const blockedOnDate = new Set(schedule?.blockedSlots?.[date] || []);
      const lockedSet = new Set(
        catalog.slotLocks
          .filter((l) => l.doctorId === doctorId && l.date === date && l.lockedUntilMs > Date.now())
          .map((l) => l.timeSlot),
      );
      const dow = /^\d{4}-\d{2}-\d{2}$/.test(date) ? new Date(`${date}T12:00:00+05:30`).getDay() : -1;
      const isWeekdayOff = Boolean(schedule && dow >= 0 && !schedule.availableDays.includes(dow));
      const isDateBlocked = Boolean(date && (schedule?.blockedDates?.includes(date) || isWeekdayOff));
      const nowMs = Date.now();
      const slots = isDateBlocked && !adminMode
        ? []
        : allSlots.map((slot) => ({
            time: slot,
            booked: blockedOnDate.has(slot) || lockedSet.has(slot),
            passed: getAppointmentTimestampMs(date, slot) <= nowMs,
          }));
      return jsonRes({
        doctorId,
        date,
        doctorAvailable: !isDateBlocked,
        unavailableReason: isDateBlocked ? 'Doctor is unavailable on this date.' : null,
        slots,
      });
    }

    if (method === 'GET' && route === '/consultations/fee-check') {
      const url = new URL(req.url);
      const mode = url.searchParams.get('mode') === 'video' ? 'video' : 'in-person';
      const emailQ = sanitizeText(url.searchParams.get('email'), 160).toLowerCase();
      const phoneQ = sanitizeText(url.searchParams.get('phone'), 24).replace(/\D/g, '').slice(-10);
      const { customerPayload } = await getAuthTokens(req, env);
      const saToken = await getServiceAccountAccessToken(env);

      let isFollowUp = false;
      if (saToken && (customerPayload?.sub || emailQ || phoneQ.length >= 10)) {
        const docs = customerPayload?.sub
          ? await fsQueryEq('consultations', 'userId', customerPayload.sub, saToken, 20)
          : emailQ
            ? await fsQueryEq('consultations', 'email', emailQ, saToken, 20)
            : [];
        isFollowUp = docs.some(({ data }) => {
          const c = data as unknown as ConsultationEnquiry;
          return (
            c.status !== 'Cancelled' &&
            c.status !== 'Closed' &&
            c.status !== 'Payment Failed' &&
            c.paymentStatus !== 'failed' &&
            (c.paymentStatus === 'paid' ||
              c.status === 'Confirmed (Slot Booked)' ||
              c.status === 'Scheduled by Clinic' ||
              c.status === 'Completed' ||
              c.status === 'Enquiry Received (Pending Clinic Review)')
          );
        });
      }

      const feeAmount =
        mode === 'in-person'
          ? isFollowUp
            ? 500
            : 1500
          : isFollowUp
            ? 350
            : 1000;

      return jsonRes({ isFollowUp, feeAmount });
    }

    if (method === 'POST' && route === '/preorder-notify') {
      const body = await readJsonBody(req);
      const email = sanitizeText(body.email, 160).toLowerCase();
      if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
        return jsonRes({ error: 'Please enter a valid email address.' }, 400);
      }
      const saToken = await getServiceAccountAccessToken(env);
      if (!saToken) return jsonRes({ error: 'Database not configured.' }, 503);
      const storeSettings = await fsGetDoc('/settings/store', saToken);
      const targetDate = sanitizeText(
        (storeSettings?.apothecaryPreorderDate as string) || body.targetDate || '',
        80,
      );
      const subId = `sub-${email.replace(/[^a-z0-9]/g, '_').slice(0, 100)}`;
      const nowIso = new Date().toISOString();
      await fsSetDoc(
        `/preorder_subscribers/${subId}`,
        {
          id: subId,
          email,
          name: sanitizeText(body.name, 120),
          targetDate,
          notified: false,
          createdAt: nowIso,
          updatedAt: nowIso,
        },
        saToken,
      );
      return jsonRes({ ok: true, email }, 201);
    }

    if (method === 'POST' && route === '/enquiries') {
      const body = await readJsonBody(req);
      if (typeof body.website === 'string' && body.website.trim().length > 0) {
        return jsonRes({ error: 'Unable to process submission.' }, 400);
      }
      const fullName = sanitizeText(body.fullName || body.name, 120);
      const phone = sanitizeText(body.phone, 24);
      const email = sanitizeText(body.email, 160);
      const city = sanitizeText(body.city || 'Mumbai', 100);
      const message = sanitizeText(body.message, 1500);
      const consultationType = sanitizeText(body.topic || body.consultationType || 'General Enquiry', 120);
      if (!fullName || !isValidPhone(phone) || !isValidEmail(email)) {
        return jsonRes({ error: 'Please provide valid name, phone, and email.' }, 400);
      }
      const id = `enq-${randomHex(8)}`;
      const reference = `ENQ-${Date.now().toString().slice(-6)}`;
      const enq: ConsultationEnquiry = {
        id,
        reference,
        fullName,
        phone,
        email,
        city,
        consultationType,
        preferredDate: sanitizeText(body.preferredDate, 40),
        message,
        status: 'Enquiry Received (Pending Clinic Review)',
        createdAt: new Date().toISOString(),
      };
      const saToken = await getServiceAccountAccessToken(env);
      if (saToken) {
        await fsSetDoc(`/consultations/${id}`, enq as unknown as Record<string, unknown>, saToken);
      }
      await dispatchConsultationNotificationCf(env, enq);
      return jsonRes({ ok: true, enquiry: enq }, 201);
    }

    if (method === 'POST' && route === '/consultations') {
      const body = await readJsonBody(req);
      const { customerPayload } = await getAuthTokens(req, env);
      const fullName = sanitizeText(body.fullName, 120);
      const phone = sanitizeText(body.phone, 24);
      const email = sanitizeText(body.email, 160);
      const city = sanitizeText(body.city || 'Mumbai', 100);
      const consultationType = sanitizeText(body.consultationType || 'Ayurvedic Consultation', 140);
      const preferredDate = sanitizeText(body.preferredDate, 40);
      const timeSlot = sanitizeText(body.timeSlot, 40);
      const doctorId = body.doctorId === 'doc-pranita' ? 'doc-pranita' : 'doc-sahaj';
      const doctorName = sanitizeText(body.doctorName, 120);
      const paymentMethod = body.paymentMethod === 'clinic' ? 'clinic' : 'cashfree';
      const defaultFee = body.consultationMode === 'video' ? 1000 : 1500;
      const feeAmount = typeof body.feeAmount === 'number' && body.feeAmount > 0 ? Math.round(body.feeAmount) : defaultFee;

      if (!fullName || !isValidPhone(phone) || !isValidEmail(email)) {
        return jsonRes({ error: 'Please provide valid patient name, phone, and email.' }, 400);
      }
      const minBookableDate = getIstDateOffsetYmd(MIN_ADVANCE_BOOKING_DAYS);
      if (!/^\d{4}-\d{2}-\d{2}$/.test(preferredDate) || preferredDate < minBookableDate) {
        return jsonRes(
          {
            error: `Consultations require at least ${MIN_ADVANCE_BOOKING_DAYS} days advance booking. For urgent consultations, please contact us on WhatsApp (+91 97693 65699) or via the Atmiya chatbot.`,
          },
          400,
        );
      }
      if (timeSlot && getAppointmentTimestampMs(preferredDate, timeSlot) <= Date.now()) {
        return jsonRes({ error: 'This time slot has already passed. Please select an upcoming time slot.' }, 400);
      }

      const id = `cons-${randomHex(8)}`;
      const reference = `ATMC-${Date.now().toString().slice(-6)}-${randomHex(2).toUpperCase()}`;
      const enq: ConsultationEnquiry = {
        id,
        reference,
        userId: customerPayload?.sub || null,
        fullName,
        phone,
        email,
        city,
        consultationType,
        consultationMode: body.consultationMode as ConsultationEnquiry['consultationMode'],
        doctorId,
        doctorName: doctorName || undefined,
        preferredDate,
        timeSlot: timeSlot || undefined,
        feeAmount,
        paymentMethod: paymentMethod === 'cashfree' ? 'cashfree' : undefined,
        paymentStatus: paymentMethod === 'cashfree' ? 'pending' : undefined,
        message: sanitizeText(body.message, 1500),
        status: paymentMethod === 'cashfree' ? 'Pending Payment' : 'Enquiry Received (Pending Clinic Review)',
        createdAt: new Date().toISOString(),
      };

      const saToken = await getServiceAccountAccessToken(env);
      if (saToken) {
        await fsSetDoc(`/consultations/${id}`, enq as unknown as Record<string, unknown>, saToken);
        // Only lock slot immediately for non-Cashfree (clinic/offline) bookings.
        // Paid Cashfree bookings lock the slot ONLY after payment is verified as PAID.
        if (paymentMethod !== 'cashfree' && preferredDate && timeSlot) {
          const lockId = toSafeId(`${doctorId}-${preferredDate}-${timeSlot}`);
          const lock: SlotLockRecord = {
            id: lockId,
            doctorId,
            date: preferredDate,
            timeSlot,
            lockedUntil: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
            lockedUntilMs: Date.now() + 24 * 60 * 60 * 1000,
            enquiryReference: reference,
            createdAt: new Date().toISOString(),
          };
          await fsSetDoc(`/booked_slots/${lockId}`, lock as unknown as Record<string, unknown>, saToken);
        }
      }

      let cashfree: { paymentSessionId?: string; environment?: string } | undefined;
      if (paymentMethod === 'cashfree') {
        const cf = getCashfreeConfig(env);
        if (!cf.appId || !cf.secretKey) {
          return jsonRes({ error: 'Cashfree credentials are not configured on the server.' }, 503);
        }
        const origin = resolvePublicOrigin(req, env);
        const cfResp = await fetch(`${getCashfreeBaseUrl(cf.env)}/orders`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-version': '2023-08-01',
            'x-client-id': cf.appId,
            'x-client-secret': cf.secretKey,
          },
          body: JSON.stringify({
            order_id: reference,
            order_amount: feeAmount,
            order_currency: 'INR',
            customer_details: {
              customer_id: toSafeId(customerPayload?.sub || email),
              customer_name: fullName,
              customer_email: email,
              customer_phone: phone.replace(/\D/g, '').slice(-10),
            },
            order_meta: {
              return_url: `${origin}/consultations?cons_ref=${encodeURIComponent(reference)}`,
              notify_url: `${origin}/api/cashfree/webhook`,
            },
          }),
        });
        const cfData = (await cfResp.json().catch(() => ({}))) as {
          payment_session_id?: string;
          message?: string;
        };
        if (!cfResp.ok || !cfData.payment_session_id) {
          return jsonRes({ error: cfData.message || 'Could not initiate Cashfree consultation payment.' }, 502);
        }
        cashfree = { paymentSessionId: cfData.payment_session_id, environment: cf.env };
      } else {
        await dispatchConsultationNotificationCf(env, enq);
      }

      return jsonRes({ enquiry: enq, cashfree }, 201);
    }

    if (method === 'POST' && route === '/consultations/verify') {
      const body = await readJsonBody(req);
      const ref = sanitizeText(body.reference || body.orderReference, 80);
      if (!ref) return jsonRes({ error: 'Consultation reference is required.' }, 400);
      const cf = getCashfreeConfig(env);
      if (!cf.appId || !cf.secretKey) {
        return jsonRes({ error: 'Cashfree is not configured.' }, 503);
      }
      const cfResp = await fetch(`${getCashfreeBaseUrl(cf.env)}/orders/${encodeURIComponent(ref)}`, {
        headers: {
          'x-api-version': '2023-08-01',
          'x-client-id': cf.appId,
          'x-client-secret': cf.secretKey,
        },
      });
      const cfData = (await cfResp.json().catch(() => ({}))) as { order_status?: string };
      const saToken = await getServiceAccountAccessToken(env);
      if (saToken) {
        const matches = await fsQueryEq('consultations', 'reference', ref, saToken, 1);
        if (matches[0]) {
          const enq = matches[0].data as unknown as ConsultationEnquiry;
          if (cfData.order_status === 'PAID') {
            enq.paymentStatus = 'paid';
            enq.status = 'Confirmed (Slot Booked)';
            await fsPatchDoc(`/consultations/${matches[0].id}`, { paymentStatus: 'paid', status: enq.status }, saToken);
            if (enq.preferredDate && enq.timeSlot) {
              const docId = enq.doctorId === 'doc-pranita' ? 'doc-pranita' : 'doc-sahaj';
              const lockId = toSafeId(`${docId}-${enq.preferredDate}-${enq.timeSlot}`);
              const lock: SlotLockRecord = {
                id: lockId,
                doctorId: docId,
                date: enq.preferredDate,
                timeSlot: enq.timeSlot,
                lockedUntil: new Date(Date.now() + 24 * 60 * 60 * 1000).toISOString(),
                lockedUntilMs: Date.now() + 24 * 60 * 60 * 1000,
                enquiryReference: enq.reference,
                createdAt: new Date().toISOString(),
              };
              await fsSetDoc(`/booked_slots/${lockId}`, lock as unknown as Record<string, unknown>, saToken);
            }
            await dispatchConsultationNotificationCf(env, enq);
          }
          return jsonRes({ enquiry: enq });
        }
      }
      return jsonRes({ status: cfData.order_status || 'PENDING' });
    }

    // ==================== CHECKOUT, ORDERS & CASHFREE ====================
    if (method === 'POST' && route === '/orders/create') {
      const body = await readJsonBody(req);
      const items = Array.isArray(body.items) ? (body.items as CartItem[]) : [];
      const couponCode = typeof body.couponCode === 'string' ? body.couponCode : null;
      const paymentMethod = body.paymentMethod === 'cashfree' ? 'cashfree' : 'cod';
      const customer = (body.customer && typeof body.customer === 'object' ? body.customer : {}) as Record<
        string,
        unknown
      >;
      const shippingAddress = (
        customer.shippingAddress && typeof customer.shippingAddress === 'object' ? customer.shippingAddress : {}
      ) as Record<string, unknown>;

      const fullName = sanitizeText(customer.fullName, 120);
      const phone = sanitizeText(customer.phone, 24);
      const email = sanitizeText(customer.email, 160);
      const houseNo = sanitizeText(shippingAddress.houseNo, 100);
      const street = sanitizeText(shippingAddress.street, 200);
      const landmark = sanitizeText(shippingAddress.landmark, 160);
      const pinCode = sanitizeText(shippingAddress.pinCode, 12);
      const city = sanitizeText(shippingAddress.city, 100);
      const state = sanitizeText(shippingAddress.state, 100);
      const country = sanitizeText(shippingAddress.country || 'India', 80);
      const billingAddressDifferent = Boolean(customer.billingAddressDifferent);
      const billingAddress = sanitizeText(customer.billingAddress, 300);
      const orderNotes = sanitizeText(customer.orderNotes, 500);
      const consent = Boolean(body.consent);

      if (!fullName || !phone || !email || !houseNo || !street || !pinCode || !city || !state || !country) {
        return jsonRes({ error: 'Please complete all required delivery address fields.' }, 400);
      }
      if (!isValidEmail(email) || !isValidPhone(phone)) {
        return jsonRes({ error: 'Please provide a valid email and 10-digit mobile number.' }, 400);
      }
      if (!consent) {
        return jsonRes({ error: 'Please accept the terms and medical disclaimer to place your order.' }, 400);
      }

      const [catalog, coupons] = await Promise.all([loadPublicCatalog(env), loadAllCoupons(env)]);
      if (paymentMethod === 'cod' && !catalog.settings.codEnabled) {
        return jsonRes({ error: 'Cash on Delivery is currently disabled.' }, 400);
      }
      const cf = getCashfreeConfig(env);
      if (paymentMethod === 'cashfree' && (!cf.appId || !cf.secretKey)) {
        return jsonRes(
          {
            error:
              'Cashfree payment gateway credentials are not yet configured on the server. Please select Cash on Delivery or configure CASHFREE_APP_ID and CASHFREE_SECRET_KEY.',
          },
          503,
        );
      }

      const computed = computeTotals(items, catalog.products, coupons, catalog.settings, couponCode, paymentMethod);
      if ('error' in computed) {
        return jsonRes({ error: computed.error }, 400);
      }

      const { customerPayload } = await getAuthTokens(req, env);
      const userId = customerPayload?.sub || null;
      const reference = `ATMIYA-${Date.now().toString().slice(-6)}-${randomHex(2).toUpperCase()}`;
      const nowIso = new Date().toISOString();

      const order: OrderRecord = {
        id: `ord-${crypto.randomUUID()}`,
        reference,
        userId,
        customer: {
          fullName,
          phone,
          email,
          shippingAddress: { houseNo, street, landmark, pinCode, city, state, country },
          billingAddressDifferent,
          billingAddress: billingAddressDifferent ? billingAddress : undefined,
          orderNotes: orderNotes || undefined,
        },
        items: computed.snapshots,
        subtotal: computed.subtotal,
        discountAmount: computed.discountAmount,
        couponCode: computed.appliedCoupon,
        shippingCharge: computed.shippingCharge,
        taxAmount: computed.taxAmount,
        totalAmount: computed.totalAmount,
        paymentMethod,
        paymentStatus: paymentMethod === 'cod' ? 'cod_pending' : 'pending',
        status: paymentMethod === 'cod' ? 'Confirmed' : 'Pending Payment',
        notificationStatus: {
          businessEmail: 'not_configured',
          customerEmail: 'not_configured',
          whatsapp: 'not_configured',
        },
        createdAt: nowIso,
        updatedAt: nowIso,
      };

      const saToken = await getServiceAccountAccessToken(env);
      if (!saToken) {
        return jsonRes(
          {
            error:
              'Server database credentials (FIREBASE_SERVICE_ACCOUNT_JSON) are not configured on Cloudflare yet. Please add it in Cloudflare Worker Runtime variables and secrets.',
          },
          503,
        );
      }
      await fsSetDoc(`/orders/${order.id}`, { ...order, userId: order.userId || 'guest' }, saToken);

      let cashfree: { paymentSessionId: string; environment: string } | undefined;
      if (paymentMethod === 'cashfree') {
        const origin = resolvePublicOrigin(req, env);
        const cfResp = await fetch(`${getCashfreeBaseUrl(cf.env)}/orders`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-version': '2023-08-01',
            'x-client-id': cf.appId,
            'x-client-secret': cf.secretKey,
          },
          body: JSON.stringify({
            order_id: order.reference,
            order_amount: order.totalAmount,
            order_currency: 'INR',
            customer_details: {
              customer_id: toSafeId(userId || email),
              customer_name: fullName,
              customer_email: email,
              customer_phone: phone.replace(/\D/g, '').slice(-10),
            },
            order_meta: {
              return_url: `${origin}/order-confirmation?order_ref=${encodeURIComponent(order.reference)}`,
              notify_url: `${origin}/api/cashfree/webhook`,
            },
          }),
        });
        const cfData = (await cfResp.json().catch(() => ({}))) as {
          payment_session_id?: string;
          order_id?: string;
          message?: string;
        };
        if (!cfResp.ok || !cfData.payment_session_id) {
          return jsonRes({ error: cfData.message || 'Unable to initiate Cashfree payment session.' }, 502);
        }
        order.cashfreeOrderId = cfData.order_id || order.reference;
        if (saToken) {
          await fsPatchDoc(`/orders/${order.id}`, { cashfreeOrderId: order.cashfreeOrderId }, saToken);
        }
        cashfree = { paymentSessionId: cfData.payment_session_id, environment: cf.env };
      } else {
        await deductOrderInventory(order.items, catalog.products, saToken);
        order.notificationStatus = await dispatchOrderNotificationsCf(env, order);
        if (saToken) {
          await fsPatchDoc(`/orders/${order.id}`, { notificationStatus: order.notificationStatus }, saToken);
        }
      }

      const secret = await getSessionSecret(env);
      const receiptToken = await signToken({ sub: order.reference, role: 'customer' }, secret, 60 * 60 * 24);
      const receiptCookie = buildSessionCookie(RECEIPT_COOKIE, receiptToken, 60 * 60 * 24, req);
      return jsonRes({ order, cashfree }, 201, {}, [receiptCookie]);
    }

    if (method === 'POST' && route === '/payments/verify') {
      const body = await readJsonBody(req);
      const orderRef = sanitizeText(body.orderReference, 80);
      if (!orderRef) return jsonRes({ error: 'Order reference is required.' }, 400);

      const saToken = await getServiceAccountAccessToken(env);
      if (!saToken) {
        return jsonRes({ error: 'Server database credentials not configured.' }, 503);
      }

      const matches = await fsQueryEq('orders', 'reference', orderRef, saToken, 1);
      if (!matches[0]) return jsonRes({ error: 'Order not found.' }, 404);
      const order = matches[0].data as unknown as OrderRecord;

      const cf = getCashfreeConfig(env);
      if (order.paymentMethod === 'cod' || order.paymentStatus === 'paid') {
        return jsonRes({ order });
      }
      if (!cf.appId || !cf.secretKey) {
        return jsonRes({ error: 'Cashfree credentials are not configured on the server.' }, 503);
      }

      const cfResp = await fetch(`${getCashfreeBaseUrl(cf.env)}/orders/${encodeURIComponent(order.reference)}`, {
        headers: {
          'x-api-version': '2023-08-01',
          'x-client-id': cf.appId,
          'x-client-secret': cf.secretKey,
        },
      });
      const cfData = (await cfResp.json().catch(() => ({}))) as {
        order_status?: string;
        order_amount?: number;
        order_currency?: string;
        message?: string;
      };
      if (!cfResp.ok) {
        return jsonRes({ error: cfData.message || 'Failed to verify payment with Cashfree.' }, 422);
      }

      if (
        cfData.order_status === 'PAID' &&
        Number(cfData.order_amount) === order.totalAmount &&
        (!cfData.order_currency || cfData.order_currency === 'INR')
      ) {
        order.paymentStatus = 'paid';
        order.status = 'Confirmed';
        order.updatedAt = new Date().toISOString();
        const catalogForDeduct = await loadPublicCatalog(env);
        await deductOrderInventory(order.items, catalogForDeduct.products, saToken);
        order.notificationStatus = await dispatchOrderNotificationsCf(env, order);
        await fsPatchDoc(
          `/orders/${matches[0].id}`,
          {
            paymentStatus: order.paymentStatus,
            status: order.status,
            notificationStatus: order.notificationStatus,
            updatedAt: order.updatedAt,
          },
          saToken,
        );
      } else if (cfData.order_status === 'EXPIRED' || cfData.order_status === 'TERMINATED') {
        order.paymentStatus = 'failed';
        order.status = 'Payment Failed';
        order.updatedAt = new Date().toISOString();
        await fsPatchDoc(
          `/orders/${matches[0].id}`,
          { paymentStatus: order.paymentStatus, status: order.status, updatedAt: order.updatedAt },
          saToken,
        );
      }
      return jsonRes({ order });
    }

    if (method === 'POST' && (route === '/cashfree/webhook' || route === '/payments/webhook')) {
      const cf = getCashfreeConfig(env);
      if (!cf.webhookSecret) return jsonRes({ error: 'Webhook secret not configured.' }, 503);
      const signature = req.headers.get('x-webhook-signature') || '';
      const timestamp = req.headers.get('x-webhook-timestamp') || '';
      const rawBody = await req.text();
      if (!signature || !timestamp || !rawBody) {
        return jsonRes({ error: 'Missing webhook signature headers.' }, 400);
      }
      const valid = await verifyHmacSha256Base64(cf.webhookSecret, `${timestamp}${rawBody}`, signature);
      if (!valid) return jsonRes({ error: 'Invalid webhook signature.' }, 401);

      const payload = JSON.parse(rawBody) as {
        type?: string;
        data?: {
          order?: { order_id?: string; order_amount?: number; order_status?: string };
          payment?: { payment_status?: string; cf_payment_id?: string };
        };
      };
      const orderRef = sanitizeText(payload.data?.order?.order_id, 100);
      if (!orderRef) return jsonRes({ error: 'Missing order_id.' }, 400);
      const saToken = await getServiceAccountAccessToken(env);
      if (saToken) {
        const matches = await fsQueryEq('orders', 'reference', orderRef, saToken, 1);
        if (matches[0]) {
          const order = matches[0].data as unknown as OrderRecord;
          const pStatus = payload.data?.payment?.payment_status || payload.data?.order?.order_status;
          const isPaid = payload.type === 'PAYMENT_SUCCESS_WEBHOOK' || pStatus === 'SUCCESS' || pStatus === 'PAID';
          if (isPaid && order.paymentStatus !== 'paid' && Number(payload.data?.order?.order_amount) === order.totalAmount) {
            const catalogForDeduct = await loadPublicCatalog(env);
            await deductOrderInventory(order.items || [], catalogForDeduct.products, saToken);
            await fsPatchDoc(
              `/orders/${matches[0].id}`,
              {
                paymentStatus: 'paid',
                status: 'Confirmed',
                cashfreePaymentId: payload.data?.payment?.cf_payment_id || null,
                updatedAt: new Date().toISOString(),
              },
              saToken,
            );
          }
        }
      }
      return jsonRes({ received: true });
    }

    if (method === 'GET' && route === '/orders/track') {
      const url = new URL(req.url);
      const ref = sanitizeText(url.searchParams.get('reference'), 80).toUpperCase();
      const contact = sanitizeText(url.searchParams.get('contact'), 160).toLowerCase();
      if (!ref || !contact) return jsonRes({ error: 'Order reference and email/phone are required.' }, 400);
      const saToken = await getServiceAccountAccessToken(env);
      if (!saToken) return jsonRes({ error: 'Order lookup requires server database configuration.' }, 503);
      const matches = await fsQueryEq('orders', 'reference', ref, saToken, 1);
      if (!matches[0]) return jsonRes({ error: 'Order not found.' }, 404);
      const order = matches[0].data as unknown as OrderRecord;
      const emailMatch = order.customer?.email?.toLowerCase() === contact;
      const phoneMatch = order.customer?.phone?.replace(/\D/g, '').slice(-10) === contact.replace(/\D/g, '').slice(-10);
      if (!emailMatch && !phoneMatch) return jsonRes({ error: 'Order not found.' }, 404);
      const tracking = order.shiprocket?.orderId || order.shiprocket?.awbCode || order.shiprocket?.shipmentId
        ? await fetchShiprocketTracking({
            email: cleanEnv(env.SHIPROCKET_EMAIL),
            password: cleanEnv(env.SHIPROCKET_PASSWORD),
            token: cleanEnv(env.SHIPROCKET_TOKEN),
            proxyUrl: cleanEnv(env.SHIPROCKET_PROXY_URL),
            awbCode: order.shiprocket?.awbCode,
            shipmentId: order.shiprocket?.shipmentId,
            shiprocketOrderId: order.shiprocket?.orderId,
            orderReference: order.reference,
          })
        : null;
      return jsonRes({
        order: {
          reference: order.reference,
          status: order.status,
          paymentMethod: order.paymentMethod,
          paymentStatus: order.paymentStatus,
          subtotal: order.subtotal,
          discountAmount: order.discountAmount,
          couponCode: order.couponCode,
          shippingCharge: order.shippingCharge,
          taxAmount: order.taxAmount,
          totalAmount: order.totalAmount,
          items: order.items,
          customer: order.customer,
          shiprocket: order.shiprocket,
          createdAt: order.createdAt,
          updatedAt: order.updatedAt,
        },
        tracking,
      });
    }

    if (method === 'POST' && (route === '/webhooks/shiprocket' || route === '/webhooks/courier-updates')) {
      const secret = cleanEnv(env.SHIPROCKET_WEBHOOK_SECRET);
      if (!secret || !timingSafeEqualStrings(req.headers.get('x-api-key') || '', secret)) {
        return jsonRes({ error: 'Invalid webhook token.' }, 401);
      }
      const saToken = await getServiceAccountAccessToken(env);
      if (!saToken) return jsonRes({ error: 'Database not configured.' }, 503);
      const body = await readJsonBody(req);
      const id = await findShiprocketOrder(saToken, body);
      const result = id ? await updateShiprocketOrder(env, saToken, id, { webhook: readShiprocketWebhook(body) }) : null;
      const forwardUrl = cleanEnv(env.SHIPROCKET_FORWARD_WEBHOOK_URL);
      if (forwardUrl) {
        await fetch(forwardUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
          signal: AbortSignal.timeout(5000),
        }).catch(() => {});
      }
      return jsonRes({ ok: true, status: result?.order.status });
    }

    // ==================== ADMIN ROUTES ====================
    if (route.startsWith('/admin/')) {
      const { staffPayload } = await getAuthTokens(req, env);
      const saToken = await getServiceAccountAccessToken(env);

      if (method === 'GET' && route === '/admin/status') {
        const envAdminId = cleanEnv(getBinding(env, 'ADMIN_ID')).toLowerCase();
        const envAdminPass = (getBinding(env, 'ADMIN_PASSCODE') || '').trim();
        const adminCfg = saToken ? await loadAdminConfig(saToken) : { adminId: null, adminPasswordHash: null };
        const staffUsers = saToken ? await loadAllStaffUsers(saToken) : [];
        const session = resolveStaffSessionFromPayload(staffPayload, adminCfg.adminId, staffUsers, env);
        const envConfigured = Boolean(envAdminId && envAdminPass);
        const cloudConfigured = Boolean(adminCfg.adminId && adminCfg.adminPasswordHash);
        console.info(
          '[ADMIN_STATUS]',
          JSON.stringify({
            hasAdminIdBinding: Boolean(envAdminId),
            hasAdminPasscodeBinding: Boolean(envAdminPass),
            hasServiceAccount: Boolean(saToken),
            cloudConfigured,
          }),
        );
        return jsonRes({
          requiresSetup: !envConfigured && !cloudConfigured,
          adminConfigured: envConfigured || cloudConfigured,
          envPasscodeActive: Boolean(envAdminPass),
          serviceAccountConfigured: hasServiceAccountConfig(env),
          serviceAccountReady: Boolean(saToken),
          serviceAccountError: saToken ? null : getLastServiceAccountError(),
          authenticated: Boolean(session),
          staffSession: session,
        });
      }

      if (method === 'POST' && route === '/admin/login') {
        const body = await readJsonBody(req);
        const identifier = sanitizeText(body.adminId || body.identifier || body.email, 120).toLowerCase();
        const password = typeof body.password === 'string' ? body.password : '';
        if (!identifier || !password) {
          return jsonRes({ error: 'Admin ID and password are required.' }, 400);
        }
        if (!checkAdminRateLimit(req, identifier)) {
          return jsonRes({ error: 'Too many login attempts. Please try again in 15 minutes.' }, 429);
        }

        const envAdminId = cleanEnv(getBinding(env, 'ADMIN_ID')).toLowerCase();
        const envAdminPass = (getBinding(env, 'ADMIN_PASSCODE') || '').trim();
        const adminCfg = saToken ? await loadAdminConfig(saToken) : { adminId: null, adminPasswordHash: null };
        const staffUsers = saToken ? await loadAllStaffUsers(saToken) : [];

        console.info(
          '[ADMIN_LOGIN_ATTEMPT]',
          JSON.stringify({
            hasAdminIdBinding: Boolean(envAdminId),
            hasAdminPasscodeBinding: Boolean(envAdminPass),
            hasServiceAccount: Boolean(saToken),
            hasCloudAdminId: Boolean(adminCfg.adminId),
            hasCloudAdminHash: Boolean(adminCfg.adminPasswordHash),
            staffCount: staffUsers.length,
          }),
        );

        const allowedEnvIds = new Set<string>();
        if (envAdminId) allowedEnvIds.add(envAdminId);

        const isEnvAdmin = Boolean(
          envAdminId &&
            envAdminPass &&
            allowedEnvIds.has(identifier) &&
            timingSafeEqualStrings(password, envAdminPass),
        );
        const isCloudAdmin = Boolean(
          adminCfg.adminId &&
            adminCfg.adminPasswordHash &&
            identifier === adminCfg.adminId.toLowerCase() &&
            (await verifyPassword(password, adminCfg.adminPasswordHash)),
        );

        const secret = await getSessionSecret(env);
        if (isEnvAdmin || isCloudAdmin) {
          const token = await signToken({ sub: 'admin', role: 'admin', email: identifier }, secret, SESSION_TTL);
          const staffSession: StaffSessionInfo = {
            role: 'admin',
            identifier,
            name: 'Atmiya Administrator',
            permissions: ALL_STAFF_PERMISSIONS,
          };
          return jsonRes({ token, role: 'admin', staffSession }, 200, {}, [
            buildSessionCookie(STAFF_COOKIE, token, SESSION_TTL, req),
          ]);
        }

        const staff = staffUsers.find((s) => s.active && s.username.toLowerCase() === identifier);
        if (staff && (await verifyPassword(password, staff.passwordHash))) {
          const token = await signToken({ sub: staff.id, role: 'manager', email: staff.username }, secret, SESSION_TTL);
          const staffSession: StaffSessionInfo = {
            role: 'manager',
            identifier: staff.username,
            name: staff.name,
            permissions: staff.permissions,
          };
          return jsonRes({ token, role: 'manager', staffSession }, 200, {}, [
            buildSessionCookie(STAFF_COOKIE, token, SESSION_TTL, req),
          ]);
        }

        return jsonRes({ error: 'Invalid administrator credentials.' }, 401);
      }

      if (method === 'POST' && route === '/admin/bootstrap') {
        if (!saToken) return jsonRes({ error: 'Database service account not configured.' }, 503);
        const adminCfg = await loadAdminConfig(saToken);
        if (adminCfg.adminId && adminCfg.adminPasswordHash) {
          return jsonRes({ error: 'Admin credentials are already configured.' }, 409);
        }
        const body = await readJsonBody(req);
        const adminId = sanitizeText(body.adminId, 120);
        const password = typeof body.password === 'string' ? body.password : '';
        if (!adminId || password.length < 8) {
          return jsonRes({ error: 'Admin ID and password (8+ characters) are required.' }, 400);
        }
        const passwordHash = await hashPassword(password);
        await fsSetDoc(
          '/admin_config/credentials',
          { id: 'credentials', adminId, adminPasswordHash: passwordHash, updatedAt: new Date().toISOString() },
          saToken,
        );
        const secret = await getSessionSecret(env);
        const token = await signToken({ sub: 'admin', role: 'admin', email: adminId }, secret, SESSION_TTL);
        const staffSession: StaffSessionInfo = {
          role: 'admin',
          identifier: adminId,
          name: 'Atmiya Administrator',
          permissions: ALL_STAFF_PERMISSIONS,
        };
        return jsonRes({ token, staffSession }, 201, {}, [
          buildSessionCookie(STAFF_COOKIE, token, SESSION_TTL, req),
        ]);
      }

      // All remaining /admin/* routes require staff/admin auth
      const adminCfg = saToken ? await loadAdminConfig(saToken) : { adminId: null, adminPasswordHash: null };
      const staffUsers = saToken ? await loadAllStaffUsers(saToken) : [];
      const staffSession = resolveStaffSessionFromPayload(staffPayload, adminCfg.adminId, staffUsers, env);
      if (!staffSession) return jsonRes({ error: 'Administrator authentication required.' }, 401);
      const isAdmin = staffSession.role === 'admin';
      const hasPerm = (perm: StaffPermission) => isAdmin || staffSession.permissions.includes(perm);

      if (method === 'GET' && route === '/admin/dashboard') {
        const [catalog, coupons, orders, enquiries, users, assessmentResults] = await Promise.all([
          loadPublicCatalog(env),
          loadAllCoupons(env),
          saToken ? loadAllOrders(saToken) : Promise.resolve([]),
          saToken ? loadAllConsultations(saToken) : Promise.resolve([]),
          saToken ? loadAllUsers(saToken) : Promise.resolve([]),
          saToken ? loadAssessmentResults(saToken) : Promise.resolve([]),
        ]);
        return jsonRes({
          products: catalog.products,
          articles: catalog.articles,
          settings: catalog.settings,
          doctors: catalog.doctors,
          coupons,
          orders,
          enquiries,
          users: users.map(sanitizeUser),
          staffUsers: staffUsers.map(sanitizeStaff),
          assessmentResults,
          staffSession,
          envPasscodeActive: Boolean((getBinding(env, 'ADMIN_PASSCODE') || '').trim()),
          cloudSyncConfigured: Boolean(saToken),
        });
      }

      if (method === 'GET' && route === '/admin/sync-snapshot') {
        if (!isAdmin) return jsonRes({ error: 'Admin access required.' }, 403);
        const [catalog, coupons, orders, enquiries, users] = await Promise.all([
          loadPublicCatalog(env),
          loadAllCoupons(env),
          saToken ? loadAllOrders(saToken) : Promise.resolve([]),
          saToken ? loadAllConsultations(saToken) : Promise.resolve([]),
          saToken ? loadAllUsers(saToken) : Promise.resolve([]),
        ]);
        return jsonRes({
          products: catalog.products,
          articles: catalog.articles,
          settings: catalog.settings,
          coupons,
          orders,
          enquiries,
          users,
          staffUsers,
          adminCredentials: {
            adminId: adminCfg.adminId,
            adminPasswordHash: adminCfg.adminPasswordHash,
          },
        });
      }

      if (method === 'POST' && route === '/admin/hydrate') {
        if (!isAdmin) return jsonRes({ error: 'Admin access required.' }, 403);
        return jsonRes({ ok: true, message: 'Cloud state synchronized.' });
      }

      if (!saToken) {
        return jsonRes(
          {
            error:
              'FIREBASE_SERVICE_ACCOUNT_JSON is not configured in Cloudflare environment variables. Add it to enable server-side admin writes.',
          },
          503,
        );
      }

      if (method === 'GET' && route === '/admin/customers') {
        if (!hasPerm('orders:view')) return jsonRes({ error: 'Permission denied.' }, 403);
        const users = await loadAllUsers(saToken);
        return jsonRes({ customers: users.map(sanitizeUser) });
      }

      if (method === 'GET' && route === '/admin/customers/export.csv') {
        if (!hasPerm('orders:view')) return jsonRes({ error: 'Permission denied.' }, 403);
        const users = await loadAllUsers(saToken);
        const header = ['ID', 'Name', 'Email', 'Phone', 'Joined'].map(csvCell).join(',');
        const rows = users.map((u) => [u.id, u.name, u.email, u.phone, u.createdAt].map(csvCell).join(','));
        return new Response([header, ...rows].join('\n'), {
          headers: {
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': 'attachment; filename="atmiya-customers.csv"',
          },
        });
      }

      if (method === 'GET' && route === '/admin/orders') {
        if (!hasPerm('orders:view') && !hasPerm('orders:status')) return jsonRes({ error: 'Permission denied.' }, 403);
        if (!saToken) return jsonRes({ error: 'Database not configured.' }, 503);
        return jsonRes({ orders: await loadAllOrders(saToken) });
      }

      if (method === 'GET' && route === '/admin/orders/export.csv') {
        if (!hasPerm('orders:view')) return jsonRes({ error: 'Permission denied.' }, 403);
        const orders = await loadAllOrders(saToken);
        const header = ['Reference', 'Customer', 'Email', 'Phone', 'Total', 'Payment', 'Status', 'Created']
          .map(csvCell)
          .join(',');
        const rows = orders.map((o) =>
          [
            o.reference,
            o.customer.fullName,
            o.customer.email,
            o.customer.phone,
            o.totalAmount,
            `${o.paymentMethod}:${o.paymentStatus}`,
            o.status,
            o.createdAt,
          ]
            .map(csvCell)
            .join(','),
        );
        return new Response([header, ...rows].join('\n'), {
          headers: {
            'Content-Type': 'text/csv; charset=utf-8',
            'Content-Disposition': 'attachment; filename="atmiya-orders.csv"',
          },
        });
      }

      if (method === 'POST' && route === '/admin/test-email') {
        if (!isAdmin) return jsonRes({ error: 'Admin access required.' }, 403);
        const res = await sendTestEmailCf(env);
        return jsonRes(res, res.ok ? 200 : 400);
      }

      if (method === 'POST' && route === '/admin/upload') {
        const body = await readJsonBody(req);
        const dataUrl = typeof body.dataUrl === 'string' ? body.dataUrl : '';
        const match = /^data:(image\/(?:webp|jpeg|jpg|png));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
        if (!match) return jsonRes({ error: 'Invalid image data URL.' }, 400);
        const imageId = toSafeId(String(body.id || `img-${Date.now()}-${randomHex(4)}`));
        const nowIso = new Date().toISOString();
        await fsSetDoc(
          `/product_images/${imageId}`,
          { id: imageId, mimeType: match[1] === 'image/jpg' ? 'image/jpeg' : match[1], dataUrl, createdAt: nowIso, updatedAt: nowIso },
          saToken,
        );
        return jsonRes({ url: `/db-image/${imageId}` });
      }

      if (method === 'POST' && route === '/admin/upload-media') {
        const body = await readJsonBody(req);
        const dataUrl = typeof body.dataUrl === 'string' ? body.dataUrl : '';
        const match = /^data:(image\/(?:webp|jpeg|jpg|png)|video\/(?:mp4|webm|quicktime));base64,([A-Za-z0-9+/=]+)$/.exec(
          dataUrl,
        );
        if (!match) {
          return jsonRes({ error: 'Only PNG, JPEG, WebP images or MP4, WebM, MOV videos are supported.' }, 400);
        }
        const mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
        const rawBase64 = match[2];
        // ~8 MB binary max (~11.2 MB base64)
        if (rawBase64.length > 11_500_000) {
          return jsonRes({ error: 'File is too large (max 8 MB for direct upload). Use a YouTube/MP4 URL for larger videos.' }, 400);
        }
        const mediaId = toSafeId(String(body.id || body.imageId || `media-${Date.now()}-${randomHex(4)}`));
        const nowIso = new Date().toISOString();
        const CHUNK_SIZE = 600_000;
        if (rawBase64.length <= CHUNK_SIZE) {
          await fsSetDoc(
            `/product_images/${mediaId}`,
            { id: mediaId, mimeType, dataUrl: `data:${mimeType};base64,${rawBase64}`, createdAt: nowIso, updatedAt: nowIso },
            saToken,
          );
        } else {
          const chunkCount = Math.ceil(rawBase64.length / CHUNK_SIZE);
          const writes: Promise<unknown>[] = [];
          for (let i = 0; i < chunkCount; i++) {
            const slice = rawBase64.slice(i * CHUNK_SIZE, (i + 1) * CHUNK_SIZE);
            writes.push(
              fsSetDoc(`/product_images/${mediaId}_c${i}`, { id: `${mediaId}_c${i}`, data: slice }, saToken),
            );
          }
          await Promise.all(writes);
          await fsSetDoc(
            `/product_images/${mediaId}`,
            { id: mediaId, mimeType, chunkCount, createdAt: nowIso, updatedAt: nowIso },
            saToken,
          );
        }
        return jsonRes({ url: `/db-image/${mediaId}` });
      }

      if (method === 'POST' && route === '/admin/products') {
        if (!hasPerm('products:create')) return jsonRes({ error: 'Permission denied.' }, 403);
        const body = await readJsonBody(req);
        const id = toSafeId(String(body.id || `prod-${Date.now()}`));
        const nowIso = new Date().toISOString();
        const product: Product = {
          ...(body as unknown as Product),
          id,
          slug: sanitizeText(body.slug || id, 180),
          updatedAt: nowIso,
        };
        await fsSetDoc(`/products/${id}`, { ...product, createdAt: nowIso }, saToken);
        invalidatePublicCatalogCache();
        return jsonRes({ product }, 201);
      }

      if (method === 'PUT' && route.startsWith('/admin/products/')) {
        if (!hasPerm('products:edit')) return jsonRes({ error: 'Permission denied.' }, 403);
        const id = toSafeId(route.replace('/admin/products/', ''));
        const body = await readJsonBody(req);
        const existingDoc = await fsGetDoc(`/products/${id}`, saToken);
        const seedProd = INITIAL_PRODUCTS.find((p) => p.id === id) || {};
        const merged = {
          ...seedProd,
          ...(existingDoc || {}),
          ...body,
          id,
          updatedAt: new Date().toISOString(),
        };
        await fsSetDoc(`/products/${id}`, merged, saToken);
        invalidatePublicCatalogCache();
        return jsonRes({ product: merged });
      }

      if (method === 'DELETE' && route.startsWith('/admin/products/')) {
        if (!hasPerm('products:delete')) return jsonRes({ error: 'Permission denied.' }, 403);
        const id = toSafeId(route.replace('/admin/products/', ''));
        if (INITIAL_PRODUCTS.some((p) => p.id === id)) {
          await fsSetDoc(
            `/products/${id}`,
            { id, deleted: true, updatedAt: new Date().toISOString() },
            saToken,
          );
        } else {
          await fsDeleteDoc(`/products/${id}`, saToken);
        }
        invalidatePublicCatalogCache();
        return jsonRes({ ok: true });
      }

      if (
        method === 'PUT' &&
        route.startsWith('/admin/orders/') &&
        !route.endsWith('/resend-email') &&
        !route.endsWith('/shiprocket') &&
        !route.endsWith('/shiprocket-sync')
      ) {
        if (!hasPerm('orders:status')) return jsonRes({ error: 'Permission denied.' }, 403);
        const id = toSafeId(route.replace('/admin/orders/', ''));
        const body = await readJsonBody(req);
        const adminUpdate = readAdminOrderUpdate(body);
        if (!adminUpdate) return jsonRes({ error: 'Invalid order status or payment status.' }, 400);
        const result = await updateShiprocketOrder(env, saToken, id, { adminUpdate });
        return result ? jsonRes({ ok: true, ...result }) : jsonRes({ error: 'Order not found.' }, 404);
      }

      if (method === 'DELETE' && route.startsWith('/admin/orders/')) {
        if (!hasPerm('orders:status')) return jsonRes({ error: 'Permission denied.' }, 403);
        const id = toSafeId(route.replace('/admin/orders/', ''));
        await fsDeleteDoc(`/orders/${id}`, saToken);
        return jsonRes({ ok: true });
      }

      if (method === 'POST' && route.endsWith('/resend-email') && route.startsWith('/admin/orders/')) {
        if (!hasPerm('orders:status')) return jsonRes({ error: 'Permission denied.' }, 403);
        const id = toSafeId(route.replace('/admin/orders/', '').replace('/resend-email', ''));
        const doc = await fsGetDoc(`/orders/${id}`, saToken);
        if (!doc) return jsonRes({ error: 'Order not found.' }, 404);
        const notificationStatus = await dispatchOrderNotificationsCf(env, doc as unknown as OrderRecord);
        return jsonRes({ notificationStatus });
      }

      if (method === 'POST' && route === '/admin/orders') {
        if (!hasPerm('orders:status')) return jsonRes({ error: 'Permission denied.' }, 403);
        const body = await readJsonBody(req);
        const rawCustomer = (body.customer && typeof body.customer === 'object' ? body.customer : {}) as Record<
          string,
          unknown
        >;
        const rawAddr = (
          rawCustomer.shippingAddress && typeof rawCustomer.shippingAddress === 'object'
            ? rawCustomer.shippingAddress
            : {}
        ) as Record<string, unknown>;

        const fullName = sanitizeText(rawCustomer.fullName, 120);
        const phone = sanitizeText(rawCustomer.phone, 24);
        const email = sanitizeText(rawCustomer.email, 160);
        const houseNo = sanitizeText(rawAddr.houseNo, 100);
        const street = sanitizeText(rawAddr.street, 200);
        const landmark = sanitizeText(rawAddr.landmark, 160);
        const pinCode = sanitizeText(rawAddr.pinCode, 12);
        const city = sanitizeText(rawAddr.city, 100);
        const state = sanitizeText(rawAddr.state, 100);
        const country = sanitizeText(rawAddr.country || 'India', 80);
        const orderNotes = sanitizeText(rawCustomer.orderNotes, 500);

        if (!fullName || !isValidPhone(phone) || !isValidEmail(email) || !houseNo || !street || !pinCode || !city || !state) {
          return jsonRes({ error: 'Please complete all required customer and delivery address fields.' }, 400);
        }

        const rawItems = Array.isArray(body.items) ? body.items : [];
        if (rawItems.length === 0) {
          return jsonRes({ error: 'Please select at least one product for the order.' }, 400);
        }

        const catalog = await loadPublicCatalog(env);
        const snapshots: OrderItemSnapshot[] = [];
        let subtotal = 0;
        for (const item of rawItems) {
          const rec = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
          const prodId = sanitizeText(rec.productId, 128);
          const prod = catalog.products.find((p) => p.id === prodId);
          if (!prod) return jsonRes({ error: `Product not found: ${prodId}` }, 400);
          const qty = Math.max(1, Math.min(50, Math.round(Number(rec.quantity || 1))));
          const unitPrice =
            typeof rec.unitPrice === 'number' && rec.unitPrice > 0
              ? rec.unitPrice
              : typeof prod.price === 'number' && prod.price > 0
              ? prod.price
              : 0;
          if (unitPrice <= 0) {
            return jsonRes({ error: `${prod.name} does not have a verified price.` }, 400);
          }
          const lineTotal = unitPrice * qty;
          subtotal += lineTotal;
          snapshots.push({
            productId: prod.id,
            name: prod.name,
            packSize: prod.packSize,
            unitPrice,
            quantity: qty,
            lineTotal,
          });
        }

        const discountAmount = Math.max(0, Math.round(Number(body.discountAmount || 0)));
        const shippingCharge = Math.max(0, Math.round(Number(body.shippingCharge ?? 0)));
        const taxAmount = Math.max(0, Math.round(Number(body.taxAmount || 0)));
        const totalAmount = Math.max(1, subtotal - discountAmount + shippingCharge + taxAmount);
        const paymentMethod = body.paymentMethod === 'cashfree' ? 'cashfree' : 'cod';
        const paymentStatus: OrderRecord['paymentStatus'] =
          paymentMethod === 'cod' ? 'cod_pending' : body.paymentStatus === 'pending' ? 'pending' : 'paid';

        const reference = `ATMIYA-${Date.now().toString().slice(-6)}-${randomHex(2).toUpperCase()}`;
        const nowIso = new Date().toISOString();
        let order: OrderRecord = {
          id: `ord-${crypto.randomUUID()}`,
          reference,
          userId: null,
          customer: {
            fullName,
            phone,
            email,
            shippingAddress: { houseNo, street, landmark, pinCode, city, state, country },
            billingAddressDifferent: false,
            orderNotes: orderNotes || undefined,
          },
          items: snapshots,
          subtotal,
          discountAmount,
          couponCode: null,
          shippingCharge,
          taxAmount,
          totalAmount,
          paymentMethod,
          paymentStatus,
          status: 'Confirmed',
          notificationStatus: {
            businessEmail: 'not_configured',
            customerEmail: 'not_configured',
            whatsapp: 'not_configured',
          },
          createdAt: nowIso,
          updatedAt: nowIso,
        };

        await deductOrderInventory(order.items, catalog.products, saToken);
        order.notificationStatus = await dispatchOrderNotificationsCf(env, order);
        await fsSetDoc(`/orders/${order.id}`, { ...order, userId: 'admin_created' }, saToken);

        let shiprocketError: string | undefined;
        if (body.launchToShiprocket === true) {
          const srRes = await createShiprocketAdhocOrder({
            order,
            email: cleanEnv(env.SHIPROCKET_EMAIL),
            password: cleanEnv(env.SHIPROCKET_PASSWORD),
            token: cleanEnv(env.SHIPROCKET_TOKEN),
            proxyUrl: cleanEnv(env.SHIPROCKET_PROXY_URL),
            pickupLocation:
              (typeof body.pickupLocation === 'string' && body.pickupLocation.trim()) ||
              cleanEnv(env.SHIPROCKET_PICKUP_LOCATION) ||
              'Primary',
            weightKg: Number(body.weightKg || 0.5),
            lengthCm: Number(body.lengthCm || 15),
            breadthCm: Number(body.breadthCm || 10),
            heightCm: Number(body.heightCm || 8),
          });
          if (srRes.ok && srRes.shiprocket) {
            const mappedStatus = mapShiprocketStatusToOrderStatus(srRes.shiprocket.status) || 'Preparing';
            order = {
              ...order,
              status: mappedStatus,
              shiprocket: srRes.shiprocket,
              updatedAt: new Date().toISOString(),
            };
            await fsPatchDoc(
              `/orders/${order.id}`,
              { status: order.status, shiprocket: order.shiprocket, updatedAt: order.updatedAt },
              saToken,
            );
            await dispatchOrderStatusUpdateCf(env, order);
          } else {
            shiprocketError = srRes.error || 'Order created, but Shiprocket launch failed.';
          }
        }

        return jsonRes({ ok: true, order, ...(shiprocketError ? { shiprocketError } : {}) }, 201);
      }

      if (method === 'POST' && route.endsWith('/shiprocket') && route.startsWith('/admin/orders/')) {
        if (!hasPerm('orders:status')) return jsonRes({ error: 'Permission denied.' }, 403);
        const id = toSafeId(route.replace('/admin/orders/', '').replace('/shiprocket', ''));
        const doc = await fsGetDoc(`/orders/${id}`, saToken);
        if (!doc) return jsonRes({ error: 'Order not found.' }, 404);
        const body = await readJsonBody(req);
        const order = doc as unknown as OrderRecord;
        if (order.shiprocket?.orderId) {
          return jsonRes(
            {
              error: `Order ${order.reference} has already been launched to Shiprocket (#${order.shiprocket.orderId}).`,
              alreadyShipped: true,
            },
            400,
          );
        }
        const result = await createShiprocketAdhocOrder({
          order,
          email: cleanEnv(env.SHIPROCKET_EMAIL),
          password: cleanEnv(env.SHIPROCKET_PASSWORD),
          token: cleanEnv(env.SHIPROCKET_TOKEN),
          proxyUrl: cleanEnv(env.SHIPROCKET_PROXY_URL),
          pickupLocation:
            (typeof body.pickupLocation === 'string' && body.pickupLocation.trim()) ||
            cleanEnv(env.SHIPROCKET_PICKUP_LOCATION) ||
            'Primary',
          weightKg: Number(body.weightKg || 0.5),
          lengthCm: Number(body.lengthCm || 15),
          breadthCm: Number(body.breadthCm || 10),
          heightCm: Number(body.heightCm || 8),
        });
        if (!result.ok || !result.shiprocket) {
          return jsonRes(
            {
              error: result.error || 'Could not create Shiprocket order.',
              notConfigured: Boolean(result.notConfigured),
            },
            result.notConfigured ? 400 : 502,
          );
        }
        const nowIso = new Date().toISOString();
        const mappedStatus = mapShiprocketStatusToOrderStatus(result.shiprocket.status);
        const nextStatus = mappedStatus || (order.status === 'Confirmed' ? 'Preparing' : order.status);
        await fsPatchDoc(
          `/orders/${id}`,
          {
            status: nextStatus,
            shiprocket: result.shiprocket,
            updatedAt: nowIso,
          },
          saToken,
        );
        const updatedOrder: OrderRecord = {
          ...order,
          status: nextStatus,
          shiprocket: result.shiprocket,
          updatedAt: nowIso,
        };
        await dispatchOrderStatusUpdateCf(env, updatedOrder);
        return jsonRes({
          ok: true,
          shiprocket: result.shiprocket,
          order: updatedOrder,
        });
      }

      if (method === 'POST' && route.endsWith('/shiprocket-sync') && route.startsWith('/admin/orders/')) {
        if (!hasPerm('orders:status')) return jsonRes({ error: 'Permission denied.' }, 403);
        const id = toSafeId(route.replace('/admin/orders/', '').replace('/shiprocket-sync', ''));
        if (!saToken) return jsonRes({ error: 'Database not configured.' }, 503);
        const result = await updateShiprocketOrder(env, saToken, id);
        return result ? jsonRes({ ok: true, ...result }) : jsonRes({ error: 'Order not found.' }, 404);
      }

      if (method === 'POST' && route === '/admin/consultations') {
        if (!hasPerm('enquiries:manage')) return jsonRes({ error: 'Permission denied.' }, 403);
        const body = await readJsonBody(req);
        const fullName = sanitizeText(body.fullName, 120);
        const phone = sanitizeText(body.phone, 24);
        const email = sanitizeText(body.email, 160);
        const city = sanitizeText(body.city || 'Mumbai', 100);
        const doctorId = body.doctorId === 'doc-pranita' ? 'doc-pranita' : 'doc-sahaj';
        const doctorName = doctorId === 'doc-pranita' ? 'Dr. Pranita Shah' : 'Dr. Sahaj Shah';
        const consultationMode = body.consultationMode === 'in-person' ? 'in-person' : 'video';
        const isFollowUp = Boolean(body.isFollowUp);
        const preferredDate = sanitizeText(body.preferredDate, 40);
        const timeSlot = sanitizeText(body.timeSlot, 40);
        const feeAmount =
          typeof body.feeAmount === 'number' && body.feeAmount > 0
            ? Math.round(body.feeAmount)
            : consultationMode === 'in-person'
            ? isFollowUp
              ? 500
              : 1500
            : isFollowUp
            ? 350
            : 1000;
        const paymentStatus = body.paymentStatus === 'paid' ? 'paid' : 'pending';
        if (!fullName || !isValidPhone(phone) || !isValidEmail(email)) {
          return jsonRes({ error: 'Please enter valid patient name, phone, and email.' }, 400);
        }
        const id = `cons-${randomHex(8)}`;
        const reference = `ATMC-${Date.now().toString().slice(-6)}-${randomHex(2).toUpperCase()}`;
        const nowIso = new Date().toISOString();
        const enquiry: ConsultationEnquiry = {
          id,
          reference,
          userId: null,
          fullName,
          phone,
          email,
          city,
          consultationType:
            consultationMode === 'in-person'
              ? isFollowUp
                ? 'In-Person Follow-Up Consultation'
                : 'In-Person Consultation (Nadi Pariksha)'
              : isFollowUp
              ? 'Online Video Follow-Up Consultation'
              : 'Online Video Consultation',
          consultationMode,
          isFollowUp,
          doctorId,
          doctorName,
          preferredDate,
          timeSlot: timeSlot || undefined,
          feeAmount,
          paymentMethod: 'cashfree',
          paymentStatus,
          status: 'Confirmed (Slot Booked)',
          message: sanitizeText(body.message, 1500),
          createdAt: nowIso,
        };
        await fsSetDoc(`/consultations/${id}`, { ...enquiry, userId: 'admin_booked', updatedAt: nowIso }, saToken);
        let slotLock: SlotLockRecord | null = null;
        if (preferredDate && timeSlot) {
          const lockId = toSafeId(`${doctorId}-${preferredDate}-${timeSlot}`);
          const lockedUntilMs = Date.now() + 24 * 60 * 60 * 1000;
          slotLock = {
            id: lockId,
            doctorId,
            date: preferredDate,
            timeSlot,
            lockedUntil: new Date(lockedUntilMs).toISOString(),
            lockedUntilMs,
            enquiryReference: reference,
            createdAt: nowIso,
          };
          await fsSetDoc(`/booked_slots/${lockId}`, slotLock as unknown as Record<string, unknown>, saToken);
        }
        if (body.sendNotification !== false) {
          await dispatchConsultationNotificationCf(env, enquiry);
        }
        return jsonRes({ ok: true, enquiry, slotLock }, 201);
      }

      if (method === 'PUT' && route.startsWith('/admin/enquiries/')) {
        if (!hasPerm('enquiries:manage')) return jsonRes({ error: 'Permission denied.' }, 403);
        const id = toSafeId(route.replace('/admin/enquiries/', ''));
        const body = await readJsonBody(req);
        await fsPatchDoc(`/consultations/${id}`, { ...body, updatedAt: new Date().toISOString() }, saToken);
        return jsonRes({ ok: true });
      }

      if (method === 'DELETE' && route.startsWith('/admin/enquiries/')) {
        if (!hasPerm('enquiries:manage')) return jsonRes({ error: 'Permission denied.' }, 403);
        const id = toSafeId(route.replace('/admin/enquiries/', ''));
        await fsDeleteDoc(`/consultations/${id}`, saToken);
        return jsonRes({ ok: true });
      }

      if (method === 'DELETE' && route.startsWith('/admin/assessment-results/')) {
        if (!hasPerm('enquiries:manage')) return jsonRes({ error: 'Permission denied.' }, 403);
        const id = toSafeId(route.replace('/admin/assessment-results/', ''));
        await fsDeleteDoc(`/assessment_results/${id}`, saToken);
        return jsonRes({ ok: true });
      }

      if (method === 'PUT' && (route === '/admin/settings' || route === '/admin/doctor-schedules' || route === '/admin/doctor-photos' || route.startsWith('/admin/doctors/'))) {
        if (!isAdmin && !hasPerm('enquiries:manage')) return jsonRes({ error: 'Permission denied.' }, 403);
        const body = await readJsonBody(req);
        const existing = (await fsGetDoc('/settings/store', saToken)) || {};
        let nextSettings: Record<string, unknown> = {
          ...existing,
          ...body,
          ...(Array.isArray(body.shippingTiers) ? { shippingTiers: sanitizeShippingTiers(body.shippingTiers) } : {}),
          updatedAt: new Date().toISOString(),
        };
        if (route === '/admin/doctor-schedules' && Array.isArray(body.doctorSchedules)) {
          nextSettings = { ...existing, doctorSchedules: body.doctorSchedules, updatedAt: new Date().toISOString() };
        } else if (route === '/admin/doctor-photos' && body.doctorPhotos) {
          nextSettings = { ...existing, doctorPhotos: body.doctorPhotos, updatedAt: new Date().toISOString() };
        } else if (route.startsWith('/admin/doctors/')) {
          const docId = route.replace('/admin/doctors/', '');
          const prevProfiles = (existing.doctorProfiles && typeof existing.doctorProfiles === 'object'
            ? existing.doctorProfiles
            : {}) as Record<string, unknown>;
          nextSettings = {
            ...existing,
            doctorProfiles: { ...prevProfiles, [docId]: body },
            updatedAt: new Date().toISOString(),
          };
        }
        await fsSetDoc('/settings/store', nextSettings, saToken);
        invalidatePublicCatalogCache();
        return jsonRes({ settings: nextSettings });
      }

      if (method === 'POST' && route === '/admin/coupons') {
        if (!isAdmin) return jsonRes({ error: 'Admin access required.' }, 403);
        const body = await readJsonBody(req);
        const code = toSafeId(String(body.code || '').toUpperCase()).slice(0, 40);
        if (!code) return jsonRes({ error: 'Coupon code is required.' }, 400);
        const coupon: CouponCode = {
          code,
          type: body.type === 'flat' ? 'flat' : 'percent',
          value: Math.max(1, Number(body.value || 10)),
          minSubtotal: Math.max(0, Number(body.minSubtotal || 0)),
          active: body.active !== false,
          scope: body.scope === 'consultation' ? 'consultation' : 'checkout',
        };
        await fsSetDoc(`/coupons/${code}`, { ...coupon, updatedAt: new Date().toISOString() }, saToken);
        return jsonRes({ coupon });
      }

      if (method === 'DELETE' && route.startsWith('/admin/coupons/')) {
        if (!isAdmin) return jsonRes({ error: 'Admin access required.' }, 403);
        const code = toSafeId(route.replace('/admin/coupons/', '').toUpperCase());
        await fsDeleteDoc(`/coupons/${code}`, saToken);
        return jsonRes({ ok: true });
      }

      if (method === 'POST' && route === '/admin/articles') {
        if (!hasPerm('journal:manage')) return jsonRes({ error: 'Permission denied.' }, 403);
        const body = await readJsonBody(req);
        const id = toSafeId(String(body.id || `art-${Date.now()}`));
        const nowIso = new Date().toISOString();
        const article: JournalArticle = { ...(body as unknown as JournalArticle), id };
        await fsSetDoc(`/articles/${id}`, { ...article, createdAt: nowIso, updatedAt: nowIso }, saToken);
        return jsonRes({ article }, 201);
      }

      if (method === 'PUT' && route.startsWith('/admin/articles/')) {
        if (!hasPerm('journal:manage')) return jsonRes({ error: 'Permission denied.' }, 403);
        const id = toSafeId(route.replace('/admin/articles/', ''));
        const body = await readJsonBody(req);
        await fsSetDoc(`/articles/${id}`, { ...body, id, updatedAt: new Date().toISOString() }, saToken);
        return jsonRes({ article: { ...body, id } });
      }

      if (method === 'DELETE' && route.startsWith('/admin/articles/')) {
        if (!hasPerm('journal:manage')) return jsonRes({ error: 'Permission denied.' }, 403);
        const id = toSafeId(route.replace('/admin/articles/', ''));
        await fsDeleteDoc(`/articles/${id}`, saToken);
        return jsonRes({ ok: true });
      }

      if (method === 'PUT' && route === '/admin/credentials') {
        if (!isAdmin) return jsonRes({ error: 'Admin access required.' }, 403);
        if ((getBinding(env, 'ADMIN_PASSCODE') || '').trim()) {
          return jsonRes(
            { error: 'Password cannot be changed here while ADMIN_PASSCODE secret overrides it on the server.' },
            400,
          );
        }
        const body = await readJsonBody(req);
        const adminId = sanitizeText(body.adminId, 120);
        const newPassword = typeof body.newPassword === 'string' ? body.newPassword : '';
        if (!adminId || newPassword.length < 8) {
          return jsonRes({ error: 'Admin ID and password (8+ characters) are required.' }, 400);
        }
        const adminPasswordHash = await hashPassword(newPassword);
        await fsSetDoc(
          '/admin_config/credentials',
          { id: 'credentials', adminId, adminPasswordHash, updatedAt: new Date().toISOString() },
          saToken,
        );
        return jsonRes({ ok: true });
      }

      if (method === 'POST' && route === '/admin/managers') {
        if (!isAdmin) return jsonRes({ error: 'Admin access required.' }, 403);
        const body = await readJsonBody(req);
        const id = toSafeId(`mgr-${Date.now()}-${randomHex(3)}`);
        const nowIso = new Date().toISOString();
        const staff: StoredStaffUser = {
          id,
          username: sanitizeText(body.username, 120),
          name: sanitizeText(body.name || 'Manager', 120),
          active: body.active !== false,
          permissions: Array.isArray(body.permissions) ? (body.permissions as StaffPermission[]) : [],
          passwordHash: await hashPassword(String(body.password || randomHex(12))),
          createdAt: nowIso,
          updatedAt: nowIso,
        };
        await fsSetDoc(`/staff_users/${id}`, staff as unknown as Record<string, unknown>, saToken);
        return jsonRes({ manager: sanitizeStaff(staff) }, 201);
      }

      if (method === 'PUT' && route.startsWith('/admin/managers/')) {
        if (!isAdmin) return jsonRes({ error: 'Admin access required.' }, 403);
        const id = toSafeId(route.replace('/admin/managers/', ''));
        const body = await readJsonBody(req);
        const patch: Record<string, unknown> = { updatedAt: new Date().toISOString() };
        if (body.name !== undefined) patch.name = sanitizeText(body.name, 120);
        if (body.active !== undefined) patch.active = Boolean(body.active);
        if (Array.isArray(body.permissions)) patch.permissions = body.permissions;
        if (typeof body.newPassword === 'string' && body.newPassword.length >= 8) {
          patch.passwordHash = await hashPassword(body.newPassword);
        }
        await fsPatchDoc(`/staff_users/${id}`, patch, saToken);
        return jsonRes({ ok: true });
      }

      if (method === 'DELETE' && route.startsWith('/admin/managers/')) {
        if (!isAdmin) return jsonRes({ error: 'Admin access required.' }, 403);
        const id = toSafeId(route.replace('/admin/managers/', ''));
        await fsDeleteDoc(`/staff_users/${id}`, saToken);
        return jsonRes({ ok: true });
      }
    }

    return jsonRes({ error: `API endpoint not found: ${method} /api${route}` }, 404);
  } catch (err) {
    console.error('API error:', err);
    return jsonRes(
      { error: err instanceof Error ? err.message : 'Internal server error.' },
      500,
    );
  }
}
