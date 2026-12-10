export async function safeJson<T = Record<string, unknown>>(
  resp: Response,
  fallback?: T,
): Promise<T> {
  try {
    const text = await resp.text();
    if (!text || !text.trim()) {
      return (fallback ?? ({} as T));
    }
    return JSON.parse(text) as T;
  } catch {
    if (fallback !== undefined) return fallback;
    return {
      error: `Server returned an unexpected response (HTTP ${resp.status}). Please try again.`,
    } as unknown as T;
  }
}
