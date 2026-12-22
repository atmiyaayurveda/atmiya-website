import {
  INITIAL_ARTICLES,
  INITIAL_DOCTORS,
  INITIAL_PRODUCTS,
  INITIAL_SETTINGS,
} from '../server/seedData.ts';
import { injectSeoIntoHtml } from '../src/seo/htmlInjector.ts';
import {
  buildLlmsTxt,
  buildRobotsTxt,
  buildSitemapXml,
  getLegacyRedirectTarget,
  resolveSeoForRoute,
  type SeoContextData,
} from '../src/seo/seoConfig.ts';
import { getServiceAccountAccessToken } from './crypto.ts';
import { fsGetDoc, loadPublicCatalog } from './firestore.ts';
import { handleApiRequest } from './router.ts';
import { dispatchPreorderNotificationsCf } from './notifications.ts';
import { syncShiprocketOrders } from './shiprocketSync.ts';
import type { Env } from './types.ts';

const STATIC_FILE_EXT_RE =
  /\.(?:js|mjs|css|map|png|jpe?g|webp|gif|svg|ico|woff2?|ttf|eot|glb|gltf|json|zip|pdf|mp4|webm|txt|xml|html)$/i;

async function handleDbImage(imageId: string, env: Env): Promise<Response> {
  if (!/^[a-zA-Z0-9_\-]+$/.test(imageId)) {
    return new Response('Invalid image ID', { status: 400 });
  }
  const saToken = await getServiceAccountAccessToken(env);
  const doc = await fsGetDoc(`/product_images/${encodeURIComponent(imageId)}`, saToken);
  if (!doc) {
    return new Response('Media not found', { status: 404 });
  }

  let mimeType = '';
  let base64Payload = '';
  const chunkCount = typeof doc.chunkCount === 'number' ? doc.chunkCount : 0;

  if (chunkCount > 0 && chunkCount <= 30 && typeof doc.mimeType === 'string') {
    const allowedMime = /^(image\/(?:webp|jpeg|jpg|png)|video\/(?:mp4|webm|quicktime))$/.exec(doc.mimeType);
    if (!allowedMime) {
      return new Response('Media not found', { status: 404 });
    }
    mimeType = allowedMime[1] === 'image/jpg' ? 'image/jpeg' : allowedMime[1];
    const chunkDocs = await Promise.all(
      Array.from({ length: chunkCount }, (_, i) =>
        fsGetDoc(`/product_images/${encodeURIComponent(`${imageId}_c${i}`)}`, saToken),
      ),
    );
    const parts: string[] = [];
    for (const cDoc of chunkDocs) {
      if (!cDoc || typeof cDoc.data !== 'string') {
        return new Response('Media chunk missing', { status: 404 });
      }
      parts.push(cDoc.data);
    }
    base64Payload = parts.join('');
  } else {
    const dataUrl = typeof doc.dataUrl === 'string' ? doc.dataUrl : '';
    const match = /^data:(image\/(?:webp|jpeg|jpg|png)|video\/(?:mp4|webm|quicktime));base64,([A-Za-z0-9+/=]+)$/.exec(
      dataUrl,
    );
    if (!match) {
      return new Response('Image not found', { status: 404 });
    }
    mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
    base64Payload = match[2];
  }

  const binary = atob(base64Payload);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Response(bytes, {
    status: 200,
    headers: {
      'Content-Type': mimeType,
      'X-Content-Type-Options': 'nosniff',
      'Content-Security-Policy': "default-src 'none'",
      'Cache-Control': 'public, max-age=86400',
    },
  });
}

async function getSafeSeoCatalog(env: Env): Promise<SeoContextData> {
  try {
    const catalog = await loadPublicCatalog(env);
    return {
      products: catalog.products,
      articles: catalog.articles,
      doctors: catalog.doctors,
      settings: catalog.settings,
    };
  } catch {
    return {
      products: INITIAL_PRODUCTS,
      articles: INITIAL_ARTICLES,
      doctors: INITIAL_DOCTORS,
      settings: INITIAL_SETTINGS,
    };
  }
}

