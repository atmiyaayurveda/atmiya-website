import { DEFAULT_ABOUT_US_CONFIG } from '../data/aboutDefaults.ts';
import { publicCatalogueProduct } from '../utils/publicCatalogueCopy.ts';
import { findPublishedKnowledgePage, knowledgeNavigationLinks, publishedKnowledgePages, publicKnowledgeLinks, knowledgeReviewers, KNOWLEDGE_DISCLAIMER } from './knowledgeRegistry.ts';
import { findGuideByPath, isGuideApproved, publishedGuidePages, publicGuideLinks, GUIDE_MEDICAL_DISCLAIMER, GUIDE_REVIEWERS, GUIDE_REVIEWS } from './guidesRegistry.ts';
import { findCityConsultationPage, getCityZones, formatLocalityLabel, CITY_DISCLAIMER } from './cityConsultationRegistry.ts';
import type { DoctorProfile, JournalArticle, Product, StoreSettings } from '../types.ts';
import { getEffectiveProductDescription, getProductDisplayTitle } from '../utils/productSeoHelpers.ts';
import { ATMIYA_AEO_FAQS, type AeoFaqItem } from './aeoFaqs.ts';
import { CLINIC_PAGES, CLINIC_DOCTORS, CLINIC_SERVICES, clinicFaqs, publishedClinicDetail, NADI_INTRO, NADI_VISIT, NADI_LIMITS, NADI_FAQS } from './clinicSeoContent.ts';

export const SITE_URL = 'https://atmiyaayurveda.com';
export const SITE_NAME = 'Atmiya Ayurveda';
export const DEFAULT_OG_IMAGE = `${SITE_URL}/assets/atmiya/hero-rooted-in-tradition.webp`;
export const BRAND_LOGO_URL = `${SITE_URL}/assets/atmiya/site-icon-plum.png`;
export const ADMIN_ROUTE_PATH = '/clinic-portal';

export const VERIFIED_CONTACT = {
  whatsappPrimary: '+91 97693 65699',
  phoneCalls: '+91 97691 13556',
  email: 'contact@atmiyaayurveda.com',
  instagram: 'https://www.instagram.com/atmiyaayurveda/',
  instagramHandle: '@atmiyaayurveda',
} as const;

export const CORE_KNOWS_ABOUT = [
  'Ayurveda',
  'Ayurvedic clinic in Mumbai',
  'Ayurvedic consultation',
  'Online Ayurvedic consultation',
  'Ayurvedic medicine and herbal formulations',
  'Nadi Pariksha (Ayurvedic pulse reading)',
  'Marma therapy',
  'Prakriti and Vikriti assessment',
  'Kayachikitsa (Ayurvedic internal medicine)',
  'Dinacharya and Ritucharya',
  'Digestive wellness in Ayurveda',
  'Integrative supportive Ayurvedic care',
] as const;

export const MUMBAI_AREA_SERVED = [
  'Andheri West, Mumbai',
  'Amboli, Andheri West',
  'Malad West, Mumbai',
  'Goregaon, Mumbai',
  'Juhu, Mumbai',
  'Versova, Mumbai',
  'Bandra, Mumbai',
  'Kandivali, Mumbai',
  'Mumbai, Maharashtra',
  'India (Online Video Consultation)',
  'Worldwide (Online Video Consultation)',
] as const;

export const LEGACY_REDIRECTS: Record<string, string> = {
  '/about-us': '/about',
  '/about-us/': '/about',
  '/philosophy': '/about',
  '/philosophy/': '/about',
  '/contact-us': '/contact',
  '/contact-us/': '/contact',
  '/treatments': '/consultations',
  '/treatments/': '/consultations',
  '/privacy': '/privacy-policy',
  '/privacy/': '/privacy-policy',
  '/faq': '/consultations',
  '/faq/': '/consultations',
  '/your-healing-journey': '/consultations',
  '/your-healing-journey/': '/consultations',
  '/cows-milk-go-dugdha-in-ayurveda': '/journal',
  '/cows-milk-go-dugdha-in-ayurveda/': '/journal',
  '/online-ayurvedic-consultation': '/online-consultation',
  '/online-ayurvedic-consultation/': '/online-consultation',
  '/ayurvedic-clinic/mumbai/andheri-west': '/ayurvedic-clinic-andheri-west',
  '/ayurvedic-clinic/mumbai/andheri-west/': '/ayurvedic-clinic-andheri-west',
};

export function normalizePathname(rawPathname: string): string {
  const withoutQuery = rawPathname.split('?')[0].split('#')[0] || '/';
  if (withoutQuery === '/') return '/';
  return withoutQuery.length > 1 && withoutQuery.endsWith('/')
    ? withoutQuery.slice(0, -1)
    : withoutQuery;
}

export function getLegacyRedirectTarget(rawPathname: string): string | null {
  const clean = rawPathname.split('?')[0].split('#')[0] || '/';
  const lower = clean.toLowerCase();
  if (LEGACY_REDIRECTS[lower]) return LEGACY_REDIRECTS[lower];
  const normalized = normalizePathname(lower);
  if (LEGACY_REDIRECTS[normalized]) return LEGACY_REDIRECTS[normalized];
  // Article URLs moved to /blogs; /journal itself is the reflection workbook.
  const oldArticle = /^\/journal\/([^/]+)\/?$/.exec(clean);
  if (oldArticle) return `/blogs/${oldArticle[1]}`;
  return null;
}

export function isPublicProduct(product: Product, settings?: StoreSettings): boolean {
  if (settings?.showProductsOnWebsite === false) return false;
  const rec = product as Product & { deleted?: boolean; published?: boolean; status?: string };
  if (rec.deleted === true) return false;
  if (rec.published === false) return false;
  if (rec.status && ['draft', 'private', 'unpublished', 'deleted'].includes(rec.status.toLowerCase())) {
    return false;
  }
  return Boolean(product.slug && product.name);
}

export function isPublicArticle(article: JournalArticle): boolean {
  const rec = article as JournalArticle & { deleted?: boolean; published?: boolean; status?: string };
  if (rec.deleted === true) return false;
  if (rec.published === false) return false;
  if (rec.status && ['draft', 'private', 'unpublished', 'deleted'].includes(rec.status.toLowerCase())) {
    return false;
  }
  return Boolean(article.slug && article.title);
}

export function resolveAbsoluteImageUrl(imageUrl: string | null | undefined): string {
  if (!imageUrl || typeof imageUrl !== 'string') return DEFAULT_OG_IMAGE;
  const trimmed = imageUrl.trim();
  if (!trimmed || trimmed.startsWith('data:') || trimmed.startsWith('blob:')) {
    return DEFAULT_OG_IMAGE;
  }
  if (trimmed.startsWith('http://') || trimmed.startsWith('https://')) {
    return trimmed;
  }
  return `${SITE_URL}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
}

function isConfirmedValue(val: string | undefined): boolean {
  return Boolean(val && !val.includes('[ADD') && !val.includes('[VERIFY'));
}

function esc(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderSnapshotShell(opts: {
  h1: string;
  intro: string;
  bodyHtml: string;
  faqs?: AeoFaqItem[];
}): string {
  const nav = `<nav aria-label="Primary"><a href="/">Home</a> | <a href="/consultations">Ayurvedic Consultations</a> | <a href="/doctors">Our Doctors</a> | <a href="/shop">Ayurvedic Medicine &amp; Shop</a> | <a href="/assessments">Ayurvedic Assessments</a> | <a href="/blogs">Ayurvedic Blogs</a>${knowledgeNavigationLinks().map(link => ` | <a href="${esc(link.path)}">${esc(link.label)}</a>`).join('')} | <a href="/journal">My Journal</a> | <a href="/about">About Us</a> | <a href="/contact">Contact</a></nav>`;

  const faqHtml =
    opts.faqs && opts.faqs.length > 0
      ? `<section><h2>Frequently Asked Questions</h2>${opts.faqs
          .map((f) => `<article><h3>${esc(f.question)}</h3><p>${esc(f.answer)}</p></article>`)
          .join('')}</section>`
      : '';

  return `<header><a href="/">Atmiya Ayurveda</a>${nav}</header><main><h1>${esc(
    opts.h1
  )}</h1><p>${esc(opts.intro)}</p>${opts.bodyHtml}${faqHtml}</main><footer><p>Atmiya Ayurveda — Andheri West (Amboli) &amp; Malad West, Mumbai, Maharashtra, India. Calls: ${esc(
    VERIFIED_CONTACT.phoneCalls
  )} · WhatsApp: ${esc(VERIFIED_CONTACT.whatsappPrimary)} · Email: ${esc(
    VERIFIED_CONTACT.email
  )} · Instagram: ${esc(
    VERIFIED_CONTACT.instagramHandle
  )}</p><p><a href="/faqs">Help &amp; FAQs</a> | <a href="/shipping-policy">Shipping Policy</a> | <a href="/refund-policy">Refund Policy</a> | <a href="/medical-disclaimer">Medical Disclaimer</a> | <a href="/privacy-policy">Privacy Policy</a> | <a href="/terms">Terms</a></p></footer>`;
}

export interface SeoResolution {
  statusCode: 200 | 404;
  canonicalPath: string;
  canonicalUrl: string;
  title: string;
  description: string;
  keywords: string;
  robots: string;
  ogType: 'website' | 'article' | 'product';
  ogImage: string;
  twitterCard: 'summary_large_image';
  jsonLd: Record<string, unknown>[];
  bodySnapshotHtml: string;
}

export interface SeoContextData {
  products?: Product[];
  articles?: JournalArticle[];
  doctors?: DoctorProfile[];
  settings?: StoreSettings;
  includeDrafts?: boolean;
}

export function buildOrganizationSchema(): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${SITE_URL}/#organization`,
    name: SITE_NAME,
    alternateName: 'Atmiya Ayurveda Clinic Mumbai',
    url: SITE_URL,
    logo: {
      '@type': 'ImageObject',
      url: BRAND_LOGO_URL,
    },
    description:
      'Ayurvedic clinic in Mumbai (Andheri West & Malad West) offering personalised Ayurvedic consultations, Nadi Pariksha pulse reading, online video consultations, and classical herbal formulations.',
    email: VERIFIED_CONTACT.email,
    telephone: VERIFIED_CONTACT.phoneCalls,
    contactPoint: [
      {
        '@type': 'ContactPoint',
        contactType: 'reservations',
        telephone: VERIFIED_CONTACT.phoneCalls,
        email: VERIFIED_CONTACT.email,
        areaServed: 'IN',
      },
      {
        '@type': 'ContactPoint',
        contactType: 'customer support',
        telephone: VERIFIED_CONTACT.whatsappPrimary,
        url: 'https://wa.me/919769365699',
        areaServed: ['IN', 'Worldwide'],
      },
    ],
    knowsAbout: [...CORE_KNOWS_ABOUT],
    sameAs: [VERIFIED_CONTACT.instagram],
    founder: [
      {
        '@type': 'Person',
        '@id': `${SITE_URL}/doctors#dr-sahaj-shah`,
        name: 'Dr. Sahaj S. Shah',
      },
      {
        '@type': 'Person',
        '@id': `${SITE_URL}/doctors#dr-pranita-shah`,
        name: 'Dr. Pranita S. Shah',
      },
    ],
  };
}

export function buildWebSiteSchema(): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    '@id': `${SITE_URL}/#website`,
    url: SITE_URL,
    name: SITE_NAME,
    inLanguage: 'en-IN',
    publisher: { '@id': `${SITE_URL}/#organization` },
  };
}

