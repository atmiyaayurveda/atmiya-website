export type ProductCategory =
  | 'Digestive Wellness'
  | 'Mind & Emotional Well-being'
  | "Women's Wellness"
  | 'Respiratory Wellness'
  | 'Skin & Hair Care'
  | 'Daily Wellness'
  | 'Herbal Oils';

export interface Product {
  id: string;
  slug: string;
  name: string;
  category: ProductCategory;
  packSize: string;
  shortDescription: string;
  fullDescription: string;
  price: number | null; // null renders [ADD PRICE] and disables checkout
  inStock: boolean;
  stockCount: number;
  imageUrl: string | null; // null renders clearly marked official packaging placeholder
  model3dUrl?: string | null; // optional .glb 3D model path or uploaded URL
  galleryUrls: string[];
  ingredients: string;
  usageInstructions: string;
  storageInstructions: string;
  precautions: string;
  requiresConsultation: boolean;
  labTestedHeavyMetals: boolean;
  noPreservatives: boolean;
  coaUrl?: string;
  hasBatchCoa?: boolean;
  extractFootnote?: string;
  countryOfOrigin?: string;
  published?: boolean; // when true (or undefined for legacy data) the product is live on the public site; false hides it
  featuredHerbId?: string;
  manufacturer?: string;
  marketer?: string;
  ayushLicense?: string;
  legalSellerName?: string;
  sellerAddress?: string;
  gstin?: string;
  taxInclusiveText?: string;
  reviews?: Array<{ author: string; rating: number; comment: string; date?: string }>;
  updatedAt: string;
}

/** A product is visible on the public site unless it has been explicitly unpublished. */
export function isProductVisible(p: Product): boolean {
  return p.published !== false;
}

export interface HerbSpecimen {
  id: string;
  commonName: string;
  botanicalName: string;
  plantPartUsed: string;
  traditionalContext: string;
  associatedProductSlug: string | null;
  associatedProductName: string | null;
  visualVariant: 'ashwagandha' | 'brahmi' | 'guduchi' | 'jatamansi' | 'pudina' | 'tulsi' | 'turmeric';
}

export interface DoctorProfile {
  id: string;
  name: string;
  role: string;
  title: string;
  qualifications: string[];
  bio: string;
  consultationFocus: string[];
  photoUrl: string | null;
}

export interface JournalArticle {
  id: string;
  slug: string;
  title: string;
  category: string;
  readTime: string;
  publishedDate: string;
  excerpt: string;
  content: string[];
  author: string;
  imageUrl?: string;
}

export interface CartItem {
  productId: string;
  quantity: number;
}

export interface SavedAddress {
  id: string;
  label: string;
  fullName: string;
  phone: string;
  houseNo: string;
  street: string;
  landmark?: string;
  pinCode: string;
  city: string;
  state: string;
  country: string;
  isPrimary?: boolean;
}

export interface CustomerUser {
  id: string;
  name: string;
  email: string;
  phone: string;
  gender?: string;
  dob?: string;
  addresses: SavedAddress[];
  wishlist: string[];
  createdAt: string;
}

export interface OrderItemSnapshot {
  productId: string;
  name: string;
  packSize: string;
  unitPrice: number;
  quantity: number;
  lineTotal: number;
  imageUrl?: string | null;
}

export const ORDER_STATUSES = [
  'Pending Payment', 'Confirmed', 'Preparing', 'Dispatched', 'In Transit',
  'Out for Delivery', 'Delivered', 'Cancelled', 'Payment Failed',
] as const;

export type OrderStatus = (typeof ORDER_STATUSES)[number];

export interface OrderStatusNotification {
  status: OrderStatus;
  emailSent: boolean;
  whatsappSent: boolean;
  retryAfter: number;
}

export type PaymentMethod = 'cashfree' | 'cod';

export type NotificationDeliveryStatus = {
  businessEmail: 'sent' | 'not_configured';
  customerEmail: 'sent' | 'not_configured';
  whatsapp: 'sent' | 'not_configured';
  whatsappError?: string;
};

