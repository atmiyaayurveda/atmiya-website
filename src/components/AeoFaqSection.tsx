import React from 'react';
import { ChevronDown } from 'lucide-react';
import { ATMIYA_AEO_FAQS, type AeoFaqItem } from '../seo/aeoFaqs.ts';

interface AeoFaqSectionProps {
  items?: AeoFaqItem[];
  eyebrow?: string;
  heading?: string;
  className?: string;
}

export const AeoFaqSection: React.FC<AeoFaqSectionProps> = ({
  items = ATMIYA_AEO_FAQS,
  eyebrow = 'Frequently Asked Questions',
  heading = 'Common Questions About Ayurvedic Care in Mumbai',
  className = '',
}) => {
  return (
    <section
      aria-label="Frequently Asked Questions"
      className={`max-w-5xl mx-auto ${className}`}
    >
      <div className="text-center space-y-2 mb-8">
        <p className="text-xs font-nav tracking-[0.2em] uppercase text-[#D4AF37] font-semibold">
          {eyebrow}
        </p>
        <h2 className="font-editorial text-3xl sm:text-4xl font-medium text-[#FFFFFF]">
          {heading}
        </h2>
      </div>

      <div className="space-y-3">
        {items.map((faq) => (
          <details
            key={faq.question}
            className="group obsidian-glass rounded-2xl border border-white/15 open:border-[#D4AF37]/45 transition-colors"
          >
            <summary className="list-none cursor-pointer px-5 sm:px-6 py-4 flex items-center justify-between gap-4 text-left text-sm sm:text-base font-medium text-[#FFFFFF] select-none [&::-webkit-details-marker]:hidden">
              <span>{faq.question}</span>
              <ChevronDown
                className="w-4 h-4 text-[#D4AF37] shrink-0 transition-transform duration-200 group-open:rotate-180"
                aria-hidden="true"
              />
            </summary>
            <div className="px-5 sm:px-6 pb-5 pt-0 text-sm text-[#D6D1E0] leading-relaxed border-t border-white/10 mt-1 pt-3">
              {faq.answer}
            </div>
          </details>
        ))}
      </div>

      <p className="text-[11px] text-[#D6D1E0]/75 text-center mt-6">
        Educational information only. Ayurvedic recommendations are personalised by a qualified
        practitioner and do not replace emergency or prescribed medical care.
      </p>
    </section>
  );
};
