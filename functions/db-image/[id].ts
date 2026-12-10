import { getServiceAccountAccessToken } from '../../cf-server/crypto.ts';
import { fsGetDoc } from '../../cf-server/firestore.ts';
import type { PagesContext } from '../../cf-server/types.ts';

export async function onRequestGet(context: PagesContext<{ id?: string }>): Promise<Response> {
  const imageId = String(context.params?.id || '').trim();
  if (!/^[a-zA-Z0-9_\-]+$/.test(imageId)) {
    return new Response('Invalid image ID', { status: 400 });
  }

  const saToken = await getServiceAccountAccessToken(context.env);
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
