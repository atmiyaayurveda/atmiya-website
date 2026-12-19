import type { AboutUsConfig, PolicyPageKey, TermsConfig } from '../types.ts';

export const POLICY_PAGES_META: Array<{ key: PolicyPageKey; title: string; path: string }> = [
  { key: 'privacy', title: 'Privacy Policy', path: '/privacy-policy' },
  { key: 'terms', title: 'Terms and Conditions', path: '/terms' },
  { key: 'shipping', title: 'Shipping Policy', path: '/shipping-policy' },
  { key: 'refund', title: 'Return and Refund Policy', path: '/refund-policy' },
  { key: 'cancellation', title: 'Cancellation Policy', path: '/cancellation-policy' },
  { key: 'disclaimer', title: 'Medical Disclaimer', path: '/medical-disclaimer' },
];

export const DEFAULT_POLICIES_CONTENT: Record<PolicyPageKey, string> = {
  privacy:
    'Atmiya Ayurveda respects your privacy and handles personal details provided during order checkout, account registration, and consultation enquiries solely for fulfilling your requests and clinic communication.\n\nWe do not collect sensitive medical histories through unsecured public forms, and we never store payment card details on our servers. Online transactions are processed securely via Cashfree Payment Gateway.\n\nFor privacy questions or data removal requests, write to contact@atmiyaayurveda.com.',
  terms:
    'By accessing atmiyaayurveda.com, placing an order, or submitting a consultation enquiry, you agree to provide accurate contact and delivery information.\n\nProducts listing Price on Consultation or requiring practitioner guidance are subject to official clinic verification. Consultation enquiries are not confirmed appointments until accepted by the clinic team.',
  shipping:
    'Orders with verified INR pricing and confirmed payment or Cash on Delivery confirmation are carefully packed and dispatched from Mumbai.\n\nApplicable shipping charges and complimentary shipping thresholds are displayed transparently in your shopping bag and checkout summary prior to order placement.',
  refund:
    'Due to the hygiene and safety standards of Ayurvedic herbal formulations, opened or unsealed products cannot be returned once delivered unless received damaged, defective, or incorrect.\n\nTo report a damaged or incorrect shipment within 48 hours of delivery, contact contact@atmiyaayurveda.com or +91 9769113556 with your order reference.',
  cancellation:
    'Orders may be requested for cancellation prior to dispatch by contacting Atmiya Ayurveda on +91 97691 13556 or contact@atmiyaayurveda.com with your unique order reference.\n\nConsultation requests may be rescheduled or cancelled prior to confirmation with the clinic.',
  disclaimer:
    'Information provided on this website is for educational and general informational purposes. Ayurvedic recommendations should be personalised under the guidance of a qualified healthcare practitioner. Do not discontinue prescribed medical treatment without consulting your treating physician.\n\nNo content on this website constitutes a guarantee of cure, clinical outcome, or emergency medical care.',
};

