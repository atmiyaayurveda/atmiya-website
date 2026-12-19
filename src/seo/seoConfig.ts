import { DEFAULT_ABOUT_US_CONFIG } from '../data/aboutDefaults.ts';
import type { DoctorProfile, JournalArticle, Product, StoreSettings } from '../types.ts';

export const SITE_URL = 'https://atmiyaayurveda.com';
export const SITE_NAME = 'Atmiya Ayurveda';
export const DEFAULT_OG_IMAGE = `${SITE_URL}/assets/atmiya/hero-rooted-in-tradition.webp`;
export const BRAND_LOGO_URL = `${SITE_URL}/assets/atmiya/site-icon-plum.png`;
export const ADMIN_ROUTE_PATH = '/090bddd3eb027de111292cb54cc5901c6b7cff110609daee06d50fe6daaf1114';

export const VERIFIED_CONTACT = {
  whatsappPrimary: '+91 97693 65699',
  phoneSecondary: '+91 97691 13556',
  email: 'contact@atmiyaayurveda.com',
  instagram: 'https://www.instagram.com/atmiyaayurveda/',
  instagramHandle: '@atmiyaayurveda',
} as const;

export const LEGACY_REDIRECTS: Record<string, string> = {
  '/about-us': '/about',
  '/about-us/': '/about',
  '/philosophy': '/about',
  '/philosophy/': '/about',
  '/contact-us': '/contact',
  '/contact-us/': '/contact',
  '/treatments': '/consultations',
  '/treatments/': '/consultations',
  '/blogs': '/journal',
  '/blogs/': '/journal',
  '/privacy': '/privacy-policy',
  '/privacy/': '/privacy-policy',
  '/gallery': '/about',
  '/gallery/': '/about',
  '/faq': '/consultations',
  '/faq/': '/consultations',
  '/your-healing-journey': '/consultations',
  '/your-healing-journey/': '/consultations',
  '/cows-milk-go-dugdha-in-ayurveda': '/journal',
  '/cows-milk-go-dugdha-in-ayurveda/': '/journal',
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
  if (lower.startsWith('/blogs/')) {
    const slug = lower.slice('/blogs/'.length).replace(/\/+$/, '');
    return slug ? `/journal/${slug}` : '/journal';
  }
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

export interface SeoResolution {
  statusCode: 200 | 404;
  canonicalPath: string;
  canonicalUrl: string;
  title: string;
  description: string;
  robots: string;
  ogType: 'website' | 'article' | 'product';
  ogImage: string;
  twitterCard: 'summary_large_image';
  jsonLd: Record<string, unknown>[];
}

export interface SeoContextData {
  products?: Product[];
  articles?: JournalArticle[];
  doctors?: DoctorProfile[];
  settings?: StoreSettings;
}

export function buildOrganizationSchema(): Record<string, unknown> {
  return {
    '@context': 'https://schema.org',
    '@type': 'Organization',
    '@id': `${SITE_URL}/#organization`,
    name: SITE_NAME,
    url: SITE_URL,
    logo: {
      '@type': 'ImageObject',
      url: BRAND_LOGO_URL,
    },
    email: VERIFIED_CONTACT.email,
    telephone: VERIFIED_CONTACT.whatsappPrimary,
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
    publisher: { '@id': `${SITE_URL}/#organization` },
  };
}

export function buildClinicLocationsSchema(settings?: StoreSettings): Record<string, unknown>[] {
  const confirmedHours = isConfirmedValue(settings?.clinicHours) ? settings?.clinicHours : undefined;
  const confirmedAddress = isConfirmedValue(settings?.clinicAddress)
    ? settings?.clinicAddress
    : 'Andheri West (Amboli), Mumbai, Maharashtra, India';

  const andheriClinic: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': ['MedicalClinic', 'LocalBusiness'],
    '@id': `${SITE_URL}/#clinic-andheri-west`,
    name: 'Atmiya Ayurveda — Andheri West Clinic',
    url: `${SITE_URL}/contact`,
    image: DEFAULT_OG_IMAGE,
    telephone: VERIFIED_CONTACT.whatsappPrimary,
    email: VERIFIED_CONTACT.email,
    priceRange: '₹750 - ₹1500',
    medicalSpecialty: 'Ayurvedic Medicine',
    parentOrganization: { '@id': `${SITE_URL}/#organization` },
    address: {
      '@type': 'PostalAddress',
      streetAddress: confirmedAddress,
      addressLocality: 'Andheri West, Mumbai',
      addressRegion: 'Maharashtra',
      addressCountry: 'IN',
    },
    areaServed: ['Andheri West', 'Mumbai', 'India', 'Worldwide (Online Consultation)'],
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
    url: `${SITE_URL}/contact`,
    image: DEFAULT_OG_IMAGE,
    telephone: VERIFIED_CONTACT.whatsappPrimary,
    email: VERIFIED_CONTACT.email,
    priceRange: '₹750 - ₹1500',
    medicalSpecialty: 'Ayurvedic Medicine',
    parentOrganization: { '@id': `${SITE_URL}/#organization` },
    address: {
      '@type': 'PostalAddress',
      addressLocality: 'Malad West, Mumbai',
      addressRegion: 'Maharashtra',
      addressCountry: 'IN',
    },
    areaServed: ['Malad West', 'Mumbai', 'India', 'Worldwide (Online Consultation)'],
    sameAs: [VERIFIED_CONTACT.instagram],
  };

  if (confirmedHours) {
    maladClinic.openingHours = confirmedHours;
  }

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
    isPartOf: { '@id': `${SITE_URL}/#website` },
    about: { '@id': `${SITE_URL}/#organization` },
  };
}

