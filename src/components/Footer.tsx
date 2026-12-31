import React from 'react';
import { Instagram, Mail, MapPin, Phone } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { formatClinicAddress, formatClinicHours } from '../utils/display.ts';
import { requestOpenCookieSettings } from '../utils/cookies.ts';
import { trackEvent } from '../utils/analytics.ts';
import { AtmiyaLogo } from './BotanicalArt.tsx';
import { knowledgeNavigationLinks } from '../seo/knowledgeRegistry.ts';
import { guideNavigationLinks } from '../seo/guidesRegistry.ts';

export const Footer: React.FC = () => {
  const { navigate, settings } = useStore();
  const isPreview =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('preview') === '1';
  const guideLinks = guideNavigationLinks(isPreview);
  const year = new Date().getFullYear();

  return (
    <footer className="relative bg-[#170B1C] text-[#F7F2E8] border-t border-[rgba(247,242,232,0.14)] pb-32 lg:pb-8 overflow-hidden">
      {/* Subtle Gold Botanical SVG Watermark */}
      <svg
        aria-hidden="true"
        viewBox="0 0 360 360"
        fill="none"
        className="pointer-events-none absolute -right-10 -bottom-10 w-80 h-80 opacity-15"
      >
        <path
          d="M180 330C180 220 180 120 180 30"
          stroke="#D4AF37"
          strokeWidth="1.4"
        />
        <path
          d="M180 250C120 220 80 175 68 115C128 125 162 175 180 250Z"
          stroke="#D4AF37"
          strokeWidth="1.2"
        />
        <path
          d="M180 250C240 220 280 175 292 115C232 125 198 175 180 250Z"
          stroke="#D4AF37"
          strokeWidth="1.2"
        />
        <path
          d="M180 165C136 142 108 106 100 62C146 72 170 112 180 165Z"
          stroke="#E7D3A1"
          strokeWidth="1.1"
        />
        <path
          d="M180 165C224 142 252 106 260 62C214 72 190 112 180 165Z"
          stroke="#E7D3A1"
          strokeWidth="1.1"
        />
      </svg>

      <div className="relative z-10 max-w-7xl mx-auto px-6 py-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-12 gap-10 pb-14 border-b border-[#D4AF37]/20">
          {/* Brand Column */}
          <div className="lg:col-span-4 space-y-5">
            <div className="bg-[#2F1837] inline-flex items-center rounded-full px-4 py-2 border border-[rgba(247,242,232,0.14)]">
              <AtmiyaLogo
                variant="light"
                showWordmark={true}
                className="[&>img]:!w-8 [&>img]:!h-8 [&>span]:!text-[#FFFFFF] [&>span]:!text-lg"
              />
            </div>

            <p className="font-editorial text-2xl text-[#DFC285] italic leading-snug">
              Rooted in Ayurveda. Personalised for You.
            </p>
            <p className="font-body text-sm text-[#D4CAD8] leading-relaxed max-w-sm">
              We begin by listening. Personalised Ayurvedic consultations, thoughtfully developed
              herbal formulations, and compassionate guidance in Andheri West &amp; Malad West, Mumbai and online.
            </p>

            <div className="flex items-center gap-3 pt-2">
              <a
                href="https://www.instagram.com/atmiyaayurveda/"
                target="_blank"
                rel="noopener noreferrer"
                aria-label="Atmiya Ayurveda on Instagram"
                className="w-10 h-10 rounded-full border border-[#D4AF37]/35 flex items-center justify-center text-[#E7D3A1] hover:bg-[#D4AF37] hover:text-[#24152F] transition"
              >
                <Instagram className="w-4 h-4" />
              </a>
              <a
                href="mailto:contact@atmiyaayurveda.com"
                aria-label="Email Atmiya Ayurveda"
                className="w-10 h-10 rounded-full border border-[#D4AF37]/35 flex items-center justify-center text-[#E7D3A1] hover:bg-[#D4AF37] hover:text-[#24152F] transition"
              >
                <Mail className="w-4 h-4" />
              </a>
              <a
                href="https://wa.me/919769365699"
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => trackEvent('whatsapp_enquiry_click', { location: 'footer' })}
                aria-label="WhatsApp Atmiya Ayurveda"
                className="w-10 h-10 rounded-full border border-[#D4AF37]/35 flex items-center justify-center text-[#E7D3A1] hover:bg-[#D4AF37] hover:text-[#24152F] transition"
              >
                <Phone className="w-4 h-4" />
              </a>
            </div>
          </div>

          {/* Navigation Links */}
          <div className="lg:col-span-2 space-y-4">
            <h3 className="font-nav text-xs uppercase tracking-[0.12em] text-[#D4AF37] font-semibold">
              Explore
            </h3>
            <ul className="space-y-2.5 text-sm">
              {[
                { label: 'About Atmiya Ayurveda', href: '/about' },
                { label: 'Ayurvedic Consultations', href: '/consultations' },
                { label: 'Online Consultation', href: '/online-consultation' },
                { label: 'Nadi Pariksha Mumbai', href: '/nadi-pariksha-mumbai' },
                { label: 'Panchakarma Consultation', href: '/panchakarma-consultation' },
                { label: 'Andheri West Clinic', href: '/ayurvedic-clinic-andheri-west' },
                { label: 'Malad West Clinic', href: '/ayurvedic-clinic-malad-west' },
                { label: 'Our Doctors', href: '/doctors' },
                { label: 'Shop Formulations', href: '/shop' },
                { label: 'Ayurvedic Herbs', href: '/herbs' },
                { label: 'Ayurvedic Blogs', href: '/blogs' },
                ...knowledgeNavigationLinks().map(link => ({ label: link.label, href: link.path })),
                ...guideLinks.map(link => ({ label: link.label, href: link.path })),
                { label: 'My Journal', href: '/journal' },
                { label: 'Clinic Gallery', href: '/gallery' },
                { label: 'Assessments', href: '/assessments' },
                { label: 'Contact & Clinic Hours', href: '/contact' },
              ].map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(link.href);
                    }}
                    className="text-[#E8DFD0]/85 hover:text-[#E7D3A1] transition-colors"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
            </ul>
          </div>

          {/* Policies */}
          <div className="lg:col-span-3 space-y-4">
            <h3 className="font-nav text-xs uppercase tracking-[0.2em] text-[#D4AF37] font-semibold">
              Policies &amp; Care
            </h3>
            <ul className="space-y-2.5 text-sm">
              {[
                { label: 'Privacy Policy', href: '/privacy-policy' },
                { label: 'Terms and Conditions', href: '/terms' },
                { label: 'Shipping Policy', href: '/shipping-policy' },
                { label: 'Return and Refund Policy', href: '/refund-policy' },
                { label: 'Cancellation Policy', href: '/cancellation-policy' },
                { label: 'Medical Disclaimer', href: '/medical-disclaimer' },
                { label: 'Help & FAQs', href: '/faqs' },
              ].map((link) => (
                <li key={link.href}>
                  <a
                    href={link.href}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(link.href);
                    }}
                    className="text-[#E8DFD0]/85 hover:text-[#E7D3A1] transition-colors"
                  >
                    {link.label}
                  </a>
                </li>
              ))}
              <li>
                <button
                  type="button"
                  onClick={(e) => requestOpenCookieSettings(e.currentTarget)}
                  className="text-[#E7D3A1] hover:text-[#FFFCF5] transition-colors focus-visible:outline-2 focus-visible:outline-[#D4AF37]"
                >
                  Cookie settings
                </button>
              </li>
            </ul>
          </div>

          {/* Clinic Contact */}
          <div className="lg:col-span-3 space-y-4">
            <h3 className="font-nav text-xs uppercase tracking-[0.12em] text-[#D4AF37] font-semibold">
              Clinic
            </h3>
            <div className="space-y-3 text-sm text-[#D4CAD8]">
              <p className="flex items-start gap-2.5">
                <MapPin className="w-4 h-4 text-[#C5A059] shrink-0 mt-0.5" strokeWidth={1.5} />
                <span>{formatClinicAddress(settings.clinicAddress)}</span>
              </p>
              <p className="text-xs text-[#A99BB0]">{formatClinicHours(settings.clinicHours)}</p>
              <p>
                <a
                  href="tel:+919769113556"
                  onClick={() => trackEvent('phone_enquiry_click', { location: 'footer' })}
                  className="hover:text-[#E7D3A1] font-numeric transition-colors"
                >
                  Call: +91 97691 13556
                </a>
              </p>
              <p>
                <a
                  href="https://wa.me/919769365699"
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackEvent('whatsapp_enquiry_click', { location: 'footer_text' })}
                  className="hover:text-[#E7D3A1] font-numeric transition-colors"
                >
                  WhatsApp: +91 97693 65699
                </a>
              </p>
              <p>
                <a
                  href="mailto:contact@atmiyaayurveda.com"
                  className="hover:text-[#E7D3A1] whitespace-nowrap transition-colors"
                >
                  contact@atmiyaayurveda.com
                </a>
              </p>
            </div>
          </div>
        </div>

        {/* Medical Disclaimer & Copyright */}
        <div className="pt-8 space-y-4">
          <p className="text-xs text-[#A99BB0] leading-relaxed max-w-4xl">
            Medical Disclaimer: Information provided on this website is for educational and general
            informational purposes. Ayurvedic recommendations should be personalised under the
            guidance of a qualified healthcare practitioner. Do not discontinue prescribed medical
            treatment without consulting your treating physician.
          </p>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-[#D4CAD8] font-nav">
            <p>© {year} Atmiya Ayurveda. All rights reserved.</p>
            <p>Andheri West &amp; Malad West, Mumbai · atmiyaayurveda.com</p>
          </div>
        </div>
      </div>
    </footer>
  );
};
