export type KnowledgeCategory = 'hub' | 'symptom' | 'condition' | 'glossary' | 'knowledge';
export interface KnowledgePage {
  path: string;
  category: KnowledgeCategory;
  title: string;
  description: string;
  intro: string;
  sections: ReadonlyArray<{ heading: string; body: readonly string[] }>;
  links: ReadonlyArray<{ label: string; path: string }>;
  sources: ReadonlyArray<{ label: string; url: string }>;
}
export const KNOWLEDGE_REVIEWERS = {
  'doc-sahaj': { name: 'Dr. Sahaj S. Shah', path: '/doctors/dr-sahaj-shah' },
  'doc-pranita': { name: 'Dr. Pranita S. Shah', path: '/doctors/dr-pranita-shah' },
} as const;
export type KnowledgeReview = {
  reviewerId: keyof typeof KNOWLEDGE_REVIEWERS;
  coReviewerIds?: readonly (keyof typeof KNOWLEDGE_REVIEWERS)[];
  reviewedOn: string; // Real sign-off date, YYYY-MM-DD
  contentFingerprint: string;
};
export const KNOWLEDGE_DISCLAIMER = 'For educational purposes. This content is not a diagnosis, prescription or replacement for necessary medical treatment. Seek urgent medical care for serious or rapidly worsening symptoms.';

// Content is reviewed per page, not in bulk. The initial approval map must remain
// empty until a named qualified clinician actually reviews the exact copy.
// Never use test fixtures, fabricated reviewers or target page counts as approvals.
// The earlier seven pages were clinically reviewed by both physicians. This
// editorially revised edition needs confirmation before any public release.
export const KNOWLEDGE_REVIEWS: Readonly<Record<string, KnowledgeReview>> = {};

