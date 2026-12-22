import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
} from 'firebase/firestore';
import { auth, db, handleFirestoreError, isBootstrapAdminEmail, OperationType } from '../firebase.ts';
import { compressImageToDataUrl } from '../utils/imageCompress.ts';
import { sanitizeShippingTiers } from '../utils/shipping.ts';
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

function toSafeId(raw: string): string {
  const cleaned = raw.replace(/[^a-zA-Z0-9_-]/g, '-').slice(0, 128);
  return cleaned || `doc-${Date.now()}`;
}

function tsToIso(val: unknown, fallback?: string): string {
  if (val && typeof val === 'object' && 'toDate' in val && typeof (val as { toDate: () => Date }).toDate === 'function') {
    return (val as { toDate: () => Date }).toDate().toISOString();
  }
  if (typeof val === 'string' && val.trim()) return val;
  return fallback || new Date().toISOString();
}

export function isVerifiedAdminSignedIn(): boolean {
  const user = auth.currentUser;
  return Boolean(user && user.emailVerified && isBootstrapAdminEmail(user.email));
}

// ==================== PUBLIC READS ====================

export async function fetchPublicCatalogFromFirestore(): Promise<{
  products: Product[];
  articles: JournalArticle[];
  settings: StoreSettings | null;
}> {
  const products: Product[] = [];
  const articles: JournalArticle[] = [];
  let settings: StoreSettings | null = null;

  try {
    const prodSnap = await getDocs(collection(db, 'products'));
    prodSnap.forEach((docSnap) => {
      const d = docSnap.data();
      products.push({
        id: String(d.id || docSnap.id),
        slug: String(d.slug || docSnap.id),
        name: String(d.name || ''),
        category: d.category,
        packSize: String(d.packSize || ''),
        shortDescription: String(d.shortDescription || ''),
        fullDescription: String(d.fullDescription || ''),
        price: typeof d.price === 'number' ? d.price : null,
        inStock: Boolean(d.inStock),
        stockCount: typeof d.stockCount === 'number' ? d.stockCount : 0,
        imageUrl: typeof d.imageUrl === 'string' && d.imageUrl ? d.imageUrl : null,
        model3dUrl: typeof d.model3dUrl === 'string' && d.model3dUrl ? d.model3dUrl : null,
        galleryUrls: Array.isArray(d.galleryUrls) ? d.galleryUrls : [],
        ingredients: String(d.ingredients || ''),
        usageInstructions: String(d.usageInstructions || ''),
        storageInstructions: String(d.storageInstructions || ''),
        precautions: String(d.precautions || ''),
        requiresConsultation: Boolean(d.requiresConsultation),
        labTestedHeavyMetals: Boolean(d.labTestedHeavyMetals),
        noPreservatives: Boolean(d.noPreservatives),
        published: d.published === false ? false : true,
        featuredHerbId: typeof d.featuredHerbId === 'string' ? d.featuredHerbId : undefined,
        updatedAt: tsToIso(d.updatedAt),
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'products');
  }

  try {
    const artSnap = await getDocs(collection(db, 'articles'));
    artSnap.forEach((docSnap) => {
      const d = docSnap.data();
      articles.push({
        id: String(d.id || docSnap.id),
        slug: String(d.slug || docSnap.id),
        title: String(d.title || ''),
        category: String(d.category || 'Ayurvedic Education'),
        readTime: String(d.readTime || '4 min read'),
        publishedDate: String(d.publishedDate || ''),
        excerpt: String(d.excerpt || ''),
        content: Array.isArray(d.content) ? d.content.map(String) : [],
        author: String(d.author || 'Atmiya Ayurveda Editorial'),
        imageUrl: typeof d.imageUrl === 'string' && d.imageUrl ? d.imageUrl : undefined,
      });
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'articles');
  }

  try {
    const setSnap = await getDoc(doc(db, 'settings', 'store'));
    if (setSnap.exists()) {
      const d = setSnap.data();
      const rawStats = Array.isArray(d.impactStats) ? d.impactStats : null;
      const parsedStats = rawStats
        ? rawStats
            .slice(0, 6)
            .map((item: unknown, idx: number) => {
              const rec = (item && typeof item === 'object' ? item : {}) as Record<string, unknown>;
              return {
                id: String(rec.id || `stat-${idx + 1}`).slice(0, 40),
                value: String(rec.value || '').slice(0, 24),
                label: String(rec.label || '').slice(0, 60),
              };
            })
            .filter((s) => s.value && s.label)
        : undefined;
      const rawPhotos =
        d.doctorPhotos && typeof d.doctorPhotos === 'object'
          ? (d.doctorPhotos as Record<string, unknown>)
          : null;
      const parsedDoctorPhotos: Partial<Record<'doc-sahaj' | 'doc-pranita', string | null>> | undefined =
        rawPhotos
          ? {
              'doc-sahaj':
                typeof rawPhotos['doc-sahaj'] === 'string' && rawPhotos['doc-sahaj'].trim()
                  ? rawPhotos['doc-sahaj'].trim().slice(0, 500)
                  : null,
              'doc-pranita':
                typeof rawPhotos['doc-pranita'] === 'string' && rawPhotos['doc-pranita'].trim()
                  ? rawPhotos['doc-pranita'].trim().slice(0, 500)
                  : null,
            }
          : undefined;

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
      const parsedDoctorProfiles =
        rawProfiles
          ? {
              ...(parseProfileOverride(rawProfiles['doc-sahaj'])
                ? { 'doc-sahaj': parseProfileOverride(rawProfiles['doc-sahaj']) }
                : {}),
              ...(parseProfileOverride(rawProfiles['doc-pranita'])
                ? { 'doc-pranita': parseProfileOverride(rawProfiles['doc-pranita']) }
                : {}),
            }
          : undefined;

      settings = {
        ...(typeof d.showProductsOnWebsite === 'boolean'
          ? { showProductsOnWebsite: d.showProductsOnWebsite }
          : {}),
        ...(d.apothecaryMode === 'preorder' || d.apothecaryMode === 'products'
          ? { apothecaryMode: d.apothecaryMode }
          : {}),
        ...(typeof d.apothecaryPreorderDate === 'string'
          ? { apothecaryPreorderDate: d.apothecaryPreorderDate }
          : {}),
        ...(typeof d.apothecaryPreorderHeadline === 'string'
          ? { apothecaryPreorderHeadline: d.apothecaryPreorderHeadline }
          : {}),
        ...(typeof d.apothecaryPreorderSubtitle === 'string'
          ? { apothecaryPreorderSubtitle: d.apothecaryPreorderSubtitle }
          : {}),
        shippingCharge: Number(d.shippingCharge ?? 80),
        freeShippingThreshold: Number(d.freeShippingThreshold ?? 1500),
        ...(Array.isArray(d.shippingTiers) && d.shippingTiers.length > 0
          ? { shippingTiers: sanitizeShippingTiers(d.shippingTiers) }
          : {}),
        taxRatePercent: Number(d.taxRatePercent ?? 0),
        codEnabled: Boolean(d.codEnabled ?? true),
        clinicHours: String(d.clinicHours || ''),
        clinicAddress: String(d.clinicAddress || ''),
        googleMapsUrl: String(d.googleMapsUrl || ''),
        ...(parsedStats && parsedStats.length > 0 ? { impactStats: parsedStats } : {}),
        ...(Array.isArray(d.featuredProductIds)
          ? { featuredProductIds: d.featuredProductIds.slice(0, 3).map(String).filter(Boolean) }
          : {}),
        ...(parsedDoctorPhotos ? { doctorPhotos: parsedDoctorPhotos } : {}),
        ...(parsedDoctorProfiles && Object.keys(parsedDoctorProfiles).length > 0
          ? { doctorProfiles: parsedDoctorProfiles }
          : {}),
        ...(d.comingSoon && typeof d.comingSoon === 'object'
          ? { comingSoon: d.comingSoon as StoreSettings['comingSoon'] }
          : {}),
        ...(Array.isArray(d.galleryItems)
          ? { galleryItems: d.galleryItems as StoreSettings['galleryItems'] }
          : {}),
      };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'settings/store');
  }

  return { products, articles, settings };
}

// ==================== PRODUCT IMAGES & CATALOG WRITES ====================

export async function uploadProductImageToFirestore(
  imageId: string,
  compressed: { dataUrl: string; mimeType: 'image/webp' | 'image/jpeg' },
): Promise<string> {
  const safeId = toSafeId(imageId);
  const path = `product_images/${safeId}`;
  try {
    const ref = doc(db, 'product_images', safeId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: safeId,
        mimeType: compressed.mimeType,
        dataUrl: compressed.dataUrl,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        mimeType: compressed.mimeType,
        dataUrl: compressed.dataUrl,
        updatedAt: serverTimestamp(),
      });
    }
    return `/db-image/${safeId}`;
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveProductToFirestore(p: Product): Promise<void> {
  const safeId = toSafeId(p.id);
  const path = `products/${safeId}`;
  try {
    const ref = doc(db, 'products', safeId);
    const snap = await getDoc(ref);
    const hasModel3dUrl = Boolean(p.model3dUrl && String(p.model3dUrl).trim());
    const mutableFields: Record<string, unknown> = {
      slug: String(p.slug || safeId).slice(0, 180),
      name: String(p.name || 'Formulation').slice(0, 160),
      category: p.category,
      packSize: String(p.packSize || '').slice(0, 100),
      shortDescription: String(p.shortDescription || '').slice(0, 500),
      fullDescription: String(p.fullDescription || '').slice(0, 3000),
      price: typeof p.price === 'number' && !Number.isNaN(p.price) ? Math.max(0, p.price) : null,
      inStock: Boolean(p.inStock),
      stockCount: Math.max(0, Math.round(Number(p.stockCount || 0))),
      imageUrl: p.imageUrl ? String(p.imageUrl).slice(0, 500) : null,
      ...(hasModel3dUrl || (snap.exists() && 'model3dUrl' in snap.data())
        ? { model3dUrl: hasModel3dUrl ? String(p.model3dUrl).slice(0, 500) : null }
        : {}),
      galleryUrls: Array.isArray(p.galleryUrls)
        ? p.galleryUrls.slice(0, 10).map((u) => String(u).slice(0, 500))
        : [],
      ingredients: String(p.ingredients || '').slice(0, 1200),
      usageInstructions: String(p.usageInstructions || '').slice(0, 1200),
      storageInstructions: String(p.storageInstructions || '').slice(0, 600),
      precautions: String(p.precautions || '').slice(0, 800),
      requiresConsultation: Boolean(p.requiresConsultation),
      labTestedHeavyMetals: Boolean(p.labTestedHeavyMetals),
      noPreservatives: Boolean(p.noPreservatives),
      featuredHerbId: p.featuredHerbId ? String(p.featuredHerbId).slice(0, 100) : null,
      updatedAt: serverTimestamp(),
    };

    const extendedFields: Record<string, unknown> = {
      ...mutableFields,
      published: p.published !== false,
    };

    const writeProduct = async (fields: Record<string, unknown>) => {
      if (!snap.exists()) {
        await setDoc(ref, {
          id: safeId,
          ...fields,
          createdAt: serverTimestamp(),
        });
      } else {
        await updateDoc(ref, fields);
      }
    };

    try {
      await writeProduct(extendedFields);
    } catch (writeErr) {
      const msg = writeErr instanceof Error ? writeErr.message : String(writeErr);
      if (msg.toLowerCase().includes('permission')) {
        await writeProduct(mutableFields);
      } else {
        throw writeErr;
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteProductFromFirestore(productId: string): Promise<void> {
  const safeId = toSafeId(productId);
  const path = `products/${safeId}`;
  try {
    await deleteDoc(doc(db, 'products', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveArticleToFirestore(article: JournalArticle): Promise<void> {
  const safeId = toSafeId(article.id);
  const path = `articles/${safeId}`;
  try {
    const ref = doc(db, 'articles', safeId);
    const snap = await getDoc(ref);
    const mutableFields = {
      slug: String(article.slug || safeId).slice(0, 200),
      title: String(article.title || '').slice(0, 200),
      category: String(article.category || 'Ayurvedic Education').slice(0, 80),
      readTime: String(article.readTime || '4 min read').slice(0, 40),
      publishedDate: String(article.publishedDate || '').slice(0, 60),
      excerpt: String(article.excerpt || '').slice(0, 600),
      content: (article.content && article.content.length > 0 ? article.content : [article.excerpt || 'Article'])
        .slice(0, 50)
        .map((c) => String(c).slice(0, 4000)),
      author: String(article.author || 'Atmiya Ayurveda Editorial').slice(0, 120),
      imageUrl: article.imageUrl ? String(article.imageUrl).slice(0, 500) : null,
      updatedAt: serverTimestamp(),
    };
    if (!snap.exists()) {
      await setDoc(ref, {
        id: safeId,
        ...mutableFields,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, mutableFields);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteArticleFromFirestore(articleId: string): Promise<void> {
  const safeId = toSafeId(articleId);
  const path = `articles/${safeId}`;
  try {
    await deleteDoc(doc(db, 'articles', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

export async function saveSettingsToFirestore(settings: StoreSettings): Promise<void> {
  const path = 'settings/store';
  try {
    const ref = doc(db, 'settings', 'store');
    const snap = await getDoc(ref);
    const sanitizedStats = Array.isArray(settings.impactStats)
      ? settings.impactStats
          .slice(0, 6)
          .map((item, idx) => ({
            id: String(item.id || `stat-${idx + 1}`).slice(0, 40) || `stat-${idx + 1}`,
            value: String(item.value || '').slice(0, 24) || '0+',
            label: String(item.label || '').slice(0, 60) || 'Metric',
          }))
          .filter((s) => s.value.length > 0 && s.label.length > 0)
      : undefined;

    const sanitizedFeatured = Array.isArray(settings.featuredProductIds)
      ? settings.featuredProductIds
          .slice(0, 3)
          .map((id) => String(id).slice(0, 128))
          .filter(Boolean)
      : undefined;

    const sanitizeDocPhoto = (val: unknown): string | null => {
      if (typeof val !== 'string') return null;
      const trimmed = val.trim().slice(0, 500);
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
    };

    const sanitizedDoctorPhotos =
      settings.doctorPhotos && typeof settings.doctorPhotos === 'object'
        ? {
            'doc-sahaj': sanitizeDocPhoto(settings.doctorPhotos['doc-sahaj']),
            'doc-pranita': sanitizeDocPhoto(settings.doctorPhotos['doc-pranita']),
          }
        : undefined;

    const sanitizeProfileForCloud = (docId: 'doc-sahaj' | 'doc-pranita') => {
      const p = settings.doctorProfiles?.[docId];
      if (!p || typeof p !== 'object') return undefined;
      return {
        ...(p.name ? { name: String(p.name).trim().slice(0, 140) } : {}),
        ...(p.role ? { role: String(p.role).trim().slice(0, 180) } : {}),
        ...(p.title ? { title: String(p.title).trim().slice(0, 180) } : {}),
        ...(Array.isArray(p.qualifications)
          ? { qualifications: p.qualifications.map((q) => String(q).trim()).filter(Boolean).slice(0, 12) }
          : {}),
        ...(p.bio ? { bio: String(p.bio).trim().slice(0, 2000) } : {}),
        ...(Array.isArray(p.consultationFocus)
          ? { consultationFocus: p.consultationFocus.map((c) => String(c).trim()).filter(Boolean).slice(0, 12) }
          : {}),
        ...(p.photoUrl !== undefined ? { photoUrl: sanitizeDocPhoto(p.photoUrl) } : {}),
      };
    };

    const sanitizedDoctorProfiles = settings.doctorProfiles
      ? {
          ...(sanitizeProfileForCloud('doc-sahaj')
            ? { 'doc-sahaj': sanitizeProfileForCloud('doc-sahaj') }
            : {}),
          ...(sanitizeProfileForCloud('doc-pranita')
            ? { 'doc-pranita': sanitizeProfileForCloud('doc-pranita') }
            : {}),
        }
      : undefined;

    const basePayload = {
      shippingCharge: Math.max(0, Number(settings.shippingCharge || 0)),
      freeShippingThreshold: Math.max(0, Number(settings.freeShippingThreshold || 0)),
      ...(Array.isArray(settings.shippingTiers) && settings.shippingTiers.length > 0
        ? { shippingTiers: sanitizeShippingTiers(settings.shippingTiers) }
        : {}),
      taxRatePercent: Math.min(100, Math.max(0, Number(settings.taxRatePercent || 0))),
      codEnabled: Boolean(settings.codEnabled),
      clinicHours: String(settings.clinicHours || '').slice(0, 300),
      clinicAddress: String(settings.clinicAddress || '').slice(0, 500),
      googleMapsUrl: String(settings.googleMapsUrl || '').slice(0, 500),
      ...(sanitizedStats && sanitizedStats.length > 0 ? { impactStats: sanitizedStats } : {}),
      ...(sanitizedFeatured ? { featuredProductIds: sanitizedFeatured } : {}),
      ...(Array.isArray(settings.doctorSchedules)
        ? { doctorSchedules: settings.doctorSchedules.slice(0, 4) }
        : {}),
      ...(sanitizedDoctorPhotos ? { doctorPhotos: sanitizedDoctorPhotos } : {}),
      updatedAt: serverTimestamp(),
    };

    const extendedPayload = {
      ...basePayload,
      showProductsOnWebsite: settings.showProductsOnWebsite !== false,
      apothecaryMode: settings.apothecaryMode === 'preorder' ? 'preorder' : 'products',
      ...(typeof settings.apothecaryPreorderDate === 'string'
        ? { apothecaryPreorderDate: settings.apothecaryPreorderDate }
        : {}),
      ...(typeof settings.apothecaryPreorderHeadline === 'string'
        ? { apothecaryPreorderHeadline: settings.apothecaryPreorderHeadline }
        : {}),
      ...(typeof settings.apothecaryPreorderSubtitle === 'string'
        ? { apothecaryPreorderSubtitle: settings.apothecaryPreorderSubtitle }
        : {}),
      ...(sanitizedDoctorProfiles && Object.keys(sanitizedDoctorProfiles).length > 0
        ? { doctorProfiles: sanitizedDoctorProfiles }
        : {}),
      ...(settings.aboutUs && typeof settings.aboutUs === 'object'
        ? { aboutUs: settings.aboutUs }
        : {}),
      ...(settings.termsContent && typeof settings.termsContent === 'object'
        ? { termsContent: settings.termsContent }
        : {}),
      ...(settings.policiesContent && typeof settings.policiesContent === 'object'
        ? { policiesContent: settings.policiesContent }
        : {}),
      ...(Array.isArray(settings.galleryItems)
        ? { galleryItems: settings.galleryItems }
        : {}),
    };

    try {
      if (!snap.exists()) {
        await setDoc(ref, extendedPayload);
      } else {
        await updateDoc(ref, extendedPayload);
      }
    } catch (writeErr) {
      const msg = writeErr instanceof Error ? writeErr.message : String(writeErr);
      if (msg.toLowerCase().includes('permission')) {
        if (!snap.exists()) {
          await setDoc(ref, basePayload);
        } else {
          await updateDoc(ref, basePayload);
        }
      } else {
        throw writeErr;
      }
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveCouponToFirestore(coupon: CouponCode): Promise<void> {
  const safeCode = toSafeId(coupon.code.toUpperCase()).slice(0, 40);
  const path = `coupons/${safeCode}`;
  try {
    const ref = doc(db, 'coupons', safeCode);
    const snap = await getDoc(ref);
    const mutable = {
      type: coupon.type === 'flat' ? 'flat' : 'percent',
      value: Math.max(1, Number(coupon.value || 1)),
      minSubtotal: Math.max(0, Number(coupon.minSubtotal || 0)),
      active: Boolean(coupon.active),
      updatedAt: serverTimestamp(),
    };
    if (!snap.exists()) {
      await setDoc(ref, {
        code: safeCode,
        ...mutable,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, mutable);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteCouponFromFirestore(code: string): Promise<void> {
  const safeCode = toSafeId(code.toUpperCase()).slice(0, 40);
  const path = `coupons/${safeCode}`;
  try {
    await deleteDoc(doc(db, 'coupons', safeCode));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

// ==================== CUSTOMER & PII SPLIT WRITES/READS ====================

export async function saveAdminCredentialsToFirestore(
  creds: AdminCredentialsSync,
): Promise<void> {
  if (!isVerifiedAdminSignedIn()) return;
  const path = 'admin_config/credentials';
  try {
    const ref = doc(db, 'admin_config', 'credentials');
    const snap = await getDoc(ref);
    const payload = {
      adminId: creds.adminId ? String(creds.adminId).slice(0, 120) : null,
      adminPasswordHash:
        creds.adminPasswordHash && creds.adminPasswordHash.includes(':')
          ? String(creds.adminPasswordHash).slice(0, 300)
          : null,
      updatedAt: serverTimestamp(),
    };
    if (!snap.exists()) {
      await setDoc(ref, {
        id: 'credentials',
        ...payload,
      });
    } else {
      await updateDoc(ref, payload);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveCustomerToFirestore(
  customer: StoredCustomerSync,
  authProvider: 'google' | 'password' | 'admin_created' = 'password',
): Promise<void> {
  const safeId = toSafeId(customer.id);
  const userPath = `users/${safeId}`;
  const privatePath = `users/${safeId}/private/info`;
  const isAdminCaller = isVerifiedAdminSignedIn();

  try {
    const userRef = doc(db, 'users', safeId);
    const userSnap = await getDoc(userRef);
    const safeWishlist = Array.isArray(customer.wishlist)
      ? customer.wishlist.slice(0, 100).map((id) => String(id).slice(0, 128))
      : [];
    const safeName = String(customer.name || 'Customer').slice(0, 140);

    if (!userSnap.exists()) {
      await setDoc(userRef, {
        id: safeId,
        name: safeName,
        role: 'customer',
        authProvider,
        wishlist: safeWishlist,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      const updatePayload: Record<string, unknown> = {
        name: safeName,
        wishlist: safeWishlist,
        updatedAt: serverTimestamp(),
      };
      if (isAdminCaller) {
        updatePayload.authProvider = authProvider;
      }
      await updateDoc(userRef, updatePayload);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, userPath);
  }

  try {
    const privRef = doc(db, 'users', safeId, 'private', 'info');
    const privSnap = await getDoc(privRef);
    const safeAddresses = Array.isArray(customer.addresses) ? customer.addresses.slice(0, 20) : [];
    const privPayload: Record<string, unknown> = {
      email: String(customer.email || 'unknown@example.com').slice(0, 200),
      phone: String(customer.phone || '').slice(0, 30),
      addresses: safeAddresses,
      updatedAt: serverTimestamp(),
    };
    if (
      isAdminCaller &&
      typeof customer.passwordHash === 'string' &&
      customer.passwordHash.includes(':') &&
      customer.passwordHash.length >= 20
    ) {
      privPayload.passwordHash = customer.passwordHash.slice(0, 300);
      privPayload.passwordUpdatedAt = String(
        customer.passwordUpdatedAt || new Date().toISOString(),
      ).slice(0, 60);
    }
    if (!privSnap.exists()) {
      await setDoc(privRef, {
        userId: safeId,
        ...privPayload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(privRef, privPayload);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, privatePath);
  }
}

export async function fetchCustomerOwnOrdersFromFirestore(uid: string): Promise<OrderRecord[]> {
  const safeId = toSafeId(uid);
  try {
    const q = query(collection(db, 'orders'), where('userId', '==', safeId));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapOrderDoc(d.id, d.data()));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'orders');
  }
}

export async function fetchCustomerOwnConsultationsFromFirestore(
  uid: string,
): Promise<ConsultationEnquiry[]> {
  const safeId = toSafeId(uid);
  try {
    const q = query(collection(db, 'consultations'), where('userId', '==', safeId));
    const snap = await getDocs(q);
    return snap.docs.map((d) => mapConsultationDoc(d.id, d.data()));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'consultations');
  }
}

// ==================== STAFF & ORDERS & CONSULTATIONS ====================

export async function saveStaffUserToFirestore(staff: StoredStaffSync): Promise<void> {
  const safeId = toSafeId(staff.id);
  const path = `staff_users/${safeId}`;
  try {
    const ref = doc(db, 'staff_users', safeId);
    const snap = await getDoc(ref);
    const passwordHash =
      staff.passwordHash && staff.passwordHash.length >= 10
        ? staff.passwordHash.slice(0, 300)
        : 'migrated-hash-placeholder';
    const mutable = {
      name: String(staff.name || 'Manager').slice(0, 120),
      active: Boolean(staff.active),
      permissions: Array.isArray(staff.permissions) ? staff.permissions.slice(0, 10) : [],
      passwordHash,
      updatedAt: serverTimestamp(),
    };
    if (!snap.exists()) {
      await setDoc(ref, {
        id: safeId,
        username: String(staff.username || safeId).slice(0, 120),
        ...mutable,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, mutable);
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteStaffUserFromFirestore(staffId: string): Promise<void> {
  const safeId = toSafeId(staffId);
  try {
    await deleteDoc(doc(db, 'staff_users', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, `staff_users/${safeId}`);
  }
}

export async function saveOrderToFirestore(order: OrderRecord): Promise<void> {
  const safeId = toSafeId(order.id);
  const path = `orders/${safeId}`;
  try {
    const ref = doc(db, 'orders', safeId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: safeId,
        reference: String(order.reference).slice(0, 80),
        userId: order.userId ? toSafeId(order.userId) : 'guest',
        customer: order.customer,
        items: (order.items || []).slice(0, 50),
        subtotal: Math.max(0, Number(order.subtotal || 0)),
        discountAmount: Math.max(0, Number(order.discountAmount || 0)),
        couponCode: order.couponCode ? String(order.couponCode).slice(0, 40) : null,
        shippingCharge: Math.max(0, Number(order.shippingCharge || 0)),
        taxAmount: Math.max(0, Number(order.taxAmount || 0)),
        totalAmount: Math.max(0, Number(order.totalAmount || 0)),
        paymentMethod: order.paymentMethod === 'cashfree' ? 'cashfree' : 'cod',
        paymentStatus: order.paymentStatus,
        cashfreeOrderId: order.cashfreeOrderId ? String(order.cashfreeOrderId).slice(0, 100) : null,
        cashfreePaymentId: order.cashfreePaymentId ? String(order.cashfreePaymentId).slice(0, 100) : null,
        status: order.status,
        notificationStatus: order.notificationStatus || {
          businessEmail: 'not_configured',
          customerEmail: 'not_configured',
          whatsapp: 'not_configured',
        },
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        paymentStatus: order.paymentStatus,
        cashfreeOrderId: order.cashfreeOrderId ? String(order.cashfreeOrderId).slice(0, 100) : null,
        cashfreePaymentId: order.cashfreePaymentId ? String(order.cashfreePaymentId).slice(0, 100) : null,
        status: order.status,
        notificationStatus: order.notificationStatus || {
          businessEmail: 'not_configured',
          customerEmail: 'not_configured',
          whatsapp: 'not_configured',
        },
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveConsultationToFirestore(
  enq: ConsultationEnquiry & { userId?: string | null },
): Promise<void> {
  const safeId = toSafeId(enq.id);
  const path = `consultations/${safeId}`;
  try {
    const ref = doc(db, 'consultations', safeId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: safeId,
        reference: String(enq.reference).slice(0, 80),
        userId: enq.userId ? toSafeId(enq.userId) : 'guest',
        fullName: String(enq.fullName || 'Patient').slice(0, 140),
        phone: String(enq.phone || '0000000000').slice(0, 30),
        email: String(enq.email || 'patient@example.com').slice(0, 200),
        city: String(enq.city || 'Mumbai').slice(0, 120),
        consultationType: String(enq.consultationType || 'General Consultation').slice(0, 140),
        ...(enq.consultationMode ? { consultationMode: enq.consultationMode } : {}),
        ...(typeof enq.isFollowUp === 'boolean' ? { isFollowUp: enq.isFollowUp } : {}),
        ...(enq.doctorId ? { doctorId: enq.doctorId } : {}),
        ...(enq.doctorName ? { doctorName: String(enq.doctorName).slice(0, 120) } : {}),
        preferredDate: String(enq.preferredDate || '').slice(0, 60),
        ...(enq.timeSlot ? { timeSlot: String(enq.timeSlot).slice(0, 40) } : {}),
        ...(typeof enq.feeAmount === 'number' ? { feeAmount: enq.feeAmount } : {}),
        ...(enq.paymentMethod ? { paymentMethod: enq.paymentMethod } : {}),
        ...(enq.paymentStatus ? { paymentStatus: enq.paymentStatus } : {}),
        ...(enq.cashfreeOrderId ? { cashfreeOrderId: String(enq.cashfreeOrderId).slice(0, 100) } : {}),
        ...(enq.cashfreePaymentId ? { cashfreePaymentId: String(enq.cashfreePaymentId).slice(0, 100) } : {}),
        ...(enq.slotLockedUntil ? { slotLockedUntil: String(enq.slotLockedUntil).slice(0, 60) } : {}),
        message: String(enq.message || '').slice(0, 1500),
        status: enq.status,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });
    } else {
      await updateDoc(ref, {
        status: enq.status,
        ...(enq.doctorId ? { doctorId: enq.doctorId } : {}),
        ...(enq.doctorName ? { doctorName: String(enq.doctorName).slice(0, 120) } : {}),
        preferredDate: String(enq.preferredDate || '').slice(0, 60),
        ...(enq.timeSlot ? { timeSlot: String(enq.timeSlot).slice(0, 40) } : {}),
        ...(enq.paymentStatus ? { paymentStatus: enq.paymentStatus } : {}),
        ...(enq.slotLockedUntil ? { slotLockedUntil: String(enq.slotLockedUntil).slice(0, 60) } : {}),
        updatedAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function saveSlotLockToFirestore(lock: SlotLockRecord): Promise<void> {
  const safeId = toSafeId(lock.id);
  const path = `booked_slots/${safeId}`;
  try {
    const ref = doc(db, 'booked_slots', safeId);
    const snap = await getDoc(ref);
    if (!snap.exists()) {
      await setDoc(ref, {
        id: safeId,
        doctorId: lock.doctorId,
        date: String(lock.date).slice(0, 20),
        timeSlot: String(lock.timeSlot).slice(0, 30),
        lockedUntilMs: Number(lock.lockedUntilMs),
        enquiryReference: String(lock.enquiryReference || '').slice(0, 80),
        createdAt: serverTimestamp(),
      });
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.WRITE, path);
  }
}

export async function deleteSlotLockFromFirestore(lockId: string): Promise<void> {
  const safeId = toSafeId(lockId);
  const path = `booked_slots/${safeId}`;
  try {
    await deleteDoc(doc(db, 'booked_slots', safeId));
  } catch (err) {
    handleFirestoreError(err, OperationType.DELETE, path);
  }
}

function mapOrderDoc(id: string, d: Record<string, unknown>): OrderRecord {
  const rawUserId = typeof d.userId === 'string' && d.userId !== 'guest' ? d.userId : null;
  return {
    id: String(d.id || id),
    reference: String(d.reference || id),
    userId: rawUserId,
    customer: d.customer as OrderRecord['customer'],
    items: Array.isArray(d.items) ? (d.items as OrderRecord['items']) : [],
    subtotal: Number(d.subtotal || 0),
    discountAmount: Number(d.discountAmount || 0),
    couponCode: typeof d.couponCode === 'string' ? d.couponCode : null,
    shippingCharge: Number(d.shippingCharge || 0),
    taxAmount: Number(d.taxAmount || 0),
    totalAmount: Number(d.totalAmount || 0),
    paymentMethod: d.paymentMethod === 'cashfree' ? 'cashfree' : 'cod',
    paymentStatus: (d.paymentStatus as OrderRecord['paymentStatus']) || 'pending',
    cashfreeOrderId: typeof d.cashfreeOrderId === 'string' ? d.cashfreeOrderId : undefined,
    cashfreePaymentId: typeof d.cashfreePaymentId === 'string' ? d.cashfreePaymentId : undefined,
    status: (d.status as OrderRecord['status']) || 'Pending Payment',
    notificationStatus:
      (d.notificationStatus as OrderRecord['notificationStatus']) || {
        businessEmail: 'not_configured',
        customerEmail: 'not_configured',
        whatsapp: 'not_configured',
      },
    shiprocket: d.shiprocket as OrderRecord['shiprocket'],
    createdAt: tsToIso(d.createdAt),
    updatedAt: tsToIso(d.updatedAt),
  };
}

function mapConsultationDoc(id: string, e: Record<string, unknown>): ConsultationEnquiry {
  return {
    id: String(e.id || id),
    reference: String(e.reference || id),
    userId: typeof e.userId === 'string' && e.userId !== 'guest' ? e.userId : null,
    fullName: String(e.fullName || ''),
    phone: String(e.phone || ''),
    email: String(e.email || ''),
    city: String(e.city || ''),
    consultationType: String(e.consultationType || ''),
    consultationMode:
      e.consultationMode === 'video'
        ? 'video'
        : e.consultationMode === 'in-person'
        ? 'in-person'
        : undefined,
    isFollowUp: typeof e.isFollowUp === 'boolean' ? e.isFollowUp : undefined,
    doctorId:
      e.doctorId === 'doc-sahaj' || e.doctorId === 'doc-pranita' ? e.doctorId : undefined,
    doctorName: typeof e.doctorName === 'string' ? e.doctorName : undefined,
    preferredDate: String(e.preferredDate || ''),
    timeSlot: typeof e.timeSlot === 'string' ? e.timeSlot : undefined,
    feeAmount: typeof e.feeAmount === 'number' ? e.feeAmount : undefined,
    paymentMethod: e.paymentMethod === 'cashfree' ? 'cashfree' : undefined,
    paymentStatus: e.paymentStatus as ConsultationEnquiry['paymentStatus'],
    cashfreeOrderId: typeof e.cashfreeOrderId === 'string' ? e.cashfreeOrderId : undefined,
    cashfreePaymentId:
      typeof e.cashfreePaymentId === 'string' ? e.cashfreePaymentId : undefined,
    slotLockedUntil: typeof e.slotLockedUntil === 'string' ? e.slotLockedUntil : undefined,
    message: String(e.message || ''),
    status: e.status as ConsultationEnquiry['status'],
    createdAt: tsToIso(e.createdAt),
    updatedAt: e.updatedAt ? tsToIso(e.updatedAt) : undefined,
  };
}

// ==================== ADMIN FULL BIDIRECTIONAL SYNC ====================

function pickPreferredProduct(a: Product, b: Product): Product {
  // Prefer cloud-stored /db-image/ photos, customized images, verified prices, and newer updatedAt
  const imgWeight = (url: string | null) =>
    !url ? 0 : url.startsWith('/db-image/') ? 6 : 3;
  const aScore = imgWeight(a.imageUrl) + (a.price !== null ? 2 : 0) + (a.stockCount > 0 ? 1 : 0);
  const bScore = imgWeight(b.imageUrl) + (b.price !== null ? 2 : 0) + (b.stockCount > 0 ? 1 : 0);
  if (a.imageUrl?.startsWith('/db-image/') && !b.imageUrl?.startsWith('/db-image/')) return a;
  if (b.imageUrl?.startsWith('/db-image/') && !a.imageUrl?.startsWith('/db-image/')) return b;
  const aTime = new Date(a.updatedAt || 0).getTime();
  const bTime = new Date(b.updatedAt || 0).getTime();
  if (aTime !== bTime && Math.abs(aTime - bTime) > 1000) {
    return aTime > bTime ? a : b;
  }
  return aScore >= bScore ? a : b;
}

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
  if (!isVerifiedAdminSignedIn()) {
    throw new Error('Verified Google admin session required for cloud sync.');
  }

  // 1. Read all collections from Firestore
  const cloudCatalog = await fetchPublicCatalogFromFirestore();

  let cloudCoupons: CouponCode[] = [];
  try {
    const snap = await getDocs(collection(db, 'coupons'));
    cloudCoupons = snap.docs.map((d) => {
      const data = d.data();
      return {
        code: String(data.code || d.id),
        type: data.type === 'flat' ? 'flat' : 'percent',
        value: Number(data.value || 10),
        minSubtotal: Number(data.minSubtotal || 0),
        active: Boolean(data.active),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'coupons');
  }

  let cloudAdminCredentials: AdminCredentialsSync | null = null;
  try {
    const credSnap = await getDoc(doc(db, 'admin_config', 'credentials'));
    if (credSnap.exists()) {
      const cData = credSnap.data();
      cloudAdminCredentials = {
        adminId: typeof cData.adminId === 'string' && cData.adminId.trim() ? cData.adminId.trim() : null,
        adminPasswordHash:
          typeof cData.adminPasswordHash === 'string' && cData.adminPasswordHash.includes(':')
            ? cData.adminPasswordHash
            : null,
        updatedAt: cData.updatedAt ? tsToIso(cData.updatedAt) : undefined,
      };
    }
  } catch (err) {
    handleFirestoreError(err, OperationType.GET, 'admin_config/credentials');
  }

  let cloudUsers: StoredCustomerSync[] = [];
  try {
    const userDocs = await getDocs(collection(db, 'users'));
    cloudUsers = await Promise.all(
      userDocs.docs.map(async (uDoc) => {
        const uData = uDoc.data();
        let email = '';
        let phone = '';
        let addresses = [];
        let passwordHash: string | undefined;
        let passwordUpdatedAt: string | undefined;
        try {
          const privSnap = await getDoc(doc(db, 'users', uDoc.id, 'private', 'info'));
          if (privSnap.exists()) {
            const pData = privSnap.data();
            email = String(pData.email || '');
            phone = String(pData.phone || '');
            addresses = Array.isArray(pData.addresses) ? pData.addresses : [];
            if (typeof pData.passwordHash === 'string' && pData.passwordHash.includes(':')) {
              passwordHash = pData.passwordHash;
            }
            if (typeof pData.passwordUpdatedAt === 'string' && pData.passwordUpdatedAt) {
              passwordUpdatedAt = pData.passwordUpdatedAt;
            }
          }
        } catch (privErr) {
          handleFirestoreError(privErr, OperationType.GET, `users/${uDoc.id}/private/info`);
        }
        return {
          id: String(uData.id || uDoc.id),
          name: String(uData.name || 'Customer'),
          email,
          phone,
          addresses,
          wishlist: Array.isArray(uData.wishlist) ? uData.wishlist.map(String) : [],
          authProvider:
            uData.authProvider === 'google' || uData.authProvider === 'admin_created'
              ? uData.authProvider
              : 'password',
          passwordHash,
          passwordUpdatedAt,
          createdAt: tsToIso(uData.createdAt),
        };
      }),
    );
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'users');
  }

  let cloudStaff: StoredStaffSync[] = [];
  try {
    const staffSnap = await getDocs(collection(db, 'staff_users'));
    cloudStaff = staffSnap.docs.map((d) => {
      const s = d.data();
      return {
        id: String(s.id || d.id),
        username: String(s.username || d.id),
        name: String(s.name || 'Manager'),
        active: Boolean(s.active),
        permissions: Array.isArray(s.permissions) ? s.permissions : [],
        passwordHash: typeof s.passwordHash === 'string' ? s.passwordHash : undefined,
        createdAt: tsToIso(s.createdAt),
        updatedAt: tsToIso(s.updatedAt),
      };
    });
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'staff_users');
  }

  let cloudOrders: OrderRecord[] = [];
  try {
    const ordSnap = await getDocs(collection(db, 'orders'));
    cloudOrders = ordSnap.docs.map((d) => mapOrderDoc(d.id, d.data()));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'orders');
  }

  let cloudEnquiries: ConsultationEnquiry[] = [];
  try {
    const enqSnap = await getDocs(collection(db, 'consultations'));
    cloudEnquiries = enqSnap.docs.map((d) => mapConsultationDoc(d.id, d.data()));
  } catch (err) {
    handleFirestoreError(err, OperationType.LIST, 'consultations');
  }

  // 2. Merge collections intelligently
  const mergedProductsMap = new Map<string, Product>();
  for (const p of cloudCatalog.products) mergedProductsMap.set(p.id, p);
  for (const p of localState.products) {
    const existing = mergedProductsMap.get(p.id);
    mergedProductsMap.set(p.id, existing ? pickPreferredProduct(existing, p) : p);
  }
  const mergedProducts = Array.from(mergedProductsMap.values());

  const mergedArticlesMap = new Map<string, JournalArticle>();
  for (const a of localState.articles) mergedArticlesMap.set(a.id, a);
  for (const a of cloudCatalog.articles) {
    const local = mergedArticlesMap.get(a.id);
    mergedArticlesMap.set(a.id, {
      ...a,
      imageUrl: a.imageUrl || local?.imageUrl,
    });
  }
  const mergedArticles = Array.from(mergedArticlesMap.values());

  const mergedSettings = cloudCatalog.settings || localState.settings || undefined;

  const mergedCouponsMap = new Map<string, CouponCode>();
  for (const c of localState.coupons) mergedCouponsMap.set(c.code.toUpperCase(), c);
  for (const c of cloudCoupons) {
    const prev = mergedCouponsMap.get(c.code.toUpperCase());
    mergedCouponsMap.set(c.code.toUpperCase(), {
      ...c,
      scope: c.scope || prev?.scope || 'checkout',
    });
  }
  const mergedCoupons = Array.from(mergedCouponsMap.values());

  // Merge Admin Credentials (prefer newer timestamp or whichever has non-null passwordHash)
  const localAdminCreds = localState.adminCredentials;
  let mergedAdminCredentials: AdminCredentialsSync | undefined;
  if (localAdminCreds || cloudAdminCredentials) {
    const localHasPw = Boolean(localAdminCreds?.adminPasswordHash);
    const cloudHasPw = Boolean(cloudAdminCredentials?.adminPasswordHash);
    const localTime = localAdminCreds?.updatedAt ? new Date(localAdminCreds.updatedAt).getTime() : 0;
    const cloudTime = cloudAdminCredentials?.updatedAt
      ? new Date(cloudAdminCredentials.updatedAt).getTime()
      : 0;

    if (localHasPw && !cloudHasPw) {
      mergedAdminCredentials = {
        adminId: localAdminCreds?.adminId || cloudAdminCredentials?.adminId || null,
        adminPasswordHash: localAdminCreds?.adminPasswordHash || null,
        updatedAt: localAdminCreds?.updatedAt || new Date().toISOString(),
      };
    } else if (!localHasPw && cloudHasPw) {
      mergedAdminCredentials = {
        adminId: cloudAdminCredentials?.adminId || localAdminCreds?.adminId || null,
        adminPasswordHash: cloudAdminCredentials?.adminPasswordHash || null,
        updatedAt: cloudAdminCredentials?.updatedAt,
      };
    } else if (localTime >= cloudTime) {
      mergedAdminCredentials = {
        adminId: localAdminCreds?.adminId || cloudAdminCredentials?.adminId || null,
        adminPasswordHash:
          localAdminCreds?.adminPasswordHash || cloudAdminCredentials?.adminPasswordHash || null,
        updatedAt: localAdminCreds?.updatedAt || cloudAdminCredentials?.updatedAt,
      };
    } else {
      mergedAdminCredentials = {
        adminId: cloudAdminCredentials?.adminId || localAdminCreds?.adminId || null,
        adminPasswordHash:
          cloudAdminCredentials?.adminPasswordHash || localAdminCreds?.adminPasswordHash || null,
        updatedAt: cloudAdminCredentials?.updatedAt || localAdminCreds?.updatedAt,
      };
    }
  }

  const mergedUsersMap = new Map<string, StoredCustomerSync>();
  for (const u of localState.users) {
    if (u.email) mergedUsersMap.set(u.email.toLowerCase(), u);
  }
  for (const u of cloudUsers) {
    const key = u.email ? u.email.toLowerCase() : u.id;
    const prev = mergedUsersMap.get(key);
    const prevTime = prev?.passwordUpdatedAt ? new Date(prev.passwordUpdatedAt).getTime() : 0;
    const cloudTime = u.passwordUpdatedAt ? new Date(u.passwordUpdatedAt).getTime() : 0;
    let passwordHash = u.passwordHash;
    let passwordUpdatedAt = u.passwordUpdatedAt;
    if (prev?.passwordHash && (!u.passwordHash || prevTime >= cloudTime)) {
      passwordHash = prev.passwordHash;
      passwordUpdatedAt = prev.passwordUpdatedAt || u.passwordUpdatedAt;
    } else if (!passwordHash && prev?.passwordHash) {
      passwordHash = prev.passwordHash;
      passwordUpdatedAt = prev.passwordUpdatedAt;
    }

    mergedUsersMap.set(key, {
      ...u,
      id: prev?.id || u.id,
      name: prev?.name || u.name,
      phone: prev?.phone || u.phone,
      addresses: prev?.addresses && prev.addresses.length > 0 ? prev.addresses : u.addresses || [],
      wishlist: Array.from(new Set([...(prev?.wishlist || []), ...(u.wishlist || [])])),
      authProvider: prev?.authProvider || u.authProvider || 'password',
      passwordHash,
      passwordUpdatedAt,
    });
  }
  const mergedUsers = Array.from(mergedUsersMap.values());

  const mergedStaffMap = new Map<string, StoredStaffSync>();
  for (const s of localState.staffUsers) mergedStaffMap.set(s.id, s);
  for (const s of cloudStaff) {
    const prev = mergedStaffMap.get(s.id);
    if (!prev) {
      mergedStaffMap.set(s.id, s);
    } else {
      const prevUpdated = new Date(prev.updatedAt || 0).getTime();
      const cloudUpdated = new Date(s.updatedAt || 0).getTime();
      mergedStaffMap.set(s.id, prevUpdated >= cloudUpdated ? prev : s);
    }
  }
  const mergedStaff = Array.from(mergedStaffMap.values());

  const mergedOrdersMap = new Map<string, OrderRecord>();
  for (const o of localState.orders) mergedOrdersMap.set(o.id, o);
  for (const o of cloudOrders) {
    const serverOrder = mergedOrdersMap.get(o.id);
    if (!serverOrder?.shiprocket && !serverOrder?.notificationStatus?.statusUpdate) mergedOrdersMap.set(o.id, o);
  }
  const mergedOrders = Array.from(mergedOrdersMap.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  const mergedEnqMap = new Map<string, ConsultationEnquiry>();
  for (const e of localState.enquiries) mergedEnqMap.set(e.id, e);
  for (const e of cloudEnquiries) mergedEnqMap.set(e.id, e);
  const mergedEnquiries = Array.from(mergedEnqMap.values()).sort(
    (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime(),
  );

  // 3. Migrate legacy /uploads/ photos into Firestore /product_images and push missing/updated docs
  const cloudProdMap = new Map(cloudCatalog.products.map((p) => [p.id, p]));
  for (const p of mergedProducts) {
    if (p.imageUrl && p.imageUrl.startsWith('/uploads/')) {
      try {
        const imgResp = await fetch(p.imageUrl);
        if (imgResp.ok) {
          const blob = await imgResp.blob();
          const file = new File([blob], `${p.id}.webp`, { type: blob.type || 'image/webp' });
          const compressed = await compressImageToDataUrl(file);
          const migId = `img-mig-${toSafeId(p.id).slice(0, 40)}`;
          p.imageUrl = await uploadProductImageToFirestore(migId, compressed);
        }
      } catch (migErr) {
        console.warn(`Could not migrate legacy image for ${p.id}:`, migErr);
      }
    }
    const cloudProd = cloudProdMap.get(p.id);
    if (
      !cloudProd ||
      cloudProd.imageUrl !== p.imageUrl ||
      cloudProd.price !== p.price ||
      cloudProd.stockCount !== p.stockCount ||
      cloudProd.inStock !== p.inStock ||
      cloudProd.packSize !== p.packSize
    ) {
      await saveProductToFirestore(p);
    }
  }

  const cloudArtMap = new Map(cloudCatalog.articles.map((a) => [a.id, a]));
  for (const a of mergedArticles) {
    const cloud = cloudArtMap.get(a.id);
    if (!cloud || cloud.imageUrl !== a.imageUrl) {
      await saveArticleToFirestore(a);
    }
  }

  if (!cloudCatalog.settings && mergedSettings) {
    await saveSettingsToFirestore(mergedSettings);
  }

  if (
    mergedAdminCredentials &&
    (mergedAdminCredentials.adminId || mergedAdminCredentials.adminPasswordHash) &&
    (!cloudAdminCredentials ||
      cloudAdminCredentials.adminId !== mergedAdminCredentials.adminId ||
      cloudAdminCredentials.adminPasswordHash !== mergedAdminCredentials.adminPasswordHash)
  ) {
    await saveAdminCredentialsToFirestore(mergedAdminCredentials);
  }

  const cloudCouponCodes = new Set(cloudCoupons.map((c) => c.code.toUpperCase()));
  for (const c of mergedCoupons) {
    if (!cloudCouponCodes.has(c.code.toUpperCase())) {
      await saveCouponToFirestore(c);
    }
  }

  const cloudUserMap = new Map(cloudUsers.map((u) => [u.id, u]));
  for (const u of mergedUsers) {
    const cloudUser = cloudUserMap.get(u.id);
    const needsPush =
      !cloudUser ||
      (Boolean(u.passwordHash) && u.passwordHash !== cloudUser.passwordHash) ||
      (Boolean(u.phone) && u.phone !== cloudUser.phone) ||
      u.name !== cloudUser.name;
    if (needsPush) {
      await saveCustomerToFirestore(u, u.authProvider || 'password');
    }
  }

  const cloudStaffMap = new Map(cloudStaff.map((s) => [s.id, s]));
  for (const s of mergedStaff) {
    const cloudS = cloudStaffMap.get(s.id);
    if (
      !cloudS ||
      (s.passwordHash &&
        s.passwordHash !== 'migrated-hash-placeholder' &&
        s.passwordHash !== cloudS.passwordHash) ||
      s.active !== cloudS.active
    ) {
      await saveStaffUserToFirestore(s);
    }
  }

  const cloudOrderIds = new Set(cloudOrders.map((o) => o.id));
  for (const o of mergedOrders) {
    if (!cloudOrderIds.has(o.id)) {
      await saveOrderToFirestore(o);
    }
  }

  const cloudEnqIds = new Set(cloudEnquiries.map((e) => e.id));
  for (const e of mergedEnquiries) {
    if (!cloudEnqIds.has(e.id)) {
      await saveConsultationToFirestore(e);
    }
  }

  return {
    products: mergedProducts,
    articles: mergedArticles,
    settings: mergedSettings,
    coupons: mergedCoupons,
    users: mergedUsers,
    staffUsers: mergedStaff,
    orders: mergedOrders,
    enquiries: mergedEnquiries,
    adminCredentials: mergedAdminCredentials,
  };
}
