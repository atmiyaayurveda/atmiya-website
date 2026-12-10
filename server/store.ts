import crypto from 'crypto';
import fs from 'fs';
import path from 'path';
import type {
  ConsultationEnquiry,
  CouponCode,
  CustomerUser,
  JournalArticle,
  OrderRecord,
  Product,
  SavedAssessmentResult,
  SlotLockRecord,
  StaffMember,
  StaffPermission,
  StoreSettings,
} from '../src/types.ts';
import {
  INITIAL_ARTICLES,
  INITIAL_COUPONS,
  INITIAL_PRODUCTS,
  INITIAL_SETTINGS,
} from './seedData.ts';

export const ALL_STAFF_PERMISSIONS: StaffPermission[] = [
  'products:create',
  'products:edit',
  'products:delete',
  'orders:view',
  'orders:status',
  'enquiries:manage',
  'journal:manage',
];

export interface StoredUser extends CustomerUser {
  passwordHash: string;
  passwordUpdatedAt?: string;
  resetToken?: string;
  resetExpiresAt?: number;
}

export interface StoredStaffUser extends StaffMember {
  passwordHash: string;
  passwordUpdatedAt?: string;
  resetToken?: string;
  resetExpiresAt?: number;
}

export interface DatabaseState {
  products: Product[];
  articles: JournalArticle[];
  orders: OrderRecord[];
  enquiries: ConsultationEnquiry[];
  slotLocks: SlotLockRecord[];
  coupons: CouponCode[];
  assessmentResults: SavedAssessmentResult[];
  settings: StoreSettings;
  users: StoredUser[];
  staffUsers: StoredStaffUser[];
  adminId: string | null;
  adminPasswordHash: string | null;
  adminCredentialsUpdatedAt?: string;
  adminResetToken?: string;
  adminResetExpiresAt?: number;
  sessionSecret?: string;
}

const DATA_DIR = path.resolve(process.cwd(), 'data');
const STORE_PATH = path.join(DATA_DIR, 'store.json');

function ensureStoreFile(): DatabaseState {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(STORE_PATH)) {
    const initial: DatabaseState = {
      products: INITIAL_PRODUCTS,
      articles: INITIAL_ARTICLES,
      orders: [],
      enquiries: [],
      slotLocks: [],
      coupons: INITIAL_COUPONS,
      assessmentResults: [],
      settings: INITIAL_SETTINGS,
      users: [],
      staffUsers: [],
      adminId: null,
      adminPasswordHash: null,
      sessionSecret: crypto.randomBytes(32).toString('hex'),
    };
    fs.writeFileSync(STORE_PATH, JSON.stringify(initial, null, 2), 'utf-8');
    return initial;
  }

  try {
    const raw = fs.readFileSync(STORE_PATH, 'utf-8');
    const parsed = JSON.parse(raw) as Partial<DatabaseState>;
    const existingSessionSecret =
      typeof parsed.sessionSecret === 'string' && parsed.sessionSecret.length >= 32
        ? parsed.sessionSecret
        : crypto.randomBytes(32).toString('hex');
    const state: DatabaseState = {
      products: Array.isArray(parsed.products) && parsed.products.length > 0 ? parsed.products : INITIAL_PRODUCTS,
      articles: Array.isArray(parsed.articles) && parsed.articles.length > 0 ? parsed.articles : INITIAL_ARTICLES,
      orders: Array.isArray(parsed.orders) ? parsed.orders : [],
      enquiries: Array.isArray(parsed.enquiries) ? parsed.enquiries : [],
      slotLocks: Array.isArray(parsed.slotLocks) ? parsed.slotLocks : [],
      coupons: Array.isArray(parsed.coupons) ? parsed.coupons : INITIAL_COUPONS,
      assessmentResults: Array.isArray(parsed.assessmentResults) ? parsed.assessmentResults : [],
      settings: parsed.settings ? { ...INITIAL_SETTINGS, ...parsed.settings } : INITIAL_SETTINGS,
      users: Array.isArray(parsed.users) ? parsed.users : [],
      staffUsers: Array.isArray(parsed.staffUsers) ? parsed.staffUsers : [],
      adminId: typeof parsed.adminId === 'string' && parsed.adminId.trim() ? parsed.adminId.trim() : null,
      adminPasswordHash: typeof parsed.adminPasswordHash === 'string' ? parsed.adminPasswordHash : null,
      adminCredentialsUpdatedAt:
        typeof parsed.adminCredentialsUpdatedAt === 'string' ? parsed.adminCredentialsUpdatedAt : undefined,
      adminResetToken: typeof parsed.adminResetToken === 'string' ? parsed.adminResetToken : undefined,
      adminResetExpiresAt:
        typeof parsed.adminResetExpiresAt === 'number' ? parsed.adminResetExpiresAt : undefined,
      sessionSecret: existingSessionSecret,
    };
    if (!parsed.sessionSecret) {
      fs.writeFileSync(STORE_PATH, JSON.stringify(state, null, 2), 'utf-8');
    }
    return state;
  } catch {
    const fallback: DatabaseState = {
      products: INITIAL_PRODUCTS,
      articles: INITIAL_ARTICLES,
      orders: [],
      enquiries: [],
      slotLocks: [],
      coupons: INITIAL_COUPONS,
      assessmentResults: [],
      settings: INITIAL_SETTINGS,
      users: [],
      staffUsers: [],
      adminId: null,
      adminPasswordHash: null,
      sessionSecret: crypto.randomBytes(32).toString('hex'),
    };
    fs.writeFileSync(STORE_PATH, JSON.stringify(fallback, null, 2), 'utf-8');
    return fallback;
  }
}