export const KNOWLEDGE_PAGES: readonly KnowledgePage[] =
[
  {
    "path": "/health-concerns",
    "category": "hub",
    "title": "Health Concerns: Educational Guides",
    "description": "General education about digestion, sleep, stress, women’s health and joint discomfort, including when to seek medical care.",
    "intro": "You do not need to know the name of a condition before asking for medical guidance. These educational resources help you prepare for a conversation with a qualified clinician. They are not a symptom checker or a diagnosis tool.",
    "sections": [
      {
        "heading": "Start with what you are experiencing",
        "body": [
          "Think about when the concern began, what has changed, and how it affects everyday life. Bring relevant test reports, medical history and a list of all medicines and supplements. For severe or rapidly worsening symptoms, seek urgent medical care rather than waiting for a wellness consultation."
        ]
      },
      {
        "heading": "Use educational resources",
        "body": [
          "Choose an educational topic below. No treatment is guaranteed; a suitable plan depends on individual assessment."
        ]
      }
    ],
    "links": [
      {
        "label": "Digestive wellness",
        "path": "/health-concerns/digestion"
      },
      {
        "label": "Sleep wellness",
        "path": "/health-concerns/sleep"
      },
      {
        "label": "Stress and mindfulness",
        "path": "/health-concerns/stress"
      },
      {
        "label": "Women's wellness",
        "path": "/health-concerns/womens-wellness"
      },
      {
        "label": "Joint discomfort",
        "path": "/health-concerns/joint-discomfort"
      },
      {
        "label": "Ayurveda glossary",
        "path": "/ayurveda-glossary"
      }
    ],
    "sources": [
      {
        "label": "NIH NCCIH — Ayurvedic Medicine: In Depth",
        "url": "https://www.nccih.nih.gov/health/ayurvedic-medicine-in-depth"
      }
    ]
  },
  {
    "path": "/health-concerns/digestion",
    "category": "symptom",
    "title": "Digestive Discomfort: Preparing for Medical Evaluation",
    "description": "Educational information on bloating and digestive discomfort, what to record, and when medical assessment is important.",
    "intro": "Digestive discomfort can have many causes. Rather than assuming that every episode has the same explanation, start by describing the timing, frequency and impact of your symptoms to a qualified healthcare professional.",
    "sections": [
      {
        "heading": "Understanding bloating and digestive discomfort",
        "body": [
          "An occasional feeling of fullness after a meal is different from frequent bloating that disrupts ordinary activities. Gas, food-related patterns and digestive disorders are among the possible explanations. A clinician may recommend further evaluation; a symptom alone cannot establish its cause."
        ]
      },
      {
        "heading": "Prepare for your appointment",
        "body": [
          "Note what you ate and drank, when discomfort begins, how long it lasts, and whether your bowel routine or weight has changed. Bring your medication list and any previous investigations. In a classical Ayurvedic consultation, Agni is discussed as a traditional concept of digestion and transformation, not a stand-alone medical diagnosis."
        ]
      },
      {
        "heading": "When medical evaluation is important",
        "body": [
          "Discuss persistent or suddenly changing symptoms with your doctor, particularly if there is abdominal pain, constipation, diarrhoea or unintended weight loss. Severe or rapidly worsening symptoms need prompt medical attention. Do not discontinue existing treatment without consulting your treating clinician."
        ]
      }
    ],
    "links": [
      {
        "label": "Health concerns",
        "path": "/health-concerns"
      },
      {
        "label": "Understanding Agni",
        "path": "/blogs/understanding-agni"
      },
      {
        "label": "Understanding Prakriti and Vikriti",
        "path": "/blogs/understanding-prakriti-and-vikriti"
      }
    ],
    "sources": [
      {
        "label": "NIDDK — Symptoms and causes of gas",
        "url": "https://www.niddk.nih.gov/health-information/digestive-diseases/gas-digestive-tract/symptoms-causes"
      },
      {
        "label": "NIDDK — Diagnosis of gas",
        "url": "https://www.niddk.nih.gov/health-information/digestive-diseases/gas-digestive-tract/diagnosis"
      }
    ]
  },
  {
    "path": "/health-concerns/sleep",
    "category": "symptom",
    "title": "Sleep Concerns: Preparing for Medical Evaluation",
    "description": "General education about sleep patterns, daytime tiredness and when to discuss sleep concerns with a clinician.",
    "intro": "Trouble falling asleep, waking repeatedly or feeling unrefreshed can affect the following day. Sleep concerns have different possible causes, so the first step is to understand your pattern.",
    "sections": [
      {
        "heading": "Describe your sleep pattern",
        "body": [
          "Record your usual bedtime, estimated time to fall asleep, night awakenings, morning wake-up and naps for a week or two. Include daytime drowsiness and the timing of caffeine, exercise and medications. These observations can help a clinician decide whether further investigation is needed."
        ]
      },
      {
        "heading": "Daily routine and individual care",
        "body": [
          "Dinacharya is the Ayurvedic idea of an organised daily routine; recommendations are tailored to individual circumstances. Herbal products are not an automatic part of a sleep plan."
        ]
      },
      {
        "heading": "When to seek medical help",
        "body": [
          "Speak with a clinician if sleep difficulty affects normal daytime activities, or if you frequently feel sleepy despite rest. Report loud snoring, gasping during sleep or other concerning symptoms. If you are too drowsy to drive safely, do not drive."
        ]
      }
    ],
    "links": [
      {
        "label": "Health concerns",
        "path": "/health-concerns"
      },
      {
        "label": "Ayurveda and mindfulness",
        "path": "/blogs/ayurveda-and-mindfulness"
      },
      {
        "label": "The importance of follow-ups",
        "path": "/blogs/the-importance-of-follow-ups"
      }
    ],
    "sources": [
      {
        "label": "NIH NHLBI — Insomnia diagnosis",
        "url": "https://www.nhlbi.nih.gov/health/insomnia/diagnosis"
      },
      {
        "label": "NIH NHLBI — Insomnia symptoms",
        "url": "https://www.nhlbi.nih.gov/health/insomnia/symptoms"
      }
    ]
  },
  {
    "path": "/health-concerns/stress",
    "category": "symptom",
    "title": "Stress and Mindfulness: Educational Guide",
    "description": "General education about stress, everyday routines, mindfulness and when to seek qualified professional support.",
    "intro": "Stress is a common response to difficult situations. It can influence everyday routines, sleep and concentration. Everyone's experience is different, and persistent symptoms deserve appropriate healthcare support.",
    "sections": [
      {
        "heading": "What to note before a consultation",
        "body": [
          "Consider the situations that feel most demanding, whether your sleep or routines have changed, and which activities are becoming difficult. You may wish to note what helps you relax and what makes symptoms worse. Discuss any existing mental health care and medicines openly with your clinician."
        ]
      },
      {
        "heading": "Mindfulness and daily habits",
        "body": [
          "Mindfulness and practical routines can be discussed alongside appropriate mental health care. A gentle approach should respect your schedule, individual preferences and limitations rather than prescribe a universal routine."
        ]
      },
      {
        "heading": "When additional support is needed",
        "body": [
          "If stress persists and interferes with work, relationships or other normal activities, seek help from a qualified healthcare or mental health professional. If you are in immediate danger or feel unable to keep yourself safe, contact local emergency services or seek urgent in-person help. Ayurvedic consultation is not a substitute for mental health treatment."
        ]
      }
    ],
    "links": [
      {
        "label": "Health concerns",
        "path": "/health-concerns"
      },
      {
        "label": "Ayurveda and mindfulness",
        "path": "/blogs/ayurveda-and-mindfulness"
      },
      {
        "label": "Why personalised care matters",
        "path": "/blogs/why-personalised-care-matters"
      }
    ],
    "sources": [
      {
        "label": "World Health Organization — Stress",
        "url": "https://www.who.int/news-room/questions-and-answers/item/stress"
      }
    ]
  },
  {
    "path": "/health-concerns/womens-wellness",
    "category": "symptom",
    "title": "Women’s Wellness: Educational Guide",
    "description": "General education about menstrual health, recording symptoms and when to seek medical evaluation.",
    "intro": "Women's health needs vary across life stages. Menstrual concerns, sleep changes and other symptoms deserve individual attention. A wellness consultation may be part of supportive care, but it should not delay assessment by a medical or gynaecological clinician when needed.",
    "sections": [
      {
        "heading": "Make your health history useful",
        "body": [
          "If relevant, record cycle dates, changes in flow or discomfort, symptoms between cycles and the effect on daily activities. Bring current medicines, relevant reports and any ongoing gynaecological treatment. You decide which information to share during your appointment."
        ]
      },
      {
        "heading": "When to seek other medical care",
        "body": [
          "Seek medical review if your periods become more painful, heavier or irregular, or if you notice bleeding between periods. Severe or unusually intense pelvic pain needs urgent assessment. If you are pregnant, trying to conceive or breastfeeding, discuss medicines and supplements with your treating clinician before taking them."
        ]
      }
    ],
    "links": [
      {
        "label": "Health concerns",
        "path": "/health-concerns"
      },
      {
        "label": "Why personalised care matters",
        "path": "/blogs/why-personalised-care-matters"
      }
    ],
    "sources": [
      {
        "label": "NHS — Period problems",
        "url": "https://www.nhs.uk/conditions/periods/period-problems/"
      },
      {
        "label": "NHS — Period pain",
        "url": "https://www.nhs.uk/symptoms/period-pain/"
      }
    ]
  },
  {
    "path": "/health-concerns/joint-discomfort",
    "category": "symptom",
    "title": "Joint Discomfort: When to Seek Medical Care",
    "description": "General education about joint symptoms, movement, medical assessment and signs that need urgent care.",
    "intro": "Joint discomfort may arise from many different causes, and its effect on movement can vary from person to person. It is important to identify urgent problems and obtain an appropriate medical assessment before considering supportive wellness options.",
    "sections": [
      {
        "heading": "Describe what limits your movement",
        "body": [
          "Note which joint is involved, when discomfort started, whether it followed an injury, and whether you notice swelling, stiffness or difficulty with ordinary tasks. Bring previous imaging, diagnoses and medication details."
        ]
      },
      {
        "heading": "When joint symptoms need urgent care",
        "body": [
          "A swollen, hot joint or joint discomfort accompanied by fever or feeling unwell needs urgent medical evaluation. After an injury, severe pain, an abnormal joint position or inability to bear weight warrants immediate assessment. Persistent, worsening or recurrent symptoms also warrant medical review."
        ]
      }
    ],
    "links": [
      {
        "label": "Health concerns",
        "path": "/health-concerns"
      }
    ],
    "sources": [
      {
        "label": "NHS — Joint pain",
        "url": "https://www.nhs.uk/symptoms/joint-pain/"
      },
      {
        "label": "NIH NCCIH — Ayurvedic medicine in depth",
        "url": "https://www.nccih.nih.gov/health/ayurvedic-medicine-in-depth"
      }
    ]
  },
  {
    "path": "/ayurveda-glossary",
    "category": "glossary",
    "title": "Ayurveda Glossary: Agni, Ama, Doshas and Daily Routine",
    "description": "Understand frequently used Ayurvedic terms such as Agni, Ama, Vata, Pitta, Kapha, Prakriti, Vikriti, Dinacharya and Nadi Pariksha.",
    "intro": "These short definitions introduce the classical Ayurvedic framework. They describe traditional concepts rather than modern laboratory findings or a way to diagnose yourself. The more detailed Atmiya articles provide additional context.",
    "sections": [
      {
        "heading": "Agni",
        "body": [
          "The traditional Ayurvedic concept of digestive and transformative capacity. It is not a clinical measurement of metabolic rate."
        ]
      },
      {
        "heading": "Ama",
        "body": [
          "In the classical framework, a concept associated with incomplete digestion or transformation. It should not be equated with a measured toxin in the bloodstream."
        ]
      },
      {
        "heading": "Dosha",
        "body": [
          "A classical framework of three functional qualities used to understand health patterns: Vata (movement), Pitta (transformation) and Kapha (stability and cohesion). These are not modern anatomical structures."
        ]
      },
      {
        "heading": "Vata, Pitta and Kapha",
        "body": [
          "Vata is associated with motion, Pitta with transformation, and Kapha with cohesion in classical Ayurvedic descriptions. All three form part of the traditional assessment."
        ]
      },
      {
        "heading": "Prakriti and Vikriti",
        "body": [
          "Prakriti refers to the individual’s baseline constitution, while Vikriti describes changes from that baseline within Ayurvedic assessment. Neither substitutes for modern medical evaluation."
        ]
      },
      {
        "heading": "Dinacharya and Ritucharya",
        "body": [
          "Dinacharya refers to daily routine; Ritucharya describes adapting routines to seasons in the classical tradition. Recommendations should be practical and individualised."
        ]
      },
      {
        "heading": "Nadi Pariksha and Panchakarma",
        "body": [
          "Nadi Pariksha is traditional in-person pulse observation. Panchakarma refers to a classical set of cleansing procedures considered only after individual evaluation. Neither replaces indicated modern tests or treatments."
        ]
      }
    ],
    "links": [
      {
        "label": "Understanding Agni",
        "path": "/blogs/understanding-agni"
      },
      {
        "label": "What Ama means",
        "path": "/blogs/what-ama-means-in-ayurveda"
      },
      {
        "label": "Understanding Prakriti and Vikriti",
        "path": "/blogs/understanding-prakriti-and-vikriti"
      },
      {
        "label": "Ayurvedic winter wellness",
        "path": "/blogs/ayurvedic-winter-wellness"
      },
      {
        "label": "Health concerns",
        "path": "/health-concerns"
      }
    ],
    "sources": [
      {
        "label": "WHO — International standard terminologies on Ayurveda (2023), for terminology and professional review",
        "url": "https://www.who.int/publications/i/item/9789240064935"
      },
      {
        "label": "WHO — Benchmarks for the practice of Ayurveda, for terminology",
        "url": "https://iris.who.int/bitstream/handle/10665/351475/9789240042674-eng.pdf"
      }
    ]
  }
]
;