export function buildOfferCatalogSchema(): Record<string, unknown> {
  return {
    '@type': 'OfferCatalog',
    name: 'Atmiya Ayurveda Consultations & Ayurvedic Services',
    itemListElement: [
      {
        '@type': 'Offer',
        itemOffered: {
          '@type': 'Service',
          name: 'In-Person Ayurvedic Consultation with Nadi Pariksha (Mumbai)',
          description:
            'Comprehensive in-person Ayurvedic assessment including Nadi Pariksha (pulse reading), Prakriti & Vikriti evaluation, modern medical report review, and personalised diet and herbal plan.',
          serviceType: 'Ayurvedic Consultation',
        },
        priceCurrency: 'INR',
        price: 1500,
        url: `${SITE_URL}/consultations`,
      },
      {
        '@type': 'Offer',
        itemOffered: {
          '@type': 'Service',
          name: 'Online Video Ayurvedic Consultation (India & Worldwide)',
          description:
            'Private video consultation with Dr. Sahaj S. Shah or Dr. Pranita S. Shah covering history review, laboratory reports, diet, lifestyle, and tailored Ayurvedic recommendations.',
          serviceType: 'Online Ayurvedic Consultation',
        },
        priceCurrency: 'INR',
        price: 1000,
        url: `${SITE_URL}/consultations`,
      },
      {
        '@type': 'Offer',
        itemOffered: {
          '@type': 'Service',
          name: 'Ayurvedic Medicine & Herbal Formulations',
          description:
            'Practitioner-guided Ayurvedic herbal formulations across digestive, mind & emotional wellness, women’s wellness, respiratory, skin & hair, and daily wellness categories.',
          serviceType: 'Ayurvedic Medicine',
        },
        url: `${SITE_URL}/shop`,
      },
      {
        '@type': 'Offer',
        itemOffered: {
          '@type': 'Service',
          name: 'Marma Therapy & Lifestyle Guidance',
          description:
            'Gentle traditional Marma vital-point therapy, Dinacharya (daily routine), Ritucharya (seasonal routine), and personalised dietary guidance when advised by the physician.',
          serviceType: 'Marma Therapy',
        },
        url: `${SITE_URL}/about`,
      },
    ],
  };
}

export function buildClinicLocationsSchema(settings?: StoreSettings): Record<string, unknown>[] {
  const confirmedHours = publishedClinicDetail(settings?.clinicHours);
  const confirmedAddress = publishedClinicDetail(settings?.clinicAddress);
  const catalog = buildOfferCatalogSchema();

  const andheriClinic: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': ['MedicalClinic', 'LocalBusiness'],
    '@id': `${SITE_URL}/#clinic-andheri-west`,
    name: 'Atmiya Ayurveda — Andheri West Clinic',
    description:
      'Ayurvedic clinic in Andheri West (Amboli), Mumbai led by Dr. Sahaj S. Shah and Dr. Pranita S. Shah offering Nadi Pariksha, Ayurvedic consultations, Marma therapy, and herbal formulations.',
    url: `${SITE_URL}${CLINIC_PAGES.andheri.path}`,
    image: DEFAULT_OG_IMAGE,
    telephone: VERIFIED_CONTACT.phoneCalls,
    email: VERIFIED_CONTACT.email,
    priceRange: '₹350 - ₹1500',
    medicalSpecialty: 'Ayurvedic Medicine',
    knowsAbout: [...CORE_KNOWS_ABOUT],
    hasOfferCatalog: catalog,
    parentOrganization: { '@id': `${SITE_URL}/#organization` },
    address: {
      '@type': 'PostalAddress',
      ...(confirmedAddress ? { streetAddress: confirmedAddress } : {}),
      addressLocality: 'Andheri West, Mumbai',
      addressRegion: 'Maharashtra',
      addressCountry: 'IN',
    },
    areaServed: [...MUMBAI_AREA_SERVED],
    sameAs: [VERIFIED_CONTACT.instagram],
  };

  if (confirmedHours) {
    andheriClinic.openingHours = confirmedHours;
  }

  const maladClinic: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': ['MedicalClinic', 'LocalBusiness'],
    '@id': `${SITE_URL}/#clinic-malad-west`,
    name: 'Atmiya Ayurveda — Malad West Clinic',
    description:
      'Ayurvedic clinic in Malad West, Mumbai led by Dr. Sahaj S. Shah and Dr. Pranita S. Shah offering personalised Ayurvedic consultations, Nadi Pariksha, and holistic care by appointment.',
    url: `${SITE_URL}${CLINIC_PAGES.malad.path}`,
    image: DEFAULT_OG_IMAGE,
    telephone: VERIFIED_CONTACT.phoneCalls,
    email: VERIFIED_CONTACT.email,
    priceRange: '₹350 - ₹1500',
    medicalSpecialty: 'Ayurvedic Medicine',
    knowsAbout: [...CORE_KNOWS_ABOUT],
    hasOfferCatalog: catalog,
    parentOrganization: { '@id': `${SITE_URL}/#organization` },
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Malad West, Mumbai',
      addressRegion: 'Maharashtra',
      addressCountry: 'IN',
    },
    areaServed: [...MUMBAI_AREA_SERVED],
    sameAs: [VERIFIED_CONTACT.instagram],
  };


  return [andheriClinic, maladClinic];
}

export function buildDoctorsSchema(doctors?: DoctorProfile[]): Record<string, unknown>[] {
  const source =
    doctors && doctors.length > 0
      ? doctors
      : [
          {
            id: 'doc-sahaj',
            name: 'Dr. Sahaj S. Shah',
            role: 'Founder & Director — Atmiya Ayurveda',
            title: 'Senior Ayurveda Consultant',
            qualifications: ['BAMS', 'MS Surgery (Ayurveda)', 'Advanced Fellowship in Integrative Oncology'],
            bio: 'Dr. Sahaj S. Shah leads Atmiya Ayurveda with a commitment to listening deeply to each individual before shaping a thoughtful, personalised care plan rooted in classical Ayurvedic principles and integrative clinical awareness.',
            consultationFocus: ['Personalised Ayurvedic Consultations', 'Nadi Pariksha & Constitutional Assessment'],
            photoUrl: null,
          },
          {
            id: 'doc-pranita',
            name: 'Dr. Pranita S. Shah',
            role: 'Co-Founder — Atmiya Ayurveda',
            title: 'Senior Ayurveda Physician',
            qualifications: ['BAMS', 'MD Medicine (Ayurveda)'],
            bio: 'Dr. Pranita S. Shah brings postgraduate Ayurvedic medical training and compassionate clinical attention to every consultation.',
            consultationFocus: ['Comprehensive Kayachikitsa Consultations', 'Digestive & Metabolic Balance'],
            photoUrl: null,
          },
        ];

  return source.map((doc) => ({
    '@context': 'https://schema.org',
    '@type': 'Person',
    '@id': `${SITE_URL}/doctors#${doc.id === 'doc-sahaj' ? 'dr-sahaj-shah' : doc.id === 'doc-pranita' ? 'dr-pranita-shah' : doc.id}`,
    name: doc.name,
    jobTitle: `${doc.title} (${doc.role})`,
    description: doc.bio,
    knowsAbout: [...CORE_KNOWS_ABOUT, ...doc.consultationFocus],
    hasCredential: doc.qualifications.map((q) => ({
      '@type': 'EducationalOccupationalCredential',
      credentialCategory: q,
    })),
    worksFor: { '@id': `${SITE_URL}/#organization` },
    url: `${SITE_URL}/doctors`,
  }));
}

export function buildBreadcrumbSchema(items: Array<{ name: string; path: string }>): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: items.map((item, idx) => ({
      '@type': 'ListItem',
      position: idx + 1,
      name: item.name,
      item: `${SITE_URL}${item.path === '/' ? '/' : item.path}`,
    })),
  };
}

export function buildFaqSchema(faqs: AeoFaqItem[]): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };
}

export function buildWebPageSchema(opts: {
  path: string;
  name: string;
  description: string;
  type?: 'WebPage' | 'ContactPage' | 'CollectionPage' | 'AboutPage';
}): Record<string, unknown> {
  const url = `${SITE_URL}${opts.path === '/' ? '/' : opts.path}`;
  return {
    '@context': 'https://schema.org',
    '@type': opts.type || 'WebPage',
    '@id': `${url}#webpage`,
    url,
    name: opts.name,
    description: opts.description,
    inLanguage: 'en-IN',
    isPartOf: { '@id': `${SITE_URL}/#website` },
    about: { '@id': `${SITE_URL}/#organization` },
  };
}

export function buildProductSchema(product: Product): Record<string, unknown> {
  const url = `${SITE_URL}/product/${product.slug}`;
  const image = resolveAbsoluteImageUrl(product.imageUrl);
  const displayTitle = getProductDisplayTitle(product);
  const cleanDescription = getEffectiveProductDescription(product);
  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': `${url}#product`,
    name: displayTitle,
    description: cleanDescription,
    sku: product.id,
    category: product.category,
    image: [
      image,
      ...product.galleryUrls
        .map((g) => resolveAbsoluteImageUrl(g))
        .filter((g) => g !== DEFAULT_OG_IMAGE),
    ],
    brand: {
      '@type': 'Brand',
      name: SITE_NAME,
    },
    url,
  };

  if (typeof product.price === 'number' && product.price > 0) {
    schema.offers = {
      '@type': 'Offer',
      url,
      priceCurrency: 'INR',
      price: product.price,
      availability: product.inStock ? 'https://schema.org/InStock' : 'https://schema.org/OutOfStock',
      seller: { '@id': `${SITE_URL}/#organization` },
    };
  }

  return schema;
}

export function buildArticleSchema(article: JournalArticle): Record<string, unknown> {
  const url = `${SITE_URL}/blogs/${article.slug}`;
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    '@id': `${url}#article`,
    headline: article.title,
    description: article.excerpt,
    articleSection: article.category,
    inLanguage: 'en-IN',
    image: resolveAbsoluteImageUrl(article.imageUrl),
    author: {
      '@type': 'Organization',
      name: article.author || 'Atmiya Ayurveda Editorial',
      url: SITE_URL,
    },
    reviewedBy: [
      { '@type': 'Person', '@id': `${SITE_URL}/doctors#dr-sahaj-shah`, name: 'Dr. Sahaj S. Shah' },
      { '@type': 'Person', '@id': `${SITE_URL}/doctors#dr-pranita-shah`, name: 'Dr. Pranita S. Shah' },
    ],
    publisher: { '@id': `${SITE_URL}/#organization` },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': url,
    },
    url,
  };
}

const BLOG_SLUG_ALIASES: Record<string, string> = {
  'art-1798020226261': 'after-15-years-of-ayurveda-still-a-student',
};

function canonicalArticleSlug(slug: string): string {
  return BLOG_SLUG_ALIASES[slug] || slug;
}

