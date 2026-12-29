import React, { useEffect } from 'react';
import { useStore } from '../context/StoreContext.tsx';
import { resolveSeoForRoute } from '../seo/seoConfig.ts';

function upsertMetaTag(attr: 'name' | 'property', key: string, content: string): void {
  let el = document.head.querySelector(`meta[${attr}="${key}"]`) as HTMLMetaElement | null;
  if (!el) {
    el = document.createElement('meta');
    el.setAttribute(attr, key);
    document.head.appendChild(el);
  }
  el.setAttribute('content', content);
}

function upsertCanonicalLink(href: string): void {
  let el = document.head.querySelector('link[rel="canonical"]') as HTMLLinkElement | null;
  if (!el) {
    el = document.createElement('link');
    el.setAttribute('rel', 'canonical');
    document.head.appendChild(el);
  }
  el.setAttribute('href', href);
}

export const SeoHead: React.FC = () => {
  const { currentPath, products, articles, doctors, settings } = useStore();

  useEffect(() => {
    const includeDrafts =
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('preview') === '1';
    const seo = resolveSeoForRoute(currentPath, {
      products,
      articles,
      doctors,
      settings,
      includeDrafts,
    });

    document.title = seo.title;
    upsertCanonicalLink(seo.canonicalUrl);

    upsertMetaTag('name', 'description', seo.description);
    upsertMetaTag('name', 'keywords', seo.keywords);
    upsertMetaTag('name', 'robots', seo.robots);
    upsertMetaTag('name', 'geo.region', 'IN-MH');
    upsertMetaTag('name', 'geo.placename', 'Mumbai, Maharashtra');

    upsertMetaTag('property', 'og:locale', 'en_IN');
    upsertMetaTag('property', 'og:title', seo.title);
    upsertMetaTag('property', 'og:description', seo.description);
    upsertMetaTag('property', 'og:type', seo.ogType);
    upsertMetaTag('property', 'og:url', seo.canonicalUrl);
    upsertMetaTag('property', 'og:site_name', 'Atmiya Ayurveda');
    upsertMetaTag('property', 'og:image', seo.ogImage);

    upsertMetaTag('name', 'twitter:card', seo.twitterCard);
    upsertMetaTag('name', 'twitter:title', seo.title);
    upsertMetaTag('name', 'twitter:description', seo.description);
    upsertMetaTag('name', 'twitter:image', seo.ogImage);

    // Replace existing managed JSON-LD scripts cleanly
    document.head
      .querySelectorAll('script[type="application/ld+json"][data-atmiya-seo="true"]')
      .forEach((node) => node.remove());

    for (const schema of seo.jsonLd) {
      const script = document.createElement('script');
      script.type = 'application/ld+json';
      script.setAttribute('data-atmiya-seo', 'true');
      script.textContent = JSON.stringify(schema);
      document.head.appendChild(script);
    }
  }, [currentPath, products, articles, doctors, settings]);

  return null;
};
