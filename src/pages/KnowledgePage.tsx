import React from 'react';
import { KNOWLEDGE_DISCLAIMER, knowledgeReviewers, publicKnowledgeLinks, type KnowledgePage as PageData, type KnowledgeReview } from '../seo/knowledgeRegistry.ts';

export const KnowledgePage: React.FC<{ page: PageData; review: KnowledgeReview }> = ({ page, review }) => {
  const reviewers = knowledgeReviewers(review);
  return (
    <main className="bg-transparent text-white pt-28 pb-20 min-h-screen px-4 sm:px-6">
      <div className="max-w-5xl mx-auto space-y-7">
        <nav aria-label="Breadcrumb" className="text-sm text-[#DFC285]">
          <a href="/" className="underline">Home</a> / <a href="/blogs" className="underline">Ayurvedic education</a> / {page.title}
        </nav>
        <header className="obsidian-glass rounded-[28px] p-7 sm:p-11 border border-white/20 space-y-5">
          <p className="text-xs font-nav tracking-[0.22em] uppercase text-[#C5A059] font-semibold">Atmiya Ayurveda · Educational Guide</p>
          <h1 className="font-editorial text-4xl sm:text-5xl font-medium leading-tight">{page.title}</h1>
          <p className="text-base text-[#E2DFEB] leading-relaxed">{page.intro}</p>
          <p className="text-sm text-[#DFC285]">Clinically reviewed by {reviewers.map((reviewer, i) => <React.Fragment key={reviewer.path}>{i > 0 ? ' and ' : ''}<span>{reviewer.name}</span></React.Fragment>)} on <time dateTime={review.reviewedOn}>{review.reviewedOn}</time>.</p>
        </header>
        {page.sections.map(section => (
          <section key={section.heading} className="obsidian-glass rounded-[24px] p-7 sm:p-9 space-y-3 border border-white/15">
            <h2 className="font-editorial text-3xl">{section.heading}</h2>
            {section.body.map((paragraph, index) => <p key={index} className="text-[#E2DFEB] leading-relaxed">{paragraph}</p>)}
          </section>
        ))}
        <section className="obsidian-glass rounded-[24px] p-7 space-y-3 border border-white/15">
          <h2 className="font-editorial text-3xl">Related resources</h2>
          <ul className="space-y-2">{publicKnowledgeLinks(page).map(link => <li key={link.path}><a href={link.path} className="underline text-[#DFC285]">{link.label}</a></li>)}</ul>
        </section>
        <section className="obsidian-glass rounded-[24px] p-7 space-y-3 border border-white/15">
          <h2 className="font-editorial text-3xl">References</h2>
          <ul className="space-y-2">{page.sources.map(source => <li key={source.url}><a href={source.url} target="_blank" rel="noopener noreferrer" className="underline text-[#DFC285]">{source.label}</a></li>)}</ul>
          <p className="text-sm text-[#D6D1E0]"><strong>Medical disclaimer:</strong> {KNOWLEDGE_DISCLAIMER}</p>
        </section>
      </div>
    </main>
  );
};
