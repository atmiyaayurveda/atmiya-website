import React from 'react';
import { ArrowRight, Calendar, MapPin, MessageCircle, Phone, Stethoscope } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { DEFAULT_ABOUT_US_CONFIG } from '../data/aboutDefaults.ts';
import { AeoFaqSection } from '../components/AeoFaqSection.tsx';
import { RelatedGuidesBar } from '../components/RelatedGuidesBar.tsx';
import { DoctorPortraitFrame } from '../components/BotanicalArt.tsx';
import { trackEvent } from '../utils/analytics.ts';
import type { AeoFaqItem } from '../seo/aeoFaqs.ts';
import { CLINIC_PAGES, CLINIC_DOCTORS, CLINIC_SERVICES, clinicFaqs, publishedClinicDetail, NADI_INTRO, NADI_VISIT, NADI_LIMITS, NADI_FAQS, type ClinicPageKey } from '../seo/clinicSeoContent.ts';

const LandingShell: React.FC<{
  eyebrow: string;
  title: string;
  accent?: string;
  intro: string;
  children: React.ReactNode;
  faqs?: AeoFaqItem[];
  faqHeading?: string;
}> = ({ eyebrow, title, accent, intro, children, faqs, faqHeading }) => {
  const { navigate } = useStore();
  return (
    <div className="bg-transparent text-[#FFFFFF] pt-28 pb-20 min-h-screen px-4 sm:px-6">
      <div className="max-w-6xl mx-auto space-y-10">
        <div className="obsidian-glass rounded-[28px] p-7 sm:p-11 border border-white/20 space-y-5">
          <p className="text-xs font-nav tracking-[0.22em] uppercase text-[#D4AF37] font-semibold">
            {eyebrow}
          </p>
          <h1 className="font-editorial text-4xl sm:text-5xl lg:text-[3.25rem] font-medium text-[#FFFFFF] leading-[1.08]">
            {title}{' '}
            {accent && <span className="italic text-[#E7D3A1]">{accent}</span>}
          </h1>
          <p className="text-base text-[#E2DFEB] leading-relaxed max-w-3xl">{intro}</p>
          <div className="flex flex-wrap gap-3 pt-2">
            <a
              href="/consultations"
              onClick={(e) => {
                e.preventDefault();
                navigate('/consultations');
              }}
              className="min-h-[44px] px-6 py-2.5 plum-pill-btn text-xs font-nav font-semibold inline-flex items-center gap-2"
            >
              <Stethoscope className="w-4 h-4" />
              Book Consultation
              <ArrowRight className="w-3.5 h-3.5" />
            </a>
            <a
              href="https://wa.me/919769365699"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => trackEvent('whatsapp_enquiry_click', { location: 'landing_page' })}
              className="min-h-[44px] px-5 py-2.5 ivory-pill-btn text-xs font-nav font-semibold inline-flex items-center gap-2"
            >
              <MessageCircle className="w-4 h-4" />
              WhatsApp +91 97693 65699
            </a>
            <a
              href="tel:+919769113556"
              onClick={() => trackEvent('phone_enquiry_click', { location: 'landing_page' })}
              className="min-h-[44px] px-5 py-2.5 rounded-full border border-white/25 bg-white/5 text-xs font-nav font-semibold text-[#FFFFFF] hover:border-[#D4AF37]/60 inline-flex items-center gap-2"
            >
              <Phone className="w-4 h-4 text-[#D4AF37]" />
              Call +91 97691 13556
            </a>
          </div>
        </div>

        {children}

        {faqs && faqs.length > 0 && (
          <div className="pt-4">
            <AeoFaqSection items={faqs} heading={faqHeading} />
          </div>
        )}

        <div className="obsidian-glass rounded-2xl border border-white/15 p-5 sm:p-6 text-xs text-[#D6D1E0] leading-relaxed">
          <strong className="text-[#E7D3A1]">Medical Disclaimer:</strong> Content on this page is
          for educational and informational purposes only. Ayurvedic care is personalised after
          individual evaluation by a qualified physician and does not automatically replace
          prescribed medical treatment or emergency care.
        </div>

        <nav aria-label="Related pages" className="flex flex-wrap items-center gap-x-4 gap-y-2 text-xs text-[#E7D3A1]">
          <a href="/consultations" onClick={(e) => { e.preventDefault(); navigate('/consultations'); }} className="hover:underline">Ayurvedic Consultations</a>
          <a href="/online-consultation" onClick={(e) => { e.preventDefault(); navigate('/online-consultation'); }} className="hover:underline">Online Consultation</a>
          <a href="/nadi-pariksha-mumbai" onClick={(e) => { e.preventDefault(); navigate('/nadi-pariksha-mumbai'); }} className="hover:underline">Nadi Pariksha Mumbai</a>
          <a href="/panchakarma-consultation" onClick={(e) => { e.preventDefault(); navigate('/panchakarma-consultation'); }} className="hover:underline">Panchakarma Consultation</a>
          <a href="/ayurvedic-clinic-andheri-west" onClick={(e) => { e.preventDefault(); navigate('/ayurvedic-clinic-andheri-west'); }} className="hover:underline">Andheri West Clinic</a>
          <a href="/ayurvedic-clinic-malad-west" onClick={(e) => { e.preventDefault(); navigate('/ayurvedic-clinic-malad-west'); }} className="hover:underline">Malad West Clinic</a>
          <a href="/doctors/dr-sahaj-shah" onClick={(e) => { e.preventDefault(); navigate('/doctors/dr-sahaj-shah'); }} className="hover:underline">Dr. Sahaj S. Shah</a>
          <a href="/doctors/dr-pranita-shah" onClick={(e) => { e.preventDefault(); navigate('/doctors/dr-pranita-shah'); }} className="hover:underline">Dr. Pranita S. Shah</a>
          <a href="/herbs" onClick={(e) => { e.preventDefault(); navigate('/herbs'); }} className="hover:underline">Ayurvedic Herbs</a>
          <a href="/shop" onClick={(e) => { e.preventDefault(); navigate('/shop'); }} className="hover:underline">Shop</a>
        </nav>
      </div>
    </div>
  );
};

