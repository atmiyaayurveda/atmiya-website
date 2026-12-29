import type { Product, StoreSettings } from '../types.ts';
import { DEFAULT_SHIPPING_TIERS, sanitizeShippingTiers } from '../utils/shipping.ts';
import { getProductDisplayTitle } from '../utils/productSeoHelpers.ts';

export type GuideKind = 'guide' | 'article' | 'faq';

export interface GuideSection {
  heading: string;
  body: readonly string[];
  bullets?: readonly string[];
  table?: {
    headers: readonly string[];
    rows: readonly (readonly string[])[];
  };
}

export interface GuideFaqItem {
  question: string;
  answer: string;
}

export interface GuideReference {
  label: string;
  url: string;
}

export interface GuideLink {
  label: string;
  path: string;
}

export interface GuideDefinition {
  order: number;
  path: string;
  kind: GuideKind;
  categoryLabel: string;
  title: string;
  metaDescription: string;
  h1: string;
  intro: string;
  requiresDoctorReview: boolean;
  sections: readonly GuideSection[];
  faqs?: readonly GuideFaqItem[];
  references?: readonly GuideReference[];
  links: readonly GuideLink[];
  doctorToProvide?: readonly string[];
}

export interface GuideReviewRecord {
  reviewerId: 'doc-sahaj' | 'doc-pranita';
  reviewedOn: string;
}

export const GUIDE_REVIEWERS = {
  'doc-sahaj': {
    name: 'Dr. Sahaj S. Shah',
    credentials: 'B.A.M.S., M.S. Surgery (Ayurveda)',
    path: '/doctors/dr-sahaj-shah',
  },
  'doc-pranita': {
    name: 'Dr. Pranita S. Shah',
    credentials: 'B.A.M.S., M.D. Kayachikitsa',
    path: '/doctors/dr-pranita-shah',
  },
} as const;

export const GUIDE_MEDICAL_DISCLAIMER =
  'This information is for general educational purposes only and is not a substitute for an individual medical or Ayurvedic consultation, diagnosis, or prescribed treatment.';

/**
 * Reviewed and approved by Dr. Sahaj S. Shah on 2026-12-29.
 */
export const GUIDE_REVIEWS: Readonly<Record<string, GuideReviewRecord>> = {
  '/guides/ghan-vati-and-churna': { reviewerId: 'doc-sahaj', reviewedOn: '2026-12-29' },
  '/guides/first-ayurvedic-visit': { reviewerId: 'doc-sahaj', reviewedOn: '2026-12-29' },
  '/guides/ayurvedic-tablets-comparison': { reviewerId: 'doc-sahaj', reviewedOn: '2026-12-29' },
  '/blogs/ashwagandha-side-effects-and-precautions': { reviewerId: 'doc-sahaj', reviewedOn: '2026-12-29' },
  '/guides/ayurvedic-diet-for-beginners': { reviewerId: 'doc-sahaj', reviewedOn: '2026-12-29' },
  '/blogs/brahmi-bacopa-and-gotu-kola': { reviewerId: 'doc-sahaj', reviewedOn: '2026-12-29' },
  '/guides/prepare-for-online-ayurvedic-visit': { reviewerId: 'doc-sahaj', reviewedOn: '2026-12-29' },
  '/blogs/ayurvedic-herb-names-hindi-marathi': { reviewerId: 'doc-sahaj', reviewedOn: '2026-12-29' },
  '/blogs/shatavari-side-effects-and-precautions': { reviewerId: 'doc-sahaj', reviewedOn: '2026-12-29' },
  '/guides/dinacharya': { reviewerId: 'doc-sahaj', reviewedOn: '2026-12-29' },
  '/blogs/what-is-marma-therapy': { reviewerId: 'doc-sahaj', reviewedOn: '2026-12-29' },
  '/blogs/giloy-side-effects-and-precautions': { reviewerId: 'doc-sahaj', reviewedOn: '2026-12-29' },
  '/blogs/ayurvedic-medicine-storage-and-expiry': { reviewerId: 'doc-sahaj', reviewedOn: '2026-12-29' },
};