export default {
  scheduled(_event: unknown, env: Env, ctx: { waitUntil(promise: Promise<unknown>): void }): void {
    ctx.waitUntil(Promise.all([syncShiprocketOrders(env), dispatchPreorderNotificationsCf(env)]));
  },

  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname;

    // 0. Google Search Console HTML file verification (serve directly before ASSETS to avoid .html 307 strip)
    if (
      pathname === '/googlef464f08ac5dddfa3.html' ||
      pathname === '/googleaadda00730d4dfff.html'
    ) {
      const filename = pathname.slice(1);
      return new Response(`google-site-verification: ${filename}`, {
        status: 200,
        headers: {
          'Content-Type': 'text/html; charset=utf-8',
          'Cache-Control': 'public, max-age=300',
        },
      });
    }

    // 0b. Canonical HTTPS hostname redirect (www -> non-www)
    if (url.hostname === 'www.atmiyaayurveda.com') {
      return Response.redirect(`https://atmiyaayurveda.com${pathname}${url.search}`, 301);
    }

    if (pathname.startsWith('/api/')) {
      const segments = pathname.slice('/api/'.length).split('/').filter(Boolean);
      return handleApiRequest(request, env, segments);
    }

    if (pathname === '/api') {
      return handleApiRequest(request, env, []);
    }

    if (pathname.startsWith('/db-image/')) {
      const imageId = decodeURIComponent(pathname.slice('/db-image/'.length)).trim();
      return handleDbImage(imageId, env);
    }

    // 1. Legacy WordPress 301 permanent redirects
    const redirectTarget = getLegacyRedirectTarget(pathname);
    if (redirectTarget && redirectTarget !== pathname) {
      return Response.redirect(`${url.origin}${redirectTarget}`, 301);
    }

    // 2. Dynamic robots.txt
    if (pathname === '/robots.txt') {
      return new Response(buildRobotsTxt(), {
        status: 200,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'public, max-age=3600',
        },
      });
    }

    // 3. Dynamic XML Sitemap
    if (pathname === '/sitemap.xml') {
      const catalog = await getSafeSeoCatalog(env);
      return new Response(buildSitemapXml(catalog), {
        status: 200,
        headers: {
          'Content-Type': 'application/xml; charset=utf-8',
          'Cache-Control': 'public, max-age=300',
        },
      });
    }

    // 4. Plain-text llms.txt
    if (pathname === '/llms.txt') {
      const catalog = await getSafeSeoCatalog(env);
      return new Response(buildLlmsTxt(catalog), {
        status: 200,
        headers: {
          'Content-Type': 'text/plain; charset=utf-8',
          'Cache-Control': 'public, max-age=300',
        },
      });
    }

    // 5. Static asset pass-through (also serve /Atmiya_Ayurveda_Journal without .html)
    if (pathname === '/Atmiya_Ayurveda_Journal' || pathname === '/Atmiya_Ayurveda_Journal.html') {
      if (env.ASSETS) {
        const journalUrl = new URL('/Atmiya_Ayurveda_Journal.html', url.origin);
        return env.ASSETS.fetch(new Request(journalUrl.toString(), { method: request.method }));
      }
      return new Response('Not found', { status: 404 });
    }

    if (
      pathname.startsWith('/assets/') ||
      pathname.startsWith('/models/') ||
      pathname.startsWith('/download/') ||
      pathname.startsWith('/.well-known/') ||
      STATIC_FILE_EXT_RE.test(pathname)
    ) {
      if (env.ASSETS) {
        return env.ASSETS.fetch(request);
      }
      return new Response('Not found', { status: 404 });
    }

    // 6. HTML route handling with initial metadata injection + real HTTP 404s
    if (env.ASSETS) {
      const indexUrl = new URL('/index.html', url.origin);
      const assetResp = await env.ASSETS.fetch(new Request(indexUrl.toString(), { method: 'GET' }));
      if (assetResp.ok) {
        const html = await assetResp.text();
        const catalog = await getSafeSeoCatalog(env);
        const seo = resolveSeoForRoute(pathname, catalog);
        const injectedHtml = injectSeoIntoHtml(html, seo);

        const headers = new Headers(assetResp.headers);
        headers.set('Content-Type', 'text/html; charset=utf-8');
        headers.set('Cache-Control', 'no-cache');
        if (seo.statusCode === 404) {
          headers.set('X-Robots-Tag', 'noindex, nofollow');
        }

        return new Response(injectedHtml, {
          status: seo.statusCode,
          headers,
        });
      }
      return env.ASSETS.fetch(request);
    }

    return new Response('Not found', { status: 404 });
  },
};
