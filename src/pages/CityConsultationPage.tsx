import React from 'react';
import { ArrowRight, Calendar, MapPin, Phone, Stethoscope } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import {
  CITY_DISCLAIMER,
  formatLocalityLabel,
  getCityZones,
  type CityConsultationPageDef,
} from '../seo/cityConsultationRegistry.ts';

interface CityConsultationPageProps {
  city: CityConsultationPageDef;
}

export const CityConsultationPage: React.FC<CityConsultationPageProps> = ({ city }) => {
  const { navigate } = useStore();
  const zones = getCityZones(city.path);

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      navigate(href);
    }
  };

  return (
    <main className="bg-transparent text-[#FFFFFF] pt-20 sm:pt-28 pb-32 lg:pb-20 min-h-screen px-4 sm:px-6">
      <div className="max-w-5xl mx-auto space-y-5 sm:space-y-7">
        {/* Visible Breadcrumbs: Home > Online Consultation > City */}
        <nav
          aria-label="Breadcrumb"
          className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[#E7D3A1] font-nav"
        >
          <a href="/" onClick={(e) => handleLinkClick(e, '/')} className="hover:underline">
            Home
          </a>
          <span aria-hidden="true">/</span>
          <a
            href="/online-consultation"
            onClick={(e) => handleLinkClick(e, '/online-consultation')}
            className="hover:underline"
          >
            Online Consultation
          </a>
          <span aria-hidden="true">/</span>
          <span className="text-[#FFFFFF]/90">{city.breadcrumbLabel}</span>
        </nav>

        {/* Preview Notice */}
        {!city.published && (
          <div
            role="status"
            className="rounded-2xl border border-[#D4AF37]/60 bg-[#3B1E38]/75 px-5 py-4 text-xs sm:text-sm text-[#FFFCF5] space-y-1"
          >
            <p className="font-nav uppercase tracking-[0.14em] text-[#E7D3A1] font-semibold">
              Preview Only · Pending Doctor Approval (noindex)
            </p>
            <p className="text-[#E8DFD0]">
              This {city.cityName} consultation page is in preview and excluded from the public sitemap until approved by Dr. Sahaj S. Shah and Dr. Pranita S. Shah.
            </p>
          </div>
        )}

        {/* Header */}
        <header className="obsidian-glass rounded-[28px] p-5 sm:p-11 border border-white/20 space-y-3.5 sm:space-y-5">
          <p className="text-xs font-nav tracking-[0.2em] uppercase text-[#D4AF37] font-semibold">
            Atmiya Ayurveda · {city.cityName}
          </p>
          <h1 className="font-editorial text-2xl sm:text-5xl font-medium leading-tight text-[#FFFFFF]">
            {city.h1}
          </h1>
          <p className="text-sm sm:text-base text-[#E2DFEB] leading-relaxed max-w-3xl">{city.intro}</p>
          <div className="flex flex-wrap items-center gap-3 pt-1">
            <a
              href="/consultations"
              onClick={(e) => handleLinkClick(e, '/consultations')}
              className="min-h-[44px] px-6 py-3 plum-pill-btn text-xs font-nav tracking-[0.1em] uppercase font-semibold inline-flex items-center gap-2"
            >
              <Calendar className="w-4 h-4" />
              <span>Book Online Consultation</span>
            </a>
            <a
              href="tel:+919769113556"
              className="min-h-[44px] px-5 py-3 rounded-full border border-[#D4AF37]/45 text-xs font-nav text-[#E7D3A1] hover:bg-[#D4AF37]/15 inline-flex items-center gap-2"
            >
              <Phone className="w-3.5 h-3.5" />
              <span>+91 97691 13556</span>
            </a>
          </div>
        </header>

        {/* Sections */}
        {city.sections.map((section) => (
          <section
            key={section.heading}
            className="obsidian-glass rounded-[24px] p-6 sm:p-9 space-y-4 border border-white/15"
          >
            <h2 className="font-editorial text-2xl sm:text-3xl font-medium text-[#FFFFFF]">
              {section.heading}
            </h2>
            {section.body.map((p, idx) => (
              <p key={idx} className="text-sm sm:text-base text-[#E2DFEB] leading-relaxed">
                {p}
              </p>
            ))}
            {section.bullets && section.bullets.length > 0 && (
              <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base text-[#E2DFEB]">
                {section.bullets.map((b) => (
                  <li key={b}>{b}</li>
                ))}
              </ul>
            )}
            {section.table && (
              <div className="overflow-x-auto pt-2">
                <table className="w-full text-left border-collapse text-xs sm:text-sm">
                  <thead>
                    <tr className="border-b border-[#D4AF37]/40 text-[#E7D3A1] font-nav">
                      {section.table.headers.map((h) => (
                        <th key={h} className="py-2.5 pr-4">
                          {h}
                        </th>
                      ))}
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-white/10 text-[#E2DFEB]">
                    {section.table.rows.map((row, rIdx) => (
                      <tr key={rIdx}>
                        {row.map((cell, cIdx) => (
                          <td
                            key={cIdx}
                            className={`py-3 pr-4 ${cIdx === 0 ? 'font-medium text-[#FFFFFF]' : ''}`}
                          >
                            {cell}
                          </td>
                        ))}
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        ))}

        {/* Mumbai Clinics Card (Mumbai only) */}
        {city.clinicsSection && (
          <section className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div className="obsidian-glass rounded-[24px] p-6 sm:p-7 space-y-3 border border-white/15">
              <p className="text-xs font-nav uppercase tracking-[0.16em] text-[#D4AF37] inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" />
                <span>Andheri West (Amboli), Mumbai</span>
              </p>
              <h3 className="font-editorial text-2xl text-[#FFFFFF]">Andheri West Clinic</h3>
              <p className="text-sm text-[#E2DFEB] leading-relaxed">
                In-person consultations with Nadi Pariksha by prior appointment (₹1,500 first visit; ₹500 follow-up).
              </p>
              <a
                href="/ayurvedic-clinic-andheri-west"
                onClick={(e) => handleLinkClick(e, '/ayurvedic-clinic-andheri-west')}
                className="inline-flex items-center gap-1.5 text-xs font-nav text-[#E7D3A1] underline hover:text-[#FFFFFF]"
              >
                <span>View Andheri West Clinic</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            </div>
            <div className="obsidian-glass rounded-[24px] p-6 sm:p-7 space-y-3 border border-white/15">
              <p className="text-xs font-nav uppercase tracking-[0.16em] text-[#D4AF37] inline-flex items-center gap-1.5">
                <MapPin className="w-3.5 h-3.5" />
                <span>Malad West, Mumbai</span>
              </p>
              <h3 className="font-editorial text-2xl text-[#FFFFFF]">Malad West Clinic</h3>
              <p className="text-sm text-[#E2DFEB] leading-relaxed">
                In-person consultations with Nadi Pariksha by prior appointment (₹1,500 first visit; ₹500 follow-up).
              </p>
              <a
                href="/ayurvedic-clinic-malad-west"
                onClick={(e) => handleLinkClick(e, '/ayurvedic-clinic-malad-west')}
                className="inline-flex items-center gap-1.5 text-xs font-nav text-[#E7D3A1] underline hover:text-[#FFFFFF]"
              >
                <span>View Malad West Clinic</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            </div>
          </section>
        )}

        {/* Localities Grouped by Zone */}
        <section className="obsidian-glass rounded-[24px] p-6 sm:p-9 space-y-5 border border-white/15">
          <h2 className="font-editorial text-2xl sm:text-3xl font-medium text-[#FFFFFF]">
            {city.localitiesHeading}
          </h2>
          <p className="text-sm sm:text-base text-[#E2DFEB] leading-relaxed">
            {city.localitiesIntro}
          </p>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            {zones.map((group) => (
              <div
                key={group.zone}
                className="rounded-2xl border border-white/12 bg-white/[0.03] p-5 space-y-2.5"
              >
                <h3 className="font-editorial text-xl text-[#E7D3A1] font-medium">
                  {group.displayLabel}
                </h3>
                <p className="text-xs sm:text-sm text-[#D6D1E0] leading-relaxed">
                  {group.localities.map(formatLocalityLabel).join(' · ')}
                </p>
              </div>
            ))}
          </div>
        </section>

        {/* Physicians */}
        <section className="obsidian-glass rounded-[24px] p-6 sm:p-9 space-y-4 border border-white/15">
          <h2 className="font-editorial text-2xl sm:text-3xl font-medium text-[#FFFFFF] inline-flex items-center gap-2">
            <Stethoscope className="w-5 h-5 text-[#D4AF37]" />
            <span>Consulting Ayurvedic Physicians</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm text-[#E2DFEB]">
            <div className="rounded-2xl border border-white/12 p-4 space-y-1.5">
              <p className="font-editorial text-xl text-[#FFFFFF]">Dr. Sahaj S. Shah</p>
              <p className="text-xs text-[#E7D3A1]">B.A.M.S., M.S. Surgery (Ayurveda)</p>
              <a
                href="/doctors/dr-sahaj-shah"
                onClick={(e) => handleLinkClick(e, '/doctors/dr-sahaj-shah')}
                className="inline-block text-xs underline text-[#E7D3A1] hover:text-[#FFFFFF]"
              >
                View Physician Profile
              </a>
            </div>
            <div className="rounded-2xl border border-white/12 p-4 space-y-1.5">
              <p className="font-editorial text-xl text-[#FFFFFF]">Dr. Pranita S. Shah</p>
              <p className="text-xs text-[#E7D3A1]">B.A.M.S., M.D. Kayachikitsa</p>
              <a
                href="/doctors/dr-pranita-shah"
                onClick={(e) => handleLinkClick(e, '/doctors/dr-pranita-shah')}
                className="inline-block text-xs underline text-[#E7D3A1] hover:text-[#FFFFFF]"
              >
                View Physician Profile
              </a>
            </div>
          </div>
        </section>

        {/* Visible FAQs */}
        <section className="obsidian-glass rounded-[24px] p-6 sm:p-9 space-y-4 border border-white/15">
          <h2 className="font-editorial text-2xl sm:text-3xl font-medium text-[#FFFFFF]">
            Frequently Asked Questions
          </h2>
          <div className="space-y-4">
            {city.faqs.map((faq) => (
              <article
                key={faq.question}
                className="border-b border-white/10 pb-4 last:border-b-0 last:pb-0"
              >
                <h3 className="font-editorial text-lg sm:text-xl text-[#E7D3A1] font-medium">
                  {faq.question}
                </h3>
                <p className="mt-1.5 text-sm sm:text-base text-[#E2DFEB] leading-relaxed">
                  {faq.answer}
                </p>
              </article>
            ))}
          </div>
        </section>

        {/* Internal Links */}
        <section className="obsidian-glass rounded-[24px] p-6 sm:p-9 space-y-4 border border-white/15">
          <h2 className="font-editorial text-2xl sm:text-3xl font-medium text-[#FFFFFF]">
            Related Pages
          </h2>
          <div className="flex flex-wrap gap-3">
            {city.links.map((link) => (
              <a
                key={link.path}
                href={link.path}
                onClick={(e) => handleLinkClick(e, link.path)}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/40 px-4 py-2 text-xs sm:text-sm font-nav text-[#E7D3A1] hover:bg-[#D4AF37]/15 hover:text-[#FFFFFF] transition-colors"
              >
                <span>{link.label}</span>
                <ArrowRight className="w-3.5 h-3.5" />
              </a>
            ))}
          </div>
        </section>

        {/* Disclaimer */}
        <section className="obsidian-glass rounded-[24px] p-6 sm:p-8 border border-white/15 text-xs sm:text-sm text-[#D6D1E0] leading-relaxed">
          <strong className="text-[#E7D3A1]">Medical Disclaimer:</strong> {CITY_DISCLAIMER}{' '}
          <a
            href="/medical-disclaimer"
            onClick={(e) => handleLinkClick(e, '/medical-disclaimer')}
            className="underline text-[#E7D3A1] hover:text-[#FFFFFF]"
          >
            Read full Medical Disclaimer
          </a>
          .
        </section>
      </div>
    </main>
  );
};
