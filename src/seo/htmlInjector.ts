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
    .replace(/<meta\s+name="robots"[^>]*>/gi, '')
    .replace(/<link\s+rel="canonical"[^>]*>/gi, '')
    .replace(/<meta\s+property="og:(?:title|description|type|url|site_name|image)"[^>]*>/gi, '')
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
    `    <meta name="robots" content="${safeRobots}" />`,
    `    <link rel="canonical" href="${safeCanonical}" />`,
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
  return out;
}
