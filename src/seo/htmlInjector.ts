import type { SeoResolution } from './seoConfig.ts';

function escapeHtmlAttr(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/"/g, '&quot;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

function escapeHtmlText(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;');
}

export function injectSeoIntoHtml(html: string, seo: SeoResolution): string {
  const safeTitle = escapeHtmlText(seo.title);
  const safeDesc = escapeHtmlAttr(seo.description);
  const safeKeywords = escapeHtmlAttr(seo.keywords);
  const safeCanonical = escapeHtmlAttr(seo.canonicalUrl);
  const safeRobots = escapeHtmlAttr(seo.robots);
  const safeOgType = escapeHtmlAttr(seo.ogType);
  const safeOgImage = escapeHtmlAttr(seo.ogImage);
  const safeTwitterCard = escapeHtmlAttr(seo.twitterCard);

  let out = html;

  // Replace <title>...</title>
  out = out.replace(/<title>[\s\S]*?<\/title>/i, `<title>${safeTitle}</title>`);

  // Strip existing managed SEO tags so we never duplicate
  out = out
    .replace(/<meta\s+name="description"[^>]*>/gi, '')
    .replace(/<meta\s+name="keywords"[^>]*>/gi, '')
    .replace(/<meta\s+name="robots"[^>]*>/gi, '')
    .replace(/<meta\s+name="geo\.(?:region|placename)"[^>]*>/gi, '')
    .replace(/<link\s+rel="canonical"[^>]*>/gi, '')
    .replace(/<meta\s+property="og:(?:title|description|type|url|site_name|image|locale)"[^>]*>/gi, '')
    .replace(/<meta\s+name="twitter:(?:card|title|description|image)"[^>]*>/gi, '')
    .replace(/<script\s+type="application\/ld\+json"\s+data-atmiya-seo="true"[\s\S]*?<\/script>/gi, '');

  const jsonLdTags = seo.jsonLd
    .map(
      (schema) =>
        `    <script type="application/ld+json" data-atmiya-seo="true">${JSON.stringify(schema).replace(
          /</g,
          '\\u003c'
        )}</script>`
    )
    .join('\n');

  const injectedBlock = [
    `    <meta name="description" content="${safeDesc}" />`,
    `    <meta name="keywords" content="${safeKeywords}" />`,
    `    <meta name="robots" content="${safeRobots}" />`,
    `    <meta name="geo.region" content="IN-MH" />`,
    `    <meta name="geo.placename" content="Mumbai, Maharashtra" />`,
    `    <link rel="canonical" href="${safeCanonical}" />`,
    `    <meta property="og:locale" content="en_IN" />`,
    `    <meta property="og:title" content="${escapeHtmlAttr(seo.title)}" />`,
    `    <meta property="og:description" content="${safeDesc}" />`,
    `    <meta property="og:type" content="${safeOgType}" />`,
    `    <meta property="og:url" content="${safeCanonical}" />`,
    `    <meta property="og:site_name" content="Atmiya Ayurveda" />`,
    `    <meta property="og:image" content="${safeOgImage}" />`,
    `    <meta name="twitter:card" content="${safeTwitterCard}" />`,
    `    <meta name="twitter:title" content="${escapeHtmlAttr(seo.title)}" />`,
    `    <meta name="twitter:description" content="${safeDesc}" />`,
    `    <meta name="twitter:image" content="${safeOgImage}" />`,
    jsonLdTags,
  ]
    .filter(Boolean)
    .join('\n');

  out = out.replace(/<\/head>/i, `${injectedBlock}\n  </head>`);

  // Inject semantic HTML snapshot inside <div id="root"> for non-JS crawlers & AI engines.
  // React createRoot() cleanly replaces everything inside #root when JS executes.
  if (seo.bodySnapshotHtml) {
    out = out.replace(
      /<div id="root"><\/div>/i,
      `<div id="root"><div style="position:absolute;width:1px;height:1px;padding:0;margin:-1px;overflow:hidden;clip:rect(0,0,0,0);white-space:nowrap;border:0">${seo.bodySnapshotHtml}</div></div>`
    );
  }

  return out;
}
