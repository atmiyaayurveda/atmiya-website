// Auto-generated from Atmiya Ayurveda assessment definitions
export interface AssessmentQuestion {
  q: string;
  opts: string[];
}

export interface SaraGroup {
  group: string;
  questions: AssessmentQuestion[];
}

export interface AssessmentSection {
  id: string;
  title: string;
  description?: string;
  kind: 'choice' | 'present_absent' | 'sara';
  reverseScore?: boolean;
  questions: AssessmentQuestion[];
  saraGroups?: SaraGroup[];
}

export interface AssessmentDefinition {
  id: string;
  title: string;
  italicWord: string;
  subtitle: string;
  badge: string;
  estimatedTime: string;
  scoringMode: 'ayurvedic' | 'inverse' | 'direct_with_reverse';
  disclaimerTitle: string;
  disclaimerPoints: string[];
  consentText: string;
  extraFields: ('dob' | 'age' | 'gender' | 'location' | 'contact' | 'allergies' | 'notes')[];
  sections: AssessmentSection[];
}

export const ASSESSMENTS_DATA: AssessmentDefinition[] = [
  {
    "id": "ayurvedic",
    "title": "Ayurvedic Assessment",
    "italicWord": "Prakriti & Agni",
    "subtitle": "Comprehensive Prakriti, Agni, Ojas & Sara evaluation rooted in classical Charaka Samhita principles.",
    "badge": "Classical Dosha Profile",
    "estimatedTime": "8–10 min",
    "scoringMode": "ayurvedic",
    "disclaimerTitle": "Indicative Classical Self-Reflection",
    "disclaimerPoints": [
      "This assessment offers an indicative overview of your Prakriti (constitutional tendencies), Agni (digestive fire), Ojas (vitality), and Sara (tissue quality) based on classical Ayurvedic principles.",
      "It is not a clinical diagnosis. Final interpretation and formulation guidance should always be reviewed by a qualified Ayurvedic Vaidya."
    ],
    "consentText": "I understand that this is an indicative Ayurvedic self-reflection tool and not a substitute for an in-person clinical consultation.",
    "extraFields": [
      "dob",
      "gender",
      "location",
      "contact",
      "allergies",
      "notes"
    ],
    "sections": [
      {
        "id": "prakriti",
        "title": "Prakriti (Constitution)",
        "description": "Select the option that best describes your lifelong natural tendencies.",
        "kind": "choice",
        "questions": [
          {
            "q": "Body Frame / Build",
            "opts": [
              "Thin, narrow, bony (Vata)",
              "Medium, proportionate (Pitta)",
              "Broad, large, well-built (Kapha)"
            ]
          },
          {
            "q": "Body Weight Tendency",
            "opts": [
              "Low weight, hard to gain (Vata)",
              "Moderate, gains/loses easily (Pitta)",
              "Gains weight easily (Kapha)"
            ]
          },
          {
            "q": "Skin Texture",
            "opts": [
              "Dry, rough, cool (Vata)",
              "Warm, soft, oily, reddish (Pitta)",
              "Smooth, thick, moist, cool (Kapha)"
            ]
          },
          {
            "q": "Hair (Scalp)",
            "opts": [
              "Dry, coarse, thin (Vata)",
              "Fine, soft, early greying (Pitta)",
              "Thick, oily, wavy (Kapha)"
            ]
          },
          {
            "q": "Eyes",
            "opts": [
              "Small, dry, restless (Vata)",
              "Medium, sharp, piercing (Pitta)",
              "Large, calm, moist (Kapha)"
            ]
          },
          {
            "q": "Voice & Speech",
            "opts": [
              "Rough, fast, talkative (Vata)",
              "Sharp, clear, assertive (Pitta)",
              "Deep, soft, slow (Kapha)"
            ]
          },
          {
            "q": "Appetite",
            "opts": [
              "Variable, irregular (Vata)",
              "Strong, cannot skip meals (Pitta)",
              "Mild, can skip easily (Kapha)"
            ]
          },
          {
            "q": "Digestion",
            "opts": [
              "Irregular (Vata)",
              "Quick and strong (Pitta)",
              "Slow (Kapha)"
            ]
          },
          {
            "q": "Bowel Habits",
            "opts": [
              "Constipation tendency (Vata)",
              "Loose or frequent (Pitta)",
              "Regular, well-formed (Kapha)"
            ]
          },
          {
            "q": "Sleep Pattern",
            "opts": [
              "Light, interrupted (Vata)",
              "Moderate (Pitta)",
              "Deep, long (Kapha)"
            ]
          },
          {
            "q": "Memory",
            "opts": [
              "Learns quickly, forgets easily (Vata)",
              "Sharp, good retention (Pitta)",
              "Learns slowly, long memory (Kapha)"
            ]
          },
          {
            "q": "Temperament",
            "opts": [
              "Anxious, variable (Vata)",
              "Irritable, intense (Pitta)",
              "Calm, patient, steady (Kapha)"
            ]
          }
        ]
      },
      {
        "id": "agni",
        "title": "Agni (Digestive Fire)",
        "description": "Evaluate your appetite rhythm, digestion comfort, and metabolic patterns.",
        "kind": "choice",
        "questions": [
          {
            "q": "Hunger pattern",
            "opts": [
              "Variable (Vishamagni)",
              "Low (Mandagni)",
              "Timely (Samagni)",
              "Strong & early (Tikshnagni)"
            ]
          },
          {
            "q": "Time to feel hungry again",
            "opts": [
              "Inconsistent (Vishamagni)",
              "After 6+ hours (Mandagni)",
              "4–6 hours (Samagni)",
              "Before 4 hours (Tikshnagni)"
            ]
          },
          {
            "q": "Quantity tolerated",
            "opts": [
              "Variable (Vishamagni)",
              "Small (Mandagni)",
              "Moderate (Samagni)",
              "Large (Tikshnagni)"
            ]
          },
          {
            "q": "Post-meal feeling",
            "opts": [
              "Variable discomfort (Vishamagni)",
              "Heaviness (Mandagni)",
              "Lightness (Samagni)",
              "Quick lightness (Tikshnagni)"
            ]
          },
          {
            "q": "Bowel habits related to digestion",
            "opts": [
              "Irregular (Vishamagni)",
              "Slow / constipated (Mandagni)",
              "Regular (Samagni)",
              "Loose / frequent (Tikshnagni)"
            ]
          }
        ]
      },
      {
        "id": "ojas",
        "title": "Ojas (Vitality & Immunity)",
        "description": "Indicate whether any of the following vitality signs are currently present or absent.",
        "kind": "present_absent",
        "questions": [
          {
            "q": "Easy fatigue after mild exertion",
            "opts": [
              "Absent",
              "Present"
            ]
          },
          {
            "q": "Poor complexion / dull skin",
            "opts": [
              "Absent",
              "Present"
            ]
          },
          {
            "q": "Physical dryness of skin",
            "opts": [
              "Absent",
              "Present"
            ]
          },
          {
            "q": "Fear or anxiety",
            "opts": [
              "Absent",
              "Present"
            ]
          },
          {
            "q": "Persistent worrying",
            "opts": [
              "Absent",
              "Present"
            ]
          },
          {
            "q": "Lack of enthusiasm",
            "opts": [
              "Absent",
              "Present"
            ]
          },
          {
            "q": "Stiffness of body",
            "opts": [
              "Absent",
              "Present"
            ]
          },
          {
            "q": "Heaviness of body",
            "opts": [
              "Absent",
              "Present"
            ]
          },
          {
            "q": "Excessive sleep or tandra",
            "opts": [
              "Absent",
              "Present"
            ]
          },
          {
            "q": "Loosening of joints",
            "opts": [
              "Absent",
              "Present"
            ]
          }
        ]
      },
      {
        "id": "sara",
        "title": "Sara (Dhatu Tissue Quality)",
        "description": "Assess classical signs of tissue nourishment across all seven Dhatus and Satva.",
        "kind": "sara",
        "saraGroups": [
          {
            "group": "Twak Sara",
            "questions": [
              {
                "q": "Skin unctuous",
                "opts": [
                  "Absent",
                  "Present"
                ]
              },
              {
                "q": "Skin smooth & soft",
                "opts": [
                  "Absent",
                  "Present"
                ]
              },
              {
                "q": "Skin lustrous",
                "opts": [
                  "Absent",
                  "Present"
                ]
              },
              {
                "q": "Body hair fine & sparse",
                "opts": [
                  "Absent",
                  "Present"
                ]
              },
              {
                "q": "Generally happy & healthy",
                "opts": [
                  "Absent",
                  "Present"
                ]
              }
            ]
          },
          {
            "group": "Rakta Sara",
            "questions": [
              {
                "q": "Ears, eyes, face reddish & lustrous",
                "opts": [
                  "Absent",
                  "Present"
                ]
              },
              {
                "q": "Palms, soles, nails reddish",
                "opts": [
                  "Absent",
                  "Present"
                ]
              },
              {
                "q": "Moderate strength",
                "opts": [
                  "Absent",
                  "Present"
                ]
              },
              {
                "q": "Intolerance to heat",
                "opts": [
                  "Absent",
                  "Present"
                ]
              }
            ]
          },
          {
            "group": "Mamsa Sara",
            "questions": [
              {
                "q": "Well-muscled shoulders & chest",
                "opts": [
                  "Absent",
                  "Present"
                ]
              },
              {
                "q": "Firm neck & limbs",
                "opts": [
                  "Absent",
                  "Present"
                ]
              },
              {
                "q": "Patience & strength",
                "opts": [
                  "Absent",
                  "Present"
                ]
              }
            ]
          },
          {
            "group": "Meda Sara",
            "questions": [
              {
                "q": "Unctuous complexion & voice",
                "opts": [
                  "Absent",
                  "Present"
                ]
              },
              {
                "q": "Unctuous hair & nails",
                "opts": [
                  "Absent",
                  "Present"
                ]
              },
              {
                "q": "Preference for comfort",
                "opts": [
                  "Absent",
                  "Present"
                ]
              }
            ]
          },
          {
            "group": "Asthi Sara",
            "questions": [
              {
                "q": "Strong large joints",
                "opts": [
                  "Absent",
                  "Present"
                ]
              },
              {
                "q": "Firm bones & teeth",
                "opts": [
                  "Absent",
                  "Present"
                ]
              },
              {
                "q": "High enthusiasm",
                "opts": [
                  "Absent",
                  "Present"
                ]
              }
            ]
          },
          {
            "group": "Majja Sara",
            "questions": [
              {
                "q": "Soft body",
                "opts": [
                  "Absent",
                  "Present"
                ]
              },
              {
                "q": "Strong rounded joints",
                "opts": [
                  "Absent",
                  "Present"
                ]
              },
              {
                "q": "Pleasant voice",
                "opts": [
                  "Absent",
                  "Present"
                ]
              }
            ]
          },
          {
            "group": "Shukra Sara",
            "questions": [
              {
                "q": "Gentle charming nature",
                "opts": [
                  "Absent",
                  "Present"
                ]
              },
              {
                "q": "Bright eyes",
                "opts": [
                  "Absent",
                  "Present"
                ]
              },
              {
                "q": "Attractive appearance",
                "opts": [
                  "Absent",
                  "Present"
                ]
              }
            ]
          },
          {
            "group": "Satva Sara",
            "questions": [
              {
                "q": "Excellent memory",
                "opts": [
                  "Absent",
                  "Present"
                ]
              },
              {
                "q": "Courage & enthusiasm",
                "opts": [
                  "Absent",
                  "Present"
                ]
              },
              {
                "q": "Free from anxiety",
                "opts": [
                  "Absent",
                  "Present"
                ]
              }
            ]
          }
        ],
        "questions": []
      }
    ]
  },
  {
    "id": "diet",
    "title": "Diet & Ahara Assessment",
    "italicWord": "Ahara",
    "subtitle": "Evaluate meal rhythm, digestive comfort, hydration, and everyday eating habits.",
    "badge": "Digestive Rhythm",
    "estimatedTime": "4–5 min",
    "scoringMode": "inverse",
    "disclaimerTitle": "Indicative Nutritional Self-Reflection",
    "disclaimerPoints": [
      "This self-assessment reflects your current Ahara (dietary rhythm) and digestive comfort patterns.",
      "Results are indicative only and do not replace personalised dietary counselling from an Ayurvedic physician."
    ],
    "consentText": "I understand this assessment is for personal wellness reflection and not a medical diagnosis.",
    "extraFields": [
      "location",
      "notes"
    ],
    "sections": [
      {
        "id": "meals",
        "title": "Meal Rhythm",
        "kind": "choice",
        "questions": [
          {
            "q": "You eat meals at roughly the same times most days",
            "opts": [
              "Yes",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "You feel hungry before your main meals",
            "opts": [
              "Usually",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "You eat until comfortably full, not overfull",
            "opts": [
              "Usually",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "You leave adequate gap between meals",
            "opts": [
              "Yes",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "Breakfast / first meal feels supportive",
            "opts": [
              "Yes",
              "Sometimes",
              "Not really"
            ]
          }
        ]
      },
      {
        "id": "digestion",
        "title": "Digestion",
        "kind": "choice",
        "questions": [
          {
            "q": "After eating you feel light and comfortable",
            "opts": [
              "Usually",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "You experience heaviness, bloating or discomfort",
            "opts": [
              "Rarely",
              "Sometimes",
              "Often"
            ]
          },
          {
            "q": "Bowel movements are regular and comfortable",
            "opts": [
              "Yes",
              "Somewhat",
              "No"
            ]
          },
          {
            "q": "You notice undigested food or irregular stools",
            "opts": [
              "Rarely",
              "Sometimes",
              "Often"
            ]
          },
          {
            "q": "Thirst and appetite feel balanced",
            "opts": [
              "Yes",
              "Somewhat",
              "No"
            ]
          }
        ]
      },
      {
        "id": "habits",
        "title": "Eating Habits",
        "kind": "choice",
        "questions": [
          {
            "q": "You include fresh, home-cooked food regularly",
            "opts": [
              "Most days",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "You consume heavy, fried or very spicy food",
            "opts": [
              "Rarely",
              "Sometimes",
              "Often"
            ]
          },
          {
            "q": "You eat mindfully (without screens / rushing)",
            "opts": [
              "Usually",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "Water intake feels adequate through the day",
            "opts": [
              "Yes",
              "Somewhat",
              "No"
            ]
          },
          {
            "q": "Late-night eating is common for you",
            "opts": [
              "Rarely",
              "Sometimes",
              "Often"
            ]
          }
        ]
      }
    ]
  },
  {
    "id": "stress-sleep",
    "title": "Stress, Sleep & Recovery",
    "italicWord": "Nidra & Prana",
    "subtitle": "Reflect on sleep continuity, daily nervous-system load, and natural recovery patterns.",
    "badge": "Rest & Resilience",
    "estimatedTime": "4–5 min",
    "scoringMode": "inverse",
    "disclaimerTitle": "Indicative Rest & Recovery Reflection",
    "disclaimerPoints": [
      "Designed to help you observe patterns across sleep quality, daily stress load, and evening recovery.",
      "If you experience persistent insomnia or severe distress, please consult a qualified clinician."
    ],
    "consentText": "I understand this is a self-reflection tool for sleep and stress awareness, not a medical evaluation.",
    "extraFields": [
      "notes"
    ],
    "sections": [
      {
        "id": "sleep",
        "title": "Sleep",
        "kind": "choice",
        "questions": [
          {
            "q": "You fall asleep within reasonable time",
            "opts": [
              "Usually",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "You sleep through the night",
            "opts": [
              "Usually",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "You wake feeling rested",
            "opts": [
              "Usually",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "Sleep duration feels adequate",
            "opts": [
              "Yes",
              "Somewhat",
              "No"
            ]
          }
        ]
      },
      {
        "id": "stress",
        "title": "Stress",
        "kind": "choice",
        "questions": [
          {
            "q": "Daily stress feels manageable",
            "opts": [
              "Usually",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "You notice tension in body when stressed",
            "opts": [
              "Rarely",
              "Sometimes",
              "Often"
            ]
          },
          {
            "q": "Worry affects your mind",
            "opts": [
              "Rarely",
              "Sometimes",
              "Often"
            ]
          },
          {
            "q": "You can relax when needed",
            "opts": [
              "Usually",
              "Sometimes",
              "Rarely"
            ]
          }
        ]
      },
      {
        "id": "recovery",
        "title": "Recovery",
        "kind": "choice",
        "questions": [
          {
            "q": "You bounce back after busy days",
            "opts": [
              "Well",
              "Moderately",
              "Poorly"
            ]
          },
          {
            "q": "Energy is steady through the day",
            "opts": [
              "Yes",
              "Somewhat",
              "No"
            ]
          },
          {
            "q": "Rest actually restores you",
            "opts": [
              "Yes",
              "Somewhat",
              "No"
            ]
          }
        ]
      }
    ]
  },
  {
    "id": "womens-health",
    "title": "Women’s Health Assessment",
    "italicWord": "Stree Swasthya",
    "subtitle": "Track cycle regularity, monthly energy stability, and emotional rhythm.",
    "badge": "Cycle & Vitality",
    "estimatedTime": "3–4 min",
    "scoringMode": "inverse",
    "disclaimerTitle": "Indicative Women’s Wellness Reflection",
    "disclaimerPoints": [
      "This questionnaire helps you map monthly cycle comfort, energy steadiness, and emotional balance.",
      "For gynaecological concerns, severe discomfort, or hormonal care, consult an Ayurvedic physician or OB-GYN."
    ],
    "consentText": "I understand this self-assessment is indicative only and not a substitute for clinical medical advice.",
    "extraFields": [
      "notes"
    ],
    "sections": [
      {
        "id": "cycle",
        "title": "Cycle",
        "kind": "choice",
        "questions": [
          {
            "q": "Your cycle is fairly regular",
            "opts": [
              "Yes",
              "Somewhat",
              "No"
            ]
          },
          {
            "q": "Flow feels manageable",
            "opts": [
              "Yes",
              "Somewhat",
              "No"
            ]
          },
          {
            "q": "Pain or discomfort is",
            "opts": [
              "Minimal",
              "Moderate",
              "Significant"
            ]
          },
          {
            "q": "You notice clear pre-menstrual changes",
            "opts": [
              "Mild",
              "Moderate",
              "Strong"
            ]
          }
        ]
      },
      {
        "id": "energy",
        "title": "Energy",
        "kind": "choice",
        "questions": [
          {
            "q": "Energy stays reasonably steady through the month",
            "opts": [
              "Yes",
              "Somewhat",
              "No"
            ]
          },
          {
            "q": "You feel more tired around the cycle",
            "opts": [
              "Rarely",
              "Sometimes",
              "Often"
            ]
          },
          {
            "q": "Digestion and appetite stay balanced",
            "opts": [
              "Yes",
              "Somewhat",
              "No"
            ]
          }
        ]
      },
      {
        "id": "emotional",
        "title": "Emotional",
        "kind": "choice",
        "questions": [
          {
            "q": "Mood changes around the cycle feel manageable",
            "opts": [
              "Yes",
              "Somewhat",
              "No"
            ]
          },
          {
            "q": "You feel more sensitive or low before periods",
            "opts": [
              "Mildly",
              "Moderately",
              "Strongly"
            ]
          },
          {
            "q": "You can still function well emotionally",
            "opts": [
              "Yes",
              "Somewhat",
              "No"
            ]
          }
        ]
      }
    ]
  },
  {
    "id": "child",
    "title": "Child & Adolescent Assessment",
    "italicWord": "Bala Swasthya",
    "subtitle": "Parent-guided check-in for sleep patterns, appetite, digestion, and daytime focus.",
    "badge": "Youth Wellbeing",
    "estimatedTime": "3–4 min",
    "scoringMode": "inverse",
    "disclaimerTitle": "Parent-Guided Wellness Reflection",
    "disclaimerPoints": [
      "Intended for parents and guardians to observe a child’s sleep, digestive ease, and daily energy balance.",
      "Not a paediatric diagnostic tool. Consult a paediatrician or Vaidya for any persistent symptoms."
    ],
    "consentText": "I confirm I am a parent or guardian completing this indicative reflection for personal wellness awareness.",
    "extraFields": [
      "age",
      "notes"
    ],
    "sections": [
      {
        "id": "sleep",
        "title": "Sleep",
        "kind": "choice",
        "questions": [
          {
            "q": "Child falls asleep reasonably easily",
            "opts": [
              "Usually",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "Sleep is continuous through the night",
            "opts": [
              "Usually",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "Wakes feeling rested and active",
            "opts": [
              "Usually",
              "Sometimes",
              "Rarely"
            ]
          }
        ]
      },
      {
        "id": "digestion",
        "title": "Digestion",
        "kind": "choice",
        "questions": [
          {
            "q": "Appetite is regular and healthy",
            "opts": [
              "Yes",
              "Somewhat",
              "No"
            ]
          },
          {
            "q": "Digestion seems comfortable (no frequent complaints)",
            "opts": [
              "Yes",
              "Somewhat",
              "No"
            ]
          },
          {
            "q": "Bowel movements are regular",
            "opts": [
              "Yes",
              "Somewhat",
              "No"
            ]
          }
        ]
      },
      {
        "id": "behaviour",
        "title": "Behaviour",
        "kind": "choice",
        "questions": [
          {
            "q": "Energy and activity level feels balanced",
            "opts": [
              "Yes",
              "Somewhat",
              "No"
            ]
          },
          {
            "q": "Can focus on tasks or studies reasonably well",
            "opts": [
              "Yes",
              "Somewhat",
              "No"
            ]
          },
          {
            "q": "Mood and behaviour are generally steady",
            "opts": [
              "Yes",
              "Somewhat",
              "No"
            ]
          },
          {
            "q": "Responds well to routine",
            "opts": [
              "Yes",
              "Somewhat",
              "No"
            ]
          }
        ]
      }
    ]
  },
  {
    "id": "sexual-wellness",
    "title": "Sexual Health & Wellness",
    "italicWord": "Shukra & Vitality",
    "subtitle": "Confidential reflection on vitality, desire, comfort, emotional intimacy, and lifestyle balance.",
    "badge": "Confidential Reflection",
    "estimatedTime": "5–6 min",
    "scoringMode": "inverse",
    "disclaimerTitle": "Private & Confidential Self-Reflection",
    "disclaimerPoints": [
      "Your responses stay strictly in your browser session and are never stored or transmitted without your action.",
      "Indicative self-reflection only. Consult a qualified physician for personalised guidance."
    ],
    "consentText": "I understand this is a private, indicative self-reflection tool and not a medical diagnosis.",
    "extraFields": [
      "dob",
      "gender",
      "location",
      "contact",
      "notes"
    ],
    "sections": [
      {
        "id": "energy",
        "title": "Energy",
        "kind": "choice",
        "questions": [
          {
            "q": "Your overall physical energy through the day feels...",
            "opts": [
              "Good and steady",
              "Moderate",
              "Low or fluctuating"
            ]
          },
          {
            "q": "You feel vital and alive in your body...",
            "opts": [
              "Most of the time",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "After normal daily activities you still have energy left...",
            "opts": [
              "Usually",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "You recover energy well after rest or sleep...",
            "opts": [
              "Yes",
              "Somewhat",
              "Not really"
            ]
          },
          {
            "q": "Intimate moments leave you feeling...",
            "opts": [
              "Energised or content",
              "Neutral",
              "Drained"
            ]
          },
          {
            "q": "Your sense of strength and stamina supports your intimate life...",
            "opts": [
              "Well",
              "Moderately",
              "Poorly"
            ]
          }
        ]
      },
      {
        "id": "desire",
        "title": "Desire",
        "kind": "choice",
        "questions": [
          {
            "q": "Your natural interest in intimacy feels...",
            "opts": [
              "Present and comfortable",
              "Variable",
              "Low or absent"
            ]
          },
          {
            "q": "Desire arises for you...",
            "opts": [
              "Naturally and reasonably often",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "You feel curious or open to intimate connection...",
            "opts": [
              "Often",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "Stress or tiredness affects your interest...",
            "opts": [
              "Little",
              "Moderately",
              "A lot"
            ]
          },
          {
            "q": "You can recognise when you feel desire and when you don’t...",
            "opts": [
              "Clearly",
              "Somewhat",
              "With difficulty"
            ]
          },
          {
            "q": "Your interest feels aligned with your overall well-being...",
            "opts": [
              "Yes",
              "Somewhat",
              "Not really"
            ]
          }
        ]
      },
      {
        "id": "comfort",
        "title": "Comfort",
        "kind": "choice",
        "questions": [
          {
            "q": "You feel physically comfortable during intimate moments...",
            "opts": [
              "Usually",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "Any discomfort or pain is...",
            "opts": [
              "Absent or rare",
              "Occasional",
              "Frequent"
            ]
          },
          {
            "q": "You feel at ease in your body...",
            "opts": [
              "Mostly",
              "Somewhat",
              "Not really"
            ]
          },
          {
            "q": "You can relax and be present...",
            "opts": [
              "Easily",
              "With effort",
              "With difficulty"
            ]
          },
          {
            "q": "Recovery after intimacy feels...",
            "opts": [
              "Comfortable",
              "Neutral",
              "Uncomfortable"
            ]
          },
          {
            "q": "You feel free from pressure or obligation...",
            "opts": [
              "Yes",
              "Mostly",
              "Rarely"
            ]
          }
        ]
      },
      {
        "id": "emotional",
        "title": "Emotional",
        "kind": "choice",
        "questions": [
          {
            "q": "You feel emotionally safe in intimate situations...",
            "opts": [
              "Yes",
              "Mostly",
              "Not always"
            ]
          },
          {
            "q": "You can express your needs and boundaries...",
            "opts": [
              "Comfortably",
              "With some difficulty",
              "Rarely"
            ]
          },
          {
            "q": "You feel respected and cared for...",
            "opts": [
              "Yes",
              "Mostly",
              "Not really"
            ]
          },
          {
            "q": "Emotional connection enhances your experience...",
            "opts": [
              "Yes",
              "Sometimes",
              "Not particularly"
            ]
          },
          {
            "q": "You can stay present without excessive worry or self-judgment...",
            "opts": [
              "Usually",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "After intimate moments you feel...",
            "opts": [
              "Connected and content",
              "Neutral",
              "Distant or low"
            ]
          }
        ]
      },
      {
        "id": "lifestyle",
        "title": "Lifestyle",
        "kind": "choice",
        "questions": [
          {
            "q": "Sleep quality supports your energy and interest...",
            "opts": [
              "Well",
              "Moderately",
              "Poorly"
            ]
          },
          {
            "q": "Stress levels affect this area of life...",
            "opts": [
              "Little",
              "Moderately",
              "A lot"
            ]
          },
          {
            "q": "Your daily routine leaves space for rest and connection...",
            "opts": [
              "Yes",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "Diet and digestion feel supportive of overall vitality...",
            "opts": [
              "Yes",
              "Somewhat",
              "Not really"
            ]
          },
          {
            "q": "You make time for activities that nourish you...",
            "opts": [
              "Regularly",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "Lifestyle changes you have tried have helped...",
            "opts": [
              "Noticeably",
              "Somewhat",
              "Not yet"
            ]
          }
        ]
      }
    ]
  },
  {
    "id": "emotional",
    "title": "Emotional & Manas Assessment",
    "italicWord": "Manas & EQ",
    "subtitle": "Explore emotional awareness, stress resilience, empathy, and interpersonal balance.",
    "badge": "Manasika Swasthya",
    "estimatedTime": "6–8 min",
    "scoringMode": "direct_with_reverse",
    "disclaimerTitle": "Indicative Manas & Emotional Reflection",
    "disclaimerPoints": [
      "Explores emotional awareness, stress reactivity, empathy, and self-regulation.",
      "Not a psychological or psychiatric evaluation. Seek professional mental-health support whenever needed."
    ],
    "consentText": "I understand this is an indicative emotional self-reflection tool and not a clinical psychological diagnosis.",
    "extraFields": [
      "dob",
      "gender",
      "location",
      "notes"
    ],
    "sections": [
      {
        "id": "emotional",
        "title": "Emotional Status",
        "kind": "choice",
        "questions": [
          {
            "q": "In everyday life, your emotional state usually feels...",
            "opts": [
              "Calm and clear most of the time",
              "Busy, restless or easily stirred",
              "Heavy, low or flat"
            ]
          },
          {
            "q": "When something upsets or disappoints you, what happens next?",
            "opts": [
              "I recover and can look at it calmly after some time",
              "I stay agitated or keep thinking about it",
              "I feel low, withdraw or shut down"
            ]
          },
          {
            "q": "How clear are your feelings to you?",
            "opts": [
              "I usually know what I’m feeling and why",
              "Sometimes clear, sometimes confusing",
              "Often unclear or hard to name"
            ]
          },
          {
            "q": "Genuine moments of contentment or quiet joy happen for you...",
            "opts": [
              "Fairly often",
              "Occasionally, when things are good",
              "Rarely"
            ]
          },
          {
            "q": "After an emotional disturbance, how long does it usually take to feel settled again?",
            "opts": [
              "Relatively quickly",
              "It takes a while",
              "It lingers for a long time"
            ]
          },
          {
            "q": "Your overall emotional tone on a normal day is more...",
            "opts": [
              "Light and open",
              "Pressured or busy inside",
              "Heavy or dull"
            ]
          },
          {
            "q": "You can put words to what you are feeling...",
            "opts": [
              "Most of the time",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "Warm feelings like gratitude, interest or simple happiness appear...",
            "opts": [
              "Quite naturally and often",
              "From time to time",
              "Not very often"
            ]
          },
          {
            "q": "You feel connected to what matters to you (values, relationships, purpose)...",
            "opts": [
              "Mostly yes",
              "Sometimes",
              "Not really"
            ]
          },
          {
            "q": "Emotional ups and downs affect how you function in daily life...",
            "opts": [
              "Rarely",
              "Sometimes",
              "Often"
            ]
          },
          {
            "q": "When you feel low or restless, you tend to...",
            "opts": [
              "Still manage your day reasonably",
              "Struggle more than usual",
              "Find it hard to do normal things"
            ]
          },
          {
            "q": "You notice patterns in your emotional reactions over time...",
            "opts": [
              "Yes, quite clearly",
              "Somewhat",
              "Not really"
            ]
          },
          {
            "q": "Your emotions feel manageable most days...",
            "opts": [
              "Yes",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "You can sit with an uncomfortable feeling without immediately escaping it...",
            "opts": [
              "Often",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "Overall, you feel emotionally steady enough to handle normal life...",
            "opts": [
              "Mostly yes",
              "It varies",
              "Not really"
            ]
          }
        ]
      },
      {
        "id": "stress",
        "title": "Stress & Anxiety",
        "kind": "choice",
        "reverseScore": true,
        "questions": [
          {
            "q": "How often does daily life feel stressful or pressuring?",
            "opts": [
              "Rarely",
              "Sometimes",
              "Often",
              "Most of the time"
            ]
          },
          {
            "q": "When pressure builds, you usually...",
            "opts": [
              "Stay relatively steady",
              "Get irritable or sharp",
              "Feel anxious or overwhelmed",
              "Withdraw or go quiet"
            ]
          },
          {
            "q": "You notice physical signs of stress (tight shoulders, jaw, stomach, restlessness, tiredness)...",
            "opts": [
              "Rarely",
              "Sometimes",
              "Often",
              "Very often"
            ]
          },
          {
            "q": "Thoughts about what might go wrong or the future occupy your mind...",
            "opts": [
              "Rarely",
              "Sometimes",
              "Often",
              "A lot"
            ]
          },
          {
            "q": "Sleep gets disturbed by racing thoughts or inability to switch off...",
            "opts": [
              "Rarely",
              "Sometimes",
              "Often",
              "Very often"
            ]
          },
          {
            "q": "Even when you have free time, it is hard to truly relax...",
            "opts": [
              "Rarely",
              "Sometimes",
              "Often",
              "Very often"
            ]
          },
          {
            "q": "Small things can trigger a stronger stress reaction than they should...",
            "opts": [
              "Rarely",
              "Sometimes",
              "Often",
              "Very often"
            ]
          },
          {
            "q": "You sometimes feel uneasy or on edge without a clear reason...",
            "opts": [
              "Rarely",
              "Sometimes",
              "Often",
              "Very often"
            ]
          },
          {
            "q": "You notice tension building in the body when stressed...",
            "opts": [
              "Rarely",
              "Sometimes",
              "Often",
              "Very often"
            ]
          },
          {
            "q": "When anxiety rises, your thinking becomes...",
            "opts": [
              "Still reasonably clear",
              "Foggy or scattered sometimes",
              "Hard to focus or think straight"
            ]
          },
          {
            "q": "After a stressful period, you bounce back...",
            "opts": [
              "Fairly well",
              "It takes time",
              "Slowly or not fully"
            ]
          },
          {
            "q": "You feel pressure even from ordinary responsibilities...",
            "opts": [
              "Rarely",
              "Sometimes",
              "Often"
            ]
          },
          {
            "q": "Your mind keeps going over past conversations or mistakes...",
            "opts": [
              "Rarely",
              "Sometimes",
              "Often"
            ]
          },
          {
            "q": "You use food, scrolling, or other habits to escape stress...",
            "opts": [
              "Rarely",
              "Sometimes",
              "Often"
            ]
          },
          {
            "q": "Stress affects your relationships or work...",
            "opts": [
              "Rarely",
              "Sometimes",
              "Often"
            ]
          },
          {
            "q": "You feel you are carrying more than you can comfortably handle...",
            "opts": [
              "Rarely",
              "Sometimes",
              "Often"
            ]
          }
        ]
      },
      {
        "id": "empathy",
        "title": "Empathy",
        "kind": "choice",
        "questions": [
          {
            "q": "You can usually sense how someone else is feeling even if they don’t say it",
            "opts": [
              "Yes, quite often",
              "Sometimes",
              "Not really"
            ]
          },
          {
            "q": "You can imagine what it might be like to be in the other person’s situation",
            "opts": [
              "Easily",
              "Sometimes",
              "With difficulty"
            ]
          },
          {
            "q": "You notice changes in tone, expression or body language",
            "opts": [
              "Yes, naturally",
              "Sometimes",
              "I often miss them"
            ]
          },
          {
            "q": "Other people’s joy or distress affects you",
            "opts": [
              "I feel it quite clearly",
              "Sometimes",
              "Not much"
            ]
          },
          {
            "q": "When someone is struggling, you naturally want to be supportive",
            "opts": [
              "Yes",
              "Sometimes",
              "I tend to stay back"
            ]
          },
          {
            "q": "You can tell when someone is pretending to be fine",
            "opts": [
              "Often",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "When someone is speaking, you mostly...",
            "opts": [
              "Listen fully",
              "Listen but also think of your reply",
              "Find it hard to stay with them"
            ]
          },
          {
            "q": "You adjust how you respond based on how the other person is feeling",
            "opts": [
              "Yes",
              "Sometimes",
              "Not really"
            ]
          },
          {
            "q": "People have told you that you understand them well",
            "opts": [
              "Yes",
              "Sometimes",
              "Rarely or never"
            ]
          },
          {
            "q": "You feel a sense of connection when others share something real",
            "opts": [
              "Often",
              "Sometimes",
              "Not particularly"
            ]
          },
          {
            "q": "You can stay present with someone who is emotional without needing to fix them immediately",
            "opts": [
              "Yes",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "You notice when your own mood is being affected by someone else’s mood",
            "opts": [
              "Yes",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "You find it easy to celebrate others’ success without comparison",
            "opts": [
              "Yes",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "You can disagree with someone while still understanding their feelings",
            "opts": [
              "Usually",
              "Sometimes",
              "Rarely"
            ]
          }
        ]
      },
      {
        "id": "eq",
        "title": "Emotional Intelligence (EQ)",
        "kind": "choice",
        "questions": [
          {
            "q": "You notice your emotions as they start to rise",
            "opts": [
              "Most of the time",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "You can feel a strong emotion without being completely taken over by it",
            "opts": [
              "Most of the time",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "You understand what usually triggers your emotional reactions",
            "opts": [
              "Yes, fairly well",
              "Somewhat",
              "Not really"
            ]
          },
          {
            "q": "You can express what you feel in a clear and appropriate way",
            "opts": [
              "Most of the time",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "Even after setbacks, you can find some motivation to continue",
            "opts": [
              "Usually",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "When there is disagreement or conflict, you can handle it constructively",
            "opts": [
              "Most of the time",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "You are able to pause before reacting when emotions are strong",
            "opts": [
              "Often",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "You learn something useful from emotional experiences",
            "opts": [
              "Often",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "You can stay reasonably focused on what matters even when feelings are intense",
            "opts": [
              "Most of the time",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "After emotional ups and downs, you regain a sense of balance",
            "opts": [
              "Fairly well",
              "It takes time",
              "With difficulty"
            ]
          },
          {
            "q": "You know the difference between a temporary feeling and something deeper",
            "opts": [
              "Usually",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "You can be kind to yourself when you are struggling emotionally",
            "opts": [
              "Most of the time",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "You notice early signs that your emotional balance is slipping",
            "opts": [
              "Usually",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "You can choose a better response even when you feel reactive",
            "opts": [
              "Often",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "You understand how your emotions affect the people around you",
            "opts": [
              "Yes",
              "Somewhat",
              "Not really"
            ]
          },
          {
            "q": "You can soothe yourself when emotions become intense",
            "opts": [
              "Usually",
              "Sometimes",
              "Rarely"
            ]
          },
          {
            "q": "You feel you are growing in how you handle emotions over time",
            "opts": [
              "Yes",
              "Somewhat",
              "Not really"
            ]
          }
        ]
      }
    ]
  }
];
