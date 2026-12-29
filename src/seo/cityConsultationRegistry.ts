import locationsData from '../data/locations.json' with { type: 'json' };

export interface LocationRow {
  country: string;
  state: string;
  city: string;
  zone: string;
  locality: string;
  east_or_west: string;
  pin_code: string;
  alternative_locality_names: string;
  consultation_availability: string;
  physical_clinic_status: string;
  visiting_opd_status: string;
  verification_status: string;
  source_pins: string;
  checked_pins: string;
  check_source: string;
  notes: string;
  planned_page: string;
  source_line?: string;
}

export const ALL_LOCATIONS: readonly LocationRow[] = locationsData as LocationRow[];

/**
 * Show a PIN on a page ONLY when verification_status is exactly "verified"
 * and pin_code is non-empty. Never show PINs for mismatched, ambiguous,
 * missing, unverified, or unconfirmed rows.
 */
export function getDisplayPin(row: LocationRow): string {
  return row.verification_status === 'verified' && row.pin_code.trim() !== ''
    ? row.pin_code.trim()
    : '';
}

export function formatLocalityLabel(row: LocationRow): string {
  const pin = getDisplayPin(row);
  return pin ? `${row.locality} (${pin})` : row.locality;
}

export interface CityZoneGroup {
  zone: string;
  displayLabel: string;
  localities: readonly LocationRow[];
}

export function getCityZones(plannedPage: string): CityZoneGroup[] {
  const rows = ALL_LOCATIONS.filter((r) => r.planned_page === plannedPage);
  const byZone = new Map<string, LocationRow[]>();
  for (const row of rows) {
    const existing = byZone.get(row.zone) || [];
    existing.push(row);
    byZone.set(row.zone, existing);
  }
  const ZONE_LABELS: Record<string, string> = {
    'WESTERN LINE AND WESTERN SUBURBS': 'Western Line & Western Suburbs',
    'CENTRAL LINE AND EASTERN SUBURBS': 'Central Line & Eastern Suburbs',
    'HARBOUR LINE AND EASTERN MUMBAI': 'Harbour Line & Eastern Mumbai',
    'SOUTH MUMBAI': 'South Mumbai',
    'CENTRAL PUNE': 'Central Pune',
    'WEST PUNE': 'West Pune',
    'EAST PUNE': 'East Pune',
    'NORTH PUNE': 'North Pune',
    'SOUTH PUNE': 'South Pune',
    'PIMPRI CHINCHWAD AND EXTENDED PUNE': 'Pimpri Chinchwad, Chakan & Talegaon Dabhade',
  };
  return Array.from(byZone.entries()).map(([zone, localities]) => ({
    zone,
    displayLabel: ZONE_LABELS[zone] || zone,
    localities,
  }));
}

export interface CitySection {
  heading: string;
  body: readonly string[];
  bullets?: readonly string[];
  table?: {
    headers: readonly string[];
    rows: readonly (readonly string[])[];
  };
}

export interface CityFaqItem {
  question: string;
  answer: string;
}

export interface CityLinkItem {
  label: string;
  path: string;
}

export interface CityConsultationPageDef {
  path: string;
  cityName: string;
  areaServed: string;
  title: string;
  metaDescription: string;
  h1: string;
  breadcrumbLabel: string;
  intro: string;
  published: boolean;
  sections: readonly CitySection[];
  faqs: readonly CityFaqItem[];
  links: readonly CityLinkItem[];
  clinicsSection?: boolean;
  localitiesHeading: string;
  localitiesIntro: string;
}

export const CITY_DISCLAIMER =
  'Information provided on this page is for general educational awareness and appointment guidance only. Ayurvedic consultations do not replace emergency or specialist medical care, and patients should not stop or alter prescribed medical treatment without consulting their treating physician.';

