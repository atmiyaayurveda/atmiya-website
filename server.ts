import { GoogleGenAI } from '@google/genai';
import crypto from 'crypto';
import dotenv from 'dotenv';
import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'fs';
import http from 'http';
import path from 'path';
import { z } from 'zod';
import { ATMIYA_SYSTEM_INSTRUCTION } from './server/atmiyaPrompt.ts';
import { injectSeoIntoHtml } from './src/seo/htmlInjector.ts';
import {
  buildLlmsTxt,
  buildRobotsTxt,
  buildSitemapXml,
  getLegacyRedirectTarget,
  resolveSeoForRoute,
} from './src/seo/seoConfig.ts';
import { calculateShippingForQty, sanitizeShippingTiers } from './src/utils/shipping.ts';
import { isProductVisible } from './src/types.ts';
import { publicCatalogueProduct, publicGallerySettings } from './src/utils/publicCatalogueCopy.ts';
import type {
  ConsultationEnquiry,
  ConsultationMode,
  CouponCode,
  CustomerUser,
  DoctorScheduleConfig,
  JournalArticle,
  OrderItemSnapshot,
  OrderRecord,
  Product,
  SavedAddress,
  SavedAssessmentResult,
  SlotLockRecord,
  StaffPermission,
  StaffSessionInfo,
  StoreSettings,
  AboutUsConfig,
  TermsConfig,
  PoliciesContentConfig,
  PolicyPageKey,
} from './src/types.ts';
import {
  dispatchEnquiryNotification,
  dispatchOrderNotifications,
  dispatchOrderStatusUpdate,
  getEmailConfigStatus,
  sendAccountLockoutEmail,
  sendPasswordResetEmail,
  sendTestNotificationEmail,
} from './server/notifications.ts';
import {
  DEFAULT_DOCTOR_SCHEDULES,
  DEFAULT_IMPACT_STATS,
  DEFAULT_TIME_SLOTS,
  INITIAL_DOCTORS,
  INITIAL_HERBS,
} from './server/seedData.ts';
import { buildProjectZipBuffer } from './server/exportZip.ts';
import {
  createShiprocketAdhocOrder,
  fetchShiprocketTracking,
  mapShiprocketStatusToOrderStatus,
} from './server/shiprocket.ts';
import {
  applyShipmentUpdate,
  type AdminOrderUpdate,
  readAdminOrderUpdate,
  fetchOrderShipment,
  hasPendingShipmentNotification,
  isActiveShipment,
  readShiprocketWebhook,
  SHIPROCKET_SYNC_INTERVAL,
} from './server/shiprocketSync.ts';
import {
  cacheImageInMemory,
  fetchCouponFromFirestore,
  fetchProductImageBytes,
  fetchUserConsultationsWithIdToken,
  hydratePublicCatalogFromFirestore,
  verifyFirebaseIdToken,
} from './server/firebaseRest.ts';
import {
  ALL_STAFF_PERMISSIONS,
  getDb,
  hashPassword,
  sanitizeStaff,
  sanitizeUser,
  saveDb,
  signToken,
  verifyPassword,
  verifyToken,
  type DatabaseState,
  type StoredStaffUser,
} from './server/store.ts';

dotenv.config({ quiet: true });

const PORT = Number(process.env.PORT) || 3001;
const UPLOAD_DIR = path.resolve(process.cwd(), 'public', 'uploads');

if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

interface AuthedRequest extends Request {
  authUser?: { sub: string; role: 'customer' | 'admin' | 'manager'; iat?: number };
  staffSession?: StaffSessionInfo;
  rawBody?: Buffer;
}

// Lightweight in-memory rate limiter & lockout trackers for sensitive endpoints
const rateBuckets = new Map<string, { count: number; resetAt: number }>();
const loginFailBuckets = new Map<string, { count: number; resetAt: number; lockedUntil: number }>();
const resetFailBuckets = new Map<string, { count: number; resetAt: number }>();
const inFlightOps = new Set<string>();
const MAX_COUPON_CART_QTY = 20;

function pruneExpiredBuckets() {
  const now = Date.now();
  if (rateBuckets.size > 500) {
    for (const [k, v] of rateBuckets) {
      if (v.resetAt < now) rateBuckets.delete(k);
    }
  }
  if (loginFailBuckets.size > 500) {
    for (const [k, v] of loginFailBuckets) {
      if (v.resetAt < now && v.lockedUntil < now) loginFailBuckets.delete(k);
    }
  }
  if (resetFailBuckets.size > 500) {
    for (const [k, v] of resetFailBuckets) {
      if (v.resetAt < now) resetFailBuckets.delete(k);
    }
  }
}

function rateLimit(maxRequests: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    pruneExpiredBuckets();
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const key = `${req.path}:${ip}`;
    const now = Date.now();
    const bucket = rateBuckets.get(key);
    if (!bucket || bucket.resetAt < now) {
      rateBuckets.set(key, { count: 1, resetAt: now + windowMs });
      return next();
    }
    if (bucket.count >= maxRequests) {
      return res.status(429).json({ error: 'Too many requests. Please wait a moment before trying again.' });
    }
    bucket.count += 1;
    return next();
  };
}

const SECURITY_STATE_PATH = path.resolve(process.cwd(), 'data', 'security_state.json');

function loadSecurityState() {
  try {
    if (!fs.existsSync(SECURITY_STATE_PATH)) return;
    const raw = JSON.parse(fs.readFileSync(SECURITY_STATE_PATH, 'utf-8')) as {
      loginFailBuckets?: Array<[string, { count: number; resetAt: number; lockedUntil: number }]>;
    };
    const now = Date.now();
    for (const [k, v] of raw.loginFailBuckets || []) {
      if (v && (v.resetAt > now || v.lockedUntil > now)) {
        loginFailBuckets.set(k, v);
      }
    }
  } catch {
    // ignore corrupt/missing security state file
  }
}
loadSecurityState();

function persistSecurityState() {
  try {
    const dir = path.dirname(SECURITY_STATE_PATH);
    if (!fs.existsSync(dir)) fs.mkdirSync(dir, { recursive: true });
    const now = Date.now();
    const active = Array.from(loginFailBuckets.entries()).filter(
      ([, v]) => v.resetAt > now || v.lockedUntil > now,
    );
    fs.writeFileSync(
      SECURITY_STATE_PATH,
      JSON.stringify({ loginFailBuckets: active.slice(-500) }),
      'utf-8',
    );
  } catch {
    // non-fatal
  }
}

function isLoginLocked(identifierKey: string): boolean {
  const rec = loginFailBuckets.get(identifierKey);
  if (!rec) return false;
  const now = Date.now();
  if (rec.lockedUntil > now) return true;
  if (rec.resetAt < now) {
    loginFailBuckets.delete(identifierKey);
    persistSecurityState();
  }
  return false;
}

function recordFailedLogin(identifierKey: string): { count: number; newlyLocked: boolean } {
  const now = Date.now();
  const prev = loginFailBuckets.get(identifierKey);
  if (!prev || prev.resetAt < now) {
    loginFailBuckets.set(identifierKey, { count: 1, resetAt: now + 15 * 60 * 1000, lockedUntil: 0 });
    persistSecurityState();
    return { count: 1, newlyLocked: false };
  }
  const nextCount = prev.count + 1;
  const wasLocked = prev.lockedUntil > now;
  prev.count = nextCount;
  if (nextCount >= 5) {
    prev.lockedUntil = now + 15 * 60 * 1000;
  }
  persistSecurityState();
  return { count: nextCount, newlyLocked: !wasLocked && nextCount >= 5 };
}

function getProgressiveDelayMs(failCount: number): number {
  if (failCount <= 1) return 200;
  if (failCount === 2) return 500;
  if (failCount === 3) return 1000;
  return 1500;
}

function sleepMs(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function clearLoginFailures(identifierKey: string): void {
  if (loginFailBuckets.delete(identifierKey)) {
    persistSecurityState();
  }
}

function constantTimeEqualStr(a: string, b: string): boolean {
  const bufA = Buffer.from(a, 'utf-8');
  const bufB = Buffer.from(b, 'utf-8');
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function validateImageMagicBytes(
  buf: Buffer,
  expectedExt: 'png' | 'jpg' | 'webp',
): boolean {
  if (buf.length < 12) return false;
  if (expectedExt === 'png') {
    return (
      buf[0] === 0x89 &&
      buf[1] === 0x50 &&
      buf[2] === 0x4e &&
      buf[3] === 0x47 &&
      buf[4] === 0x0d &&
      buf[5] === 0x0a &&
      buf[6] === 0x1a &&
      buf[7] === 0x0a
    );
  }
  if (expectedExt === 'jpg') {
    return buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff;
  }
  if (expectedExt === 'webp') {
    return (
      buf.subarray(0, 4).toString('ascii') === 'RIFF' &&
      buf.subarray(8, 12).toString('ascii') === 'WEBP'
    );
  }
  return false;
}

const CUSTOMER_SESSION_COOKIE = 'atmiya_customer_session';
const STAFF_SESSION_COOKIE = 'atmiya_staff_session';
const ORDER_RECEIPT_COOKIE = 'atmiya_order_receipt';
const CONSULT_RECEIPT_COOKIE = 'atmiya_consult_receipt';
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 7;

function getBearerToken(req: Request): string | null {
  const header = req.headers.authorization;
  if (!header || !header.startsWith('Bearer ')) return null;
  return header.slice(7).trim();
}

function parseCookies(req: Request): Record<string, string> {
  const raw = req.headers.cookie;
  const out: Record<string, string> = {};
  if (!raw) return out;
  for (const part of raw.split(';')) {
    const eq = part.indexOf('=');
    if (eq <= 0) continue;
    const key = part.slice(0, eq).trim();
    const val = part.slice(eq + 1).trim();
    if (!key) continue;
    try {
      out[key] = decodeURIComponent(val);
    } catch {
      out[key] = val;
    }
  }
  return out;
}

function isRequestHttps(req?: Request): boolean {
  if (!req) return true;
  if (req.secure) return true;
  const fwdProto = String(req.headers['x-forwarded-proto'] || '').split(',')[0].trim().toLowerCase();
  return fwdProto === 'https';
}

function setSessionCookie(
  res: Response,
  name: string,
  token: string,
  maxAgeSeconds = SESSION_TTL_SECONDS,
  req?: Request,
) {
  const attrs = isRequestHttps(req)
    ? `Path=/; Max-Age=${maxAgeSeconds}; HttpOnly; Secure; SameSite=None; Partitioned`
    : `Path=/; Max-Age=${maxAgeSeconds}; HttpOnly; SameSite=Lax`;
  res.append('Set-Cookie', `${name}=${encodeURIComponent(token)}; ${attrs}`);
}

function clearSessionCookie(res: Response, name: string, req?: Request) {
  const attrs = isRequestHttps(req)
    ? 'Path=/; Max-Age=0; HttpOnly; Secure; SameSite=None; Partitioned'
    : 'Path=/; Max-Age=0; HttpOnly; SameSite=Lax';
  res.append('Set-Cookie', `${name}=; ${attrs}`);
}

function isCsrfSafe(req: Request): boolean {
  if (typeof req.headers['x-requested-with'] === 'string' && req.headers['x-requested-with'].trim().length > 0) {
    return true;
  }
  const expectedHost = String(req.headers['x-forwarded-host'] || req.headers.host || '')
    .split(',')[0]
    .trim()
    .toLowerCase();
  if (!expectedHost) return false;

  const originOrReferer = req.headers.origin || req.headers.referer;
  if (!originOrReferer || typeof originOrReferer !== 'string') return false;
  try {
    const parsed = new URL(originOrReferer);
    return parsed.host.toLowerCase() === expectedHost;
  } catch {
    return false;
  }
}

function getCustomerPayload(req: Request) {
  const bearer = verifyToken(getBearerToken(req));
  if (bearer && bearer.role === 'customer') {
    return { payload: bearer, viaCookie: false };
  }
  const cookies = parseCookies(req);
  const cookiePayload = verifyToken(cookies[CUSTOMER_SESSION_COOKIE]);
  if (cookiePayload && cookiePayload.role === 'customer') {
    return { payload: cookiePayload, viaCookie: true };
  }
  return { payload: null, viaCookie: false };
}

function getStaffPayload(req: Request) {
  const bearer = verifyToken(getBearerToken(req));
  if (bearer && (bearer.role === 'admin' || bearer.role === 'manager')) {
    return { payload: bearer, viaCookie: false };
  }
  const cookies = parseCookies(req);
  const cookiePayload = verifyToken(cookies[STAFF_SESSION_COOKIE]);
  if (cookiePayload && (cookiePayload.role === 'admin' || cookiePayload.role === 'manager')) {
    return { payload: cookiePayload, viaCookie: true };
  }
  return { payload: null, viaCookie: false };
}

function getAdminIdentifiers(db: DatabaseState): string[] {
  const ids = new Set<string>(['qaah720@gmail.com', 'atmiyaayurveda@gmail.com']);
  const envAdminId = process.env.ADMIN_ID?.trim().toLowerCase();
  if (envAdminId) {
    ids.add(envAdminId);
  }
  if (db.adminId && db.adminId.trim()) {
    ids.add(db.adminId.trim().toLowerCase());
  } else {
    ids.add('admin');
  }
  return Array.from(ids);
}

function getPrimaryAdminLabel(db: DatabaseState): string {
  return db.adminId?.trim() || process.env.ADMIN_ID?.trim() || 'atmiyaayurveda@gmail.com';
}

function verifyAdminPassword(password: string, db: DatabaseState): boolean {
  if (db.adminPasswordHash && verifyPassword(password, db.adminPasswordHash)) {
    return true;
  }
  const envPasscode = process.env.ADMIN_PASSCODE?.trim();
  if (envPasscode) {
    const a = Buffer.from(password);
    const b = Buffer.from(envPasscode);
    return a.length === b.length && crypto.timingSafeEqual(a, b);
  }
  return false;
}

function isTokenIssuedValid(iatSec: number | undefined, updatedAtIso?: string): boolean {
  if (!updatedAtIso) return true;
  const updatedMs = Date.parse(updatedAtIso);
  if (Number.isNaN(updatedMs)) return true;
  if (typeof iatSec !== 'number') return false;
  return iatSec * 1000 >= updatedMs - 2000;
}

function resolveStaffSession(
  payload: { sub: string; role: 'customer' | 'admin' | 'manager'; iat?: number } | null,
  db: DatabaseState,
): StaffSessionInfo | null {
  if (!payload) return null;
  if (payload.role === 'admin') {
    if (!isTokenIssuedValid(payload.iat, db.adminCredentialsUpdatedAt)) return null;
    return {
      role: 'admin',
      identifier: getPrimaryAdminLabel(db),
      name: 'Atmiya Administrator',
      permissions: ALL_STAFF_PERMISSIONS,
    };
  }
  if (payload.role === 'manager') {
    const staff = db.staffUsers.find((s) => s.id === payload.sub && s.active);
    if (!staff) return null;
    if (!isTokenIssuedValid(payload.iat, staff.passwordUpdatedAt)) return null;
    return {
      role: 'manager',
      identifier: staff.username,
      name: staff.name,
      permissions: staff.permissions,
    };
  }
  return null;
}

function requireCustomer(req: AuthedRequest, res: Response, next: NextFunction) {
  const { payload, viaCookie } = getCustomerPayload(req);
  if (!payload || payload.role !== 'customer') {
    return res.status(401).json({ error: 'Please sign in to access your account.' });
  }
  const db = getDb();
  const user = db.users.find((u) => u.id === payload.sub);
  if (!user || !isTokenIssuedValid(payload.iat, user.passwordUpdatedAt)) {
    return res.status(401).json({ error: 'Session expired. Please sign in again.' });
  }
  if (viaCookie && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !isCsrfSafe(req)) {
    return res.status(403).json({ error: 'Cross-site request validation failed.' });
  }
  req.authUser = payload;
  return next();
}

function requireAdmin(req: AuthedRequest, res: Response, next: NextFunction) {
  const { payload, viaCookie } = getStaffPayload(req);
  const staffSession = resolveStaffSession(payload, getDb());
  if (!payload || payload.role !== 'admin' || !staffSession) {
    return res.status(403).json({ error: 'Primary administrator privileges required.' });
  }
  if (viaCookie && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !isCsrfSafe(req)) {
    return res.status(403).json({ error: 'Cross-site request validation failed.' });
  }
  req.authUser = payload;
  req.staffSession = staffSession;
  return next();
}

function requireStaff(requiredPermissions?: StaffPermission[]) {
  return (req: AuthedRequest, res: Response, next: NextFunction) => {
    const { payload, viaCookie } = getStaffPayload(req);
    const session = resolveStaffSession(payload, getDb());
    if (!payload || !session) {
      return res.status(403).json({ error: 'Clinic administration or manager authentication required.' });
    }
    if (viaCookie && ['POST', 'PUT', 'PATCH', 'DELETE'].includes(req.method) && !isCsrfSafe(req)) {
      return res.status(403).json({ error: 'Cross-site request validation failed.' });
    }
    if (
      session.role !== 'admin' &&
      requiredPermissions &&
      requiredPermissions.length > 0 &&
      !requiredPermissions.some((perm) => session.permissions.includes(perm))
    ) {
      return res.status(403).json({ error: 'Your manager role does not have permission for this action.' });
    }
    req.authUser = payload;
    req.staffSession = session;
    return next();
  };
}

function filterValidPermissions(raw: unknown): StaffPermission[] {
  if (!Array.isArray(raw)) return [];
  const allowed = new Set<string>(ALL_STAFF_PERMISSIONS);
  return Array.from(
    new Set(raw.filter((item): item is StaffPermission => typeof item === 'string' && allowed.has(item))),
  );
}

function sanitizeText(val: unknown, maxLen = 500): string {
  if (typeof val !== 'string') return '';
  return val
    .replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, '')
    .trim()
    .slice(0, maxLen);
}

function stripHtmlText(val: unknown, maxLen = 500): string {
  return sanitizeText(val, maxLen).replace(/<[^>]*>/g, '').trim();
}

const DUMMY_PASSWORD_HASH = hashPassword(crypto.randomBytes(24).toString('hex'));

const STRONG_PASSWORD_MSG =
  'Password must be 8–128 characters with at least one uppercase letter, lowercase letter, number, and special character.';

const strongPasswordSchema = z
  .string()
  .min(8, STRONG_PASSWORD_MSG)
  .max(128, 'Password must not exceed 128 characters.')
  .refine(
    (s) => /[A-Z]/.test(s) && /[a-z]/.test(s) && /[0-9]/.test(s) && /[^A-Za-z0-9]/.test(s),
    STRONG_PASSWORD_MSG,
  );

const emailAuthSchema = z
  .string()
  .trim()
  .max(160)
  .toLowerCase()
  .email('Invalid email address.')
  .refine((v) => {
    const domain = v.split('@')[1] || '';
    return domain.includes('.') && !domain.startsWith('.') && !domain.endsWith('.');
  }, 'Invalid email domain.');

const registerAuthSchema = z.object({
  name: z
    .string()
    .transform((v) => stripHtmlText(v, 120))
    .refine((v) => v.length >= 2, 'Name is required (min 2 characters).'),
  email: emailAuthSchema,
  phone: z
    .string()
    .transform((v) => sanitizeText(v, 24))
    .refine((v) => isValidPhone(v), 'Invalid phone number.'),
  gender: z
    .string()
    .transform((v) => sanitizeText(v, 32))
    .refine(
      (v) => ['Female', 'Male', 'Other', 'Prefer not to say'].includes(v),
      'Gender is required.',
    ),
  dob: z
    .string()
    .transform((v) => sanitizeText(v, 24))
    .refine(
      (v) => /^\d{4}-\d{2}-\d{2}$/.test(v) || /^\d{2}[\/\-]\d{2}[\/\-]\d{4}$/.test(v),
      'Date of birth is required (DD/MM/YYYY or YYYY-MM-DD).',
    ),
  password: strongPasswordSchema,
});

const loginAuthSchema = z.object({
  identifier: z
    .string()
    .transform((v) => sanitizeText(v, 160).toLowerCase())
    .refine((v) => v.length >= 1, 'Email or ID is required.'),
  password: z.string().min(1, 'Password is required.').max(128, 'Invalid credentials.'),
});

const resetPasswordAuthSchema = z.object({
  email: z
    .string()
    .optional()
    .transform((v) => sanitizeText(v || '', 160).toLowerCase()),
  token: z
    .string()
    .transform((v) => sanitizeText(v, 120))
    .refine((v) => v.length >= 10, 'Invalid reset token.'),
  newPassword: strongPasswordSchema,
});

const updatePasswordAuthSchema = z.object({
  currentPassword: z.string().max(128).optional().default(''),
  newPassword: strongPasswordSchema,
});

const profileUpdateAuthSchema = z.object({
  name: z
    .string()
    .optional()
    .transform((v) => (v !== undefined ? stripHtmlText(v, 120) : undefined)),
  phone: z
    .string()
    .optional()
    .transform((v) => (v !== undefined ? sanitizeText(v, 24) : undefined)),
});

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
}

function isValidPhone(phone: string): boolean {
  const digits = phone.replace(/\D/g, '');
  return digits.length >= 10 && digits.length <= 15;
}

function getShippingForQty(qty: number, isCod: boolean) {
  if (qty <= 0) return 0;
  if (qty <= 4) return isCod ? 175 : 125;
  if (qty <= 8) return isCod ? 250 : 175;
  if (qty <= 12) return isCod ? 325 : 250;
  return isCod ? 400 : 275;
}

function hasCustomerUsedCoupon(
  db: DatabaseState,
  couponCode: string,
  identity: { userId?: string | null; email?: string | null; phone?: string | null },
): boolean {
  const codeUpper = couponCode.trim().toUpperCase();
  if (!codeUpper) return false;
  const uid = identity.userId ? identity.userId.trim() : '';
  const emailLower = identity.email ? identity.email.trim().toLowerCase() : '';
  const phoneDigits = identity.phone ? identity.phone.replace(/\D/g, '').slice(-10) : '';
  if (!uid && !emailLower && !phoneDigits) return false;

  const matchesIdentity = (recUid?: string | null, recEmail?: string | null, recPhone?: string | null) => {
    if (uid && recUid && recUid === uid) return true;
    if (emailLower && recEmail && recEmail.trim().toLowerCase() === emailLower) return true;
    if (phoneDigits && recPhone && recPhone.replace(/\D/g, '').slice(-10) === phoneDigits) return true;
    return false;
  };

  const usedInOrders = db.orders.some(
    (o) =>
      o.couponCode?.toUpperCase() === codeUpper &&
      o.status !== 'Payment Failed' &&
      o.status !== 'Cancelled' &&
      matchesIdentity(o.userId, o.customer?.email, o.customer?.phone),
  );
  if (usedInOrders) return true;

  return db.enquiries.some(
    (e) =>
      e.couponCode?.toUpperCase() === codeUpper &&
      e.status !== 'Payment Failed' &&
      e.status !== 'Cancelled' &&
      matchesIdentity(e.userId, e.email, e.phone),
  );
}

function computeTotals(
  requestedItems: Array<{ productId: string; quantity: number }>,
  couponCodeInput: string | null,
  paymentMethod: string = 'cod',
  customerIdentity?: { userId?: string | null; email?: string | null; phone?: string | null },
) {
  const db = getDb();
  const snapshots: OrderItemSnapshot[] = [];
  let subtotal = 0;

  for (const reqItem of requestedItems) {
    const qty = Number(reqItem.quantity);
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_COUPON_CART_QTY) {
      return { error: `Invalid item quantity requested (must be a whole number from 1 to ${MAX_COUPON_CART_QTY}).` };
    }
    const product = db.products.find((p) => p.id === reqItem.productId);
    if (!product) {
      return { error: 'One or more selected products could not be found.' };
    }
    if (!product.inStock) {
      return { error: `${product.name} is currently out of stock.` };
    }
    if (product.price === null || typeof product.price !== 'number' || product.price <= 0) {
      return {
        error: `Checkout is disabled for ${product.name} because its verified price has not been added yet.`,
      };
    }
    if (product.stockCount > 0 && qty > product.stockCount) {
      return { error: `Only ${product.stockCount} unit(s) of ${product.name} are currently available.` };
    }
    const lineTotal = Math.round(product.price * qty * 100) / 100;
    subtotal += lineTotal;
    snapshots.push({
      productId: product.id,
      name: product.name,
      packSize: product.packSize,
      unitPrice: product.price,
      quantity: qty,
      lineTotal,
      imageUrl: product.imageUrl || product.galleryUrls?.[0] || null,
    });
  }

  if (snapshots.length === 0) {
    return { error: 'Your shopping bag is empty.' };
  }

  let appliedCoupon: string | null = null;
  let discountAmount = 0;

  if (couponCodeInput && couponCodeInput.trim()) {
    const normalized = couponCodeInput.trim().toUpperCase();
    const coupon = db.coupons.find((c) => c.code.toUpperCase() === normalized && c.active);
    if (!coupon) {
      return { error: 'Coupon code is invalid or no longer active.' };
    }
    if ((coupon.scope || 'checkout') !== 'checkout') {
      return { error: `Coupon ${coupon.code} is only valid for consultation bookings.` };
    }
    if (customerIdentity && hasCustomerUsedCoupon(db, coupon.code, customerIdentity)) {
      return { error: `Coupon ${coupon.code} can only be used once per account.` };
    }
    if (subtotal < coupon.minSubtotal) {
      return { error: `Coupon ${coupon.code} requires a minimum subtotal of ₹${coupon.minSubtotal}.` };
    }
    appliedCoupon = coupon.code;
    discountAmount =
      coupon.type === 'percent'
        ? Math.min(subtotal, Math.round(((subtotal * coupon.value) / 100) * 100) / 100)
        : Math.min(subtotal, coupon.value);
  }

  const netSubtotal = Math.max(0, subtotal - discountAmount);
  const totalQuantity = snapshots.reduce((sum, s) => sum + s.quantity, 0);
  const shippingCharge = calculateShippingForQty(
    totalQuantity,
    paymentMethod === 'cod',
    db.settings.shippingTiers,
  );
  const taxAmount = Math.round(((netSubtotal * db.settings.taxRatePercent) / 100) * 100) / 100;
  const totalAmount = Math.round((netSubtotal + shippingCharge + taxAmount) * 100) / 100;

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

