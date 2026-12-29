import React, { useEffect, useMemo, useRef, useState } from 'react';
import { RelatedGuidesBar } from '../components/RelatedGuidesBar.tsx';
import { safeJson } from '../utils/api.ts';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Download,
  FileText,
  Lock,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { MagneticButton } from '../components/LuxuryChrome.tsx';
import { ASSESSMENTS_DATA, AssessmentDefinition, AssessmentSection } from '../data/assessmentsData.ts';
import type { SavedAssessmentResult } from '../types.ts';
import { downloadAssessmentPdf } from '../utils/assessmentPdf.ts';

interface ParticipantInfo {
  name: string;
  dob: string;
  age: string;
  gender: string;
  location: string;
  contact: string;
  allergies: string;
  notes: string;
}

const EMPTY_PARTICIPANT: ParticipantInfo = {
  name: '',
  dob: '',
  age: '',
  gender: '',
  location: '',
  contact: '',
  allergies: '',
  notes: '',
};

interface StandardScoreRow {
  sectionId: string;
  title: string;
  score: number;
  answered: number;
  total: number;
  label: string;
}

interface AyurvedicReport {
  prakritiType: string;
  vataPct: number;
  pittaPct: number;
  kaphaPct: number;
  agniType: string;
  ojasPresent: number;
  ojasTotal: number;
  ojasStatus: string;
  saraRows: { group: string; present: number; total: number; pct: number; grade: string }[];
}

function getInterpretation(score: number): string {
  if (score >= 70) return 'Supportive';
  if (score >= 40) return 'Moderate';
  return 'Area for Care';
}

function computeStandardScores(
  assessment: AssessmentDefinition,
  selectedSections: string[],
  answers: Record<string, number>
): StandardScoreRow[] {
  return assessment.sections
    .filter((s) => selectedSections.includes(s.id))
    .map((sec) => {
      let total = 0;
      let answered = 0;
      sec.questions.forEach((q, qi) => {
        const key = `${sec.id}_${qi}`;
        if (typeof answers[key] === 'number') {
          let val = answers[key];
          if (assessment.scoringMode === 'direct_with_reverse' && sec.reverseScore) {
            val = q.opts.length - 1 - val;
          }
          total += val;
          answered += 1;
        }
      });

      const maxOpt = sec.questions[0]?.opts.length ? sec.questions[0].opts.length - 1 : 1;
      let score = 0;
      if (answered > 0) {
        if (assessment.scoringMode === 'direct_with_reverse') {
          score = Math.round((total / (answered * maxOpt)) * 100);
        } else {
          score = Math.round((1 - total / (answered * maxOpt)) * 100);
        }
      }

      return {
        sectionId: sec.id,
        title: sec.title,
        score,
        answered,
        total: sec.questions.length,
        label: answered === 0 ? 'Not answered' : getInterpretation(score),
      };
    });
}

function computeAyurvedicReport(
  assessment: AssessmentDefinition,
  answers: Record<string, number>
): AyurvedicReport {
  const prakSec = assessment.sections.find((s) => s.id === 'prakriti');
  const agniSec = assessment.sections.find((s) => s.id === 'agni');
  const ojasSec = assessment.sections.find((s) => s.id === 'ojas');
  const saraSec = assessment.sections.find((s) => s.id === 'sara');

  let vata = 0;
  let pitta = 0;
  let kapha = 0;
  prakSec?.questions.forEach((_, qi) => {
    const val = answers[`prakriti_${qi}`];
    if (val === 0) vata++;
    else if (val === 1) pitta++;
    else if (val === 2) kapha++;
  });
  const totalPrak = vata + pitta + kapha || 1;
  const vataPct = Math.round((vata / totalPrak) * 100);
  const pittaPct = Math.round((pitta / totalPrak) * 100);
  const kaphaPct = Math.round((kapha / totalPrak) * 100);

  let prakritiType = 'Mixed';
  const max = Math.max(vata, pitta, kapha);
  if (vata + pitta + kapha === 0) prakritiType = 'Incomplete';
  else if (vata === max && vata > pitta && vata > kapha) prakritiType = 'Vata Predominant';
  else if (pitta === max && pitta > vata && pitta > kapha) prakritiType = 'Pitta Predominant';
  else if (kapha === max && kapha > vata && kapha > pitta) prakritiType = 'Kapha Predominant';
  else if (vata === pitta && vata > kapha) prakritiType = 'Vata-Pitta';
  else if (pitta === kapha && pitta > vata) prakritiType = 'Pitta-Kapha';
  else if (vata === kapha && vata > pitta) prakritiType = 'Vata-Kapha';

  let vish = 0;
  let mand = 0;
  let sam = 0;
  let tik = 0;
  agniSec?.questions.forEach((_, qi) => {
    const val = answers[`agni_${qi}`];
    if (val === 0) vish++;
    else if (val === 1) mand++;
    else if (val === 2) sam++;
    else if (val === 3) tik++;
  });
  const agniMax = Math.max(vish, mand, sam, tik);
  let agniType = 'Mixed';
  if (vish + mand + sam + tik === 0) agniType = 'Incomplete';
  else if (vish === agniMax) agniType = 'Vishamagni';
  else if (mand === agniMax) agniType = 'Mandagni';
  else if (sam === agniMax) agniType = 'Samagni';
  else if (tik === agniMax) agniType = 'Tikshnagni';

  let ojasPresent = 0;
  const ojasTotal = ojasSec?.questions.length || 0;
  ojasSec?.questions.forEach((_, qi) => {
    if (answers[`ojas_${qi}`] === 1) ojasPresent++;
  });
  const ojasStatus =
    ojasPresent >= 6
      ? 'Possible Ojas Kshaya (low vitality signs prominent)'
      : ojasPresent >= 3
      ? 'Moderate Ojas status'
      : 'Good Ojas status (few deficiency signs)';

  const saraRows = (saraSec?.saraGroups || []).map((grp) => {
    let present = 0;
    grp.questions.forEach((_, qi) => {
      if (answers[`sara_${grp.group}_${qi}`] === 1) present++;
    });
    const pct = grp.questions.length ? Math.round((present / grp.questions.length) * 100) : 0;
    const grade = pct >= 70 ? 'Pravara (Excellent)' : pct >= 40 ? 'Madhyama (Moderate)' : 'Avara (Poor)';
    return { group: grp.group, present, total: grp.questions.length, pct, grade };
  });

  return {
    prakritiType,
    vataPct,
    pittaPct,
    kaphaPct,
    agniType,
    ojasPresent,
    ojasTotal,
    ojasStatus,
    saraRows,
  };
}

