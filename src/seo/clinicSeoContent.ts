import type { AeoFaqItem } from './aeoFaqs.ts';

export const CLINIC_PAGES = {
  andheri: {
    path: '/ayurvedic-clinic-andheri-west',
    locality: 'Andheri West (Amboli)',
    title: 'Ayurvedic Clinic in Andheri West (Amboli), Mumbai',
    intro: 'Atmiya Ayurveda welcomes patients by prior appointment in Andheri West (Amboli), Mumbai. During an in-person visit, Dr. Sahaj S. Shah or Dr. Pranita S. Shah listens to your history, reviews existing medical reports where relevant, and discusses a personalised Ayurvedic care plan.',
    description: 'Book personalised Ayurvedic consultations and Nadi Pariksha at Atmiya Ayurveda in Andheri West (Amboli), Mumbai. First visit ₹1,500; follow-up ₹500.',
    location: 'Andheri West (Amboli), Mumbai, Maharashtra, India',
    appointment: 'Visits are by scheduled appointment. Confirm directions and appointment time with our clinic before travelling.',
  },
  malad: {
    path: '/ayurvedic-clinic-malad-west',
    locality: 'Malad West',
    title: 'Ayurvedic Clinic in Malad West, Mumbai',
    intro: 'Patients in Malad West, Mumbai can book an in-person Ayurvedic consultation with Dr. Sahaj S. Shah or Dr. Pranita S. Shah at Atmiya Ayurveda. Our Malad West clinic welcomes patients by prior appointment; the exact street address is shared upon booking.',
    description: 'Book personalised Ayurvedic consultations and Nadi Pariksha with Dr. Sahaj Shah or Dr. Pranita Shah at Atmiya Ayurveda in Malad West, Mumbai, by appointment.',
    location: 'Malad West, Mumbai, Maharashtra, India (full street address shared upon booking)',
    appointment: 'Choose an available in-person appointment. The clinic team shares the full street address with you upon booking; confirm your visit before travelling.',
  },
} as const;

export type ClinicPageKey = keyof typeof CLINIC_PAGES;

export const CLINIC_SERVICES = [
  'In-person Ayurvedic consultation, including a health history and individual assessment.',
  'Nadi Pariksha (traditional pulse reading), alongside medical history and relevant reports.',
  'Personalised food, daily routine and herbal formulation guidance when appropriate.',
  'Follow-up consultations to review your care plan. Panchakarma is considered only after individual evaluation.',
] as const;

export const CLINIC_DOCTORS = [
  { name: 'Dr. Sahaj S. Shah', qualifications: 'B.A.M.S., M.S. Surgery (Ayurveda), Advanced Fellowship in Integrative Oncology', path: '/doctors/dr-sahaj-shah' },
  { name: 'Dr. Pranita S. Shah', qualifications: 'B.A.M.S., M.D. Kayachikitsa (Ayurvedic internal medicine)', path: '/doctors/dr-pranita-shah' },
] as const;

export function clinicFaqs(key: ClinicPageKey): AeoFaqItem[] {
  const clinic = CLINIC_PAGES[key];
  return [
    { question: `How do I book an Ayurvedic consultation in ${clinic.locality}?`, answer: 'Use our consultation booking page to choose an in-person visit and available slot, or contact the clinic team. Visits are by appointment.' },
    { question: `What are the consultation fees in ${clinic.locality}?`, answer: 'First-time in-person consultations are ₹1,500, including Nadi Pariksha. In-person follow-up consultations are ₹500. Online video consultations are ₹1,000 first visit and ₹350 follow-up.' },
    { question: `Where is Atmiya Ayurveda in ${clinic.locality}?`, answer: `${clinic.location}. ${clinic.appointment}` },
    { question: 'What should I bring to my first appointment?', answer: 'Bring relevant medical reports and a list of medicines or supplements you currently take. Do not stop or change prescribed treatment on your own.' },
    { question: 'Is Nadi Pariksha a substitute for medical tests?', answer: 'No. Traditional pulse reading complements the clinical history and medical reports. It does not replace necessary medical examinations or diagnostic tests.' },
  ];
}

export const NADI_INTRO = 'Nadi Pariksha (Ayurvedic pulse reading) is a classical method of clinical observation performed in person by gently palpating the radial pulse at the wrist. At Atmiya Ayurveda in Andheri West and Malad West, Mumbai, it is used alongside careful listening and modern medical reports.';
export const NADI_VISIT = 'Dr. Sahaj S. Shah trained in classical pulse reading, including study in the tradition of the late Dr. Pankaj Naram. During an in-person consultation, Nadi Pariksha helps inform an understanding of Vata, Pitta, and Kapha patterns, Prakriti, and Vikriti.';
export const NADI_LIMITS = 'Nadi Pariksha complements and does not replace conventional medical diagnosis, blood tests, or imaging. First-time in-person consultations including Nadi Pariksha are ₹1,500 (follow-ups ₹500).';
export const NADI_FAQS: AeoFaqItem[] = [
  { question: 'Does Nadi Pariksha replace blood tests or medical scans?', answer: 'No. At Atmiya Ayurveda, Nadi Pariksha is a traditional Ayurvedic clinical observation, never a substitute for necessary modern diagnostic testing, laboratory reports, or imaging.' },
  { question: 'Where can I book Nadi Pariksha in Mumbai?', answer: 'In-person Nadi Pariksha is available by prior appointment at Atmiya Ayurveda in Andheri West (Amboli) and Malad West, Mumbai, included within the ₹1,500 first-time in-person consultation.' },
  { question: 'Can Nadi Pariksha be performed online?', answer: 'No. Pulse reading requires physical assessment at the wrist. Online consultations are available, but do not include Nadi Pariksha.' },
];

// Clinic details already supplied through the public settings; never publish template placeholders.
export function publishedClinicDetail(value?: string | null): string | undefined {
  const clean = value?.trim();
  return clean && !/\[(?:ADD|VERIFY)/i.test(clean) ? clean : undefined;
}
