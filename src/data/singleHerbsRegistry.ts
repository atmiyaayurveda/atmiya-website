export interface SingleHerbFaq {
  question: string;
  answer: string;
}

export interface SingleHerbEntry {
  slug: string;
  displayTitle: string;
  commonName: string;
  botanicalName: string;
  synonyms: string[];
  plantPart: string;
  form: string;
  extractQuantity: string;
  packSizeDisplay: string;
  speciesNote?: string;
  compliantShortSummary: string;
  compliantOverview: string;
  verbatimIngredients: string;
  extractFootnote: string;
  usageInstructions: string;
  storageInstructions: string;
  precautions: string;
  classicalTexts: string[];
  classicalContext: string;
  faqs: SingleHerbFaq[];
  seoTitle: string;
  seoDescription: string;
  relatedGuidePaths: string[];
}

export const SELLER_STATUTORY_DETAILS = {
  legalSellerName: 'Atmiya Ayurveda (Sole Proprietorship)',
  gstin: '27CIKPS9077D1ZN',
  countryOfOrigin: 'India',
  batchLabelNote: 'Printed on bottle',
  grievanceOfficer: 'Dr. Sahaj S. Shah',
  grievanceEmail: 'contact@atmiyaayurveda.com',
  grievancePhone: '+91 97693 65699',
  grievanceTimeline: 'Acknowledgement within 48 hours; resolution within 1 month.',
  shippingSummary:
    'Dispatched from Mumbai within 1–2 business days via Shiprocket; typical delivery across India in 3–7 business days. Online payment (UPI, cards, net banking) via Cashfree and Cash on Delivery (COD) available.',
  returnsSummary:
    '5-day sealed-bottle refund policy from delivery for unopened items; 48-hour reporting window with unboxing photos for damaged, defective, or incorrect shipments.',
  consultationSummary:
    'Online video consultations: ₹1,000 (first visit) / ₹350 (follow-up). In-person Mumbai clinics (Andheri West & Malad West): ₹1,500 (first visit with Nadi Pariksha) / ₹500 (follow-up).',
  classicalDisclaimer:
    'Classical textual context only; not a claim to diagnose, treat, cure or prevent any disease.',
  medicalDisclaimer:
    'Do not discontinue prescribed medical treatment without consulting your physician.',
};

export const REVIEWED_BY_PHYSICIANS = [
  {
    name: 'Dr. Sahaj S. Shah',
    qualifications: 'B.A.M.S., M.S. Surgery (Ayurveda), Advanced Fellowship in Integrative Oncology',
    path: '/doctors/dr-sahaj-shah',
  },
  {
    name: 'Dr. Pranita S. Shah',
    qualifications: 'B.A.M.S., M.D. Medicine (Ayurveda / Kayachikitsa)',
    path: '/doctors/dr-pranita-shah',
  },
];

export const LAST_CLINICAL_REVIEW_DATE = '30 December 2026';

