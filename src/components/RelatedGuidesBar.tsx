import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { findGuideByPath, type GuideDefinition } from '../seo/guidesRegistry.ts';

interface RelatedGuidesBarProps {
  paths: readonly string[];
  heading?: string;
  className?: string;
}

export const RelatedGuidesBar: React.FC<RelatedGuidesBarProps> = ({
  paths,
  heading = 'Helpful Guides & FAQs',
  className = '',
}) => {
  const { navigate } = useStore();
  const isPreview =
    typeof window !== 'undefined' &&
    new URLSearchParams(window.location.search).get('preview') === '1';

  const visibleGuides = paths
    .map((p) => findGuideByPath(p, { includeDrafts: isPreview }))
    .filter((g): g is GuideDefinition => Boolean(g));

  if (visibleGuides.length === 0) return null;

  return (
    <section
      className={`obsidian-glass rounded-[24px] p-6 sm:p-7 border border-white/15 space-y-3 ${className}`}
    >
      <p className="text-xs font-nav uppercase tracking-[0.18em] text-[#D4AF37] font-semibold">
        {heading}
      </p>
      <div className="flex flex-wrap gap-2.5">
        {visibleGuides.map((g) => {
          const href = isPreview && g.requiresDoctorReview ? `${g.path}?preview=1` : g.path;
          return (
            <a
              key={g.path}
              href={href}
              onClick={(e) => {
                if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
                  e.preventDefault();
                  navigate(href);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-full border border-[#D4AF37]/40 px-4 py-2 text-xs sm:text-sm font-nav text-[#E7D3A1] hover:bg-[#D4AF37]/15 hover:text-[#FFFFFF] transition-colors"
            >
              <span>{g.h1}</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </a>
          );
        })}
      </div>
    </section>
  );
};
