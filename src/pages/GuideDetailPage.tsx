import React from 'react';
import { ArrowLeft, ArrowRight, ExternalLink, FileCheck2 } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import {
  GUIDE_MEDICAL_DISCLAIMER,
  GUIDE_REVIEWERS,
  GUIDE_REVIEWS,
  getLiveComparisonRows,
  isGuideApproved,
  publicGuideLinks,
  type GuideDefinition,
} from '../seo/guidesRegistry.ts';

interface GuideDetailPageProps {
  guide: GuideDefinition;
  isPreview?: boolean;
}

export const GuideDetailPage: React.FC<GuideDetailPageProps> = ({ guide, isPreview = false }) => {
  const { navigate, products, settings } = useStore();
  const approved = isGuideApproved(guide, GUIDE_REVIEWS);
  const review = approved ? GUIDE_REVIEWS[guide.path] : undefined;
  const reviewer = review ? GUIDE_REVIEWERS[review.reviewerId] : undefined;
  const relatedLinks = publicGuideLinks(guide, isPreview);

  const isComparison = guide.path === '/guides/ayurvedic-tablets-comparison';
  const liveRows = isComparison ? getLiveComparisonRows(products, settings) : null;

  const parentBreadcrumb =
    guide.kind === 'article'
      ? { label: 'Blogs', href: '/blogs' }
      : guide.kind === 'guide'
        ? { label: 'Guides', href: '/shop' }
        : null;

  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>, href: string) => {
    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      navigate(href);
    }
  };

  return (
    <main className="bg-transparent text-[#FFFFFF] pt-28 pb-32 lg:pb-20 min-h-screen px-4 sm:px-6">
      <div className="max-w-5xl mx-auto space-y-7">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex flex-wrap items-center gap-2 text-xs sm:text-sm text-[#E7D3A1] font-nav">
          <a
            href="/"
            onClick={(e) => handleLinkClick(e, '/')}
            className="hover:underline"
          >
            Home
          </a>
          <span aria-hidden="true">/</span>
          {parentBreadcrumb && (
            <>
              <a
                href={parentBreadcrumb.href}
                onClick={(e) => handleLinkClick(e, parentBreadcrumb.href)}
                className="hover:underline"
              >
                {parentBreadcrumb.label}
              </a>
              <span aria-hidden="true">/</span>
            </>
          )}
          <span className="text-[#FFFFFF]/90">{guide.h1}</span>
        </nav>

        {/* Unpublished Draft Preview Notice */}
        {guide.requiresDoctorReview && !approved && (
          <div
            role="status"
            className="rounded-2xl border border-[#D4AF37]/60 bg-[#3B1E38]/75 px-5 py-4 text-xs sm:text-sm text-[#FFFCF5] space-y-1"
          >
            <p className="font-nav uppercase tracking-[0.14em] text-[#E7D3A1] font-semibold">
              Unpublished Draft Preview · Pending Physician Review
            </p>
            <p className="text-[#E8DFD0]">
              This {guide.kind === 'article' ? 'article' : 'guide'} is hidden from public menus, search engines, and the sitemap until reviewed by Dr. Sahaj S. Shah or Dr. Pranita S. Shah.
            </p>
          </div>
        )}

        {/* Header */}
        <header className="obsidian-glass rounded-[28px] p-7 sm:p-11 border border-white/20 space-y-4">
          <p className="text-xs font-nav tracking-[0.2em] uppercase text-[#D4AF37] font-semibold">
            Atmiya Ayurveda · {guide.categoryLabel}
          </p>
          <h1 className="font-editorial text-3xl sm:text-5xl font-medium leading-tight text-[#FFFFFF]">
            {guide.h1}
          </h1>
          <p className="text-base text-[#E2DFEB] leading-relaxed max-w-3xl">
            {guide.intro}
          </p>
          {reviewer && review && (
            <p className="inline-flex items-center gap-2 text-xs sm:text-sm text-[#E7D3A1] pt-1">
              <FileCheck2 className="w-4 h-4 shrink-0" />
              <span>
                Reviewed by{' '}
                <a
                  href={reviewer.path}
                  onClick={(e) => handleLinkClick(e, reviewer.path)}
                  className="underline hover:text-[#FFFFFF]"
                >
                  {reviewer.name}
                </a>{' '}
                ({reviewer.credentials}) on <time dateTime={review.reviewedOn}>{review.reviewedOn}</time>.
              </span>
            </p>
          )}
        </header>

        {/* Sections */}
        {guide.sections.map((section) => {
          const showLiveComparisonTable = isComparison && section.table && liveRows && liveRows.length > 0;
          return (
            <section
              key={section.heading}
              className="obsidian-glass rounded-[24px] p-6 sm:p-9 space-y-4 border border-white/15"
            >
              <h2 className="font-editorial text-2xl sm:text-3xl font-medium text-[#FFFFFF]">
                {section.heading}
              </h2>
              {section.body.map((paragraph, idx) => (
                <p key={idx} className="text-sm sm:text-base text-[#E2DFEB] leading-relaxed">
                  {paragraph}
                </p>
              ))}
              {section.bullets && section.bullets.length > 0 && (
                <ul className="list-disc pl-5 space-y-2 text-sm sm:text-base text-[#E2DFEB]">
                  {section.bullets.map((bullet) => (
                    <li key={bullet}>{bullet}</li>
                  ))}
                </ul>
              )}
              {showLiveComparisonTable ? (
                <div className="overflow-x-auto pt-2">
                  <table className="w-full text-left border-collapse text-xs sm:text-sm">
                    <thead>
                      <tr className="border-b border-[#D4AF37]/40 text-[#E7D3A1] font-nav">
                        <th className="py-2.5 pr-4">Product</th>
                        <th className="py-2.5 pr-4">Ingredients &amp; Extract</th>
                        <th className="py-2.5 pr-4">Pack Size</th>
                        <th className="py-2.5 pr-4">Price</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/10 text-[#E2DFEB]">
                      {liveRows.map((row) => (
                        <tr key={row.slug}>
                          <td className="py-3 pr-4 font-medium text-[#FFFFFF]">
                            <a
                              href={`/product/${row.slug}`}
                              onClick={(e) => handleLinkClick(e, `/product/${row.slug}`)}
                              className="underline decoration-[#D4AF37]/60 hover:text-[#E7D3A1]"
                            >
                              {row.name}
                            </a>
                          </td>
                          <td className="py-3 pr-4">{row.ingredients}</td>
                          <td className="py-3 pr-4 font-numeric">{row.packSize}</td>
                          <td className="py-3 pr-4 font-numeric text-[#E7D3A1] font-semibold">
                            {row.price}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              ) : (
                section.table && (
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
                )
              )}
            </section>
          );
        })}

        {/* FAQs */}
        {guide.faqs && guide.faqs.length > 0 && (
          <section className="obsidian-glass rounded-[24px] p-6 sm:p-9 space-y-4 border border-white/15">
            <h2 className="font-editorial text-2xl sm:text-3xl font-medium text-[#FFFFFF]">
              Frequently Asked Questions
            </h2>
            <div className="space-y-4">
              {guide.faqs.map((faq) => (
                <article key={faq.question} className="border-b border-white/10 pb-4 last:border-b-0 last:pb-0">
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
        )}

        {/* Related Links */}
        {relatedLinks.length > 0 && (
          <section className="obsidian-glass rounded-[24px] p-6 sm:p-9 space-y-4 border border-white/15">
            <h2 className="font-editorial text-2xl sm:text-3xl font-medium text-[#FFFFFF]">
              Related Pages &amp; Resources
            </h2>
            <div className="flex flex-wrap gap-3">
              {relatedLinks.map((link) => (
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
        )}

        {/* References & Educational Disclaimer */}
        <section className="obsidian-glass rounded-[24px] p-6 sm:p-9 space-y-4 border border-white/15">
          {guide.references && guide.references.length > 0 && (
            <>
              <h2 className="font-editorial text-2xl sm:text-3xl font-medium text-[#FFFFFF]">
                References
              </h2>
              <ul className="space-y-2 text-sm text-[#E7D3A1]">
                {guide.references.map((ref) => (
                  <li key={ref.url}>
                    <a
                      href={ref.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 underline hover:text-[#FFFFFF]"
                    >
                      <span>{ref.label}</span>
                      <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                    </a>
                  </li>
                ))}
              </ul>
            </>
          )}
          <p className="text-xs sm:text-sm text-[#D6D1E0] leading-relaxed pt-1">
            <strong className="text-[#E7D3A1]">Medical Disclaimer:</strong> {GUIDE_MEDICAL_DISCLAIMER}{' '}
            <a
              href="/medical-disclaimer"
              onClick={(e) => handleLinkClick(e, '/medical-disclaimer')}
              className="underline text-[#E7D3A1] hover:text-[#FFFFFF]"
            >
              Read full Medical Disclaimer
            </a>
            .
          </p>
        </section>

        <div>
          <a
            href={guide.kind === 'article' ? '/blogs' : '/shop'}
            onClick={(e) => handleLinkClick(e, guide.kind === 'article' ? '/blogs' : '/shop')}
            className="inline-flex items-center gap-2 text-xs font-nav uppercase tracking-[0.14em] text-[#E7D3A1] hover:text-[#FFFFFF]"
          >
            <ArrowLeft className="w-4 h-4" />
            <span>{guide.kind === 'article' ? 'Back to Blogs' : 'Visit Atmiya Shop'}</span>
          </a>
        </div>
      </div>
    </main>
  );
};