export const DEFAULT_ABOUT_US_CONFIG: AboutUsConfig = {
  eyebrow: 'About Atmiya Ayurveda & Our Doctors',
  heroTitle: 'Rooted in Tradition,',
  heroTitleAccent: 'Powered by Precision.',
  heroSubtitle:
    'Atmiya Ayurveda is an Ayurvedic clinic in Mumbai, led by Dr. Sahaj Shah and Dr. Pranita Shah. We use classical Ayurvedic care together with modern medical reports when these are helpful. You can see us in person in Andheri West and Malad West, or online from across India and worldwide.',
  whoWeAreHeading: 'Who We Are',
  whoWeAreTitle: 'Atmiya Ayurveda',
  whoWeAreBody:
    'Dr. Sahaj Shah, B.A.M.S., M.S. Surgery (Ayurveda), and Dr. Pranita Shah, B.A.M.S., M.D. Kayachikitsa, lead Atmiya Ayurveda, an Ayurvedic clinic in Andheri West (Amboli) and Malad West, Mumbai. They have 15+ years of clinical experience and also offer online consultations, by appointment, across India and worldwide.\n\nAt Atmiya Ayurveda, we use classical Ayurvedic knowledge alongside modern reports, such as laboratory tests and imaging. The clinic is led by Dr. Sahaj Shah and Dr. Pranita Shah, and guided by our Guru-kripa (our teacher’s blessings). We try to understand what lies beneath the symptom, and to plan care you can follow over time.',
  consultationStepsHeading: 'How a Consultation Unfolds',
  consultationSteps: [
    {
      title: 'A careful assessment.',
      body: 'Your history, any medical reports you already have, and, in person, Nadi Pariksha (pulse reading), together with an understanding of your Prakriti (natural constitution) and Vikriti (the imbalance you have now).',
    },
    {
      title: 'A personalised plan.',
      body: 'Diet, herbal medicines and, where suitable, Marma therapy, chosen for you rather than as a fixed package.',
    },
    {
      title: 'Support for what has built up.',
      body: 'Simple practices at home and, only after a proper evaluation, further cleansing such as Panchakarma. In Ayurveda, Ama is the metabolic residue that can build up when digestion is weak.',
    },
    {
      title: 'Rebuilding strength.',
      body: 'Herbal support and, where advised, Marma therapy to help you regain strength.',
    },
    {
      title: 'Care that continues at home.',
      body: 'Diet, daily routine and follow-up, so the plan can change with you.',
    },
  ],
  uniqueHeading: 'Why We’re Unique',
  uniquePoints: [
    {
      title: 'Dual insight',
      body: 'We combine Nadi Pariksha (pulse reading), Marma therapy (gentle work on vital points) and herbal care with your laboratory reports, imaging and other modern findings.',
    },
    {
      title: 'Root-cause care',
      body: 'We look for what is driving the complaint, and we make a plan around you, rather than offering a short-term patch.',
    },
    {
      title: 'A five-point process',
      body: 'Herbal remedies, home remedies, lifestyle and diet guidance, Marma therapy, and yoga or Panchakarma (a classical cleansing programme), when this is appropriate after a proper evaluation.',
    },
  ],
  visionTitle: 'Vision',
  visionText:
    'To practise authentic Ayurveda in Mumbai and online, and to help people find steadier health in ordinary, modern life.',
  missionTitle: 'Mission',
  missionText:
    'To find what is out of balance, using Ayurvedic assessment and modern reports, and to give you a clear plan you can actually follow.',
  firstVisitHeading: 'Your First Consultation',
  firstVisitIntro:
    'Your visit begins with a proper conversation: how you have been, how your days go, and any reports you already have. We then use our five-point process, drawn from more than 15 years of clinical work, to understand what is out of balance and to agree the next steps with you.',
  whatToExpect: [
    'A plan made for you. Every person is different, and so is the care.',
    'A private, unhurried conversation, in which you are heard.',
    'In-person sessions may include Nadi Pariksha (pulse reading). Online video consultations are available from home and have a different scope.',
    'Clinics in Andheri West (Amboli) and Malad West, Mumbai, and online across India and worldwide, by prior appointment only.',
  ],
  fivePointHeading: 'Our Five-Point Process',
  fivePointIntro: 'We use five kinds of care, and we choose the mix that suits you.',
  fivePointSteps: [
    {
      title: '1. Herbal remedies',
      body: 'Classical and custom herbal formulations, chosen for your Prakriti (your natural constitution) and your present imbalance (Vikriti). They are part of a wider plan, not a substitute for emergency care. Please tell your doctor about any other medicines you take.',
    },
    {
      title: '2. Home remedies',
      body: 'Simple, everyday practices using ordinary kitchen ingredients, adjusted to your symptoms and constitution, so you can continue care gently at home.',
    },
    {
      title: '3. Lifestyle and diet guidance',
      body: 'What you eat, how you sleep and how you move through the day all matter. We suggest a daily routine (Dinacharya) and seasonal adjustments (Ritucharya), with a diet that respects your dosha (the Ayurvedic understanding of your governing qualities).',
    },
    {
      title: '4. Marma therapy',
      body: 'Gentle work on vital points on the body, classically described as 107 points. It may be used to ease discomfort and to sit alongside herbal and lifestyle care, when your doctor advises it.',
    },
    {
      title: '5. Yoga and Panchakarma',
      body: 'Therapeutic yoga and breathwork may be suggested for you. Panchakarma is a classical Ayurvedic cleansing programme. At Atmiya Ayurveda it is considered only after a proper evaluation, and only when your doctor thinks it is appropriate for you. It is one of five kinds of care used at the clinic, never a standard package.',
    },
  ],
  feesHeading: 'What Are the Consultation Fees?',
  feesNote:
    'Consultation fees at Atmiya Ayurveda are ₹1,500 for a first in-person visit in Mumbai (including Nadi Pariksha pulse reading) and ₹500 for an in-person follow-up; ₹1,000 for a first online video consultation and ₹350 for an online follow-up. Fees are confirmed when you book.',
  feeTiers: [
    'In-person clinic (first-time, with pulse reading): ₹1,500',
    'In-person clinic (follow-up): ₹500',
    'Online video (first-time consultation): ₹1,000',
    'Online video (follow-up): ₹350',
  ],
  whyChooseHeading: 'Why Choose Us?',
  whyChooseIntro:
    'People often come to us because they want a doctor who has time to listen. At Atmiya Ayurveda you will see Dr. Sahaj Shah or Dr. Pranita Shah, in Mumbai or by video. The plan is made for you, not taken off a standard list.',
  whyChoosePoints: [
    {
      title: 'Personal consultations, in person or by video.',
      body: 'Appointments are needed for both. You can visit us in Andheri West or Malad West, or consult online from across India and worldwide. Pulse reading is done in the clinic, not on a video call.',
    },
    {
      title: 'Root-cause care.',
      body: 'We take time to understand why you feel unwell. Herbs, food, daily routine and, where suitable, Marma therapy are then chosen to match that picture.',
    },
    {
      title: 'Classical Ayurveda, with modern reports.',
      body: 'We work with herbs, food, Marma and daily routines, and we also look at laboratory tests and imaging when you have them.',
    },
    {
      title: 'From Mumbai, also online.',
      body: 'In-person care is in Andheri West and Malad West. Video consultations are available, by appointment, for patients in India and overseas.',
    },
  ],
  sahajBio:
    'Dr. Sahaj has trained in pulse reading in a classical lineage, including study in the tradition of the late Dr. Pankaj Naram. He explains care in clear, practical terms. Consultations are offered in person in Mumbai and online, by appointment.\n\nHe completed his B.A.M.S. in 2012, and his M.S. in Surgery (Ayurveda) in 2016 at Yerala Medical Trust Ayurved College, Kharghar (Maharashtra University of Health Sciences), under the mentorship of Drs. Sanjeev R. Yadav, Shrikant V. Kashikar and Dnyaneshwar Chavhan. He has taught at SNKD Nalasopara Ayurveda Medical College (Mumbai) and the Global Institute of Ayurveda, Rajkot.\n\nIn clinic, he often sees people with digestive and gut complaints, stress and burnout, joint pain, and hormonal or lifestyle conditions. Nadi Pariksha and Marma are important parts of his in-person work. He has also spoken on corporate wellness. Where supportive, personalised care is discussed in the context of cancer, it is offered only alongside the patient’s existing medical team. This is not a claim of specialist cancer treatment.',
  pranitaBio:
    'Dr. Pranita is an Ayurvedic physician and co-founder, and Global Head of Consultations at Jeevan Sanjeevani Herbs Pvt. Ltd. (Mumbai).\n\nShe completed her B.A.M.S. at Yerala Medical Trust Ayurved College, Kharghar (2006–2011), and her M.D. in Kayachikitsa (Ayurvedic internal medicine). Patients often notice that she listens closely, and that her plans may bring together herbs, diet, lifestyle, Marma and, when it is appropriate, Panchakarma.',
};