// A deterministic change detector (not a security primitive): editing any content,
// including a reference or link, invalidates the corresponding review.
export function knowledgeFingerprint(page: KnowledgePage): string {
  let h = 2166136261;
  const str = JSON.stringify(page);
  for (let i = 0; i < str.length; i++) {
    h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  }
  return (h >>> 0).toString(16).padStart(8, '0');
}
export function isKnowledgePath(path: string): boolean {
  return path === '/health-concerns' || path.startsWith('/health-concerns/') ||
    path === '/ayurveda-glossary' || path.startsWith('/ayurveda-glossary/') ||
    path === '/conditions' || path.startsWith('/conditions/') ||
    path === '/knowledge' || path.startsWith('/knowledge/');
}
export function knowledgeReviewers(review: KnowledgeReview) {
  return [review.reviewerId, ...(review.coReviewerIds ?? [])].map(id => KNOWLEDGE_REVIEWERS[id]);
}
export function isKnowledgeApproved(page: KnowledgePage, review?: KnowledgeReview): review is KnowledgeReview {
  if (!review || !Object.hasOwn(KNOWLEDGE_REVIEWERS, review.reviewerId) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(review.reviewedOn)) return false;
  const reviewerIds = [review.reviewerId, ...(review.coReviewerIds ?? [])];
  if (new Set(reviewerIds).size !== reviewerIds.length || reviewerIds.some(id => !Object.hasOwn(KNOWLEDGE_REVIEWERS, id))) return false;
  const reviewed = new Date(review.reviewedOn + 'T00:00:00Z');
  if (Number.isNaN(reviewed.getTime()) || reviewed.toISOString().slice(0,10) !== review.reviewedOn ||
      reviewed.getTime() > Date.now()) return false;
  return isKnowledgePath(page.path) && Boolean(page.title.trim() && page.description.trim() && page.intro.trim() &&
    page.sections.length > 0 && page.sections.every(s => s.heading.trim() && s.body.some(p => p.trim())) &&
    page.sources.length > 0 && page.sources.every(s => s.label.trim() && /^https:\/\//.test(s.url)) &&
    review.contentFingerprint === knowledgeFingerprint(page));
}
export function publishedKnowledgePages(reviews: Readonly<Record<string, KnowledgeReview>> = KNOWLEDGE_REVIEWS) {
  return KNOWLEDGE_PAGES.flatMap(page => {
    const review = reviews[page.path];
    return isKnowledgeApproved(page, review) ? [{ page, review }] : [];
  });
}
export function findPublishedKnowledgePage(path: string) {
  return publishedKnowledgePages().find(entry => entry.page.path === path);
}
export function publicKnowledgeLinks(page: KnowledgePage) {
  const links = page.links.filter(link => !isKnowledgePath(link.path) || Boolean(findPublishedKnowledgePage(link.path)));
  for (const {page: child} of publishedKnowledgePages()) {
    if (child.path.startsWith(page.path + '/') && !links.some(link => link.path === child.path)) {
      links.push({ label: child.title, path: child.path });
    }
  }
  return links;
}
export function knowledgeNavigationLinks() {
  const published = publishedKnowledgePages().map(({page}) => ({label: page.path === '/health-concerns' ? 'Health Concerns' : page.path === '/ayurveda-glossary' ? 'Ayurveda Glossary' : page.title, path: page.path}));
  // Hubs are prominent where approved. If an approved detail has no published hub,
  // link it directly so a useful page is not orphaned.
  return published.filter(link => !published.some(parent => parent.path !== link.path && link.path.startsWith(parent.path + '/')));
}
