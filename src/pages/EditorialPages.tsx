import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Calendar,
  CheckCircle2,
  Clock,
  Download,
  ExternalLink,
  Instagram,
  Lock,
  Mail,
  MapPin,
  MessageCircle,
  Phone,
  Sparkles,
  X,
} from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import {
  DEFAULT_ABOUT_US_CONFIG,
  DEFAULT_POLICIES_CONTENT,
  POLICY_PAGES_META,
} from '../data/aboutDefaults.ts';
import { formatClinicAddress, formatClinicHours } from '../utils/display.ts';
import { trackEvent } from '../utils/analytics.ts';
import ivoryBotanicalMortarImg from '../assets/images/ivory_botanical_mortar_1796381905902.jpg';
import { AeoFaqSection } from '../components/AeoFaqSection.tsx';
import { BotanicalDivider, DoctorPortraitFrame } from '../components/BotanicalArt.tsx';
import { ConsultationForm } from '../components/ConsultationForm.tsx';
import { GoldSeparator, MagneticButton } from '../components/LuxuryChrome.tsx';
import { RelatedGuidesBar } from '../components/RelatedGuidesBar.tsx';
import { GUIDE_PAGES, GUIDE_REVIEWS, isGuideApproved } from '../seo/guidesRegistry.ts';

