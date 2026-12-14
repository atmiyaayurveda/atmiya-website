import { getServiceAccountAccessToken } from './crypto.ts';
import { fsGetDoc } from './firestore.ts';
import { handleApiRequest } from './router.ts';
import { syncShiprocketOrders } from './shiprocketSync.ts';
import type { Env } from './types.ts';

async function handleDbImage(imageId: string, env: Env): Promise<Response> {
  if (!/^[a-zA-Z0-9_\-]+$/.test(imageId)) {
    return new Response('Invalid image ID', { status: 400 });
  }
  const saToken = await getServiceAccountAccessToken(env);
  const doc = await fsGetDoc(`/product_images/${encodeURIComponent(imageId)}`, saToken);
  const dataUrl = typeof doc?.dataUrl === 'string' ? doc.dataUrl : '';
  const match = /^data:(image\/(?:webp|jpeg|jpg|png));base64,([A-Za-z0-9+/=]+)$/.exec(dataUrl);
  if (!match) {
    return new Response('Image not found', { status: 404 });
  }
  const mimeType = match[1] === 'image/jpg' ? 'image/jpeg' : match[1];
  const binary = atob(match[2]);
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

export default {
  scheduled(_event: unknown, env: Env, ctx: { waitUntil(promise: Promise<unknown>): void }): void {
    ctx.waitUntil(syncShiprocketOrders(env));
  },

  async fetch(request: Request, env: Env): Promise<Response> {
    const url = new URL(request.url);
    const pathname = url.pathname;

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

    if (env.ASSETS) {
      return env.ASSETS.fetch(request);
    }

    return new Response('Not found', { status: 404 });
  },
};