export interface OrderRecord {
  id: string;
  reference: string;
  userId: string | null;
  customer: {
    fullName: string;
    phone: string;
    email: string;
    shippingAddress: {
      houseNo: string;
      street: string;
      landmark?: string;
      pinCode: string;
      city: string;
      state: string;
      country: string;
    };
    billingAddressDifferent: boolean;
    billingAddress?: string;
    orderNotes?: string;
  };
  items: OrderItemSnapshot[];
  subtotal: number;
  discountAmount: number;
  couponCode: string | null;
  shippingCharge: number;
  taxAmount: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: 'pending' | 'paid' | 'failed' | 'cod_pending';
  cashfreeOrderId?: string;
  cashfreePaymentId?: string;
  status: OrderStatus;
  notificationStatus: NotificationDeliveryStatus & { statusUpdate?: OrderStatusNotification };
  shiprocket?: {
    orderId?: number | string;
    shipmentId?: number | string;
    awbCode?: string;
    courierName?: string;
    status?: string;
    weightKg?: number;
    lengthCm?: number;
    breadthCm?: number;
    heightCm?: number;
    pushedAt?: string;
    statusNotification?: OrderStatusNotification;
  };
  createdAt: string;
  updatedAt: string;
}

export type ConsultationMode = 'in-person' | 'video';

export interface ConsultationEnquiry {
  id: string;
  reference: string;
  userId?: string | null;
  fullName: string;
  phone: string;
  email: string;
  city: string;
  dateOfBirth?: string;
  consultationType: string;
  consultationMode?: ConsultationMode;
  isFollowUp?: boolean;
  doctorId?: 'doc-sahaj' | 'doc-pranita';
  doctorName?: string;
  preferredDate: string;
  timeSlot?: string;
  feeAmount?: number;
  originalFeeAmount?: number;
  couponCode?: string | null;
  discountAmount?: number;
  paymentMethod?: 'cashfree';
  paymentStatus?: 'pending' | 'paid' | 'failed';
  cashfreeOrderId?: string;
  cashfreePaymentId?: string;
  slotLockedUntil?: string;
  notificationDelivery?: 'sent' | 'not_configured';
  message: string;
  status:
    | 'Enquiry Received (Pending Clinic Review)'
    | 'Pending Payment'
    | 'Confirmed (Slot Booked)'
    | 'Scheduled by Clinic'
    | 'Completed'
    | 'Cancelled'
    | 'Payment Failed'
    | 'Closed';
  createdAt: string;
  updatedAt?: string;
}

export interface SlotLockRecord {
  id: string;
  doctorId: 'doc-sahaj' | 'doc-pranita';
  date: string;
  timeSlot: string;
  lockedUntil: string;
  lockedUntilMs: number;
  enquiryReference: string;
  createdAt: string;
}

export interface DoctorScheduleConfig {
  doctorId: 'doc-sahaj' | 'doc-pranita';
  availableDays: number[]; // 0 (Sun) - 6 (Sat)
  slots: string[];
  blockedDates: string[]; // YYYY-MM-DD leave/off dates
  blockedSlots?: Record<string, string[]>; // per-date disabled slots
}

export interface CouponCode {
  code: string;
  type: 'percent' | 'flat';
  value: number;
  minSubtotal: number;
  active: boolean;
  scope?: 'checkout' | 'consultation';
}

export interface ImpactStatItem {
  id: string;
  value: string;
  label: string;
}

export interface ComingSoonConfig {
  enabled: boolean;
  count: 1 | 2 | 3;
  headlineTop: string;
  headlineAccent: string;
  subtitle: string;
  badgeText: string;
  ctaText: string;
  imageUrls?: string[];
  productIds?: string[];
}

export interface DoctorProfileOverride {
  name?: string;
  role?: string;
  title?: string;
  qualifications?: string[];
  bio?: string;
  consultationFocus?: string[];
  photoUrl?: string | null;
}

export interface AboutUsStepItem {
  title: string;
  body: string;
}

export interface AboutUsConfig {
  eyebrow: string;
  heroTitle: string;
  heroTitleAccent: string;
  heroSubtitle: string;
  whoWeAreHeading: string;
  whoWeAreTitle: string;
  whoWeAreBody: string;
  consultationStepsHeading: string;
  consultationSteps: AboutUsStepItem[];
  uniqueHeading: string;
  uniquePoints: AboutUsStepItem[];
  visionTitle: string;
  visionText: string;
  missionTitle: string;
  missionText: string;
  firstVisitHeading: string;
  firstVisitIntro: string;
  whatToExpect: string[];
  fivePointHeading: string;
  fivePointIntro: string;
  fivePointSteps: AboutUsStepItem[];
  feesHeading: string;
  feesNote: string;
  feeTiers: string[];
  whyChooseHeading: string;
  whyChooseIntro: string;
  whyChoosePoints: AboutUsStepItem[];
  sahajBio: string;
  pranitaBio: string;
}

