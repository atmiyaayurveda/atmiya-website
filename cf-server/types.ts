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

export interface D1PreparedStatement {
  bind(...values: unknown[]): D1PreparedStatement;
  first<T = Record<string, unknown>>(colName?: string): Promise<T | null>;
  run<T = unknown>(): Promise<{ success: boolean; meta: Record<string, unknown>; results?: T[] }>;
  all<T = Record<string, unknown>>(): Promise<{ success: boolean; results: T[]; meta: Record<string, unknown> }>;
}

export interface D1Database {
  prepare(query: string): D1PreparedStatement;
  batch<T = unknown>(statements: D1PreparedStatement[]): Promise<Array<{ success: boolean; results?: T[] }>>;
}

export interface Env {
  DB?: D1Database;
  ASSETS?: { fetch: (request: Request | string) => Promise<Response> };
  APP_URL?: string;
  PUBLIC_URL?: string;
  SESSION_SECRET?: string;
  GEMINI_API_KEY?: string;
  ADMIN_ID?: string;
  ADMIN_PASSCODE?: string;
  FIREBASE_SERVICE_ACCOUNT_JSON?: string;
  FIREBASE_CLIENT_EMAIL?: string;
  FIREBASE_PRIVATE_KEY?: string;
  CASHFREE_ENV?: string;
  CASHFREE_APP_ID?: string;
  CASHFREE_SECRET_KEY?: string;
  CASHFREE_WEBHOOK_SECRET?: string;
  ORDER_NOTIFICATION_EMAIL?: string;
  RESEND_API_KEY?: string;
  SMTP_FROM?: string;
  EMAIL_NOTIFICATION_WEBHOOK_URL?: string;
  WHATSAPP_API_TOKEN?: string;
  WHATSAPP_PHONE_NUMBER_ID?: string;
  BUSINESS_WHATSAPP_NUMBER?: string;
  WHATSAPP_API_KEY?: string;
  WHATSAPP_SECRET_KEY?: string;
  WHATSAPP_ORDER_TEMPLATE?: string;
  WHATSAPP_CONSULT_TEMPLATE?: string;
  SHIPROCKET_EMAIL?: string;
  SHIPROCKET_PASSWORD?: string;
  SHIPROCKET_TOKEN?: string;
  SHIPROCKET_WEBHOOK_SECRET?: string;
  SHIPROCKET_PICKUP_LOCATION?: string;
  SHIPROCKET_PROXY_URL?: string;
  SHIPROCKET_FORWARD_WEBHOOK_URL?: string;
}

export interface PagesContext<P = Record<string, string | string[]>> {
  request: Request;
  env: Env;
  params: P;
  waitUntil?: (promise: Promise<unknown>) => void;
  next?: () => Promise<Response>;
}

export interface StoredUser extends CustomerUser {
  passwordHash: string;
  passwordUpdatedAt?: string;
  resetToken?: string;
  resetExpiresAt?: number;
  authProvider?: 'google' | 'password' | 'admin_created';
}

export interface StoredStaffUser extends StaffMember {
  passwordHash: string;
  passwordUpdatedAt?: string;
  resetToken?: string;
  resetExpiresAt?: number;
}

export interface AdminConfigRecord {
  adminId: string | null;
  adminPasswordHash: string | null;
  updatedAt?: string;
  resetToken?: string;
  resetExpiresAt?: number;
}

export interface TokenPayload {
  sub: string;
  role: 'customer' | 'admin' | 'manager';
  email?: string;
  name?: string;
  iat: number;
  exp: number;
}

export interface SnapshotState {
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
}

export const ALL_STAFF_PERMISSIONS: StaffPermission[] = [
  'products:create',
  'products:edit',
  'products:delete',
  'orders:view',
  'orders:status',
  'enquiries:manage',
  'journal:manage',
];

export const BOOTSTRAP_ADMIN_EMAILS = ['qaah720@gmail.com', 'atmiyaayurveda@gmail.com'];