export const OnlineConsultationPage: React.FC = () => {
  const faqs: AeoFaqItem[] = [
    {
      question: 'How much does an online Ayurvedic consultation cost?',
      answer:
        'A first-time online video Ayurvedic consultation at Atmiya Ayurveda is ₹1,000, and online follow-up consultations are ₹350.',
    },
    {
      question: 'Is Nadi Pariksha performed during an online video consultation?',
      answer:
        'No. Nadi Pariksha (Ayurvedic pulse reading) requires physical palpation at the wrist and is available only during in-person appointments in Andheri West or Malad West, Mumbai.',
    },
    {
      question: 'Can patients outside Mumbai or India book an online consultation?',
      answer:
        'Yes. Video consultations with Dr. Sahaj S. Shah or Dr. Pranita S. Shah are available by prior appointment across India and internationally.',
    },
  ];
  return (
    <LandingShell
      eyebrow="Atmiya Ayurveda · Video Consultations"
      title="Online Ayurvedic Consultation"
      accent="from Home"
      intro="Speak privately by video with Dr. Sahaj S. Shah (B.A.M.S., M.S.) or Dr. Pranita S. Shah (B.A.M.S., M.D. Kayachikitsa) from anywhere in India or worldwide. Share your health history and modern reports to receive a practical, personalised Ayurvedic care plan."
      faqs={faqs}
      faqHeading="Online Consultation FAQs"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <div className="obsidian-glass rounded-[24px] p-7 space-y-3 border border-white/15">
          <h2 className="font-editorial text-3xl text-[#FFFFFF]">Fees &amp; Appointments</h2>
          <p className="text-sm text-[#E2DFEB]">First-Time Online Video Consultation: <strong className="text-[#E7D3A1]">₹1,000</strong></p>
          <p className="text-sm text-[#E2DFEB]">Online Follow-Up Consultation: <strong className="text-[#E7D3A1]">₹350</strong></p>
          <p className="text-sm text-[#D6D1E0] leading-relaxed">
            Book your preferred doctor, date, and time slot online with instant booking confirmation.
          </p>
        </div>
        <div className="obsidian-glass rounded-[24px] p-7 space-y-3 border border-white/15">
          <h2 className="font-editorial text-3xl text-[#FFFFFF]">What Is Covered Online</h2>
          <ul className="space-y-2 text-sm text-[#E2DFEB] list-disc list-inside">
            <li>Detailed conversation about symptoms, sleep, digestion, and daily routine</li>
            <li>Review of existing laboratory reports and medical imaging</li>
            <li>Prakriti &amp; Vikriti assessment and practical Dinacharya guidance</li>
            <li>Dietary adjustments and tailored herbal formulation guidance where appropriate</li>
          </ul>
        </div>
      </div>
      <RelatedGuidesBar
        heading="Online Visit Preparation"
        paths={['/guides/prepare-for-online-ayurvedic-visit', '/faqs']}
      />
    </LandingShell>
  );
};