const KEYWORD_SEO_OVERRIDES: Record<string, { title: string; description: string }> = {
  '/': {
    title: 'Ayurvedic Clinic in Mumbai: Consultations & Herbs | Atmiya',
    description: 'Visit Atmiya Ayurveda in Andheri West or Malad West, Mumbai. Book an in-person or online Ayurvedic consultation, or shop our herbal tablets.',
  },
  '/shop': {
    title: 'Buy Ayurvedic Herbal Tablets Online | Atmiya Ayurveda',
    description: 'Shop Ayurvedic herbal tablets from Atmiya Ayurveda, including Ashwagandha, Brahmi, Giloy and Shatavari. View ingredients, pack sizes and prices.',
  },
  '/product/ashwagandha': {
    title: 'Ashwagandha Tablets 250 mg | Atmiya Ayurveda',
    description: 'Buy Atmiya Ayurveda Ashwagandha tablets with 250 mg Withania somnifera root extract. Check the price, ingredients, usage and precautions.',
  },
  '/product/brahmi': {
    title: 'Brahmi (Bacopa Monnieri) Tablets | Atmiya Ayurveda',
    description: 'Buy Atmiya Ayurveda Brahmi ghan tablets, 60 tablets, each with 250 mg Bacopa monnieri extract. See the price, ingredients and usage instructions.',
  },
  '/product/giloy': {
    title: 'Giloy Tablets (Guduchi Ghan Vati) | Atmiya Ayurveda',
    description: 'Buy 60 Giloy (Guduchi) ghan tablets from Atmiya Ayurveda. Each tablet has 250 mg Tinospora cordifolia stem extract. View price and usage.',
  },
  '/product/gudmar': {
    title: 'Gudmar (Gurmar) Tablets | Atmiya Ayurveda',
    description: 'Buy 60 Gudmar ghan tablets from Atmiya Ayurveda, each with 250 mg Gymnema sylvestre leaf extract. Check ingredients, price and precautions.',
  },
  '/product/neem': {
    title: 'Neem Leaf Extract Tablets | Atmiya Ayurveda',
    description: 'Buy 60 Neem ghan tablets from Atmiya Ayurveda. Each contains 250 mg Azadirachta indica leaf extract. See the price, usage and precautions.',
  },
  '/product/safed-musli-ghan-tablet': {
    title: 'Safed Musli Ghan Tablets | Atmiya Ayurveda',
    description: 'Buy Atmiya Ayurveda Safed Musli ghan tablets with 250 mg Asparagus adscendens root extract. View the ingredients, price and usage instructions.',
  },
  '/product/shatavari-ghan-tablet': {
    title: 'Shatavari Ghan Tablets | Atmiya Ayurveda',
    description: 'Buy 60 Shatavari ghan tablets from Atmiya Ayurveda, each with 250 mg Asparagus racemosus root extract. Check the price, ingredients and usage.',
  },
  '/product/shrigru-ghan-tablet': {
    title: 'Moringa (Shigru) Leaf Tablets | Atmiya Ayurveda',
    description: 'Buy 60 Shrigru ghan tablets containing 250 mg Moringa oleifera leaf extract each. View the price, ingredients and usage at Atmiya Ayurveda.',
  },
  '/product/tulsi-ghan-tablet': {
    title: 'Tulsi Extract Ghan Tablets | Atmiya Ayurveda',
    description: 'Buy 60 Tulsi ghan tablets from Atmiya Ayurveda. Each tablet contains 250 mg Ocimum sanctum leaf extract. See the price, usage and precautions.',
  },
  '/consultations': {
    title: 'Ayurvedic Consultation in Mumbai & Online | Atmiya Ayurveda',
    description: 'Book an Ayurvedic consultation in Mumbai with Dr. Sahaj Shah or Dr. Pranita Shah. Clinic visits are ₹1,500; online first visits are ₹1,000.',
  },
  '/ayurvedic-clinic-andheri-west': {
    title: 'Ayurvedic Clinic in Andheri West, Mumbai | Atmiya Ayurveda',
    description: 'Book an Ayurvedic doctor in Andheri West (Amboli), Mumbai. Atmiya Ayurveda offers consultations with Nadi Pariksha by appointment for ₹1,500.',
  },
  '/ayurvedic-clinic-malad-west': {
    title: 'Ayurvedic Clinic in Malad West, Mumbai | Atmiya Ayurveda',
    description: 'Book an Ayurvedic consultation in Malad West, Mumbai with Dr. Sahaj Shah or Dr. Pranita Shah. Learn about Nadi Pariksha and appointment booking.',
  },
  '/nadi-pariksha-mumbai': {
    title: 'Nadi Pariksha in Mumbai: Ayurvedic Pulse Reading | Atmiya',
    description: 'Learn about Nadi Pariksha at Atmiya Ayurveda in Mumbai. Pulse reading is included in the ₹1,500 first in-person consultation, by appointment.',
  },
  '/online-consultation': {
    title: 'Online Ayurvedic Consultation in India | Atmiya Ayurveda',
    description: 'Book an online video consultation with Atmiya Ayurveda for diet, lifestyle and herbal guidance. First visit ₹1,000; follow-up ₹350.',
  },
  '/panchakarma-consultation': {
    title: 'Panchakarma Consultation in Mumbai | Atmiya Ayurveda',
    description: 'Book a Panchakarma consultation in Mumbai at Atmiya Ayurveda. Our Ayurvedic doctors consider Panchakarma only after an individual evaluation.',
  },
  '/doctors': {
    title: 'Ayurvedic Doctors in Mumbai | Atmiya Ayurveda',
    description: 'Meet Dr. Sahaj Shah and Dr. Pranita Shah, Ayurvedic doctors at Atmiya Ayurveda in Mumbai, and see their qualifications and consultation options.',
  },
  '/doctors/dr-pranita-shah': {
    title: 'Dr. Pranita Shah: Female Ayurvedic Doctor Mumbai | Atmiya',
    description: 'Dr. Pranita Shah, BAMS, MD Kayachikitsa, offers Ayurvedic consultations in Mumbai and online. Read about her training and book an appointment.',
  },
  '/herbs': {
    title: 'Ayurvedic Herbs Guide: Botanical Names | Atmiya Ayurveda',
    description: 'Learn about common Ayurvedic herbs, including their botanical names, the plant parts used and their traditional place in Ayurveda.',
  },
  '/blogs/understanding-nadi-pariksha': {
    title: 'What Is Nadi Pariksha in Ayurveda? | Atmiya Ayurveda',
    description: 'Understand what happens during Nadi Pariksha, the traditional Ayurvedic pulse assessment, and how it is used alongside your medical history.',
  },
};

export function resolveSeoForRoute(rawPathname: string, ctx: SeoContextData = {}): SeoResolution {
  const res = resolveSeoForRouteInner(rawPathname, ctx);
  const override = res.statusCode === 200 ? KEYWORD_SEO_OVERRIDES[res.canonicalPath] : undefined;
  if (override) {
    return {
      ...res,
      title: override.title,
      description: override.description,
    };
  }
  return res;
}