export const CITY_CONSULTATION_PAGES: readonly CityConsultationPageDef[] = [
  {
    path: '/online-consultation/mumbai',
    cityName: 'Mumbai',
    areaServed: 'Mumbai',
    title: 'Online Ayurvedic Consultation in Mumbai | Atmiya',
    metaDescription:
      'Consult Dr. Sahaj Shah or Dr. Pranita Shah online from Mumbai, or visit our Andheri West or Malad West clinics. Online first visit ₹1,000.',
    h1: 'Online Ayurvedic Consultation for Patients in Mumbai',
    breadcrumbLabel: 'Mumbai',
    intro:
      'Patients across Mumbai can book a private online video consultation with Dr. Sahaj S. Shah or Dr. Pranita S. Shah from home, or schedule an in-person appointment at our Andheri West (Amboli) or Malad West clinics.',
    published: false,
    sections: [
      {
        heading: 'Choosing Between an Online Video Visit and an In-Person Clinic Visit',
        body: [
          'If you live or work in Mumbai, you can select whichever format suits your schedule and clinical needs. Both options begin with listening to your health history and reviewing any modern laboratory or imaging reports you share.',
        ],
        table: {
          headers: ['Consultation Format', 'First Visit Fee', 'Follow-Up Fee', 'What Is Included'],
          rows: [
            [
              'Online Video Consultation',
              '₹1,000',
              '₹350',
              'Health history, symptom discussion, review of medical reports, Prakriti & Vikriti assessment, diet & lifestyle guidance',
            ],
            [
              'In-Person Clinic Visit (Andheri West / Malad West)',
              '₹1,500',
              '₹500',
              'Full history and report review plus Nadi Pariksha (pulse reading) and, where advised by the physician, Marma therapy',
            ],
          ],
        },
      },
      {
        heading: 'Our Two Mumbai Clinics (By Prior Appointment)',
        body: [
          'Prefer to meet your Ayurvedic doctor face to face? Atmiya Ayurveda sees patients by prior appointment at Andheri West (Amboli) and Malad West, Mumbai. Nadi Pariksha requires physical examination at the wrist and is available only during in-person Mumbai visits, never over video.',
          'To request an appointment or ask about timing, call +91 97691 13556, message WhatsApp on +91 97693 65699, or email contact@atmiyaayurveda.com.',
        ],
      },
      {
        heading: 'Booking & How to Prepare',
        body: [
          'Keep recent blood tests, imaging summaries, and a list of all current medicines or herbal supplements ready before your slot. Online appointments are confirmed by the clinic team once booked.',
        ],
      },
    ],
    clinicsSection: true,
    localitiesHeading: 'Mumbai Localities Served via Online Video Consultation',
    localitiesIntro:
      'Patients join online video consultations from across Mumbai’s Western, Central, Harbour, and South Mumbai neighbourhoods:',
    faqs: [
      {
        question: 'Can I choose between an online and an in-person consultation in Mumbai?',
        answer:
          'Yes. Mumbai patients can book either an online video consultation (₹1,000 first visit; ₹350 follow-up) or an in-person clinic visit in Andheri West or Malad West (₹1,500 first visit; ₹500 follow-up).',
      },
      {
        question: 'Which Mumbai clinics can I visit in person?',
        answer:
          'Atmiya Ayurveda sees patients by prior appointment at our clinics in Andheri West (Amboli) and Malad West, Mumbai.',
      },
      {
        question: 'Is Nadi Pariksha available in an online consultation from Mumbai?',
        answer:
          'No. Nadi Pariksha (Ayurvedic pulse reading) requires physical palpation at the wrist and is available only during in-person clinic appointments in Mumbai.',
      },
    ],
    links: [
      { label: 'Online Consultation Hub', path: '/online-consultation' },
      { label: 'Book Consultation', path: '/consultations' },
      { label: 'Andheri West Clinic', path: '/ayurvedic-clinic-andheri-west' },
      { label: 'Malad West Clinic', path: '/ayurvedic-clinic-malad-west' },
      { label: 'Nadi Pariksha Mumbai', path: '/nadi-pariksha-mumbai' },
      { label: 'Dr. Sahaj S. Shah', path: '/doctors/dr-sahaj-shah' },
      { label: 'Dr. Pranita S. Shah', path: '/doctors/dr-pranita-shah' },
      { label: 'Prepare for an Online Visit', path: '/guides/prepare-for-online-ayurvedic-visit' },
      { label: 'Online Consultation in Pune', path: '/online-consultation/pune' },
    ],
  },
  {
    path: '/online-consultation/pune',
    cityName: 'Pune',
    areaServed: 'Pune and Pimpri Chinchwad',
    title: 'Online Ayurvedic Consultation in Pune | Atmiya',
    metaDescription:
      'Book an online video Ayurvedic consultation from Pune or Pimpri Chinchwad with Dr. Sahaj Shah or Dr. Pranita Shah. First visit ₹1,000.',
    h1: 'Online Ayurvedic Consultation for Patients in Pune',
    breadcrumbLabel: 'Pune',
    intro:
      'For patients in Pune and Pimpri Chinchwad, Atmiya Ayurveda provides scheduled online video consultations with Dr. Sahaj S. Shah and Dr. Pranita S. Shah. Atmiya Ayurveda’s physical clinics are located in Mumbai (Andheri West and Malad West), with no physical clinic in Pune.',
    published: false,
    sections: [
      {
        heading: 'Preparing for a Video Visit from Pune',
        body: [
          'A video appointment (first visit ₹1,000) gives you dedicated one-on-one time with our Mumbai-based postgraduate Ayurvedic physicians without leaving home. Join from a quiet, well-lit space with a stable internet connection.',
        ],
        bullets: [
          'Keep recent laboratory reports, scans, or specialist summaries as clear PDFs or photos',
          'Write down every prescription medicine, vitamin, or herbal product you currently use',
          'Note your daily meal timings, sleep pattern, and when your main concern started',
        ],
      },
      {
        heading: 'Follow-Up Consultations by Video',
        body: [
          'Once your initial Prakriti and Vikriti evaluation and daily routine plan are underway, structured video follow-ups are ₹350. Follow-up sessions let your doctor review progress, answer questions, and adjust dietary or lifestyle guidance.',
        ],
      },
      {
        heading: 'Why Nadi Pariksha Requires Visiting Mumbai',
        body: [
          'Traditional Nadi Pariksha (pulse assessment) and hands-on Marma therapy require physical evaluation and cannot be performed over video. If you specifically want an in-person pulse assessment, you are welcome to book an appointment at our Andheri West or Malad West clinics in Mumbai (₹1,500 first visit).',
        ],
      },
    ],
    localitiesHeading: 'Pune, Pimpri Chinchwad & Nearby Areas Served Online',
    localitiesIntro:
      'Online video consultations are available across Central, West, East, North, and South Pune, as well as separately listed Pimpri Chinchwad, Chakan, and Talegaon Dabhade:',
    faqs: [
      {
        question: 'Is online Ayurvedic consultation available in Pune?',
        answer:
          'Yes. Patients across Pune can book an online video consultation with Dr. Sahaj S. Shah or Dr. Pranita S. Shah (₹1,000 first visit; ₹350 follow-up). Atmiya Ayurveda’s physical clinics are in Mumbai.',
      },
      {
        question: 'Can patients in Pimpri Chinchwad book an online Ayurvedic consultation?',
        answer:
          'Yes. Residents of Pimpri Chinchwad, Chakan, and Talegaon Dabhade can book scheduled video consultations directly through our online booking flow.',
      },
      {
        question: 'What should I keep ready for an online Ayurvedic consultation from Pune?',
        answer:
          'Have your recent blood tests or imaging reports, a complete list of current medications and supplements, and brief notes on your digestion, sleep, and daily routine ready before the call.',
      },
    ],
    links: [
      { label: 'Online Consultation Hub', path: '/online-consultation' },
      { label: 'Book Consultation', path: '/consultations' },
      { label: 'Dr. Sahaj S. Shah', path: '/doctors/dr-sahaj-shah' },
      { label: 'Dr. Pranita S. Shah', path: '/doctors/dr-pranita-shah' },
      { label: 'Prepare for an Online Visit', path: '/guides/prepare-for-online-ayurvedic-visit' },
      { label: 'Nadi Pariksha Mumbai', path: '/nadi-pariksha-mumbai' },
      { label: 'Online Consultation in Mumbai', path: '/online-consultation/mumbai' },
    ],
  },
];

export function normalizeCityPath(rawPath: string): string {
  return (rawPath || '/').split('?')[0].split('#')[0].replace(/\/+$/, '') || '/';
}

export function findCityConsultationPage(
  rawPath: string,
  options: { includeDrafts?: boolean } = {},
): CityConsultationPageDef | undefined {
  const path = normalizeCityPath(rawPath);
  const page = CITY_CONSULTATION_PAGES.find((c) => c.path === path);
  if (!page) return undefined;
  if (page.published || options.includeDrafts) return page;
  return undefined;
}