export const NadiParikshaPage: React.FC = () => {
  return (
    <LandingShell
      eyebrow="Traditional Pulse Assessment · Mumbai"
      title="Nadi Pariksha (Ayurvedic Pulse Reading)"
      accent="in Mumbai"
      intro={NADI_INTRO}
      faqs={NADI_FAQS}
      faqHeading="Nadi Pariksha FAQs"
    >
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-start">
        <div className="rounded-2xl overflow-hidden border border-white/20">
          <img
            src="/assets/atmiya/pulse-reading-marma.webp"
            alt="Traditional Nadi Pariksha Ayurvedic pulse reading in Mumbai at Atmiya Ayurveda"
            loading="lazy"
            decoding="async"
            className="w-full h-72 object-cover"
          />
        </div>
        <div className="obsidian-glass rounded-[24px] p-7 space-y-4 border border-white/15">
          <h2 className="font-editorial text-3xl text-[#FFFFFF]">How It Fits Into Your Visit</h2>
          <p className="text-sm text-[#E2DFEB] leading-relaxed">
            {NADI_VISIT}
          </p>
          <p className="text-sm text-[#D6D1E0] leading-relaxed">
            <strong>Important:</strong> {NADI_LIMITS}
          </p>
        </div>
      </div>
    </LandingShell>
  );
};

export const PanchakarmaConsultationPage: React.FC = () => {
  const faqs: AeoFaqItem[] = [
    {
      question: 'Is Panchakarma compulsory at Atmiya Ayurveda?',
      answer:
        'No. Panchakarma is considered only after a proper clinical evaluation by our physicians and only when appropriate for your individual constitution and current health. It is never offered as a standard or compulsory package.',
    },
    {
      question: 'What else is included in Atmiya Ayurveda’s five-point care process?',
      answer:
        'Alongside evaluating whether Panchakarma is appropriate, our physicians draw from herbal remedies, everyday home remedies, lifestyle and diet guidance (Dinacharya and Ritucharya), Marma therapy, and therapeutic yoga.',
    },
  ];
  return (
    <LandingShell
      eyebrow="Classical Cleansing Evaluation · Mumbai"
      title="Panchakarma Consultation"
      accent="in Mumbai"
      intro="In classical Ayurveda, Panchakarma refers to structured cleansing therapies. At Atmiya Ayurveda, Panchakarma is never a fixed package or compulsory recommendation—it is considered strictly after an individual physician evaluation."
      faqs={faqs}
      faqHeading="Panchakarma FAQs"
    >
      <div className="obsidian-glass rounded-[24px] p-7 sm:p-8 space-y-4 border border-white/15">
        <h2 className="font-editorial text-3xl text-[#FFFFFF]">Individual Evaluation First</h2>
        <p className="text-sm text-[#E2DFEB] leading-relaxed">
          During your consultation with Dr. Sahaj S. Shah or Dr. Pranita S. Shah, we assess your
          strength, digestion (Agni), Prakriti, Vikriti, concurrent medications, and medical
          reports before discussing whether cleansing practices or gentler home-based routines are
          suitable for you.
        </p>
      </div>
    </LandingShell>
  );
};