export interface TermsSectionItem {
  heading: string;
  body: string;
}

export interface TermsConfig {
  eyebrow: string;
  title: string;
  lastUpdated: string;
  sections: TermsSectionItem[];
}

export type PolicyPageKey =
  | 'privacy'
  | 'terms'
  | 'shipping'
  | 'refund'
  | 'cancellation'
  | 'disclaimer';

export type PoliciesContentConfig = Partial<Record<PolicyPageKey, string>>;

export interface ShippingTier {
  maxProducts: number;
  prepaidCharge: number;
  codCharge: number;
}

export interface GalleryItem {
  id: string;
  mediaType: 'image' | 'video';
  url: string;
  title: string;
  caption?: string;
  personName?: string;
  category: 'Testimonial' | 'Clinic & Care' | 'Formulations' | 'Events';
  published: boolean;
  createdAt: string;
}

export interface StoreSettings {
  showProductsOnWebsite?: boolean;
  apothecaryMode?: 'products' | 'preorder';
  apothecaryPreorderDate?: string;
  apothecaryPreorderHeadline?: string;
  apothecaryPreorderSubtitle?: string;
  galleryItems?: GalleryItem[];
  shippingCharge: number;
  freeShippingThreshold: number;
  shippingTiers?: ShippingTier[];
  taxRatePercent: number;
  codEnabled: boolean;
  clinicHours: string;
  clinicAddress: string;
  googleMapsUrl: string;
  impactStats?: ImpactStatItem[];
  featuredProductIds?: string[];
  comingSoon?: ComingSoonConfig;
  doctorSchedules?: DoctorScheduleConfig[];
  doctorPhotos?: Partial<Record<'doc-sahaj' | 'doc-pranita', string | null>>;
  doctorProfiles?: Partial<Record<'doc-sahaj' | 'doc-pranita', DoctorProfileOverride>>;
  aboutUs?: AboutUsConfig;
  termsContent?: TermsConfig;
  policiesContent?: PoliciesContentConfig;
}

export interface TestimonialVideo {
  id: string;
  patientName: string;
  title: string;
  videoUrl: string;
  thumbnailUrl?: string;
  consented: boolean;
}

export type StaffPermission =
  | 'products:create'
  | 'products:edit'
  | 'products:delete'
  | 'orders:view'
  | 'orders:status'
  | 'enquiries:manage'
  | 'journal:manage';

export interface StaffMember {
  id: string;
  username: string;
  name: string;
  active: boolean;
  permissions: StaffPermission[];
  createdAt: string;
  updatedAt: string;
}

export interface StaffSessionInfo {
  role: 'admin' | 'manager';
  identifier: string;
  name: string;
  permissions: StaffPermission[];
}

export interface AssessmentStandardScoreRow {
  sectionId: string;
  title: string;
  score: number;
  answered: number;
  total: number;
  label: string;
}

export interface AssessmentAyurvedicReport {
  prakritiType: string;
  vataPct: number;
  pittaPct: number;
  kaphaPct: number;
  agniType: string;
  ojasPresent: number;
  ojasTotal: number;
  ojasStatus: string;
  saraRows: { group: string; present: number; total: number; pct: number; grade: string }[];
}

export interface SavedAssessmentResult {
  id: string;
  userId?: string | null;
  userName: string;
  userEmail?: string;
  assessmentId: string;
  assessmentTitle: string;
  scoringMode: 'ayurvedic' | 'inverse' | 'direct_with_reverse';
  participant: {
    name: string;
    dob?: string;
    age?: string;
    gender?: string;
    location?: string;
    contact?: string;
    allergies?: string;
    notes?: string;
  };
  summaryText: string;
  standardScores?: AssessmentStandardScoreRow[];
  ayurvedicReport?: AssessmentAyurvedicReport;
  createdAt: string;
}