let dbCache: DatabaseState = ensureStoreFile();

function getSessionSigningKey(): string {
  if (process.env.SESSION_SECRET && process.env.SESSION_SECRET.trim().length > 0) {
    return process.env.SESSION_SECRET.trim();
  }
  if (!dbCache.sessionSecret) {
    dbCache.sessionSecret = crypto.randomBytes(32).toString('hex');
  }
  return dbCache.sessionSecret;
}

export function getDb(): DatabaseState {
  return dbCache;
}

export function saveDb(next: DatabaseState): void {
  if (!next.sessionSecret && dbCache.sessionSecret) {
    next.sessionSecret = dbCache.sessionSecret;
  }
  dbCache = next;
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  const tmpPath = `${STORE_PATH}.${process.pid}.tmp`;
  fs.writeFileSync(tmpPath, JSON.stringify(next, null, 2), 'utf-8');
  fs.renameSync(tmpPath, STORE_PATH);
}

export function hashPassword(password: string): string {
  if (typeof password !== 'string' || password.length > 128) {
    throw new Error('Password exceeds maximum allowed length.');
  }
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password: string, storedHash: string): boolean {
  if (typeof password !== 'string' || password.length === 0 || password.length > 128) {
    return false;
  }
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, keyHex] = parts;
  if (!salt || !keyHex) return false;
  const keyBuf = Buffer.from(keyHex, 'hex');
  const derived = crypto.scryptSync(password, salt, 64);
  if (keyBuf.length !== derived.length) return false;
  return crypto.timingSafeEqual(keyBuf, derived);
}

export interface TokenPayload {
  sub: string;
  role: 'customer' | 'admin' | 'manager';
  iat: number;
  exp: number;
}

export function signToken(
  payload: Omit<TokenPayload, 'exp' | 'iat'>,
  ttlSeconds = 60 * 60 * 24 * 7,
): string {
  const nowSec = Math.floor(Date.now() / 1000);
  const fullPayload: TokenPayload = {
    ...payload,
    iat: nowSec,
    exp: nowSec + ttlSeconds,
  };
  const encoded = Buffer.from(JSON.stringify(fullPayload)).toString('base64url');
  const sig = crypto.createHmac('sha256', getSessionSigningKey()).update(encoded).digest('base64url');
  return `${encoded}.${sig}`;
}

export function verifyToken(token: string | undefined | null): TokenPayload | null {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;
  const [encoded, sig] = parts;
  if (!encoded || !sig) return null;
  const expectedSig = crypto.createHmac('sha256', getSessionSigningKey()).update(encoded).digest('base64url');
  const sigBuf = Buffer.from(sig);
  const expBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expBuf.length || !crypto.timingSafeEqual(sigBuf, expBuf)) {
    return null;
  }
  try {
    const parsed = JSON.parse(Buffer.from(encoded, 'base64url').toString('utf-8')) as TokenPayload;
    if (
      !parsed.sub ||
      !parsed.role ||
      typeof parsed.exp !== 'number' ||
      typeof parsed.iat !== 'number'
    ) {
      return null;
    }
    if (parsed.exp < Math.floor(Date.now() / 1000)) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function sanitizeUser(user: StoredUser): CustomerUser {
  return {
    id: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    gender: user.gender,
    dob: user.dob,
    addresses: user.addresses,
    wishlist: user.wishlist,
    createdAt: user.createdAt,
  };
}

export function sanitizeStaff(staff: StoredStaffUser): StaffMember {
  return {
    id: staff.id,
    username: staff.username,
    name: staff.name,
    active: staff.active,
    permissions: staff.permissions,
    createdAt: staff.createdAt,
    updatedAt: staff.updatedAt,
  };
}