const ClinicLocationPage: React.FC<{ clinicKey: ClinicPageKey }> = ({ clinicKey }) => {
  const { settings } = useStore();
  const clinic = CLINIC_PAGES[clinicKey];
  const other = CLINIC_PAGES[clinicKey === 'andheri' ? 'malad' : 'andheri'];
  const address = (clinicKey === 'andheri' ? publishedClinicDetail(settings.clinicAddress) : undefined) ?? clinic.location;
  const hours = clinicKey === 'andheri' ? publishedClinicDetail(settings.clinicHours) : undefined;
  return (
    <LandingShell eyebrow="Mumbai Clinic Location" title={clinic.title} intro={clinic.intro}
      faqs={clinicFaqs(clinicKey)} faqHeading={`${clinic.locality} Clinic FAQs`}>
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        <section className="obsidian-glass rounded-[24px] p-7 space-y-4 border border-white/15">
          <h2 className="font-editorial text-3xl text-[#FFFFFF]">Clinic Details &amp; Appointments</h2>
          <p className="text-sm text-[#E2DFEB] flex items-start gap-3"><MapPin className="w-4 h-4 text-[#D4AF37] shrink-0 mt-1" />{address}</p>
          <p className="text-sm text-[#E2DFEB] flex items-start gap-3"><Calendar className="w-4 h-4 text-[#D4AF37] shrink-0 mt-1" />{clinic.appointment}</p>
          {hours && <p className="text-sm text-[#E2DFEB]">Clinic hours: {hours}</p>}
          <p className="text-sm text-[#D6D1E0]">Calls: <a href="tel:+919769113556" className="underline">+91 97691 13556</a> · <a href="mailto:contact@atmiyaayurveda.com" className="underline">contact@atmiyaayurveda.com</a></p>
          <a href="/contact" className="text-[#E7D3A1] underline text-sm">Contact the clinic</a>
        </section>
        <section className="obsidian-glass rounded-[24px] p-7 space-y-3 border border-white/15">
          <h2 className="font-editorial text-3xl text-[#FFFFFF]">In-Person Consultation Fees</h2>
          <ul className="space-y-2 text-sm text-[#E2DFEB]">
            <li>First-time visit (including Nadi Pariksha): <strong>₹1,500</strong></li>
            <li>In-person follow-up: <strong>₹500</strong></li>
            <li>Online video: ₹1,000 first visit / ₹350 follow-up</li>
          </ul>
          <a href="/consultations" className="text-[#E7D3A1] underline text-sm">View appointment options</a>
        </section>
        <section className="obsidian-glass rounded-[24px] p-7 space-y-3 border border-white/15">
          <h2 className="font-editorial text-3xl text-[#FFFFFF]">What Your Consultation Includes</h2>
          <ul className="list-disc pl-5 space-y-2 text-sm text-[#E2DFEB]">{CLINIC_SERVICES.map(service => <li key={service}>{service}</li>)}</ul>
          <a href="/nadi-pariksha-mumbai" className="text-[#E7D3A1] underline text-sm">Learn about Nadi Pariksha</a>
        </section>
        <section className="obsidian-glass rounded-[24px] p-7 space-y-3 border border-white/15">
          <h2 className="font-editorial text-3xl text-[#FFFFFF]">Meet Our Ayurvedic Doctors</h2>
          {CLINIC_DOCTORS.map(doctor => <div key={doctor.path} className="text-sm text-[#E2DFEB]"><a href={doctor.path} className="text-[#E7D3A1] underline font-semibold">{doctor.name}</a><p>{doctor.qualifications}</p></div>)}
        </section>
      </div>
      <p className="text-sm text-[#E2DFEB]">Prefer a different location? Visit our <a href={other.path} className="text-[#E7D3A1] underline">{other.locality} clinic</a> or book an <a href="/online-consultation" className="text-[#E7D3A1] underline">online consultation</a>.</p>
    </LandingShell>
  );
};

export const AndheriWestClinicPage: React.FC = () => <ClinicLocationPage clinicKey="andheri" />;
export const MaladWestClinicPage: React.FC = () => <ClinicLocationPage clinicKey="malad" />;