function resolveSeoForRouteInner(rawPathname: string, ctx: SeoContextData = {}): SeoResolution {
  const path = normalizePathname(rawPathname);
  const products = (ctx.products || []).filter((p) => isPublicProduct(p, ctx.settings));
  const articles = (ctx.articles || []).filter((a) => isPublicArticle(a));
  const settings = ctx.settings;
  const doctors = ctx.doctors;

  const baseOrg = buildOrganizationSchema();
  const baseSite = buildWebSiteSchema();

  // Private / transactional routes -> noindex, nofollow
  const privateRoutes: Record<string, { title: string; description: string }> = {
    '/cart': {
      title: 'Shopping Bag | Atmiya Ayurveda',
      description: 'Review your selected Ayurvedic herbal formulations before checkout.',
    },
    '/checkout': {
      title: 'Checkout | Atmiya Ayurveda',
      description: 'Complete your Atmiya Ayurveda order with Cashfree or Cash on Delivery.',
    },
    '/order-confirmation': {
      title: 'Order Confirmation | Atmiya Ayurveda',
      description: 'Your Atmiya Ayurveda order confirmation and reference details.',
    },
    '/account': {
      title: 'Customer Account | Atmiya Ayurveda',
      description: 'Manage your Atmiya Ayurveda orders, consultations, and saved addresses.',
    },
    [ADMIN_ROUTE_PATH]: {
      title: 'Clinic Administration | Atmiya Ayurveda',
      description: 'Internal clinic administration dashboard.',
    },
  };

  if (privateRoutes[path]) {
    const meta = privateRoutes[path];
    return {
      statusCode: 200,
      canonicalPath: path,
      canonicalUrl: `${SITE_URL}${path}`,
      title: meta.title,
      description: meta.description,
      keywords: 'Atmiya Ayurveda',
      robots: 'noindex, nofollow',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      twitterCard: 'summary_large_image',
      jsonLd: [],
      bodySnapshotHtml: '',
    };
  }

  const city = findCityConsultationPage(path, { includeDrafts: true });
  if (city) {
    const zones = getCityZones(city.path);
    const sectionsHtml = city.sections
      .map((section) => {
        const paragraphs = section.body.map((p) => `<p>${esc(p)}</p>`).join('');
        const bullets = section.bullets?.length
          ? `<ul>${section.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>`
          : '';
        const table = section.table
          ? `<table><thead><tr>${section.table.headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${section.table.rows
              .map((row) => `<tr>${row.map((cell) => `<td>${esc(cell)}</td>`).join('')}</tr>`)
              .join('')}</tbody></table>`
          : '';
        return `<section><h2>${esc(section.heading)}</h2>${paragraphs}${bullets}${table}</section>`;
      })
      .join('');
    const zonesHtml = `<section><h2>${esc(city.localitiesHeading)}</h2><p>${esc(city.localitiesIntro)}</p>${zones
      .map(
        (z) =>
          `<article><h3>${esc(z.displayLabel)}</h3><p>${esc(
            z.localities.map(formatLocalityLabel).join(' · '),
          )}</p></article>`,
      )
      .join('')}</section>`;
    const linksHtml = `<section><h2>Related Pages</h2><ul>${city.links
      .map((l) => `<li><a href="${esc(l.path)}">${esc(l.label)}</a></li>`)
      .join('')}</ul></section>`;
    const disclaimerHtml = `<p><strong>Medical Disclaimer:</strong> ${esc(CITY_DISCLAIMER)} <a href="/medical-disclaimer">Medical Disclaimer</a>.</p>`;

    return {
      statusCode: 200,
      canonicalPath: city.path,
      canonicalUrl: `${SITE_URL}${city.path}`,
      title: city.title,
      description: city.metaDescription,
      keywords: '',
      robots: city.published ? 'index, follow, max-image-preview:large' : 'noindex, nofollow',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      twitterCard: 'summary_large_image',
      jsonLd: [
        baseOrg,
        buildWebPageSchema({ path: city.path, name: city.title, description: city.metaDescription }),
        {
          '@context': 'https://schema.org',
          '@type': 'Service',
          '@id': `${SITE_URL}${city.path}#service`,
          name: `Online Ayurvedic Video Consultation — ${city.cityName}`,
          serviceType: 'Online Ayurvedic video consultation',
          provider: { '@id': `${SITE_URL}/#organization` },
          areaServed: { '@type': 'City', name: city.areaServed },
          availableChannel: {
            '@type': 'ServiceChannel',
            serviceUrl: `${SITE_URL}/consultations`,
          },
          performer: [
            {
              '@type': 'Physician',
              '@id': `${SITE_URL}/doctors/dr-sahaj-shah`,
              name: 'Dr. Sahaj S. Shah',
              url: `${SITE_URL}/doctors/dr-sahaj-shah`,
            },
            {
              '@type': 'Physician',
              '@id': `${SITE_URL}/doctors/dr-pranita-shah`,
              name: 'Dr. Pranita S. Shah',
              url: `${SITE_URL}/doctors/dr-pranita-shah`,
            },
          ],
        },
        buildBreadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Online Consultation', path: '/online-consultation' },
          { name: city.breadcrumbLabel, path: city.path },
        ]),
      ],
      bodySnapshotHtml: renderSnapshotShell({
        h1: city.h1,
        intro: city.intro,
        bodyHtml: `${sectionsHtml}${zonesHtml}${linksHtml}${disclaimerHtml}`,
        faqs: city.faqs.map((f) => ({ question: f.question, answer: f.answer })),
      }),
    };
  }

  const guide = findGuideByPath(path, { includeDrafts: ctx.includeDrafts });
  if (guide) {
    const approved = isGuideApproved(guide, GUIDE_REVIEWS);
    const review = approved ? GUIDE_REVIEWS[guide.path] : undefined;
    const reviewer = review ? GUIDE_REVIEWERS[review.reviewerId] : undefined;
    const sectionsHtml = guide.sections
      .map((section) => {
        const paragraphs = section.body.map((p) => `<p>${esc(p)}</p>`).join('');
        const bullets = section.bullets?.length
          ? `<ul>${section.bullets.map((b) => `<li>${esc(b)}</li>`).join('')}</ul>`
          : '';
        const table = section.table
          ? `<table><thead><tr>${section.table.headers.map((h) => `<th>${esc(h)}</th>`).join('')}</tr></thead><tbody>${section.table.rows
              .map((row) => `<tr>${row.map((cell) => `<td>${esc(cell)}</td>`).join('')}</tr>`)
              .join('')}</tbody></table>`
          : '';
        return `<section><h2>${esc(section.heading)}</h2>${paragraphs}${bullets}${table}</section>`;
      })
      .join('');
    const relatedHtml = publicGuideLinks(guide, ctx.includeDrafts)
      .map((link) => `<li><a href="${esc(link.path)}">${esc(link.label)}</a></li>`)
      .join('');
    const refsHtml = guide.references?.length
      ? `<section><h2>References</h2><ul>${guide.references
          .map((ref) => `<li><a href="${esc(ref.url)}">${esc(ref.label)}</a></li>`)
          .join('')}</ul></section>`
      : '';
    const reviewerHtml =
      reviewer && review
        ? `<p>Reviewed by ${esc(reviewer.name)} (${esc(reviewer.credentials)}) on ${esc(review.reviewedOn)}.</p>`
        : '';
    const disclaimerHtml = `<p><strong>Medical Disclaimer:</strong> ${esc(GUIDE_MEDICAL_DISCLAIMER)} <a href="/medical-disclaimer">Medical Disclaimer</a>.</p>`;

    const breadcrumbItems =
      guide.kind === 'article'
        ? [{ name: 'Home', path: '/' }, { name: 'Blogs', path: '/blogs' }, { name: guide.h1, path }]
        : guide.kind === 'guide'
          ? [{ name: 'Home', path: '/' }, { name: 'Guides', path: '/shop' }, { name: guide.h1, path }]
          : [{ name: 'Home', path: '/' }, { name: guide.h1, path }];

    const jsonLd: Record<string, unknown>[] = [
      baseOrg,
      guide.kind === 'faq'
        ? buildWebPageSchema({ path, name: guide.title, description: guide.metaDescription, type: 'WebPage' })
        : {
            '@context': 'https://schema.org',
            '@type': guide.kind === 'article' ? 'BlogPosting' : 'Article',
            '@id': `${SITE_URL}${path}#article`,
            headline: guide.h1,
            description: guide.metaDescription,
            inLanguage: 'en-IN',
            publisher: { '@id': `${SITE_URL}/#organization` },
            mainEntityOfPage: { '@type': 'WebPage', '@id': `${SITE_URL}${path}` },
            url: `${SITE_URL}${path}`,
            ...(reviewer && review
              ? {
                  reviewedBy: { '@type': 'Person', name: reviewer.name, url: `${SITE_URL}${reviewer.path}` },
                  lastReviewed: review.reviewedOn,
                }
              : {}),
          },
      buildBreadcrumbSchema(breadcrumbItems),
    ];
    if (guide.faqs && guide.faqs.length > 0) {
      jsonLd.push(
        buildFaqSchema(guide.faqs.map((f) => ({ question: f.question, answer: f.answer }))),
      );
    }

    return {
      statusCode: 200,
      canonicalPath: path,
      canonicalUrl: `${SITE_URL}${path}`,
      title: guide.title,
      description: guide.metaDescription,
      keywords: '',
      robots:
        guide.requiresDoctorReview && !approved
          ? 'noindex, nofollow'
          : 'index, follow, max-image-preview:large',
      ogType: guide.kind === 'faq' ? 'website' : 'article',
      ogImage: DEFAULT_OG_IMAGE,
      twitterCard: 'summary_large_image',
      jsonLd,
      bodySnapshotHtml: renderSnapshotShell({
        h1: guide.h1,
        intro: guide.intro,
        bodyHtml: `${reviewerHtml}${sectionsHtml}${
          relatedHtml ? `<section><h2>Related Pages &amp; Resources</h2><ul>${relatedHtml}</ul></section>` : ''
        }${refsHtml}${disclaimerHtml}`,
        faqs: guide.faqs?.map((f) => ({ question: f.question, answer: f.answer })),
      }),
    };
  }

  const knowledge = findPublishedKnowledgePage(path);
  if (knowledge) {
    const { page, review } = knowledge;
    const reviewers = knowledgeReviewers(review);
    const title = `${page.title} | Atmiya Ayurveda`;
    const body = page.sections.map(section =>
      `<section><h2>${esc(section.heading)}</h2>${section.body.map(p => `<p>${esc(p)}</p>`).join('')}</section>`
    ).join('');
    const related = publicKnowledgeLinks(page).map(link => `<li><a href="${esc(link.path)}">${esc(link.label)}</a></li>`).join('');
    const refs = page.sources.map(source => `<li><a href="${esc(source.url)}">${esc(source.label)}</a></li>`).join('');
    return {
      statusCode: 200,
      canonicalPath: path,
      canonicalUrl: `${SITE_URL}${path}`,
      title,
      description: page.description,
      keywords: '',
      robots: 'index, follow, max-image-preview:large',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      twitterCard: 'summary_large_image',
      jsonLd: [
        baseOrg,
        {
          ...buildWebPageSchema({ path, name: title, description: page.description, type: page.category === 'hub' ? 'CollectionPage' : 'WebPage' }),
          ...(page.category === 'symptom' || page.category === 'condition' ? { '@type': 'MedicalWebPage' } : {}),
          reviewedBy: reviewers.map(reviewer => ({ '@type': 'Person', name: reviewer.name, url: SITE_URL + reviewer.path })),
          lastReviewed: review.reviewedOn,
          citation: page.sources.map(source => source.url),
        },
        buildBreadcrumbSchema([{ name: 'Home', path: '/' }, { name: 'Ayurvedic education', path: '/blogs' }, { name: page.title, path }]),
      ],
      bodySnapshotHtml: renderSnapshotShell({
        h1: page.title,
        intro: page.intro,
        bodyHtml: `<p>Clinically reviewed by ${reviewers.map(reviewer => esc(reviewer.name)).join(' and ')} on ${esc(review.reviewedOn)}.</p>${body}<section><h2>Related resources</h2><ul>${related}</ul></section><section><h2>References</h2><ul>${refs}</ul><p><strong>Medical disclaimer:</strong> ${esc(KNOWLEDGE_DISCLAIMER)}</p></section>`,
      }),
    };
  }

  // Static public routes
  if (path === '/') {
    const title = 'Atmiya Ayurveda | Ayurvedic Clinic in Mumbai — Consultations & Herbal Medicine';
    const description =
      'Trusted Ayurvedic clinic in Andheri West & Malad West, Mumbai led by Dr. Sahaj Shah & Dr. Pranita Shah. Book in-person Nadi Pariksha or online Ayurvedic consultation & explore herbal medicines.';
    const keywords =
      'Atmiya Ayurveda, Ayurvedic clinic in Mumbai, Ayurveda clinic Andheri West, Ayurveda clinic Malad West, Ayurvedic consultation Mumbai, online Ayurvedic consultation, Ayurvedic medicine, herbal formulations, Nadi Pariksha Mumbai, Ayurvedic pulse reading, Dr. Sahaj Shah, Dr. Pranita Shah, personalised Ayurvedic care, integrative Ayurvedic care';

    const articleLinks = articles
      .slice(0, 8)
      .map((a) => `<li><a href="/blogs/${esc(a.slug)}">${esc(a.title)}</a> — ${esc(a.excerpt)}</li>`)
      .join('');
    const prodLinks = products
      .slice(0, 8)
      .map((p) => `<li><a href="/product/${esc(p.slug)}">${esc(p.name)}</a> (${esc(p.category)})</li>`)
      .join('');

    return {
      statusCode: 200,
      canonicalPath: '/',
      canonicalUrl: `${SITE_URL}/`,
      title,
      description,
      keywords,
      robots: 'index, follow, max-image-preview:large',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      twitterCard: 'summary_large_image',
      jsonLd: [
        baseOrg,
        baseSite,
        ...buildClinicLocationsSchema(settings),
        ...buildDoctorsSchema(doctors),
        buildWebPageSchema({ path: '/', name: title, description }),
        buildFaqSchema(ATMIYA_AEO_FAQS),
      ],
      bodySnapshotHtml: renderSnapshotShell({
        h1: 'Ayurvedic Clinic in Mumbai',
        intro:
          'Book a personalised Ayurvedic consultation at Atmiya Ayurveda in Andheri West (Amboli) and Malad West, Mumbai. Consult Dr. Sahaj Shah or Dr. Pranita Shah for in-person consultations including Nadi Pariksha (pulse reading), or online video consultations. Explore thoughtfully developed herbal formulations.',
        bodyHtml: `<section><h2>Ayurvedic Services in Mumbai &amp; Online</h2><ul><li><a href="/consultations">In-Person Ayurvedic Consultation with Nadi Pariksha (₹1,500)</a></li><li><a href="/consultations">Online Video Ayurvedic Consultation (₹1,000)</a></li><li><a href="/shop">Ayurvedic Medicine &amp; Herbal Formulations</a></li><li><a href="/assessments">Ayurvedic Prakriti, Vikriti &amp; Agni Assessments</a></li></ul></section><section><h2>Our Ayurvedic Doctors in Mumbai</h2><ul><li><strong>Dr. Sahaj S. Shah</strong> — B.A.M.S., M.S. Surgery (Ayurveda), Advanced Fellowship in Integrative Oncology</li><li><strong>Dr. Pranita S. Shah</strong> — B.A.M.S., M.D. Medicine (Ayurveda / Kayachikitsa)</li></ul><p><a href="/doctors">View full doctor profiles</a></p></section>${
          prodLinks ? `<section><h2>Featured Ayurvedic Formulations</h2><ul>${prodLinks}</ul></section>` : ''
        }<section><h2>From Our Ayurvedic Blogs</h2><ul>${articleLinks}</ul></section><section><h2>Visit Our Clinic</h2><p><a href="/ayurvedic-clinic-andheri-west">Our Andheri West Clinic</a> · <a href="/ayurvedic-clinic-malad-west">Our Malad West Clinic</a> · <a href="/nadi-pariksha-mumbai">Nadi Pariksha in Mumbai</a></p></section>`,
        faqs: ATMIYA_AEO_FAQS,
      }),
    };
  }

  if (path === '/about') {
    const title = 'About Atmiya Ayurveda | Personalised Ayurvedic Clinic in Andheri West & Malad West';
    const description =
      'Meet Atmiya Ayurveda, an Ayurvedic clinic in Andheri West & Malad West, Mumbai led by Dr. Sahaj Shah (B.A.M.S., M.S.) and Dr. Pranita Shah (B.A.M.S., M.D.). Classical Ayurveda with modern report review.';
    const keywords =
      'About Atmiya Ayurveda, Ayurvedic clinic in Mumbai, Andheri West Amboli Ayurveda, Malad West Ayurveda, five-point Ayurvedic care, Marma therapy Mumbai, Panchakarma evaluation Mumbai, Dr. Sahaj Shah, Dr. Pranita Shah';
    return {
      statusCode: 200,
      canonicalPath: '/about',
      canonicalUrl: `${SITE_URL}/about`,
      title,
      description,
      keywords,
      robots: 'index, follow, max-image-preview:large',
      ogType: 'website',
      ogImage: `${SITE_URL}/assets/atmiya/atmiya-founders.webp`,
      twitterCard: 'summary_large_image',
      jsonLd: [
        baseOrg,
        ...buildClinicLocationsSchema(settings),
        buildWebPageSchema({ path: '/about', name: title, description, type: 'AboutPage' }),
        buildBreadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'About Us', path: '/about' },
        ]),
        buildFaqSchema([
          {
            question: DEFAULT_ABOUT_US_CONFIG.feesHeading,
            answer: DEFAULT_ABOUT_US_CONFIG.feesNote,
          },
        ]),
      ],
      bodySnapshotHtml: renderSnapshotShell({
        h1: 'About Atmiya Ayurveda — Rooted in Tradition, Powered by Precision',
        intro: DEFAULT_ABOUT_US_CONFIG.heroSubtitle,
        bodyHtml: `<section><h2>Who We Are</h2><p>${esc(
          DEFAULT_ABOUT_US_CONFIG.whoWeAreBody
        )}</p></section><section><h2>Our Five-Point Process</h2><ul>${DEFAULT_ABOUT_US_CONFIG.fivePointSteps
          .map((s) => `<li><strong>${esc(s.title)}:</strong> ${esc(s.body)}</li>`)
          .join('')}</ul></section>`,
        faqs: [
          {
            question: DEFAULT_ABOUT_US_CONFIG.feesHeading,
            answer: DEFAULT_ABOUT_US_CONFIG.feesNote,
          },
        ],
      }),
    };
  }

  if (path === '/consultations') {
    const title = 'Ayurvedic Consultation in Mumbai & Online | Nadi Pariksha — Atmiya Ayurveda';
    const description =
      'Book an Ayurvedic consultation in Andheri West or Malad West, Mumbai (with Nadi Pariksha pulse reading, ₹1,500) or an online video Ayurvedic consultation (₹1,000) with Dr. Sahaj Shah or Dr. Pranita Shah.';
    const keywords =
      'Ayurvedic consultation, Ayurvedic consultation in Mumbai, online Ayurvedic consultation India, Nadi Pariksha Mumbai, Ayurvedic pulse reading Andheri West, book Ayurvedic doctor Mumbai, Marma therapy, Atmiya Ayurveda consultation fees';
    return {
      statusCode: 200,
      canonicalPath: '/consultations',
      canonicalUrl: `${SITE_URL}/consultations`,
      title,
      description,
      keywords,
      robots: 'index, follow, max-image-preview:large',
      ogType: 'website',
      ogImage: `${SITE_URL}/assets/atmiya/pulse-reading-marma.webp`,
      twitterCard: 'summary_large_image',
      jsonLd: [
        baseOrg,
        ...buildClinicLocationsSchema(settings),
        buildWebPageSchema({ path: '/consultations', name: title, description }),
        buildBreadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Consultations', path: '/consultations' },
        ]),
        buildFaqSchema(ATMIYA_AEO_FAQS),
      ],
      bodySnapshotHtml: renderSnapshotShell({
        h1: 'Ayurvedic Consultations in Mumbai & Online Video Appointments',
        intro:
          'Schedule an in-person Ayurvedic clinic visit in Mumbai (Andheri West or Malad West) including Nadi Pariksha, or book an online video Ayurvedic consultation with Dr. Sahaj S. Shah or Dr. Pranita S. Shah.',
        bodyHtml: `<section><h2>Consultation Options &amp; Fees</h2><ul><li><strong>In-Person Clinic (Mumbai):</strong> ₹1,500 first consultation (includes Nadi Pariksha pulse reading) · ₹500 follow-up</li><li><strong>Online Video Consultation:</strong> ₹1,000 first consultation · ₹350 follow-up</li></ul><p><a href="/nadi-pariksha-mumbai">Learn about Nadi Pariksha in Mumbai</a></p></section><section><h2>What Your Session Covers</h2><ul><li>Personalised Ayurvedic Prakriti &amp; Vikriti assessment</li><li>Nadi Pariksha — traditional Ayurvedic pulse evaluation (In-Person)</li><li>Custom dietary, lifestyle &amp; daily routine (Dinacharya) guidance</li><li>Tailored classical herbal formulation recommendations</li><li>Mindfulness &amp; integrative supportive care</li><li>Structured Followup Appointments (₹500 In-Person · ₹350 Video)</li></ul><p><a href="/ayurvedic-clinic-andheri-west">Andheri West Clinic</a> · <a href="/ayurvedic-clinic-malad-west">Malad West Clinic</a> · <a href="/nadi-pariksha-mumbai">Nadi Pariksha in Mumbai</a></p></section>`,
        faqs: ATMIYA_AEO_FAQS,
      }),
    };
  }

  if (path === '/doctors') {
    const title = 'Ayurvedic Doctors in Mumbai | Dr. Sahaj Shah & Dr. Pranita Shah — Atmiya Ayurveda';
    const description =
      'Meet our experienced Ayurvedic physicians in Mumbai: Dr. Sahaj S. Shah (B.A.M.S., M.S. Surgery) and Dr. Pranita S. Shah (B.A.M.S., M.D. Kayachikitsa), 15+ years clinical experience in Nadi Pariksha & personalised care.';
    const keywords =
      'Ayurvedic doctors in Mumbai, best Ayurvedic physician Andheri West, Dr. Sahaj S. Shah, Dr. Pranita S. Shah, BAMS MD Ayurveda Mumbai, BAMS MS Ayurveda Mumbai, Nadi Pariksha doctor Mumbai';
    const docList = buildDoctorsSchema(doctors)
      .map(
        (d) =>
          `<article><h2>${esc(String(d.name))}</h2><p>${esc(
            String(d.jobTitle)
          )}</p><p>${esc(String(d.description))}</p></article>`
      )
      .join('');
    return {
      statusCode: 200,
      canonicalPath: '/doctors',
      canonicalUrl: `${SITE_URL}/doctors`,
      title,
      description,
      keywords,
      robots: 'index, follow, max-image-preview:large',
      ogType: 'website',
      ogImage: `${SITE_URL}/assets/atmiya/atmiya-founders.webp`,
      twitterCard: 'summary_large_image',
      jsonLd: [
        baseOrg,
        ...buildDoctorsSchema(doctors),
        buildWebPageSchema({ path: '/doctors', name: title, description }),
        buildBreadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Our Doctors', path: '/doctors' },
        ]),
      ],
      bodySnapshotHtml: renderSnapshotShell({
        h1: 'Ayurvedic Doctors in Mumbai — Dr. Sahaj S. Shah & Dr. Pranita S. Shah',
        intro:
          'Postgraduate Ayurvedic physicians leading Atmiya Ayurveda in Andheri West and Malad West, Mumbai, and online consultations worldwide.',
        bodyHtml: docList,
      }),
    };
  }

  if (path === '/gallery') {
    const title = 'Clinic Gallery | Atmiya Ayurveda Mumbai';
    const description =
      'View clinic photographs and general gallery information from Atmiya Ayurveda.';
    const keywords =
      'Atmiya Ayurveda gallery, Ayurvedic clinic Mumbai photos';
    return {
      statusCode: 200,
      canonicalPath: '/gallery',
      canonicalUrl: `${SITE_URL}/gallery`,
      title,
      description,
      keywords,
      robots: 'index, follow, max-image-preview:large',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      twitterCard: 'summary_large_image',
      jsonLd: [
        baseOrg,
        buildWebPageSchema({ path: '/gallery', name: title, description, type: 'CollectionPage' }),
        buildBreadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Gallery', path: '/gallery' },
        ]),
      ],
      bodySnapshotHtml: renderSnapshotShell({
        h1: 'Clinic Gallery — Atmiya Ayurveda',
        intro: description,
        bodyHtml: `<p>Clinic and event photographs.</p>`,
      }),
    };
  }

  if (path === '/assessments') {
    const title = 'Free Ayurvedic Assessments (Prakriti, Agni & Dosha) | Atmiya Ayurveda';
    const description =
      'Take guided Ayurvedic self-assessments for Prakriti, Vikriti, Dosha balance, and Agni awareness from Atmiya Ayurveda—educational tools designed to support your physician-led Ayurvedic consultation.';
    const keywords =
      'Ayurvedic assessment, Prakriti test, Dosha quiz Ayurveda, Agni assessment, Vata Pitta Kapha test, Atmiya Ayurveda assessments';
    return {
      statusCode: 200,
      canonicalPath: '/assessments',
      canonicalUrl: `${SITE_URL}/assessments`,
      title,
      description,
      keywords,
      robots: 'index, follow, max-image-preview:large',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      twitterCard: 'summary_large_image',
      jsonLd: [
        baseOrg,
        buildWebPageSchema({ path: '/assessments', name: title, description }),
        buildBreadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Assessments', path: '/assessments' },
        ]),
      ],
      bodySnapshotHtml: renderSnapshotShell({
        h1: 'Ayurvedic Self-Assessments — Prakriti, Dosha & Agni Awareness',
        intro:
          'Explore guided educational Ayurvedic questionnaires designed as a helpful companion to a personalised consultation with our Mumbai physicians.',
        bodyHtml: `<p><a href="/consultations">Book an in-person or online Ayurvedic consultation</a> for clinical evaluation and personalised recommendations.</p>`,
      }),
    };
  }

  if (path === '/shop') {
    const title = 'Ayurvedic Medicine & Herbal Formulations Online | Atmiya Ayurveda';
    const description =
      'Explore classical and practitioner-guided Ayurvedic medicine and herbal formulations from Atmiya Ayurveda in Mumbai. Transparent INR pricing for digestive, stress, skin, hair, respiratory & daily wellness.';
    const keywords =
      'Ayurvedic medicine, Ayurvedic herbal formulations, buy Ayurvedic medicine online India, Atmiya Ayurveda shop, digestive wellness Ayurveda, herbal oils Mumbai, Ashwagandha tablet';
    const prodList = products
      .map(
        (p) =>
          `<li><a href="/product/${esc(p.slug)}">${esc(getProductDisplayTitle(p))}</a> — ${esc(p.category)}${
            typeof p.price === 'number' && p.price > 0 ? ` (₹${p.price})` : ''
          }: ${esc(getEffectiveProductDescription(p))}</li>`
      )
      .join('');
    return {
      statusCode: 200,
      canonicalPath: '/shop',
      canonicalUrl: `${SITE_URL}/shop`,
      title,
      description,
      keywords,
      robots: 'index, follow, max-image-preview:large',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      twitterCard: 'summary_large_image',
      jsonLd: [
        baseOrg,
        buildWebPageSchema({ path: '/shop', name: title, description, type: 'CollectionPage' }),
        buildBreadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Shop', path: '/shop' },
        ]),
      ],
      bodySnapshotHtml: renderSnapshotShell({
        h1: 'Buy Ayurvedic Herbal Tablets Online',
        intro:
          'Classical and practitioner-guided Ayurvedic herbal formulations across Digestive Wellness, Mind & Emotional Well-being, Women’s Wellness, Respiratory Wellness, Skin & Hair Care, Daily Wellness, and Herbal Oils.',
        bodyHtml: prodList
          ? `<ul>${prodList}</ul>`
          : `<p>Our Ayurvedic apothecary collection is being updated. Please <a href="/consultations">book a consultation</a> for personalised herbal guidance.</p>`,
      }),
    };
  }

  if (path === '/blogs') {
    const title = 'Ayurvedic Blogs — Nadi Pariksha, Agni, Prakriti & Wellness | Atmiya Ayurveda';
    const description =
      'Read physician-guided educational blogs on Prakriti & Vikriti, Agni, Ama, Nadi Pariksha (pulse reading), Dinacharya, Ritucharya, and personalised Ayurvedic medicine from Atmiya Ayurveda Mumbai.';
    const keywords =
      'Ayurveda blogs, Nadi Pariksha guide, Prakriti and Vikriti, what is Ama in Ayurveda, understanding Agni Ayurveda, Ayurvedic winter wellness, Dinacharya Ritucharya';
    const artList = articles
      .map(
        (a) =>
          `<article><h2><a href="/blogs/${esc(a.slug)}">${esc(a.title)}</a></h2><p>${esc(
            a.category
          )} · ${esc(a.readTime)}</p><p>${esc(a.excerpt)}</p></article>`
      )
      .join('');
    return {
      statusCode: 200,
      canonicalPath: '/blogs',
      canonicalUrl: `${SITE_URL}/blogs`,
      title,
      description,
      keywords,
      robots: 'index, follow, max-image-preview:large',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      twitterCard: 'summary_large_image',
      jsonLd: [
        baseOrg,
        buildWebPageSchema({ path: '/blogs', name: title, description, type: 'CollectionPage' }),
        buildBreadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Blogs', path: '/blogs' },
        ]),
      ],
      bodySnapshotHtml: renderSnapshotShell({
        h1: 'Ayurvedic Blogs — Education & Clinical Perspectives',
        intro:
          'Educational essays on foundational Ayurvedic principles, digestive balance, Nadi Pariksha, seasonal living, and personalised care.',
        bodyHtml: artList,
      }),
    };
  }

  if (path === '/journal') {
    const title = 'My Journal — 32-Page Guided Reflection Journal | Atmiya Ayurveda';
    const description =
      'Open your private 32-page interactive Atmiya Ayurveda My Journal with Royal Plum, Olive & Gold, and Warm Ivory themes, browser autosave, A4 PDF print, and editable HTML download.';
    const keywords =
      'Atmiya Ayurveda My Journal, Ayurvedic reflection journal, guided wellness journal, Dinacharya journal';
    return {
      statusCode: 200,
      canonicalPath: '/journal',
      canonicalUrl: `${SITE_URL}/journal`,
      title,
      description,
      keywords,
      robots: 'index, follow, max-image-preview:large',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      twitterCard: 'summary_large_image',
      jsonLd: [
        baseOrg,
        buildWebPageSchema({ path: '/journal', name: title, description }),
        buildBreadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Journal', path: '/journal' },
        ]),
      ],
      bodySnapshotHtml: renderSnapshotShell({
        h1: 'Atmiya Ayurveda My Journal',
        intro: description,
        bodyHtml: `<p><a href="/blogs">Read Ayurvedic Blogs</a> or <a href="/account">sign in to open your journal</a>.</p>`,
      }),
    };
  }

  if (path === '/contact') {
    const title = 'Contact Atmiya Ayurveda | Andheri West & Malad West Clinics, Mumbai';
    const description =
      'Contact Atmiya Ayurveda in Andheri West (Amboli) and Malad West, Mumbai for in-person Nadi Pariksha or online Ayurvedic consultations. WhatsApp +91 97693 65699 or email contact@atmiyaayurveda.com.';
    const keywords =
      'Contact Atmiya Ayurveda, Ayurvedic clinic Andheri West address, Ayurvedic clinic Malad West Mumbai, Ayurvedic doctor phone Mumbai, Atmiya Ayurveda WhatsApp';
    return {
      statusCode: 200,
      canonicalPath: '/contact',
      canonicalUrl: `${SITE_URL}/contact`,
      title,
      description,
      keywords,
      robots: 'index, follow, max-image-preview:large',
      ogType: 'website',
      ogImage: `${SITE_URL}/assets/atmiya/contact-background.webp`,
      twitterCard: 'summary_large_image',
      jsonLd: [
        baseOrg,
        ...buildClinicLocationsSchema(settings),
        buildWebPageSchema({ path: '/contact', name: title, description, type: 'ContactPage' }),
        buildBreadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Contact', path: '/contact' },
        ]),
      ],
      bodySnapshotHtml: renderSnapshotShell({
        h1: 'Contact Atmiya Ayurveda — Andheri West & Malad West, Mumbai',
        intro:
          'Reach our Ayurvedic clinics in Mumbai for in-person Nadi Pariksha appointments, online video consultations, or herbal formulation guidance.',
        bodyHtml: `<ul><li><strong>Locations:</strong> Andheri West (Amboli), Mumbai &amp; Malad West, Mumbai, Maharashtra, India</li><li><strong>Calls:</strong> ${esc(
          VERIFIED_CONTACT.phoneCalls
        )}</li><li><strong>WhatsApp:</strong> ${esc(
          VERIFIED_CONTACT.whatsappPrimary
        )}</li><li><strong>Email:</strong> ${esc(
          VERIFIED_CONTACT.email
        )}</li><li><strong>Instagram:</strong> ${esc(VERIFIED_CONTACT.instagramHandle)}</li></ul><p><a href="/ayurvedic-clinic-andheri-west">Andheri West Clinic</a> · <a href="/ayurvedic-clinic-malad-west">Malad West Clinic</a> · <a href="/consultations">Book consultation</a></p>`,
      }),
    };
  }

  // Dedicated Phase 3 SEO Landing Pages
  if (path === '/online-consultation') {
    const title = 'Online Ayurvedic Consultation (Video) — India & Worldwide | Atmiya Ayurveda';
    const description =
      'Book an online video Ayurvedic consultation with Dr. Sahaj S. Shah or Dr. Pranita S. Shah (₹1,000 first visit, ₹350 follow-up). Personalised Prakriti, diet, lifestyle & herbal guidance across India & worldwide.';
    const keywords = 'online Ayurvedic consultation, Ayurvedic video consultation India, online Ayurvedic doctor Mumbai, Atmiya Ayurveda online consultation';
    return {
      statusCode: 200,
      canonicalPath: path,
      canonicalUrl: `${SITE_URL}${path}`,
      title,
      description,
      keywords,
      robots: 'index, follow, max-image-preview:large',
      ogType: 'website',
      ogImage: `${SITE_URL}/assets/atmiya/pulse-reading-marma.webp`,
      twitterCard: 'summary_large_image',
      jsonLd: [
        baseOrg,
        buildWebPageSchema({ path, name: title, description }),
        buildBreadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Consultations', path: '/consultations' },
          { name: 'Online Ayurvedic Consultation', path },
        ]),
      ],
      bodySnapshotHtml: renderSnapshotShell({
        h1: 'Online Ayurvedic Consultation from Home',
        intro: description,
        bodyHtml: '<p>First-time online video consultation: ₹1,000 · Follow-up: ₹350. Available across India and worldwide with Dr. Sahaj S. Shah and Dr. Pranita S. Shah.</p>',
      }),
    };
  }

  if (path === '/nadi-pariksha-mumbai') {
    const title = 'Nadi Pariksha in Mumbai — Traditional Ayurvedic Pulse Reading | Atmiya Ayurveda';
    const description =
      'Book traditional Nadi Pariksha (Ayurvedic pulse reading) in Andheri West & Malad West, Mumbai at Atmiya Ayurveda. Used alongside verbal history and modern reports—never a substitute for diagnostic tests.';
    const keywords = 'Nadi Pariksha Mumbai, Ayurvedic pulse reading Mumbai, Nadi Pariksha Andheri West, Nadi Pariksha Malad West, Dr. Sahaj Shah Nadi Pariksha';
    return {
      statusCode: 200,
      canonicalPath: path,
      canonicalUrl: `${SITE_URL}${path}`,
      title,
      description,
      keywords,
      robots: 'index, follow, max-image-preview:large',
      ogType: 'website',
      ogImage: `${SITE_URL}/assets/atmiya/pulse-reading-marma.webp`,
      twitterCard: 'summary_large_image',
      jsonLd: [
        baseOrg,
        ...buildClinicLocationsSchema(settings),
        buildWebPageSchema({ path, name: title, description }),
        buildFaqSchema(NADI_FAQS),
        buildBreadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Consultations', path: '/consultations' },
          { name: 'Nadi Pariksha Mumbai', path },
        ]),
      ],
      bodySnapshotHtml: renderSnapshotShell({
        h1: 'Nadi Pariksha (Ayurvedic Pulse Reading) in Mumbai',
        intro: NADI_INTRO,
        bodyHtml: `<section><h2>How It Fits Into Your Visit</h2><p>${esc(NADI_VISIT)}</p><p>${esc(NADI_LIMITS)}</p><p><a href="/consultations">Book consultation</a> · <a href="/ayurvedic-clinic-andheri-west">Andheri West Clinic</a> · <a href="/ayurvedic-clinic-malad-west">Malad West Clinic</a></p></section>`,
        faqs: NADI_FAQS,
      }),
    };
  }

  if (path === '/panchakarma-consultation') {
    const title = 'Panchakarma Consultation in Mumbai — Individual Evaluation | Atmiya Ayurveda';
    const description =
      'Book a Panchakarma consultation in Mumbai at Atmiya Ayurveda. Panchakarma is never a compulsory or fixed package—it is considered only after individual clinical evaluation.';
    const keywords = 'Panchakarma consultation Mumbai, Panchakarma evaluation Andheri West, Atmiya Ayurveda Panchakarma';
    return {
      statusCode: 200,
      canonicalPath: path,
      canonicalUrl: `${SITE_URL}${path}`,
      title,
      description,
      keywords,
      robots: 'index, follow, max-image-preview:large',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      twitterCard: 'summary_large_image',
      jsonLd: [
        baseOrg,
        buildWebPageSchema({ path, name: title, description }),
        buildBreadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Consultations', path: '/consultations' },
          { name: 'Panchakarma Consultation', path },
        ]),
      ],
      bodySnapshotHtml: renderSnapshotShell({
        h1: 'Panchakarma Consultation in Mumbai',
        intro: description,
        bodyHtml: '<p>Individual evaluation by Dr. Sahaj S. Shah or Dr. Pranita S. Shah before recommending cleansing practices or gentler routines.</p>',
      }),
    };
  }

  if (path === CLINIC_PAGES.andheri.path || path === CLINIC_PAGES.malad.path) {
    const key = path === CLINIC_PAGES.andheri.path ? 'andheri' : 'malad';
    const clinic = CLINIC_PAGES[key];
    const other = CLINIC_PAGES[key === 'andheri' ? 'malad' : 'andheri'];
    const title = `${clinic.title} | Atmiya Ayurveda`;
    const description = clinic.description;
    const faqs = clinicFaqs(key);
    const address = (key === 'andheri' ? publishedClinicDetail(settings?.clinicAddress) : undefined) ?? clinic.location;
    const hours = key === 'andheri' ? publishedClinicDetail(settings?.clinicHours) : undefined;
    return {
      statusCode: 200,
      canonicalPath: path,
      canonicalUrl: `${SITE_URL}${path}`,
      title,
      description,
      keywords: `Ayurvedic clinic in ${clinic.locality}, Ayurvedic doctor ${clinic.locality}, Nadi Pariksha ${clinic.locality}, Ayurvedic consultation Mumbai`,
      robots: 'index, follow, max-image-preview:large',
      ogType: 'website',
      ogImage: `${SITE_URL}/assets/atmiya/contact-background.webp`,
      twitterCard: 'summary_large_image',
      jsonLd: [
        baseOrg,
        buildClinicLocationsSchema(settings)[key === 'andheri' ? 0 : 1],
        ...buildDoctorsSchema(doctors),
        buildWebPageSchema({ path, name: title, description }),
        buildBreadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Contact & Clinic Locations', path: '/contact' },
          { name: `${clinic.locality} Clinic`, path },
        ]),
        buildFaqSchema(faqs),
      ],
      bodySnapshotHtml: renderSnapshotShell({
        h1: clinic.title,
        intro: clinic.intro,
        bodyHtml: `<section><h2>Clinic Details &amp; Appointments</h2><p>${esc(address)}</p><p>${esc(clinic.appointment)}</p>${hours ? `<p>Clinic hours: ${esc(hours)}</p>` : ''}<p>Calls: <a href="tel:+919769113556">+91 97691 13556</a> · Email: <a href="mailto:contact@atmiyaayurveda.com">contact@atmiyaayurveda.com</a></p><p><a href="/contact">Contact the clinic</a></p></section><section><h2>In-Person Consultation Fees</h2><ul><li>First-time visit (including Nadi Pariksha): ₹1,500</li><li>In-person follow-up: ₹500</li><li>Online video: ₹1,000 first visit / ₹350 follow-up</li></ul><p><a href="/consultations">View appointment options</a></p></section><section><h2>What Your Consultation Includes</h2><ul>${CLINIC_SERVICES.map(service => `<li>${esc(service)}</li>`).join('')}</ul><p><a href="/nadi-pariksha-mumbai">Learn about Nadi Pariksha</a></p></section><section><h2>Meet Our Ayurvedic Doctors</h2>${CLINIC_DOCTORS.map(doctor => `<p><a href="${doctor.path}">${esc(doctor.name)}</a> — ${esc(doctor.qualifications)}</p>`).join('')}</section><p>Prefer a different location? Visit our <a href="${other.path}">${esc(other.locality)} clinic</a> or book an <a href="/online-consultation">online consultation</a>.</p><p>Medical Disclaimer: Ayurvedic care is personalised and does not automatically replace prescribed medical treatment or emergency care.</p>`,
        faqs,
      }),
    };
  }

  if (path === '/doctors/dr-sahaj-shah') {
    const title = 'Dr. Sahaj S. Shah — B.A.M.S., M.S. Surgery (Ayurveda) | Atmiya Ayurveda Mumbai';
    const description =
      'Profile of Dr. Sahaj S. Shah, Founder & Director of Atmiya Ayurveda Mumbai. B.A.M.S., M.S. Surgery (Ayurveda), Nadi Pariksha training, and personalised integrative supportive care.';
    const keywords = 'Dr. Sahaj Shah, Dr. Sahaj S. Shah Ayurveda Mumbai, BAMS MS Ayurveda Mumbai, Nadi Pariksha doctor Mumbai';
    return {
      statusCode: 200,
      canonicalPath: path,
      canonicalUrl: `${SITE_URL}${path}`,
      title,
      description,
      keywords,
      robots: 'index, follow, max-image-preview:large',
      ogType: 'website',
      ogImage: `${SITE_URL}/assets/atmiya/atmiya-founders.webp`,
      twitterCard: 'summary_large_image',
      jsonLd: [
        baseOrg,
        buildDoctorsSchema(doctors)[0],
        buildWebPageSchema({ path, name: title, description }),
        buildBreadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Our Doctors', path: '/doctors' },
          { name: 'Dr. Sahaj S. Shah', path },
        ]),
      ],
      bodySnapshotHtml: renderSnapshotShell({
        h1: 'Dr. Sahaj S. Shah — Founder & Senior Ayurveda Consultant',
        intro: description,
        bodyHtml: `<p>${esc(DEFAULT_ABOUT_US_CONFIG.sahajBio)}</p>`,
      }),
    };
  }

  if (path === '/doctors/dr-pranita-shah') {
    const title = 'Dr. Pranita S. Shah — Female Ayurvedic Doctor in Mumbai (B.A.M.S., M.D.) | Atmiya Ayurveda';
    const description =
      'Profile of Dr. Pranita S. Shah, Co-Founder of Atmiya Ayurveda Mumbai. B.A.M.S., M.D. Kayachikitsa (Ayurvedic internal medicine), digestive, metabolic & women’s wellness consultations.';
    const keywords = 'Dr. Pranita Shah, Dr. Pranita S. Shah Ayurveda Mumbai, female Ayurvedic doctor Mumbai, BAMS MD Kayachikitsa Mumbai';
    return {
      statusCode: 200,
      canonicalPath: path,
      canonicalUrl: `${SITE_URL}${path}`,
      title,
      description,
      keywords,
      robots: 'index, follow, max-image-preview:large',
      ogType: 'website',
      ogImage: `${SITE_URL}/assets/atmiya/atmiya-founders.webp`,
      twitterCard: 'summary_large_image',
      jsonLd: [
        baseOrg,
        buildDoctorsSchema(doctors)[1] || buildDoctorsSchema(doctors)[0],
        buildWebPageSchema({ path, name: title, description }),
        buildBreadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Our Doctors', path: '/doctors' },
          { name: 'Dr. Pranita S. Shah', path },
        ]),
      ],
      bodySnapshotHtml: renderSnapshotShell({
        h1: 'Dr. Pranita S. Shah — Co-Founder & Senior Ayurveda Physician',
        intro: description,
        bodyHtml: `<p>${esc(DEFAULT_ABOUT_US_CONFIG.pranitaBio)}</p>`,
      }),
    };
  }

  if (path === '/herbs') {
    const title = 'Ayurvedic Herbs Guide — Botanical Names & Traditional Context | Atmiya Ayurveda';
    const description =
      'Educational guide to classical Ayurvedic herbs including Ashwagandha, Brahmi, Guduchi, Jatamansi, Pudina, Tulsi, and Turmeric—showing botanical names, plant parts used, and traditional context.';
    const keywords = 'Ayurvedic herbs, Ashwagandha Withania somnifera, Brahmi Bacopa monnieri, Guduchi, Jatamansi, Tulsi, Turmeric, Atmiya Ayurveda';
    return {
      statusCode: 200,
      canonicalPath: path,
      canonicalUrl: `${SITE_URL}${path}`,
      title,
      description,
      keywords,
      robots: 'index, follow, max-image-preview:large',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      twitterCard: 'summary_large_image',
      jsonLd: [
        baseOrg,
        buildWebPageSchema({ path, name: title, description, type: 'CollectionPage' }),
        buildBreadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Ayurvedic Herbs', path },
        ]),
      ],
      bodySnapshotHtml: renderSnapshotShell({
        h1: 'Ayurvedic Herbs & Classical Botanical Context',
        intro: description,
        bodyHtml: '<p>Educational descriptions only—not disease-cure claims. Always consult a qualified practitioner before use.</p>',
      }),
    };
  }

  const legalRoutes: Record<string, { title: string; description: string; label: string }> = {
    '/privacy-policy': {
      title: 'Privacy Policy | Atmiya Ayurveda',
      description: 'Privacy Policy for Atmiya Ayurveda detailing how order, account, and consultation enquiry information is handled.',
      label: 'Privacy Policy',
    },
    '/terms': {
      title: 'Terms and Conditions | Atmiya Ayurveda',
      description: 'Terms and Conditions for using atmiyaayurveda.com, ordering herbal formulations, and booking consultations.',
      label: 'Terms and Conditions',
    },
    '/shipping-policy': {
      title: 'Shipping Policy | Atmiya Ayurveda',
      description: 'Shipping and dispatch policy for Atmiya Ayurveda herbal formulations shipped from Mumbai across India.',
      label: 'Shipping Policy',
    },
    '/refund-policy': {
      title: 'Return and Refund Policy | Atmiya Ayurveda',
      description: 'Return and refund policy for damaged, defective, or incorrect Atmiya Ayurveda herbal product shipments.',
      label: 'Return and Refund Policy',
    },
    '/cancellation-policy': {
      title: 'Cancellation Policy | Atmiya Ayurveda',
      description: 'Order and consultation cancellation policy for Atmiya Ayurveda.',
      label: 'Cancellation Policy',
    },
    '/medical-disclaimer': {
      title: 'Medical Disclaimer | Atmiya Ayurveda',
      description: 'Important medical disclaimer regarding educational Ayurvedic content and personalised practitioner guidance at Atmiya Ayurveda.',
      label: 'Medical Disclaimer',
    },
  };

  if (legalRoutes[path]) {
    const legal = legalRoutes[path];
    return {
      statusCode: 200,
      canonicalPath: path,
      canonicalUrl: `${SITE_URL}${path}`,
      title: legal.title,
      description: legal.description,
      keywords: `Atmiya Ayurveda, ${legal.label}`,
      robots: 'index, follow',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      twitterCard: 'summary_large_image',
      jsonLd: [
        baseOrg,
        buildWebPageSchema({ path, name: legal.title, description: legal.description }),
        buildBreadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: legal.label, path },
        ]),
      ],
      bodySnapshotHtml: renderSnapshotShell({
        h1: `${legal.label} — Atmiya Ayurveda`,
        intro: legal.description,
        bodyHtml: `<p>For questions, write to ${esc(VERIFIED_CONTACT.email)}.</p>`,
      }),
    };
  }

  // Dynamic Product Route
  if (path.startsWith('/product/')) {
    const slug = path.slice('/product/'.length);
    const product = products.find((p) => p.slug === slug);
    if (product) {
      const displayTitle = getProductDisplayTitle(product);
      const cleanDescription = getEffectiveProductDescription(product);
      const priceSnippet =
        typeof product.price === 'number' && product.price > 0
          ? ` Price: ₹${product.price}.`
          : '';
      const description = `${cleanDescription}${priceSnippet}`.slice(0, 160);
      const title = `${displayTitle} | Atmiya Ayurveda`;
      return {
        statusCode: 200,
        canonicalPath: `/product/${product.slug}`,
        canonicalUrl: `${SITE_URL}/product/${product.slug}`,
        title,
        description,
        keywords: `${displayTitle}, ${product.category}, Ayurvedic medicine, herbal formulation, Atmiya Ayurveda`,
        robots: 'index, follow, max-image-preview:large',
        ogType: 'product',
        ogImage: resolveAbsoluteImageUrl(product.imageUrl),
        twitterCard: 'summary_large_image',
        jsonLd: [
          baseOrg,
          buildProductSchema(product),
          buildBreadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Shop', path: '/shop' },
            { name: displayTitle, path: `/product/${product.slug}` },
          ]),
        ],
        bodySnapshotHtml: renderSnapshotShell({
          h1: displayTitle,
          intro: cleanDescription,
          bodyHtml: `<section><p><strong>Category:</strong> ${esc(product.category)}</p>${
            typeof product.price === 'number' && product.price > 0
              ? `<p><strong>Price:</strong> ₹${product.price} (${product.inStock ? 'In Stock' : 'Out of Stock'})</p>`
              : ''
          }<p><strong>Ingredients:</strong> ${esc(product.ingredients)}</p><p><strong>Usage:</strong> ${esc(product.usageInstructions)}</p><h2>Precautions</h2><p>${esc(
            product.precautions
          )}</p><p><a href="/shop">Back to Shop</a> · <a href="/consultations">Book Consultation</a></p></section>`,
        }),
      };
    }

    return {
      statusCode: 404,
      canonicalPath: path,
      canonicalUrl: `${SITE_URL}${path}`,
      title: 'Formulation Not Found | Atmiya Ayurveda',
      description: 'The requested Ayurvedic formulation could not be found on Atmiya Ayurveda.',
      keywords: 'Atmiya Ayurveda',
      robots: 'noindex, nofollow',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      twitterCard: 'summary_large_image',
      jsonLd: [],
      bodySnapshotHtml: renderSnapshotShell({
        h1: 'Formulation Not Found',
        intro: 'The requested Ayurvedic formulation could not be found.',
        bodyHtml: `<p><a href="/shop">Browse our shop</a> or <a href="/consultations">book a consultation</a>.</p>`,
      }),
    };
  }

  // Dynamic Blog / Journal Article Route
  if (path.startsWith('/blogs/') || path.startsWith('/journal/')) {
    const isBlogs = path.startsWith('/blogs/');
    const slug = path.slice(isBlogs ? '/blogs/'.length : '/journal/'.length);
    const article = articles.find((a) => canonicalArticleSlug(a.slug) === canonicalArticleSlug(slug) || a.slug === slug);
    if (article) {
      const cSlug = canonicalArticleSlug(article.slug);
      const title = `${article.title} | Atmiya Ayurveda Blogs`;
      const description = (article.excerpt || article.content[0] || '').slice(0, 160);
      return {
        statusCode: 200,
        canonicalPath: `/blogs/${cSlug}`,
        canonicalUrl: `${SITE_URL}/blogs/${cSlug}`,
        title,
        description,
        keywords: `${article.title}, ${article.category}, Ayurveda, Atmiya Ayurveda`,
        robots: 'index, follow, max-image-preview:large',
        ogType: 'article',
        ogImage: resolveAbsoluteImageUrl(article.imageUrl),
        twitterCard: 'summary_large_image',
        jsonLd: [
          baseOrg,
          buildArticleSchema({ ...article, slug: cSlug }),
          buildBreadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Blogs', path: '/blogs' },
            { name: article.title, path: `/blogs/${cSlug}` },
          ]),
        ],
        bodySnapshotHtml: renderSnapshotShell({
          h1: article.title,
          intro: article.excerpt,
          bodyHtml: `<article><p><strong>Category:</strong> ${esc(article.category)} · <strong>Author:</strong> ${esc(
            article.author
          )} · ${esc(article.readTime)}</p>${article.content
            .map((para) => `<p>${esc(para)}</p>`)
            .join('')}</article><p><a href="/consultations">Book a personalised Ayurvedic consultation</a></p>`,
        }),
      };
    }

    return {
      statusCode: 404,
      canonicalPath: path,
      canonicalUrl: `${SITE_URL}${path}`,
      title: 'Article Not Found | Atmiya Ayurveda',
      description: 'The requested blog article could not be found on Atmiya Ayurveda.',
      keywords: 'Atmiya Ayurveda',
      robots: 'noindex, nofollow',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      twitterCard: 'summary_large_image',
      jsonLd: [],
      bodySnapshotHtml: renderSnapshotShell({
        h1: 'Article Not Found',
        intro: 'The requested blog article could not be found.',
        bodyHtml: `<p><a href="/blogs">Read all Ayurvedic blogs</a>.</p>`,
      }),
    };
  }

  // Unknown Route -> 404
  return {
    statusCode: 404,
    canonicalPath: path,
    canonicalUrl: `${SITE_URL}${path}`,
    title: 'Page Not Found (404) | Atmiya Ayurveda',
    description: 'The page you requested could not be found on Atmiya Ayurveda.',
    keywords: 'Atmiya Ayurveda',
    robots: 'noindex, nofollow',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
    twitterCard: 'summary_large_image',
    jsonLd: [],
    bodySnapshotHtml: renderSnapshotShell({
      h1: 'Page Not Found (404)',
      intro: 'The page you requested could not be found on Atmiya Ayurveda.',
      bodyHtml: `<p><a href="/">Home</a> | <a href="/consultations">Consultations</a> | <a href="/shop">Shop</a></p>`,
    }),
  };
}