export const AssessmentsPage: React.FC = () => {
  const { navigate, customerUser, customerToken, showToast } = useStore();
  const isLoggedIn = Boolean(customerUser || customerToken);
  const runnerRef = useRef<HTMLDivElement>(null);

  const [selectedId, setSelectedId] = useState<string | null>(() => {
    const param = new URLSearchParams(window.location.search).get('test');
    return ASSESSMENTS_DATA.some((a) => a.id === param) ? (param as string) : null;
  });

  const active = useMemo(
    () => (selectedId ? ASSESSMENTS_DATA.find((a) => a.id === selectedId) || null : null),
    [selectedId]
  );

  // Runner State
  const [consentChecked, setConsentChecked] = useState(false);
  const [started, setStarted] = useState(false);
  const [selectedSections, setSelectedSections] = useState<string[]>([]);
  const [activeTab, setActiveTab] = useState<string>('');
  const [answers, setAnswers] = useState<Record<string, number>>({});
  const [questionNotes, setQuestionNotes] = useState<Record<string, string>>({});
  const [participant, setParticipant] = useState<ParticipantInfo>(() => ({
    ...EMPTY_PARTICIPANT,
    name: customerUser?.name || '',
  }));
  const [showReport, setShowReport] = useState(false);
  const [savedRecord, setSavedRecord] = useState<SavedAssessmentResult | null>(null);
  const [savingResult, setSavingResult] = useState(false);
  const [savedToAccount, setSavedToAccount] = useState(false);

  // Reset runner whenever assessment changes
  useEffect(() => {
    if (!active) return;
    const allSecIds = active.sections.map((s) => s.id);
    setConsentChecked(false);
    setStarted(false);
    setSelectedSections(allSecIds);
    setActiveTab(allSecIds[0] || '');
    setAnswers({});
    setQuestionNotes({});
    setShowReport(false);
    setSavedRecord(null);
    setSavedToAccount(false);
    setParticipant((prev) => ({
      ...EMPTY_PARTICIPANT,
      name: prev.name || customerUser?.name || '',
    }));
  }, [active?.id, customerUser?.name]);

  const handleSelectAssessment = (id: string) => {
    if (!isLoggedIn) {
      showToast('Please sign in to your account to access this assessment.');
      navigate('/account');
      return;
    }
    setSelectedId(id);
    const url = new URL(window.location.href);
    url.searchParams.set('test', id);
    window.history.replaceState({}, '', url.pathname + url.search);
    setTimeout(() => {
      runnerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 80);
  };

  const handleClose = () => {
    setSelectedId(null);
    const url = new URL(window.location.href);
    url.searchParams.delete('test');
    window.history.replaceState({}, '', url.pathname + url.search);
  };

  const handleToggleSection = (secId: string) => {
    setSelectedSections((prev) => {
      if (prev.includes(secId)) {
        if (prev.length === 1) {
          showToast('Keep at least one assessment section selected.');
          return prev;
        }
        return prev.filter((id) => id !== secId);
      }
      return [...prev, secId];
    });
  };

  const handleBegin = () => {
    if (!consentChecked) {
      showToast('Please confirm the informed reflection consent checkbox to begin.');
      return;
    }
    setStarted(true);
    setActiveTab(selectedSections[0] || active?.sections[0]?.id || '');
    setTimeout(() => {
      runnerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);
  };

  const activeSections = useMemo(
    () => (active ? active.sections.filter((s) => selectedSections.includes(s.id)) : []),
    [active, selectedSections]
  );

  const currentSection: AssessmentSection | null = useMemo(
    () => activeSections.find((s) => s.id === activeTab) || activeSections[0] || null,
    [activeSections, activeTab]
  );

  const currentSectionIdx = activeSections.findIndex((s) => s.id === currentSection?.id);

  // Compute completion progress
  const progress = useMemo(() => {
    if (!active) return { answered: 0, total: 0, pct: 0 };
    let total = 0;
    let answered = 0;
    activeSections.forEach((sec) => {
      if (sec.kind === 'sara' && sec.saraGroups) {
        sec.saraGroups.forEach((grp) => {
          grp.questions.forEach((_, qi) => {
            total++;
            if (typeof answers[`sara_${grp.group}_${qi}`] === 'number') answered++;
          });
        });
      } else {
        sec.questions.forEach((_, qi) => {
          total++;
          if (typeof answers[`${sec.id}_${qi}`] === 'number') answered++;
        });
      }
    });
    return { answered, total, pct: total ? Math.round((answered / total) * 100) : 0 };
  }, [active, activeSections, answers]);

  const standardScores = useMemo(() => {
    if (!active || active.scoringMode === 'ayurvedic' || !showReport) return [];
    return computeStandardScores(active, selectedSections, answers);
  }, [active, selectedSections, answers, showReport]);

  const ayurvedicReport = useMemo(() => {
    if (!active || active.scoringMode !== 'ayurvedic' || !showReport) return null;
    return computeAyurvedicReport(active, answers);
  }, [active, answers, showReport]);

  const handleSubmit = async () => {
    if (!active) return;
    if (progress.answered === 0) {
      showToast('Please select at least one response before generating your summary.');
      return;
    }

    const stdScores =
      active.scoringMode !== 'ayurvedic'
        ? computeStandardScores(active, selectedSections, answers)
        : undefined;
    const ayurRep =
      active.scoringMode === 'ayurvedic' ? computeAyurvedicReport(active, answers) : undefined;

    const summaryText = ayurRep
      ? `Prakriti: ${ayurRep.prakritiType} | Agni: ${ayurRep.agniType} | Ojas: ${ayurRep.ojasPresent}/${ayurRep.ojasTotal}`
      : (stdScores || []).map((s) => `${s.title}: ${s.score}%`).join(' • ');

    const localRecord: SavedAssessmentResult = {
      id: `local-${Date.now()}`,
      userId: customerUser?.id || null,
      userName: customerUser?.name || participant.name.trim() || 'Participant',
      userEmail: customerUser?.email,
      assessmentId: active.id,
      assessmentTitle: active.title,
      scoringMode: active.scoringMode,
      participant: {
        name: participant.name.trim() || customerUser?.name || 'Participant',
        dob: participant.dob.trim() || undefined,
        age: participant.age.trim() || undefined,
        gender: participant.gender.trim() || undefined,
        location: participant.location.trim() || undefined,
        contact: participant.contact.trim() || undefined,
        allergies: participant.allergies.trim() || undefined,
        notes: participant.notes.trim() || undefined,
      },
      summaryText,
      standardScores: stdScores,
      ayurvedicReport: ayurRep,
      createdAt: new Date().toISOString(),
    };

    setSavedRecord(localRecord);
    setShowReport(true);
    setTimeout(() => {
      runnerRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }, 60);

    setSavingResult(true);
    try {
      const headers: Record<string, string> = { 'Content-Type': 'application/json' };
      if (customerToken) headers.Authorization = `Bearer ${customerToken}`;
      const res = await fetch('/api/assessments/results', {
        method: 'POST',
        credentials: 'include',
        headers,
        body: JSON.stringify({
          assessmentId: active.id,
          assessmentTitle: active.title,
          scoringMode: active.scoringMode,
          summaryText,
          participant: localRecord.participant,
          standardScores: stdScores,
          ayurvedicReport: ayurRep,
        }),
      });
      if (res.ok) {
        const data = await safeJson<{ result?: any; savedToAccount?: boolean }>(res, {});
        if (data.result) setSavedRecord(data.result);
        setSavedToAccount(Boolean(data.savedToAccount));
        showToast(
          data.savedToAccount
            ? 'Assessment result saved to your Profile & Clinic Records.'
            : 'Assessment summary generated and recorded.',
        );
      }
    } catch {
      // Keep local summary usable even if network save fails
    } finally {
      setSavingResult(false);
    }
  };

  return (
    <div className="bg-transparent text-[#FFFFFF] pt-28 pb-24 min-h-screen px-4 sm:px-6">
      <div className="max-w-7xl mx-auto space-y-8">
        {/* Hero Header */}
        <div className="obsidian-glass rounded-[32px] p-7 sm:p-10 flex flex-col lg:flex-row lg:items-center justify-between gap-6 print:hidden">
          <div className="space-y-3 max-w-3xl">
            <p className="text-[11px] font-nav tracking-[0.24em] uppercase text-[#D4AF37] font-semibold flex items-center gap-2">
              <ClipboardCheck className="w-4 h-4" />
              Ayurvedic Self-Assessment Suite
            </p>
            <h1 className="font-editorial text-4xl sm:text-5xl font-medium leading-[1.08] text-[#FFFFFF]">
              Holistic <span className="italic text-[#E7D3A1]">Prakriti &amp; Wellness</span> Assessments
            </h1>
            <p className="text-sm sm:text-base text-[#E8DFD0]/90 font-light leading-relaxed">
              Explore 7 interactive self-assessments crafted around classical Ayurvedic principles — from Prakriti,
              Agni, and Ojas to Ahara, sleep, emotional balance, and family wellbeing. Select any assessment below to begin.
            </p>
          </div>
          <div className="shrink-0">
            <MagneticButton onClick={() => navigate('/consultations')} variant="gold">
              Book Consultation <ArrowRight className="w-4 h-4" />
            </MagneticButton>
          </div>
        </div>

        {/* Assessment Selector Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5 print:hidden">
          {ASSESSMENTS_DATA.map((item) => {
            const isActive = item.id === active?.id;
            const totalQs = item.sections.reduce(
              (acc, s) =>
                acc +
                s.questions.length +
                (s.saraGroups ? s.saraGroups.reduce((sa, g) => sa + g.questions.length, 0) : 0),
              0
            );
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleSelectAssessment(item.id)}
                className={`text-left obsidian-glass rounded-[28px] p-6 transition-all duration-300 border flex flex-col justify-between gap-5 group hover:-translate-y-1 ${
                  isActive
                    ? 'border-[#D4AF37]/75 shadow-[0_18px_42px_-14px_rgba(212,175,55,0.35)] bg-[#392448]/65'
                    : 'border-white/15 hover:border-[#D4AF37]/45'
                }`}
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center text-[10px] font-nav uppercase tracking-[0.2em] text-[#E7D3A1] bg-white/10 border border-white/15 px-3 py-1 rounded-full">
                      {item.badge}
                    </span>
                    <span className="inline-flex items-center gap-1 text-[11px] font-numeric text-[#B9A5CA]">
                      <Clock className="w-3.5 h-3.5" />
                      {item.estimatedTime}
                    </span>
                  </div>

                  <h2 className="font-editorial text-2xl sm:text-[26px] font-medium text-[#FFFFFF] leading-tight">
                    {item.title}
                  </h2>
                  <p className="text-xs sm:text-[13px] text-[#E8DFD0]/80 leading-relaxed font-light">
                    {item.subtitle}
                  </p>
                </div>

                <div className="pt-3 border-t border-white/10 flex items-center justify-between text-xs font-nav uppercase tracking-[0.16em]">
                  <span className="text-[#B9A5CA]">
                    {item.sections.length} Sections • {totalQs} Questions
                  </span>
                  <span
                    className={`inline-flex items-center gap-1.5 font-semibold transition-colors ${
                      isActive && isLoggedIn ? 'text-[#D4AF37]' : 'text-[#E7D3A1] group-hover:text-[#D4AF37]'
                    }`}
                  >
                    {!isLoggedIn ? (
                      <>
                        <Lock className="w-3.5 h-3.5" /> Sign in to Begin
                      </>
                    ) : isActive ? (
                      <>
                        Selected <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                      </>
                    ) : (
                      <>
                        Begin <ArrowRight className="w-3.5 h-3.5 transition-transform group-hover:translate-x-0.5" />
                      </>
                    )}
                  </span>
                </div>
              </button>
            );
          })}
        </div>

        {/* Sign-In Gate when not logged in */}
        {!isLoggedIn && (
          <div className="obsidian-glass rounded-[28px] p-6 sm:p-8 border border-[#D4AF37]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
            <div className="flex items-start gap-4">
              <span className="w-11 h-11 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-center text-[#D4AF37] shrink-0">
                <Lock className="w-5 h-5" />
              </span>
              <div className="space-y-1">
                <h2 className="font-editorial text-2xl text-[#FFFFFF]">
                  Sign in required to take assessments
                </h2>
                <p className="text-xs sm:text-sm text-[#E8DFD0]/85 leading-relaxed">
                  Please sign in or create an account so your assessment responses and downloadable PDF reports
                  are securely saved to your Profile.
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={() => navigate('/account')}
              className="min-h-[46px] px-6 py-2.5 plum-pill-btn text-xs font-nav uppercase tracking-[0.14em] font-semibold inline-flex items-center justify-center gap-2 shrink-0"
            >
              Sign In / Register <ArrowRight className="w-4 h-4" />
            </button>
          </div>
        )}

        {/* Active Assessment Runner (authenticated users only) */}
        {active && isLoggedIn && (
          <div ref={runnerRef} className="scroll-mt-28 space-y-6">
            {/* Runner Top Bar */}
            <div className="obsidian-glass rounded-[32px] p-6 sm:p-8 border border-[#D4AF37]/30 print:border-none print:bg-white print:text-[#24152F]">
              <div className="flex flex-wrap items-center justify-between gap-4 pb-6 border-b border-white/10 print:hidden">
                <div>
                  <p className="text-[11px] font-nav uppercase tracking-[0.22em] text-[#D4AF37] font-semibold">
                    {active.badge} • {active.estimatedTime}
                  </p>
                  <h2 className="font-editorial text-3xl sm:text-4xl font-medium text-[#FFFFFF] mt-1">
                    {active.title}
                  </h2>
                </div>

                <div className="flex items-center gap-2.5">
                  {started && (
                    <button
                      type="button"
                      onClick={() => {
                        setStarted(false);
                        setShowReport(false);
                        setAnswers({});
                        setQuestionNotes({});
                      }}
                      className="min-h-[40px] px-4 py-2 ivory-pill-btn text-[11px] font-nav uppercase tracking-[0.14em] font-semibold inline-flex items-center gap-1.5"
                    >
                      <RotateCcw className="w-3.5 h-3.5" /> Reset
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleClose}
                    className="min-h-[40px] px-4 py-2 ivory-pill-btn text-[11px] font-nav uppercase tracking-[0.14em] font-semibold inline-flex items-center gap-1.5"
                  >
                    <X className="w-3.5 h-3.5" /> Close
                  </button>
                </div>
              </div>

              {/* STEP 1: Disclaimer, Participant Details & Consent */}
              {!started && !showReport && (
                <div className="pt-6 space-y-8">
                  {/* Disclaimer Box */}
                  <div className="plum-card rounded-[24px] p-5 sm:p-6 border border-[#D4AF37]/25 space-y-2.5">
                    <div className="flex items-center gap-2 text-[#E7D3A1] font-nav text-xs uppercase tracking-[0.18em] font-semibold">
                      <ShieldCheck className="w-4 h-4 text-[#D4AF37]" />
                      {active.disclaimerTitle}
                    </div>
                    {active.disclaimerPoints.map((pt, idx) => (
                      <p key={idx} className="text-sm text-[#E8DFD0]/90 leading-relaxed font-light">
                        {pt}
                      </p>
                    ))}
                  </div>

                  {/* Participant Information */}
                  <div className="plum-card rounded-[24px] p-5 sm:p-6 border border-white/10 space-y-4">
                    <h3 className="font-editorial text-2xl text-[#FFFFFF]">
                      Participant <span className="italic text-[#E7D3A1]">Details</span>
                    </h3>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                      <div>
                        <label className="block text-[11px] font-nav uppercase tracking-[0.16em] text-[#B9A5CA] mb-1.5">
                          Full Name
                        </label>
                        <input
                          type="text"
                          value={participant.name}
                          onChange={(e) => setParticipant({ ...participant, name: e.target.value })}
                          placeholder="Your name (optional)"
                          className="w-full min-h-[44px] px-4 py-2.5 rounded-xl text-sm ivory-input"
                        />
                      </div>

                      {active.extraFields.includes('dob') && (
                        <div>
                          <label className="block text-[11px] font-nav uppercase tracking-[0.16em] text-[#B9A5CA] mb-1.5">
                            Date of Birth
                          </label>
                          <input
                            type="text"
                            value={participant.dob}
                            onChange={(e) => setParticipant({ ...participant, dob: e.target.value })}
                            placeholder="DD / MM / YYYY"
                            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl text-sm ivory-input"
                          />
                        </div>
                      )}

                      {active.extraFields.includes('age') && (
                        <div>
                          <label className="block text-[11px] font-nav uppercase tracking-[0.16em] text-[#B9A5CA] mb-1.5">
                            Child’s Age
                          </label>
                          <input
                            type="text"
                            value={participant.age}
                            onChange={(e) => setParticipant({ ...participant, age: e.target.value })}
                            placeholder="e.g. 9 years"
                            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl text-sm ivory-input"
                          />
                        </div>
                      )}

                      {active.extraFields.includes('gender') && (
                        <div>
                          <label className="block text-[11px] font-nav uppercase tracking-[0.16em] text-[#B9A5CA] mb-1.5">
                            Gender
                          </label>
                          <input
                            type="text"
                            value={participant.gender}
                            onChange={(e) => setParticipant({ ...participant, gender: e.target.value })}
                            placeholder="Optional"
                            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl text-sm ivory-input"
                          />
                        </div>
                      )}

                      {active.extraFields.includes('location') && (
                        <div>
                          <label className="block text-[11px] font-nav uppercase tracking-[0.16em] text-[#B9A5CA] mb-1.5">
                            City / Climate
                          </label>
                          <input
                            type="text"
                            value={participant.location}
                            onChange={(e) => setParticipant({ ...participant, location: e.target.value })}
                            placeholder="e.g. Ahmedabad, Dry"
                            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl text-sm ivory-input"
                          />
                        </div>
                      )}

                      {active.extraFields.includes('contact') && (
                        <div>
                          <label className="block text-[11px] font-nav uppercase tracking-[0.16em] text-[#B9A5CA] mb-1.5">
                            Contact (Optional)
                          </label>
                          <input
                            type="text"
                            value={participant.contact}
                            onChange={(e) => setParticipant({ ...participant, contact: e.target.value })}
                            placeholder="Phone or email"
                            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl text-sm ivory-input"
                          />
                        </div>
                      )}

                      {active.extraFields.includes('allergies') && (
                        <div>
                          <label className="block text-[11px] font-nav uppercase tracking-[0.16em] text-[#B9A5CA] mb-1.5">
                            Known Allergies / Sensitivities
                          </label>
                          <input
                            type="text"
                            value={participant.allergies}
                            onChange={(e) => setParticipant({ ...participant, allergies: e.target.value })}
                            placeholder="None or specify"
                            className="w-full min-h-[44px] px-4 py-2.5 rounded-xl text-sm ivory-input"
                          />
                        </div>
                      )}
                    </div>

                    {active.extraFields.includes('notes') && (
                      <div>
                        <label className="block text-[11px] font-nav uppercase tracking-[0.16em] text-[#B9A5CA] mb-1.5">
                          Context or Primary Goals
                        </label>
                        <textarea
                          rows={2}
                          value={participant.notes}
                          onChange={(e) => setParticipant({ ...participant, notes: e.target.value })}
                          placeholder="Share any context you'd like included in your printed summary..."
                          className="w-full min-h-[82px] px-4 py-3 rounded-xl text-sm ivory-input"
                        />
                      </div>
                    )}
                  </div>

                  {/* Section Selection */}
                  <div className="space-y-3">
                    <h3 className="font-editorial text-2xl text-[#FFFFFF]">
                      Select <span className="italic text-[#E7D3A1]">Sections</span> to Include
                    </h3>
                    <div className="flex flex-wrap gap-2.5">
                      {active.sections.map((sec) => {
                        const checked = selectedSections.includes(sec.id);
                        return (
                          <button
                            key={sec.id}
                            type="button"
                            onClick={() => handleToggleSection(sec.id)}
                            className={`px-4 py-2.5 rounded-full text-xs font-nav uppercase tracking-[0.14em] inline-flex items-center gap-2 border transition-all ${
                              checked
                                ? 'bg-[#D4AF37]/20 border-[#D4AF37] text-[#E7D3A1]'
                                : 'bg-white/5 border-white/15 text-[#B9A5CA] hover:bg-white/10'
                            }`}
                          >
                            <span
                              className={`w-4 h-4 rounded flex items-center justify-center border ${
                                checked ? 'bg-[#D4AF37] border-[#D4AF37] text-[#24152F]' : 'border-white/30'
                              }`}
                            >
                              {checked && <Check className="w-3 h-3 stroke-[3]" />}
                            </span>
                            {sec.title}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Consent & Start */}
                  <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                    <label className="flex items-start gap-3 cursor-pointer max-w-2xl group">
                      <input
                        type="checkbox"
                        checked={consentChecked}
                        onChange={(e) => setConsentChecked(e.target.checked)}
                        className="mt-1 h-4 w-4 accent-[#D4AF37] rounded cursor-pointer shrink-0"
                      />
                      <span className="text-xs sm:text-sm text-[#E8DFD0]/90 leading-relaxed group-hover:text-white transition-colors">
                        {active.consentText}
                      </span>
                    </label>

                    <button
                      type="button"
                      onClick={handleBegin}
                      className={`min-h-[48px] px-7 py-3 plum-pill-btn text-xs font-nav uppercase tracking-[0.14em] font-semibold shrink-0 inline-flex items-center justify-center gap-2 ${
                        !consentChecked ? 'opacity-65' : ''
                      }`}
                    >
                      Begin Assessment <ArrowRight className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              )}

              {/* STEP 2: Interactive Questionnaire */}
              {started && !showReport && currentSection && (
                <div className="pt-6 space-y-6">
                  {/* Progress Bar & Tabs */}
                  <div className="space-y-4">
                    <div className="flex items-center justify-between text-xs font-nav uppercase tracking-[0.16em]">
                      <span className="text-[#E7D3A1]">
                        Completion: <span className="font-numeric font-semibold">{progress.pct}%</span>
                      </span>
                      <span className="text-[#B9A5CA] font-numeric">
                        {progress.answered} / {progress.total} Questions Answered
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full rounded-full bg-gradient-to-r from-[#D4AF37] via-[#E7D3A1] to-[#D4AF37] transition-all duration-300"
                        style={{ width: `${progress.pct}%` }}
                      />
                    </div>

                    {/* Section Tabs */}
                    <div className="flex flex-wrap gap-2 pt-2">
                      {activeSections.map((sec) => {
                        const isTabActive = sec.id === currentSection.id;
                        return (
                          <button
                            key={sec.id}
                            type="button"
                            onClick={() => setActiveTab(sec.id)}
                            className={`px-4 py-2 rounded-full text-xs font-nav uppercase tracking-[0.14em] transition-all border ${
                              isTabActive
                                ? 'bg-[#D4AF37] text-[#24152F] border-[#D4AF37] font-semibold shadow-[0_8px_20px_-6px_rgba(212,175,55,0.45)]'
                                : 'bg-white/5 text-[#E8DFD0] border-white/15 hover:bg-white/10'
                            }`}
                          >
                            {sec.title}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Current Section Description */}
                  {currentSection.description && (
                    <p className="text-sm text-[#E8DFD0]/85 font-light italic">
                      {currentSection.description}
                    </p>
                  )}

                  {/* Questions List (Standard / Choice / Present-Absent) */}
                  {currentSection.kind !== 'sara' && (
                    <div className="space-y-4">
                      {currentSection.questions.map((item, qi) => {
                        const qKey = `${currentSection.id}_${qi}`;
                        const selectedOpt = answers[qKey];
                        return (
                          <div
                            key={qKey}
                            className="plum-card rounded-[24px] p-5 sm:p-6 border border-white/10 space-y-4"
                          >
                            <div className="flex items-start gap-3">
                              <span className="font-numeric text-xs font-semibold text-[#D4AF37] bg-[#D4AF37]/15 border border-[#D4AF37]/30 px-2.5 py-1 rounded-full shrink-0 mt-0.5">
                                {String(qi + 1).padStart(2, '0')}
                              </span>
                              <p className="text-[15px] sm:text-base text-[#FFFFFF] font-medium leading-snug">
                                {item.q}
                              </p>
                            </div>

                            <div className="flex flex-wrap gap-2.5 pl-0 sm:pl-10">
                              {item.opts.map((opt, oi) => {
                                const isChosen = selectedOpt === oi;
                                return (
                                  <button
                                    key={oi}
                                    type="button"
                                    onClick={() => setAnswers((prev) => ({ ...prev, [qKey]: oi }))}
                                    className={`px-4 py-2.5 rounded-full text-xs sm:text-[13px] transition-all border text-left ${
                                      isChosen
                                        ? 'bg-[#D4AF37] text-[#24152F] border-[#D4AF37] font-semibold shadow-[0_8px_20px_-6px_rgba(212,175,55,0.45)]'
                                        : 'bg-white/5 text-[#E8DFD0] border-white/15 hover:bg-white/12 hover:border-[#D4AF37]/45'
                                    }`}
                                  >
                                    {opt}
                                  </button>
                                );
                              })}
                            </div>

                            <div className="pl-0 sm:pl-10">
                              <input
                                type="text"
                                value={questionNotes[qKey] || ''}
                                onChange={(e) =>
                                  setQuestionNotes((prev) => ({ ...prev, [qKey]: e.target.value }))
                                }
                                placeholder="Optional note for this item..."
                                className="w-full bg-white/[0.04] border border-white/10 rounded-xl px-3.5 py-2 text-xs text-[#E8DFD0] placeholder:text-[#B9A5CA]/60 focus:outline-none focus:border-[#D4AF37]/60 transition-colors"
                              />
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  )}

                  {/* Sara Grouped Questions (Ayurvedic Assessment) */}
                  {currentSection.kind === 'sara' && currentSection.saraGroups && (
                    <div className="space-y-6">
                      {currentSection.saraGroups.map((grp) => (
                        <div key={grp.group} className="space-y-3">
                          <h3 className="font-editorial text-2xl text-[#E7D3A1] border-b border-white/10 pb-2">
                            {grp.group}
                          </h3>
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-3.5">
                            {grp.questions.map((item, qi) => {
                              const qKey = `sara_${grp.group}_${qi}`;
                              const selectedOpt = answers[qKey];
                              return (
                                <div
                                  key={qKey}
                                  className="plum-card rounded-[20px] p-4 border border-white/10 flex flex-col justify-between gap-3"
                                >
                                  <p className="text-sm text-[#FFFFFF] leading-snug">{item.q}</p>
                                  <div className="flex gap-2">
                                    {item.opts.map((opt, oi) => {
                                      const isChosen = selectedOpt === oi;
                                      return (
                                        <button
                                          key={oi}
                                          type="button"
                                          onClick={() =>
                                            setAnswers((prev) => ({ ...prev, [qKey]: oi }))
                                          }
                                          className={`flex-1 py-2 px-3 rounded-full text-xs transition-all border ${
                                            isChosen
                                              ? 'bg-[#D4AF37] text-[#24152F] border-[#D4AF37] font-semibold'
                                              : 'bg-white/5 text-[#E8DFD0] border-white/15 hover:bg-white/10'
                                          }`}
                                        >
                                          {opt}
                                        </button>
                                      );
                                    })}
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Section Footer Navigation */}
                  <div className="pt-6 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                    <button
                      type="button"
                      disabled={currentSectionIdx <= 0}
                      onClick={() => setActiveTab(activeSections[currentSectionIdx - 1].id)}
                      className="min-h-[44px] px-5 py-2.5 ivory-pill-btn text-xs font-nav uppercase tracking-[0.14em] font-semibold inline-flex items-center gap-2 disabled:opacity-40"
                    >
                      <ArrowLeft className="w-3.5 h-3.5" /> Previous Section
                    </button>

                    <div className="flex items-center gap-3">
                      {currentSectionIdx < activeSections.length - 1 ? (
                        <button
                          type="button"
                          onClick={() => setActiveTab(activeSections[currentSectionIdx + 1].id)}
                          className="min-h-[46px] px-6 py-2.5 plum-pill-btn text-xs font-nav uppercase tracking-[0.14em] font-semibold inline-flex items-center gap-2"
                        >
                          Next Section <ArrowRight className="w-3.5 h-3.5" />
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={handleSubmit}
                          className="min-h-[46px] px-6 py-2.5 plum-pill-btn text-xs font-nav uppercase tracking-[0.14em] font-semibold inline-flex items-center gap-2"
                        >
                          <FileText className="w-4 h-4" /> Generate Wellness Summary
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 3: Generated Summary Report */}
              {showReport && (
                <div className="pt-6 space-y-8">
                  <div className="flex flex-wrap items-center justify-between gap-4">
                    <div className="flex items-center gap-3">
                      <span className="w-10 h-10 rounded-full bg-[#D4AF37]/20 border border-[#D4AF37]/50 flex items-center justify-center text-[#D4AF37]">
                        <CheckCircle2 className="w-5 h-5" />
                      </span>
                      <div>
                        <p className="text-[11px] font-nav uppercase tracking-[0.2em] text-[#D4AF37] print:text-[#392448]">
                          Wellness Summary Report
                        </p>
                        <h3 className="font-editorial text-2xl sm:text-3xl text-[#FFFFFF] print:text-[#24152F]">
                          Summary for {participant.name.trim() || 'Participant'}
                        </h3>
                      </div>
                    </div>

                    <div className="flex flex-wrap items-center gap-2.5 print:hidden">
                      <button
                        type="button"
                        onClick={() => setShowReport(false)}
                        className="min-h-[42px] px-5 py-2 ivory-pill-btn text-xs font-nav uppercase tracking-[0.14em] font-semibold inline-flex items-center gap-2"
                      >
                        <ArrowLeft className="w-3.5 h-3.5" /> Edit Responses
                      </button>
                      <button
                        type="button"
                        onClick={() => savedRecord && downloadAssessmentPdf(savedRecord)}
                        className="min-h-[42px] px-5 py-2 plum-pill-btn text-xs font-nav uppercase tracking-[0.14em] font-semibold inline-flex items-center gap-2"
                      >
                        <Download className="w-3.5 h-3.5" /> Download PDF
                      </button>
                    </div>
                  </div>

                  {/* Save Status Banner */}
                  <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#E7D3A1] bg-[#D4AF37]/10 border border-[#D4AF37]/25 rounded-2xl px-4 py-2.5">
                    <span>
                      {savingResult
                        ? 'Saving assessment result...'
                        : savedToAccount
                        ? 'Saved to your Profile → Assessment Results so you can download this PDF anytime.'
                        : customerUser
                        ? 'Assessment result recorded for your account.'
                        : 'Assessment recorded. Sign in to save future results to your Profile history.'}
                    </span>
                    {savedToAccount && (
                      <button
                        type="button"
                        onClick={() => navigate('/account')}
                        className="underline text-[#D4AF37] hover:text-white font-semibold"
                      >
                        View in Profile
                      </button>
                    )}
                  </div>

                  {/* Participant Snapshot */}
                  {(participant.dob ||
                    participant.age ||
                    participant.gender ||
                    participant.location ||
                    participant.allergies ||
                    participant.notes) && (
                    <div className="plum-card rounded-[24px] p-5 border border-white/10 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs text-[#E8DFD0] print:border-[#E8DFD0] print:text-[#24152F]">
                      {participant.dob && (
                        <div>
                          <span className="text-[#B9A5CA] uppercase tracking-wider">DOB:</span>{' '}
                          {participant.dob}
                        </div>
                      )}
                      {participant.age && (
                        <div>
                          <span className="text-[#B9A5CA] uppercase tracking-wider">Age:</span>{' '}
                          {participant.age}
                        </div>
                      )}
                      {participant.gender && (
                        <div>
                          <span className="text-[#B9A5CA] uppercase tracking-wider">Gender:</span>{' '}
                          {participant.gender}
                        </div>
                      )}
                      {participant.location && (
                        <div>
                          <span className="text-[#B9A5CA] uppercase tracking-wider">Location:</span>{' '}
                          {participant.location}
                        </div>
                      )}
                      {participant.allergies && (
                        <div>
                          <span className="text-[#B9A5CA] uppercase tracking-wider">Allergies:</span>{' '}
                          {participant.allergies}
                        </div>
                      )}
                      {participant.notes && (
                        <div className="sm:col-span-2 lg:col-span-3">
                          <span className="text-[#B9A5CA] uppercase tracking-wider">Notes:</span>{' '}
                          {participant.notes}
                        </div>
                      )}
                    </div>
                  )}

                  {/* Standard Percentage Score Cards */}
                  {active.scoringMode !== 'ayurvedic' && (
                    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                      {standardScores.map((row) => (
                        <div
                          key={row.sectionId}
                          className="plum-card rounded-[24px] p-5 border border-white/12 space-y-3 print:border-[#E8DFD0]"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <h4 className="font-editorial text-xl text-[#FFFFFF] print:text-[#24152F]">
                              {row.title}
                            </h4>
                            <span className="font-numeric text-xl font-semibold text-[#D4AF37] print:text-[#392448]">
                              {row.score}%
                            </span>
                          </div>
                          <div className="h-2 w-full rounded-full bg-white/10 overflow-hidden print:bg-gray-200">
                            <div
                              className="h-full rounded-full bg-gradient-to-r from-[#D4AF37] to-[#E7D3A1]"
                              style={{ width: `${row.score}%` }}
                            />
                          </div>
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-[#E7D3A1] font-medium print:text-[#392448]">
                              {row.label}
                            </span>
                            <span className="text-[#B9A5CA] font-numeric">
                              {row.answered}/{row.total} answered
                            </span>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Ayurvedic Report Layout */}
                  {active.scoringMode === 'ayurvedic' && ayurvedicReport && (
                    <div className="space-y-6">
                      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                        {/* Prakriti Card */}
                        <div className="plum-card rounded-[24px] p-5 border border-[#D4AF37]/30 space-y-3">
                          <p className="text-[11px] font-nav uppercase tracking-[0.18em] text-[#D4AF37]">
                            Prakriti Tendency
                          </p>
                          <h4 className="font-editorial text-2xl text-[#FFFFFF]">
                            {ayurvedicReport.prakritiType}
                          </h4>
                          <div className="space-y-2 text-xs font-numeric">
                            {[
                              { label: 'Vata', pct: ayurvedicReport.vataPct },
                              { label: 'Pitta', pct: ayurvedicReport.pittaPct },
                              { label: 'Kapha', pct: ayurvedicReport.kaphaPct },
                            ].map((d) => (
                              <div key={d.label} className="space-y-1">
                                <div className="flex justify-between text-[#E8DFD0]">
                                  <span>{d.label}</span>
                                  <span>{d.pct}%</span>
                                </div>
                                <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                                  <div
                                    className="h-full rounded-full bg-[#D4AF37]"
                                    style={{ width: `${d.pct}%` }}
                                  />
                                </div>
                              </div>
                            ))}
                          </div>
                        </div>

                        {/* Agni Card */}
                        <div className="plum-card rounded-[24px] p-5 border border-white/12 space-y-3 flex flex-col justify-between">
                          <div>
                            <p className="text-[11px] font-nav uppercase tracking-[0.18em] text-[#D4AF37]">
                              Agni (Digestive Fire)
                            </p>
                            <h4 className="font-editorial text-2xl text-[#FFFFFF] mt-1">
                              {ayurvedicReport.agniType}
                            </h4>
                          </div>
                          <p className="text-xs text-[#E8DFD0]/80 leading-relaxed">
                            Reflects your current digestive rhythm and metabolic steadiness across meals.
                          </p>
                        </div>

                        {/* Ojas Card */}
                        <div className="plum-card rounded-[24px] p-5 border border-white/12 space-y-3 flex flex-col justify-between">
                          <div>
                            <p className="text-[11px] font-nav uppercase tracking-[0.18em] text-[#D4AF37]">
                              Ojas (Vitality Reserve)
                            </p>
                            <h4 className="font-editorial text-xl text-[#FFFFFF] mt-1">
                              {ayurvedicReport.ojasStatus}
                            </h4>
                          </div>
                          <p className="text-xs text-[#B9A5CA] font-numeric">
                            {ayurvedicReport.ojasPresent} / {ayurvedicReport.ojasTotal} deficiency signs noted
                          </p>
                        </div>
                      </div>

                      {/* Sara Table */}
                      {ayurvedicReport.saraRows.length > 0 && (
                        <div className="plum-card rounded-[24px] p-5 border border-white/12 space-y-4">
                          <h4 className="font-editorial text-2xl text-[#FFFFFF]">
                            Dhatu <span className="italic text-[#E7D3A1]">Sara</span> Tissue Evaluation
                          </h4>
                          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                            {ayurvedicReport.saraRows.map((row) => (
                              <div
                                key={row.group}
                                className="rounded-2xl bg-white/[0.04] border border-white/10 p-3.5 space-y-1.5"
                              >
                                <p className="text-xs font-nav uppercase tracking-[0.12em] text-[#E7D3A1]">
                                  {row.group}
                                </p>
                                <p className="font-numeric text-lg font-semibold text-[#FFFFFF]">
                                  {row.pct}%{' '}
                                  <span className="text-xs font-normal text-[#B9A5CA]">
                                    ({row.present}/{row.total})
                                  </span>
                                </p>
                                <p className="text-xs text-[#D4AF37]">{row.grade}</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

                  {/* Clinical Disclaimer & Consultation CTA */}
                  <div className="pt-5 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <p className="text-xs text-[#B9A5CA] max-w-2xl leading-relaxed">
                      Indicative self-reflection only. For an authentic Prakriti analysis and tailored herbal
                      guidance, share this summary during a consultation with an Atmiya Ayurveda Vaidya.
                    </p>
                    <div className="print:hidden shrink-0">
                      <MagneticButton onClick={() => navigate('/consultations')} variant="gold">
                        Book Consultation to Review <ArrowRight className="w-4 h-4" />
                      </MagneticButton>
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        <RelatedGuidesBar
          className="mt-8 max-w-5xl mx-auto"
          heading="Daily Routine Guides"
          paths={['/guides/dinacharya']}
        />
      </div>
    </div>
  );
};