export const DoctorDetailPage: React.FC<{ doctorId: 'doc-sahaj' | 'doc-pranita' }> = ({
  doctorId,
}) => {
  const { doctors } = useStore();
  const doc = doctors.find((d) => d.id === doctorId) || doctors[0];
  const isSahaj = doctorId === 'doc-sahaj';
  const extendedBio = isSahaj ? DEFAULT_ABOUT_US_CONFIG.sahajBio : DEFAULT_ABOUT_US_CONFIG.pranitaBio;
  const paragraphs = extendedBio.split(/\n\n+/).filter(Boolean);

  return (
    <LandingShell
      eyebrow={isSahaj ? 'Founder & Director · Senior Ayurveda Consultant' : 'Co-Founder · Female Ayurvedic Physician in Mumbai'}
      title={doc?.name || (isSahaj ? 'Dr. Sahaj S. Shah' : 'Dr. Pranita S. Shah')}
      intro={doc?.bio || ''}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        <div className="lg:col-span-4 max-w-[340px] w-full mx-auto">
          <DoctorPortraitFrame
            photoUrl={doc?.photoUrl || null}
            name={doc?.name || ''}
            initials={isSahaj ? 'Dr. S.S.' : 'Dr. P.S.'}
          />
        </div>
        <div className="lg:col-span-8 obsidian-glass rounded-[24px] p-7 sm:p-9 space-y-6 border border-white/15">
          <div className="space-y-2">
            <h2 className="font-editorial text-3xl text-[#FFFFFF]">Verified Qualifications</h2>
            <ul className="flex flex-wrap gap-2">
              {(doc?.qualifications || []).map((q) => (
                <li
                  key={q}
                  className="text-xs font-nav px-3 py-1.5 rounded-full bg-white/10 border border-[#D4AF37]/35 text-[#E7D3A1]"
                >
                  {q}
                </li>
              ))}
            </ul>
          </div>
          <div className="space-y-3 text-sm sm:text-base text-[#E2DFEB] leading-relaxed">
            <h2 className="font-editorial text-3xl text-[#FFFFFF]">Clinical Background</h2>
            {paragraphs.map((p, i) => (
              <p key={i}>{p}</p>
            ))}
          </div>
          <div className="space-y-2">
            <h2 className="font-editorial text-2xl text-[#FFFFFF]">Consultation Focus</h2>
            <ul className="list-disc list-inside text-sm text-[#D6D1E0] space-y-1">
              {(doc?.consultationFocus || []).map((f) => (
                <li key={f}>{f}</li>
              ))}
            </ul>
          </div>
        </div>
      </div>
      {doctorId === 'doc-sahaj' && (
        <RelatedGuidesBar
          heading="Related Clinical Guides"
          paths={['/blogs/what-is-marma-therapy', '/guides/first-ayurvedic-visit']}
        />
      )}
    </LandingShell>
  );
};

export const HerbsPage: React.FC = () => {
  const { herbs, navigate } = useStore();
  return (
    <LandingShell
      eyebrow="Classical Materia Medica · Educational Guide"
      title="Ayurvedic Herbs"
      accent="& Botanical Context"
      intro="Explore classical Ayurvedic herbs referenced across Atmiya Ayurveda’s educational materials—showing botanical names, plant parts used, and traditional context. Traditional descriptions are educational and do not represent disease-cure claims."
    >
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
        {herbs.map((herb) => (
          <article
            key={herb.id}
            className="obsidian-glass rounded-[24px] p-6 border border-white/15 space-y-3"
          >
            <div>
              <h2 className="font-editorial text-2xl text-[#FFFFFF]">{herb.commonName}</h2>
              <p className="text-xs italic text-[#E7D3A1]">{herb.botanicalName}</p>
            </div>
            <p className="text-xs font-nav text-[#D4AF37]">Plant part used: {herb.plantPartUsed}</p>
            <p className="text-sm text-[#D6D1E0] leading-relaxed">{herb.traditionalContext}</p>
            {herb.associatedProductSlug && herb.associatedProductName && (
              <a
                href={`/product/${herb.associatedProductSlug}`}
                onClick={(e) => {
                  e.preventDefault();
                  navigate(`/product/${herb.associatedProductSlug}`);
                }}
                className="inline-flex items-center gap-1.5 text-xs font-nav font-semibold text-[#E7D3A1] hover:underline pt-1"
              >
                Explore {herb.associatedProductName}
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            )}
          </article>
        ))}
      </div>
      <RelatedGuidesBar
        heading="Herb Guides & Safety Articles"
        paths={[
          '/guides/ghan-vati-and-churna',
          '/guides/ayurvedic-tablets-comparison',
          '/blogs/ashwagandha-side-effects-and-precautions',
          '/blogs/brahmi-bacopa-and-gotu-kola',
          '/blogs/ayurvedic-herb-names-hindi-marathi',
          '/blogs/shatavari-side-effects-and-precautions',
          '/blogs/giloy-side-effects-and-precautions',
        ]}
      />
    </LandingShell>
  );
};
