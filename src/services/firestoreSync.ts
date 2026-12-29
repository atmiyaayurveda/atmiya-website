import { auth, isBootstrapAdminEmail } from '../firebase.ts';
import type {
  ConsultationEnquiry,
  CouponCode,
  CustomerUser,
  JournalArticle,
  OrderRecord,
  Product,
  SlotLockRecord,
  StaffMember,
  StoreSettings,
} from '../types.ts';

export type StoredCustomerSync = CustomerUser & {
  authProvider?: 'google' | 'password' | 'admin_created';
  passwordHash?: string;
  passwordUpdatedAt?: string;
};
export type StoredStaffSync = StaffMember & {
  passwordHash?: string;
};
export interface AdminCredentialsSync {
  adminId: string | null;
  adminPasswordHash: string | null;
  updatedAt?: string;
}

export interface HydrateSnapshotPayload {
  products?: Product[];
  articles?: JournalArticle[];
  settings?: StoreSettings;
  coupons?: CouponCode[];
  users?: StoredCustomerSync[];
  staffUsers?: StoredStaffSync[];
  orders?: OrderRecord[];
  enquiries?: ConsultationEnquiry[];
  adminCredentials?: AdminCredentialsSync;
}

export function isVerifiedAdminSignedIn(): boolean {
  const user = auth.currentUser;
  return Boolean(user && user.emailVerified && isBootstrapAdminEmail(user.email));
}

// All database operations are now served by Cloudflare D1 via /api/* endpoints.
// These compatibility shims prevent legacy client-side Firestore calls or 429 quota errors.

export async function fetchPublicCatalogFromFirestore(): Promise<{
  products: Product[];
  articles: JournalArticle[];
  settings: StoreSettings | null;
}> {
  return { products: [], articles: [], settings: null };
}

export async function uploadProductImageToFirestore(
  _imageId: string,
  _compressed: { dataUrl: string },
): Promise<string> {
  return '';
}

export async function saveProductToFirestore(_p: Product): Promise<void> {}
export async function deleteProductFromFirestore(_productId: string): Promise<void> {}
export async function saveArticleToFirestore(_article: JournalArticle): Promise<void> {}
export async function deleteArticleFromFirestore(_articleId: string): Promise<void> {}
export async function saveSettingsToFirestore(_settings: StoreSettings): Promise<void> {}
export async function saveCouponToFirestore(_coupon: CouponCode): Promise<void> {}
export async function deleteCouponFromFirestore(_code: string): Promise<void> {}
export async function saveAdminCredentialsToFirestore(_creds: AdminCredentialsSync): Promise<void> {}
export async function saveCustomerToFirestore(
  _customer: StoredCustomerSync,
  _authProvider?: string,
): Promise<void> {}

export async function fetchCustomerOwnOrdersFromFirestore(_uid: string): Promise<OrderRecord[]> {
  return [];
}

export async function fetchCustomerOwnConsultationsFromFirestore(
  _uid: string,
): Promise<ConsultationEnquiry[]> {
  return [];
}

export async function saveStaffUserToFirestore(_staff: StoredStaffSync): Promise<void> {}
export async function deleteStaffUserFromFirestore(_staffId: string): Promise<void> {}
export async function saveOrderToFirestore(_order: OrderRecord): Promise<void> {}
export async function saveConsultationToFirestore(_enq: ConsultationEnquiry): Promise<void> {}
export async function saveSlotLockToFirestore(_lock: SlotLockRecord): Promise<void> {}
export async function deleteSlotLockFromFirestore(_lockId: string): Promise<void> {}

export async function syncAdminDatabaseWithFirestore(localState: {
  products: Product[];
  articles: JournalArticle[];
  settings: StoreSettings | null;
  coupons: CouponCode[];
  users: StoredCustomerSync[];
  staffUsers: StoredStaffSync[];
  orders: OrderRecord[];
  enquiries: ConsultationEnquiry[];
  adminCredentials?: AdminCredentialsSync;
}): Promise<HydrateSnapshotPayload> {
  return {
    products: localState.products,
    articles: localState.articles,
    settings: localState.settings || undefined,
    coupons: localState.coupons,
    users: localState.users,
    staffUsers: localState.staffUsers,
    orders: localState.orders,
    enquiries: localState.enquiries,
    adminCredentials: localState.adminCredentials,
  };
}