export const DEFAULT_TERMS_CONFIG: TermsConfig = {
  eyebrow: 'Atmiya Ayurveda Policy',
  title: 'Terms and Conditions',
  lastUpdated: 'Updated 2026',
  sections: [
    {
      heading: '1. Acceptance of Terms',
      body: 'By accessing atmiyaayurveda.com, placing an order, or submitting a consultation request, you agree to provide accurate contact, billing, and delivery information and to use our services in compliance with applicable Indian laws.',
    },
    {
      heading: '2. Formulations & Clinic Verification',
      body: 'Products listing Price on Consultation or requiring practitioner guidance are subject to official clinic verification. Orders are confirmed only after payment verification (or clinic approval for Cash on Delivery).',
    },
    {
      heading: '3. Consultations & Appointments',
      body: 'Consultation enquiries and appointment bookings are confirmed only upon clinic acceptance and fee settlement where applicable. Pulse reading (Nadi Pariksha) is performed only during in-person Mumbai clinic visits and not over online video consultations.',
    },
    {
      heading: '4. Medical Disclaimer & Care Scope',
      body: 'Ayurvedic guidance, diet, lifestyle recommendations, and herbal formulations provided by Atmiya Ayurveda do not replace emergency medical care. Please inform your consulting doctor about all ongoing medications and pre-existing medical conditions.',
    },
    {
      heading: '5. Pricing, Coupons & Shipping',
      body: 'All product prices and consultation fees are listed in INR and are subject to updates without prior notice. Promotional coupons apply only according to their published scope, minimum subtotal, and single-use eligibility rules.',
    },
  ],
};