function cleanEnvVar(value?: string): string {
  return (value || '').trim().replace(/^["']|["']$/g, '');
}

function getCashfreeConfig() {
  const appId = cleanEnvVar(process.env.CASHFREE_APP_ID);
  const secretKey = cleanEnvVar(process.env.CASHFREE_SECRET_KEY);
  const webhookSecret = cleanEnvVar(process.env.CASHFREE_WEBHOOK_SECRET) || secretKey;
  const rawEnv = cleanEnvVar(process.env.CASHFREE_ENV).toLowerCase();

  let env: 'production' | 'sandbox' = rawEnv === 'production' ? 'production' : 'sandbox';
  if (!rawEnv && secretKey.startsWith('cfsk_ma_prod_') && !appId.toUpperCase().startsWith('TEST')) {
    env = 'production';
  }

  return { appId, secretKey, webhookSecret, env, rawEnv };
}

function getCashfreeBaseUrl(envOverride?: 'production' | 'sandbox'): string {
  const env = envOverride || getCashfreeConfig().env;
  return env === 'production'
    ? 'https://api.cashfree.com/pg'
    : 'https://sandbox.cashfree.com/pg';
}

function isCashfreeConfigured(): boolean {
  const { appId, secretKey } = getCashfreeConfig();
  return Boolean(appId && secretKey);
}

function csvCell(val: unknown): string {
  const s = String(val ?? '').replace(/"/g, '""');
  // Prevent CSV formula injection
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return `"${safe}"`;
}

function maskIdentifier(val: string): string {
  const s = (val || '').trim();
  if (!s) return '***';
  const at = s.indexOf('@');
  if (at > 1) {
    return `${s.slice(0, 2)}***@${s.slice(at + 1)}`;
  }
  return `${s.slice(0, 2)}***`;
}

function logSecurityEvent(event: string, meta: Record<string, string | number | boolean> = {}) {
  const payload = Object.entries(meta)
    .map(([k, v]) => `${k}=${String(v)}`)
    .join(' ');
  console.info(`[SECURITY] ${new Date().toISOString()} ${event}${payload ? ` ${payload}` : ''}`);
}

function isAllowedOrigin(originCandidate: string, req: Request): boolean {
  try {
    const parsed = new URL(originCandidate);
    const originHost = parsed.host.toLowerCase();
    const envUrl = (process.env.APP_URL || process.env.PUBLIC_URL || '').trim();
    if (envUrl) {
      try {
        if (new URL(envUrl).host.toLowerCase() === originHost) return true;
      } catch {
        // ignore invalid env URL
      }
    }
    if (originHost === 'atmiyaayurveda.com' || originHost === 'www.atmiyaayurveda.com') {
      return parsed.protocol === 'https:';
    }
    const reqHost = String(req.headers['x-forwarded-host'] || req.get('host') || '')
      .split(',')[0]
      .trim()
      .toLowerCase();
    if (reqHost && originHost === reqHost) {
      return true;
    }
    if (
      process.env.NODE_ENV !== 'production' &&
      (parsed.hostname === 'localhost' || parsed.hostname === '127.0.0.1')
    ) {
      return true;
    }
    return false;
  } catch {
    return false;
  }
}

function resolvePublicOrigin(req: Request): string {
  // 1. Configured public URL in hosting environment
  const envUrl = (process.env.APP_URL || process.env.PUBLIC_URL || '').trim().replace(/\/+$/, '');
  if (envUrl && (envUrl.startsWith('https://') || envUrl.startsWith('http://'))) {
    return envUrl;
  }

  // 2. Client origin only if strictly in allowed domain/host allowlist
  const clientOrigin =
    typeof req.body?.clientOrigin === 'string' ? req.body.clientOrigin.trim().replace(/\/+$/, '') : '';
  if (clientOrigin && isAllowedOrigin(clientOrigin, req)) {
    return clientOrigin;
  }

  // 3. Origin header if allowlisted
  const headerOrigin = (req.headers.origin || '').trim().replace(/\/+$/, '');
  if (headerOrigin && isAllowedOrigin(headerOrigin, req)) {
    return headerOrigin;
  }

  // 4. Express / proxy host fallback
  const forwardedProto = (req.headers['x-forwarded-proto'] as string)?.split(',')[0]?.trim();
  const forwardedHost = (req.headers['x-forwarded-host'] as string)?.split(',')[0]?.trim();
  if (forwardedHost) {
    const proto = forwardedProto === 'http' || forwardedProto === 'https' ? forwardedProto : 'https';
    return `${proto}://${forwardedHost}`.replace(/\/+$/, '');
  }

  const host = req.get('host') || `localhost:${PORT}`;
  const proto = req.protocol === 'https' ? 'https' : 'http';
  return `${proto}://${host}`.replace(/\/+$/, '');
}

async function startServer() {
  await Promise.race([
    hydratePublicCatalogFromFirestore(),
    new Promise((resolve) => setTimeout(resolve, 2500)),
  ]);

  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  // Block access to sensitive internal files or directories (including in Vite dev mode)
  app.use((req, res, next) => {
    if (
      /^\/(\.env|\.git|data\/|backups\/|server\/|server\.ts|package\.json|package-lock\.json|tsconfig\.json|firestore\.rules|AUDIT\.md)/i.test(
        req.path,
      )
    ) {
      return res.status(404).end();
    }
    return next();
  });

  // Security headers, explicit CORS allowlist & strict cache isolation for private routes
  app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'SAMEORIGIN');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    if (!req.path.startsWith('/api/') && !req.path.startsWith('/uploads/') && !req.path.startsWith('/db-image/')) {
      res.setHeader(
        'Content-Security-Policy',
        "default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' https://sdk.cashfree.com https://apis.google.com https://www.gstatic.com https://cdnjs.cloudflare.com; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com data:; img-src 'self' data: blob: https:; connect-src 'self' blob: data: https://*.googleapis.com https://*.firebaseio.com https://*.cashfree.com ws: wss:; worker-src 'self' blob:; frame-src 'self' https://*.cashfree.com https://*.firebaseapp.com https://accounts.google.com; frame-ancestors 'self'; object-src 'none'; base-uri 'self'",
      );
    } else if (req.path.startsWith('/api/')) {
      res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
    }
    if (isRequestHttps(req)) {
      res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }

    const origin = typeof req.headers.origin === 'string' ? req.headers.origin.trim() : '';
    if (origin && req.path.startsWith('/api/')) {
      if (isAllowedOrigin(origin, req)) {
        res.setHeader('Access-Control-Allow-Origin', origin);
        res.setHeader('Access-Control-Allow-Credentials', 'true');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization, X-Requested-With, Idempotency-Key');
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
        if (req.method === 'OPTIONS') {
          return res.status(204).end();
        }
      } else if (req.method === 'OPTIONS') {
        return res.status(403).end();
      }
    }

    if (
      req.path.startsWith('/api/account') ||
      req.path.startsWith('/api/admin') ||
      req.path.startsWith('/api/auth') ||
      req.path === '/api/orders/track' ||
      req.path === '/api/payments/verify' ||
      req.path === '/api/consultations/verify'
    ) {
      res.setHeader('Cache-Control', 'no-store, no-cache, must-revalidate, private');
      res.setHeader('Pragma', 'no-cache');
      res.setHeader('Vary', 'Origin, Cookie, Authorization');
    }
    next();
  });

  // Preserve raw body for Cashfree webhook HMAC verification
  // Cap default JSON body at 1 MB; allow 18 MB only on dedicated admin upload/hydrate endpoints
  const jsonParserSmall = express.json({
    limit: '1mb',
    verify: (req, _res, buf) => {
      (req as AuthedRequest).rawBody = buf;
    },
  });
  const jsonParserLarge = express.json({ limit: '18mb' });
  app.use((req, res, next) => {
    if (req.path === '/api/admin/upload' || req.path === '/api/admin/upload-media' || req.path === '/api/admin/hydrate') {
      return jsonParserLarge(req, res, next);
    }
    return jsonParserSmall(req, res, next);
  });

  // 24h Idempotency store for payment/order/consultation creation endpoints
  const idempotencyStore = new Map<string, { status: number; body: unknown; expiresAt: number }>();
  const getIdempotencyKey = (req: Request, scope: string): string | null => {
    const raw =
      typeof req.headers['idempotency-key'] === 'string'
        ? req.headers['idempotency-key']
        : typeof req.body?.idempotencyKey === 'string'
        ? req.body.idempotencyKey
        : '';
    const cleaned = raw.trim().slice(0, 128);
    return cleaned.length >= 8 ? `${scope}:${cleaned}` : null;
  };
  const checkIdempotency = (key: string | null) => {
    if (!key) return null;
    const hit = idempotencyStore.get(key);
    if (!hit) return null;
    if (Date.now() > hit.expiresAt) {
      idempotencyStore.delete(key);
      return null;
    }
    return hit;
  };
  const saveIdempotency = (key: string | null, status: number, body: unknown) => {
    if (!key) return;
    if (idempotencyStore.size > 5000) {
      const oldestKey = idempotencyStore.keys().next().value;
      if (oldestKey) idempotencyStore.delete(oldestKey);
    }
    idempotencyStore.set(key, { status, body, expiresAt: Date.now() + 24 * 60 * 60 * 1000 });
  };

  // Guard against Prototype Pollution keys on all parsed JSON request bodies
  const UNSAFE_OBJ_KEYS = new Set(['__proto__', 'constructor', 'prototype']);
  const stripProtoKeys = (val: unknown, depth = 0): void => {
    if (!val || typeof val !== 'object' || depth > 16) return;
    if (Array.isArray(val)) {
      for (const item of val) stripProtoKeys(item, depth + 1);
      return;
    }
    const rec = val as Record<string, unknown>;
    for (const k of Object.keys(rec)) {
      if (UNSAFE_OBJ_KEYS.has(k)) {
        delete rec[k];
      } else {
        stripProtoKeys(rec[k], depth + 1);
      }
    }
  };
  app.use((req, _res, next) => {
    if (req.body && typeof req.body === 'object') {
      stripProtoKeys(req.body);
    }
    next();
  });

  // Serve safe uploaded assets & Firestore-persisted product images
  app.use('/uploads', (req, res, next) => {
    let decoded = '';
    try {
      decoded = decodeURIComponent(req.path || '');
    } catch {
      return res.status(400).end();
    }
    if (!decoded || decoded === '/') return res.status(404).end();
    if (decoded.includes('..') || decoded.includes('\\') || decoded.includes('\0')) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    const safeName = path.basename(decoded);
    const resolved = path.resolve(UPLOAD_DIR, safeName);
    if (!resolved.startsWith(UPLOAD_DIR + path.sep) || '/' + safeName !== decoded) {
      return res.status(403).json({ error: 'Forbidden' });
    }
    return next();
  });
  app.use(
    '/uploads',
    express.static(UPLOAD_DIR, {
      dotfiles: 'ignore',
      index: false,
      setHeaders: (res) => {
        res.setHeader('X-Content-Type-Options', 'nosniff');
        res.setHeader('Content-Security-Policy', "default-src 'none'; frame-ancestors 'none'");
      },
    }),
  );
  app.get('/db-image/:id', rateLimit(120, 60 * 1000), async (req, res) => {
    const imageId = String(req.params.id || '').trim();
    const img = await fetchProductImageBytes(imageId);
    if (!img) {
      return res.status(404).end();
    }
    res.setHeader('Content-Type', img.mimeType);
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Content-Security-Policy', "default-src 'none'");
    res.setHeader('Cache-Control', 'public, max-age=86400');
    return res.send(img.buffer);
  });

  // ---------- PUBLIC CATALOGUE & CONTENT ----------

  app.get('/api/bootstrap', rateLimit(120, 60 * 1000), (_req, res) => {
    const db = getDb();
    const sortedProducts = [...db.products]
      .filter(isProductVisible)
      .sort((a, b) => a.name.localeCompare(b.name));
    res.json({
      products: sortedProducts.map(publicCatalogueProduct),
      herbs: INITIAL_HERBS,
      doctors: getMergedDoctors(db),
      articles: db.articles,
      settings: publicGallerySettings(db.settings),
      cashfreeConfigured: isCashfreeConfigured(),
      cashfreeEnv: getCashfreeConfig().env,
    });
  });

  app.get('/api/products', rateLimit(120, 60 * 1000), (_req, res) => {
    const db = getDb();
    const sortedProducts = [...db.products]
      .filter(isProductVisible)
      .sort((a, b) => a.name.localeCompare(b.name));
    res.json({ products: sortedProducts.map(publicCatalogueProduct) });
  });

  const CHAT_FALLBACK_REPLY =
    "Sorry, I'm having trouble responding right now. You can message the Atmiya Ayurveda team on WhatsApp at +91 97693 65699: https://wa.me/919769365699";
  const chatRateBuckets = new Map<string, { count: number; resetAt: number }>();

  function buildWebsiteChatContext(
    db: DatabaseState,
    authedUser: ReturnType<typeof getDb>['users'][number] | undefined,
  ): string {
    const productsVisible = db.settings.showProductsOnWebsite !== false;
    const productLines = productsVisible
      ? db.products
          .slice(0, 25)
          .map(
            (p) =>
              `- ${p.name} (${p.category}, ${p.packSize}): ${
                p.price && p.price > 0 ? `₹${p.price.toLocaleString('en-IN')}` : 'Price confirmed on consultation'
              } | ${p.inStock ? 'In stock' : 'Currently out of stock'} — ${publicCatalogueProduct(p).shortDescription}`,
          )
          .join('\n')
      : 'Formulations are currently in Coming Soon mode on the website; visitors can browse or enquire via consultation.';

    const doctorLines = getMergedDoctors(db)
      .map(
        (d) =>
          `- ${d.name} (${d.role}): ${d.qualifications.join(', ')}. Focus: ${d.consultationFocus.join(', ')}.`,
      )
      .join('\n');

    let accountBlock =
      'Visitor account status: NOT SIGNED IN. If they ask about "my orders" or "my appointments", politely tell them to sign in on the Account page (/account) to view their order history and appointments, or use Track an Order on /account. Never guess or share any other person’s orders or appointments.';

    if (authedUser) {
      const cleanEmail = authedUser.email.trim().toLowerCase();
      const cleanPhone10 = authedUser.phone.replace(/\D/g, '').slice(-10);
      const userOrders = db.orders
        .filter((o) => o.userId === authedUser.id || o.customer.email.toLowerCase() === cleanEmail)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 5);
      const userAppointments = db.enquiries
        .filter((e) => {
          if (e.userId && e.userId === authedUser.id) return true;
          if (cleanEmail && e.email.trim().toLowerCase() === cleanEmail) return true;
          if (cleanPhone10.length >= 10 && e.phone.replace(/\D/g, '').slice(-10) === cleanPhone10) return true;
          return false;
        })
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 5);

      const ordersText =
        userOrders.length > 0
          ? userOrders
              .map(
                (o) =>
                  `  * Order ${o.reference}: ${o.status} | Payment: ${o.paymentMethod.toUpperCase()} (${o.paymentStatus}) | Total: ₹${o.totalAmount.toLocaleString('en-IN')} | Items: ${o.items.map((i) => `${i.name} x${i.quantity}`).join(', ')}`,
              )
              .join('\n')
          : '  * No orders found yet.';

      const apptsText =
        userAppointments.length > 0
          ? userAppointments
              .map(
                (a) =>
                  `  * Ref ${a.reference}: ${a.status} | Mode: ${a.consultationMode || 'in-person'} | Date: ${a.preferredDate} ${a.timeSlot || ''} | Doctor: ${a.doctorName || 'Assigned by clinic'}`,
              )
              .join('\n')
          : '  * No appointments found yet.';

      accountBlock = `Signed-in customer: ${authedUser.name} (${authedUser.email})
- Their recent orders:\n${ordersText}
- Their recent appointments:\n${apptsText}`;
    }

    return `\n\n# LIVE WEBSITE DATA (Use for questions about this website, products, doctors, or the signed-in user's own orders/appointments)
Website sections: Home (/), Shop (/shop), Our Philosophy (/philosophy), Consultations (/consultations), Doctors (/doctors), Journal (/journal), Holistic Assessments (/assessments), About Us (/about), Contact (/contact), Account & Order Tracking (/account).
Live Products on Website:
${productLines}

Live Doctors:
${doctorLines}

${accountBlock}
Note: Never share any phone number or email other than +91 97693 65699 (https://wa.me/919769365699) and contact@atmiyaayurveda.com.`;
  }

  function buildOfflineClinicFallbackReply(
    userQuery: string,
    db: DatabaseState,
    authedUser: ReturnType<typeof getDb>['users'][number] | undefined,
  ): string | null {
    const q = userQuery.toLowerCase();

    if (/\b(chest pain|trouble breathing|can't breathe|suicidal|bleeding heavily|emergency)\b/.test(q)) {
      return 'Please seek emergency medical care immediately. Go to the nearest hospital or call your local emergency services right now.';
    }
    if (/\b(my order|my orders|order status|track.*order)\b/.test(q)) {
      if (!authedUser) {
        return 'To view your personal order history, please sign in on the Account page (/account) or use Track an Order there. For help with an order, you can also message our team on WhatsApp at +91 97693 65699: https://wa.me/919769365699';
      }
      const cleanEmail = authedUser.email.trim().toLowerCase();
      const userOrders = db.orders
        .filter((o) => o.userId === authedUser.id || o.customer.email.toLowerCase() === cleanEmail)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 3);
      if (userOrders.length === 0) {
        return `Namaste ${authedUser.name} 🙏 I checked your account (${authedUser.email}), and you don't have any placed orders yet. You can explore our formulations in the Shop (/shop) or message WhatsApp +91 97693 65699: https://wa.me/919769365699`;
      }
      const lines = userOrders.map(
        (o) => `- **${o.reference}**: ${o.status} (₹${o.totalAmount.toLocaleString('en-IN')}, ${o.paymentStatus})`,
      );
      return `Here are your recent orders:\n${lines.join('\n')}\n\nYou can view full details in your Account page (/account) or message WhatsApp +91 97693 65699: https://wa.me/919769365699`;
    }
    if (/\b(my appointment|my appointments|my consultation|my booking)\b/.test(q)) {
      if (!authedUser) {
        return 'To view your booked appointments, please sign in on the Account page (/account) under the Appointments tab. Need help? Message us on WhatsApp at +91 97693 65699: https://wa.me/919769365699';
      }
      const cleanEmail = authedUser.email.trim().toLowerCase();
      const userAppts = db.enquiries
        .filter((e) => e.userId === authedUser.id || e.email.trim().toLowerCase() === cleanEmail)
        .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime())
        .slice(0, 3);
      if (userAppts.length === 0) {
        return `Namaste ${authedUser.name} 🙏 You don't have any consultation bookings on your account yet. You can book online at /consultations or message WhatsApp +91 97693 65699: https://wa.me/919769365699`;
      }
      const lines = userAppts.map(
        (a) => `- **${a.reference}**: ${a.status} (${a.preferredDate}${a.timeSlot ? ` at ${a.timeSlot}` : ''}, ${a.doctorName || 'Atmiya Clinic'})`,
      );
      return `Here are your recent consultations:\n${lines.join('\n')}\n\nFor rescheduling or updates, message WhatsApp +91 97693 65699: https://wa.me/919769365699`;
    }
    if (/\b(fee|fees|price|cost|charge|charges)\b/.test(q) && !/\b(product|medicine|tablet)\b/.test(q)) {
      return 'Our consultation fees are:\n- **In-person consultation with pulse reading (Nadi Pariksha):** ₹1,500\n- **Online first consultation:** ₹1,000\n- **Follow-up consultation (once every three months):** ₹750\n\nFees may change; our team confirms the exact amount when booking on WhatsApp at +91 97693 65699: https://wa.me/919769365699';
    }
    if (/\b(timing|timings|hours|open|schedule)\b/.test(q)) {
      return 'Our clinic hours are **10:00 am to 2:00 pm** and **4:00 pm to 8:00 pm** (exact timings vary by doctor). All consultations are by prior appointment only via WhatsApp at +91 97693 65699: https://wa.me/919769365699';
    }
    if (/\b(doctor|doctors|sahaj|pranita)\b/.test(q)) {
      return 'Atmiya Ayurveda is led by **Dr. Sahaj Shah** (B.A.M.S., M.S. Surgery / Ayurveda) and **Dr. Pranita Shah** (B.A.M.S., M.D. Kayachikitsa, Global Head of Consultations at Jeevan Sanjeevani Herbs Pvt. Ltd., Mumbai), co-founders with 15+ years of clinical experience.\n\nYou can learn more on our Doctors page (/doctors) or book a consultation on WhatsApp at +91 97693 65699: https://wa.me/919769365699';
    }
    if (/\b(product|products|formulation|formulations|shop|buy|catalog)\b/.test(q)) {
      const matched = db.products.filter((p) => q.includes(p.name.toLowerCase()));
      if (matched.length > 0) {
        const p = matched[0];
        return `**${p.name}** (${p.category}, ${p.packSize}): ${publicCatalogueProduct(p).shortDescription}\nPrice: ${p.price ? `₹${p.price.toLocaleString('en-IN')}` : 'Confirmed on consultation'}.\n\nBrowse the Wellness Collection at https://atmiya-ayurveda.netlify.app/ or book a consultation on WhatsApp at +91 97693 65699: https://wa.me/919769365699`;
      }
      const sampleNames = db.products.slice(0, 6).map((p) => p.name).join(', ');
      return `You can browse our Ayurvedic formulations (such as ${sampleNames}) in our Shop (/shop) or our Wellness Collection at https://atmiya-ayurveda.netlify.app/.\n\nProducts are best chosen after a consultation with our doctors. Message us on WhatsApp at +91 97693 65699: https://wa.me/919769365699`;
    }
    if (/\b(about|atmiya ayurveda|website|clinic)\b/.test(q)) {
      return 'Atmiya Ayurveda is a Mumbai-based Ayurvedic clinic led by Dr. Sahaj Shah and Dr. Pranita Shah with 15+ years of experience, offering in-person consultations in Andheri West (Amboli) and Malad West as well as online video consultations globally.\n\nOn this website, you can explore our **Shop** (/shop), **Doctors** (/doctors), **Consultations** (/consultations), **Holistic Assessments** (/assessments), and **Botanical Journal** (/journal). Reach us on WhatsApp at +91 97693 65699: https://wa.me/919769365699';
    }
    return null;
  }

  app.post('/api/chat', async (req: AuthedRequest, res) => {
    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();
    const bucket = chatRateBuckets.get(ip);
    if (!bucket || bucket.resetAt < now) {
      chatRateBuckets.set(ip, { count: 1, resetAt: now + 60 * 1000 });
    } else if (bucket.count >= 20) {
      return res.status(429).json({
        reply:
          "You've sent quite a few messages in a short time. Please wait a moment and try again, or message the Atmiya Ayurveda team on WhatsApp at +91 97693 65699: https://wa.me/919769365699",
      });
    } else {
      bucket.count += 1;
    }

    const rawMessages = Array.isArray(req.body?.messages) ? req.body.messages : null;
    if (!rawMessages || rawMessages.length === 0) {
      return res.status(400).json({ error: 'Please enter a message.' });
    }

    const sanitizedHistory: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
    for (const item of rawMessages) {
      if (!item || typeof item !== 'object') continue;
      const role = (item as { role?: unknown }).role;
      const content = (item as { content?: unknown }).content;
      if (role !== 'user' && role !== 'assistant') continue;
      if (typeof content !== 'string') continue;
      const trimmed = content.trim();
      if (!trimmed) continue;
      sanitizedHistory.push({
        role: role === 'assistant' ? 'model' : 'user',
        parts: [{ text: trimmed.slice(0, 512) }],
      });
    }

    const trimmedHistory = sanitizedHistory.slice(-12);
    const lastMsg = trimmedHistory[trimmedHistory.length - 1];
    if (!lastMsg || lastMsg.role !== 'user') {
      return res.status(400).json({ error: 'Please enter a message.' });
    }

    const db = getDb();
    const { payload: custPayload } = getCustomerPayload(req);
    const authedUser =
      custPayload && custPayload.role === 'customer'
        ? db.users.find(
            (u) => u.id === custPayload.sub && isTokenIssuedValid(custPayload.iat, u.passwordUpdatedAt),
          )
        : undefined;

    const lastUserText = lastMsg.parts[0]?.text || '';
    const apiKey = (process.env.GEMINI_API_KEY || '').trim();
    if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
      console.error('Atmiya chat error: GEMINI_API_KEY is not configured.');
      const offline = buildOfflineClinicFallbackReply(lastUserText, db, authedUser);
      return res.status(200).json({ reply: offline || CHAT_FALLBACK_REPLY });
    }

    const fullSystemInstruction = ATMIYA_SYSTEM_INSTRUCTION + buildWebsiteChatContext(db, authedUser);
    const ai = new GoogleGenAI({ apiKey });
    const modelsToTry = ['gemini-flash-lite-latest', 'gemini-2.5-flash', 'gemini-2.0-flash'];

    for (const modelName of modelsToTry) {
      try {
        const result = await Promise.race([
          ai.models.generateContent({
            model: modelName,
            contents: trimmedHistory,
            config: {
              systemInstruction: fullSystemInstruction,
              temperature: 0.4,
              maxOutputTokens: 1024,
            },
          }),
          new Promise<never>((_, reject) =>
            setTimeout(() => reject(new Error(`Gemini ${modelName} timed out`)), 10000),
          ),
        ]);

        const replyText = typeof result?.text === 'string' ? result.text.trim() : '';
        if (replyText) {
          return res.status(200).json({ reply: replyText });
        }
      } catch (err) {
        const msg = err instanceof Error ? err.message : 'Unknown Gemini error';
        console.error(`Atmiya chat error (${modelName}):`, msg);
      }
    }

    const offline = buildOfflineClinicFallbackReply(lastUserText, db, authedUser);
    return res.status(200).json({ reply: offline || CHAT_FALLBACK_REPLY });
  });

  app.get('/api/coupons/active', rateLimit(120, 60 * 1000), (req, res) => {
    const db = getDb();
    const scopeParam = typeof req.query.scope === 'string' ? req.query.scope.trim().toLowerCase() : '';
    const active = db.coupons.filter((c) => {
      if (!c.active) return false;
      const cScope = c.scope || 'checkout';
      if (scopeParam === 'consultation') return cScope === 'consultation';
      if (scopeParam === 'checkout') return cScope === 'checkout';
      return true;
    });
    return res.json({ coupons: active });
  });

  app.post('/api/coupons/validate', rateLimit(25, 15 * 60 * 1000), async (req: AuthedRequest, res) => {
    const code = sanitizeText(req.body?.code, 40).toUpperCase();
    const subtotal = Number(req.body?.subtotal || 0);
    const scope: 'checkout' | 'consultation' =
      req.body?.scope === 'consultation' ? 'consultation' : 'checkout';
    const emailInput = sanitizeText(req.body?.email, 160);
    const phoneInput = sanitizeText(req.body?.phone, 24);
    if (!code) return res.status(400).json({ error: 'Please enter a coupon code.' });
    const db = getDb();
    let coupon = db.coupons.find((c) => c.code.toUpperCase() === code && c.active);
    if (!coupon) {
      const cloudCoupon = await fetchCouponFromFirestore(code);
      if (cloudCoupon && cloudCoupon.active) {
        db.coupons = db.coupons.filter((c) => c.code.toUpperCase() !== cloudCoupon.code.toUpperCase());
        db.coupons.push(cloudCoupon);
        saveDb(db);
        coupon = cloudCoupon;
      }
    }
    if (!coupon) return res.status(404).json({ error: 'Coupon code not found or inactive.' });
    const couponScope = coupon.scope || 'checkout';
    if (couponScope !== scope) {
      return res.status(400).json({
        error:
          couponScope === 'consultation'
            ? `Coupon ${coupon.code} is only valid for consultation bookings.`
            : `Coupon ${coupon.code} is only valid for store checkout.`,
      });
    }
    const { payload: customerAuth } = getCustomerPayload(req);
    const userId = customerAuth && customerAuth.role === 'customer' ? customerAuth.sub : null;
    const userRecord = userId ? db.users.find((u) => u.id === userId) : undefined;
    if (
      hasCustomerUsedCoupon(db, coupon.code, {
        userId,
        email: emailInput || userRecord?.email || null,
        phone: phoneInput || userRecord?.phone || null,
      })
    ) {
      return res.status(400).json({ error: `Coupon ${coupon.code} can only be used once per account.` });
    }
    if (subtotal < coupon.minSubtotal) {
      return res.status(400).json({ error: `Minimum amount of ₹${coupon.minSubtotal} required.` });
    }
    const discountAmount =
      coupon.type === 'percent'
        ? Math.min(subtotal, Math.round(((subtotal * coupon.value) / 100) * 100) / 100)
        : Math.min(subtotal, coupon.value);
    return res.json({ coupon, discountAmount });
  });

  // ---------- CONSULTATION BOOKING, APPOINTMENT-TIME LOCKS, ADMIN SCHEDULES & CASHFREE ----------

  const ALLOWED_DOCTOR_MAP: Record<'doc-sahaj' | 'doc-pranita', string> = {
    'doc-sahaj': 'Dr. Sahaj S. Shah',
    'doc-pranita': 'Dr. Pranita S. Shah',
  };

  // Pending Cashfree checkout reservation holds for 20 minutes until paid; once confirmed/paid,
  // lockedUntilMs is set to the actual appointment date + time in IST so it stays locked until the appointment passes!
  const PENDING_PAYMENT_HOLD_MS = 20 * 60 * 1000;

  function getIstTodayYmd(): string {
    return new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
  }

  function getAppointmentTimestampMs(dateYmd: string, timeSlot: string): number {
    const dMatch = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dateYmd.trim());
    const tMatch = /^(\d{1,2}):(\d{2})\s*(AM|PM)$/i.exec(timeSlot.trim());
    if (!dMatch || !tMatch) {
      const fallback = Date.parse(`${dateYmd}T23:59:59+05:30`);
      return Number.isNaN(fallback) ? Date.now() + 86400000 : fallback;
    }
    let hour = Number(tMatch[1]);
    const minute = Number(tMatch[2]);
    const mer = tMatch[3].toUpperCase();
    if (mer === 'PM' && hour < 12) hour += 12;
    if (mer === 'AM' && hour === 12) hour = 0;
    const hh = String(hour).padStart(2, '0');
    const mm = String(minute).padStart(2, '0');
    const parsed = Date.parse(`${dateYmd}T${hh}:${mm}:00+05:30`);
    return Number.isNaN(parsed) ? Date.now() + 86400000 : parsed;
  }

  function getDoctorSchedule(db: DatabaseState, doctorId: 'doc-sahaj' | 'doc-pranita'): DoctorScheduleConfig {
    const fromSettings = db.settings.doctorSchedules?.find((s) => s.doctorId === doctorId);
    const fallback = DEFAULT_DOCTOR_SCHEDULES.find((s) => s.doctorId === doctorId) || DEFAULT_DOCTOR_SCHEDULES[0];
    if (!fromSettings) return fallback;
    return {
      doctorId,
      availableDays: Array.isArray(fromSettings.availableDays)
        ? fromSettings.availableDays
        : fallback.availableDays,
      slots:
        Array.isArray(fromSettings.slots) && fromSettings.slots.length > 0
          ? fromSettings.slots
          : [...DEFAULT_TIME_SLOTS],
      blockedDates: Array.isArray(fromSettings.blockedDates) ? fromSettings.blockedDates : [],
      blockedSlots:
        fromSettings.blockedSlots && typeof fromSettings.blockedSlots === 'object'
          ? fromSettings.blockedSlots
          : {},
    };
  }

  function sanitizeDoctorSchedules(raw: unknown, existing?: DoctorScheduleConfig[]): DoctorScheduleConfig[] {
    const base = existing && existing.length > 0 ? existing : DEFAULT_DOCTOR_SCHEDULES;
    if (!Array.isArray(raw)) return base;

    const result: DoctorScheduleConfig[] = [];
    for (const docId of ['doc-sahaj', 'doc-pranita'] as const) {
      const found = raw.find((item) => item && typeof item === 'object' && (item as Record<string, unknown>).doctorId === docId) as
        | Record<string, unknown>
        | undefined;
      const fallback = base.find((b) => b.doctorId === docId) || DEFAULT_DOCTOR_SCHEDULES[0];
      if (!found) {
        result.push(fallback);
        continue;
      }

      const availableDays = Array.isArray(found.availableDays)
        ? Array.from(
            new Set(
              found.availableDays
                .map(Number)
                .filter((d) => Number.isInteger(d) && d >= 0 && d <= 6),
            ),
          ).sort((a, b) => a - b)
        : fallback.availableDays;

      const slots = Array.isArray(found.slots)
        ? Array.from(
            new Set(
              found.slots
                .slice(0, 24)
                .map((s) => sanitizeText(String(s || ''), 20).toUpperCase())
                .filter((s) => /^\d{1,2}:\d{2}\s*(AM|PM)$/.test(s)),
            ),
          )
        : fallback.slots;

      const blockedDates = Array.isArray(found.blockedDates)
        ? Array.from(
            new Set(
              found.blockedDates
                .slice(0, 60)
                .map((d) => sanitizeText(String(d || ''), 16))
                .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d)),
            ),
          ).sort()
        : fallback.blockedDates;

      const blockedSlots: Record<string, string[]> = {};
      if (found.blockedSlots && typeof found.blockedSlots === 'object') {
        const entries = Object.entries(found.blockedSlots as Record<string, unknown>).slice(0, 60);
        for (const [dt, val] of entries) {
          if (!/^\d{4}-\d{2}-\d{2}$/.test(dt) || !Array.isArray(val)) continue;
          const clean = val
            .slice(0, 24)
            .map((s) => sanitizeText(String(s || ''), 20).toUpperCase())
            .filter(Boolean);
          if (clean.length > 0) blockedSlots[dt] = clean;
        }
      }

      result.push({
        doctorId: docId,
        availableDays,
        slots: slots.length > 0 ? slots : [...DEFAULT_TIME_SLOTS],
        blockedDates,
        blockedSlots,
      });
    }
    return result;
  }

  function sanitizeDoctorPhotoUrl(raw: unknown): string | null {
    if (typeof raw !== 'string') return null;
    const trimmed = raw.trim().slice(0, 500);
    if (!trimmed) return null;
    if (
      trimmed.startsWith('/db-image/') ||
      trimmed.startsWith('/uploads/') ||
      trimmed.startsWith('/assets/') ||
      trimmed.startsWith('https://') ||
      trimmed.startsWith('http://')
    ) {
      return trimmed;
    }
    return null;
  }

  function sanitizeDoctorPhotos(
    raw: unknown,
    existing?: Partial<Record<'doc-sahaj' | 'doc-pranita', string | null>>,
  ): Partial<Record<'doc-sahaj' | 'doc-pranita', string | null>> {
    const base: Partial<Record<'doc-sahaj' | 'doc-pranita', string | null>> = {
      'doc-sahaj': sanitizeDoctorPhotoUrl(existing?.['doc-sahaj']),
      'doc-pranita': sanitizeDoctorPhotoUrl(existing?.['doc-pranita']),
    };
    if (!raw || typeof raw !== 'object') return base;
    const rec = raw as Record<string, unknown>;
    if ('doc-sahaj' in rec) {
      base['doc-sahaj'] = rec['doc-sahaj'] === null || rec['doc-sahaj'] === '' ? null : sanitizeDoctorPhotoUrl(rec['doc-sahaj']);
    }
    if ('doc-pranita' in rec) {
      base['doc-pranita'] = rec['doc-pranita'] === null || rec['doc-pranita'] === '' ? null : sanitizeDoctorPhotoUrl(rec['doc-pranita']);
    }
    return base;
  }

  function sanitizeDoctorProfileEntry(
    raw: unknown,
    fallback?: Partial<import('./src/types.ts').DoctorProfileOverride>,
  ): import('./src/types.ts').DoctorProfileOverride {
    const rec = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
    const qualsRaw = Array.isArray(rec.qualifications)
      ? rec.qualifications.map((item) => sanitizeText(item, 140)).filter(Boolean).slice(0, 12)
      : fallback?.qualifications;
    const focusRaw = Array.isArray(rec.consultationFocus)
      ? rec.consultationFocus.map((item) => sanitizeText(item, 180)).filter(Boolean).slice(0, 12)
      : fallback?.consultationFocus;

    const name = sanitizeText(rec.name, 140) || fallback?.name || '';
    const role = sanitizeText(rec.role, 180) || fallback?.role || '';
    const title = sanitizeText(rec.title, 180) || fallback?.title || '';
    const bio = sanitizeText(rec.bio, 2000) || fallback?.bio || '';

    let photoUrl: string | null | undefined = fallback?.photoUrl;
    if ('photoUrl' in rec) {
      photoUrl =
        rec.photoUrl === null || rec.photoUrl === ''
          ? null
          : sanitizeDoctorPhotoUrl(rec.photoUrl);
    }

    return {
      ...(name ? { name } : {}),
      ...(role ? { role } : {}),
      ...(title ? { title } : {}),
      ...(qualsRaw ? { qualifications: qualsRaw } : {}),
      ...(bio ? { bio } : {}),
      ...(focusRaw ? { consultationFocus: focusRaw } : {}),
      ...(photoUrl !== undefined ? { photoUrl } : {}),
    };
  }

  function sanitizeDoctorProfiles(
    raw: unknown,
    existing?: Partial<Record<'doc-sahaj' | 'doc-pranita', import('./src/types.ts').DoctorProfileOverride>>,
  ): Partial<Record<'doc-sahaj' | 'doc-pranita', import('./src/types.ts').DoctorProfileOverride>> | undefined {
    const source = raw && typeof raw === 'object' ? (raw as Record<string, unknown>) : {};
    const result: Partial<Record<'doc-sahaj' | 'doc-pranita', import('./src/types.ts').DoctorProfileOverride>> = {
      ...(existing?.['doc-sahaj'] ? { 'doc-sahaj': existing['doc-sahaj'] } : {}),
      ...(existing?.['doc-pranita'] ? { 'doc-pranita': existing['doc-pranita'] } : {}),
    };
    for (const docId of ['doc-sahaj', 'doc-pranita'] as const) {
      if (docId in source) {
        result[docId] = sanitizeDoctorProfileEntry(source[docId], result[docId]);
      }
    }
    return Object.keys(result).length > 0 ? result : undefined;
  }

  function getMergedDoctors(db: ReturnType<typeof getDb>) {
    const photos = sanitizeDoctorPhotos(db.settings.doctorPhotos);
    const profiles = db.settings.doctorProfiles || {};
    return INITIAL_DOCTORS.map((doc) => {
      const override = profiles[doc.id as 'doc-sahaj' | 'doc-pranita'];
      const resolvedPhoto =
        doc.id in photos
          ? (photos[doc.id as 'doc-sahaj' | 'doc-pranita'] ?? null)
          : override?.photoUrl !== undefined
          ? override.photoUrl
          : doc.photoUrl ?? null;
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
        photoUrl: resolvedPhoto,
      };
    });
  }

  function isCancelledOrFailedStatus(status: string, paymentStatus?: string): boolean {
    return (
      status === 'Cancelled' ||
      status === 'Closed' ||
      status === 'Payment Failed' ||
      paymentStatus === 'failed'
    );
  }

  function pruneExpiredSlotLocks(db: DatabaseState): boolean {
    const now = Date.now();
    const prevLen = db.slotLocks.length;
    db.slotLocks = db.slotLocks.filter((lock) => {
      if (lock.lockedUntilMs <= now) return false;
      const linkedEnq = db.enquiries.find((e) => e.reference === lock.enquiryReference);
      if (linkedEnq && isCancelledOrFailedStatus(linkedEnq.status, linkedEnq.paymentStatus)) {
        return false;
      }
      // If pending payment expired beyond 20 mins, drop lock
      if (linkedEnq && linkedEnq.status === 'Pending Payment') {
        const createdMs = new Date(linkedEnq.createdAt).getTime();
        if (now - createdMs > PENDING_PAYMENT_HOLD_MS) {
          return false;
        }
      }
      return true;
    });
    return db.slotLocks.length !== prevLen;
  }

  function buildSlotLockId(doctorId: string, date: string, timeSlot: string): string {
    const cleanSlot = timeSlot.replace(/[^a-zA-Z0-9]+/g, '-').replace(/^-|-$/g, '');
    return `${doctorId}_${date}_${cleanSlot}`;
  }

  function releaseEnquirySlotLock(db: DatabaseState, enquiry: ConsultationEnquiry): void {
    db.slotLocks = db.slotLocks.filter((l) => {
      if (l.enquiryReference === enquiry.reference) return false;
      if (
        enquiry.doctorId &&
        enquiry.preferredDate &&
        enquiry.timeSlot &&
        l.doctorId === enquiry.doctorId &&
        l.date === enquiry.preferredDate &&
        l.timeSlot === enquiry.timeSlot
      ) {
        return false;
      }
      return true;
    });
  }

  function upsertEnquirySlotLock(db: DatabaseState, enquiry: ConsultationEnquiry): SlotLockRecord | null {
    if (!enquiry.doctorId || !enquiry.preferredDate || !enquiry.timeSlot) return null;
    if (isCancelledOrFailedStatus(enquiry.status, enquiry.paymentStatus)) return null;

    const apptMs = getAppointmentTimestampMs(enquiry.preferredDate, enquiry.timeSlot);
    const lockedUntilMs =
      enquiry.status === 'Pending Payment'
        ? Math.min(apptMs, Date.now() + PENDING_PAYMENT_HOLD_MS)
        : apptMs;
    const lockedUntil = new Date(lockedUntilMs).toISOString();
    const slotLockId = buildSlotLockId(enquiry.doctorId, enquiry.preferredDate, enquiry.timeSlot);

    db.slotLocks = db.slotLocks.filter(
      (l) => l.id !== slotLockId && l.enquiryReference !== enquiry.reference,
    );

    // Only keep live slot lock record when appointment time is in the future (or pending checkout)
    if (lockedUntilMs > Date.now()) {
      const lock: SlotLockRecord = {
        id: slotLockId,
        doctorId: enquiry.doctorId,
        date: enquiry.preferredDate,
        timeSlot: enquiry.timeSlot,
        lockedUntil,
        lockedUntilMs,
        enquiryReference: enquiry.reference,
        createdAt: enquiry.createdAt,
      };
      db.slotLocks.push(lock);
      enquiry.slotLockedUntil = lockedUntil;
      return lock;
    }

    enquiry.slotLockedUntil = lockedUntil;
    return null;
  }

  function hasActiveSlotConflict(
    db: DatabaseState,
    doctorId: 'doc-sahaj' | 'doc-pranita',
    date: string,
    timeSlot: string,
    excludeEnquiryId?: string,
  ): boolean {
    const now = Date.now();
    const matchingLock = db.slotLocks.find(
      (l) =>
        l.doctorId === doctorId &&
        l.date === date &&
        l.timeSlot === timeSlot &&
        l.lockedUntilMs > now,
    );
    if (matchingLock) {
      const linked = db.enquiries.find((e) => e.reference === matchingLock.enquiryReference);
      if (!linked || (linked.id !== excludeEnquiryId && !isCancelledOrFailedStatus(linked.status, linked.paymentStatus))) {
        return true;
      }
    }

    // Also check active non-cancelled, non-closed enquiries for the same doctor, date & timeSlot
    return db.enquiries.some((e) => {
      if (excludeEnquiryId && e.id === excludeEnquiryId) return false;
      if (e.doctorId !== doctorId || e.preferredDate !== date || e.timeSlot !== timeSlot) return false;
      if (isCancelledOrFailedStatus(e.status, e.paymentStatus)) return false;
      if (e.status === 'Pending Payment') {
        const createdMs = new Date(e.createdAt).getTime();
        if (now - createdMs > PENDING_PAYMENT_HOLD_MS) return false;
      }
      return true;
    });
  }

  function isConfirmedPriorConsultation(e: { status: string; paymentStatus?: string }): boolean {
    if (isCancelledOrFailedStatus(e.status, e.paymentStatus)) return false;
    return (
      e.paymentStatus === 'paid' ||
      e.status === 'Confirmed (Slot Booked)' ||
      e.status === 'Scheduled by Clinic' ||
      e.status === 'Completed' ||
      e.status === 'Enquiry Received (Pending Clinic Review)'
    );
  }

  async function resolveConsultationIdentity(
    req: AuthedRequest,
    db: DatabaseState,
    emailInput: string,
    phoneInput: string,
  ): Promise<{
    primaryUserId: string | null;
    userIds: string[];
    emails: string[];
    phones: string[];
    fbUid: string | null;
    fbToken: string | null;
  }> {
    const { payload: customerAuth } = getCustomerPayload(req);
    const customerSub = customerAuth && customerAuth.role === 'customer' ? customerAuth.sub : null;

    let fbUid: string | null = null;
    let fbEmail: string | null = null;
    const rawFbToken = req.headers['x-firebase-id-token'];
    const fbToken = typeof rawFbToken === 'string' && rawFbToken.trim() ? rawFbToken.trim() : null;
    if (fbToken) {
      try {
        const verified = await verifyFirebaseIdToken(fbToken);
        fbUid = verified.uid;
        fbEmail = verified.email;
      } catch {
        // Ignore unverified/expired optional fallback token
      }
    }

    const userIdsSet = new Set<string>();
    const emailsSet = new Set<string>();
    const phonesSet = new Set<string>();

    if (customerSub) userIdsSet.add(customerSub);
    if (fbUid) userIdsSet.add(fbUid);

    const cleanInputEmail = emailInput.trim().toLowerCase();
    const cleanInputPhone10 = phoneInput.replace(/\D/g, '').slice(-10);
    if (cleanInputEmail) emailsSet.add(cleanInputEmail);
    if (fbEmail) emailsSet.add(fbEmail);
    if (cleanInputPhone10.length >= 10) phonesSet.add(cleanInputPhone10);

    const matchedUsers = db.users.filter((u) => {
      if (customerSub && u.id === customerSub) return true;
      if (fbUid && u.id === fbUid) return true;
      if (fbEmail && u.email.toLowerCase() === fbEmail) return true;
      if (cleanInputEmail && u.email.toLowerCase() === cleanInputEmail) return true;
      const uPhone10 = u.phone.replace(/\D/g, '').slice(-10);
      if (cleanInputPhone10.length >= 10 && uPhone10 === cleanInputPhone10) return true;
      return false;
    });

    for (const u of matchedUsers) {
      if (u.id) userIdsSet.add(u.id);
      if (u.email) emailsSet.add(u.email.trim().toLowerCase());
      const uPhone10 = u.phone.replace(/\D/g, '').slice(-10);
      if (uPhone10.length >= 10) phonesSet.add(uPhone10);
    }

    const primaryUserId = customerSub || fbUid || matchedUsers[0]?.id || null;
    return {
      primaryUserId,
      userIds: Array.from(userIdsSet),
      emails: Array.from(emailsSet),
      phones: Array.from(phonesSet),
      fbUid,
      fbToken: fbUid ? fbToken : null,
    };
  }

  function computeConsultationFee(
    db: DatabaseState,
    mode: ConsultationMode,
    email: string,
    phone: string,
    userId: string | string[] | null,
    extraEmails: string[] = [],
    extraPhones: string[] = [],
  ): { feeAmount: number; isFollowUp: boolean; label: string } {
    const userIds = new Set(
      (Array.isArray(userId) ? userId : userId ? [userId] : []).filter(Boolean),
    );
    const emails = new Set(
      [email, ...extraEmails].map((v) => v.trim().toLowerCase()).filter(Boolean),
    );
    const phones = new Set(
      [phone, ...extraPhones]
        .map((v) => v.replace(/\D/g, '').slice(-10))
        .filter((v) => v.length >= 10),
    );

    const hasPriorConsultation = db.enquiries.some((e) => {
      if (!isConfirmedPriorConsultation(e)) {
        return false;
      }
      if (e.userId && userIds.has(e.userId)) return true;
      const eEmail = e.email.trim().toLowerCase();
      if (eEmail && emails.has(eEmail)) return true;
      const ePhone10 = e.phone.replace(/\D/g, '').slice(-10);
      if (ePhone10.length >= 10 && phones.has(ePhone10)) {
        return true;
      }
      return false;
    });

    if (mode === 'in-person') {
      if (hasPriorConsultation) {
        return {
          feeAmount: 500,
          isFollowUp: true,
          label: 'Followup Appointment — In-Person Consultation (Andheri West, Mumbai)',
        };
      }
      return {
        feeAmount: 1500,
        isFollowUp: false,
        label: 'In-Person Consultation (Andheri West, Mumbai)',
      };
    }

    if (hasPriorConsultation) {
      return {
        feeAmount: 350,
        isFollowUp: true,
        label: 'Followup Appointment — Online Video Consultation',
      };
    }

    return {
      feeAmount: 1000,
      isFollowUp: false,
      label: 'Online Video Consultation (First-Time)',
    };
  }

  app.get('/api/consultations/slots', rateLimit(120, 60 * 1000), (req, res) => {
    const doctorId = sanitizeText(req.query.doctorId, 40) as 'doc-sahaj' | 'doc-pranita';
    const date = sanitizeText(req.query.date, 20);
    const adminMode = req.query.adminMode === '1';
    if (!(doctorId in ALLOWED_DOCTOR_MAP) || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
      return res.status(400).json({ error: 'Valid doctorId and date (YYYY-MM-DD) are required.' });
    }

    const minBookableDate = (() => {
      const istMs = Date.now() + 5.5 * 60 * 60 * 1000 + 7 * 24 * 60 * 60 * 1000;
      return new Date(istMs).toISOString().slice(0, 10);
    })();
    if (!adminMode && date < minBookableDate) {
      return res.json({
        doctorId,
        date,
        doctorAvailable: false,
        unavailableReason:
          'Minimum 7 days advance booking is required. For urgent consultations, contact us on WhatsApp (+91 97693 65699) or the Atmiya chatbot.',
        slots: [],
      });
    }

    const db = getDb();
    if (pruneExpiredSlotLocks(db)) {
      saveDb(db);
    }

    const schedule = getDoctorSchedule(db, doctorId);
    const dayOfWeek = new Date(`${date}T12:00:00+05:30`).getDay();
    const isWeekdayEnabled = schedule.availableDays.includes(dayOfWeek);
    const isDateBlocked = schedule.blockedDates.includes(date);
    const doctorAvailable = isWeekdayEnabled && !isDateBlocked;

    if (!doctorAvailable && !adminMode) {
      return res.json({
        doctorId,
        date,
        doctorAvailable: false,
        unavailableReason: isDateBlocked
          ? `${ALLOWED_DOCTOR_MAP[doctorId]} is unavailable on ${date}.`
          : `${ALLOWED_DOCTOR_MAP[doctorId]} does not consult on this day of the week.`,
        slots: [],
      });
    }

    const now = Date.now();
    const blockedForDate = schedule.blockedSlots?.[date] || [];
    const activeSlotList = adminMode
      ? schedule.slots
      : schedule.slots.filter((s) => !blockedForDate.includes(s));

    const slots = activeSlotList.map((time) => {
      const apptMs = getAppointmentTimestampMs(date, time);
      const passed = apptMs <= now;
      const isBooked = hasActiveSlotConflict(db, doctorId, date, time);
      const activeLock = db.slotLocks.find(
        (l) => l.doctorId === doctorId && l.date === date && l.timeSlot === time,
      );
      return {
        time,
        booked: isBooked,
        passed,
        blockedByDoctor: blockedForDate.includes(time),
        lockedUntil: isBooked ? activeLock?.lockedUntil || new Date(apptMs).toISOString() : null,
      };
    });

    return res.json({
      doctorId,
      date,
      doctorAvailable,
      unavailableReason: doctorAvailable ? null : 'Marked unavailable in Doctor Schedule.',
      slots,
    });
  });

  app.get('/api/consultations/fee-check', rateLimit(120, 60 * 1000), async (req: AuthedRequest, res) => {
    const mode = req.query.mode === 'in-person' ? 'in-person' : 'video';
    const email = sanitizeText(req.query.email, 160);
    const phone = sanitizeText(req.query.phone, 24);

    const db = getDb();
    const identity = await resolveConsultationIdentity(req, db, email, phone);
    let pricing = computeConsultationFee(
      db,
      mode,
      email,
      phone,
      identity.userIds,
      identity.emails,
      identity.phones,
    );

    if (!pricing.isFollowUp && identity.fbUid && identity.fbToken) {
      const cloudPrior = await fetchUserConsultationsWithIdToken(identity.fbUid, identity.fbToken);
      if (cloudPrior.some((c) => isConfirmedPriorConsultation(c))) {
        pricing =
          mode === 'in-person'
            ? {
                feeAmount: 500,
                isFollowUp: true,
                label: 'Followup Appointment — In-Person Consultation (Andheri West, Mumbai)',
              }
            : {
                feeAmount: 350,
                isFollowUp: true,
                label: 'Followup Appointment — Online Video Consultation',
              };
      }
    }

    return res.json(pricing);
  });

  app.post('/api/consultations', rateLimit(15, 15 * 60 * 1000), async (req: AuthedRequest, res) => {
    const consultIdempKey = getIdempotencyKey(req, 'consultations');
    const cachedConsult = checkIdempotency(consultIdempKey);
    if (cachedConsult) {
      return res.status(cachedConsult.status).json(cachedConsult.body);
    }
    if (typeof req.body?.website === 'string' && req.body.website.trim().length > 0) {
      return res.status(400).json({ error: 'Unable to process submission.' });
    }
    const fullName = sanitizeText(req.body?.fullName, 120);
    const phone = sanitizeText(req.body?.phone, 24);
    const email = sanitizeText(req.body?.email, 160);
    const city = sanitizeText(req.body?.city, 100);
    const dateOfBirth = sanitizeText(req.body?.dateOfBirth, 20);
    const couponCodeInput =
      typeof req.body?.couponCode === 'string' ? sanitizeText(req.body.couponCode, 40).toUpperCase() : '';
    const consultationMode: ConsultationMode =
      req.body?.consultationMode === 'video' ? 'video' : 'in-person';
    const doctorId = sanitizeText(req.body?.doctorId, 40) as 'doc-sahaj' | 'doc-pranita';
    const preferredDate = sanitizeText(req.body?.preferredDate, 20);
    const timeSlot = sanitizeText(req.body?.timeSlot, 30).toUpperCase();
    const message = sanitizeText(req.body?.message, 1000);
    const consent = Boolean(req.body?.consent);

    if (!fullName || !phone || !email || !city || !dateOfBirth || !preferredDate || !timeSlot || !doctorId) {
      return res.status(400).json({ error: 'Please select consultation mode, doctor, date, time slot, and fill all patient details including Date of Birth.' });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(dateOfBirth) || dateOfBirth > getIstTodayYmd()) {
      return res.status(400).json({ error: 'Please enter a valid Date of Birth.' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    if (!isValidPhone(phone)) {
      return res.status(400).json({ error: 'Please enter a valid phone number.' });
    }
    if (!(doctorId in ALLOWED_DOCTOR_MAP)) {
      return res.status(400).json({ error: 'Please select either Dr. Sahaj S. Shah or Dr. Pranita S. Shah.' });
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(preferredDate)) {
      return res.status(400).json({ error: 'Please select a valid appointment date.' });
    }

    const todayStr = getIstTodayYmd();
    const minBookableDate = (() => {
      const istMs = Date.now() + 5.5 * 60 * 60 * 1000 + 7 * 24 * 60 * 60 * 1000;
      return new Date(istMs).toISOString().slice(0, 10);
    })();
    if (preferredDate < todayStr) {
      return res.status(400).json({
        error: 'Past or backdated dates cannot be booked publicly. Only clinic administrators can record backdated appointments.',
      });
    }
    if (preferredDate < minBookableDate) {
      return res.status(400).json({
        error:
          'Consultations require at least 7 days advance booking. For urgent consultations, please contact us on WhatsApp (+91 97693 65699) or via the Atmiya chatbot.',
      });
    }

    const db = getDb();
    pruneExpiredSlotLocks(db);

    const schedule = getDoctorSchedule(db, doctorId);
    const dayOfWeek = new Date(`${preferredDate}T12:00:00+05:30`).getDay();
    if (!schedule.availableDays.includes(dayOfWeek) || schedule.blockedDates.includes(preferredDate)) {
      return res.status(400).json({
        error: `${ALLOWED_DOCTOR_MAP[doctorId]} is unavailable on ${preferredDate}. Please select another date.`,
      });
    }
    const blockedForDate = schedule.blockedSlots?.[preferredDate] || [];
    if (!schedule.slots.includes(timeSlot) || blockedForDate.includes(timeSlot)) {
      return res.status(400).json({ error: 'Selected time slot is not available in the doctor schedule.' });
    }

    const apptMs = getAppointmentTimestampMs(preferredDate, timeSlot);
    if (apptMs <= Date.now()) {
      return res.status(400).json({ error: 'This time slot has already passed. Please select an upcoming time slot.' });
    }

    if (!consent) {
      return res.status(400).json({ error: 'Please confirm consent before booking your appointment.' });
    }

    if (!isCashfreeConfigured()) {
      return res.status(503).json({
        error:
          'Cashfree payment gateway credentials are not yet configured on the server. Please configure CASHFREE_APP_ID and CASHFREE_SECRET_KEY to auto-generate appointment payments.',
      });
    }

    if (hasActiveSlotConflict(db, doctorId, preferredDate, timeSlot)) {
      return res.status(409).json({
        error: 'Slot Booked — this time slot is already booked until the appointment time. Please select another available slot.',
      });
    }

    const identity = await resolveConsultationIdentity(req, db, email, phone);
    const userId = identity.primaryUserId;

    let pricing = computeConsultationFee(
      db,
      consultationMode,
      email,
      phone,
      identity.userIds,
      identity.emails,
      identity.phones,
    );
    if (!pricing.isFollowUp && identity.fbUid && identity.fbToken) {
      const cloudPrior = await fetchUserConsultationsWithIdToken(identity.fbUid, identity.fbToken);
      if (cloudPrior.some((c) => isConfirmedPriorConsultation(c))) {
        pricing =
          consultationMode === 'in-person'
            ? {
                feeAmount: 500,
                isFollowUp: true,
                label: 'Followup Appointment — In-Person Consultation (Andheri West, Mumbai)',
              }
            : {
                feeAmount: 350,
                isFollowUp: true,
                label: 'Followup Appointment — Online Video Consultation',
              };
      }
    }
    let appliedCoupon: string | null = null;
    let discountAmount = 0;
    let payableFee = pricing.feeAmount;

    const couponLockKey = couponCodeInput
      ? `coupon:${couponCodeInput}:${userId || email.toLowerCase() || phone.replace(/\D/g, '').slice(-10)}`
      : null;
    if (couponLockKey) {
      if (inFlightOps.has(couponLockKey)) {
        return res.status(409).json({ error: 'A booking with this coupon is already in progress.' });
      }
      inFlightOps.add(couponLockKey);
    }

    try {
      if (couponCodeInput) {
        let coupon = db.coupons.find((c) => c.code.toUpperCase() === couponCodeInput && c.active);
        if (!coupon) {
          const cloudCoupon = await fetchCouponFromFirestore(couponCodeInput);
          if (cloudCoupon && cloudCoupon.active) {
            db.coupons = db.coupons.filter((c) => c.code.toUpperCase() !== cloudCoupon.code.toUpperCase());
            db.coupons.push(cloudCoupon);
            saveDb(db);
            coupon = cloudCoupon;
          }
        }
        if (!coupon) {
          return res.status(400).json({ error: 'Coupon code is invalid or no longer active.' });
        }
        if ((coupon.scope || 'checkout') !== 'consultation') {
          return res.status(400).json({
            error: `Coupon ${coupon.code} is only valid for store checkout.`,
          });
        }
        if (hasCustomerUsedCoupon(db, coupon.code, { userId, email, phone })) {
          return res.status(400).json({
            error: `Coupon ${coupon.code} can only be used once per account.`,
          });
        }
        if (pricing.feeAmount < coupon.minSubtotal) {
          return res.status(400).json({
            error: `Coupon ${coupon.code} requires a minimum consultation fee of ₹${coupon.minSubtotal}.`,
          });
        }
        appliedCoupon = coupon.code;
        const rawDiscount =
          coupon.type === 'percent'
            ? Math.round(((pricing.feeAmount * coupon.value) / 100) * 100) / 100
            : coupon.value;
        discountAmount = Math.min(Math.max(0, pricing.feeAmount - 1), rawDiscount);
        payableFee = Math.max(1, Math.round((pricing.feeAmount - discountAmount) * 100) / 100);
      }

      const doctorName = ALLOWED_DOCTOR_MAP[doctorId];
      const reference = `ATMIYA-CON-${Date.now().toString().slice(-6)}-${crypto
        .randomBytes(2)
        .toString('hex')
        .toUpperCase()}`;

      const cfConfig = getCashfreeConfig();
      const appUrl = resolvePublicOrigin(req).replace(/\/$/, '');
      const cleanPhone = phone.replace(/\D/g, '').slice(-10);
      const cfPayload = {
        order_id: reference,
        order_amount: payableFee,
        order_currency: 'INR',
        customer_details: {
          customer_id: userId || `guest_${crypto.randomBytes(4).toString('hex')}`,
          customer_name: fullName,
          customer_email: email,
          customer_phone: cleanPhone,
        },
        order_meta: {
          return_url: `${appUrl}/consultations?booking_ref=${encodeURIComponent(reference)}`,
          notify_url: `${appUrl}/api/cashfree/webhook`,
        },
      };

      const activeEnv = cfConfig.env;
      let cfResp: globalThis.Response;
      try {
        cfResp = await fetch(`${getCashfreeBaseUrl(activeEnv)}/orders`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-version': '2023-08-01',
            'x-client-id': cfConfig.appId,
            'x-client-secret': cfConfig.secretKey,
          },
          body: JSON.stringify(cfPayload),
          signal: AbortSignal.timeout(10000),
        });
      } catch (netErr) {
        return res.status(422).json({
          error: netErr instanceof Error ? `Cashfree gateway unreachable: ${netErr.message}` : 'Unable to connect to Cashfree gateway.',
        });
      }

      const cfData = (await cfResp.json().catch(() => ({}))) as {
        cf_order_id?: string;
        payment_session_id?: string;
        message?: string;
        error?: string;
        description?: string;
      };

      if (!cfResp.ok || !cfData.payment_session_id) {
        const rawMsg =
          cfData.message || cfData.description || cfData.error || `Cashfree API error (HTTP ${cfResp.status})`;
        return res.status(422).json({ error: rawMsg });
      }

      if (appliedCoupon && hasCustomerUsedCoupon(db, appliedCoupon, { userId, email, phone })) {
        return res.status(409).json({
          error: `Coupon ${appliedCoupon} can only be used once per account.`,
        });
      }

      const createdIso = new Date().toISOString();
      const enquiry: ConsultationEnquiry = {
        id: `enq-${crypto.randomUUID()}`,
        reference,
        userId,
        fullName,
        phone,
        email,
        city,
        dateOfBirth,
        consultationType: pricing.label,
        consultationMode,
        isFollowUp: pricing.isFollowUp,
        doctorId,
        doctorName,
        preferredDate,
        timeSlot,
        feeAmount: payableFee,
        originalFeeAmount: pricing.feeAmount,
        couponCode: appliedCoupon,
        discountAmount,
        paymentMethod: 'cashfree',
        paymentStatus: 'pending',
        cashfreeOrderId: cfData.cf_order_id || reference,
        message,
        status: 'Pending Payment',
        createdAt: createdIso,
        updatedAt: createdIso,
      };

      const slotLock = upsertEnquirySlotLock(db, enquiry);
      db.enquiries.unshift(enquiry);
      saveDb(db);

      const receiptToken = signToken({ sub: reference, role: 'customer' }, 7200);
      setSessionCookie(res, CONSULT_RECEIPT_COOKIE, receiptToken, 7200, req);

      const consultResponseBody = {
        enquiry,
        slotLock,
        cashfree: {
          paymentSessionId: cfData.payment_session_id,
          environment: activeEnv,
        },
      };
      saveIdempotency(consultIdempKey, 201, consultResponseBody);
      return res.status(201).json(consultResponseBody);
    } catch (err) {
      return res.status(422).json({
        error: err instanceof Error ? err.message : 'Unable to initiate Cashfree consultation payment.',
      });
    } finally {
      if (couponLockKey) inFlightOps.delete(couponLockKey);
    }
  });

  app.post('/api/preorder-notify', rateLimit(20, 15 * 60 * 1000), (req: AuthedRequest, res) => {
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return res.status(400).json({ error: 'Please enter a valid email address.' });
    }
    return res.status(201).json({ ok: true, email });
  });

  app.post('/api/enquiries', rateLimit(15, 15 * 60 * 1000), async (req: AuthedRequest, res) => {
    if (typeof req.body?.website === 'string' && req.body.website.trim().length > 0) {
      return res.status(400).json({ error: 'Unable to process submission.' });
    }
    const fullName = sanitizeText(req.body?.fullName, 120);
    const phone = sanitizeText(req.body?.phone, 24);
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const city = sanitizeText(req.body?.city, 80);
    const topic = sanitizeText(req.body?.topic, 120) || 'General Wellness Enquiry';
    const message = sanitizeText(req.body?.message, 1500);
    const consent = Boolean(req.body?.consent);

    if (!fullName || !isValidPhone(phone) || !isValidEmail(email) || !message) {
      return res.status(400).json({
        error: 'Please provide valid Full Name, Phone Number, Email Address, and Message.',
      });
    }
    if (!consent) {
      return res.status(400).json({ error: 'Please confirm consent before submitting your enquiry.' });
    }

    const db = getDb();
    const reference = `ATMIYA-ENQ-${Date.now().toString().slice(-6)}-${crypto
      .randomBytes(2)
      .toString('hex')
      .toUpperCase()}`;
    const nowIso = new Date().toISOString();

    const enquiry: ConsultationEnquiry = {
      id: `enq-${crypto.randomUUID()}`,
      reference,
      userId: req.authUser?.sub || null,
      fullName,
      phone,
      email,
      city,
      consultationType: topic,
      preferredDate: getIstTodayYmd(),
      message,
      status: 'Enquiry Received (Pending Clinic Review)',
      createdAt: nowIso,
      updatedAt: nowIso,
    };

    enquiry.notificationDelivery = await dispatchEnquiryNotification(enquiry).catch(
      () => 'not_configured' as const,
    );
    db.enquiries.unshift(enquiry);
    saveDb(db);

    return res.status(201).json({ enquiry });
  });

  app.post('/api/consultations/verify', rateLimit(25, 15 * 60 * 1000), async (req: AuthedRequest, res) => {
    const bookingRef = sanitizeText(req.body?.bookingReference, 80);
    if (!bookingRef) {
      return res.status(400).json({ error: 'Booking reference is required.' });
    }

    const db = getDb();
    const enquiry = db.enquiries.find((e) => e.reference === bookingRef);
    if (!enquiry) {
      return res.status(404).json({ error: 'Consultation booking not found.' });
    }

    const cookies = parseCookies(req);
    const receiptToken = verifyToken(cookies[CONSULT_RECEIPT_COOKIE]);
    const { payload: custAuth } = getCustomerPayload(req);
    const { payload: staffAuth } = getStaffPayload(req);
    const canViewFull = Boolean(
      staffAuth ||
        (custAuth && enquiry.userId && custAuth.sub === enquiry.userId) ||
        (receiptToken && receiptToken.sub === enquiry.reference),
    );
    const formatPublicSafeEnquiry = (item: ConsultationEnquiry) =>
      canViewFull
        ? item
        : {
            id: item.id,
            reference: item.reference,
            consultationType: item.consultationType,
            consultationMode: item.consultationMode,
            doctorId: item.doctorId,
            doctorName: item.doctorName,
            preferredDate: item.preferredDate,
            timeSlot: item.timeSlot,
            feeAmount: item.feeAmount,
            paymentMethod: item.paymentMethod,
            paymentStatus: item.paymentStatus,
            status: item.status,
            createdAt: item.createdAt,
            updatedAt: item.updatedAt,
          };

    if (!enquiry.userId && custAuth) {
      enquiry.userId = custAuth.sub;
      saveDb(db);
    }

    if (enquiry.paymentStatus === 'paid') {
      const existingLock = db.slotLocks.find((l) => l.enquiryReference === enquiry.reference) || null;
      return res.json({ enquiry: formatPublicSafeEnquiry(enquiry), slotLock: canViewFull ? existingLock : null });
    }

    if (!isCashfreeConfigured()) {
      return res.status(503).json({ error: 'Cashfree credentials are not configured on the server.' });
    }

    const settleKey = `settle:${enquiry.reference}`;
    if (inFlightOps.has(settleKey)) {
      return res.status(409).json({ error: 'Payment verification is already in progress.' });
    }
    inFlightOps.add(settleKey);

    try {
      const cfConfig = getCashfreeConfig();
      const cfResp = await fetch(
        `${getCashfreeBaseUrl(cfConfig.env)}/orders/${encodeURIComponent(enquiry.reference)}`,
        {
          method: 'GET',
          headers: {
            'x-api-version': '2023-08-01',
            'x-client-id': cfConfig.appId,
            'x-client-secret': cfConfig.secretKey,
          },
          signal: AbortSignal.timeout(10000),
        },
      );
      const cfData = (await cfResp.json().catch(() => ({}))) as {
        order_status?: string;
        order_amount?: number;
        order_currency?: string;
        message?: string;
      };
      if (!cfResp.ok) {
        return res.status(422).json({
          error: cfData.message || 'Failed to verify consultation payment with Cashfree.',
        });
      }

      const validCurrency = !cfData.order_currency || cfData.order_currency === 'INR';
      const expectedFee = typeof enquiry.feeAmount === 'number' ? enquiry.feeAmount : 1500;
      let activeLock: SlotLockRecord | null = null;

      if (
        cfData.order_status === 'PAID' &&
        Number(cfData.order_amount) === expectedFee &&
        validCurrency
      ) {
        enquiry.paymentStatus = 'paid';
        enquiry.status = 'Confirmed (Slot Booked)';
        enquiry.updatedAt = new Date().toISOString();
        activeLock = upsertEnquirySlotLock(db, enquiry);
        saveDb(db);
        enquiry.notificationDelivery = await dispatchEnquiryNotification(enquiry);
        saveDb(db);
      } else if (
        cfData.order_status === 'EXPIRED' ||
        cfData.order_status === 'TERMINATED' ||
        cfData.order_status === 'FAILED'
      ) {
        enquiry.paymentStatus = 'failed';
        enquiry.status = 'Payment Failed';
        enquiry.updatedAt = new Date().toISOString();
        releaseEnquirySlotLock(db, enquiry);
        saveDb(db);
      }

      return res.json({
        enquiry: formatPublicSafeEnquiry(enquiry),
        slotLock: canViewFull ? activeLock : null,
      });
    } catch {
      return res.status(422).json({ error: 'Error verifying consultation payment status.' });
    } finally {
      inFlightOps.delete(settleKey);
    }
  });

  // ---------- CHECKOUT, ORDERS & CASHFREE ----------

  app.post('/api/orders/create', rateLimit(20, 15 * 60 * 1000), async (req: AuthedRequest, res) => {
    const orderIdempKey = getIdempotencyKey(req, 'orders');
    const cachedOrder = checkIdempotency(orderIdempKey);
    if (cachedOrder) {
      return res.status(cachedOrder.status).json(cachedOrder.body);
    }
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    const couponCode = typeof req.body?.couponCode === 'string' ? req.body.couponCode : null;
    const paymentMethod = req.body?.paymentMethod === 'cashfree' ? 'cashfree' : 'cod';
    const customer = req.body?.customer || {};

    const fullName = sanitizeText(customer.fullName, 120);
    const phone = sanitizeText(customer.phone, 24);
    const email = sanitizeText(customer.email, 160);
    const houseNo = sanitizeText(customer.shippingAddress?.houseNo, 100);
    const street = sanitizeText(customer.shippingAddress?.street, 200);
    const landmark = sanitizeText(customer.shippingAddress?.landmark, 160);
    const pinCode = sanitizeText(customer.shippingAddress?.pinCode, 12);
    const city = sanitizeText(customer.shippingAddress?.city, 100);
    const state = sanitizeText(customer.shippingAddress?.state, 100);
    const country = sanitizeText(customer.shippingAddress?.country || 'India', 80);
    const billingAddressDifferent = Boolean(customer.billingAddressDifferent);
    const billingAddress = sanitizeText(customer.billingAddress, 300);
    const orderNotes = sanitizeText(customer.orderNotes, 500);
    const consent = Boolean(req.body?.consent);

    if (!fullName || !phone || !email || !houseNo || !street || !pinCode || !city || !state || !country) {
      return res.status(400).json({ error: 'Please complete all required delivery address fields.' });
    }
    if (!isValidEmail(email)) {
      return res.status(400).json({ error: 'Please provide a valid email address.' });
    }
    if (!isValidPhone(phone)) {
      return res.status(400).json({ error: 'Please provide a valid 10-digit mobile number.' });
    }
    if (country.toLowerCase() === 'india' && !/^\d{6}$/.test(pinCode)) {
      return res.status(400).json({ error: 'Please enter a valid 6-digit Indian PIN code.' });
    }
    if (!consent) {
      return res.status(400).json({ error: 'Please accept the terms and medical disclaimer to place your order.' });
    }

    const db = getDb();
    if (paymentMethod === 'cod' && !db.settings.codEnabled) {
      return res.status(400).json({ error: 'Cash on Delivery is currently disabled.' });
    }
    if (paymentMethod === 'cashfree' && !isCashfreeConfigured()) {
      return res.status(503).json({
        error:
          'Cashfree payment gateway credentials are not yet configured on the server. Please select Cash on Delivery or configure CASHFREE_APP_ID and CASHFREE_SECRET_KEY.',
      });
    }

    if (couponCode && couponCode.trim()) {
      const normalized = couponCode.trim().toUpperCase();
      const dbSnap = getDb();
      if (!dbSnap.coupons.some((c) => c.code.toUpperCase() === normalized && c.active)) {
        const cloudCoupon = await fetchCouponFromFirestore(normalized);
        if (cloudCoupon && cloudCoupon.active) {
          dbSnap.coupons = dbSnap.coupons.filter(
            (c) => c.code.toUpperCase() !== cloudCoupon.code.toUpperCase(),
          );
          dbSnap.coupons.push(cloudCoupon);
          saveDb(dbSnap);
        }
      }
    }

    const { payload: customerAuth } = getCustomerPayload(req);
    const userId = customerAuth && customerAuth.role === 'customer' ? customerAuth.sub : null;

    const normalizedOrderCoupon = couponCode && couponCode.trim() ? couponCode.trim().toUpperCase() : '';
    const orderCouponLockKey = normalizedOrderCoupon
      ? `coupon:${normalizedOrderCoupon}:${userId || email.toLowerCase() || phone.replace(/\D/g, '').slice(-10)}`
      : null;
    if (orderCouponLockKey) {
      if (inFlightOps.has(orderCouponLockKey)) {
        return res.status(409).json({ error: 'An order with this coupon is already in progress.' });
      }
      inFlightOps.add(orderCouponLockKey);
    }

    try {
      const computed = computeTotals(items, couponCode, paymentMethod, {
        userId,
        email: customer?.email,
        phone: customer?.phone,
      });
      if ('error' in computed) {
        return res.status(400).json({ error: computed.error });
      }

      const reference = `ATMIYA-${Date.now().toString().slice(-6)}-${crypto
        .randomBytes(2)
        .toString('hex')
        .toUpperCase()}`;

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

      const orderReceiptToken = signToken({ sub: reference, role: 'customer' }, 7200);

      if (paymentMethod === 'cashfree') {
        try {
          const cfConfig = getCashfreeConfig();
          const appUrl = resolvePublicOrigin(req).replace(/\/$/, '');
          const cleanPhone = phone.replace(/\D/g, '').slice(-10);
          const cfPayload = {
            order_id: reference,
            order_amount: order.totalAmount,
            order_currency: 'INR',
            customer_details: {
              customer_id: userId || `guest_${crypto.randomBytes(4).toString('hex')}`,
              customer_name: fullName,
              customer_email: email,
              customer_phone: cleanPhone,
            },
            order_meta: {
              return_url: `${appUrl}/order-confirmation?order_ref=${encodeURIComponent(reference)}`,
              notify_url: `${appUrl}/api/cashfree/webhook`,
            },
          };

          const activeEnv = cfConfig.env;
          let cfResp: globalThis.Response;
          try {
            cfResp = await fetch(`${getCashfreeBaseUrl(activeEnv)}/orders`, {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json',
                'x-api-version': '2023-08-01',
                'x-client-id': cfConfig.appId,
                'x-client-secret': cfConfig.secretKey,
              },
              body: JSON.stringify(cfPayload),
              signal: AbortSignal.timeout(10000),
            });
          } catch (netErr) {
            return res.status(422).json({
              error: netErr instanceof Error ? `Cashfree gateway unreachable: ${netErr.message}` : 'Unable to connect to Cashfree gateway.',
            });
          }

          const cfData = (await cfResp.json().catch(() => ({}))) as {
            cf_order_id?: string;
            payment_session_id?: string;
            message?: string;
            error?: string;
            description?: string;
          };

          if (!cfResp.ok || !cfData.payment_session_id) {
            const rawMsg = cfData.message || cfData.description || cfData.error || `Cashfree API error (HTTP ${cfResp.status})`;
            let detailedErr = rawMsg;
            if (/authentication\s*failed/i.test(rawMsg)) {
              const keyHint = cfConfig.secretKey.startsWith('cfsk_ma_prod_')
                ? 'Your secret key looks like a Production key (`cfsk_ma_prod_...`), while server mode is `' + activeEnv + '`. Set `CASHFREE_ENV=production` or enter Sandbox keys.'
                : cfConfig.secretKey.startsWith('cfsk_ma_test_') || cfConfig.appId.toUpperCase().startsWith('TEST')
                ? 'Your keys look like Sandbox keys while server mode is `' + activeEnv + '`, or the key pair is invalid/revoked.'
                : `Check that CASHFREE_APP_ID and CASHFREE_SECRET_KEY match your Cashfree ${activeEnv} API keys without extra spaces.`;
              detailedErr = `Cashfree authentication failed (${activeEnv}): ${keyHint}`;
            }
            return res.status(422).json({
              error: detailedErr,
            });
          }

          if (
            order.couponCode &&
            hasCustomerUsedCoupon(db, order.couponCode, { userId, email, phone })
          ) {
            return res.status(409).json({
              error: `Coupon ${order.couponCode} can only be used once per account.`,
            });
          }

          order.cashfreeOrderId = cfData.cf_order_id || reference;
          db.orders.unshift(order);
          saveDb(db);
          setSessionCookie(res, ORDER_RECEIPT_COOKIE, orderReceiptToken, 7200, req);

          const cfOrderResponse = {
            order,
            cashfree: {
              paymentSessionId: cfData.payment_session_id,
              environment: activeEnv,
            },
          };
          saveIdempotency(orderIdempKey, 201, cfOrderResponse);
          return res.status(201).json(cfOrderResponse);
        } catch (err) {
          return res.status(422).json({
            error: err instanceof Error ? err.message : 'Unable to initiate Cashfree payment. Please try again.',
          });
        }
      }

      // COD order: decrement stock safely if tracked & persist
      for (const snap of order.items) {
        const prod = db.products.find((p) => p.id === snap.productId);
        if (prod && prod.stockCount > 0) {
          prod.stockCount = Math.max(0, prod.stockCount - snap.quantity);
          if (prod.stockCount === 0) prod.inStock = false;
        }
      }

      db.orders.unshift(order);
      saveDb(db);
      order.notificationStatus = await dispatchOrderNotifications(order);
      saveDb(db);
      setSessionCookie(res, ORDER_RECEIPT_COOKIE, orderReceiptToken, 7200, req);

      saveIdempotency(orderIdempKey, 201, { order });
      return res.status(201).json({ order });
    } finally {
      if (orderCouponLockKey) inFlightOps.delete(orderCouponLockKey);
    }
  });

  app.post('/api/payments/verify', rateLimit(25, 15 * 60 * 1000), async (req, res) => {
    const orderRef = sanitizeText(req.body?.orderReference, 80);
    if (!orderRef) return res.status(400).json({ error: 'Order reference is required.' });

    const db = getDb();
    const order = db.orders.find((o) => o.reference === orderRef);
    if (!order) return res.status(404).json({ error: 'Order not found.' });

    const cookies = parseCookies(req);
    const receiptToken = verifyToken(cookies[ORDER_RECEIPT_COOKIE]);
    const { payload: custAuth } = getCustomerPayload(req);
    const { payload: staffAuth } = getStaffPayload(req);
    const canViewFull = Boolean(
      staffAuth ||
        (custAuth && order.userId && custAuth.sub === order.userId) ||
        (receiptToken && receiptToken.sub === order.reference),
    );
    const formatPublicSafeOrder = (o: OrderRecord) =>
      canViewFull
        ? o
        : {
            id: o.id,
            reference: o.reference,
            status: o.status,
            paymentMethod: o.paymentMethod,
            paymentStatus: o.paymentStatus,
            subtotal: o.subtotal,
            discountAmount: o.discountAmount,
            couponCode: o.couponCode,
            shippingCharge: o.shippingCharge,
            taxAmount: o.taxAmount,
            totalAmount: o.totalAmount,
            items: o.items,
            createdAt: o.createdAt,
            updatedAt: o.updatedAt,
          };

    if (order.paymentMethod === 'cod') {
      return res.json({ order: formatPublicSafeOrder(order) });
    }

    // Duplicate payment protection: already verified as paid
    if (order.paymentStatus === 'paid') {
      return res.json({ order: formatPublicSafeOrder(order) });
    }

    if (!isCashfreeConfigured()) {
      return res.status(503).json({ error: 'Cashfree credentials are not configured on the server.' });
    }

    const settleKey = `settle:${order.reference}`;
    if (inFlightOps.has(settleKey)) {
      return res.status(409).json({ error: 'Payment verification is already in progress.' });
    }
    inFlightOps.add(settleKey);

    try {
      const cfConfig = getCashfreeConfig();
      const cfResp = await fetch(`${getCashfreeBaseUrl(cfConfig.env)}/orders/${encodeURIComponent(order.reference)}`, {
        method: 'GET',
        headers: {
          'x-api-version': '2023-08-01',
          'x-client-id': cfConfig.appId,
          'x-client-secret': cfConfig.secretKey,
        },
        signal: AbortSignal.timeout(10000),
      });
      const cfData = (await cfResp.json().catch(() => ({}))) as {
        order_status?: string;
        order_amount?: number;
        order_currency?: string;
        message?: string;
      };
      if (!cfResp.ok) {
        return res.status(422).json({ error: cfData.message || 'Failed to verify payment status with Cashfree.' });
      }

      const validCurrency = !cfData.order_currency || cfData.order_currency === 'INR';
      if (
        cfData.order_status === 'PAID' &&
        Number(cfData.order_amount) === order.totalAmount &&
        validCurrency
      ) {
        order.paymentStatus = 'paid';
        order.status = 'Confirmed';
        order.updatedAt = new Date().toISOString();
        for (const snap of order.items) {
          const prod = db.products.find((p) => p.id === snap.productId);
          if (prod && prod.stockCount > 0) {
            prod.stockCount = Math.max(0, prod.stockCount - snap.quantity);
            if (prod.stockCount === 0) prod.inStock = false;
          }
        }
        saveDb(db);
        order.notificationStatus = await dispatchOrderNotifications(order);
        saveDb(db);
      } else if (cfData.order_status === 'EXPIRED' || cfData.order_status === 'TERMINATED') {
        order.paymentStatus = 'failed';
        order.status = 'Payment Failed';
        order.updatedAt = new Date().toISOString();
        saveDb(db);
      }

      return res.json({ order: formatPublicSafeOrder(order) });
    } catch {
      return res.status(422).json({ error: 'Error verifying payment status.' });
    } finally {
      inFlightOps.delete(settleKey);
    }
  });

  const handleCashfreeWebhook = async (req: AuthedRequest, res: Response) => {
    const cfConfig = getCashfreeConfig();
    const secret = cfConfig.webhookSecret;
    if (!secret) {
      return res.status(503).json({ error: 'Webhook secret not configured.' });
    }
    const signature = req.headers['x-webhook-signature'];
    const timestamp = req.headers['x-webhook-timestamp'];
    if (typeof signature !== 'string' || typeof timestamp !== 'string' || !req.rawBody) {
      return res.status(400).json({ error: 'Missing webhook signature headers.' });
    }

    const numericTs = Number(timestamp);
    if (!Number.isFinite(numericTs)) {
      return res.status(400).json({ error: 'Invalid webhook timestamp.' });
    }
    const tsMs = numericTs > 1e12 ? numericTs : numericTs * 1000;
    if (Math.abs(Date.now() - tsMs) > 15 * 60 * 1000) {
      return res.status(401).json({ error: 'Stale webhook timestamp rejected.' });
    }

    const signedPayload = `${timestamp}${req.rawBody.toString('utf-8')}`;
    const expectedSig = crypto.createHmac('sha256', secret).update(signedPayload).digest('base64');
    const sigBuf = Buffer.from(signature);
    const expBuf = Buffer.from(expectedSig);

    if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
      return res.status(401).json({ error: 'Invalid webhook signature.' });
    }

    const eventType = req.body?.type;
    const orderId = sanitizeText(req.body?.data?.order?.order_id, 100);
    if (!orderId) {
      return res.status(400).json({ error: 'Missing order_id in webhook payload.' });
    }
    const settleKey = `settle:${orderId}`;
    if (inFlightOps.has(settleKey)) {
      return res.status(200).json({ received: true, duplicate: true });
    }
    inFlightOps.add(settleKey);

    try {
    const paymentStatus =
      req.body?.data?.payment?.payment_status ||
      req.body?.data?.order?.order_status;
    const cfPaymentId = req.body?.data?.payment?.cf_payment_id;
    const orderAmount = Number(req.body?.data?.order?.order_amount);
    const orderCurrency = String(req.body?.data?.order?.order_currency || 'INR').toUpperCase();

    const db = getDb();
    const isSuccess =
      eventType === 'PAYMENT_SUCCESS_WEBHOOK' ||
      paymentStatus === 'SUCCESS' ||
      paymentStatus === 'PAID';

    const isFailed =
      eventType === 'PAYMENT_FAILED_WEBHOOK' ||
      eventType === 'PAYMENT_USER_DROPPED_WEBHOOK' ||
      paymentStatus === 'FAILED' ||
      paymentStatus === 'USER_DROPPED' ||
      paymentStatus === 'EXPIRED' ||
      paymentStatus === 'TERMINATED';

    const order = db.orders.find((o) => o.reference === orderId);
    if (!order) {
      // Check if webhook corresponds to a consultation appointment booking (ATMIYA-CON-...)
      const enquiry = db.enquiries.find((e) => e.reference === orderId);
      if (!enquiry) return res.status(200).json({ received: true });

      if (
        enquiry.paymentStatus === 'paid' ||
        (cfPaymentId && enquiry.cashfreePaymentId === String(cfPaymentId))
      ) {
        return res.status(200).json({ received: true, duplicate: true });
      }

      const expectedFee = typeof enquiry.feeAmount === 'number' ? enquiry.feeAmount : 1500;
      if (isSuccess && orderAmount === expectedFee && orderCurrency === 'INR') {
        if (isCashfreeConfigured()) {
          try {
            const verifyResp = await fetch(
              `${getCashfreeBaseUrl(cfConfig.env)}/orders/${encodeURIComponent(enquiry.reference)}`,
              {
                method: 'GET',
                headers: {
                  'x-api-version': '2023-08-01',
                  'x-client-id': cfConfig.appId,
                  'x-client-secret': cfConfig.secretKey,
                },
                signal: AbortSignal.timeout(10000),
              },
            );
            if (verifyResp.ok) {
              const verifyData = (await verifyResp.json().catch(() => ({}))) as {
                order_status?: string;
                order_amount?: number;
                order_currency?: string;
              };
              if (
                verifyData.order_status !== 'PAID' ||
                Number(verifyData.order_amount) !== expectedFee ||
                (verifyData.order_currency && verifyData.order_currency.toUpperCase() !== 'INR')
              ) {
                return res.status(400).json({ error: 'Cashfree consultation verification mismatch.' });
              }
            }
          } catch {
            // Signed HMAC payload already verified
          }
        }

        enquiry.paymentStatus = 'paid';
        enquiry.status = 'Confirmed (Slot Booked)';
        enquiry.cashfreePaymentId = cfPaymentId ? String(cfPaymentId) : undefined;
        enquiry.updatedAt = new Date().toISOString();
        upsertEnquirySlotLock(db, enquiry);
        saveDb(db);
        enquiry.notificationDelivery = await dispatchEnquiryNotification(enquiry);
        saveDb(db);
      } else if (isFailed) {
        enquiry.paymentStatus = 'failed';
        enquiry.status = 'Payment Failed';
        enquiry.updatedAt = new Date().toISOString();
        releaseEnquirySlotLock(db, enquiry);
        saveDb(db);
      }
      return res.status(200).json({ received: true });
    }

    // Idempotent duplicate payment / transaction protection
    if (order.paymentStatus === 'paid' || (cfPaymentId && order.cashfreePaymentId === String(cfPaymentId))) {
      return res.status(200).json({ received: true, duplicate: true });
    }

    if (isSuccess && orderAmount === order.totalAmount && orderCurrency === 'INR') {
      // Server-side Cashfree API double-verification when credentials exist
      if (isCashfreeConfigured()) {
        try {
          const verifyResp = await fetch(
            `${getCashfreeBaseUrl(cfConfig.env)}/orders/${encodeURIComponent(order.reference)}`,
            {
              method: 'GET',
              headers: {
                'x-api-version': '2023-08-01',
                'x-client-id': cfConfig.appId,
                'x-client-secret': cfConfig.secretKey,
              },
              signal: AbortSignal.timeout(10000),
            },
          );
          if (verifyResp.ok) {
            const verifyData = (await verifyResp.json().catch(() => ({}))) as {
              order_status?: string;
              order_amount?: number;
              order_currency?: string;
            };
            if (
              verifyData.order_status !== 'PAID' ||
              Number(verifyData.order_amount) !== order.totalAmount ||
              (verifyData.order_currency && verifyData.order_currency.toUpperCase() !== 'INR')
            ) {
              return res.status(400).json({ error: 'Cashfree server-side order verification mismatch.' });
            }
          }
        } catch {
          // If network hiccup during test dashboard ping, signed webhook payload already verified via HMAC
        }
      }

      order.paymentStatus = 'paid';
      order.status = 'Confirmed';
      order.cashfreePaymentId = cfPaymentId ? String(cfPaymentId) : undefined;
      order.updatedAt = new Date().toISOString();
      for (const snap of order.items) {
        const prod = db.products.find((p) => p.id === snap.productId);
        if (prod && prod.stockCount > 0) {
          prod.stockCount = Math.max(0, prod.stockCount - snap.quantity);
          if (prod.stockCount === 0) prod.inStock = false;
        }
      }
      saveDb(db);
      order.notificationStatus = await dispatchOrderNotifications(order);
      saveDb(db);
    } else if (isFailed) {
      order.paymentStatus = 'failed';
      order.status = 'Payment Failed';
      order.updatedAt = new Date().toISOString();
      saveDb(db);
    }

    return res.status(200).json({ received: true });
    } finally {
      inFlightOps.delete(settleKey);
    }
  };

  app.post('/api/cashfree/webhook', rateLimit(120, 60 * 1000), handleCashfreeWebhook);
  app.post('/api/payments/webhook', rateLimit(120, 60 * 1000), handleCashfreeWebhook);

  app.get('/api/orders/track', rateLimit(15, 15 * 60 * 1000), async (req, res) => {
    const reference = sanitizeText(req.query.reference, 80).toUpperCase();
    const contact = sanitizeText(req.query.contact, 160).toLowerCase();
    if (!reference || !contact) {
      return res.status(400).json({ error: 'Please provide both Order Reference and Email/Phone.' });
    }
    const contactDigits = contact.replace(/\D/g, '');
    const isContactEmail = isValidEmail(contact);
    if (!isContactEmail && contactDigits.length < 10) {
      return res.status(400).json({ error: 'Please enter the full registered email address or 10-digit mobile number.' });
    }
    const contactPhone10 = contactDigits.slice(-10);

    const db = getDb();
    const order = db.orders.find((o) => {
      if (o.reference.toUpperCase() !== reference) return false;
      if (isContactEmail) {
        return o.customer.email.trim().toLowerCase() === contact;
      }
      const orderPhone10 = o.customer.phone.replace(/\D/g, '').slice(-10);
      return orderPhone10.length === 10 && orderPhone10 === contactPhone10;
    });
    if (!order) {
      return res.status(404).json({ error: 'No matching order was found for those details.' });
    }
    const tracking = order.shiprocket?.orderId || order.shiprocket?.awbCode || order.shiprocket?.shipmentId
      ? await fetchShiprocketTracking({
          email: process.env.SHIPROCKET_EMAIL || '',
          password: process.env.SHIPROCKET_PASSWORD || '',
          token: process.env.SHIPROCKET_TOKEN || '',
          proxyUrl: process.env.SHIPROCKET_PROXY_URL || '',
          awbCode: order.shiprocket?.awbCode,
          shipmentId: order.shiprocket?.shipmentId,
          shiprocketOrderId: order.shiprocket?.orderId,
          orderReference: order.reference,
        })
      : null;
    return res.json({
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
  });

  // ---------- CUSTOMER AUTHENTICATION & ACCOUNT ----------

  app.post('/api/auth/register', rateLimit(10, 15 * 60 * 1000), (req, res) => {
    if (typeof req.body?.website === 'string' && req.body.website.trim().length > 0) {
      return res.status(400).json({ error: 'Unable to process submission.' });
    }
    const parsed = registerAuthSchema.safeParse({
      name: req.body?.name,
      email: req.body?.email,
      phone: req.body?.phone,
      gender: req.body?.gender,
      dob: req.body?.dob,
      password: req.body?.password,
    });
    if (!parsed.success) {
      return res.status(400).json({
        error: parsed.error.issues[0]?.message || 'Invalid registration details provided.',
      });
    }
    const { name, email, phone, gender, dob, password } = parsed.data;

    const db = getDb();
    if (
      db.users.some((u) => u.email.toLowerCase() === email) ||
      getAdminIdentifiers(db).includes(email) ||
      db.staffUsers.some((s) => s.username.toLowerCase() === email)
    ) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const normalizedPhone10 = phone.replace(/\D/g, '').slice(-10);
    if (normalizedPhone10.length === 10) {
      const samePhoneCount = db.users.filter(
        (u) => u.phone.replace(/\D/g, '').slice(-10) === normalizedPhone10,
      ).length;
      if (samePhoneCount >= 5) {
        logSecurityEvent('register_phone_limit_reached', {
          phoneLast4: normalizedPhone10.slice(-4),
        });
        return res.status(400).json({
          error: 'Unable to complete registration. Please check your details and try again.',
        });
      }
    }

    const nowIso = new Date().toISOString();
    const user = {
      id: `usr-${crypto.randomUUID()}`,
      name,
      email,
      phone,
      gender,
      dob,
      addresses: [],
      wishlist: [],
      passwordHash: hashPassword(password),
      passwordUpdatedAt: nowIso,
      createdAt: nowIso,
    };
    db.users.push(user);
    saveDb(db);

    const token = signToken({ sub: user.id, role: 'customer' }, SESSION_TTL_SECONDS);
    setSessionCookie(res, CUSTOMER_SESSION_COOKIE, token, SESSION_TTL_SECONDS, req);
    return res.status(201).json({ token, user: sanitizeUser(user) });
  });

  app.post('/api/auth/login', rateLimit(10, 60 * 1000), async (req, res) => {
    const parsedLogin = loginAuthSchema.safeParse({
      identifier: req.body?.identifier || req.body?.email,
      password: req.body?.password,
    });
    if (!parsedLogin.success) {
      return res.status(400).json({ error: 'Please enter a valid email or ID and password.' });
    }
    const { identifier, password } = parsedLogin.data;

    if (isLoginLocked(`login:${identifier}`)) {
      logSecurityEvent('login_locked', { id: maskIdentifier(identifier) });
      return res.status(429).json({
        error: 'Too many attempts, please try again later.',
      });
    }

    const db = getDb();

    // Regular customer login only (admin and staff must use the dedicated admin portal)
    const user = db.users.find((u) => u.email.toLowerCase() === identifier);
    const passwordMatches = verifyPassword(password, user ? user.passwordHash : DUMMY_PASSWORD_HASH);
    if (!user || !passwordMatches) {
      const failResult = recordFailedLogin(`login:${identifier}`);
      logSecurityEvent('login_failed', { id: maskIdentifier(identifier) });
      if (failResult.newlyLocked && user) {
        logSecurityEvent('account_lockout_alert_queued', { userId: user.id });
        void sendAccountLockoutEmail(user.email).catch(() => {});
      }
      await sleepMs(getProgressiveDelayMs(failResult.count));
      return res.status(401).json({ error: 'Incorrect email or password.' });
    }

    clearLoginFailures(`login:${identifier}`);
    const token = signToken({ sub: user.id, role: 'customer' }, SESSION_TTL_SECONDS);
    setSessionCookie(res, CUSTOMER_SESSION_COOKIE, token, SESSION_TTL_SECONDS, req);
    return res.json({ token, role: 'customer', user: sanitizeUser(user) });
  });

  app.post('/api/auth/google', rateLimit(20, 15 * 60 * 1000), async (req, res) => {
    const idToken = typeof req.body?.idToken === 'string' ? req.body.idToken.trim() : '';
    const mode = req.body?.mode === 'admin' ? 'admin' : 'customer';
    if (!idToken) {
      return res.status(400).json({ error: 'Google ID token is required.' });
    }
    try {
      const verified = await verifyFirebaseIdToken(idToken);
      const db = getDb();
      const bootstrapAdmins = ['qaah720@gmail.com', 'atmiyaayurveda@gmail.com'];

      if (mode === 'admin') {
        const allowedAdmins = new Set([...bootstrapAdmins, ...getAdminIdentifiers(db)]);
        if (!allowedAdmins.has(verified.email)) {
          return res.status(403).json({
            error: 'This account is not authorized as an Atmiya Ayurveda administrator.',
          });
        }
        const token = signToken({ sub: 'admin', role: 'admin' }, SESSION_TTL_SECONDS);
        const staffSession: StaffSessionInfo = {
          role: 'admin',
          identifier: verified.email,
          name: verified.name || 'Atmiya Administrator',
          permissions: ALL_STAFF_PERMISSIONS,
        };
        setSessionCookie(res, STAFF_SESSION_COOKIE, token, SESSION_TTL_SECONDS, req);
        return res.json({ token, role: 'admin', staffSession });
      }

      // Customer Google Sign-In
      let user = db.users.find(
        (u) => u.id === verified.uid || u.email.toLowerCase() === verified.email,
      );
      if (!user) {
        const rawPhone = sanitizeText(req.body?.phone, 24);
        user = {
          id: verified.uid,
          name: sanitizeText(verified.name || verified.email.split('@')[0], 120) || 'Valued Customer',
          email: verified.email,
          phone: rawPhone && isValidPhone(rawPhone) ? rawPhone : '',
          addresses: [],
          wishlist: [],
          passwordHash: hashPassword(crypto.randomBytes(24).toString('hex')),
          createdAt: new Date().toISOString(),
        };
        db.users.push(user);
        saveDb(db);
      }
      const token = signToken({ sub: user.id, role: 'customer' }, SESSION_TTL_SECONDS);
      setSessionCookie(res, CUSTOMER_SESSION_COOKIE, token, SESSION_TTL_SECONDS, req);
      return res.json({ token, role: 'customer', user: sanitizeUser(user) });
    } catch (err) {
      return res.status(401).json({
        error: err instanceof Error ? err.message : 'Google authentication verification failed.',
      });
    }
  });

  app.get('/api/auth/session', (req, res) => {
    const db = getDb();
    const { payload: custPayload } = getCustomerPayload(req);
    const customerRecord = custPayload
      ? db.users.find((u) => u.id === custPayload.sub && isTokenIssuedValid(custPayload.iat, u.passwordUpdatedAt))
      : undefined;

    const { payload: staffPayload } = getStaffPayload(req);
    const staffSession = resolveStaffSession(staffPayload, db);

    return res.json({
      customer: customerRecord ? sanitizeUser(customerRecord) : null,
      staffSession,
    });
  });

  app.post('/api/auth/logout', (req, res) => {
    if (!isCsrfSafe(req)) {
      return res.status(403).json({ error: 'Cross-site request validation failed.' });
    }
    const scope = req.body?.scope === 'customer' || req.body?.scope === 'staff' ? req.body.scope : 'all';
    if (scope === 'customer' || scope === 'all') {
      clearSessionCookie(res, CUSTOMER_SESSION_COOKIE, req);
    }
    if (scope === 'staff' || scope === 'all') {
      clearSessionCookie(res, STAFF_SESSION_COOKIE, req);
    }
    return res.json({ ok: true });
  });

  app.post('/api/auth/request-reset', rateLimit(5, 15 * 60 * 1000), async (req, res) => {
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const db = getDb();
    const adminIds = getAdminIdentifiers(db);
    const isAdmin = adminIds.includes(email);
    const user = db.users.find((u) => u.email.toLowerCase() === email);
    const staff = db.staffUsers.find((s) => s.active && s.username.toLowerCase() === email);

    if (user || staff || isAdmin) {
      const resetToken = crypto.randomBytes(32).toString('hex');
      const resetExpiresAt = Date.now() + 30 * 60 * 1000;
      if (user) {
        user.resetToken = resetToken;
        user.resetExpiresAt = resetExpiresAt;
      }
      if (staff) {
        staff.resetToken = resetToken;
        staff.resetExpiresAt = resetExpiresAt;
      }
      if (isAdmin) {
        db.adminResetToken = resetToken;
        db.adminResetExpiresAt = resetExpiresAt;
      }
      saveDb(db);

      const origin = resolvePublicOrigin(req);
      await sendPasswordResetEmail(email, resetToken, origin).catch((err) => {
        console.error('Password reset email sending error:', err);
        return { ok: false, error: err instanceof Error ? err.message : 'Email failed' };
      });
    }

    return res.json({
      ok: true,
      message:
        'If an account exists for that email, a secure password reset link has been sent to your email address. Please check your inbox and spam folder.',
    });
  });

  app.post('/api/auth/reset-password', rateLimit(5, 15 * 60 * 1000), (req, res) => {
    const parsedReset = resetPasswordAuthSchema.safeParse({
      email: req.body?.email,
      token: req.body?.token,
      newPassword: req.body?.newPassword,
    });
    if (!parsedReset.success) {
      return res.status(400).json({
        error: parsedReset.error.issues[0]?.message || 'Valid reset token and strong new password are required.',
      });
    }
    const { email, token, newPassword } = parsedReset.data;

    const db = getDb();
    const now = Date.now();
    const nowIso = new Date(now).toISOString();
    const adminIds = getAdminIdentifiers(db);
    const isAdminEmail = email ? adminIds.includes(email) : true;
    const user = email
      ? db.users.find((u) => u.email.toLowerCase() === email)
      : db.users.find((u) => Boolean(u.resetToken && constantTimeEqualStr(u.resetToken, token)));
    const staff = email
      ? db.staffUsers.find((s) => s.active && s.username.toLowerCase() === email)
      : db.staffUsers.find((s) => Boolean(s.active && s.resetToken && constantTimeEqualStr(s.resetToken, token)));

    const isAdminValid = Boolean(
      isAdminEmail &&
        db.adminResetToken &&
        constantTimeEqualStr(db.adminResetToken, token) &&
        db.adminResetExpiresAt &&
        db.adminResetExpiresAt >= now,
    );
    const isManagerValid = Boolean(
      staff &&
        staff.resetToken &&
        constantTimeEqualStr(staff.resetToken, token) &&
        staff.resetExpiresAt &&
        staff.resetExpiresAt >= now,
    );
    const isUserValid = Boolean(
      user &&
        user.resetToken &&
        constantTimeEqualStr(user.resetToken, token) &&
        user.resetExpiresAt &&
        user.resetExpiresAt >= now,
    );

    if (!isAdminValid && !isManagerValid && !isUserValid) {
      const failKey = email || (req.ip || 'unknown');
      const prevFail = resetFailBuckets.get(failKey);
      const count = prevFail && prevFail.resetAt > now ? prevFail.count + 1 : 1;
      resetFailBuckets.set(failKey, { count, resetAt: now + 30 * 60 * 1000 });
      if (count >= 5) {
        if (user?.resetToken) {
          user.resetToken = undefined;
          user.resetExpiresAt = undefined;
        }
        if (staff?.resetToken) {
          staff.resetToken = undefined;
          staff.resetExpiresAt = undefined;
        }
        if (isAdminEmail && db.adminResetToken) {
          db.adminResetToken = undefined;
          db.adminResetExpiresAt = undefined;
        }
        saveDb(db);
      }
      return res.status(400).json({
        error: 'Password reset link is invalid or has expired. Please request a new reset email.',
      });
    }

    if (email) {
      clearLoginFailures(`login:${email}`);
      resetFailBuckets.delete(email);
    }

    if (isAdminValid) {
      db.adminPasswordHash = hashPassword(newPassword);
      db.adminCredentialsUpdatedAt = nowIso;
      db.adminResetToken = undefined;
      db.adminResetExpiresAt = undefined;
    }

    if (isManagerValid && staff) {
      staff.passwordHash = hashPassword(newPassword);
      staff.passwordUpdatedAt = nowIso;
      staff.updatedAt = nowIso;
      staff.resetToken = undefined;
      staff.resetExpiresAt = undefined;
    }

    if (isUserValid && user) {
      user.passwordHash = hashPassword(newPassword);
      user.passwordUpdatedAt = nowIso;
      user.resetToken = undefined;
      user.resetExpiresAt = undefined;
    }

    saveDb(db);

    if (isAdminValid) {
      const staffToken = signToken({ sub: 'admin', role: 'admin' }, SESSION_TTL_SECONDS);
      const staffSession: StaffSessionInfo = {
        role: 'admin',
        identifier: getPrimaryAdminLabel(db),
        name: 'Atmiya Administrator',
        permissions: ALL_STAFF_PERMISSIONS,
      };
      setSessionCookie(res, STAFF_SESSION_COOKIE, staffToken, SESSION_TTL_SECONDS, req);
      return res.json({
        ok: true,
        token: staffToken,
        role: 'admin',
        staffSession,
        message: 'Admin password successfully updated! You are now signed in.',
      });
    }

    if (isManagerValid && staff) {
      const staffToken = signToken({ sub: staff.id, role: 'manager' }, SESSION_TTL_SECONDS);
      const staffSession: StaffSessionInfo = {
        role: 'manager',
        identifier: staff.username,
        name: staff.name,
        permissions: staff.permissions,
      };
      setSessionCookie(res, STAFF_SESSION_COOKIE, staffToken, SESSION_TTL_SECONDS, req);
      return res.json({
        ok: true,
        token: staffToken,
        role: 'manager',
        staffSession,
        message: 'Manager password successfully updated! You are now signed in.',
      });
    }

    if (isUserValid && user) {
      const tokenVal = signToken({ sub: user.id, role: 'customer' }, SESSION_TTL_SECONDS);
      setSessionCookie(res, CUSTOMER_SESSION_COOKIE, tokenVal, SESSION_TTL_SECONDS, req);
      return res.json({
        ok: true,
        token: tokenVal,
        role: 'customer',
        user: sanitizeUser(user),
        message: 'Password successfully updated! You are now signed in.',
      });
    }

    return res.json({
      ok: true,
      message: 'Password successfully updated. You can now sign in with your new password.',
    });
  });

  app.put('/api/account/password', requireCustomer, (req: AuthedRequest, res) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.authUser?.sub);
    if (!user) return res.status(404).json({ error: 'Account not found.' });

    const parsedPw = updatePasswordAuthSchema.safeParse({
      currentPassword: typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '',
      newPassword: req.body?.newPassword,
    });
    if (!parsedPw.success) {
      return res.status(400).json({
        error: parsedPw.error.issues[0]?.message || 'Please provide a strong new password.',
      });
    }
    const { currentPassword, newPassword } = parsedPw.data;

    const isGoogleOnlyAccount = !user.id.startsWith('usr-') && !user.passwordUpdatedAt;
    if (currentPassword) {
      if (!verifyPassword(currentPassword, user.passwordHash)) {
        return res.status(401).json({ error: 'Current password is incorrect.' });
      }
    } else if (!isGoogleOnlyAccount) {
      return res.status(400).json({ error: 'Please enter your current password to set a new password.' });
    }

    user.passwordHash = hashPassword(newPassword);
    user.passwordUpdatedAt = new Date().toISOString();
    user.resetToken = undefined;
    user.resetExpiresAt = undefined;
    saveDb(db);

    const rotatedToken = signToken({ sub: user.id, role: 'customer' }, SESSION_TTL_SECONDS);
    setSessionCookie(res, CUSTOMER_SESSION_COOKIE, rotatedToken, SESSION_TTL_SECONDS, req);
    logSecurityEvent('customer_password_updated', { userId: user.id });

    return res.json({
      ok: true,
      token: rotatedToken,
      user: sanitizeUser(user),
      message: 'Account password updated successfully.',
    });
  });

  app.get('/api/account/me', requireCustomer, (req: AuthedRequest, res) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.authUser?.sub);
    if (!user) return res.status(404).json({ error: 'Account not found.' });
    const cleanEmail = user.email.trim().toLowerCase();
    const cleanPhone10 = user.phone.replace(/\D/g, '').slice(-10);
    const orders = db.orders.filter(
      (o) => o.userId === user.id || o.customer.email.toLowerCase() === cleanEmail,
    );
    const enquiries = db.enquiries
      .filter((e) => {
        if (e.userId && e.userId === user.id) return true;
        if (cleanEmail && e.email.trim().toLowerCase() === cleanEmail) return true;
        if (cleanPhone10.length >= 10 && e.phone.replace(/\D/g, '').slice(-10) === cleanPhone10) {
          return true;
        }
        return false;
      })
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    const assessmentResults = (db.assessmentResults || [])
      .filter(
        (r) =>
          (r.userId && r.userId === user.id) ||
          (cleanEmail && r.userEmail && r.userEmail.trim().toLowerCase() === cleanEmail),
      )
      .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    return res.json({ user: sanitizeUser(user), orders, enquiries, assessmentResults });
  });

  const assessmentResultSchema = z.object({
    assessmentId: z.string().trim().min(1).max(60),
    assessmentTitle: z.string().trim().min(1).max(160),
    scoringMode: z.enum(['ayurvedic', 'inverse', 'direct_with_reverse']),
    summaryText: z.string().trim().min(1).max(600),
    participant: z.object({
      name: z.string().trim().max(120).optional(),
      dob: z.string().trim().max(40).optional(),
      age: z.string().trim().max(40).optional(),
      gender: z.string().trim().max(40).optional(),
      location: z.string().trim().max(120).optional(),
      contact: z.string().trim().max(120).optional(),
      allergies: z.string().trim().max(240).optional(),
      notes: z.string().trim().max(800).optional(),
    }),
    standardScores: z
      .array(
        z.object({
          sectionId: z.string().max(60),
          title: z.string().max(120),
          score: z.number().min(0).max(100),
          answered: z.number().int().min(0).max(500),
          total: z.number().int().min(0).max(500),
          label: z.string().max(80),
        }),
      )
      .optional(),
    ayurvedicReport: z
      .object({
        prakritiType: z.string().max(80),
        vataPct: z.number().min(0).max(100),
        pittaPct: z.number().min(0).max(100),
        kaphaPct: z.number().min(0).max(100),
        agniType: z.string().max(80),
        ojasPresent: z.number().int().min(0).max(100),
        ojasTotal: z.number().int().min(0).max(100),
        ojasStatus: z.string().max(160),
        saraRows: z
          .array(
            z.object({
              group: z.string().max(80),
              present: z.number().int().min(0).max(100),
              total: z.number().int().min(0).max(100),
              pct: z.number().min(0).max(100),
              grade: z.string().max(80),
            }),
          )
          .max(20),
      })
      .optional(),
  });

  app.post('/api/assessments/results', rateLimit(25, 15 * 60 * 1000), requireCustomer, (req: AuthedRequest, res) => {
    const parsed = assessmentResultSchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({ error: 'Invalid assessment result payload.' });
    }
    const db = getDb();
    const authedUser = db.users.find((u) => u.id === req.authUser?.sub);
    if (!authedUser) {
      return res.status(401).json({ error: 'Please sign in to save assessment results.' });
    }

    const data = parsed.data;
    const participantName = sanitizeText(data.participant.name || '', 120);
    const resolvedUserName = authedUser?.name || participantName || 'Guest Participant';

    const record: SavedAssessmentResult = {
      id: `asmt-${crypto.randomUUID()}`,
      userId: authedUser ? authedUser.id : null,
      userName: resolvedUserName,
      userEmail: authedUser ? authedUser.email : undefined,
      assessmentId: sanitizeText(data.assessmentId, 60),
      assessmentTitle: sanitizeText(data.assessmentTitle, 160),
      scoringMode: data.scoringMode,
      participant: {
        name: participantName || resolvedUserName,
        dob: data.participant.dob ? sanitizeText(data.participant.dob, 40) : undefined,
        age: data.participant.age ? sanitizeText(data.participant.age, 40) : undefined,
        gender: data.participant.gender ? sanitizeText(data.participant.gender, 40) : undefined,
        location: data.participant.location ? sanitizeText(data.participant.location, 120) : undefined,
        contact: data.participant.contact ? sanitizeText(data.participant.contact, 120) : undefined,
        allergies: data.participant.allergies ? sanitizeText(data.participant.allergies, 240) : undefined,
        notes: data.participant.notes ? sanitizeText(data.participant.notes, 800) : undefined,
      },
      summaryText: sanitizeText(data.summaryText, 600),
      standardScores: data.standardScores?.map((s) => ({
        sectionId: sanitizeText(s.sectionId, 60),
        title: sanitizeText(s.title, 120),
        score: Math.round(s.score),
        answered: s.answered,
        total: s.total,
        label: sanitizeText(s.label, 80),
      })),
      ayurvedicReport: data.ayurvedicReport
        ? {
            prakritiType: sanitizeText(data.ayurvedicReport.prakritiType, 80),
            vataPct: Math.round(data.ayurvedicReport.vataPct),
            pittaPct: Math.round(data.ayurvedicReport.pittaPct),
            kaphaPct: Math.round(data.ayurvedicReport.kaphaPct),
            agniType: sanitizeText(data.ayurvedicReport.agniType, 80),
            ojasPresent: data.ayurvedicReport.ojasPresent,
            ojasTotal: data.ayurvedicReport.ojasTotal,
            ojasStatus: sanitizeText(data.ayurvedicReport.ojasStatus, 160),
            saraRows: data.ayurvedicReport.saraRows.map((sr) => ({
              group: sanitizeText(sr.group, 80),
              present: sr.present,
              total: sr.total,
              pct: Math.round(sr.pct),
              grade: sanitizeText(sr.grade, 80),
            })),
          }
        : undefined,
      createdAt: new Date().toISOString(),
    };

    db.assessmentResults = [record, ...(db.assessmentResults || [])];
    saveDb(db);
    return res.status(201).json({ result: record, savedToAccount: Boolean(authedUser) });
  });

  app.put('/api/account/profile', requireCustomer, (req: AuthedRequest, res) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.authUser?.sub);
    if (!user) return res.status(404).json({ error: 'Account not found.' });

    const parsedProfile = profileUpdateAuthSchema.safeParse({
      name: req.body?.name,
      phone: req.body?.phone,
    });
    if (!parsedProfile.success) {
      return res.status(400).json({ error: 'Invalid profile details provided.' });
    }
    const { name, phone } = parsedProfile.data;
    if (name) user.name = name;
    if (phone && isValidPhone(phone)) user.phone = phone;
    saveDb(db);
    return res.json({ user: sanitizeUser(user) });
  });

  app.post('/api/account/addresses', requireCustomer, (req: AuthedRequest, res) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.authUser?.sub);
    if (!user) return res.status(404).json({ error: 'Account not found.' });

    const makePrimary = Boolean(req.body?.isPrimary) || user.addresses.length === 0;
    const addr: SavedAddress = {
      id: `addr-${crypto.randomUUID()}`,
      label: sanitizeText(req.body?.label || 'Home', 40),
      fullName: sanitizeText(req.body?.fullName, 120),
      phone: sanitizeText(req.body?.phone, 24),
      houseNo: sanitizeText(req.body?.houseNo, 100),
      street: sanitizeText(req.body?.street, 200),
      landmark: sanitizeText(req.body?.landmark, 160),
      pinCode: sanitizeText(req.body?.pinCode, 12),
      city: sanitizeText(req.body?.city, 100),
      state: sanitizeText(req.body?.state, 100),
      country: sanitizeText(req.body?.country || 'India', 80),
      isPrimary: makePrimary,
    };
    if (!addr.fullName || !addr.houseNo || !addr.street || !addr.pinCode || !addr.city || !addr.state) {
      return res.status(400).json({ error: 'Please complete all required address fields.' });
    }
    if (makePrimary) {
      user.addresses = [addr, ...user.addresses.map((a) => ({ ...a, isPrimary: false }))];
    } else {
      user.addresses.push(addr);
    }
    saveDb(db);
    return res.status(201).json({ user: sanitizeUser(user) });
  });

  app.put('/api/account/addresses/:id/primary', requireCustomer, (req: AuthedRequest, res) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.authUser?.sub);
    if (!user) return res.status(404).json({ error: 'Account not found.' });
    if (!user.addresses.some((a) => a.id === req.params.id)) {
      return res.status(404).json({ error: 'Address not found.' });
    }
    user.addresses = user.addresses
      .map((a) => ({ ...a, isPrimary: a.id === req.params.id }))
      .sort((a, b) => (a.isPrimary ? -1 : b.isPrimary ? 1 : 0));
    saveDb(db);
    return res.json({ user: sanitizeUser(user) });
  });

  app.delete('/api/account/addresses/:id', requireCustomer, (req: AuthedRequest, res) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.authUser?.sub);
    if (!user) return res.status(404).json({ error: 'Account not found.' });
    user.addresses = user.addresses.filter((a) => a.id !== req.params.id);
    if (user.addresses.length > 0 && !user.addresses.some((a) => a.isPrimary)) {
      user.addresses[0] = { ...user.addresses[0], isPrimary: true };
    }
    saveDb(db);
    return res.json({ user: sanitizeUser(user) });
  });

  app.put('/api/account/wishlist', requireCustomer, (req: AuthedRequest, res) => {
    const db = getDb();
    const user = db.users.find((u) => u.id === req.authUser?.sub);
    if (!user) return res.status(404).json({ error: 'Account not found.' });
    const ids = Array.isArray(req.body?.wishlist)
      ? req.body.wishlist.filter((id: unknown) => typeof id === 'string')
      : [];
    user.wishlist = Array.from(new Set(ids));
    saveDb(db);
    return res.json({ user: sanitizeUser(user) });
  });

  app.delete('/api/account', requireCustomer, (req: AuthedRequest, res) => {
    const db = getDb();
    const userIdx = db.users.findIndex((u) => u.id === req.authUser?.sub);
    if (userIdx < 0) return res.status(404).json({ error: 'Account not found.' });
    const user = db.users[userIdx];

    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const confirmText = sanitizeText(req.body?.confirmText, 24).toUpperCase();
    const passwordMatches = password.length > 0 && verifyPassword(password, user.passwordHash);
    if (!passwordMatches && confirmText !== 'DELETE') {
      return res.status(400).json({
        error: 'Please enter your current password or type DELETE to confirm account deletion.',
      });
    }

    const userEmail = user.email.trim().toLowerCase();
    for (const order of db.orders) {
      if (order.userId === user.id || order.customer.email.toLowerCase() === userEmail) {
        order.userId = null;
        order.customer.fullName = 'Deleted Account';
        order.customer.email = 'deleted@redacted.invalid';
        order.customer.phone = '0000000000';
        order.customer.shippingAddress = {
          houseNo: 'Redacted',
          street: 'Redacted',
          landmark: '',
          city: 'Redacted',
          state: 'Redacted',
          pinCode: '000000',
          country: 'Redacted',
        };
        if (order.customer.billingAddress) order.customer.billingAddress = 'Redacted';
        if (order.customer.orderNotes) order.customer.orderNotes = '';
      }
    }
    for (const enq of db.enquiries) {
      if (enq.userId === user.id || enq.email.toLowerCase() === userEmail) {
        enq.userId = null;
        enq.fullName = 'Deleted Account';
        enq.email = 'deleted@redacted.invalid';
        enq.phone = '0000000000';
        enq.city = 'Redacted';
        enq.message = 'Redacted upon account deletion';
        enq.dateOfBirth = undefined;
      }
    }

    db.users.splice(userIdx, 1);
    saveDb(db);
    logSecurityEvent('customer_account_deleted', { userId: user.id });
    clearSessionCookie(res, CUSTOMER_SESSION_COOKIE, req);
    return res.json({ ok: true, message: 'Your account and personal data have been removed.' });
  });

  // ---------- ADMIN AUTHENTICATION & MANAGEMENT ----------

  app.get('/api/admin/status', (req: AuthedRequest, res) => {
    const db = getDb();
    const envPasscodeSet = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
    const claimed = envPasscodeSet || Boolean(db.adminPasswordHash);
    const { payload } = getStaffPayload(req);
    const staffSession = resolveStaffSession(payload, db);
    res.json({
      requiresSetup: !claimed,
      authenticated: Boolean(staffSession),
      staffSession,
      adminIdConfigured: Boolean(db.adminId),
    });
  });

  app.post('/api/admin/bootstrap', rateLimit(5, 15 * 60 * 1000), (req, res) => {
    const db = getDb();
    const envPasscodeSet = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim().length > 0);
    if (envPasscodeSet || db.adminPasswordHash) {
      return res.status(409).json({ error: 'Administrator credentials are already configured.' });
    }
    const adminId = sanitizeText(req.body?.adminId, 120).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (password.length < 8 || password.length > 128) {
      return res.status(400).json({ error: 'Administrator password must be between 8 and 128 characters.' });
    }
    if (adminId && (adminId.length < 3 || /\s/.test(adminId))) {
      return res.status(400).json({ error: 'Admin ID must be at least 3 characters without spaces.' });
    }
    db.adminId = adminId || null;
    db.adminPasswordHash = hashPassword(password);
    db.adminCredentialsUpdatedAt = new Date().toISOString();
    saveDb(db);
    const token = signToken({ sub: 'admin', role: 'admin' }, SESSION_TTL_SECONDS);
    const staffSession: StaffSessionInfo = {
      role: 'admin',
      identifier: getPrimaryAdminLabel(db),
      name: 'Atmiya Administrator',
      permissions: ALL_STAFF_PERMISSIONS,
    };
    setSessionCookie(res, STAFF_SESSION_COOKIE, token, SESSION_TTL_SECONDS, req);
    return res.status(201).json({ token, staffSession });
  });

  app.post('/api/admin/login', rateLimit(10, 15 * 60 * 1000), (req, res) => {
    const db = getDb();
    const identifier = sanitizeText(req.body?.identifier || req.body?.email, 160).toLowerCase();
    const password =
      typeof req.body?.password === 'string'
        ? req.body.password
        : typeof req.body?.passcode === 'string'
        ? req.body.passcode
        : '';

    if (!password || password.length > 128) {
      return res.status(400).json({ error: 'Please enter a valid password (max 128 characters).' });
    }
    const adminAttemptKey = `admin-login:${identifier || 'primary-admin'}`;
    if (isLoginLocked(adminAttemptKey)) {
      return res.status(429).json({
        error: 'Too many failed administrator login attempts. Please wait 15 minutes or use password recovery.',
      });
    }

    // If identifier provided, validate matching Admin ID or Manager ID
    if (identifier) {
      if (getAdminIdentifiers(db).includes(identifier) && verifyAdminPassword(password, db)) {
        clearLoginFailures(adminAttemptKey);
        const token = signToken({ sub: 'admin', role: 'admin' }, SESSION_TTL_SECONDS);
        const staffSession: StaffSessionInfo = {
          role: 'admin',
          identifier: getPrimaryAdminLabel(db),
          name: 'Atmiya Administrator',
          permissions: ALL_STAFF_PERMISSIONS,
        };
        setSessionCookie(res, STAFF_SESSION_COOKIE, token, SESSION_TTL_SECONDS, req);
        return res.json({ token, staffSession });
      }

      const staff = db.staffUsers.find((s) => s.username.toLowerCase() === identifier);
      if (staff && staff.active && verifyPassword(password, staff.passwordHash)) {
        clearLoginFailures(adminAttemptKey);
        const token = signToken({ sub: staff.id, role: 'manager' }, SESSION_TTL_SECONDS);
        const staffSession: StaffSessionInfo = {
          role: 'manager',
          identifier: staff.username,
          name: staff.name,
          permissions: staff.permissions,
        };
        setSessionCookie(res, STAFF_SESSION_COOKIE, token, SESSION_TTL_SECONDS, req);
        return res.json({ token, staffSession });
      }

      recordFailedLogin(adminAttemptKey);
      return res.status(401).json({ error: 'Invalid Admin / Manager ID or password.' });
    }

    // Legacy passcode-only fallback for existing Admin passcode
    if (!process.env.ADMIN_PASSCODE?.trim() && !db.adminPasswordHash) {
      return res.status(409).json({ error: 'Administrator credentials have not been claimed yet.' });
    }
    if (!verifyAdminPassword(password, db)) {
      recordFailedLogin(adminAttemptKey);
      return res.status(401).json({ error: 'Invalid administrator credentials.' });
    }
    clearLoginFailures(adminAttemptKey);
    const token = signToken({ sub: 'admin', role: 'admin' }, SESSION_TTL_SECONDS);
    const staffSession: StaffSessionInfo = {
      role: 'admin',
      identifier: getPrimaryAdminLabel(db),
      name: 'Atmiya Administrator',
      permissions: ALL_STAFF_PERMISSIONS,
    };
    setSessionCookie(res, STAFF_SESSION_COOKIE, token, SESSION_TTL_SECONDS, req);
    return res.json({ token, staffSession });
  });

  app.get('/api/admin/dashboard', requireStaff(), (req: AuthedRequest, res) => {
    const db = getDb();
    const session = req.staffSession!;
    const isAdmin = session.role === 'admin';
    const canViewOrders = isAdmin || session.permissions.includes('orders:view') || session.permissions.includes('orders:status');
    const canViewEnquiries = isAdmin || session.permissions.includes('enquiries:manage');
    const canManageJournal = isAdmin || session.permissions.includes('journal:manage');

    const paidOrConfirmedOrders = db.orders.filter(
      (o) => o.status !== 'Cancelled' && o.status !== 'Payment Failed',
    );
    const totalRevenue = paidOrConfirmedOrders.reduce((sum, o) => sum + o.totalAmount, 0);

    res.json({
      staffSession: session,
      adminId: isAdmin ? db.adminId : null,
      envPasscodeActive: isAdmin ? Boolean(process.env.ADMIN_PASSCODE?.trim()) : false,
      managers: isAdmin ? db.staffUsers.map(sanitizeStaff) : [],
      products: [...db.products].sort((a, b) => a.name.localeCompare(b.name)),
      orders: canViewOrders ? db.orders : [],
      enquiries: canViewEnquiries ? db.enquiries : [],
      assessmentResults:
        isAdmin || canViewEnquiries
          ? [...(db.assessmentResults || [])].sort(
              (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
            )
          : [],
      customers: canViewOrders ? db.users.map(sanitizeUser) : [],
      coupons: isAdmin ? db.coupons : [],
      articles: canManageJournal ? db.articles : [],
      settings: isAdmin ? db.settings : null,
      emailConfig: isAdmin ? getEmailConfigStatus() : null,
      summary: {
        totalOrders: canViewOrders ? db.orders.length : 0,
        activeOrders: canViewOrders ? paidOrConfirmedOrders.length : 0,
        totalRevenue: isAdmin ? totalRevenue : 0,
        totalEnquiries: canViewEnquiries ? db.enquiries.length : 0,
        totalCustomers: canViewOrders ? db.users.length : 0,
      },
    });
  });

  app.get('/api/admin/customers', requireStaff(['orders:view']), (_req: AuthedRequest, res) => {
    const db = getDb();
    const customers = db.users.map((u) => {
      const safe = sanitizeUser(u);
      const userOrders = db.orders.filter(
        (o) => o.userId === u.id || o.customer.email.toLowerCase() === u.email.toLowerCase(),
      );
      const userEnquiries = db.enquiries.filter(
        (e) =>
          e.email.toLowerCase() === u.email.toLowerCase() ||
          (u.phone && e.phone && e.phone.replace(/\D/g, '') === u.phone.replace(/\D/g, '')),
      );
      const totalSpent = userOrders
        .filter((o) => o.status !== 'Cancelled' && o.status !== 'Payment Failed')
        .reduce((sum, o) => sum + o.totalAmount, 0);
      return {
        ...safe,
        ordersCount: userOrders.length,
        totalSpent,
        enquiriesCount: userEnquiries.length,
      };
    });
    return res.json({ customers });
  });

  app.get('/api/admin/customers/export.csv', requireStaff(['orders:view', 'orders:status']), (_req, res) => {
    try {
      const db = getDb();
      const headers = [
        'Customer ID',
        'Name',
        'Gender',
        'DOB',
        'Phone',
        'Email / Gmail',
        'Address',
        'City',
        'State',
        'Pincode',
        'Account Type',
        'Total Orders',
        'Total Spent (INR)',
        'Created At',
      ];

      const seenKeys = new Set<string>();
      const rows: string[][] = [];

      for (const u of db.users || []) {
        const cleanEmail = (u.email || '').trim().toLowerCase();
        const cleanPhone10 = (u.phone || '').replace(/\D/g, '').slice(-10);
        if (cleanEmail) seenKeys.add(`e:${cleanEmail}`);
        if (cleanPhone10.length >= 10) seenKeys.add(`p:${cleanPhone10}`);

        const userOrders = (db.orders || [])
          .filter(
            (o) =>
              o.userId === u.id ||
              (cleanEmail && (o.customer?.email || '').trim().toLowerCase() === cleanEmail) ||
              (cleanPhone10.length >= 10 &&
                (o.customer?.phone || '').replace(/\D/g, '').slice(-10) === cleanPhone10),
          )
          .sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());

        const primaryAddr = (Array.isArray(u.addresses) ? u.addresses[0] : undefined) || userOrders[0]?.customer?.shippingAddress;
        const formattedAddr = primaryAddr
          ? [primaryAddr.houseNo, primaryAddr.street, primaryAddr.landmark].filter(Boolean).join(', ')
          : '';
        const totalSpent = userOrders
          .filter((o) => o.status !== 'Cancelled' && o.status !== 'Payment Failed')
          .reduce((sum, o) => sum + (o.totalAmount || 0), 0);

        rows.push([
          csvCell(u.id),
          csvCell(u.name || ''),
          csvCell(u.gender || ''),
          csvCell(u.dob || ''),
          csvCell(u.phone || ''),
          csvCell(u.email || ''),
          csvCell(formattedAddr),
          csvCell(primaryAddr?.city || ''),
          csvCell(primaryAddr?.state || ''),
          csvCell(primaryAddr?.pinCode || ''),
          csvCell('Registered'),
          csvCell(userOrders.length),
          csvCell(totalSpent),
          csvCell(u.createdAt || ''),
        ]);
      }

      // Include guest checkout customers not tied to a registered user
      const guestMap = new Map<
        string,
        {
          name: string;
          phone: string;
          email: string;
          address: string;
          city: string;
          state: string;
          pinCode: string;
          orders: number;
          spent: number;
          createdAt: string;
        }
      >();
      for (const o of db.orders || []) {
        const cleanEmail = (o.customer?.email || '').trim().toLowerCase();
        const cleanPhone10 = (o.customer?.phone || '').replace(/\D/g, '').slice(-10);
        if (
          (cleanEmail && seenKeys.has(`e:${cleanEmail}`)) ||
          (cleanPhone10.length >= 10 && seenKeys.has(`p:${cleanPhone10}`))
        ) {
          continue;
        }
        const key = cleanEmail || cleanPhone10 || o.id;
        const existing = guestMap.get(key);
        const ship = o.customer?.shippingAddress;
        const addrStr = ship ? [ship.houseNo, ship.street, ship.landmark].filter(Boolean).join(', ') : '';
        const paidAmt = o.status !== 'Cancelled' && o.status !== 'Payment Failed' ? o.totalAmount || 0 : 0;
        if (!existing) {
          guestMap.set(key, {
            name: o.customer?.fullName || '',
            phone: o.customer?.phone || '',
            email: o.customer?.email || '',
            address: addrStr,
            city: ship?.city || '',
            state: ship?.state || '',
            pinCode: ship?.pinCode || '',
            orders: 1,
            spent: paidAmt,
            createdAt: o.createdAt || '',
          });
        } else {
          existing.orders += 1;
          existing.spent += paidAmt;
        }
      }

      for (const [key, g] of guestMap.entries()) {
        rows.push([
          csvCell(`guest-${key}`),
          csvCell(g.name),
          csvCell(''),
          csvCell(''),
          csvCell(g.phone),
          csvCell(g.email),
          csvCell(g.address),
          csvCell(g.city),
          csvCell(g.state),
          csvCell(g.pinCode),
          csvCell('Guest'),
          csvCell(g.orders),
          csvCell(g.spent),
          csvCell(g.createdAt),
        ]);
      }

      const csv = [headers.map(csvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
      res.setHeader('Content-Type', 'text/csv; charset=utf-8');
      res.setHeader('Content-Disposition', 'attachment; filename="atmiya-ayurveda-customers.csv"');
      return res.send(csv);
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to export customers CSV.',
      });
    }
  });

  app.get('/api/admin/customers/:id', requireStaff(['orders:view']), (req: AuthedRequest, res) => {
    const db = getDb();
    const customer = db.users.find((u) => u.id === req.params.id);
    if (!customer) {
      return res.status(404).json({ error: 'Customer not found.' });
    }
    const safe = sanitizeUser(customer);
    const userOrders = db.orders.filter(
      (o) => o.userId === customer.id || o.customer.email.toLowerCase() === customer.email.toLowerCase(),
    );
    const userEnquiries = db.enquiries.filter(
      (e) =>
        e.email.toLowerCase() === customer.email.toLowerCase() ||
        (customer.phone && e.phone && e.phone.replace(/\D/g, '') === customer.phone.replace(/\D/g, '')),
    );
    return res.json({
      customer: safe,
      orders: userOrders,
      enquiries: userEnquiries,
    });
  });

  app.post('/api/admin/customers', requireStaff(['orders:view']), (req, res) => {
    const db = getDb();
    const name = sanitizeText(req.body?.name, 120);
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const phone = sanitizeText(req.body?.phone, 24);
    const gender = sanitizeText(req.body?.gender, 32) || undefined;
    const dob = sanitizeText(req.body?.dob, 24) || undefined;
    const password =
      typeof req.body?.password === 'string' && req.body.password.length >= 8
        ? req.body.password
        : crypto.randomBytes(12).toString('hex');

    if (!name || !email || !isValidEmail(email)) {
      return res.status(400).json({ error: 'Valid customer name and email address are required.' });
    }
    if (phone && !isValidPhone(phone)) {
      return res.status(400).json({ error: 'Please enter a valid phone number.' });
    }
    if (db.users.some((u) => u.email.toLowerCase() === email)) {
      return res.status(409).json({ error: 'A customer with this email already exists.' });
    }

    const nowIso = new Date().toISOString();
    const user = {
      id: `usr-${crypto.randomUUID()}`,
      name,
      email,
      phone,
      gender,
      dob,
      addresses: [],
      wishlist: [],
      passwordHash: hashPassword(password),
      passwordUpdatedAt: nowIso,
      createdAt: nowIso,
    };
    db.users.push(user);
    saveDb(db);
    return res.status(201).json({ customer: sanitizeUser(user) });
  });

  app.get('/api/admin/sync-snapshot', requireAdmin, (_req, res) => {
    const db = getDb();
    return res.json({
      products: db.products,
      articles: db.articles,
      settings: db.settings,
      coupons: db.coupons,
      users: db.users.map((u) => ({
        ...sanitizeUser(u),
        passwordHash: u.passwordHash,
        passwordUpdatedAt: u.passwordUpdatedAt,
      })),
      staffUsers: db.staffUsers,
      orders: db.orders,
      enquiries: db.enquiries,
      adminCredentials: {
        adminId: db.adminId,
        adminPasswordHash: db.adminPasswordHash,
        updatedAt: db.adminCredentialsUpdatedAt,
      },
    });
  });

  app.post('/api/admin/hydrate', requireAdmin, (req, res) => {
    const db = getDb();
    const payload = req.body || {};

    if (Array.isArray(payload.products) && payload.products.length > 0) {
      db.products = payload.products as Product[];
    }
    if (Array.isArray(payload.articles) && payload.articles.length > 0) {
      db.articles = payload.articles as JournalArticle[];
    }
    if (payload.settings && typeof payload.settings === 'object') {
      db.settings = { ...db.settings, ...(payload.settings as StoreSettings) };
    }
    if (Array.isArray(payload.coupons)) {
      db.coupons = payload.coupons as CouponCode[];
    }
    if (payload.adminCredentials && typeof payload.adminCredentials === 'object') {
      const creds = payload.adminCredentials as {
        adminId?: string | null;
        adminPasswordHash?: string | null;
        updatedAt?: string;
      };
      const incomingTime = creds.updatedAt ? new Date(creds.updatedAt).getTime() : 0;
      const localTime = db.adminCredentialsUpdatedAt
        ? new Date(db.adminCredentialsUpdatedAt).getTime()
        : 0;
      const shouldTakeIncoming =
        !db.adminPasswordHash || (incomingTime > localTime && Boolean(creds.adminPasswordHash));

      if ((!db.adminId || shouldTakeIncoming) && typeof creds.adminId === 'string' && creds.adminId.trim()) {
        db.adminId = creds.adminId.trim();
      }
      if (
        shouldTakeIncoming &&
        typeof creds.adminPasswordHash === 'string' &&
        creds.adminPasswordHash.includes(':') &&
        creds.adminPasswordHash.length >= 20
      ) {
        db.adminPasswordHash = creds.adminPasswordHash;
        if (creds.updatedAt) {
          db.adminCredentialsUpdatedAt = creds.updatedAt;
        }
      }
    }
    if (Array.isArray(payload.users)) {
      const existingById = new Map(db.users.map((u) => [u.id, u]));
      const existingByEmail = new Map(db.users.map((u) => [u.email.toLowerCase(), u]));
      const nextUsers = new Map(db.users.map((u) => [u.email.toLowerCase() || u.id, u]));

      for (const incomingUser of payload.users as Array<
        CustomerUser & { passwordHash?: string; passwordUpdatedAt?: string }
      >) {
        if (!incomingUser?.email) continue;
        const emailLower = incomingUser.email.toLowerCase();
        const prev = existingById.get(incomingUser.id) || existingByEmail.get(emailLower);
        const incomingValidHash =
          typeof incomingUser.passwordHash === 'string' &&
          incomingUser.passwordHash.includes(':') &&
          incomingUser.passwordHash.length >= 20
            ? incomingUser.passwordHash
            : undefined;
        const prevValidHash =
          prev?.passwordHash && prev.passwordHash.includes(':') && prev.passwordHash.length >= 20
            ? prev.passwordHash
            : undefined;
        const incomingPwTime = incomingUser.passwordUpdatedAt
          ? new Date(incomingUser.passwordUpdatedAt).getTime()
          : 0;
        const prevPwTime = prev?.passwordUpdatedAt ? new Date(prev.passwordUpdatedAt).getTime() : 0;

        let chosenPasswordHash: string;
        let chosenPasswordUpdatedAt: string | undefined;
        if (prevValidHash && incomingValidHash) {
          if (incomingPwTime > prevPwTime) {
            chosenPasswordHash = incomingValidHash;
            chosenPasswordUpdatedAt = incomingUser.passwordUpdatedAt;
          } else {
            chosenPasswordHash = prevValidHash;
            chosenPasswordUpdatedAt = prev?.passwordUpdatedAt || incomingUser.passwordUpdatedAt;
          }
        } else if (prevValidHash) {
          chosenPasswordHash = prevValidHash;
          chosenPasswordUpdatedAt = prev?.passwordUpdatedAt;
        } else if (incomingValidHash) {
          chosenPasswordHash = incomingValidHash;
          chosenPasswordUpdatedAt = incomingUser.passwordUpdatedAt;
        } else {
          chosenPasswordHash = hashPassword(crypto.randomBytes(16).toString('hex'));
          chosenPasswordUpdatedAt = undefined;
        }

        nextUsers.set(emailLower, {
          id: incomingUser.id || prev?.id || `usr-${crypto.randomUUID()}`,
          name: incomingUser.name || prev?.name || 'Customer',
          email: incomingUser.email,
          phone: incomingUser.phone || prev?.phone || '',
          addresses:
            Array.isArray(incomingUser.addresses) && incomingUser.addresses.length > 0
              ? incomingUser.addresses
              : prev?.addresses || [],
          wishlist: Array.from(
            new Set([...(prev?.wishlist || []), ...(incomingUser.wishlist || [])]),
          ),
          createdAt: incomingUser.createdAt || prev?.createdAt || new Date().toISOString(),
          passwordHash: chosenPasswordHash,
          passwordUpdatedAt: chosenPasswordUpdatedAt,
          resetToken: prev?.resetToken,
          resetExpiresAt: prev?.resetExpiresAt,
        });
      }
      db.users = Array.from(nextUsers.values());
    }
    if (Array.isArray(payload.staffUsers)) {
      const prevById = new Map(db.staffUsers.map((s) => [s.id, s]));
      const nextStaff = new Map(db.staffUsers.map((s) => [s.id, s]));
      for (const s of payload.staffUsers as Array<StoredStaffUser>) {
        if (!s?.id || !s?.username) continue;
        const prev = prevById.get(s.id);
        const incomingValid =
          s.passwordHash && s.passwordHash !== 'migrated-hash-placeholder' && s.passwordHash.includes(':')
            ? s.passwordHash
            : undefined;
        const incomingPwTime = s.passwordUpdatedAt ? new Date(s.passwordUpdatedAt).getTime() : 0;
        const prevPwTime = prev?.passwordUpdatedAt ? new Date(prev.passwordUpdatedAt).getTime() : 0;
        const chosenHash =
          prev?.passwordHash && prevPwTime > incomingPwTime
            ? prev.passwordHash
            : incomingValid || prev?.passwordHash || hashPassword(crypto.randomBytes(16).toString('hex'));
        nextStaff.set(s.id, {
          ...s,
          passwordHash: chosenHash,
          passwordUpdatedAt:
            prevPwTime > incomingPwTime ? prev?.passwordUpdatedAt : s.passwordUpdatedAt || prev?.passwordUpdatedAt,
          resetToken: prev?.resetToken,
          resetExpiresAt: prev?.resetExpiresAt,
        });
      }
      db.staffUsers = Array.from(nextStaff.values());
    }
    if (Array.isArray(payload.orders)) {
      const orderMap = new Map(db.orders.map((o) => [o.id, o]));
      for (const o of payload.orders as OrderRecord[]) {
        if (!o?.id) continue;
        const existing = orderMap.get(o.id);
        if (!existing?.shiprocket && !existing?.notificationStatus?.statusUpdate) orderMap.set(o.id, o);
      }
      db.orders = Array.from(orderMap.values()).sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
    }
    if (Array.isArray(payload.enquiries)) {
      const enqMap = new Map(db.enquiries.map((e) => [e.id, e]));
      for (const e of payload.enquiries as ConsultationEnquiry[]) {
        if (e?.id) enqMap.set(e.id, e);
      }
      db.enquiries = Array.from(enqMap.values()).sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
      );
    }

    saveDb(db);
    return res.json({ ok: true });
  });

  app.put('/api/admin/credentials', requireAdmin, (req, res) => {
    const db = getDb();
    const currentPassword = typeof req.body?.currentPassword === 'string' ? req.body.currentPassword : '';
    const newAdminId = sanitizeText(req.body?.adminId, 120).toLowerCase();
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';

    if (!verifyAdminPassword(currentPassword, db)) {
      return res.status(401).json({ error: 'Current administrator password is incorrect.' });
    }
    if (!newAdminId || newAdminId.length < 3 || /\s/.test(newAdminId)) {
      return res.status(400).json({ error: 'Admin Login ID must be at least 3 characters without spaces.' });
    }
    if (
      db.staffUsers.some((s) => s.username.toLowerCase() === newAdminId) ||
      db.users.some((u) => u.email.toLowerCase() === newAdminId)
    ) {
      return res.status(409).json({ error: 'That Login ID is already used by another account.' });
    }

    const envPasscodeActive = Boolean(process.env.ADMIN_PASSCODE?.trim());
    if (newPassword) {
      if (envPasscodeActive) {
        return res.status(400).json({
          error: 'Password cannot be changed here while ADMIN_PASSCODE secret overrides it on the server.',
        });
      }
      if (newPassword.length < 8) {
        return res.status(400).json({ error: 'New administrator password must be at least 8 characters.' });
      }
      db.adminPasswordHash = hashPassword(newPassword);
    }

    db.adminId = newAdminId;
    db.adminCredentialsUpdatedAt = new Date().toISOString();
    saveDb(db);

    const rotatedAdminToken = signToken({ sub: 'admin', role: 'admin' }, SESSION_TTL_SECONDS);
    setSessionCookie(res, STAFF_SESSION_COOKIE, rotatedAdminToken, SESSION_TTL_SECONDS, req);
    logSecurityEvent('admin_credentials_updated', { adminId: maskIdentifier(newAdminId) });

    const staffSession: StaffSessionInfo = {
      role: 'admin',
      identifier: newAdminId,
      name: 'Atmiya Administrator',
      permissions: ALL_STAFF_PERMISSIONS,
    };
    return res.json({ adminId: db.adminId, token: rotatedAdminToken, staffSession });
  });

  app.post('/api/admin/managers', requireAdmin, (req, res) => {
    const db = getDb();
    const name = sanitizeText(req.body?.name, 100);
    const username = sanitizeText(req.body?.username, 120).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const permissions = filterValidPermissions(req.body?.permissions);

    if (!name || !username || username.length < 3 || /\s/.test(username)) {
      return res.status(400).json({ error: 'Manager name and Login ID (min 3 chars, no spaces) are required.' });
    }
    if (password.length < 8) {
      return res.status(400).json({ error: 'Manager password must be at least 8 characters.' });
    }
    if (
      db.staffUsers.some((s) => s.username.toLowerCase() === username) ||
      getAdminIdentifiers(db).includes(username) ||
      db.users.some((u) => u.email.toLowerCase() === username)
    ) {
      return res.status(409).json({ error: 'That Login ID or email is already in use.' });
    }

    const now = new Date().toISOString();
    const staff: StoredStaffUser = {
      id: `mgr-${crypto.randomUUID().slice(0, 8)}`,
      name,
      username,
      active: Boolean(req.body?.active ?? true),
      permissions,
      passwordHash: hashPassword(password),
      createdAt: now,
      updatedAt: now,
    };
    db.staffUsers.push(staff);
    saveDb(db);
    return res.status(201).json({
      manager: sanitizeStaff(staff),
      managers: db.staffUsers.map(sanitizeStaff),
    });
  });

  app.put('/api/admin/managers/:id', requireAdmin, (req, res) => {
    const db = getDb();
    const staff = db.staffUsers.find((s) => s.id === req.params.id);
    if (!staff) return res.status(404).json({ error: 'Manager account not found.' });

    if (req.body?.name !== undefined) {
      const name = sanitizeText(req.body.name, 100);
      if (name) staff.name = name;
    }
    if (req.body?.active !== undefined) {
      staff.active = Boolean(req.body.active);
    }
    if (req.body?.permissions !== undefined) {
      staff.permissions = filterValidPermissions(req.body.permissions);
    }
    if (typeof req.body?.newPassword === 'string' && req.body.newPassword.length > 0) {
      if (req.body.newPassword.length < 8) {
        return res.status(400).json({ error: 'New manager password must be at least 8 characters.' });
      }
      staff.passwordHash = hashPassword(req.body.newPassword);
      staff.passwordUpdatedAt = new Date().toISOString();
      staff.resetToken = undefined;
      staff.resetExpiresAt = undefined;
    }
    staff.updatedAt = new Date().toISOString();
    saveDb(db);
    return res.json({
      manager: sanitizeStaff(staff),
      managers: db.staffUsers.map(sanitizeStaff),
    });
  });

  app.delete('/api/admin/managers/:id', requireAdmin, (req, res) => {
    const db = getDb();
    db.staffUsers = db.staffUsers.filter((s) => s.id !== req.params.id);
    saveDb(db);
    return res.json({ managers: db.staffUsers.map(sanitizeStaff) });
  });

  app.post('/api/admin/test-email', requireAdmin, async (_req, res) => {
    const result = await sendTestNotificationEmail();
    if (!result.ok) {
      return res.status(400).json({
        ok: false,
        targetEmail: result.targetEmail,
        error: result.error || 'Email delivery is not configured yet.',
      });
    }
    return res.json({
      ok: true,
      targetEmail: result.targetEmail,
      message: `Test email sent to ${result.targetEmail}.`,
    });
  });

  app.post('/api/admin/upload', requireStaff(['products:edit', 'products:create', 'journal:manage', 'enquiries:manage']), (req, res) => {
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    const imageId = sanitizeText(req.body?.imageId, 120);
    const match = /^data:image\/(png|jpeg|jpg|webp);base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      return res.status(400).json({ error: 'Only PNG, JPEG, or WebP images are supported.' });
    }
    const ext = (match[1] === 'jpeg' ? 'jpg' : match[1]) as 'png' | 'jpg' | 'webp';
    const mimeType = `image/${match[1] === 'jpg' ? 'jpeg' : match[1]}`;
    const buf = Buffer.from(match[2], 'base64');
    if (buf.length > 8 * 1024 * 1024) {
      return res.status(400).json({ error: 'Image size must not exceed 8 MB.' });
    }
    if (!validateImageMagicBytes(buf, ext)) {
      return res.status(400).json({
        error: 'Uploaded file signature does not match a valid PNG, JPEG, or WebP image.',
      });
    }
    if (imageId && /^[a-zA-Z0-9_\-]+$/.test(imageId)) {
      cacheImageInMemory(imageId, mimeType, buf);
    }
    const filename = `atmiya-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
    const resolvedPath = path.resolve(UPLOAD_DIR, filename);
    if (!resolvedPath.startsWith(UPLOAD_DIR + path.sep)) {
      return res.status(400).json({ error: 'Invalid file path.' });
    }
    fs.writeFileSync(resolvedPath, buf);
    return res.status(201).json({ url: `/uploads/${filename}` });
  });

  app.post('/api/admin/upload-media', requireStaff(['products:edit', 'products:create', 'journal:manage', 'enquiries:manage']), (req, res) => {
    const dataUrl = typeof req.body?.dataUrl === 'string' ? req.body.dataUrl : '';
    const imageId = sanitizeText(req.body?.imageId || req.body?.id, 120);
    const match = /^data:(image\/(?:png|jpeg|jpg|webp)|video\/(?:mp4|webm|quicktime));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
    if (!match) {
      return res.status(400).json({ error: 'Only PNG, JPEG, WebP images or MP4, WebM, MOV videos are supported.' });
    }
    const rawMime = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
    const extMap: Record<string, string> = {
      'image/png': 'png',
      'image/jpeg': 'jpg',
      'image/webp': 'webp',
      'video/mp4': 'mp4',
      'video/webm': 'webm',
      'video/quicktime': 'mov',
    };
    const ext = extMap[rawMime] || 'bin';
    const buf = Buffer.from(match[2], 'base64');
    if (buf.length > 12 * 1024 * 1024) {
      return res.status(400).json({ error: 'Media size must not exceed 12 MB.' });
    }
    if (imageId && /^[a-zA-Z0-9_\-]+$/.test(imageId)) {
      cacheImageInMemory(imageId, rawMime, buf);
    }
    const filename = `atmiya-media-${Date.now()}-${crypto.randomBytes(4).toString('hex')}.${ext}`;
    const resolvedPath = path.resolve(UPLOAD_DIR, filename);
    if (!resolvedPath.startsWith(UPLOAD_DIR + path.sep)) {
      return res.status(400).json({ error: 'Invalid file path.' });
    }
    fs.writeFileSync(resolvedPath, buf);
    return res.status(201).json({ url: `/uploads/${filename}` });
  });

  const sanitizeSafeMediaUrl = (raw: unknown): string | null => {
    if (typeof raw !== 'string') return null;
    const trimmed = sanitizeText(raw, 500);
    if (!trimmed) return null;
    if (
      trimmed.startsWith('/uploads/') ||
      trimmed.startsWith('/db-image/') ||
      trimmed.startsWith('/assets/') ||
      trimmed.startsWith('/models/') ||
      trimmed.startsWith('https://') ||
      trimmed.startsWith('http://')
    ) {
      return trimmed;
    }
    return null;
  };

  app.post('/api/admin/products', requireStaff(['products:create']), (req, res) => {
    const db = getDb();
    const name = sanitizeText(req.body?.name, 120);
    if (!name) return res.status(400).json({ error: 'Product name is required.' });
    const slug = name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const priceVal = req.body?.price === null || req.body?.price === '' ? null : Number(req.body?.price);
    if (priceVal !== null && (Number.isNaN(priceVal) || priceVal < 0)) {
      return res.status(400).json({ error: 'Invalid price value.' });
    }
    const product: Product = {
      id: `prod-${crypto.randomUUID().slice(0, 8)}`,
      slug: `${slug}-${crypto.randomBytes(2).toString('hex')}`,
      name,
      category: req.body?.category || 'Daily Wellness',
      packSize: sanitizeText(req.body?.packSize || '[ADD PACK SIZE]', 80),
      shortDescription: sanitizeText(req.body?.shortDescription, 300),
      fullDescription: sanitizeText(req.body?.fullDescription, 1500),
      price: priceVal,
      inStock: Boolean(req.body?.inStock ?? true),
      stockCount: Number(req.body?.stockCount || 0),
      imageUrl: sanitizeSafeMediaUrl(req.body?.imageUrl),
      model3dUrl:
        typeof req.body?.model3dUrl === 'string' &&
        (req.body.model3dUrl.startsWith('/models/') ||
          req.body.model3dUrl.startsWith('/uploads/') ||
          req.body.model3dUrl.startsWith('https://'))
          ? req.body.model3dUrl.slice(0, 500)
          : null,
      galleryUrls: Array.isArray(req.body?.galleryUrls)
        ? (req.body.galleryUrls as unknown[])
            .map(sanitizeSafeMediaUrl)
            .filter((u): u is string => Boolean(u))
            .slice(0, 8)
        : [],
      ingredients: sanitizeText(req.body?.ingredients || '[ADD VERIFIED INGREDIENTS]', 600),
      usageInstructions: sanitizeText(req.body?.usageInstructions || '[ADD USAGE INSTRUCTIONS]', 600),
      storageInstructions: sanitizeText(req.body?.storageInstructions || 'Store in a cool, dry place.', 300),
      precautions: sanitizeText(req.body?.precautions || 'Consult an Ayurvedic practitioner prior to use.', 400),
      requiresConsultation: Boolean(req.body?.requiresConsultation ?? true),
      labTestedHeavyMetals: Boolean(req.body?.labTestedHeavyMetals ?? false),
      noPreservatives: Boolean(req.body?.noPreservatives ?? false),
      published: req.body?.published !== undefined ? Boolean(req.body.published) : true,
      featuredHerbId:
        typeof req.body?.featuredHerbId === 'string' ? req.body.featuredHerbId.slice(0, 100) : undefined,
      updatedAt: new Date().toISOString(),
    };
    db.products.push(product);
    saveDb(db);
    return res.status(201).json({ product });
  });

  // Bulk publish-all: set every product to live (published = true).
  app.put('/api/admin/products/publish-all', requireStaff(['products:edit']), (req, res) => {
    const db = getDb();
    const now = new Date().toISOString();
    let changed = 0;
    for (const p of db.products) {
      if (p.published !== true) {
        p.published = true;
        p.updatedAt = now;
        changed += 1;
      }
    }
    saveDb(db);
    return res.json({
      ok: true,
      published: db.products.length,
      changed,
      products: [...db.products].sort((a, b) => a.name.localeCompare(b.name)),
    });
  });

  app.put('/api/admin/products/:id', requireStaff(['products:edit']), (req, res) => {
    const db = getDb();
    const idx = db.products.findIndex((p) => p.id === req.params.id);
    if (idx === -1) return res.status(404).json({ error: 'Product not found.' });
    const existing = db.products[idx];
    const priceVal =
      req.body?.price === null || req.body?.price === '' || req.body?.price === undefined
        ? req.body?.price === null || req.body?.price === ''
          ? null
          : existing.price
        : Number(req.body.price);
    if (priceVal !== null && (Number.isNaN(priceVal) || priceVal < 0)) {
      return res.status(400).json({ error: 'Invalid price value.' });
    }
    const updated: Product = {
      ...existing,
      name: req.body?.name ? sanitizeText(req.body.name, 120) : existing.name,
      category: req.body?.category || existing.category,
      packSize: req.body?.packSize !== undefined ? sanitizeText(req.body.packSize, 80) : existing.packSize,
      shortDescription:
        req.body?.shortDescription !== undefined
          ? sanitizeText(req.body.shortDescription, 300)
          : existing.shortDescription,
      fullDescription:
        req.body?.fullDescription !== undefined
          ? sanitizeText(req.body.fullDescription, 1500)
          : existing.fullDescription,
      price: priceVal,
      inStock: req.body?.inStock !== undefined ? Boolean(req.body.inStock) : existing.inStock,
      stockCount: req.body?.stockCount !== undefined ? Number(req.body.stockCount) : existing.stockCount,
      imageUrl: req.body?.imageUrl !== undefined ? sanitizeSafeMediaUrl(req.body.imageUrl) : existing.imageUrl,
      model3dUrl:
        req.body?.model3dUrl === undefined
          ? existing.model3dUrl ?? null
          : typeof req.body.model3dUrl === 'string' &&
              (req.body.model3dUrl.startsWith('/models/') ||
                req.body.model3dUrl.startsWith('/uploads/') ||
                req.body.model3dUrl.startsWith('https://'))
            ? req.body.model3dUrl.slice(0, 500)
            : null,
      ingredients:
        req.body?.ingredients !== undefined ? sanitizeText(req.body.ingredients, 600) : existing.ingredients,
      usageInstructions:
        req.body?.usageInstructions !== undefined
          ? sanitizeText(req.body.usageInstructions, 600)
          : existing.usageInstructions,
      storageInstructions:
        req.body?.storageInstructions !== undefined
          ? sanitizeText(req.body.storageInstructions, 300)
          : existing.storageInstructions,
      precautions:
        req.body?.precautions !== undefined ? sanitizeText(req.body.precautions, 400) : existing.precautions,
      requiresConsultation:
        req.body?.requiresConsultation !== undefined
          ? Boolean(req.body.requiresConsultation)
          : existing.requiresConsultation,
      labTestedHeavyMetals:
        req.body?.labTestedHeavyMetals !== undefined
          ? Boolean(req.body.labTestedHeavyMetals)
          : existing.labTestedHeavyMetals,
      noPreservatives:
        req.body?.noPreservatives !== undefined ? Boolean(req.body.noPreservatives) : existing.noPreservatives,
      published:
        req.body?.published !== undefined ? Boolean(req.body.published) : existing.published,
      featuredHerbId:
        req.body?.featuredHerbId !== undefined
          ? (typeof req.body.featuredHerbId === 'string' ? req.body.featuredHerbId.slice(0, 100) : undefined)
          : existing.featuredHerbId,
      updatedAt: new Date().toISOString(),
    };
    db.products[idx] = updated;
    saveDb(db);
    return res.json({ product: updated });
  });

  app.delete('/api/admin/products/:id', requireStaff(['products:delete']), (req, res) => {
    const db = getDb();
    db.products = db.products.filter((p) => p.id !== req.params.id);
    saveDb(db);
    return res.json({ ok: true });
  });

  async function updateLocalShipment(
    id: string,
    { webhook, adminUpdate }: { webhook?: ReturnType<typeof readShiprocketWebhook>; adminUpdate?: AdminOrderUpdate } = {},
  ) {
    const read = async () => {
      const current = getDb().orders.find((order) => order.id === id);
      if (!current) return null;
      const order = { ...current };
      return {
        order,
        save: (patch: Partial<OrderRecord>) => {
          const db = getDb();
          const latest = db.orders.find((entry) => entry.id === id);
          if (latest !== current || latest.updatedAt !== order.updatedAt
            || latest.status !== order.status || latest.shiprocket !== order.shiprocket
            || latest.notificationStatus !== order.notificationStatus) return false;
          Object.assign(latest, patch);
          saveDb(db);
          return true;
        },
      };
    };
    const snapshot = await read();
    if (!snapshot) return null;
    const { order } = snapshot;
    const tracking = webhook ?? (!adminUpdate && isActiveShipment(order) ? await fetchOrderShipment(order, {
      email: process.env.SHIPROCKET_EMAIL || '',
      password: process.env.SHIPROCKET_PASSWORD || '',
      token: process.env.SHIPROCKET_TOKEN,
      proxyUrl: process.env.SHIPROCKET_PROXY_URL,
    }) : null);
    const updated = await applyShipmentUpdate(read, tracking, dispatchOrderStatusUpdate,
      { expectedShipment: webhook || adminUpdate ? undefined : order.shiprocket, adminUpdate });
    return updated ? { ...updated, synced: Boolean(tracking) } : null;
  }

  app.post(['/api/webhooks/shiprocket', '/api/webhooks/courier-updates'], async (req, res, next) => {
    const secret = process.env.SHIPROCKET_WEBHOOK_SECRET?.trim();
    if (!secret || !constantTimeEqualStr(req.get('x-api-key') || '', secret)) {
      return res.status(401).json({ error: 'Invalid webhook token.' });
    }
    const body = req.body || {};
    const tracking = readShiprocketWebhook(body);
    const refs = [body.channel_order_id, body.order_id].map((value) =>
      sanitizeText(String(value ?? ''), 80).toUpperCase()).filter(Boolean);
    const orders = getDb().orders;
    const sameId = (a?: string | number, b?: string | number) => Boolean(a && b && String(a) === String(b));
    const order = orders.find((entry) => refs.includes(entry.reference.toUpperCase()))
      || orders.find(({ shiprocket }) => sameId(shiprocket?.awbCode, tracking.awbCode)
        || sameId(shiprocket?.shipmentId, tracking.shipmentId)
        || sameId(shiprocket?.orderId, tracking.shiprocketOrderId)
        || sameId(shiprocket?.orderId, body.order_id));
    try {
      const result = order ? await updateLocalShipment(order.id, { webhook: tracking }) : null;
      return res.json({ ok: true, status: result?.order.status });
    } catch (error) {
      return next(error);
    }
  });

  app.put('/api/admin/orders/:id', requireStaff(['orders:status']), async (req, res, next) => {
    const adminUpdate = readAdminOrderUpdate(req.body || {});
    if (!adminUpdate) return res.status(400).json({ error: 'Invalid order status or payment status.' });
    try {
      const result = await updateLocalShipment(req.params.id, { adminUpdate });
      return result ? res.json(result) : res.status(404).json({ error: 'Order not found.' });
    } catch (error) {
      return next(error);
    }
  });

  app.post('/api/admin/orders/:id/resend-email', requireStaff(['orders:status']), async (req, res) => {
    const db = getDb();
    const order = db.orders.find((o) => o.id === req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    const delivery = await dispatchOrderNotifications(order);
    order.notificationStatus = { ...order.notificationStatus, ...delivery };
    order.updatedAt = new Date().toISOString();
    saveDb(db);
    if (order.notificationStatus.businessEmail !== 'sent') {
      return res.status(400).json({
        error: 'Could not send email. Please verify SMTP_USER and SMTP_PASS in server secrets.',
        order,
      });
    }
    return res.json({ order });
  });

  app.post('/api/admin/orders/:id/shiprocket', requireStaff(['orders:status']), async (req, res) => {
    const db = getDb();
    const order = db.orders.find((o) => o.id === req.params.id);
    if (!order) return res.status(404).json({ error: 'Order not found.' });
    if (order.shiprocket?.orderId) {
      return res.status(400).json({
        error: `Order ${order.reference} has already been launched to Shiprocket (#${order.shiprocket.orderId}).`,
        alreadyShipped: true,
      });
    }
    const result = await createShiprocketAdhocOrder({
      order,
      email: process.env.SHIPROCKET_EMAIL || '',
      password: process.env.SHIPROCKET_PASSWORD || '',
      token: process.env.SHIPROCKET_TOKEN || '',
      proxyUrl: process.env.SHIPROCKET_PROXY_URL || '',
      pickupLocation:
        (typeof req.body?.pickupLocation === 'string' && req.body.pickupLocation.trim()) ||
        process.env.SHIPROCKET_PICKUP_LOCATION ||
        'Primary',
      weightKg: Number(req.body?.weightKg || 0.5),
      lengthCm: Number(req.body?.lengthCm || 15),
      breadthCm: Number(req.body?.breadthCm || 10),
      heightCm: Number(req.body?.heightCm || 8),
    });
    if (!result.ok || !result.shiprocket) {
      return res.status(result.notConfigured ? 400 : 502).json({
        error: result.error || 'Could not create Shiprocket order.',
        notConfigured: Boolean(result.notConfigured),
      });
    }
    const prevStatus = order.status;
    const mappedStatus = mapShiprocketStatusToOrderStatus(result.shiprocket.status);
    order.status = mappedStatus || (order.status === 'Confirmed' ? 'Preparing' : order.status);
    order.shiprocket = result.shiprocket;
    order.updatedAt = new Date().toISOString();
    saveDb(db);
    if (order.status !== prevStatus) {
      await dispatchOrderStatusUpdate(order);
    }
    return res.json({ ok: true, shiprocket: result.shiprocket, order });
  });

  app.post('/api/admin/orders/:id/shiprocket-sync', requireStaff(['orders:status']), async (req, res, next) => {
    try {
      const result = await updateLocalShipment(req.params.id);
      return result ? res.json({ ok: true, ...result }) : res.status(404).json({ error: 'Order not found.' });
    } catch (error) {
      return next(error);
    }
  });

  app.get('/api/admin/orders', requireStaff(['orders:view', 'orders:status']), (_req, res) => {
    res.set('Cache-Control', 'no-store').json({ orders: getDb().orders });
  });

  app.get('/api/admin/orders/export.csv', requireStaff(['orders:view', 'orders:status']), (_req, res) => {
    const db = getDb();
    const headers = [
      'Order Reference',
      'Date',
      'Customer Name',
      'Phone',
      'Email',
      'City',
      'PIN Code',
      'Items',
      'Subtotal (INR)',
      'Discount (INR)',
      'Shipping (INR)',
      'Total (INR)',
      'Payment Method',
      'Payment Status',
      'Order Status',
    ];
    const rows = db.orders.map((o) => [
      csvCell(o.reference),
      csvCell(o.createdAt),
      csvCell(o.customer.fullName),
      csvCell(o.customer.phone),
      csvCell(o.customer.email),
      csvCell(o.customer.shippingAddress.city),
      csvCell(o.customer.shippingAddress.pinCode),
      csvCell(o.items.map((i) => `${i.name} x${i.quantity}`).join('; ')),
      csvCell(o.subtotal),
      csvCell(o.discountAmount),
      csvCell(o.shippingCharge),
      csvCell(o.totalAmount),
      csvCell(o.paymentMethod),
      csvCell(o.paymentStatus),
      csvCell(o.status),
    ]);
    const csv = [headers.map(csvCell).join(','), ...rows.map((r) => r.join(','))].join('\n');
    res.setHeader('Content-Type', 'text/csv; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="atmiya-ayurveda-orders.csv"');
    return res.send(csv);
  });

  app.get('/api/admin/export-project.zip', requireAdmin, (_req, res) => {
    try {
      const zipBuffer = buildProjectZipBuffer(process.cwd());
      res.setHeader('Content-Type', 'application/zip');
      res.setHeader('Content-Disposition', 'attachment; filename="atmiya-ayurveda-project.zip"');
      return res.send(zipBuffer);
    } catch (err) {
      return res.status(500).json({
        error: err instanceof Error ? err.message : 'Failed to build project archive.',
      });
    }
  });

  app.get('/api/admin/export-chat.txt', requireAdmin, (_req, res) => {
    const lines = [
      'ATMIYA AYURVEDA — USER CHAT & REQUEST HISTORY',
      '======================================================',
      'Note: Earlier conversation turns prior to context compaction were condensed by the system into items 1-10 below; items 11-16 are verbatim user prompts.',
      '',
      '1. i updated the smtp pass on secret',
      '2. and i want an admin id and password for admin panel it should login through normal user login and in from admin panel i can create manager id and password to give some access of admin panel to my manager like stock update , add product,  remove product, update prices and etc',
      '3. Make website save details in cookies like cart details and if someone refresh website it won\'t get logout or if someone else press back button it won\'t get logout else if he logout',
      '4. Make website design style glass morphisms  UI, liquid glass aesthetic with frosted glass panels, soft lighting and subtle reflections, a cool color palette featuring shades of gray and blue, layered card layout with depth and transparency, serene and modern mood, high-quality rendering technique\n\nNegative: low contrast, harsh shadows, cluttered layout, bright colors, pixelation, watermark, low resolution, distorted elements',
      '5. Replace the logo which one I attached and also change face ucon [Attachment: atmiya logo tm final.png]',
      '6. Continue',
      '7. Continue',
      '8. Make forget password function work if customer try to reset password the customer get mail on their registered mail and authenticate and reset his password',
      '9. I tried to reset password but it won\'t working',
      '10. Reset link is not working',
      '11. Now I am getting reset link and it worked properly but when I click on reset password the link is appear on main main website it\'s not safe it should only sent via mail not show on website i submit the screenshot it\'s not safe anyone get reset anyone id password it\'s not safe and make in admin panel show all customers details and their order and consultation [Attachment: Screenshot_20261204-000429.png]',
      '12. Admin panel is not showing',
      '13. Admin panel is not showing',
      '14. Admin panel is not showing',
      '15. give me all chat from me in txt to download',
      '16. give me all file zip or something i want to put it on my second gmail to carry on my work',
      '',
    ];
    res.setHeader('Content-Type', 'text/plain; charset=utf-8');
    res.setHeader('Content-Disposition', 'attachment; filename="atmiya-ayurveda-user-chat.txt"');
    return res.send(lines.join('\n'));
  });

  app.post('/api/admin/consultations', requireStaff(['enquiries:manage']), async (req, res) => {
    const fullName = sanitizeText(req.body?.fullName, 120);
    const phone = sanitizeText(req.body?.phone, 24);
    const email = sanitizeText(req.body?.email, 160);
    const city = sanitizeText(req.body?.city || 'Mumbai', 100);
    const consultationMode: ConsultationMode =
      req.body?.consultationMode === 'video' ? 'video' : 'in-person';
    const doctorId = sanitizeText(req.body?.doctorId, 40) as 'doc-sahaj' | 'doc-pranita';
    const preferredDate = sanitizeText(req.body?.preferredDate, 20);
    const timeSlot = sanitizeText(req.body?.timeSlot, 30).toUpperCase();
    const message = sanitizeText(req.body?.message, 1000);
    const paymentStatus = req.body?.paymentStatus === 'pending' ? 'pending' : 'paid';
    const sendNotification = Boolean(req.body?.sendNotification);
    const isFollowUpOverride = typeof req.body?.isFollowUp === 'boolean' ? req.body.isFollowUp : undefined;

    if (!fullName || !phone || !email || !preferredDate || !timeSlot || !doctorId) {
      return res.status(400).json({ error: 'Patient name, phone, email, doctor, date, and time slot are required.' });
    }
    if (!isValidEmail(email) || !isValidPhone(phone)) {
      return res.status(400).json({ error: 'Please provide a valid email address and phone number.' });
    }
    if (!(doctorId in ALLOWED_DOCTOR_MAP) || !/^\d{4}-\d{2}-\d{2}$/.test(preferredDate)) {
      return res.status(400).json({ error: 'Valid doctor and appointment date (YYYY-MM-DD) are required.' });
    }
    if (!/^\d{1,2}:\d{2}\s*(AM|PM)$/.test(timeSlot)) {
      return res.status(400).json({ error: 'Please choose a valid time slot (e.g. 10:30 AM).' });
    }

    const db = getDb();
    pruneExpiredSlotLocks(db);

    if (hasActiveSlotConflict(db, doctorId, preferredDate, timeSlot)) {
      return res.status(409).json({
        error: 'That slot is already booked for the selected doctor and date. Cancel or reschedule the existing booking first.',
      });
    }

    const cleanEmail = email.trim().toLowerCase();
    const cleanPhone10 = phone.replace(/\D/g, '').slice(-10);
    const matchedUser = db.users.find(
      (u) =>
        (cleanEmail && u.email.toLowerCase() === cleanEmail) ||
        (cleanPhone10.length >= 10 && u.phone.replace(/\D/g, '').slice(-10) === cleanPhone10),
    );

    let pricing = computeConsultationFee(
      db,
      consultationMode,
      email,
      phone,
      matchedUser?.id || null,
    );
    if (isFollowUpOverride !== undefined) {
      if (consultationMode === 'in-person') {
        pricing = isFollowUpOverride
          ? {
              feeAmount: 500,
              isFollowUp: true,
              label: 'Followup Appointment — In-Person Consultation (Andheri West, Mumbai)',
            }
          : {
              feeAmount: 1500,
              isFollowUp: false,
              label: 'In-Person Consultation (Andheri West, Mumbai)',
            };
      } else {
        pricing = isFollowUpOverride
          ? { feeAmount: 350, isFollowUp: true, label: 'Followup Appointment — Online Video Consultation' }
          : { feeAmount: 1000, isFollowUp: false, label: 'Online Video Consultation (First-Time)' };
      }
    }
    const customFee = Number(req.body?.feeAmount);
    const finalFee = Number.isFinite(customFee) && customFee >= 0 ? customFee : pricing.feeAmount;

    const createdIso = new Date().toISOString();
    const reference = `ATMIYA-CON-${Date.now().toString().slice(-6)}-${crypto
      .randomBytes(2)
      .toString('hex')
      .toUpperCase()}`;

    const enquiry: ConsultationEnquiry = {
      id: `enq-${crypto.randomUUID()}`,
      reference,
      userId: matchedUser ? matchedUser.id : null,
      fullName,
      phone,
      email,
      city,
      consultationType: pricing.label,
      consultationMode,
      isFollowUp: pricing.isFollowUp,
      doctorId,
      doctorName: ALLOWED_DOCTOR_MAP[doctorId],
      preferredDate,
      timeSlot,
      feeAmount: finalFee,
      paymentStatus,
      message,
      status: paymentStatus === 'paid' ? 'Confirmed (Slot Booked)' : 'Scheduled by Clinic',
      createdAt: createdIso,
      updatedAt: createdIso,
    };

    const slotLock = upsertEnquirySlotLock(db, enquiry);
    if (sendNotification) {
      enquiry.notificationDelivery = await dispatchEnquiryNotification(enquiry);
    }
    db.enquiries.unshift(enquiry);
    saveDb(db);

    return res.status(201).json({ enquiry, slotLock });
  });

  app.put('/api/admin/enquiries/:id', requireStaff(['enquiries:manage']), (req, res) => {
    const db = getDb();
    pruneExpiredSlotLocks(db);
    const enq = db.enquiries.find((e) => e.id === req.params.id);
    if (!enq) return res.status(404).json({ error: 'Enquiry not found.' });

    const nextStatus = req.body?.status ? (sanitizeText(req.body.status, 60) as ConsultationEnquiry['status']) : enq.status;
    const nextDoctorId =
      req.body?.doctorId && req.body.doctorId in ALLOWED_DOCTOR_MAP
        ? (req.body.doctorId as 'doc-sahaj' | 'doc-pranita')
        : enq.doctorId;
    const nextDate =
      typeof req.body?.preferredDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(req.body.preferredDate.trim())
        ? req.body.preferredDate.trim()
        : enq.preferredDate;
    const nextSlot =
      typeof req.body?.timeSlot === 'string' && req.body.timeSlot.trim()
        ? req.body.timeSlot.trim().toUpperCase()
        : enq.timeSlot;

    const isSlotChanging =
      nextDoctorId !== enq.doctorId || nextDate !== enq.preferredDate || nextSlot !== enq.timeSlot;

    const becomingActive = !isCancelledOrFailedStatus(nextStatus, req.body?.paymentStatus ?? enq.paymentStatus);

    if (becomingActive && nextDoctorId && nextDate && nextSlot && (isSlotChanging || isCancelledOrFailedStatus(enq.status, enq.paymentStatus))) {
      if (hasActiveSlotConflict(db, nextDoctorId, nextDate, nextSlot, enq.id)) {
        return res.status(409).json({
          error: `Slot ${nextSlot} on ${nextDate} is already booked for ${ALLOWED_DOCTOR_MAP[nextDoctorId]}.`,
        });
      }
    }

    // Release old lock whenever status changes to cancelled/closed/failed OR schedule changes
    releaseEnquirySlotLock(db, enq);

    enq.status = nextStatus;
    if (req.body?.paymentStatus === 'paid' || req.body?.paymentStatus === 'pending' || req.body?.paymentStatus === 'failed') {
      enq.paymentStatus = req.body.paymentStatus;
    }
    if (nextDoctorId) {
      enq.doctorId = nextDoctorId;
      enq.doctorName = ALLOWED_DOCTOR_MAP[nextDoctorId];
    }
    enq.preferredDate = nextDate;
    if (nextSlot) enq.timeSlot = nextSlot;
    enq.updatedAt = new Date().toISOString();

    const updatedLock = becomingActive ? upsertEnquirySlotLock(db, enq) : null;
    if (!becomingActive) {
      enq.slotLockedUntil = undefined;
    }

    saveDb(db);
    return res.json({ enquiry: enq, slotLock: updatedLock });
  });

  app.delete('/api/admin/enquiries/:id', requireStaff(['enquiries:manage']), (req, res) => {
    const db = getDb();
    const enq = db.enquiries.find((e) => e.id === req.params.id);
    if (!enq) return res.status(404).json({ error: 'Enquiry not found.' });
    releaseEnquirySlotLock(db, enq);
    db.enquiries = db.enquiries.filter((e) => e.id !== req.params.id);
    saveDb(db);
    return res.json({ deleted: true, releasedReference: enq.reference });
  });

  app.delete('/api/admin/assessment-results/:id', requireStaff(['enquiries:manage']), (req, res) => {
    const db = getDb();
    db.assessmentResults = (db.assessmentResults || []).filter((r) => r.id !== req.params.id);
    saveDb(db);
    return res.json({ deleted: true });
  });

  app.put('/api/admin/doctor-schedules', requireStaff(['enquiries:manage']), (req, res) => {
    const db = getDb();
    const nextSchedules = sanitizeDoctorSchedules(req.body?.doctorSchedules, db.settings.doctorSchedules);
    db.settings = {
      ...db.settings,
      doctorSchedules: nextSchedules,
    };
    saveDb(db);
    return res.json({ doctorSchedules: nextSchedules, settings: db.settings });
  });

  app.put('/api/admin/doctor-photos', requireAdmin, (req, res) => {
    const db = getDb();
    let nextPhotos = sanitizeDoctorPhotos(db.settings.doctorPhotos);

    if (req.body?.doctorId === 'doc-sahaj' || req.body?.doctorId === 'doc-pranita') {
      const targetId = req.body.doctorId as 'doc-sahaj' | 'doc-pranita';
      const rawVal = req.body?.photoUrl;
      if (rawVal !== null && rawVal !== '' && rawVal !== undefined && !sanitizeDoctorPhotoUrl(rawVal)) {
        return res.status(400).json({ error: 'Doctor portrait URL must use /db-image/, /uploads/, /assets/, or https://.' });
      }
      nextPhotos = {
        ...nextPhotos,
        [targetId]: rawVal === null || rawVal === '' ? null : sanitizeDoctorPhotoUrl(rawVal),
      };
    } else if (req.body?.doctorPhotos && typeof req.body.doctorPhotos === 'object') {
      nextPhotos = sanitizeDoctorPhotos(req.body.doctorPhotos, db.settings.doctorPhotos);
    }

    db.settings = {
      ...db.settings,
      doctorPhotos: nextPhotos,
      ...(db.settings.doctorProfiles
        ? {
            doctorProfiles: {
              ...db.settings.doctorProfiles,
              ...(req.body?.doctorId === 'doc-sahaj' || req.body?.doctorId === 'doc-pranita'
                ? {
                    [req.body.doctorId]: {
                      ...(db.settings.doctorProfiles[req.body.doctorId as 'doc-sahaj' | 'doc-pranita'] || {}),
                      photoUrl: nextPhotos[req.body.doctorId as 'doc-sahaj' | 'doc-pranita'] ?? null,
                    },
                  }
                : {}),
            },
          }
        : {}),
    };
    saveDb(db);
    return res.json({
      doctorPhotos: nextPhotos,
      settings: db.settings,
      doctors: getMergedDoctors(db),
    });
  });

  app.put('/api/admin/doctors/:doctorId', requireAdmin, (req, res) => {
    const doctorId = req.params.doctorId as 'doc-sahaj' | 'doc-pranita';
    if (doctorId !== 'doc-sahaj' && doctorId !== 'doc-pranita') {
      return res.status(404).json({ error: 'Doctor profile not found.' });
    }
    const db = getDb();
    const baseSeed = INITIAL_DOCTORS.find((d) => d.id === doctorId);
    const existingOverride = db.settings.doctorProfiles?.[doctorId];

    const rawPhoto = req.body?.photoUrl;
    if (rawPhoto !== undefined && rawPhoto !== null && rawPhoto !== '' && !sanitizeDoctorPhotoUrl(rawPhoto)) {
      return res.status(400).json({
        error: 'Doctor portrait URL must use /db-image/, /uploads/, /assets/, or https://.',
      });
    }

    const sanitizedEntry = sanitizeDoctorProfileEntry(req.body, {
      name: existingOverride?.name || baseSeed?.name,
      role: existingOverride?.role || baseSeed?.role,
      title: existingOverride?.title || baseSeed?.title,
      qualifications: existingOverride?.qualifications || baseSeed?.qualifications,
      bio: existingOverride?.bio || baseSeed?.bio,
      consultationFocus: existingOverride?.consultationFocus || baseSeed?.consultationFocus,
      photoUrl: db.settings.doctorPhotos?.[doctorId] ?? existingOverride?.photoUrl ?? baseSeed?.photoUrl ?? null,
    });

    const nextPhotos = sanitizeDoctorPhotos(
      {
        ...(db.settings.doctorPhotos || {}),
        ...('photoUrl' in (req.body || {})
          ? { [doctorId]: rawPhoto === null || rawPhoto === '' ? null : sanitizeDoctorPhotoUrl(rawPhoto) }
          : {}),
      },
      db.settings.doctorPhotos,
    );

    const nextProfiles = sanitizeDoctorProfiles(
      {
        ...(db.settings.doctorProfiles || {}),
        [doctorId]: {
          ...sanitizedEntry,
          photoUrl: nextPhotos[doctorId] ?? null,
        },
      },
      db.settings.doctorProfiles,
    );

    db.settings = {
      ...db.settings,
      doctorPhotos: nextPhotos,
      ...(nextProfiles ? { doctorProfiles: nextProfiles } : {}),
    };
    saveDb(db);
    const doctors = getMergedDoctors(db);
    const updatedDoctor = doctors.find((d) => d.id === doctorId);
    return res.json({
      doctor: updatedDoctor,
      doctorPhotos: nextPhotos,
      settings: db.settings,
      doctors,
    });
  });

  function sanitizeAboutStepList(raw: unknown, fallback: Array<{ title: string; body: string }>, maxItems = 8) {
    if (!Array.isArray(raw)) return fallback;
    const cleaned = raw
      .slice(0, maxItems)
      .map((item: { title?: unknown; body?: unknown }) => ({
        title: sanitizeText(item?.title, 180),
        body: sanitizeText(item?.body, 1200),
      }))
      .filter((item) => item.title.length > 0 || item.body.length > 0);
    return cleaned.length > 0 ? cleaned : fallback;
  }

  function sanitizeAboutUsConfig(raw: Record<string, unknown>, prev?: AboutUsConfig): AboutUsConfig {
    const base = prev || ({} as Partial<AboutUsConfig>);
    return {
      eyebrow: sanitizeText(raw.eyebrow, 160) || base.eyebrow || '',
      heroTitle: sanitizeText(raw.heroTitle, 160) || base.heroTitle || '',
      heroTitleAccent: sanitizeText(raw.heroTitleAccent, 160) || base.heroTitleAccent || '',
      heroSubtitle: sanitizeText(raw.heroSubtitle, 1200) || base.heroSubtitle || '',
      whoWeAreHeading: sanitizeText(raw.whoWeAreHeading, 160) || base.whoWeAreHeading || '',
      whoWeAreTitle: sanitizeText(raw.whoWeAreTitle, 160) || base.whoWeAreTitle || '',
      whoWeAreBody: sanitizeText(raw.whoWeAreBody, 3500) || base.whoWeAreBody || '',
      consultationStepsHeading:
        sanitizeText(raw.consultationStepsHeading, 160) || base.consultationStepsHeading || '',
      consultationSteps: sanitizeAboutStepList(raw.consultationSteps, base.consultationSteps || [], 8),
      uniqueHeading: sanitizeText(raw.uniqueHeading, 160) || base.uniqueHeading || '',
      uniquePoints: sanitizeAboutStepList(raw.uniquePoints, base.uniquePoints || [], 6),
      visionTitle: sanitizeText(raw.visionTitle, 120) || base.visionTitle || '',
      visionText: sanitizeText(raw.visionText, 1000) || base.visionText || '',
      missionTitle: sanitizeText(raw.missionTitle, 120) || base.missionTitle || '',
      missionText: sanitizeText(raw.missionText, 1000) || base.missionText || '',
      firstVisitHeading: sanitizeText(raw.firstVisitHeading, 160) || base.firstVisitHeading || '',
      firstVisitIntro: sanitizeText(raw.firstVisitIntro, 1500) || base.firstVisitIntro || '',
      whatToExpect: Array.isArray(raw.whatToExpect)
        ? raw.whatToExpect
            .slice(0, 8)
            .map((v) => sanitizeText(v, 500))
            .filter(Boolean)
        : base.whatToExpect || [],
      fivePointHeading: sanitizeText(raw.fivePointHeading, 160) || base.fivePointHeading || '',
      fivePointIntro: sanitizeText(raw.fivePointIntro, 600) || base.fivePointIntro || '',
      fivePointSteps: sanitizeAboutStepList(raw.fivePointSteps, base.fivePointSteps || [], 8),
      feesHeading: sanitizeText(raw.feesHeading, 160) || base.feesHeading || '',
      feesNote: sanitizeText(raw.feesNote, 1200) || base.feesNote || '',
      feeTiers: Array.isArray(raw.feeTiers)
        ? raw.feeTiers
            .slice(0, 6)
            .map((v) => sanitizeText(v, 300))
            .filter(Boolean)
        : base.feeTiers || [],
      whyChooseHeading: sanitizeText(raw.whyChooseHeading, 160) || base.whyChooseHeading || '',
      whyChooseIntro: sanitizeText(raw.whyChooseIntro, 1200) || base.whyChooseIntro || '',
      whyChoosePoints: sanitizeAboutStepList(raw.whyChoosePoints, base.whyChoosePoints || [], 8),
      sahajBio: sanitizeText(raw.sahajBio, 3500) || base.sahajBio || '',
      pranitaBio: sanitizeText(raw.pranitaBio, 3500) || base.pranitaBio || '',
    };
  }

  function sanitizeTermsConfig(raw: Record<string, unknown>, prev?: TermsConfig): TermsConfig {
    const base = prev || ({} as Partial<TermsConfig>);
    const sections = Array.isArray(raw.sections)
      ? raw.sections
          .slice(0, 25)
          .map((item: { heading?: unknown; body?: unknown }) => ({
            heading: sanitizeText(item?.heading, 200),
            body: sanitizeText(item?.body, 4000),
          }))
          .filter((item) => item.heading.length > 0 || item.body.length > 0)
      : base.sections || [];
    return {
      eyebrow: sanitizeText(raw.eyebrow, 120) || base.eyebrow || 'Atmiya Ayurveda Policy',
      title: sanitizeText(raw.title, 180) || base.title || 'Terms and Conditions',
      lastUpdated: sanitizeText(raw.lastUpdated, 80) || base.lastUpdated || 'Updated 2026',
      sections,
    };
  }

  function sanitizePoliciesContent(
    raw: Record<string, unknown>,
    prev?: PoliciesContentConfig,
  ): PoliciesContentConfig {
    const allowed: PolicyPageKey[] = [
      'privacy',
      'terms',
      'shipping',
      'refund',
      'cancellation',
      'disclaimer',
    ];
    const out: PoliciesContentConfig = { ...(prev || {}) };
    for (const k of allowed) {
      if (typeof raw[k] === 'string') {
        out[k] = sanitizeText(raw[k], 20000);
      }
    }
    return out;
  }

  app.put('/api/admin/settings', requireAdmin, (req, res) => {
    const db = getDb();
    const rawStats = Array.isArray(req.body?.impactStats) ? req.body.impactStats : null;
    const sanitizedStats = rawStats
      ? rawStats
          .slice(0, 6)
          .map((item: { id?: unknown; value?: unknown; label?: unknown }, idx: number) => ({
            id: sanitizeText(String(item?.id || `stat-${idx + 1}`), 40) || `stat-${idx + 1}`,
            value: sanitizeText(String(item?.value || ''), 24) || '0+',
            label: sanitizeText(String(item?.label || ''), 60) || 'Metric',
          }))
          .filter((s: { value: string; label: string }) => s.value.length > 0 && s.label.length > 0)
      : null;

    const rawFeatured = Array.isArray(req.body?.featuredProductIds) ? req.body.featuredProductIds : null;
    const sanitizedFeatured = rawFeatured
      ? rawFeatured
          .slice(0, 3)
          .map((id: unknown) => sanitizeText(String(id || ''), 128))
          .filter(Boolean)
      : null;

    const nextSchedules = req.body?.doctorSchedules
      ? sanitizeDoctorSchedules(req.body.doctorSchedules, db.settings.doctorSchedules)
      : db.settings.doctorSchedules || DEFAULT_DOCTOR_SCHEDULES;

    const nextDoctorPhotos = req.body?.doctorPhotos !== undefined
      ? sanitizeDoctorPhotos(req.body.doctorPhotos, db.settings.doctorPhotos)
      : sanitizeDoctorPhotos(db.settings.doctorPhotos);

    const nextDoctorProfiles = req.body?.doctorProfiles !== undefined
      ? sanitizeDoctorProfiles(req.body.doctorProfiles, db.settings.doctorProfiles)
      : db.settings.doctorProfiles;

    const nextSettings: StoreSettings = {
      showProductsOnWebsite:
        typeof req.body?.showProductsOnWebsite === 'boolean'
          ? req.body.showProductsOnWebsite
          : db.settings.showProductsOnWebsite ?? true,
      shippingCharge: Math.max(0, Number(req.body?.shippingCharge ?? db.settings.shippingCharge)),
      freeShippingThreshold: Math.max(
        0,
        Number(req.body?.freeShippingThreshold ?? db.settings.freeShippingThreshold),
      ),
      shippingTiers: Array.isArray(req.body?.shippingTiers)
        ? sanitizeShippingTiers(req.body.shippingTiers)
        : db.settings.shippingTiers,
      taxRatePercent: Math.max(0, Number(req.body?.taxRatePercent ?? db.settings.taxRatePercent)),
      codEnabled: Boolean(req.body?.codEnabled ?? db.settings.codEnabled),
      clinicHours: sanitizeText(req.body?.clinicHours || db.settings.clinicHours, 200),
      clinicAddress: sanitizeText(req.body?.clinicAddress || db.settings.clinicAddress, 300),
      googleMapsUrl: sanitizeText(req.body?.googleMapsUrl || db.settings.googleMapsUrl, 300),
      impactStats:
        sanitizedStats && sanitizedStats.length > 0
          ? sanitizedStats
          : db.settings.impactStats && db.settings.impactStats.length > 0
          ? db.settings.impactStats
          : DEFAULT_IMPACT_STATS,
      featuredProductIds:
        sanitizedFeatured !== null
          ? sanitizedFeatured
          : Array.isArray(db.settings.featuredProductIds)
          ? db.settings.featuredProductIds
          : ['prod-acid-shanti', 'prod-ashwagandha-ghan-tablet', 'prod-blissmaya'],
      comingSoon:
        req.body?.comingSoon && typeof req.body.comingSoon === 'object'
          ? {
              enabled: Boolean(req.body.comingSoon.enabled ?? true),
              count: 1 as const,
              headlineTop:
                sanitizeText(req.body.comingSoon.headlineTop, 120) || 'A NEW HERBAL FORMULA IS',
              headlineAccent:
                sanitizeText(req.body.comingSoon.headlineAccent, 80) || 'COMING SOON',
              subtitle:
                sanitizeText(req.body.comingSoon.subtitle, 220) ||
                'Rooted in Ayurveda. Crafted with care.',
              badgeText: sanitizeText(req.body.comingSoon.badgeText, 40) || 'COMING SOON',
              ctaText: sanitizeText(req.body.comingSoon.ctaText, 40) || 'Notify Me',
              imageUrls: Array.isArray(req.body.comingSoon.imageUrls)
                ? req.body.comingSoon.imageUrls
                    .map((u: unknown) => sanitizeText(u, 500))
                    .filter(Boolean)
                    .slice(0, 1)
                : (db.settings.comingSoon?.imageUrls || []).slice(0, 1),
              productIds: Array.isArray(req.body.comingSoon.productIds)
                ? req.body.comingSoon.productIds
                    .map((id: unknown) => sanitizeText(id, 120))
                    .filter(Boolean)
                    .slice(0, 1)
                : [],
            }
          : db.settings.comingSoon,
      doctorSchedules: nextSchedules,
      doctorPhotos: nextDoctorPhotos,
      ...(nextDoctorProfiles ? { doctorProfiles: nextDoctorProfiles } : {}),
      ...(req.body?.aboutUs && typeof req.body.aboutUs === 'object'
        ? {
            aboutUs: sanitizeAboutUsConfig(req.body.aboutUs, db.settings.aboutUs),
          }
        : db.settings.aboutUs
        ? { aboutUs: db.settings.aboutUs }
        : {}),
      ...(req.body?.termsContent && typeof req.body.termsContent === 'object'
        ? {
            termsContent: sanitizeTermsConfig(req.body.termsContent, db.settings.termsContent),
          }
        : db.settings.termsContent
        ? { termsContent: db.settings.termsContent }
        : {}),
      ...(req.body?.policiesContent && typeof req.body.policiesContent === 'object'
        ? {
            policiesContent: sanitizePoliciesContent(
              req.body.policiesContent,
              db.settings.policiesContent,
            ),
          }
        : db.settings.policiesContent
        ? { policiesContent: db.settings.policiesContent }
        : {}),
    };
    db.settings = nextSettings;
    saveDb(db);
    return res.json({ settings: nextSettings });
  });

  app.post('/api/admin/coupons', requireAdmin, (req, res) => {
    const db = getDb();
    const code = sanitizeText(req.body?.code, 30).toUpperCase();
    if (!code) return res.status(400).json({ error: 'Coupon code is required.' });
    const coupon: CouponCode = {
      code,
      type: req.body?.type === 'flat' ? 'flat' : 'percent',
      value: Math.max(1, Number(req.body?.value || 10)),
      minSubtotal: Math.max(0, Number(req.body?.minSubtotal || 0)),
      active: Boolean(req.body?.active ?? true),
      scope: req.body?.scope === 'consultation' ? 'consultation' : 'checkout',
    };
    db.coupons = db.coupons.filter((c) => c.code !== code);
    db.coupons.push(coupon);
    saveDb(db);
    return res.status(201).json({ coupons: db.coupons });
  });

  app.delete('/api/admin/coupons/:code', requireAdmin, (req, res) => {
    const db = getDb();
    db.coupons = db.coupons.filter((c) => c.code !== req.params.code.toUpperCase());
    saveDb(db);
    return res.json({ coupons: db.coupons });
  });

  app.post('/api/admin/articles', requireStaff(['journal:manage']), (req, res) => {
    const db = getDb();
    const title = sanitizeText(req.body?.title, 160);
    const excerpt = sanitizeText(req.body?.excerpt, 400);
    const bodyText = sanitizeText(req.body?.body, 5000);
    if (!title || !excerpt || !bodyText) {
      return res.status(400).json({ error: 'Title, excerpt, and article content are required.' });
    }
    const slug = title
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/(^-|-$)/g, '');
    const article: JournalArticle = {
      id: `art-${crypto.randomUUID().slice(0, 8)}`,
      slug: `${slug}-${crypto.randomBytes(2).toString('hex')}`,
      title,
      category: sanitizeText(req.body?.category || 'Ayurvedic Education', 60),
      readTime: sanitizeText(req.body?.readTime || '4 min read', 20),
      publishedDate: new Date().toLocaleDateString('en-US', { month: 'long', year: 'numeric' }),
      excerpt,
      content: bodyText.split(/\n\n+/).filter(Boolean),
      author: 'Atmiya Ayurveda Editorial',
      imageUrl: typeof req.body?.imageUrl === 'string' && req.body.imageUrl.trim() ? sanitizeText(req.body.imageUrl, 500) : undefined,
    };
    db.articles.unshift(article);
    saveDb(db);
    return res.status(201).json({ articles: db.articles, article });
  });

  app.put('/api/admin/articles/:id', requireStaff(['journal:manage']), (req, res) => {
    const db = getDb();
    const target = db.articles.find((a) => a.id === req.params.id);
    if (!target) {
      return res.status(404).json({ error: 'Article not found.' });
    }
    if (typeof req.body?.title === 'string' && req.body.title.trim()) {
      target.title = sanitizeText(req.body.title, 160);
    }
    if (typeof req.body?.category === 'string') {
      target.category = sanitizeText(req.body.category, 60);
    }
    if (typeof req.body?.excerpt === 'string' && req.body.excerpt.trim()) {
      target.excerpt = sanitizeText(req.body.excerpt, 400);
    }
    if (typeof req.body?.body === 'string' && req.body.body.trim()) {
      target.content = sanitizeText(req.body.body, 5000).split(/\n\n+/).filter(Boolean);
    }
    if (typeof req.body?.readTime === 'string') {
      target.readTime = sanitizeText(req.body.readTime, 20);
    }
    if (req.body?.imageUrl !== undefined) {
      target.imageUrl = typeof req.body.imageUrl === 'string' && req.body.imageUrl.trim() ? sanitizeText(req.body.imageUrl, 500) : undefined;
    }
    saveDb(db);
    return res.json({ article: target, articles: db.articles });
  });

  app.delete('/api/admin/articles/:id', requireStaff(['journal:manage']), (req, res) => {
    const db = getDb();
    db.articles = db.articles.filter((a) => a.id !== req.params.id);
    saveDb(db);
    return res.json({ articles: db.articles });
  });

  const httpServer = http.createServer(app);

  // ---------- SEO ENDPOINTS & LEGACY REDIRECTS ----------
  app.use((req, res, next) => {
    if (req.method !== 'GET' && req.method !== 'HEAD') return next();
    const target = getLegacyRedirectTarget(req.path);
    if (target && target !== req.path) {
      return res.redirect(301, target);
    }
    return next();
  });

  app.get('/robots.txt', (_req, res) => {
    res.setHeader('Cache-Control', 'public, max-age=3600');
    return res.type('text/plain; charset=utf-8').send(buildRobotsTxt());
  });

  app.get('/sitemap.xml', (_req, res) => {
    const db = getDb();
    res.setHeader('Cache-Control', 'public, max-age=300');
    return res
      .type('application/xml; charset=utf-8')
      .send(
        buildSitemapXml({
          products: db.products,
          articles: db.articles,
          settings: db.settings,
        })
      );
  });

  app.get('/llms.txt', (_req, res) => {
    const db = getDb();
    res.setHeader('Cache-Control', 'public, max-age=300');
    return res
      .type('text/plain; charset=utf-8')
      .send(
        buildLlmsTxt({
          products: db.products,
          articles: db.articles,
          doctors: getMergedDoctors(db),
          settings: db.settings,
        })
      );
  });

  // ---------- VITE DEV MIDDLEWARE OR PRODUCTION STATIC ----------
  if (process.env.NODE_ENV !== 'production') {
    if (process.env.DISABLE_HMR === 'true') {
      app.get('/@vite/client', (_req, res) => {
        res.type('application/javascript').send(`
const sheetsMap = new Map();
export function updateStyle(id, content) {
  let style = sheetsMap.get(id);
  if (!style) {
    style = document.createElement('style');
    style.setAttribute('type', 'text/css');
    style.setAttribute('data-vite-dev-id', id);
    style.textContent = content;
    document.head.appendChild(style);
  } else {
    style.textContent = content;
  }
  sheetsMap.set(id, style);
}
export function removeStyle(id) {
  const style = sheetsMap.get(id);
  if (style && style.parentNode) {
    style.parentNode.removeChild(style);
    sheetsMap.delete(id);
  }
}
export function createHotContext() {
  return {
    data: {},
    accept() {},
    acceptExports() {},
    dispose() {},
    prune() {},
    decline() {},
    invalidate() {},
    on() {},
    off() {},
    send() {},
  };
}
export function injectQuery(url) { return url; }
const BaseEl = typeof HTMLElement !== 'undefined' ? HTMLElement : class {};
export class ErrorOverlay extends BaseEl {}
`);
      });
    }

    const { createServer: createViteServer } = await import('vite');
    const hmrOption = process.env.DISABLE_HMR === 'true' ? false : { server: httpServer };
    const vite = await createViteServer({
      server: { middlewareMode: true, hmr: hmrOption },
      appType: 'spa',
    });
    app.use((req, res, next) => {
      if (
        req.path.startsWith('/src/') ||
        req.path === '/' ||
        (!req.path.startsWith('/api/') && req.headers.accept?.includes('text/html'))
      ) {
        const origSetHeader = res.setHeader.bind(res);
        res.setHeader = ((name: string, value: number | string | readonly string[]) => {
          if (name.toLowerCase() === 'cache-control') {
            return origSetHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
          }
          return origSetHeader(name, value);
        }) as typeof res.setHeader;
        origSetHeader('Cache-Control', 'no-store, no-cache, must-revalidate');
      }
      next();
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    const distIndexPath = path.join(distDir, 'index.html');
    app.use(express.static(distDir, { index: false }));
    app.get('*', (req, res) => {
      try {
        const html = fs.readFileSync(distIndexPath, 'utf-8');
        const db = getDb();
        const seo = resolveSeoForRoute(req.path, {
          products: db.products,
          articles: db.articles,
          doctors: getMergedDoctors(db),
          settings: db.settings,
        });
        const injected = injectSeoIntoHtml(html, seo);
        res.setHeader('Cache-Control', 'no-cache');
        if (seo.statusCode === 404) {
          res.setHeader('X-Robots-Tag', 'noindex, nofollow');
        }
        return res.status(seo.statusCode).type('text/html; charset=utf-8').send(injected);
      } catch {
        return res.sendFile(distIndexPath);
      }
    });
  }

  app.use((err: { type?: string; status?: number; message?: string }, _req: Request, res: Response, next: NextFunction) => {
    if (err?.type === 'entity.too.large' || err?.status === 413) {
      return res.status(413).json({ error: 'Uploaded file or request is too large (maximum 8 MB).' });
    }
    if (err) {
      return res.status(err.status || 500).json({ error: 'Request could not be processed.' });
    }
    return next();
  });

  httpServer.requestTimeout = 30_000;
  httpServer.headersTimeout = 15_000;
  let shipmentSyncRunning = false;
  const syncShipments = async () => {
    if (shipmentSyncRunning) return;
    shipmentSyncRunning = true;
    try {
      for (const order of getDb().orders) {
        if (!isActiveShipment(order) && !hasPendingShipmentNotification(order)) continue;
        await updateLocalShipment(order.id).catch((error) => {
          console.error('Scheduled shipment sync failed for order', order.id, error);
        });
      }
    } finally {
      shipmentSyncRunning = false;
    }
  };
  const shipmentSyncTimer = setInterval(() => void syncShipments(), SHIPROCKET_SYNC_INTERVAL);
  shipmentSyncTimer.unref();
  httpServer.once('close', () => clearInterval(shipmentSyncTimer));
  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Atmiya Ayurveda server running on http://0.0.0.0:${PORT}`);
    if (process.env.NODE_ENV === 'production') void syncShipments();
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