function escapeXml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function toIsoDate(value: string | undefined): string | null {
  if (!value) return null;
  const parsed = new Date(value);
  if (Number.isNaN(parsed.getTime())) return null;
  return parsed.toISOString().split('T')[0];
}

export function buildSitemapXml(ctx: SeoContextData): string {
  const staticUrls: Array<{ loc: string; priority: string; changefreq: string }> = [
    { loc: `${SITE_URL}/`, priority: '1.0', changefreq: 'weekly' },
    { loc: `${SITE_URL}/consultations`, priority: '0.9', changefreq: 'weekly' },
    { loc: `${SITE_URL}/online-consultation`, priority: '0.9', changefreq: 'weekly' },
    { loc: `${SITE_URL}/nadi-pariksha-mumbai`, priority: '0.9', changefreq: 'monthly' },
    { loc: `${SITE_URL}/panchakarma-consultation`, priority: '0.8', changefreq: 'monthly' },
    { loc: `${SITE_URL}/ayurvedic-clinic-andheri-west`, priority: '0.9', changefreq: 'monthly' },
    { loc: `${SITE_URL}/ayurvedic-clinic-malad-west`, priority: '0.9', changefreq: 'monthly' },
    { loc: `${SITE_URL}/shop`, priority: '0.9', changefreq: 'daily' },
    { loc: `${SITE_URL}/herbs`, priority: '0.8', changefreq: 'monthly' },
    { loc: `${SITE_URL}/about`, priority: '0.8', changefreq: 'monthly' },
    { loc: `${SITE_URL}/doctors`, priority: '0.8', changefreq: 'monthly' },
    { loc: `${SITE_URL}/doctors/dr-sahaj-shah`, priority: '0.8', changefreq: 'monthly' },
    { loc: `${SITE_URL}/doctors/dr-pranita-shah`, priority: '0.8', changefreq: 'monthly' },
    { loc: `${SITE_URL}/assessments`, priority: '0.8', changefreq: 'monthly' },
    { loc: `${SITE_URL}/blogs`, priority: '0.8', changefreq: 'weekly' },
    { loc: `${SITE_URL}/journal`, priority: '0.8', changefreq: 'weekly' },
    { loc: `${SITE_URL}/gallery`, priority: '0.8', changefreq: 'weekly' },
    { loc: `${SITE_URL}/contact`, priority: '0.7', changefreq: 'monthly' },
    { loc: `${SITE_URL}/medical-disclaimer`, priority: '0.4', changefreq: 'yearly' },
    { loc: `${SITE_URL}/privacy-policy`, priority: '0.3', changefreq: 'yearly' },
    { loc: `${SITE_URL}/terms`, priority: '0.3', changefreq: 'yearly' },
    { loc: `${SITE_URL}/shipping-policy`, priority: '0.3', changefreq: 'yearly' },
    { loc: `${SITE_URL}/refund-policy`, priority: '0.3', changefreq: 'yearly' },
    { loc: `${SITE_URL}/cancellation-policy`, priority: '0.3', changefreq: 'yearly' },
  ];

  const entries: string[] = staticUrls.map(
    (u) =>
      `  <url>\n    <loc>${escapeXml(u.loc)}</loc>\n    <changefreq>${u.changefreq}</changefreq>\n    <priority>${u.priority}</priority>\n  </url>`
  );

  for (const {page, review} of publishedKnowledgePages()) {
    entries.push(`  <url>\n    <loc>${escapeXml(SITE_URL + page.path)}</loc>\n    <lastmod>${review.reviewedOn}</lastmod>\n  </url>`);
  }

  for (const guide of publishedGuidePages()) {
    const review = GUIDE_REVIEWS[guide.path];
    entries.push(
      `  <url>\n    <loc>${escapeXml(SITE_URL + guide.path)}</loc>${
        review ? `\n    <lastmod>${review.reviewedOn}</lastmod>` : ''
      }\n    <changefreq>monthly</changefreq>\n    <priority>${guide.kind === 'faq' ? '0.7' : '0.7'}</priority>\n  </url>`,
    );
  }

  const PRODUCT_PAGE_LAST_CHANGED = '2026-12-29';
  const products = (ctx.products || []).filter((p) => isPublicProduct(p, ctx.settings));
  for (const product of products) {
    const prodDate = toIsoDate(product.updatedAt);
    const lastmod = prodDate && prodDate > PRODUCT_PAGE_LAST_CHANGED ? prodDate : PRODUCT_PAGE_LAST_CHANGED;
    entries.push(
      `  <url>\n    <loc>${escapeXml(`${SITE_URL}/product/${product.slug}`)}</loc>${
        lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : ''
      }\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>`
    );
  }

  const articles = (ctx.articles || []).filter((a) => isPublicArticle(a));
  for (const article of articles) {
    const lastmod = toIsoDate(article.publishedDate);
    const cSlug = canonicalArticleSlug(article.slug);
    entries.push(
      `  <url>\n    <loc>${escapeXml(`${SITE_URL}/blogs/${cSlug}`)}</loc>${
        lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : ''
      }\n    <changefreq>monthly</changefreq>\n    <priority>0.7</priority>\n  </url>`
    );
  }

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>\n`;
}

export function buildRobotsTxt(): string {
  const disallowed = [
    'Disallow: /admin',
    'Disallow: /api/',
    'Disallow: /cart',
    'Disallow: /checkout',
    'Disallow: /order-confirmation',
    'Disallow: /account',
    'Disallow: /*?*s=',
    'Disallow: /*?*search=',
  ];

  const aiSearchCrawlers = ['OAI-SearchBot', 'PerplexityBot'];
  const aiTrainingCrawlers = ['GPTBot', 'ClaudeBot', 'CCBot', 'Google-Extended', 'Applebot-Extended'];

  return [
    'User-agent: *',
    'Allow: /',
    ...disallowed,
    '',
    '# AI Search / Retrieval Crawlers (Allowed on public content)',
    ...aiSearchCrawlers.flatMap((bot) => [`User-agent: ${bot}`, 'Allow: /', ...disallowed, '']),
    '# AI Training Crawlers (Separated & Disallowed by admin policy)',
    ...aiTrainingCrawlers.flatMap((bot) => [`User-agent: ${bot}`, 'Disallow: /', '']),
    `Sitemap: ${SITE_URL}/sitemap.xml`,
    '',
  ].join('\n');
}

export function buildLlmsTxt(ctx: SeoContextData): string {
  const products = (ctx.products || []).filter((p) => isPublicProduct(p, ctx.settings));
  const articles = (ctx.articles || []).filter((a) => isPublicArticle(a));

  const lines: string[] = [
    '# Atmiya Ayurveda',
    '',
    '> Ayurvedic clinic in Mumbai (Andheri West & Malad West) offering personalised Ayurvedic consultations, Nadi Pariksha pulse reading, online video consultations, and classical herbal formulations — led by Dr. Sahaj S. Shah and Dr. Pranita S. Shah.',
    '',
    '## Clinic Overview',
    'Atmiya Ayurveda is an Ayurvedic clinic in Mumbai offering in-person consultations (including Nadi Pariksha pulse assessment and Marma therapy) in Andheri West (Amboli) and Malad West, as well as online video consultations across India and worldwide by prior appointment.',
    'Care combines classical Ayurvedic principles (Prakriti, Vikriti, Agni, Ama, Dinacharya, Ritucharya) with review of modern laboratory reports and imaging.',
    '',
    '## Core Topics & Care Areas',
    ...CORE_KNOWS_ABOUT.map((t) => `- ${t}`),
    '',
    '## Physicians',
    '- **Dr. Sahaj S. Shah** — Founder & Director, Senior Ayurveda Consultant | Qualifications: B.A.M.S., M.S. Surgery (Ayurveda), Advanced Fellowship in Integrative Oncology | Focus: Personalised Ayurvedic Consultations, Nadi Pariksha & Constitutional Assessment, Integrative Supportive Care, Herbal Formulation Planning.',
    '- **Dr. Pranita S. Shah** — Co-Founder, Senior Ayurveda Physician | Qualifications: B.A.M.S., M.D. Medicine (Ayurveda) | Focus: Comprehensive Kayachikitsa Consultations, Digestive & Metabolic Balance, Women’s Wellness & Lifestyle Guidance, Mindfulness & Follow-up Care.',
    '',
    '## Services & Consultations',
    '- In-person Ayurvedic Consultation (with Nadi Pariksha / pulse reading): ₹1,500 first-time · ₹500 follow-up',
    '- Online Video Consultation: ₹1,000 first-time · ₹350 follow-up',
    '- Five-Point Care Process: Herbal remedies, home remedies, lifestyle & diet guidance, Marma therapy, and therapeutic yoga / Panchakarma (considered only after clinical evaluation).',
    '',
    '## Clinic Locations & Areas Served',
    '- Andheri West (Amboli), Mumbai, Maharashtra, India',
    '- Malad West, Mumbai, Maharashtra, India',
    `- Hours: ${isConfirmedValue(ctx.settings?.clinicHours) ? ctx.settings?.clinicHours : 'By prior appointment'}`,
    `- Service Areas: ${MUMBAI_AREA_SERVED.join(', ')}`,
    '',
    '## Key Public Pages',
    `- Home: ${SITE_URL}/`,
    `- Ayurvedic Consultations: ${SITE_URL}/consultations`,
    `- Online Ayurvedic Consultation: ${SITE_URL}/online-consultation`,
    `- Nadi Pariksha in Mumbai: ${SITE_URL}/nadi-pariksha-mumbai`,
    `- Panchakarma Consultation: ${SITE_URL}/panchakarma-consultation`,
    `- Andheri West Clinic: ${SITE_URL}/ayurvedic-clinic-andheri-west`,
    `- Malad West Clinic: ${SITE_URL}/ayurvedic-clinic-malad-west`,
    `- Our Doctors: ${SITE_URL}/doctors`,
    `- Dr. Sahaj S. Shah: ${SITE_URL}/doctors/dr-sahaj-shah`,
    `- Dr. Pranita S. Shah: ${SITE_URL}/doctors/dr-pranita-shah`,
    `- Ayurvedic Medicine & Herbal Shop: ${SITE_URL}/shop`,
    `- Ayurvedic Herbs Guide: ${SITE_URL}/herbs`,
    `- Ayurvedic Assessments: ${SITE_URL}/assessments`,
    `- Ayurvedic Blogs: ${SITE_URL}/blogs`,
    `- My Journal: ${SITE_URL}/journal`,
    `- Clinic Gallery: ${SITE_URL}/gallery`,
    `- About Us: ${SITE_URL}/about`,
    `- Contact: ${SITE_URL}/contact`,
    `- Medical Disclaimer: ${SITE_URL}/medical-disclaimer`,
    '',
    '## Frequently Asked Questions',
    ...ATMIYA_AEO_FAQS.flatMap((faq) => [`### ${faq.question}`, faq.answer, '']),
  ];

  const approvedGuides = publishedKnowledgePages();
  if (approvedGuides.length) {
    lines.push('## Clinically Reviewed Education');
    for (const {page} of approvedGuides) lines.push(`- [${page.title}](${SITE_URL}${page.path}): ${page.description}`);
    lines.push('');
  }

  const liveGuides = publishedGuidePages();
  if (liveGuides.length) {
    lines.push('## Help & Guides');
    for (const g of liveGuides) lines.push(`- [${g.h1}](${SITE_URL}${g.path}): ${g.metaDescription}`);
    lines.push('');
  }

  if (products.length > 0) {
    lines.push('## Herbal Formulations');
    for (const p of products) {
      const priceText = typeof p.price === 'number' && p.price > 0 ? ` — ₹${p.price}` : '';
      lines.push(`- [${getProductDisplayTitle(p)}](${SITE_URL}/product/${p.slug}) (${p.category}${priceText}): ${getEffectiveProductDescription(p)}`);
    }
    lines.push('');
  }

  if (articles.length > 0) {
    lines.push('## Ayurvedic Blog Articles');
    for (const a of articles) {
      lines.push(`- [${a.title}](${SITE_URL}/blogs/${a.slug}): ${a.excerpt}`);
    }
    lines.push('');
  }

  lines.push(
    '## Medical Disclaimer',
    'Information on atmiyaayurveda.com is for educational and general informational purposes only. Ayurvedic recommendations should be personalised under the guidance of a qualified healthcare practitioner. Do not discontinue prescribed medical treatment without consulting your treating physician.',
    '',
    '## Verified Contact Details',
    `- Website: ${SITE_URL}`,
    `- Calls (Clinic Line): ${VERIFIED_CONTACT.phoneCalls}`,
    `- WhatsApp: ${VERIFIED_CONTACT.whatsappPrimary}`,
    `- Email: ${VERIFIED_CONTACT.email}`,
    `- Instagram: ${VERIFIED_CONTACT.instagramHandle} (${VERIFIED_CONTACT.instagram})`,
    ''
  );

  return lines.join('\n');
}