export const PhilosophyPage: React.FC = () => {
  const { navigate, settings, doctors } = useStore();
  const about = { ...DEFAULT_ABOUT_US_CONFIG, ...(settings.aboutUs || {}) };
  const impactStats =
    settings.impactStats && settings.impactStats.length > 0
      ? settings.impactStats
      : [
          { id: 'happy', value: '10K+', label: 'Happy Patients' },
          { id: 'cities', value: '35+', label: 'Cities Served' },
          { id: 'assoc', value: '12+', label: 'Associations' },
          { id: 'exp', value: '15+', label: 'Years Experience' },
        ];
  const docSahaj = doctors.find((d) => d.id === 'doc-sahaj') || doctors[0];
  const docPranita = doctors.find((d) => d.id === 'doc-pranita') || doctors[1];

  return (
    <div className="bg-transparent text-[#FFFFFF] pt-28 pb-24 min-h-screen px-4 sm:px-6">
      <div className="max-w-7xl mx-auto space-y-12 sm:space-y-14">
        {/* 1. Editorial Hero */}
        <div className="obsidian-glass rounded-[32px] p-7 sm:p-11 lg:p-12 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-8 space-y-5">
            <p className="text-[11px] font-nav tracking-[0.24em] uppercase text-[#D4AF37] font-semibold">
              {about.eyebrow}
            </p>
            <h1 className="font-editorial text-4xl sm:text-5xl lg:text-6xl font-medium text-[#FFFFFF] leading-[1.06]">
              {about.heroTitle}{' '}
              <span className="italic text-[#E7D3A1]">{about.heroTitleAccent}</span>
            </h1>
            <p className="text-base sm:text-lg text-[#E2DFEB] leading-relaxed max-w-3xl">
              {about.heroSubtitle}
            </p>
            <div className="flex flex-wrap items-center gap-3 pt-1">
              <MagneticButton onClick={() => navigate('/consultations')} variant="gold">
                <span>Book a Consultation</span>
                <ArrowRight className="w-4 h-4" />
              </MagneticButton>
              <a
                href="https://wa.me/919769365699?text=Namaste%20Atmiya%20Ayurveda,%20I%20would%20like%20to%20enquire%20about%20a%20consultation."
                target="_blank"
                rel="noopener noreferrer"
                className="min-h-[48px] px-6 py-3 ivory-pill-btn text-xs font-nav tracking-[0.1em] uppercase font-semibold inline-flex items-center gap-2"
              >
                <MessageCircle className="w-4 h-4 text-[#E7D3A1]" />
                <span>WhatsApp Clinic</span>
              </a>
            </div>
          </div>
          <div className="lg:col-span-4 rounded-2xl overflow-hidden border border-white/20 aspect-[4/3] shadow-[0_24px_60px_-20px_rgba(0,0,0,0.6)]">
            <img
              src={ivoryBotanicalMortarImg}
              alt="Atmiya Ayurveda classical botanical preparation"
              className="w-full h-full object-cover"
            />
          </div>
        </div>

        {/* 2. Clinical Impact Metrics */}
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5">
          {impactStats.map((stat) => (
            <div
              key={stat.id}
              className="obsidian-glass rounded-[24px] p-5 sm:p-6 text-center space-y-1"
            >
              <p className="font-editorial text-3xl sm:text-4xl font-semibold text-[#E7D3A1] font-numeric">
                {stat.value}
              </p>
              <p className="text-xs font-nav uppercase tracking-[0.16em] text-[#D6D1E0]">
                {stat.label}
              </p>
            </div>
          ))}
        </div>

        {/* 3. Who We Are & Why We're Unique */}
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-7 items-stretch">
          <div className="lg:col-span-7 obsidian-glass rounded-[28px] p-7 sm:p-9 space-y-4">
            <p className="text-[11px] font-nav uppercase tracking-[0.22em] text-[#D4AF37] font-semibold">
              {about.whoWeAreHeading}
            </p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-medium text-[#FFFFFF]">
              {about.whoWeAreTitle}
            </h2>
            <div className="space-y-4 text-sm sm:text-base text-[#E2DFEB] leading-relaxed">
              {about.whoWeAreBody
                .split(/\n{2,}/)
                .map((p) => p.trim())
                .filter(Boolean)
                .map((paragraph, idx) => (
                  <p key={idx}>{paragraph}</p>
                ))}
            </div>
          </div>

          <div className="lg:col-span-5 obsidian-glass rounded-[28px] p-7 sm:p-9 space-y-5">
            <p className="text-[11px] font-nav uppercase tracking-[0.22em] text-[#D4AF37] font-semibold">
              {about.uniqueHeading}
            </p>
            <div className="space-y-4">
              {about.uniquePoints.map((pt, idx) => (
                <div
                  key={idx}
                  className="rounded-2xl bg-white/[0.04] border border-white/15 p-4 space-y-1.5"
                >
                  <h3 className="font-editorial text-xl font-semibold text-[#E7D3A1]">
                    {pt.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#D6D1E0] leading-relaxed">{pt.body}</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        <BotanicalDivider />

        {/* 4. How a Consultation Unfolds */}
        <div className="space-y-6">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <p className="text-[11px] font-nav uppercase tracking-[0.24em] text-[#D4AF37] font-semibold">
              A Visit Usually Goes Like This
            </p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-medium text-[#FFFFFF]">
              {about.consultationStepsHeading}
            </h2>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-4">
            {about.consultationSteps.map((step, idx) => (
              <div
                key={idx}
                className="obsidian-glass rounded-[24px] p-5 sm:p-6 space-y-3 flex flex-col justify-between"
              >
                <div className="space-y-2.5">
                  <span className="inline-flex items-center justify-center w-8 h-8 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/40 text-xs font-numeric font-bold text-[#E7D3A1]">
                    0{idx + 1}
                  </span>
                  <h3 className="font-editorial text-xl font-semibold text-[#FFFFFF]">
                    {step.title}
                  </h3>
                  <p className="text-xs sm:text-sm text-[#D6D1E0] leading-relaxed">{step.body}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 5. Our Doctors (Detailed Clinical Biographies) */}
        <div className="space-y-6">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <p className="text-[11px] font-nav uppercase tracking-[0.24em] text-[#D4AF37] font-semibold">
              Clinic Leadership
            </p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-medium text-[#FFFFFF]">
              Meet Our Physicians
            </h2>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-7">
            {[
              {
                doc: docSahaj,
                fallbackName: 'Dr. Sahaj Shah',
                fallbackInitials: 'SS',
                fallbackCreds: 'B.A.M.S., M.S. Surgery (Ayurveda) · Co-founder',
                bio: about.sahajBio,
              },
              {
                doc: docPranita,
                fallbackName: 'Dr. Pranita Shah',
                fallbackInitials: 'PS',
                fallbackCreds: 'B.A.M.S., M.D. Kayachikitsa · Co-founder',
                bio: about.pranitaBio,
              },
            ].map(({ doc, fallbackName, fallbackInitials, fallbackCreds, bio }) => (
              <article
                key={doc?.id || fallbackName}
                className="obsidian-glass rounded-[28px] p-6 sm:p-8 flex flex-col gap-6"
              >
                <div className="flex flex-col sm:flex-row gap-5 items-start sm:items-center">
                  <div className="w-28 sm:w-32 shrink-0">
                    <DoctorPortraitFrame
                      name={doc?.name || fallbackName}
                      photoUrl={doc?.photoUrl ?? null}
                      initials={fallbackInitials}
                    />
                  </div>
                  <div className="space-y-1.5">
                    <p className="text-[11px] font-nav uppercase tracking-[0.18em] text-[#D4AF37] font-semibold">
                      {doc?.qualifications?.join(' · ') || fallbackCreds}
                    </p>
                    <h3 className="font-editorial text-2xl sm:text-3xl font-semibold text-[#FFFFFF]">
                      {doc?.name || fallbackName}
                    </h3>
                    <p className="text-xs text-[#D6D1E0]">{doc?.title || doc?.role || ''}</p>
                  </div>
                </div>

                <div className="space-y-3 text-sm text-[#E2DFEB] leading-relaxed">
                  {bio
                    .split(/\n{2,}/)
                    .map((p) => p.trim())
                    .filter(Boolean)
                    .map((paragraph, idx) => (
                      <p key={idx}>{paragraph}</p>
                    ))}
                </div>

                <div className="pt-2 mt-auto">
                  <button
                    type="button"
                    onClick={() => navigate('/consultations')}
                    className="min-h-[42px] px-5 py-2.5 plum-pill-btn text-xs font-nav uppercase tracking-[0.1em] font-semibold inline-flex items-center gap-2"
                  >
                    <Calendar className="w-3.5 h-3.5" />
                    <span>Book with {doc?.name?.split(' ')[1] ? `Dr. ${doc.name.split(' ')[1]}` : fallbackName}</span>
                  </button>
                </div>
              </article>
            ))}
          </div>
        </div>

        {/* 6. Vision & Mission */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-7">
          <div className="obsidian-glass rounded-[28px] p-7 sm:p-9 space-y-3 border border-[#D4AF37]/25">
            <p className="text-[11px] font-nav uppercase tracking-[0.22em] text-[#D4AF37] font-semibold">
              {about.visionTitle}
            </p>
            <p className="font-editorial text-2xl sm:text-3xl text-[#FFFFFF] leading-snug">
              {about.visionText}
            </p>
          </div>
          <div className="obsidian-glass rounded-[28px] p-7 sm:p-9 space-y-3 border border-[#D4AF37]/25">
            <p className="text-[11px] font-nav uppercase tracking-[0.22em] text-[#D4AF37] font-semibold">
              {about.missionTitle}
            </p>
            <p className="font-editorial text-2xl sm:text-3xl text-[#FFFFFF] leading-snug">
              {about.missionText}
            </p>
          </div>
        </div>

        {/* 7. Your First Consultation */}
        <div className="obsidian-glass rounded-[28px] p-7 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
          <div className="lg:col-span-5 space-y-3">
            <p className="text-[11px] font-nav uppercase tracking-[0.22em] text-[#D4AF37] font-semibold">
              What to Expect
            </p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-medium text-[#FFFFFF]">
              {about.firstVisitHeading}
            </h2>
            <p className="text-sm sm:text-base text-[#E2DFEB] leading-relaxed">
              {about.firstVisitIntro}
            </p>
          </div>
          <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
            {about.whatToExpect.map((item, idx) => (
              <div
                key={idx}
                className="rounded-2xl bg-white/[0.05] border border-white/15 p-4 flex items-start gap-3"
              >
                <CheckCircle2 className="w-4 h-4 text-[#D4AF37] shrink-0 mt-0.5" />
                <p className="text-xs sm:text-sm text-[#E2DFEB] leading-relaxed">{item}</p>
              </div>
            ))}
          </div>
        </div>

        {/* 8. Our Five-Point Process */}
        <div className="space-y-6">
          <div className="text-center max-w-2xl mx-auto space-y-2">
            <p className="text-[11px] font-nav uppercase tracking-[0.24em] text-[#D4AF37] font-semibold">
              Structured Clinical Care
            </p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-medium text-[#FFFFFF]">
              {about.fivePointHeading}
            </h2>
            <p className="text-sm text-[#D6D1E0]">{about.fivePointIntro}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {about.fivePointSteps.map((item, idx) => (
              <div key={idx} className="obsidian-glass rounded-[24px] p-6 space-y-2.5">
                <div className="flex items-center gap-2 text-[#E7D3A1]">
                  <Sparkles className="w-4 h-4 shrink-0" />
                  <h3 className="font-editorial text-2xl font-semibold text-[#FFFFFF]">
                    {item.title}
                  </h3>
                </div>
                <p className="text-xs sm:text-sm text-[#D6D1E0] leading-relaxed">{item.body}</p>
              </div>
            ))}
          </div>
        </div>

        {/* 9. Consultation Fees & Clinic Hours */}
        <div className="obsidian-glass rounded-[28px] p-7 sm:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-7 space-y-4">
            <p className="text-[11px] font-nav uppercase tracking-[0.22em] text-[#D4AF37] font-semibold">
              Transparent Consultation Structure
            </p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-medium text-[#FFFFFF]">
              {about.feesHeading}
            </h2>
            <p className="text-sm text-[#E2DFEB] leading-relaxed">{about.feesNote}</p>
            <div className="flex flex-wrap gap-2.5 pt-1">
              {about.feeTiers.map((tier, idx) => (
                <span
                  key={idx}
                  className="px-4 py-2 rounded-full bg-white/[0.08] border border-[#D4AF37]/35 text-xs font-nav text-[#E7D3A1]"
                >
                  {tier}
                </span>
              ))}
            </div>
          </div>

          <div className="lg:col-span-5 rounded-2xl bg-white/[0.05] border border-white/15 p-6 space-y-4">
            <div className="flex items-start gap-3">
              <Clock className="w-4 h-4 text-[#D4AF37] shrink-0 mt-1" />
              <div className="space-y-1">
                <p className="text-xs font-nav uppercase tracking-wider text-[#E7D3A1] font-semibold">
                  Clinic Hours
                </p>
                <p className="text-sm text-[#E2DFEB]">{formatClinicHours(settings.clinicHours)}</p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#D4AF37] shrink-0 mt-1" />
              <div className="space-y-1">
                <p className="text-xs font-nav uppercase tracking-wider text-[#E7D3A1] font-semibold">
                  Mumbai Clinics & Online
                </p>
                <p className="text-xs text-[#D6D1E0]">
                  {formatClinicAddress(settings.clinicAddress)}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-3 pt-1">
              <MagneticButton onClick={() => navigate('/consultations')} variant="gold">
                <span>Book a Consultation</span>
              </MagneticButton>
            </div>
          </div>
        </div>

        {/* 10. Why Choose Us */}
        <div className="space-y-6">
          <div className="text-center max-w-3xl mx-auto space-y-2">
            <p className="text-[11px] font-nav uppercase tracking-[0.24em] text-[#D4AF37] font-semibold">
              Care Planned Around You
            </p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-medium text-[#FFFFFF]">
              {about.whyChooseHeading}
            </h2>
            <p className="text-sm sm:text-base text-[#D6D1E0]">{about.whyChooseIntro}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
            {about.whyChoosePoints.map((pt, idx) => (
              <div key={idx} className="obsidian-glass rounded-[24px] p-6 space-y-2.5">
                <h3 className="font-editorial text-xl font-semibold text-[#E7D3A1]">{pt.title}</h3>
                <p className="text-xs sm:text-sm text-[#D6D1E0] leading-relaxed">{pt.body}</p>
              </div>
            ))}
          </div>

          <RelatedGuidesBar
            className="mt-10"
            heading="Clinical Education"
            paths={['/blogs/what-is-marma-therapy']}
          />
        </div>
      </div>
    </div>
  );
};

export const ConsultationsPage: React.FC = () => (
  <div className="bg-transparent text-[#FFFFFF] pt-28 pb-20 min-h-screen px-4 sm:px-6">
    <div className="max-w-7xl mx-auto space-y-10">
      <div className="obsidian-glass rounded-[28px] p-6 sm:p-9 lg:p-10 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
        <div className="lg:col-span-7 space-y-4">
          <p className="text-xs font-nav tracking-[0.22em] uppercase text-[#D4AF37] font-semibold">
            Atmiya Ayurveda · Consultations
          </p>
          <h1 className="font-editorial text-4xl sm:text-5xl lg:text-[3.25rem] font-medium text-[#FFFFFF] leading-[1.08]">
            Your Health. Your Journey.{' '}
            <span className="italic text-[#E7D3A1]">Your Ayurveda.</span>
          </h1>
          <p className="text-base text-[#E2DFEB] leading-relaxed max-w-2xl">
            Schedule an In-Person clinic visit in Andheri West, Mumbai or an Online Video
            Consultation with Dr. Sahaj S. Shah or Dr. Pranita S. Shah. Select your date and
            time slot below with instant Cashfree confirmation.
          </p>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-2">
            <div className="rounded-2xl bg-white/[0.06] border border-white/20 p-3.5">
              <p className="text-[10px] font-nav uppercase tracking-wider text-[#E7D3A1] font-semibold">
                In-Person Clinic
              </p>
              <p className="text-xl font-bold font-numeric text-[#FFFFFF] mt-0.5">₹1,500</p>
              <p className="text-[11px] text-[#D6D1E0] mt-0.5">First-Time · ₹500 Followup</p>
            </div>
            <div className="rounded-2xl bg-white/[0.06] border border-white/20 p-3.5">
              <p className="text-[10px] font-nav uppercase tracking-wider text-[#E7D3A1] font-semibold">
                Online Video
              </p>
              <p className="text-xl font-bold font-numeric text-[#FFFFFF] mt-0.5">₹1,000</p>
              <p className="text-[11px] text-[#D6D1E0] mt-0.5">First-Time · ₹350 Followup</p>
            </div>
            <div className="rounded-2xl bg-[#C82B52]/20 border border-[#D4AF37]/45 p-3.5 text-[#FFFFFF]">
              <p className="text-[10px] font-nav uppercase tracking-wider text-[#E7D3A1] font-semibold">
                Followup Appointments
              </p>
              <p className="text-xl font-bold font-numeric text-[#FFFFFF] mt-0.5">₹500 / ₹350</p>
              <p className="text-[11px] text-[#E2DFEB] mt-0.5">₹500 In-Person · ₹350 Video</p>
            </div>
          </div>

          <div className="flex flex-wrap gap-x-4 gap-y-2 pt-1">
            <a
              href="/nadi-pariksha-mumbai"
              className="text-xs font-nav uppercase tracking-[0.1em] text-[#E7D3A1] hover:text-[#FFFFFF] font-semibold inline-flex items-center gap-1.5"
            >
              <Sparkles className="w-3.5 h-3.5" strokeWidth={1.5} />
              Learn about Nadi Pariksha in Mumbai
            </a>
          </div>
        </div>

        <div className="lg:col-span-5">
          <div className="rounded-2xl overflow-hidden border border-white/20 bg-white/5 shadow-sm">
            <img
              src="/assets/atmiya/pulse-reading-marma.webp"
              alt="Traditional Ayurvedic pulse reading and consultation care at Atmiya Ayurveda"
              className="w-full h-60 sm:h-64 object-cover object-center"
            />
          </div>
        </div>
      </div>

      {/* Guided Booking Workspace + Clinical Care Notes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10 items-start">
        <div className="lg:col-span-8">
          <ConsultationForm />
        </div>

        <div className="lg:col-span-4 space-y-6">
          <div className="obsidian-glass rounded-[28px] p-6 sm:p-7 space-y-4">
            <p className="text-xs font-nav tracking-[0.2em] uppercase text-[#D4AF37] font-semibold">
              What Your Session Covers
            </p>
            <div className="space-y-2.5 text-sm">
              {[
                'Personalised Ayurvedic Prakriti & Vikriti assessment',
                'Nadi Pariksha — traditional Ayurvedic pulse evaluation (In-Person)',
                'Custom dietary, lifestyle & daily routine (Dinacharya) guidance',
                'Tailored classical herbal formulation recommendations',
                'Mindfulness & integrative supportive care',
                'Structured Followup Appointments (₹500 In-Person · ₹350 Video)',
              ].map((s) => (
                <p
                  key={s}
                  className="pb-2.5 border-b border-white/15 last:border-b-0 last:pb-0 text-xs sm:text-sm text-[#E2DFEB]"
                >
                  · {s}
                </p>
              ))}
            </div>

            {/* Contextual crawlable landing links */}
            <div className="flex flex-wrap gap-x-4 gap-y-2 pt-1">
              <a
                href="/ayurvedic-clinic-andheri-west"
                className="text-xs font-nav uppercase tracking-[0.1em] text-[#E7D3A1] hover:text-[#FFFFFF] font-semibold inline-flex items-center gap-1.5"
              >
                <MapPin className="w-3.5 h-3.5" strokeWidth={1.5} />
                Andheri West Clinic
              </a>
              <a
                href="/ayurvedic-clinic-malad-west"
                className="text-xs font-nav uppercase tracking-[0.1em] text-[#E7D3A1] hover:text-[#FFFFFF] font-semibold inline-flex items-center gap-1.5"
              >
                <MapPin className="w-3.5 h-3.5" strokeWidth={1.5} />
                Malad West Clinic
              </a>
              <a
                href="/nadi-pariksha-mumbai"
                className="text-xs font-nav uppercase tracking-[0.1em] text-[#E7D3A1] hover:text-[#FFFFFF] font-semibold inline-flex items-center gap-1.5"
              >
                <Sparkles className="w-3.5 h-3.5" strokeWidth={1.5} />
                Nadi Pariksha in Mumbai
              </a>
            </div>
          </div>

          <div className="obsidian-glass rounded-[28px] p-6 sm:p-7 space-y-3">
            <p className="text-xs font-nav tracking-[0.2em] uppercase text-[#D4AF37] font-semibold">
              Clinic Address &amp; Support
            </p>
            <p className="text-sm text-[#FFFFFF] font-semibold">
              Atmiya Ayurveda — Andheri West &amp; Malad West, Mumbai
            </p>
            <p className="text-xs text-[#D6D1E0] leading-relaxed">
              Once your appointment slot is booked, that time slot remains reserved until your
              appointment time (reopening only if cancelled or rescheduled) and an automated
              confirmation is delivered to your email. For enquiries, write to{' '}
              <a
                href="mailto:contact@atmiyaayurveda.com"
                className="text-[#E7D3A1] font-medium hover:underline"
              >
                contact@atmiyaayurveda.com
              </a>
              , call{' '}
              <a
                href="tel:+919769113556"
                onClick={() => trackEvent('phone_enquiry_click', { location: 'consultations' })}
                className="text-[#E7D3A1] font-medium hover:underline"
              >
                +91 97691 13556
              </a>{' '}
              or WhatsApp{' '}
              <a
                href="https://wa.me/919769365699"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackEvent('whatsapp_enquiry_click', { location: 'consultations' })}
                className="text-[#E7D3A1] font-medium hover:underline"
              >
                +91 97693 65699
              </a>
              .
            </p>
            <div className="pt-2 flex flex-wrap gap-2 text-xs">
              <a href="/online-consultation" className="text-[#E7D3A1] hover:underline">
                Online Consultation
              </a>
              <span className="text-white/30">·</span>
              <a href="/nadi-pariksha-mumbai" className="text-[#E7D3A1] hover:underline">
                Nadi Pariksha
              </a>
              <span className="text-white/30">·</span>
              <a href="/panchakarma-consultation" className="text-[#E7D3A1] hover:underline">
                Panchakarma
              </a>
              <span className="text-white/30">·</span>
              <a href="/ayurvedic-clinic-andheri-west" className="text-[#E7D3A1] hover:underline">
                Andheri West Clinic
              </a>
              <a href="/ayurvedic-clinic-malad-west" className="text-[#E7D3A1] hover:underline">
                Malad West Clinic
              </a>
            </div>
          </div>
        </div>
      </div>

      <div className="pt-8">
        <AeoFaqSection />
      </div>

      <RelatedGuidesBar
        heading="Visit Preparation Guides"
        paths={['/guides/first-ayurvedic-visit', '/guides/prepare-for-online-ayurvedic-visit', '/faqs']}
      />
    </div>
  </div>
);

export const DoctorsPage: React.FC = () => {
  const { doctors, navigate } = useStore();
  return (
    <div className="bg-transparent text-[#FFFFFF] pt-28 pb-20 min-h-screen px-4 sm:px-6">
      <div className="max-w-7xl mx-auto space-y-12">
        <div>
          <p className="text-xs font-nav tracking-[0.24em] uppercase text-[#D4AF37] font-semibold">
            Postgraduate Ayurvedic Physicians
          </p>
          <h1 className="font-editorial text-4xl sm:text-5xl font-medium text-[#FFFFFF] mt-1">
            Meet Our <span className="italic text-[#E7D3A1]">Doctors</span>
          </h1>
        </div>

        {/* Founders Portrait Card */}
        <div className="obsidian-glass rounded-[28px] p-6 sm:p-8 grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
          <div className="lg:col-span-4 aspect-square max-w-[320px] w-full mx-auto rounded-2xl overflow-hidden border border-white/20 bg-white/5">
            <img
              src="/assets/atmiya/atmiya-founders.webp"
              alt="Dr. Sahaj S. Shah and Dr. Pranita S. Shah — Founders of Atmiya Ayurveda"
              className="w-full h-full object-cover"
            />
          </div>
          <div className="lg:col-span-8 space-y-3">
            <p className="text-xs font-nav tracking-[0.18em] uppercase text-[#D4AF37] font-semibold">
              Clinical Leadership &amp; Founders
            </p>
            <h2 className="font-editorial text-3xl sm:text-4xl font-semibold text-[#FFFFFF]">
              Atmiya Ayurveda — Andheri West &amp; Malad West, Mumbai
            </h2>
            <p className="text-sm sm:text-base text-[#E2DFEB] leading-relaxed">
              Dr. Sahaj S. Shah and Dr. Pranita S. Shah co-founded Atmiya Ayurveda to preserve
              thoughtful, individualised Ayurvedic medicine—prioritising root-cause listening,
              Nadi Pariksha, and honest clinical continuity.
            </p>
          </div>
        </div>

        <div className="space-y-10">
          {doctors.map((doc) => (
            <div
              key={doc.id}
              className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-12 obsidian-glass rounded-[28px] p-6 sm:p-10 items-center"
            >
              <div className="lg:col-span-4">
                <DoctorPortraitFrame
                  photoUrl={doc.photoUrl}
                  name={doc.name}
                  initials={doc.name.includes('Sahaj') ? 'Dr. S.S.' : 'Dr. P.S.'}
                />
              </div>
              <div className="lg:col-span-8 space-y-5">
                <div>
                  <p className="text-xs font-nav tracking-[0.14em] uppercase text-[#D4AF37] font-semibold">
                    {doc.role}
                  </p>
                  <h2 className="font-editorial text-4xl font-semibold text-[#FFFFFF] mt-1">
                    {doc.name}
                  </h2>
                  <p className="text-sm font-nav text-[#E7D3A1]">{doc.title}</p>
                </div>

                <div className="border-y border-white/15 py-3 text-sm font-medium text-[#FFFFFF]">
                  {doc.qualifications.join(' · ')}
                </div>

                <p className="text-base text-[#E2DFEB] leading-relaxed">{doc.bio}</p>

                <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-[#D6D1E0]">
                  {doc.consultationFocus.map((f) => (
                    <li key={f}>· {f}</li>
                  ))}
                </ul>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="button"
                    onClick={() => navigate('/consultations')}
                    className="min-h-[44px] px-6 py-3 plum-pill-btn text-xs font-nav tracking-[0.1em] uppercase font-semibold"
                  >
                    Book a Consultation
                  </button>
                  <a
                    href={doc.id === 'doc-sahaj' ? '/doctors/dr-sahaj-shah' : '/doctors/dr-pranita-shah'}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(doc.id === 'doc-sahaj' ? '/doctors/dr-sahaj-shah' : '/doctors/dr-pranita-shah');
                    }}
                    className="min-h-[44px] px-5 py-3 rounded-full border border-white/25 bg-white/5 text-xs font-nav tracking-[0.08em] uppercase font-semibold text-[#E7D3A1] hover:border-[#D4AF37]/60 inline-flex items-center gap-1.5"
                  >
                    View Profile
                    <ArrowRight className="w-3.5 h-3.5" />
                  </a>
                </div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};

export const BlogsPage: React.FC = () => {
  const { articles, navigate } = useStore();
  const isPreview =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('preview') === '1';
  const guideArticles = GUIDE_PAGES.filter(
    (g) => g.kind === 'article' && (isPreview || isGuideApproved(g, GUIDE_REVIEWS)),
  );
  return (
    <div className="bg-transparent text-[#FFFFFF] pt-28 pb-32 lg:pb-20 min-h-screen px-4 sm:px-6">
      <div className="max-w-7xl mx-auto space-y-10">
        <div className="pb-4">
          <p className="text-xs font-nav tracking-[0.08em] text-[#D4AF37] font-medium">
            Ayurveda Education &amp; Clinical Perspectives
          </p>
          <h1 className="font-editorial text-4xl sm:text-5xl font-medium text-[#FFFFFF] mt-1">
            Ayurvedic <span className="text-[#E7D3A1]">Blogs</span>
          </h1>
          <p className="mt-2 text-sm text-[#D6D1E0] max-w-2xl">
            Educational essays and clinical perspectives exploring classical Ayurvedic principles,
            Nadi Pariksha, digestive balance, and mindful living.
          </p>
        </div>

        <GoldSeparator />

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {articles.map((art, idx) => (
            <article
              key={art.id}
              className="obsidian-glass obsidian-glass-interactive rounded-[24px] overflow-hidden flex flex-col justify-between p-6 sm:p-7 transition-[border-color,box-shadow,transform] duration-200 hover:border-[#D4AF37]/60"
            >
              <div>
                <div className="flex items-center justify-between gap-2 pb-4 border-b border-white/15">
                  <span className="text-xs font-nav font-medium text-[#E7D3A1] truncate">
                    {art.category}
                  </span>
                  <span className="text-xs font-numeric text-[#D6D1E0] shrink-0">
                    {String(idx + 1).padStart(2, '0')} · {art.readTime}
                  </span>
                </div>
                <h2 className="font-editorial text-2xl sm:text-3xl font-medium text-[#FFFFFF] mt-4 leading-snug">
                  {art.title}
                </h2>
                <p className="mt-3 text-sm text-[#D6D1E0] leading-relaxed">
                  {art.excerpt}
                </p>
              </div>
              <div className="pt-6">
                <button
                  type="button"
                  onClick={() => navigate(`/blogs/${art.slug}`)}
                  className="w-full pt-4 border-t border-white/15 inline-flex items-center justify-between text-xs font-nav font-medium text-[#FFFFFF] hover:text-[#E7D3A1] transition-colors"
                >
                  Read essay
                  <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                </button>
              </div>
            </article>
          ))}
        </div>

        {guideArticles.length > 0 && (
          <div className="pt-8 space-y-6">
            <GoldSeparator />
            <div>
              <p className="text-xs font-nav tracking-[0.08em] text-[#D4AF37] font-medium">
                {isPreview ? 'Draft Preview · Pending Physician Review' : 'Herb & Safety Education'}
              </p>
              <h2 className="font-editorial text-3xl font-medium text-[#FFFFFF] mt-1">
                Herb Safety &amp; Product Care Articles
              </h2>
            </div>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {guideArticles.map((g) => {
                const href = isPreview && g.requiresDoctorReview ? `${g.path}?preview=1` : g.path;
                return (
                  <article
                    key={g.path}
                    className="obsidian-glass obsidian-glass-interactive rounded-[24px] overflow-hidden flex flex-col justify-between p-6 sm:p-7 transition-[border-color,box-shadow,transform] duration-200 hover:border-[#D4AF37]/60"
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2 pb-4 border-b border-white/15">
                        <span className="text-xs font-nav font-medium text-[#E7D3A1] truncate">
                          {g.categoryLabel}
                        </span>
                      </div>
                      <h3 className="font-editorial text-2xl font-medium text-[#FFFFFF] mt-4 leading-snug">
                        {g.h1}
                      </h3>
                      <p className="mt-3 text-sm text-[#D6D1E0] leading-relaxed">
                        {g.metaDescription}
                      </p>
                    </div>
                    <div className="pt-6">
                      <a
                        href={href}
                        onClick={(e) => {
                          if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                            e.preventDefault();
                            navigate(href);
                          }
                        }}
                        className="w-full pt-4 border-t border-white/15 inline-flex items-center justify-between text-xs font-nav font-medium text-[#FFFFFF] hover:text-[#E7D3A1] transition-colors"
                      >
                        Read guide
                        <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
                      </a>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export const JournalPage: React.FC = () => {
  const { navigate, customerUser, customerToken } = useStore();
  const isLoggedIn = Boolean(customerUser || customerToken);
  const [journalOpen, setJournalOpen] = useState(true);
  return (
    <div className="bg-transparent text-[#FFFFFF] pt-28 pb-32 lg:pb-20 min-h-screen px-4 sm:px-6">
      <div className="max-w-7xl mx-auto space-y-10">
        <div className="pb-4">
          <p className="text-xs font-nav tracking-[0.08em] text-[#D4AF37] font-medium">
            Personal Reflection &amp; Daily Rhythm
          </p>
          <h1 className="font-editorial text-4xl sm:text-5xl font-medium text-[#FFFFFF] mt-1">
            Atmiya Ayurveda <span className="text-[#E7D3A1]">My Journal</span>
          </h1>
          <p className="mt-2 text-sm text-[#D6D1E0] max-w-2xl">
            Your private 32-page guided reflection journal with browser autosave, Royal Plum, Olive &amp; Gold,
            and Warm Ivory themes, A4 PDF print, and editable HTML download.
          </p>
        </div>

        <GoldSeparator />

        <section aria-labelledby="my-journal-heading" className="space-y-4">
          {!isLoggedIn ? (
            <div className="obsidian-glass rounded-[28px] p-6 sm:p-8 border border-[#D4AF37]/35 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
              <div className="flex items-start gap-4">
                <span className="w-11 h-11 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-center text-[#D4AF37] shrink-0">
                  <Lock className="w-5 h-5" />
                </span>
                <div className="space-y-1">
                  <h2 id="my-journal-heading" className="font-editorial text-2xl sm:text-3xl text-[#FFFFFF]">
                    Sign In to Open <span className="italic text-[#E7D3A1]">My Journal</span>
                  </h2>
                  <p className="text-xs sm:text-sm text-[#E8DFD0]/85 leading-relaxed max-w-2xl">
                    Sign in to unlock your private 32-page interactive journal with browser autosave,
                    theme switching, A4 PDF print, and editable HTML download.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => navigate('/account')}
                className="min-h-[46px] px-6 py-2.5 plum-pill-btn text-xs font-nav uppercase tracking-[0.14em] font-semibold inline-flex items-center justify-center gap-2 shrink-0"
              >
                Sign In to Open Journal <ArrowRight className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="space-y-5">
              <div className="obsidian-glass rounded-[28px] p-5 sm:p-7 border border-[#D4AF37]/30 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex items-start gap-3.5">
                  <span className="w-10 h-10 rounded-full bg-[#D4AF37]/15 border border-[#D4AF37]/40 flex items-center justify-center text-[#D4AF37] shrink-0 mt-0.5">
                    <BookOpen className="w-5 h-5" />
                  </span>
                  <div>
                    <h2 id="my-journal-heading" className="font-editorial text-2xl sm:text-3xl text-[#FFFFFF]">
                      Atmiya Ayurveda <span className="italic text-[#E7D3A1]">My Journal</span>
                    </h2>
                    <p className="text-xs text-[#D6D1E0] mt-0.5">
                      32-page guided reflection journal · Browser autosave · Switch palettes, print A4 PDF, or download an editable copy.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setJournalOpen((v) => !v)}
                    className="min-h-[42px] px-5 py-2 plum-pill-btn text-xs font-nav uppercase tracking-[0.12em] font-semibold inline-flex items-center gap-1.5"
                  >
                    {journalOpen ? (
                      <>
                        <X className="w-3.5 h-3.5" /> Close Journal
                      </>
                    ) : (
                      <>
                        <BookOpen className="w-3.5 h-3.5" /> Open My Journal
                      </>
                    )}
                  </button>
                  <a
                    href="/Atmiya_Ayurveda_Journal.html"
                    download="Atmiya_Ayurveda_Journal.html"
                    className="min-h-[42px] px-4 py-2 ivory-pill-btn text-xs font-nav uppercase tracking-[0.12em] font-semibold inline-flex items-center gap-1.5"
                  >
                    <Download className="w-3.5 h-3.5" /> Download Blank HTML
                  </a>
                  <a
                    href="/Atmiya_Ayurveda_Journal.html"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="min-h-[42px] px-4 py-2 ivory-pill-btn text-xs font-nav uppercase tracking-[0.12em] font-semibold inline-flex items-center gap-1.5"
                  >
                    <ExternalLink className="w-3.5 h-3.5" /> Fullscreen
                  </a>
                </div>
              </div>

              {journalOpen && (
                <div className="max-w-[900px] mx-auto rounded-[24px] overflow-hidden border border-[#D4AF37]/35 shadow-[0_24px_60px_-14px_rgba(0,0,0,0.85)] bg-[#eae0e1]">
                  <iframe
                    src="/Atmiya_Ayurveda_Journal.html"
                    title="Atmiya Ayurveda My Journal"
                    className="w-full h-[80vh] min-h-[680px] border-0 block"
                  />
                </div>
              )}
            </div>
          )}
        </section>
      </div>
    </div>
  );
};

export const ArticleDetailPage: React.FC<{ slug: string }> = ({ slug }) => {
  const { articles, navigate } = useStore();
  const article = articles.find((a) => a.slug === slug);

  if (!article) {
    return (
      <div className="bg-transparent text-[#FFFFFF] pt-32 pb-20 text-center px-6">
        <div className="max-w-lg mx-auto obsidian-glass rounded-[28px] p-10 space-y-4">
          <h1 className="font-editorial text-4xl text-[#FFFFFF]">Article Not Found</h1>
          <button
            type="button"
            onClick={() => navigate('/blogs')}
            className="min-h-[44px] px-6 py-3 plum-pill-btn text-xs font-nav uppercase tracking-[0.1em] font-semibold"
          >
            Back to Blogs
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="bg-transparent text-[#FFFFFF] pt-28 pb-20 min-h-screen px-4 sm:px-6">
      <article className="max-w-3xl mx-auto space-y-8">
        <button
          type="button"
          onClick={() => navigate('/blogs')}
          className="inline-flex items-center gap-2 text-xs font-nav uppercase tracking-[0.1em] text-[#E7D3A1] hover:text-[#FFFFFF] transition-colors font-semibold"
        >
          <ArrowLeft className="w-4 h-4" />
          Back to Blogs
        </button>

        <div className="obsidian-glass rounded-[28px] overflow-hidden">
          {article.imageUrl && (
            <div className="relative w-full aspect-[16/9] sm:aspect-[21/9] max-h-[460px] overflow-hidden bg-white/5 border-b border-white/15">
              <img
                src={article.imageUrl}
                alt={article.title}
                className="w-full h-full object-cover"
                loading="eager"
              />
            </div>
          )}

          <div className="p-7 sm:p-11 space-y-8">
            <header className="space-y-4 pb-6 border-b border-white/15">
              <p className="text-xs font-nav tracking-[0.14em] uppercase text-[#D4AF37] font-semibold">
                {article.category} · {article.publishedDate} · {article.readTime}
              </p>
              <h1 className="font-editorial text-4xl sm:text-5xl font-medium text-[#FFFFFF] leading-tight">
                {article.title}
              </h1>
              <p className="text-sm font-nav text-[#E7D3A1]">
                Author: {article.author} · Medically Reviewed by Dr. Sahaj S. Shah &amp; Dr. Pranita S. Shah
              </p>
              <p className="text-xs text-[#D6D1E0]">
                Published: {article.publishedDate} · Traditional Ayurvedic educational concepts are
                presented distinctly from modern clinical evidence.
              </p>
            </header>

            <div className="space-y-5 text-base sm:text-lg text-[#E2DFEB] leading-[1.8]">
              {article.content.map((para, i) => (
                <p key={i}>{para}</p>
              ))}
            </div>

            <div className="p-6 bg-white/[0.06] border border-white/15 rounded-2xl text-xs text-[#D6D1E0] leading-relaxed">
              Educational Note: Information provided in the Atmiya Ayurveda Botanical Journal is for
              general educational awareness and does not replace personalised medical evaluation.
            </div>

            <RelatedGuidesBar
              heading="Related Guides"
              paths={
                article.slug === 'understanding-agni' || article.slug === 'why-personalised-care-matters'
                  ? ['/guides/ayurvedic-diet-for-beginners']
                  : article.slug === 'ayurveda-and-mindfulness' || article.slug === 'ayurvedic-winter-wellness'
                    ? ['/guides/dinacharya']
                    : []
              }
            />
          </div>
        </div>
      </article>
    </div>
  );
};

export const ContactPage: React.FC = () => {
  const { settings, navigate } = useStore();
  return (
    <div className="bg-transparent text-[#FFFFFF] pt-28 pb-20 min-h-screen px-4 sm:px-6">
      <div className="max-w-6xl mx-auto space-y-10">
        <div className="relative overflow-hidden obsidian-glass text-[#FFFFFF] border border-white/20 rounded-[28px] p-8 sm:p-12">
          <img
            src="/assets/atmiya/treatments-get-in-touch.webp"
            alt=""
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 w-full h-full object-cover opacity-20"
          />
          <div className="relative z-10">
            <p className="text-xs font-nav tracking-[0.24em] uppercase text-[#D4AF37] font-semibold">
              Visit or Write
            </p>
            <h1 className="font-editorial text-4xl sm:text-5xl font-medium text-[#FFFFFF] mt-1">
              Contact &amp; Clinic Hours
            </h1>
            <p className="mt-2 text-sm text-[#D6D1E0] max-w-xl">
              Reach our Andheri West, Mumbai clinic directly for in-person appointments, online
              consultations, or apothecary formulation guidance.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          <div className="obsidian-glass rounded-[24px] p-7 space-y-5">
            <h2 className="font-editorial text-3xl text-[#FFFFFF]">Andheri West Clinic</h2>
            <p className="text-sm text-[#E2DFEB] flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#D4AF37] shrink-0 mt-1" strokeWidth={1.5} />
              <span>{formatClinicAddress(settings.clinicAddress)}</span>
            </p>
            <p className="text-sm text-[#E2DFEB] flex items-start gap-3">
              <Calendar className="w-4 h-4 text-[#D4AF37] shrink-0 mt-1" strokeWidth={1.5} />
              <span>{formatClinicHours(settings.clinicHours)}</span>
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <a
                href="tel:+919769113556"
                onClick={() => trackEvent('phone_enquiry_click', { location: 'contact_andheri' })}
                className="min-h-[44px] px-4 py-2 ivory-pill-btn text-xs font-nav font-semibold inline-flex items-center gap-2"
              >
                <Phone className="w-4 h-4" strokeWidth={1.5} />
                Call +91 97691 13556
              </a>
              <a
                href="/ayurvedic-clinic-andheri-west"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/ayurvedic-clinic-andheri-west');
                }}
                className="min-h-[44px] px-5 py-2 plum-pill-btn text-xs font-nav font-semibold inline-flex items-center"
              >
                Clinic Details
              </a>
            </div>
          </div>

          <div className="obsidian-glass rounded-[24px] p-7 space-y-5">
            <h2 className="font-editorial text-3xl text-[#FFFFFF]">Malad West Clinic</h2>
            <p className="text-sm text-[#E2DFEB] flex items-start gap-3">
              <MapPin className="w-4 h-4 text-[#D4AF37] shrink-0 mt-1" strokeWidth={1.5} />
              <span>Malad West, Mumbai, Maharashtra, India (Full street address shared upon booking)</span>
            </p>
            <p className="text-sm text-[#E2DFEB] flex items-start gap-3">
              <Calendar className="w-4 h-4 text-[#D4AF37] shrink-0 mt-1" strokeWidth={1.5} />
              <span>{formatClinicHours(settings.clinicHours)}</span>
            </p>
            <div className="flex flex-wrap gap-3 pt-2">
              <a
                href="/consultations"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/consultations');
                }}
                className="min-h-[44px] px-5 py-2 plum-pill-btn text-xs font-nav font-semibold inline-flex items-center"
              >
                Book Appointment
              </a>
              <a href="/ayurvedic-clinic-malad-west" className="min-h-[44px] px-5 py-2 ivory-pill-btn text-xs font-nav font-semibold inline-flex items-center">Clinic Details</a>
            </div>
          </div>

          <div className="obsidian-glass rounded-[24px] p-7 space-y-5">
            <h2 className="font-editorial text-3xl text-[#FFFFFF]">Direct Channels</h2>
            <div className="space-y-4 text-sm">
              <a
                href="https://wa.me/919769365699"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackEvent('whatsapp_enquiry_click', { location: 'contact' })}
                className="flex items-center gap-3 text-[#FFFFFF] hover:text-[#E7D3A1] transition-colors"
              >
                <MessageCircle className="w-4 h-4 text-[#D4AF37]" />
                WhatsApp: +91 97693 65699
              </a>
              <a
                href="tel:+919769113556"
                onClick={() => trackEvent('phone_enquiry_click', { location: 'contact' })}
                className="flex items-center gap-3 text-[#FFFFFF] hover:text-[#E7D3A1] transition-colors"
              >
                <Phone className="w-4 h-4 text-[#D4AF37]" />
                Call: +91 97691 13556
              </a>
              <a
                href="mailto:contact@atmiyaayurveda.com"
                className="flex items-center gap-3 text-[#FFFFFF] hover:text-[#E7D3A1] transition-colors"
              >
                <Mail className="w-4 h-4 text-[#D4AF37]" />
                Email: contact@atmiyaayurveda.com
              </a>
              <a
                href="https://www.instagram.com/atmiyaayurveda/"
                target="_blank"
                rel="noopener noreferrer"
                className="flex items-center gap-3 text-[#FFFFFF] hover:text-[#E7D3A1] transition-colors"
              >
                <Instagram className="w-4 h-4 text-[#D4AF37]" />
                Instagram: @atmiyaayurveda
              </a>
            </div>
          </div>
        </div>

        <RelatedGuidesBar
          heading="Help & Visit Preparation"
          paths={['/faqs', '/guides/first-ayurvedic-visit']}
        />
      </div>
    </div>
  );
};

export const PolicyPage: React.FC<{
  type: 'privacy' | 'terms' | 'shipping' | 'refund' | 'cancellation' | 'disclaimer';
}> = ({ type }) => {
  const { settings } = useStore();
  const meta = POLICY_PAGES_META.find((m) => m.key === type) || POLICY_PAGES_META[0];
  const rawBody =
    typeof settings.policiesContent?.[type] === 'string' &&
    settings.policiesContent[type]!.trim().length > 0
      ? settings.policiesContent[type]!
      : DEFAULT_POLICIES_CONTENT[type];
  const paragraphs = rawBody
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className="bg-transparent text-[#FFFFFF] pt-28 pb-20 min-h-screen px-4 sm:px-6">
      <div className="max-w-3xl mx-auto space-y-6">
        <p className="text-xs font-nav tracking-[0.24em] uppercase text-[#D4AF37] font-semibold">
          Atmiya Ayurveda Policy
        </p>
        <h1 className="font-editorial text-4xl sm:text-5xl font-medium text-[#FFFFFF]">
          {meta.title}
        </h1>
        <div className="obsidian-glass rounded-[28px] p-8 space-y-4 text-sm sm:text-base text-[#E2DFEB] leading-relaxed">
          {paragraphs.map((p, i) => (
            <p key={i} className="whitespace-pre-line">
              {p}
            </p>
          ))}
        </div>
        {type === 'shipping' && (
          <RelatedGuidesBar
            heading="Storage & Delivery Help"
            paths={['/blogs/ayurvedic-medicine-storage-and-expiry', '/faqs']}
          />
        )}
      </div>
    </div>
  );
};