export function buildProductSchema(product: Product): Record<string, unknown> {
  const url = `${SITE_URL}/product/${product.slug}`;
  const image = resolveAbsoluteImageUrl(product.imageUrl);
  const schema: Record<string, unknown> = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    '@id': `${url}#product`,
    name: product.name,
    description: product.shortDescription || product.fullDescription,
    sku: product.id,
    category: product.category,
    image: [image, ...product.galleryUrls.map((g) => resolveAbsoluteImageUrl(g)).filter((g) => g !== DEFAULT_OG_IMAGE)],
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
  const url = `${SITE_URL}/journal/${article.slug}`;
  return {
    '@context': 'https://schema.org',
    '@type': 'Article',
    '@id': `${url}#article`,
    headline: article.title,
    description: article.excerpt,
    articleSection: article.category,
    image: resolveAbsoluteImageUrl(article.imageUrl),
    author: {
      '@type': 'Organization',
      name: article.author || 'Atmiya Ayurveda Editorial',
      url: SITE_URL,
    },
    publisher: { '@id': `${SITE_URL}/#organization` },
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': url,
    },
    url,
  };
}

export function resolveSeoForRoute(rawPathname: string, ctx: SeoContextData = {}): SeoResolution {
  const path = normalizePathname(rawPathname);
  const products = ctx.products || [];
  const articles = ctx.articles || [];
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
      robots: 'noindex, nofollow',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      twitterCard: 'summary_large_image',
      jsonLd: [],
    };
  }

  // Static public routes
  if (path === '/') {
    const title = 'Atmiya Ayurveda | Personalised Ayurvedic Care & Herbal Formulations in Mumbai';
    const description =
      'Atmiya Ayurveda is an Ayurvedic clinic in Andheri West & Malad West, Mumbai, led by Dr. Sahaj Shah and Dr. Pranita Shah. Book Nadi Pariksha, online consultations & herbal formulations.';
    return {
      statusCode: 200,
      canonicalPath: '/',
      canonicalUrl: `${SITE_URL}/`,
      title,
      description,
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
      ],
    };
  }

  if (path === '/about') {
    const title = 'About Atmiya Ayurveda | Ayurvedic Clinic in Andheri West & Malad West, Mumbai';
    const description =
      'Learn about Atmiya Ayurveda, led by Dr. Sahaj Shah (B.A.M.S., M.S.) and Dr. Pranita Shah (B.A.M.S., M.D.). Personalised Ayurvedic care, Nadi Pariksha, and consultation fees.';
    return {
      statusCode: 200,
      canonicalPath: '/about',
      canonicalUrl: `${SITE_URL}/about`,
      title,
      description,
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
        {
          '@context': 'https://schema.org',
          '@type': 'FAQPage',
          mainEntity: [
            {
              '@type': 'Question',
              name: DEFAULT_ABOUT_US_CONFIG.feesHeading,
              acceptedAnswer: {
                '@type': 'Answer',
                text: DEFAULT_ABOUT_US_CONFIG.feesNote,
              },
            },
          ],
        },
      ],
    };
  }

  if (path === '/consultations') {
    const title = 'Ayurvedic Consultations & Nadi Pariksha in Mumbai & Online | Atmiya Ayurveda';
    const description =
      'Book an in-person Ayurvedic consultation with Nadi Pariksha in Andheri West or Malad West, Mumbai, or schedule an online video consultation with Dr. Sahaj Shah or Dr. Pranita Shah.';
    return {
      statusCode: 200,
      canonicalPath: '/consultations',
      canonicalUrl: `${SITE_URL}/consultations`,
      title,
      description,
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
      ],
    };
  }

  if (path === '/doctors') {
    const title = 'Ayurvedic Doctors in Mumbai — Dr. Sahaj Shah & Dr. Pranita Shah | Atmiya Ayurveda';
    const description =
      'Meet our Ayurvedic physicians in Mumbai: Dr. Sahaj S. Shah (B.A.M.S., M.S. Surgery) and Dr. Pranita S. Shah (B.A.M.S., M.D. Kayachikitsa), offering Nadi Pariksha and integrative care.';
    return {
      statusCode: 200,
      canonicalPath: '/doctors',
      canonicalUrl: `${SITE_URL}/doctors`,
      title,
      description,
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
    };
  }

  if (path === '/assessments') {
    const title = 'Ayurvedic Assessments (Prakriti, Agni & Dosha) | Atmiya Ayurveda';
    const description =
      'Explore guided Ayurvedic self-assessments for Prakriti, Vikriti, and Agni awareness from Atmiya Ayurveda, designed as an educational companion to physician-led consultations.';
    return {
      statusCode: 200,
      canonicalPath: '/assessments',
      canonicalUrl: `${SITE_URL}/assessments`,
      title,
      description,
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
    };
  }

  if (path === '/shop') {
    const title = 'Ayurvedic Herbal Formulations & Products | Atmiya Ayurveda';
    const description =
      'Explore classical and practitioner-guided Ayurvedic herbal formulations from Atmiya Ayurveda in Mumbai. Order online across India with transparent INR pricing.';
    return {
      statusCode: 200,
      canonicalPath: '/shop',
      canonicalUrl: `${SITE_URL}/shop`,
      title,
      description,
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
    };
  }

  if (path === '/journal') {
    const title = 'Botanical Journal — Ayurvedic Education & Insights | Atmiya Ayurveda';
    const description =
      'Read educational articles from Atmiya Ayurveda on Prakriti and Vikriti, Agni, Ama, Nadi Pariksha, Dinacharya, Ritucharya, and personalised Ayurvedic care.';
    return {
      statusCode: 200,
      canonicalPath: '/journal',
      canonicalUrl: `${SITE_URL}/journal`,
      title,
      description,
      robots: 'index, follow, max-image-preview:large',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      twitterCard: 'summary_large_image',
      jsonLd: [
        baseOrg,
        buildWebPageSchema({ path: '/journal', name: title, description, type: 'CollectionPage' }),
        buildBreadcrumbSchema([
          { name: 'Home', path: '/' },
          { name: 'Journal', path: '/journal' },
        ]),
      ],
    };
  }

  if (path === '/contact') {
    const title = 'Contact Atmiya Ayurveda | Andheri West & Malad West, Mumbai';
    const description =
      'Contact Atmiya Ayurveda in Andheri West and Malad West, Mumbai for in-person Nadi Pariksha or online Ayurvedic consultations via WhatsApp (+91 97693 65699) or email.';
    return {
      statusCode: 200,
      canonicalPath: '/contact',
      canonicalUrl: `${SITE_URL}/contact`,
      title,
      description,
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
    };
  }

  // Dynamic Product Route
  if (path.startsWith('/product/')) {
    const slug = path.slice('/product/'.length);
    const product = products.find((p) => p.slug === slug);
    if (product && isPublicProduct(product, settings)) {
      const priceSnippet =
        typeof product.price === 'number' && product.price > 0
          ? ` Price: ₹${product.price}.`
          : '';
      const description = `${product.shortDescription || product.fullDescription}${priceSnippet}`.slice(0, 160);
      const title = `${product.name} — ${product.category} | Atmiya Ayurveda`;
      return {
        statusCode: 200,
        canonicalPath: `/product/${product.slug}`,
        canonicalUrl: `${SITE_URL}/product/${product.slug}`,
        title,
        description,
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
            { name: product.name, path: `/product/${product.slug}` },
          ]),
        ],
      };
    }

    return {
      statusCode: 404,
      canonicalPath: path,
      canonicalUrl: `${SITE_URL}${path}`,
      title: 'Formulation Not Found | Atmiya Ayurveda',
      description: 'The requested Ayurvedic formulation could not be found on Atmiya Ayurveda.',
      robots: 'noindex, nofollow',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      twitterCard: 'summary_large_image',
      jsonLd: [],
    };
  }

  // Dynamic Journal Article Route
  if (path.startsWith('/journal/')) {
    const slug = path.slice('/journal/'.length);
    const article = articles.find((a) => a.slug === slug);
    if (article && isPublicArticle(article)) {
      const title = `${article.title} | Atmiya Ayurveda Journal`;
      const description = (article.excerpt || article.content[0] || '').slice(0, 160);
      return {
        statusCode: 200,
        canonicalPath: `/journal/${article.slug}`,
        canonicalUrl: `${SITE_URL}/journal/${article.slug}`,
        title,
        description,
        robots: 'index, follow, max-image-preview:large',
        ogType: 'article',
        ogImage: resolveAbsoluteImageUrl(article.imageUrl),
        twitterCard: 'summary_large_image',
        jsonLd: [
          baseOrg,
          buildArticleSchema(article),
          buildBreadcrumbSchema([
            { name: 'Home', path: '/' },
            { name: 'Journal', path: '/journal' },
            { name: article.title, path: `/journal/${article.slug}` },
          ]),
        ],
      };
    }

    return {
      statusCode: 404,
      canonicalPath: path,
      canonicalUrl: `${SITE_URL}${path}`,
      title: 'Article Not Found | Atmiya Ayurveda',
      description: 'The requested journal article could not be found on Atmiya Ayurveda.',
      robots: 'noindex, nofollow',
      ogType: 'website',
      ogImage: DEFAULT_OG_IMAGE,
      twitterCard: 'summary_large_image',
      jsonLd: [],
    };
  }

  // Unknown Route -> 404
  return {
    statusCode: 404,
    canonicalPath: path,
    canonicalUrl: `${SITE_URL}${path}`,
    title: 'Page Not Found (404) | Atmiya Ayurveda',
    description: 'The page you requested could not be found on Atmiya Ayurveda.',
    robots: 'noindex, nofollow',
    ogType: 'website',
    ogImage: DEFAULT_OG_IMAGE,
    twitterCard: 'summary_large_image',
    jsonLd: [],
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
    { loc: `${SITE_URL}/shop`, priority: '0.9', changefreq: 'daily' },
    { loc: `${SITE_URL}/about`, priority: '0.8', changefreq: 'monthly' },
    { loc: `${SITE_URL}/doctors`, priority: '0.8', changefreq: 'monthly' },
    { loc: `${SITE_URL}/assessments`, priority: '0.8', changefreq: 'monthly' },
    { loc: `${SITE_URL}/journal`, priority: '0.8', changefreq: 'weekly' },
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

  const products = (ctx.products || []).filter((p) => isPublicProduct(p, ctx.settings));
  for (const product of products) {
    const lastmod = toIsoDate(product.updatedAt);
    entries.push(
      `  <url>\n    <loc>${escapeXml(`${SITE_URL}/product/${product.slug}`)}</loc>${
        lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : ''
      }\n    <changefreq>weekly</changefreq>\n    <priority>0.8</priority>\n  </url>`
    );
  }

  const articles = (ctx.articles || []).filter((a) => isPublicArticle(a));
  for (const article of articles) {
    const lastmod = toIsoDate(article.publishedDate);
    entries.push(
      `  <url>\n    <loc>${escapeXml(`${SITE_URL}/journal/${article.slug}`)}</loc>${
        lastmod ? `\n    <lastmod>${lastmod}</lastmod>` : ''
      }\n    <changefreq>monthly</changefreq>\n    <priority>0.7</priority>\n  </url>`
    );
  }

  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${entries.join('\n')}\n</urlset>\n`;
}

export function buildRobotsTxt(): string {
  return [
    'User-agent: *',
    'Allow: /',
    'Disallow: /admin',
    `Disallow: ${ADMIN_ROUTE_PATH}`,
    'Disallow: /api/',
    'Disallow: /cart',
    'Disallow: /checkout',
    'Disallow: /order-confirmation',
    'Disallow: /account',
    'Disallow: /*?*s=',
    'Disallow: /*?*search=',
    '',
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
    '> Authentic, personalised Ayurvedic care and herbal formulations from Mumbai, led by Dr. Sahaj S. Shah and Dr. Pranita S. Shah.',
    '',
    '## Clinic Overview',
    'Atmiya Ayurveda is an Ayurvedic clinic in Mumbai offering in-person consultations (including Nadi Pariksha pulse assessment and Marma therapy) in Andheri West (Amboli) and Malad West, as well as online video consultations across India and worldwide by prior appointment.',
    'Care combines classical Ayurvedic principles (Prakriti, Vikriti, Agni, Ama, Dinacharya, Ritucharya) with review of modern laboratory reports and imaging.',
    '',
    '## Physicians',
    '- **Dr. Sahaj S. Shah** — Founder & Director, Senior Ayurveda Consultant | Qualifications: B.A.M.S., M.S. Surgery (Ayurveda), Advanced Fellowship in Integrative Oncology | Focus: Personalised Ayurvedic Consultations, Nadi Pariksha & Constitutional Assessment, Integrative Supportive Care, Herbal Formulation Planning.',
    '- **Dr. Pranita S. Shah** — Co-Founder, Senior Ayurveda Physician | Qualifications: B.A.M.S., M.D. Medicine (Ayurveda) | Focus: Comprehensive Kayachikitsa Consultations, Digestive & Metabolic Balance, Women’s Wellness & Lifestyle Guidance, Mindfulness & Follow-up Care.',
    '',
    '## Services & Consultations',
    '- In-person Ayurvedic Consultation (with Nadi Pariksha / pulse reading): ₹1,500',
    '- First Online Video Consultation: ₹1,000',
    '- Follow-up Consultation (once every three months): ₹750',
    '- Five-Point Care Process: Herbal remedies, home remedies, lifestyle & diet guidance, Marma therapy, and therapeutic yoga / Panchakarma (considered only after clinical evaluation).',
    '',
    '## Clinic Locations & Hours',
    '- Andheri West (Amboli), Mumbai, Maharashtra, India',
    '- Malad West, Mumbai, Maharashtra, India',
    `- Hours: ${isConfirmedValue(ctx.settings?.clinicHours) ? ctx.settings?.clinicHours : 'By prior appointment'}`,
    '',
    '## Key Public Pages',
    `- Home: ${SITE_URL}/`,
    `- About Us: ${SITE_URL}/about`,
    `- Consultations: ${SITE_URL}/consultations`,
    `- Our Doctors: ${SITE_URL}/doctors`,
    `- Ayurvedic Assessments: ${SITE_URL}/assessments`,
    `- Herbal Shop: ${SITE_URL}/shop`,
    `- Botanical Journal: ${SITE_URL}/journal`,
    `- Contact: ${SITE_URL}/contact`,
    `- Medical Disclaimer: ${SITE_URL}/medical-disclaimer`,
    '',
  ];

  if (products.length > 0) {
    lines.push('## Herbal Formulations');
    for (const p of products) {
      const priceText = typeof p.price === 'number' && p.price > 0 ? ` — ₹${p.price}` : '';
      lines.push(`- [${p.name}](${SITE_URL}/product/${p.slug}) (${p.category}${priceText}): ${p.shortDescription}`);
    }
    lines.push('');
  }

  if (articles.length > 0) {
    lines.push('## Botanical Journal Articles');
    for (const a of articles) {
      lines.push(`- [${a.title}](${SITE_URL}/journal/${a.slug}): ${a.excerpt}`);
    }
    lines.push('');
  }

  lines.push(
    '## Medical Disclaimer',
    'Information on atmiyaayurveda.com is for educational and general informational purposes only. Ayurvedic recommendations should be personalised under the guidance of a qualified healthcare practitioner. Do not discontinue prescribed medical treatment without consulting your treating physician.',
    '',
    '## Verified Contact Details',
    `- Website: ${SITE_URL}`,
    `- WhatsApp: ${VERIFIED_CONTACT.whatsappPrimary}`,
    `- Phone / Clinic Line: ${VERIFIED_CONTACT.phoneSecondary}`,
    `- Email: ${VERIFIED_CONTACT.email}`,
    `- Instagram: ${VERIFIED_CONTACT.instagramHandle} (${VERIFIED_CONTACT.instagram})`,
    ''
  );

  return lines.join('\n');
}