export const SINGLE_HERBS_REGISTRY: Record<string, SingleHerbEntry> = {
  'safed-musli-ghan-tablet': {
    slug: 'safed-musli-ghan-tablet',
    displayTitle: 'Safed Musli Ghan Tablets',
    commonName: 'Safed Musli (Shweta Musali)',
    botanicalName: 'Asparagus adscendens',
    synonyms: ['Shweta Musali', 'Safed Musali'],
    plantPart: 'Root (Rt.)',
    form: 'Ghan Vati (Concentrated Aqueous Extract Tablet)',
    extractQuantity: '250 mg per tablet',
    packSizeDisplay: '60 Tablets',
    speciesNote:
      'Prepared from Asparagus adscendens (Shweta Musali) root extract as declared on the product label — not Chlorophytum borivilianum.',
    compliantShortSummary:
      '60 ghan tablets, each containing 250 mg Asparagus adscendens (Shweta Musali) root extract.',
    compliantOverview:
      'Atmiya Ayurveda Safed Musli Ghan Tablets are single-herb concentrated extract tablets prepared from the dried root of Asparagus adscendens (250 mg per tablet). Each bottle contains 60 tablets for adults following an Ayurvedic physician’s routine or general botanical supplementation.',
    verbatimIngredients:
      'Each tablet contains: Safed Musli ghan (Asparagus adscendens Rt. extract) 250 mg#, Excipients Q.S.',
    extractFootnote:
      '# Extract ratio / dry-herb equivalence for this batch is pending final pack-label verification.',
    usageInstructions:
      'Take 1 tablet twice daily after meals with lukewarm water or milk, or as directed by a qualified Ayurvedic physician.',
    storageInstructions:
      'Store in a cool, dry place away from direct sunlight. Keep the bottle tightly closed and out of reach of children.',
    precautions:
      'Consult a qualified Ayurvedic physician before use if you are pregnant, nursing, under 18 years of age, or have chronic digestive or hormone-sensitive conditions. Do not exceed the recommended daily serving. Do not discontinue prescribed medical treatment without consulting your physician.',
    classicalTexts: ['Ayurvedic Pharmacopoeia of India (API)', 'Bhavaprakasha Nighantu'],
    classicalContext:
      'In classical Ayurvedic Materia Medica (Nighantu texts), Shweta Musali (Asparagus adscendens) root is traditionally described under Balya and Brimhana dravyas with Madhura rasa, Guru–Snigdha guna, and Sheeta virya.',
    faqs: [
      {
        question: 'Which botanical species is used in Atmiya Safed Musli Ghan Tablets?',
        answer:
          'This formulation is prepared from Asparagus adscendens (Shweta Musali) root extract as declared on the bottle label, rather than Chlorophytum borivilianum.',
      },
      {
        question: 'How is a Ghan tablet different from raw Safed Musli churna (powder)?',
        answer:
          'Ghan vati is made by concentrating an aqueous decoction (kwatha) of the root into a dense extract and pressing it into tablets, offering measured 250 mg servings without loose powder preparation.',
      },
      {
        question: 'How many tablets are in one bottle?',
        answer: 'Each bottle contains 60 tablets, each with 250 mg of Asparagus adscendens root extract.',
      },
      {
        question: 'Who should consult a doctor before taking Safed Musli tablets?',
        answer:
          'Individuals who are pregnant, nursing, under 18, or managing ongoing medical conditions or prescription regimens should consult a qualified physician first.',
      },
      {
        question: 'What is the shipping and return policy?',
        answer:
          'Orders dispatch from Mumbai within 1–2 business days via Shiprocket (delivery typically 3–7 business days across India). Unopened, sealed bottles are eligible under our 5-day return policy; damaged or incorrect shipments must be reported within 48 hours of delivery.',
      },
    ],
    seoTitle: 'Safed Musli Ghan Tablets (Asparagus adscendens) – 60 Tablets | Atmiya Ayurveda',
    seoDescription:
      'Buy Safed Musli Ghan Tablets (60 tablets) with 250 mg Asparagus adscendens (Shweta Musali) root extract per tablet. Check price, label details and precautions.',
    relatedGuidePaths: [
      '/guides/ghan-vati-and-churna',
      '/blogs/ayurvedic-medicine-storage-and-expiry',
      '/faqs',
    ],
  },

  ashwagandha: {
    slug: 'ashwagandha',
    displayTitle: 'Ashwagandha Ghan Tablets',
    commonName: 'Ashwagandha',
    botanicalName: 'Withania somnifera',
    synonyms: ['Indian Ginseng (colloquial)', 'Hayagandha'],
    plantPart: 'Root (Rt.)',
    form: 'Ghan Vati (Concentrated Aqueous Extract Tablet)',
    extractQuantity: '250 mg per tablet',
    packSizeDisplay: '60 Tablets',
    compliantShortSummary:
      '60 ghan tablets, each containing 250 mg Withania somnifera root extract.',
    compliantOverview:
      'Atmiya Ayurveda Ashwagandha Ghan Tablets are single-herb tablets prepared from Withania somnifera root extract (250 mg per tablet). Supplied in a 60-tablet bottle for traditional Ayurvedic daily routines.',
    verbatimIngredients:
      'Each tablet contains: Ashwagandha ghan (Withania somnifera Rt. extract) 250 mg#, Excipients Q.S.',
    extractFootnote:
      '# Extract ratio / dry-herb equivalence for this batch is pending final pack-label verification.',
    usageInstructions:
      'Take 1 tablet twice daily after meals with lukewarm water or milk, or as directed by a qualified Ayurvedic physician.',
    storageInstructions:
      'Store in a cool, dry place away from direct sunlight. Keep the container tightly closed and out of reach of children.',
    precautions:
      'Consult a physician before use if you have thyroid disorders, autoimmune conditions, liver concerns, or take sedatives, thyroid medication, or immunosuppressants. Avoid during pregnancy and consult a physician if nursing. Discontinue and seek medical care if unusual fatigue or yellowing of eyes/skin occurs. Do not discontinue prescribed medical treatment without consulting your physician.',
    classicalTexts: ['Ayurvedic Pharmacopoeia of India (API)', 'Bhavaprakasha Nighantu'],
    classicalContext:
      'In classical Ayurvedic texts such as the Bhavaprakasha Nighantu and API, Ashwagandha (Withania somnifera) root is traditionally classified under Balya and Rasayana herbs with Tikta–Kashaya–Madhura rasa and Ushna virya.',
    faqs: [
      {
        question: 'What part of the Ashwagandha plant is used?',
        answer: 'Each tablet contains 250 mg of concentrated Withania somnifera root (Rt.) extract.',
      },
      {
        question: 'How many tablets are included in one pack?',
        answer: 'Each bottle contains 60 tablets.',
      },
      {
        question: 'Can Ashwagandha be taken alongside thyroid or sedative medications?',
        answer:
          'Withania somnifera may interact with thyroid hormones, sedatives, and immunosuppressants. Consult your treating physician before combining it with prescribed medicines.',
      },
      {
        question: 'How is Ghan tablet different from Ashwagandha powder?',
        answer:
          'Ghan tablets are pressed from a concentrated aqueous extract rather than raw root powder, providing a fixed 250 mg dose per tablet.',
      },
    ],
    seoTitle: 'Ashwagandha Ghan Tablets (Withania somnifera) – 60 Tablets | Atmiya Ayurveda',
    seoDescription:
      'Buy Atmiya Ayurveda Ashwagandha Ghan Tablets (60 tablets) with 250 mg Withania somnifera root extract. View price, ingredients, usage and precautions.',
    relatedGuidePaths: [
      '/guides/ghan-vati-and-churna',
      '/blogs/ashwagandha-side-effects-and-precautions',
      '/blogs/ayurvedic-medicine-storage-and-expiry',
    ],
  },

  brahmi: {
    slug: 'brahmi',
    displayTitle: 'Brahmi (Bacopa monnieri) Ghan Tablets',
    commonName: 'Brahmi',
    botanicalName: 'Bacopa monnieri',
    synonyms: ['Jalabrahmi', 'Neer Brahmi'],
    plantPart: 'Whole Plant (Wh. Pt.)',
    form: 'Ghan Vati (Concentrated Aqueous Extract Tablet)',
    extractQuantity: '250 mg per tablet',
    packSizeDisplay: '60 Tablets',
    speciesNote:
      'Prepared from Bacopa monnieri whole-plant extract (Brahmi) as declared on the product label — distinct from Gotu Kola (Centella asiatica / Mandukaparni).',
    compliantShortSummary:
      '60 ghan tablets, each containing 250 mg Bacopa monnieri whole-plant extract.',
    compliantOverview:
      'Atmiya Ayurveda Brahmi Ghan Tablets provide 250 mg of Bacopa monnieri whole-plant concentrated extract per tablet in a 60-tablet bottle, prepared according to classical ghan vati principles.',
    verbatimIngredients:
      'Each tablet contains: Brahmi ghan (Bacopa monnieri Wh. Pt. extract) 250 mg#, Excipients Q.S.',
    extractFootnote:
      '# Extract ratio / dry-herb equivalence for this batch is pending final pack-label verification.',
    usageInstructions:
      'Take 1 tablet twice daily after meals with lukewarm water, or as directed by a qualified Ayurvedic physician.',
    storageInstructions:
      'Store in a cool, dry place away from direct sunlight. Keep tightly capped and out of reach of children.',
    precautions:
      'Consult a physician before use if you are pregnant, nursing, or taking sedatives, thyroid medication, or cholinergic/anticholinergic medicines. Do not discontinue prescribed medical treatment without consulting your physician.',
    classicalTexts: ['Ayurvedic Pharmacopoeia of India (API)', 'Bhavaprakasha Nighantu'],
    classicalContext:
      'In classical Ayurvedic literature, Brahmi (Bacopa monnieri) is described under Medhya Rasayana herbs with Tikta–Kashaya rasa, Laghu guna, and Sheeta virya.',
    faqs: [
      {
        question: 'Is this Bacopa monnieri or Gotu Kola (Mandukaparni)?',
        answer:
          'This product contains Bacopa monnieri whole-plant extract (250 mg per tablet), distinct from Centella asiatica (Mandukaparni / Gotu Kola).',
      },
      {
        question: 'How many tablets are in each bottle?',
        answer: 'Each bottle contains 60 tablets.',
      },
      {
        question: 'Who should speak with a physician before use?',
        answer:
          'People who are pregnant, nursing, or taking thyroid, sedative, or neurological medicines should consult a doctor first.',
      },
    ],
    seoTitle: 'Brahmi (Bacopa monnieri) Ghan Tablets – 60 Tablets | Atmiya Ayurveda',
    seoDescription:
      'Buy Atmiya Ayurveda Brahmi Ghan Tablets (60 tablets), each with 250 mg Bacopa monnieri whole-plant extract. Check price, label details and precautions.',
    relatedGuidePaths: [
      '/guides/ghan-vati-and-churna',
      '/blogs/brahmi-bacopa-and-gotu-kola',
      '/blogs/ayurvedic-medicine-storage-and-expiry',
    ],
  },

  giloy: {
    slug: 'giloy',
    displayTitle: 'Giloy (Guduchi) Ghan Tablets',
    commonName: 'Giloy (Guduchi)',
    botanicalName: 'Tinospora cordifolia',
    synonyms: ['Guduchi', 'Amrita'],
    plantPart: 'Stem (St.)',
    form: 'Ghan Vati (Concentrated Aqueous Extract Tablet)',
    extractQuantity: '250 mg per tablet',
    packSizeDisplay: '60 Tablets',
    speciesNote:
      'Prepared from authenticated Tinospora cordifolia stem extract as declared on the label — not look-alike species such as Tinospora crispa.',
    compliantShortSummary:
      '60 ghan tablets, each containing 250 mg Tinospora cordifolia (Guduchi) stem extract.',
    compliantOverview:
      'Atmiya Ayurveda Giloy (Guduchi) Ghan Tablets are single-herb concentrated stem extract tablets of Tinospora cordifolia (250 mg per tablet), supplied in a 60-tablet bottle.',
    verbatimIngredients:
      'Each tablet contains: Giloy / Guduchi ghan (Tinospora cordifolia St. extract) 250 mg#, Excipients Q.S.',
    extractFootnote:
      '# Extract ratio / dry-herb equivalence for this batch is pending final pack-label verification.',
    usageInstructions:
      'Take 1 tablet twice daily after meals with lukewarm water, or as directed by a qualified Ayurvedic physician.',
    storageInstructions:
      'Store in a cool, dry place away from direct sunlight. Keep tightly capped and out of reach of children.',
    precautions:
      'Consult a qualified physician before use if you have a history of autoimmune conditions, liver disease, or take immunosuppressants or blood-sugar-lowering medicines, or if pregnant or nursing. Discontinue immediately and consult a doctor if you notice dark urine, jaundice, or unexplained fatigue. Do not discontinue prescribed medical treatment without consulting your physician.',
    classicalTexts: ['Ayurvedic Pharmacopoeia of India (API)', 'Bhavaprakasha Nighantu'],
    classicalContext:
      'In classical Ayurvedic texts, Guduchi (Tinospora cordifolia) stem is traditionally described under Rasayana and Tridoshaghna herbs with Tikta–Kashaya rasa, Madhura vipaka, and Ushna virya.',
    faqs: [
      {
        question: 'Which part of Giloy is used in this tablet?',
        answer: 'Each tablet contains 250 mg of Tinospora cordifolia stem (St.) aqueous extract.',
      },
      {
        question: 'Why does species authentication matter for Giloy?',
        answer:
          'Ministry of AYUSH advisories note that authenticated Tinospora cordifolia is distinct from look-alike species such as Tinospora crispa. Atmiya uses authenticated Tinospora cordifolia stem extract.',
      },
      {
        question: 'Who should exercise caution with Giloy?',
        answer:
          'Individuals with autoimmune conditions, a history of liver issues, or those on immunosuppressant or blood-glucose-lowering medication should consult a physician before use.',
      },
    ],
    seoTitle: 'Giloy (Guduchi) Ghan Tablets – Tinospora cordifolia 60 Tablets | Atmiya Ayurveda',
    seoDescription:
      'Buy 60 Giloy (Guduchi) Ghan Tablets from Atmiya Ayurveda with 250 mg Tinospora cordifolia stem extract per tablet. View price, usage and safety notes.',
    relatedGuidePaths: [
      '/guides/ghan-vati-and-churna',
      '/blogs/giloy-side-effects-and-precautions',
      '/blogs/ayurvedic-medicine-storage-and-expiry',
    ],
  },

  gudmar: {
    slug: 'gudmar',
    displayTitle: 'Gudmar (Gurmar) Ghan Tablets',
    commonName: 'Gudmar (Gurmar)',
    botanicalName: 'Gymnema sylvestre',
    synonyms: ['Gurmar', 'Meshashringi', 'Madhunashini (classical synonym)'],
    plantPart: 'Leaf (Lf.)',
    form: 'Ghan Vati (Concentrated Aqueous Extract Tablet)',
    extractQuantity: '250 mg per tablet',
    packSizeDisplay: '60 Tablets',
    compliantShortSummary:
      '60 ghan tablets, each containing 250 mg Gymnema sylvestre leaf extract.',
    compliantOverview:
      'Atmiya Ayurveda Gudmar (Gurmar) Ghan Tablets contain 250 mg of Gymnema sylvestre leaf extract per tablet in a 60-tablet pack, intended for use alongside physician-guided Ayurvedic routines.',
    verbatimIngredients:
      'Each tablet contains: Gudmar ghan (Gymnema sylvestre Lf. extract) 250 mg#, Excipients Q.S.',
    extractFootnote:
      '# Extract ratio / dry-herb equivalence for this batch is pending final pack-label verification.',
    usageInstructions:
      'Take 1 tablet twice daily after meals with lukewarm water, or as directed by a qualified Ayurvedic physician.',
    storageInstructions:
      'Store in a cool, dry place away from direct sunlight. Keep tightly closed and out of reach of children.',
    precautions:
      'If you take insulin or oral blood-glucose-lowering medicines, consult your physician and monitor levels closely before and during use. Avoid during pregnancy, nursing, or within 2 weeks before scheduled surgery. Do not discontinue prescribed medical treatment without consulting your physician.',
    classicalTexts: ['Ayurvedic Pharmacopoeia of India (API)', 'Bhavaprakasha Nighantu'],
    classicalContext:
      'In classical Ayurvedic Materia Medica, Meshashringi (Gymnema sylvestre) leaf is traditionally described with Kashaya–Tikta rasa, Laghu–Ruksha guna, and Ushna virya.',
    faqs: [
      {
        question: 'What is in Gudmar Ghan Tablets?',
        answer: 'Each tablet contains 250 mg of Gymnema sylvestre leaf (Lf.) extract in a 60-tablet bottle.',
      },
      {
        question: 'Can I take Gudmar if I am already on prescribed medication?',
        answer:
          'Consult your treating doctor first, especially if you take insulin or oral glucose-lowering medicines, and never stop prescribed treatment on your own.',
      },
      {
        question: 'How many tablets are in one bottle?',
        answer: '60 tablets per bottle.',
      },
    ],
    seoTitle: 'Gudmar (Gurmar) Ghan Tablets – Gymnema sylvestre 60 Tablets | Atmiya Ayurveda',
    seoDescription:
      'Buy 60 Gudmar (Gurmar) Ghan Tablets with 250 mg Gymnema sylvestre leaf extract per tablet. View price, label details and physician precautions at Atmiya Ayurveda.',
    relatedGuidePaths: [
      '/guides/ghan-vati-and-churna',
      '/blogs/ayurvedic-medicine-storage-and-expiry',
      '/faqs',
    ],
  },

  neem: {
    slug: 'neem',
    displayTitle: 'Neem Ghan Tablets',
    commonName: 'Neem (Nimba)',
    botanicalName: 'Azadirachta indica',
    synonyms: ['Nimba', 'Arishta (classical synonym)'],
    plantPart: 'Leaf (Lf.)',
    form: 'Ghan Vati (Concentrated Aqueous Extract Tablet)',
    extractQuantity: '250 mg per tablet',
    packSizeDisplay: '60 Tablets',
    compliantShortSummary:
      '60 ghan tablets, each containing 250 mg Azadirachta indica (Nimba) leaf extract.',
    compliantOverview:
      'Atmiya Ayurveda Neem Ghan Tablets provide 250 mg of concentrated Azadirachta indica leaf extract per tablet in a convenient 60-tablet bottle.',
    verbatimIngredients:
      'Each tablet contains: Neem ghan (Azadirachta indica Lf. extract) 250 mg#, Excipients Q.S.',
    extractFootnote:
      '# Extract ratio / dry-herb equivalence for this batch is pending final pack-label verification.',
    usageInstructions:
      'Take 1 tablet twice daily after meals with lukewarm water, or as directed by a qualified Ayurvedic physician.',
    storageInstructions:
      'Store in a cool, dry place away from direct sunlight. Keep tightly closed and out of reach of children.',
    precautions:
      'Avoid during pregnancy, when trying to conceive, or while nursing; not intended for children. Consult a physician before use if you take blood-sugar-lowering medicines or have liver or kidney concerns. Do not discontinue prescribed medical treatment without consulting your physician.',
    classicalTexts: ['Ayurvedic Pharmacopoeia of India (API)', 'Bhavaprakasha Nighantu'],
    classicalContext:
      'In classical Ayurvedic texts, Nimba (Azadirachta indica) leaf is traditionally described with Tikta–Kashaya rasa, Laghu–Ruksha guna, and Sheeta virya.',
    faqs: [
      {
        question: 'Which part of Neem is used in these tablets?',
        answer: 'Each tablet contains 250 mg of Azadirachta indica leaf (Lf.) extract.',
      },
      {
        question: 'Who should avoid Neem Ghan Tablets?',
        answer:
          'Avoid if pregnant, trying to conceive, or nursing, and keep out of reach of children. Consult a doctor if you take regular prescription medicines.',
      },
      {
        question: 'What is the pack size?',
        answer: '60 tablets per bottle.',
      },
    ],
    seoTitle: 'Neem Ghan Tablets (Azadirachta indica) – 60 Tablets | Atmiya Ayurveda',
    seoDescription:
      'Buy 60 Neem Ghan Tablets from Atmiya Ayurveda with 250 mg Azadirachta indica leaf extract per tablet. Check price, label details and precautions.',
    relatedGuidePaths: [
      '/guides/ghan-vati-and-churna',
      '/blogs/ayurvedic-medicine-storage-and-expiry',
      '/faqs',
    ],
  },

  'shatavari-ghan-tablet': {
    slug: 'shatavari-ghan-tablet',
    displayTitle: 'Shatavari Ghan Tablets',
    commonName: 'Shatavari',
    botanicalName: 'Asparagus racemosus',
    synonyms: ['Shatamuli', 'Abhiru'],
    plantPart: 'Root (Rt.)',
    form: 'Ghan Vati (Concentrated Aqueous Extract Tablet)',
    extractQuantity: '250 mg per tablet',
    packSizeDisplay: '60 Tablets',
    compliantShortSummary:
      '60 ghan tablets, each containing 250 mg Asparagus racemosus root extract.',
    compliantOverview:
      'Atmiya Ayurveda Shatavari Ghan Tablets are single-herb tablets made from Asparagus racemosus root extract (250 mg per tablet), supplied in a 60-tablet bottle.',
    verbatimIngredients:
      'Each tablet contains: Shatavari ghan (Asparagus racemosus Rt. extract) 250 mg#, Excipients Q.S.',
    extractFootnote:
      '# Extract ratio / dry-herb equivalence for this batch is pending final pack-label verification.',
    usageInstructions:
      'Take 1 tablet twice daily after meals with lukewarm water or milk, or as directed by a qualified Ayurvedic physician.',
    storageInstructions:
      'Store in a cool, dry place away from direct sunlight. Keep tightly capped and out of reach of children.',
    precautions:
      'Consult a qualified Ayurvedic physician before use if you are pregnant, nursing, have oestrogen-sensitive conditions, kidney disorders, or known sensitivity to the Asparagus plant family. Do not discontinue prescribed medical treatment without consulting your physician.',
    classicalTexts: ['Ayurvedic Pharmacopoeia of India (API)', 'Bhavaprakasha Nighantu'],
    classicalContext:
      'In classical Ayurvedic Materia Medica, Shatavari (Asparagus racemosus) root is traditionally described under Balya and Rasayana herbs with Madhura–Tikta rasa, Guru–Snigdha guna, and Sheeta virya.',
    faqs: [
      {
        question: 'What is the composition of Shatavari Ghan Tablets?',
        answer: 'Each tablet contains 250 mg of Asparagus racemosus root (Rt.) extract. Each bottle has 60 tablets.',
      },
      {
        question: 'Can Shatavari be taken during pregnancy or nursing?',
        answer:
          'Consult a qualified Ayurvedic physician before taking Shatavari during pregnancy, nursing, or if you have hormone-sensitive conditions.',
      },
    ],
    seoTitle: 'Shatavari Ghan Tablets (Asparagus racemosus) – 60 Tablets | Atmiya Ayurveda',
    seoDescription:
      'Buy 60 Shatavari Ghan Tablets from Atmiya Ayurveda, each with 250 mg Asparagus racemosus root extract. View price, ingredients and usage notes.',
    relatedGuidePaths: [
      '/guides/ghan-vati-and-churna',
      '/blogs/shatavari-side-effects-and-precautions',
      '/blogs/ayurvedic-medicine-storage-and-expiry',
    ],
  },

  'shrigru-ghan-tablet': {
    slug: 'shrigru-ghan-tablet',
    displayTitle: 'Moringa (Shigru) Ghan Tablets',
    commonName: 'Moringa (Shigru)',
    botanicalName: 'Moringa oleifera',
    synonyms: ['Shigru', 'Shrigru', 'Sigru', 'Sahjan'],
    plantPart: 'Leaf (Lf.)',
    form: 'Ghan Vati (Concentrated Aqueous Extract Tablet)',
    extractQuantity: '250 mg per tablet',
    packSizeDisplay: '60 Tablets',
    speciesNote:
      'Prepared from Moringa oleifera leaf extract (labelled Shigru / Shrigru / Sigru) — leaf only, not root or bark.',
    compliantShortSummary:
      '60 ghan tablets, each containing 250 mg Moringa oleifera (Shigru) leaf extract.',
    compliantOverview:
      'Atmiya Ayurveda Moringa (Shigru) Ghan Tablets contain 250 mg of concentrated Moringa oleifera leaf extract per tablet in a 60-tablet bottle.',
    verbatimIngredients:
      'Each tablet contains: Shigru / Sigru ghan (Moringa oleifera Lf. extract) 250 mg#, Excipients Q.S.',
    extractFootnote:
      '# Extract ratio / dry-herb equivalence for this batch is pending final pack-label verification.',
    usageInstructions:
      'Take 1 tablet twice daily after meals with lukewarm water, or as directed by a qualified Ayurvedic physician.',
    storageInstructions:
      'Store in a cool, dry place away from direct sunlight. Keep tightly closed and out of reach of children.',
    precautions:
      'Consult a physician before use if you are pregnant, nursing, or taking thyroid, blood-pressure, or blood-sugar-lowering medicines. Do not discontinue prescribed medical treatment without consulting your physician.',
    classicalTexts: ['Ayurvedic Pharmacopoeia of India (API)', 'Bhavaprakasha Nighantu'],
    classicalContext:
      'In classical Ayurvedic texts, Shigru (Moringa oleifera) is traditionally described with Katu–Tikta rasa, Laghu–Ruksha–Tikshna guna, and Ushna virya.',
    faqs: [
      {
        question: 'Are Shrigru, Shigru, Sigru, and Moringa the same herb?',
        answer:
          'Yes — Shigru (often spelled Shrigru or Sigru on labels) is the classical Ayurvedic name for Moringa oleifera. This product uses 250 mg Moringa oleifera leaf extract per tablet.',
      },
      {
        question: 'How many tablets are in a bottle?',
        answer: 'Each bottle contains 60 tablets.',
      },
    ],
    seoTitle: 'Moringa (Shigru) Ghan Tablets – Moringa oleifera 60 Tablets | Atmiya Ayurveda',
    seoDescription:
      'Buy 60 Moringa (Shigru) Ghan Tablets containing 250 mg Moringa oleifera leaf extract per tablet. Check price, label details and precautions.',
    relatedGuidePaths: [
      '/guides/ghan-vati-and-churna',
      '/blogs/ayurvedic-medicine-storage-and-expiry',
      '/faqs',
    ],
  },

  'tulsi-ghan-tablet': {
    slug: 'tulsi-ghan-tablet',
    displayTitle: 'Tulsi Ghan Tablets',
    commonName: 'Tulsi (Holy Basil)',
    botanicalName: 'Ocimum tenuiflorum (syn. Ocimum sanctum)',
    synonyms: ['Ocimum sanctum', 'Surasa', 'Holy Basil'],
    plantPart: 'Leaf (Lf.)',
    form: 'Ghan Vati (Concentrated Aqueous Extract Tablet)',
    extractQuantity: '250 mg per tablet',
    packSizeDisplay: '60 Tablets',
    speciesNote:
      'Botanically Ocimum tenuiflorum (synonym Ocimum sanctum), prepared from leaf extract as declared on the product label.',
    compliantShortSummary:
      '60 ghan tablets, each containing 250 mg Ocimum tenuiflorum (Tulsi) leaf extract.',
    compliantOverview:
      'Atmiya Ayurveda Tulsi Ghan Tablets provide 250 mg of Ocimum tenuiflorum (syn. Ocimum sanctum) leaf extract per tablet in a 60-tablet pack.',
    verbatimIngredients:
      'Each tablet contains: Tulsi ghan (Ocimum tenuiflorum / O. sanctum Lf. extract) 250 mg#, Excipients Q.S.',
    extractFootnote:
      '# Extract ratio / dry-herb equivalence for this batch is pending final pack-label verification.',
    usageInstructions:
      'Take 1 tablet twice daily after meals with lukewarm water, or as directed by a qualified Ayurvedic physician.',
    storageInstructions:
      'Store in a cool, dry place away from direct sunlight. Keep tightly closed and out of reach of children.',
    precautions:
      'Consult a physician before use if you are pregnant, trying to conceive, nursing, taking blood-thinning or blood-sugar-lowering medicines, or scheduled for surgery within 2 weeks. Do not discontinue prescribed medical treatment without consulting your physician.',
    classicalTexts: ['Ayurvedic Pharmacopoeia of India (API)', 'Bhavaprakasha Nighantu'],
    classicalContext:
      'In classical Ayurvedic Materia Medica, Tulsi / Surasa (Ocimum tenuiflorum) leaf is traditionally described with Katu–Tikta rasa, Laghu–Ruksha guna, and Ushna virya.',
    faqs: [
      {
        question: 'Why do labels list Ocimum sanctum or Ocimum tenuiflorum?',
        answer:
          'Ocimum tenuiflorum is the accepted modern botanical name for Ocimum sanctum (Tulsi). Both refer to the same plant.',
      },
      {
        question: 'How many tablets are in one bottle?',
        answer: 'Each bottle contains 60 tablets, each containing 250 mg Tulsi leaf extract.',
      },
    ],
    seoTitle: 'Tulsi Ghan Tablets (Ocimum tenuiflorum) – 60 Tablets | Atmiya Ayurveda',
    seoDescription:
      'Buy 60 Tulsi Ghan Tablets from Atmiya Ayurveda with 250 mg Ocimum tenuiflorum (O. sanctum) leaf extract per tablet. Check price, usage and precautions.',
    relatedGuidePaths: [
      '/guides/ghan-vati-and-churna',
      '/blogs/ayurvedic-medicine-storage-and-expiry',
      '/faqs',
    ],
  },
};

export function getSingleHerbEntry(slug: string): SingleHerbEntry | null {
  return SINGLE_HERBS_REGISTRY[slug] || null;
}
