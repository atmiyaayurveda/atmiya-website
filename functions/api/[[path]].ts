import { handleApiRequest } from '../../cf-server/router.ts';
import type { PagesContext } from '../../cf-server/types.ts';

export async function onRequest(context: PagesContext<{ path?: string | string[] }>): Promise<Response> {
  const rawPath = context.params?.path;
  const segments = Array.isArray(rawPath)
    ? rawPath.filter(Boolean)
    : typeof rawPath === 'string'
    ? rawPath.split('/').filter(Boolean)
    : [];

  return handleApiRequest(context.request, context.env, segments);
}