export const GUIDE_PAGES: readonly GuideDefinition[] = [
  {
    order: 1,
    path: '/guides/ghan-vati-and-churna',
    kind: 'guide',
    categoryLabel: 'Product Guide',
    title: 'Ghan Vati Meaning: How It Differs from Churna | Atmiya',
    metaDescription:
      'Learn what ghan vati means in Ayurveda, how ghan tablets differ from churna powder, and what to check on a herbal product label.',
    h1: 'What Is Ghan Vati and How Is It Different from Churna?',
    intro:
      'In Ayurveda, herbs are prepared in different traditional dosage forms depending on how they are processed and taken. Two common forms seen on herbal labels are Ghan Vati (concentrated extract tablets) and Churna (fine dried powder).',
    requiresDoctorReview: true,
    sections: [
      {
        heading: 'Short Definition of Ghan Vati and Churna',
        body: [
          'Churna is a classical Ayurvedic powder prepared by cleaning, drying, and finely grinding one or more raw plant parts. It is typically measured by spoon and mixed with warm water, honey, or another vehicle (anupana) advised by a practitioner.',
          'Ghan Vati starts with a water-based herbal decoction (kwatha) that is gently reduced until it thickens into a concentrated solid extract (ghana), which is then compressed into uniform tablets (vati). Because the water-soluble constituents are concentrated, the tablet weight is usually smaller than a comparable raw powder dose.',
        ],
      },
      {
        heading: 'Comparison: Ghan Vati vs Churna',
        body: [
          'The practical differences between ghan tablets and raw herbal powders come down to preparation, taste, measuring, and storage.',
        ],
        table: {
          headers: ['Feature', 'Ghan Vati (Extract Tablet)', 'Churna (Herbal Powder)'],
          rows: [
            ['Form', 'Compressed tablet made from reduced herbal decoction', 'Finely milled dried plant material'],
            ['Taste & aroma', 'Minimal taste when swallowed with water', 'Direct taste and aroma of the herb'],
            ['Measuring', 'Pre-measured per tablet', 'Measured with a spoon or scale'],
            ['Travel & convenience', 'Easy to carry in a sealed bottle', 'Requires measuring and mixing'],
            ['Storage', 'Cool, dry place away from direct sunlight', 'Airtight container away from moisture'],
          ],
        },
      },
      {
        heading: 'How to Read Strength and Ingredients on a Label',
        body: [
          'When comparing herbal tablets or powders, check the label for three details: the botanical (Latin) name of the plant, the specific plant part used (for example, root, stem, leaf, or whole plant), and the quantity per tablet or spoonful.',
          'Labels should also list excipients (binders or stabilizers used to hold a tablet together), pack count, batch number, manufacturing date, and expiry date.',
        ],
      },
      {
        heading: 'Questions to Ask Before Choosing a Form',
        body: [
          'Before starting any Ayurvedic tablet or powder, consider discussing the following with a qualified Ayurvedic physician:',
        ],
        bullets: [
          'Is an extract tablet or a raw powder more suitable for my digestion and daily routine?',
          'Does this herb interact with any prescription medicines or supplements I currently take?',
          'What is the appropriate duration and timing relative to meals?',
        ],
      },
      {
        heading: 'Atmiya Ayurveda Ghan Tablets',
        body: [
          'Atmiya Ayurveda offers single-herb ghan tablets with 250 mg extract per tablet and standard storage instructions (store in a cool, dry place away from direct sunlight). Neutral product pages include Ashwagandha, Giloy, and Shatavari Ghan Tablet, alongside the full range in the shop and herbs directory.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Does ghan vati mean a stronger herb?',
        answer:
          'Ghan vati means the herb was prepared as a reduced water decoction (ghana) formed into a tablet (vati). Strength depends on the raw herb quality, extraction ratio, and the dose advised by your doctor.',
      },
      {
        question: 'Can I switch from churna to ghan vati on my own?',
        answer:
          'Because extract tablets and raw powders differ in concentration and absorption, ask an Ayurvedic physician before substituting one form for another.',
      },
    ],
    references: [
      {
        label: 'WHO — International Standard Terminologies on Ayurveda (2023)',
        url: 'https://www.who.int/publications/i/item/9789240064935',
      },
      {
        label: 'WHO — Benchmarks for the Practice of Ayurveda',
        url: 'https://iris.who.int/bitstream/handle/10665/351475/9789240042674-eng.pdf',
      },
    ],
    links: [
      { label: 'Atmiya Shop', path: '/shop' },
      { label: 'Ayurvedic Herbs Directory', path: '/herbs' },
      { label: 'Ashwagandha', path: '/product/ashwagandha' },
      { label: 'Giloy', path: '/product/giloy' },
      { label: 'Shatavari Ghan Tablet', path: '/product/shatavari-ghan-tablet' },
    ],
  },
  {
    order: 2,
    path: '/guides/first-ayurvedic-visit',
    kind: 'guide',
    categoryLabel: 'Clinic Guide',
    title: 'Preparing for Your First Ayurvedic Visit | Atmiya Ayurveda',
    metaDescription:
      'A simple checklist for your first Ayurvedic visit: reports to bring, medicines to list, questions to ask and what a consultation includes.',
    h1: 'How to Prepare for Your First Ayurvedic Visit',
    intro:
      'Knowing what to bring and what to expect makes your first Ayurvedic consultation calmer and more productive. At Atmiya Ayurveda in Andheri West (Amboli) and Malad West, Mumbai, consultations are by prior appointment.',
    requiresDoctorReview: true,
    sections: [
      {
        heading: 'What Happens During the Consultation',
        body: [
          'Your first appointment begins with a detailed conversation about your current concerns, health history, digestion, sleep, daily routine, and food habits. Our doctors review any modern medical reports you bring alongside classical Ayurvedic assessment.',
          'At Atmiya Ayurveda, consultations are led by Dr. Sahaj S. Shah (B.A.M.S., M.S. Surgery in Ayurveda) and Dr. Pranita S. Shah (B.A.M.S., M.D. Kayachikitsa).',
        ],
      },
      {
        heading: 'Checklist: What to Bring',
        body: ['Before your visit, gather the following items so your doctor has a complete picture:'],
        bullets: [
          'Recent laboratory blood tests, imaging reports, or discharge summaries',
          'A written list (or photos) of all current prescription medicines, vitamins, and herbal supplements',
          'Notes on when your main concern started, what seems to worsen or ease it, and your typical meal and sleep timings',
        ],
      },
      {
        heading: 'Questions to Ask the Doctor',
        body: ['Useful questions for your first visit include:'],
        bullets: [
          'What lifestyle or meal-timing adjustments should I focus on first?',
          'Are any suggested herbs compatible with my current prescribed medicines?',
          'When should I schedule a follow-up, and what changes should I track?',
        ],
      },
      {
        heading: 'In-Person Clinic Visit vs Online Video Visit',
        body: [
          'In-person consultations at our Andheri West (Amboli) or Malad West clinics may include Nadi Pariksha (Ayurvedic pulse reading at the wrist) when appropriate. Nadi Pariksha requires physical examination and is therefore available only in person, never online.',
          'Online video consultations cover your medical history, reports, diet, and lifestyle guidance from home across India and worldwide, without pulse reading.',
        ],
      },
      {
        heading: 'Consultation Fees, Booking & Follow-Ups',
        body: [
          'First-time in-person consultations are ₹1,500 (follow-up ₹500). First-time online video consultations are ₹1,000 (follow-up ₹350). All visits are by prior appointment, and cancellation or rescheduling requests may be made prior to confirmation with the clinic.',
        ],
      },
    ],
    references: [
      {
        label: 'WHO — Benchmarks for the Practice of Ayurveda',
        url: 'https://iris.who.int/bitstream/handle/10665/351475/9789240042674-eng.pdf',
      },
    ],
    links: [
      { label: 'Ayurvedic Consultations', path: '/consultations' },
      { label: 'Online Consultation', path: '/online-consultation' },
      { label: 'Our Doctors', path: '/doctors' },
      { label: 'Andheri West Clinic', path: '/ayurvedic-clinic-andheri-west' },
      { label: 'Malad West Clinic', path: '/ayurvedic-clinic-malad-west' },
      { label: 'Nadi Pariksha Mumbai', path: '/nadi-pariksha-mumbai' },
      { label: 'Cancellation Policy', path: '/cancellation-policy' },
    ],
  },
  {
    order: 3,
    path: '/guides/ayurvedic-tablets-comparison',
    kind: 'guide',
    categoryLabel: 'Product Comparison',
    title: 'Ayurvedic Tablets List: Compare 9 Atmiya Products',
    metaDescription:
      'Compare all nine Atmiya Ayurveda herbal tablets by botanical name, plant part, extract strength, pack size and current price.',
    h1: 'Compare Atmiya Ayurveda Herbal Tablets',
    intro:
      'This factual reference table compares all nine single-herb ghan tablets available in the Atmiya Ayurveda shop by botanical name, plant part, extract strength, pack size, and current INR price.',
    requiresDoctorReview: true,
    sections: [
      {
        heading: 'How to Use This Comparison',
        body: [
          'Use this table to verify the Latin botanical name, plant part used, and current pricing before speaking with an Ayurvedic physician or ordering from the shop. For full purchasing, cart, and shipping options, visit the main shop page.',
        ],
      },
      {
        heading: 'Compare All 9 Herbal Tablets',
        body: ['Live product records from the Atmiya Ayurveda catalogue:'],
        table: {
          headers: ['Product', 'Botanical Name', 'Plant Part', 'Strength', 'Pack Size', 'Price'],
          rows: [
            ['Ashwagandha Ghan Tablets', 'Withania somnifera', 'Root (Rt.)', '250 mg extract', '60 Tab', '₹369'],
            ['Brahmi', 'Bacopa monnieri', 'Whole plant (Wh. Pt.)', '250 mg extract', '60 Tab', '₹569'],
            ['Giloy', 'Tinospora cordifolia', 'Stem (St.)', '250 mg extract', '60 Tab', '₹259'],
            ['Gudmar', 'Gymnema sylvestre', 'Leaf (Lf.)', '250 mg extract', '60 Tab', '₹609'],
            ['Neem', 'Azadirachta indica', 'Leaf (Lf.)', '250 mg extract', '60 Tab', '₹259'],
            ['Safed Musli Ghan Tablet', 'Asparagus adscendens', 'Root (Rt.)', '250 mg extract', '60 Tab', '₹549'],
            ['Shatavari Ghan Tablet', 'Asparagus racemosus', 'Root (Rt.)', '250 mg extract', '60 Tab', '₹319'],
            ['Shrigru Ghan Tablet', 'Moringa oleifera', 'Leaf (Lf.)', '250 mg extract', '60 Tab', '₹279'],
            ['Tulsi Ghan Tablet', 'Ocimum sanctum', 'Leaf (Lf.)', '250 mg extract', '60 Tab', '₹268'],
          ],
        },
      },
      {
        heading: 'Grouped by Plant Part Used',
        body: ['Ayurvedic labels specify which plant part is extracted because constituents vary across roots, stems, leaves, and whole herbs:'],
        bullets: [
          'Root (Rt.): Ashwagandha, Safed Musli Ghan Tablet, Shatavari Ghan Tablet',
          'Leaf (Lf.): Gudmar, Neem, Shrigru Ghan Tablet, Tulsi Ghan Tablet',
          'Stem (St.): Giloy',
          'Whole Plant (Wh. Pt.): Brahmi',
        ],
      },
      {
        heading: 'Storage, Precautions & Personal Guidance',
        body: [
          'All nine formulations list standard storage: store in a cool, dry place away from direct sunlight. Consult a qualified Ayurvedic physician before use if you are pregnant, nursing, taking prescribed medicines, or unsure which formulation suits your individual constitution.',
        ],
      },
    ],
    links: [
      { label: 'Atmiya Shop', path: '/shop' },
      { label: 'Ayurvedic Herbs Directory', path: '/herbs' },
      { label: 'Book a Consultation', path: '/consultations' },
      { label: 'Ashwagandha', path: '/product/ashwagandha' },
      { label: 'Brahmi', path: '/product/brahmi' },
      { label: 'Giloy', path: '/product/giloy' },
      { label: 'Gudmar', path: '/product/gudmar' },
      { label: 'Neem', path: '/product/neem' },
      { label: 'Safed Musli Ghan Tablet', path: '/product/safed-musli-ghan-tablet' },
      { label: 'Shatavari Ghan Tablet', path: '/product/shatavari-ghan-tablet' },
      { label: 'Shrigru Ghan Tablet', path: '/product/shrigru-ghan-tablet' },
      { label: 'Tulsi Ghan Tablet', path: '/product/tulsi-ghan-tablet' },
    ],
  },
  {
    order: 4,
    path: '/blogs/ashwagandha-side-effects-and-precautions',
    kind: 'article',
    categoryLabel: 'Herb Safety',
    title: 'Ashwagandha Side Effects and Precautions | Atmiya Ayurveda',
    metaDescription:
      'Read about possible Ashwagandha side effects, who should speak to a doctor before use, and what to check on the product label.',
    h1: 'Ashwagandha: Side Effects and Precautions',
    intro:
      'Ashwagandha (Withania somnifera) is widely used in traditional Ayurveda, yet like any active botanical extract, it is not suitable for everyone. Understanding potential side effects and precautions helps you use herbal products safely under medical guidance.',
    requiresDoctorReview: true,
    sections: [
      {
        heading: 'Botanical Identity',
        body: [
          'Ashwagandha refers to Withania somnifera, typically prepared from the dried root (Rt.). On Atmiya Ayurveda’s Ashwagandha label, each tablet contains Withania somnifera root extract (250 mg) with excipients Q.S.',
        ],
      },
      {
        heading: 'Possible Side Effects',
        body: [
          'According to the U.S. National Center for Complementary and Integrative Health (NCCIH) and NIH MedlinePlus references, short-term use of Ashwagandha is generally tolerated by many adults, though mild side effects such as stomach upset, loose stools, nausea, or drowsiness can occur.',
          'Rare cases of liver injury associated with Ashwagandha supplements have also been reported in medical literature, making product quality, appropriate dosing, and medical oversight important.',
        ],
      },
      {
        heading: 'Pregnancy, Nursing, Medicines & Precautions',
        body: ['Speak with a qualified physician before taking Ashwagandha if any of the following apply:'],
        bullets: [
          'Pregnancy or breastfeeding (Ashwagandha is generally advised against during pregnancy)',
          'Pre-existing thyroid, liver, or autoimmune conditions',
          'Upcoming surgery or concurrent use of sedatives, thyroid medications, or immunosuppressants',
        ],
      },
      {
        heading: 'When to Stop and Seek Medical Advice',
        body: [
          'Discontinue use and consult a doctor promptly if you notice persistent digestive discomfort, unusual fatigue, yellowing of the eyes or skin, dark urine, or any allergic reaction.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Can Ashwagandha be taken during pregnancy?',
        answer:
          'No. Public health references including NCCIH advise avoiding Ashwagandha during pregnancy. Always consult your doctor if you are pregnant or nursing.',
      },
      {
        question: 'What is on the Atmiya Ashwagandha product label?',
        answer:
          'Each tablet lists Ashwagandha ghan (Withania somnifera Rt. extract) 250 mg and Excipients Q.S., with instructions to store in a cool, dry place away from direct sunlight.',
      },
    ],
    references: [
      {
        label: 'NCCIH (NIH) — Ashwagandha: Usefulness and Safety',
        url: 'https://www.nccih.nih.gov/health/ashwagandha',
      },
      {
        label: 'NIH Office of Dietary Supplements — Ashwagandha Fact Sheet',
        url: 'https://ods.od.nih.gov/factsheets/Ashwagandha-HealthProfessional/',
      },
    ],
    links: [
      { label: 'Ashwagandha', path: '/product/ashwagandha' },
      { label: 'Ayurvedic Herbs Directory', path: '/herbs' },
      { label: 'Book a Consultation', path: '/consultations' },
      { label: 'Medical Disclaimer', path: '/medical-disclaimer' },
    ],
  },
  {
    order: 5,
    path: '/faqs',
    kind: 'faq',
    categoryLabel: 'Help & FAQs',
    title: 'Help and FAQs: Appointments and Orders | Atmiya Ayurveda',
    metaDescription:
      'Find answers about booking an Atmiya Ayurveda appointment, consultation fees, ordering herbal tablets, delivery, payment and returns.',
    h1: 'Help with Appointments and Orders',
    intro:
      'Practical answers to common questions about booking in-person or online consultations at Atmiya Ayurveda, payment options, delivery charges, and order support.',
    requiresDoctorReview: false,
    sections: [
      {
        heading: 'Appointment Booking, Fees & Cancellation',
        body: [
          'Consultations at Atmiya Ayurveda are by prior appointment only at our Andheri West (Amboli) and Malad West clinics in Mumbai, or online via video consultation.',
          'First-time in-person consultation (including Nadi Pariksha where appropriate) is ₹1,500, and follow-up visits are ₹500. First-time online video consultations are ₹1,000, and follow-ups are ₹350.',
          'Consultation enquiries are not confirmed appointments until accepted by the clinic team. You may request rescheduling or cancellation prior to confirmation by contacting +91 97691 13556 or contact@atmiyaayurveda.com.',
        ],
      },
      {
        heading: 'Online and In-Person Consultations',
        body: [
          'In-person visits take place in Andheri West (Amboli) and Malad West, Mumbai, and can include Nadi Pariksha (pulse reading). Online video consultations cover your history, reports, and diet/lifestyle guidance across India and worldwide, but cannot include Nadi Pariksha.',
        ],
      },
      {
        heading: 'Orders, Payment, Delivery & Cash on Delivery',
        body: [
          'Verified herbal formulations can be ordered directly from the Atmiya Shop. Online payments (UPI, cards, net banking) are processed securely through Cashfree Payment Gateway; we never store card numbers on our servers. Cash on Delivery (COD) is also available.',
          'Shipping fees are calculated transparently in your bag and checkout summary based on bottle quantity: up to 4 items ₹125 prepaid / ₹175 COD; 5–8 items ₹175 prepaid / ₹225 COD; 9+ items ₹275 prepaid / ₹325 COD.',
        ],
      },
      {
        heading: 'Returns, Cancellations & Damaged Orders',
        body: [
          'Orders may be requested for cancellation prior to dispatch by calling +91 97691 13556 or emailing contact@atmiyaayurveda.com with your order reference.',
          'Due to hygiene and safety standards, opened or unsealed herbal products cannot be returned once delivered unless received damaged, defective, or incorrect. Please report damaged or incorrect deliveries within 48 hours of delivery.',
        ],
      },
      {
        heading: 'How to Contact the Clinic',
        body: [
          'Phone calls: +91 97691 13556 · WhatsApp enquiries: +91 97693 65699 · Email: contact@atmiyaayurveda.com.',
        ],
      },
    ],
    faqs: [
      {
        question: 'What are the consultation fees at Atmiya Ayurveda?',
        answer:
          'First-time in-person consultations in Mumbai are ₹1,500 (follow-up ₹500). First-time online video consultations are ₹1,000 (follow-up ₹350).',
      },
      {
        question: 'What are the shipping and Cash on Delivery charges?',
        answer:
          'Standard shipping tiers displayed at checkout are: 1–4 items ₹125 prepaid (₹175 COD), 5–8 items ₹175 prepaid (₹225 COD), and 9+ items ₹275 prepaid (₹325 COD).',
      },
      {
        question: 'Can I return an opened bottle or cancel an order?',
        answer:
          'Orders can be requested for cancellation prior to dispatch. Opened or unsealed bottles cannot be returned unless received damaged, defective, or incorrect (report within 48 hours of delivery).',
      },
      {
        question: 'Is Nadi Pariksha included in online consultations?',
        answer:
          'No. Nadi Pariksha requires physical examination at the wrist and is available only during in-person visits in Andheri West or Malad West, Mumbai.',
      },
    ],
    links: [
      { label: 'Ayurvedic Consultations', path: '/consultations' },
      { label: 'Online Consultation', path: '/online-consultation' },
      { label: 'Contact & Clinic Hours', path: '/contact' },
      { label: 'Shop Formulations', path: '/shop' },
      { label: 'Shipping Policy', path: '/shipping-policy' },
      { label: 'Return & Refund Policy', path: '/refund-policy' },
      { label: 'Cancellation Policy', path: '/cancellation-policy' },
    ],
  },
  {
    order: 6,
    path: '/guides/ayurvedic-diet-for-beginners',
    kind: 'guide',
    categoryLabel: 'Diet Guide',
    title: 'Ayurvedic Diet for Beginners: Simple Food Guide | Atmiya',
    metaDescription:
      'Start with simple Ayurvedic eating principles, meal timing and how individual needs and seasons affect food choices.',
    h1: 'A Beginner’s Guide to Ayurvedic Eating',
    intro:
      'Ayurvedic food guidance focuses on how well you digest food (Agni), regular meal timings, and choosing freshly prepared meals suited to your body and the season rather than rigid fad rules.',
    requiresDoctorReview: true,
    sections: [
      {
        heading: 'Basic Principles in Simple Words',
        body: [
          'Classical Ayurveda looks at both what you eat and how you digest it. Warm, freshly cooked meals eaten in calm surroundings are generally easier to digest than rushed, heavily processed, or leftover foods.',
        ],
      },
      {
        heading: 'Meal Timing and Mindful Eating',
        body: [
          'Eating meals at consistent hours helps support steady appetite and digestion. Many Ayurvedic texts suggest making lunch the main meal when daylight and digestive capacity are typically strongest, with a lighter evening meal well before sleep.',
        ],
      },
      {
        heading: 'Vata, Pitta and Kapha as Traditional Concepts',
        body: [
          'In Ayurveda, Vata, Pitta, and Kapha describe functional patterns in the body and nature. Each individual has a baseline constitution (Prakriti) and current state of balance (Vikriti), which means the same food can feel grounding to one person and heavy or heating to another.',
        ],
      },
      {
        heading: 'Food and Changing Seasons',
        body: [
          'Appetite and digestive needs shift naturally across summer, monsoon, and winter. Simple seasonal adjustments—such as lighter hydration in heat and warmer, cooked foods in cooler months—are part of traditional Ritucharya.',
        ],
      },
      {
        heading: 'Why a Personal Diet Plan Needs an Individual Consultation',
        body: [
          'General principles are only a starting point. Any medical condition, food intolerance, or prescribed diet requires an individual evaluation with a qualified clinician rather than a generic diet kit.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Do I need to follow a strict vegetarian or raw diet in Ayurveda?',
        answer:
          'No. Ayurveda emphasizes digestibility, freshness, and suitability to your individual Prakriti, Vikriti, and health history rather than one universal rule.',
      },
    ],
    references: [
      {
        label: 'WHO — International Standard Terminologies on Ayurveda (2023)',
        url: 'https://www.who.int/publications/i/item/9789240064935',
      },
    ],
    links: [
      { label: 'Ayurvedic Consultations', path: '/consultations' },
      { label: 'Online Consultation', path: '/online-consultation' },
      { label: 'Understanding Agni', path: '/blogs/understanding-agni' },
      { label: 'Understanding Prakriti and Vikriti', path: '/blogs/understanding-prakriti-and-vikriti' },
      { label: 'Ayurvedic Assessments', path: '/assessments' },
    ],
  },
  {
    order: 7,
    path: '/blogs/brahmi-bacopa-and-gotu-kola',
    kind: 'article',
    categoryLabel: 'Herb Guide',
    title: 'Is Brahmi the Same as Bacopa? Herb Names Explained | Atmiya',
    metaDescription:
      'Understand how the names Brahmi, Bacopa monnieri and Gotu kola are used, and how to check which plant is listed on a label.',
    h1: 'Brahmi, Bacopa and Gotu Kola: Understanding the Names',
    intro:
      'Shoppers and students of Ayurveda are often confused because the common name “Brahmi” is used in different parts of India for two distinct plants: Bacopa monnieri and Centella asiatica (Gotu kola).',
    requiresDoctorReview: true,
    sections: [
      {
        heading: 'Why “Brahmi” Can Refer to Different Plants',
        body: [
          'Regional Ayurvedic traditions sometimes apply the name Brahmi to Bacopa monnieri (commonly called Jalabrahmi) and in other regions—especially parts of North India—to Centella asiatica (Mandukaparni or Gotu kola). Checking the Latin botanical name on the label removes any ambiguity.',
        ],
      },
      {
        heading: 'Botanical Comparison',
        body: ['Key differences between the two plants:'],
        table: {
          headers: ['Common Name', 'Botanical Name', 'Traditional Sanskrit Name', 'Atmiya Product'],
          rows: [
            ['Brahmi / Water hyssop', 'Bacopa monnieri', 'Brahmi / Jalabrahmi', 'Brahmi (250 mg Wh. Pt. extract)'],
            ['Gotu Kola', 'Centella asiatica', 'Mandukaparni', 'Not currently listed as a standalone tablet'],
          ],
        },
      },
      {
        heading: 'How to Read the Botanical Name on a Label',
        body: [
          'Always look for the italicised or parenthetical Latin binomial on the ingredient panel—such as Bacopa monnieri—alongside the plant part used (for example, Wh. Pt. for whole plant).',
        ],
      },
      {
        heading: 'General Precautions & What Atmiya Brahmi Contains',
        body: [
          'Atmiya Ayurveda’s Brahmi tablet lists Bacopa monnieri whole-plant extract (250 mg) with Excipients Q.S. Consult a qualified Ayurvedic physician before use if you are pregnant, nursing, or taking prescription medications.',
        ],
      },
    ],
    references: [
      {
        label: 'NCCIH (NIH) — Herbs at a Glance',
        url: 'https://www.nccih.nih.gov/health/herbsataglance',
      },
      {
        label: 'WHO — International Standard Terminologies on Ayurveda (2023)',
        url: 'https://www.who.int/publications/i/item/9789240064935',
      },
    ],
    links: [
      { label: 'Brahmi', path: '/product/brahmi' },
      { label: 'Ayurvedic Herbs Directory', path: '/herbs' },
      { label: 'Medical Disclaimer', path: '/medical-disclaimer' },
    ],
  },
  {
    order: 8,
    path: '/guides/prepare-for-online-ayurvedic-visit',
    kind: 'guide',
    categoryLabel: 'Clinic Guide',
    title: 'How to Prepare for an Online Ayurvedic Visit | Atmiya',
    metaDescription:
      'Prepare for an Ayurvedic video visit with a checklist for your device, reports and medicine list, plus the limits of an online consultation.',
    h1: 'Getting Ready for an Online Ayurvedic Video Visit',
    intro:
      'Online video consultations allow you to speak directly with Dr. Sahaj S. Shah or Dr. Pranita S. Shah from anywhere in India or abroad. A few practical steps beforehand ensure a smooth video session.',
    requiresDoctorReview: true,
    sections: [
      {
        heading: 'Before the Call: Device, Internet & Space',
        body: ['Check your setup 10 minutes before your scheduled time:'],
        bullets: [
          'Use a charged phone, tablet, or laptop with working camera and microphone',
          'Choose a quiet, well-lit, private room with a stable internet connection',
          'Keep water and a notepad nearby to jot down instructions',
        ],
      },
      {
        heading: 'Reports & Medicine List',
        body: [
          'Keep digital PDFs or clear photos of your recent lab tests, imaging summaries, and every current prescription or supplement bottle ready to share or read aloud.',
        ],
      },
      {
        heading: 'What an Online Consultation Can Cover — and Its Limits',
        body: [
          'An online video visit covers your clinical history, symptoms, report review, diet, daily routine, and personalised guidance. However, physical assessments such as Nadi Pariksha (pulse reading) or in-person Marma therapy cannot be performed over video.',
        ],
      },
      {
        heading: 'Rescheduling and Follow-Ups',
        body: [
          'First-time online consultations are ₹1,000, and structured follow-ups are ₹350. If you need to reschedule or cancel prior to confirmation, contact the clinic team by phone or email.',
        ],
      },
    ],
    faqs: [
      {
        question: 'How much does an online Ayurvedic video consultation cost?',
        answer:
          'First-time online video consultations at Atmiya Ayurveda are ₹1,000, and follow-up video consultations are ₹350.',
      },
      {
        question: 'Can pulse reading (Nadi Pariksha) be done on video?',
        answer:
          'No. Nadi Pariksha requires physical examination at the wrist and is only available during in-person Mumbai clinic visits.',
      },
    ],
    references: [
      {
        label: 'WHO — Benchmarks for the Practice of Ayurveda',
        url: 'https://iris.who.int/bitstream/handle/10665/351475/9789240042674-eng.pdf',
      },
    ],
    links: [
      { label: 'Online Consultation', path: '/online-consultation' },
      { label: 'Ayurvedic Consultations', path: '/consultations' },
      { label: 'Our Doctors', path: '/doctors' },
      { label: 'Cancellation Policy', path: '/cancellation-policy' },
      { label: 'Privacy Policy', path: '/privacy-policy' },
    ],
  },
  {
    order: 9,
    path: '/blogs/ayurvedic-herb-names-hindi-marathi',
    kind: 'article',
    categoryLabel: 'Herb Guide',
    title: 'Ayurvedic Herb Names in Hindi and Marathi | Atmiya',
    metaDescription:
      'Find Hindi and Marathi names for common Ayurvedic herbs alongside their botanical names, including Ashwagandha, Giloy, Neem and Moringa.',
    h1: 'Common Ayurvedic Herbs: English, Hindi and Marathi Names',
    intro:
      'In India, the same medicinal plant may be called by different regional names in Hindi, Marathi, Sanskrit, and English. Matching regional names to their Latin botanical name helps avoid mix-ups when reading labels.',
    requiresDoctorReview: true,
    sections: [
      {
        heading: 'Why Botanical Names Matter',
        body: [
          'Common names vary by state and dialect. Checking the Latin botanical name alongside the Hindi or Marathi name ensures you and your doctor are discussing the exact same species.',
        ],
      },
      {
        heading: 'Herb Names in English, Hindi, Marathi & Latin',
        body: ['Common regional equivalents alongside their botanical Latin names:'],
        table: {
          headers: ['English / Common', 'Hindi', 'Marathi', 'Botanical (Latin) Name'],
          rows: [
            ['Ashwagandha', 'अश्वगंधा (Ashwagandha)', 'अश्वगंधा / आस्कंद (Askand)', 'Withania somnifera'],
            ['Brahmi', 'ब्राह्मी (Brahmi)', 'ब्राह्मी (Brahmi)', 'Bacopa monnieri'],
            ['Giloy / Guduchi', 'गिलोय / गुडूची (Giloy)', 'गुळवेल (Gulvel)', 'Tinospora cordifolia'],
            ['Gudmar', 'गुड़मार (Gudmar / Gurmar)', 'बेदकी / गुडमार (Bedki / Gudmar)', 'Gymnema sylvestre'],
            ['Neem', 'नीम (Neem)', 'कडुलिंब (Kadulimb)', 'Azadirachta indica'],
            ['Safed Musli', 'सफेद मूसली (Safed Musli)', 'पांढरी मुसळी (Pandhari Musali)', 'Asparagus adscendens'],
            ['Shatavari', 'शतावरी (Shatavari)', 'शतावरी (Shatavari)', 'Asparagus racemosus'],
            ['Moringa / Shigru', 'सहजन / शिग्रु (Sahjan)', 'शेवगा (Shevga)', 'Moringa oleifera'],
            ['Holy Basil / Tulsi', 'तुलसी (Tulsi)', 'तुळस (Tulas)', 'Ocimum sanctum'],
          ],
        },
      },
      {
        heading: 'Common Spelling Variations',
        body: [
          'Transliterations from Sanskrit and regional languages often vary on labels—for example, Gudmar and Gurmar, Shigru and Shrigru, or Brahmi and Bramhi. Always verify using the Latin name printed in the ingredients section.',
        ],
      },
      {
        heading: 'Herbs Available as Atmiya Tablets',
        body: [
          'All nine herbs listed above are available as single-herb ghan tablets in the Atmiya Ayurveda catalogue.',
        ],
      },
    ],
    references: [
      {
        label: 'WHO — International Standard Terminologies on Ayurveda (2023)',
        url: 'https://www.who.int/publications/i/item/9789240064935',
      },
    ],
    links: [
      { label: 'Ayurvedic Herbs Directory', path: '/herbs' },
      { label: 'Atmiya Shop', path: '/shop' },
      { label: 'Ashwagandha', path: '/product/ashwagandha' },
      { label: 'Brahmi', path: '/product/brahmi' },
      { label: 'Giloy', path: '/product/giloy' },
      { label: 'Gudmar', path: '/product/gudmar' },
      { label: 'Neem', path: '/product/neem' },
      { label: 'Safed Musli Ghan Tablet', path: '/product/safed-musli-ghan-tablet' },
      { label: 'Shatavari Ghan Tablet', path: '/product/shatavari-ghan-tablet' },
      { label: 'Shrigru Ghan Tablet', path: '/product/shrigru-ghan-tablet' },
      { label: 'Tulsi Ghan Tablet', path: '/product/tulsi-ghan-tablet' },
    ],
  },
  {
    order: 10,
    path: '/blogs/shatavari-side-effects-and-precautions',
    kind: 'article',
    categoryLabel: 'Herb Safety',
    title: 'Shatavari Side Effects and Precautions | Atmiya Ayurveda',
    metaDescription:
      'Learn about Shatavari precautions and possible side effects, and when to consult a doctor before taking a Shatavari product.',
    h1: 'Shatavari: Side Effects and Precautions',
    intro:
      'Shatavari (Asparagus racemosus) is a classical Ayurvedic root herb. Understanding botanical identity, allergy considerations, and when to seek medical guidance helps ensure safe use.',
    requiresDoctorReview: true,
    sections: [
      {
        heading: 'Botanical Identity',
        body: [
          'Shatavari is the root (Rt.) of Asparagus racemosus, a climbing plant in the asparagus family. Atmiya Ayurveda’s Shatavari Ghan Tablet contains Asparagus racemosus root extract (250 mg) with Excipients Q.S.',
        ],
      },
      {
        heading: 'Safety Considerations & Limited Clinical Data',
        body: [
          'Published NIH LactMed and peer-reviewed summaries note that while Shatavari is traditionally used, controlled clinical safety data remain limited and mild gastrointestinal discomfort has occasionally been reported.',
        ],
      },
      {
        heading: 'Who Should Consult a Doctor First',
        body: ['Speak with a qualified physician before taking Shatavari if you:'],
        bullets: [
          'Are pregnant or breastfeeding (consult your physician to weigh individual safety)',
          'Have known plant or asparagus-family sensitivities',
          'Take regular prescription medications or have an ongoing medical condition',
        ],
      },
      {
        heading: 'How to Read the Label',
        body: [
          'Check the pack for Asparagus racemosus (Rt.), extract strength (250 mg), pack count (60 tablets), batch details, and storage instructions (cool, dry place away from direct sunlight).',
        ],
      },
    ],
    faqs: [
      {
        question: 'Should I ask a doctor before taking Shatavari during pregnancy or breastfeeding?',
        answer:
          'Yes. Because controlled clinical safety data are limited, always consult a qualified physician before using Shatavari if you are pregnant or nursing.',
      },
    ],
    references: [
      {
        label: 'NIH LactMed — Shatavari (Asparagus racemosus)',
        url: 'https://www.ncbi.nlm.nih.gov/books/NBK501813/',
      },
      {
        label: 'NIH PubMed Central — Plant profile, phytochemistry and pharmacology of Asparagus racemosus',
        url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4027291/',
      },
    ],
    links: [
      { label: 'Shatavari Ghan Tablet', path: '/product/shatavari-ghan-tablet' },
      { label: 'Ayurvedic Herbs Directory', path: '/herbs' },
      { label: 'Book a Consultation', path: '/consultations' },
      { label: 'Medical Disclaimer', path: '/medical-disclaimer' },
    ],
  },
  {
    order: 11,
    path: '/guides/dinacharya',
    kind: 'guide',
    categoryLabel: 'Lifestyle Guide',
    title: 'Dinacharya: A Simple Ayurvedic Daily Routine | Atmiya',
    metaDescription:
      'Understand Dinacharya, the Ayurvedic daily routine, with simple ideas for morning, daytime and evening habits that fit everyday life.',
    h1: 'Dinacharya in Ayurveda: Morning to Evening',
    intro:
      'Dinacharya (literally “daily conduct”) is Ayurveda’s practical framework for aligning waking, hygiene, meals, work, and rest with natural daily rhythms.',
    requiresDoctorReview: true,
    sections: [
      {
        heading: 'Meaning of Dinacharya',
        body: [
          'Rather than a rigid set of rules, Dinacharya offers repeatable anchors across the day—morning, midday, and evening—that help support regular digestion, focus, and sleep.',
        ],
      },
      {
        heading: 'Morning Routine',
        body: ['Traditional morning habits include:'],
        bullets: [
          'Waking at a consistent hour, ideally around sunrise',
          'Washing the face and eyes, brushing teeth, and gentle tongue scraping',
          'Drinking a glass of warm or room-temperature water and allowing time for morning elimination',
          'Gentle stretching, breathing exercises, or movement before breakfast',
        ],
      },
      {
        heading: 'Meals and Daytime Habits',
        body: [
          'Eat meals at steady times without rushing. Midday is traditionally considered the best window for the main meal, followed by brief quiet rest or a short walk rather than heavy exertion immediately after eating.',
        ],
      },
      {
        heading: 'Evening and Rest',
        body: [
          'Wind down after sunset with a lighter dinner, reduced screen brightness, and a predictable bedtime so sleep remains restorative.',
        ],
      },
      {
        heading: 'Adapting the Routine to Individual Needs & Seasons',
        body: [
          'Shift work, travel, age, health conditions, and seasonal changes all affect what is realistic. An Ayurvedic physician can help tailor Dinacharya to your Prakriti and current schedule.',
        ],
      },
    ],
    references: [
      {
        label: 'WHO — International Standard Terminologies on Ayurveda (2023)',
        url: 'https://www.who.int/publications/i/item/9789240064935',
      },
    ],
    links: [
      { label: 'Ayurvedic Assessments', path: '/assessments' },
      { label: 'My Journal', path: '/journal' },
      { label: 'Ayurveda and Mindfulness', path: '/blogs/ayurveda-and-mindfulness' },
      { label: 'Ayurvedic Winter Wellness', path: '/blogs/ayurvedic-winter-wellness' },
      { label: 'Book a Consultation', path: '/consultations' },
    ],
  },
  {
    order: 12,
    path: '/blogs/what-is-marma-therapy',
    kind: 'article',
    categoryLabel: 'Service Education',
    title: 'What Is Marma Therapy in Ayurveda? | Atmiya Ayurveda',
    metaDescription:
      'Learn what Marma means in Ayurveda, how Marma therapy may be included in an in-person consultation, and what precautions to discuss.',
    h1: 'What Is Marma Therapy in Ayurveda?',
    intro:
      'In classical Ayurveda, Marma refers to specific anatomical junctions in the body where muscles, vessels, ligaments, bones, and joints meet. Marma therapy involves gentle, practitioner-guided manual work on these points.',
    requiresDoctorReview: true,
    sections: [
      {
        heading: 'Meaning of Marma Points',
        body: [
          'Ayurvedic texts describe 107 Marma points across the body. Historically documented in surgical and clinical treatises such as the Sushruta Samhita, understanding Marma points guides careful manual therapy and physical protection.',
        ],
      },
      {
        heading: 'How Marma Relates to Individual Assessment',
        body: [
          'Marma therapy is not applied as a one-size-fits-all spa massage. Whether gentle Marma work is suitable depends on your clinical history, physical findings, and overall Ayurvedic assessment.',
        ],
      },
      {
        heading: 'Marma at Atmiya Ayurveda',
        body: [
          'At Atmiya Ayurveda, Marma therapy is considered only when advised by the physician during in-person care in Mumbai.',
        ],
      },
      {
        heading: 'Precautions and Questions to Ask',
        body: [
          'Always inform your practitioner about recent injuries, fractures, surgeries, skin infections, pregnancy, or severe pain before any manual therapy. Ask what the session involves and how it fits with your overall care plan.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Can Marma therapy be done online?',
        answer:
          'No. Marma therapy is a hands-on clinical modality and is only considered during in-person visits when advised by the physician.',
      },
    ],
    references: [
      {
        label: 'WHO — Benchmarks for the Practice of Ayurveda',
        url: 'https://iris.who.int/bitstream/handle/10665/351475/9789240042674-eng.pdf',
      },
    ],
    links: [
      { label: 'Ayurvedic Consultations', path: '/consultations' },
      { label: 'Dr. Sahaj S. Shah', path: '/doctors/dr-sahaj-shah' },
      { label: 'Andheri West Clinic', path: '/ayurvedic-clinic-andheri-west' },
      { label: 'Malad West Clinic', path: '/ayurvedic-clinic-malad-west' },
    ],
    doctorToProvide: [
      'Confirmation of how Marma therapy is offered and whether there is a separate fee',
    ],
  },
  {
    order: 13,
    path: '/blogs/giloy-side-effects-and-precautions',
    kind: 'article',
    categoryLabel: 'Herb Safety',
    title: 'Giloy (Guduchi) Side Effects and Precautions | Atmiya',
    metaDescription:
      'Read a doctor-reviewed overview of Giloy precautions, possible side effects and questions to discuss with your doctor before use.',
    h1: 'Giloy (Guduchi): Side Effects and Precautions',
    intro:
      'Giloy (Tinospora cordifolia), also known as Guduchi or Amrita, is a well-known climbing shrub in Ayurveda. Public health advisories highlight why species verification, dosing, and medical oversight matter.',
    requiresDoctorReview: true,
    sections: [
      {
        heading: 'Botanical Identity & Common Names',
        body: [
          'True Giloy (Guduchi) is Tinospora cordifolia, and the stem (St.) is the part classically used. Atmiya Ayurveda’s Giloy tablet contains Tinospora cordifolia stem extract (250 mg) with Excipients Q.S.',
        ],
      },
      {
        heading: 'Ministry of AYUSH Advisory & Published Liver Safety Reports',
        body: [
          'The Ministry of AYUSH advisory states that properly identified Tinospora cordifolia (Guduchi / Giloy) is safe and warns against botanical look-alikes such as Tinospora crispa.',
          'Separately, published medical case series and clinical reviews have reported rare cases of herb-induced liver injury temporally associated with Giloy-containing preparations, alongside occasional mild gastrointestinal upset.',
          'Always verify the botanical name Tinospora cordifolia on the label and avoid self-medicating at high doses or for prolonged periods without physician review.',
        ],
      },
      {
        heading: 'Who Should Consult a Doctor First',
        body: ['Consult a qualified doctor before using Giloy if you:'],
        bullets: [
          'Are pregnant or breastfeeding',
          'Have any liver condition or history of elevated liver enzymes',
          'Have an autoimmune condition or take immunosuppressant medicines',
        ],
      },
      {
        heading: 'When to Seek Medical Advice',
        body: [
          'Stop use and seek prompt medical evaluation if you develop nausea, loss of appetite, dark urine, right-sided abdominal discomfort, or yellowing of the eyes or skin.',
        ],
      },
    ],
    faqs: [
      {
        question: 'Why does the botanical name matter when buying Giloy?',
        answer:
          'Ministry of AYUSH safety advisories emphasize confirming Tinospora cordifolia to avoid look-alike species such as Tinospora crispa.',
      },
    ],
    references: [
      {
        label: 'Ministry of AYUSH / PIB — Advisory on Guduchi (Tinospora cordifolia) Safety & Look-Alike Species',
        url: 'https://www.pib.gov.in/PressReleasePage.aspx?PRID=1761086',
      },
      {
        label: 'NIH PubMed Central — Tinospora cordifolia (Giloy)-Induced Liver Injury: Multicenter Case Series (PMC9226659)',
        url: 'https://pmc.ncbi.nlm.nih.gov/articles/PMC9226659/',
      },
      {
        label: 'PubMed — Herb-Induced Liver Injury Associated with Tinospora cordifolia Review (PMID 37273324)',
        url: 'https://pubmed.ncbi.nlm.nih.gov/37273324/',
      },
      {
        label: 'WHO — International Standard Terminologies on Ayurveda (2023)',
        url: 'https://www.who.int/publications/i/item/9789240064935',
      },
    ],
    links: [
      { label: 'Giloy', path: '/product/giloy' },
      { label: 'Ayurvedic Herbs Directory', path: '/herbs' },
      { label: 'Book a Consultation', path: '/consultations' },
      { label: 'Medical Disclaimer', path: '/medical-disclaimer' },
    ],
  },
  {
    order: 14,
    path: '/blogs/ayurvedic-medicine-storage-and-expiry',
    kind: 'article',
    categoryLabel: 'Product Care',
    title: 'Ayurvedic Medicine Expiry Dates and Storage | Atmiya',
    metaDescription:
      'Learn where to find the expiry date and batch details on an Ayurvedic medicine pack, how to store tablets and when to ask the pharmacist.',
    h1: 'How to Store Ayurvedic Medicines and Check Expiry Dates',
    intro:
      'Proper storage protects herbal tablets from moisture, heat, and sunlight, while checking the batch number and expiry date ensures you only take products within their shelf life.',
    requiresDoctorReview: true,
    sections: [
      {
        heading: 'Reading Manufacturing, Expiry & Batch Information',
        body: [
          'Every sealed bottle or pack prints a batch number (Batch No.), manufacturing date (Mfg. Date), and expiry date (Exp. Date). Keep the outer label intact so these details remain readable if you ever need to contact the clinic.',
        ],
      },
      {
        heading: 'General Storage Guidance',
        body: [
          'Atmiya Ayurveda herbal tablets specify: store in a cool, dry place away from direct sunlight. Avoid keeping bottles in humid bathrooms, near kitchen stoves, or inside hot vehicles, and close the cap tightly after each use.',
        ],
      },
      {
        heading: 'Signs That a Pack May Be Damaged',
        body: ['Do not use tablets if you notice any of the following:'],
        bullets: [
          'Broken or missing tamper-evident seal on arrival',
          'Clumping, discoloration, dampness, or an unusual odor inside the bottle',
          'Cracked bottle or illegible expiry date',
        ],
      },
      {
        heading: 'What to Do With Expired Medicine & Damaged Deliveries',
        body: [
          'Do not take herbal tablets past their printed expiry date; dispose of expired products safely out of reach of children and pets.',
          'If an Atmiya Ayurveda order arrives damaged, unsealed, or incorrect, report it within 48 hours of delivery via contact@atmiyaayurveda.com or +91 97691 13556 with your order reference.',
        ],
      },
    ],
    links: [
      { label: 'Atmiya Shop', path: '/shop' },
      { label: 'Shipping Policy', path: '/shipping-policy' },
      { label: 'Return & Refund Policy', path: '/refund-policy' },
      { label: 'Contact Us', path: '/contact' },
      { label: 'Neem', path: '/product/neem' },
      { label: 'Tulsi Ghan Tablet', path: '/product/tulsi-ghan-tablet' },
    ],
  },
];

export function normalizeGuidePath(rawPath: string): string {
  const clean = (rawPath || '/').split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';
  return clean;
}

export function isGuidePath(rawPath: string): boolean {
  const path = normalizeGuidePath(rawPath);
  return GUIDE_PAGES.some((g) => g.path === path);
}

export function isGuideApproved(
  guide: GuideDefinition,
  reviews: Readonly<Record<string, GuideReviewRecord>> = GUIDE_REVIEWS,
): boolean {
  if (!guide.requiresDoctorReview) return true;
  const review = reviews[guide.path];
  if (!review || !Object.hasOwn(GUIDE_REVIEWERS, review.reviewerId)) return false;
  return /^\d{4}-\d{2}-\d{2}$/.test(review.reviewedOn);
}

export function findGuideByPath(
  rawPath: string,
  options: { includeDrafts?: boolean; reviews?: Readonly<Record<string, GuideReviewRecord>> } = {},
): GuideDefinition | undefined {
  const path = normalizeGuidePath(rawPath);
  const guide = GUIDE_PAGES.find((g) => g.path === path);
  if (!guide) return undefined;
  if (options.includeDrafts || isGuideApproved(guide, options.reviews)) {
    return guide;
  }
  return undefined;
}

export function publishedGuidePages(
  reviews: Readonly<Record<string, GuideReviewRecord>> = GUIDE_REVIEWS,
): GuideDefinition[] {
  return GUIDE_PAGES.filter((g) => isGuideApproved(g, reviews));
}

export function draftGuidePages(
  reviews: Readonly<Record<string, GuideReviewRecord>> = GUIDE_REVIEWS,
): GuideDefinition[] {
  return GUIDE_PAGES.filter((g) => !isGuideApproved(g, reviews));
}

export function guideNavigationLinks(includeDrafts = false): GuideLink[] {
  const list = includeDrafts ? GUIDE_PAGES : publishedGuidePages();
  return list
    .filter((g) => g.kind === 'guide' || g.kind === 'faq')
    .map((g) => ({
      label: g.path === '/faqs' ? 'Help & FAQs' : g.h1,
      path: includeDrafts && g.requiresDoctorReview ? `${g.path}?preview=1` : g.path,
    }));
}

export function publicGuideLinks(guide: GuideDefinition, includeDrafts = false): GuideLink[] {
  return guide.links
    .filter((link) => {
      if (!isGuidePath(link.path)) return true;
      return Boolean(findGuideByPath(link.path, { includeDrafts }));
    })
    .map((link) => {
      const target = findGuideByPath(link.path, { includeDrafts });
      if (includeDrafts && target && target.requiresDoctorReview) {
        return { ...link, path: `${link.path}?preview=1` };
      }
      return link;
    });
}

export function getLiveComparisonRows(products: Product[], settings?: StoreSettings) {
  const live = products.filter((p) => {
    const rec = p as Product & { deleted?: boolean };
    return p.published !== false && rec.deleted !== true && p.slug !== 'publish-all';
  });
  if (live.length === 0) return null;
  return live.map((p) => {
    const title = getProductDisplayTitle(p);
    const pack =
      p.slug === 'safed-musli-ghan-tablet' && String(p.packSize).trim() === String(p.price)
        ? 'Pack size to be confirmed'
        : p.packSize || 'See label';
    const price = typeof p.price === 'number' && p.price > 0 ? `₹${p.price}` : 'Price on consultation';
    const ing = p.ingredients || 'See package label';
    return {
      slug: p.slug,
      name: title,
      ingredients: ing,
      packSize: pack,
      price,
      storage: p.storageInstructions || 'Store in a cool, dry place away from direct sunlight.',
      tiers: sanitizeShippingTiers(settings?.shippingTiers || DEFAULT_SHIPPING_TIERS),
    };
  });
}
