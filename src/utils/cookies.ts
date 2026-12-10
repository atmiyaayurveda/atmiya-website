export interface CookieConsentState {
  version: 1;
  necessary: true;
  preferences: boolean;
  updatedAt: string;
}

export const CONSENT_KEY = 'atmiya_cookie_consent_v1';
export const CONSENT_CHANGED_EVENT = 'atmiya:cookie-consent-changed';
export const OPEN_COOKIE_SETTINGS_EVENT = 'atmiya:open-cookie-settings';

export function setCookieJson(name: string, value: unknown, maxAgeSeconds = 60 * 60 * 24 * 30): void {
  if (typeof document === 'undefined') return;
  try {
    const encoded = encodeURIComponent(JSON.stringify(value));
    const isHttps = typeof window !== 'undefined' && window.location.protocol === 'https:';
    const attrs = isHttps
      ? `Path=/; Max-Age=${maxAgeSeconds}; SameSite=None; Secure; Partitioned`
      : `Path=/; Max-Age=${maxAgeSeconds}; SameSite=Lax`;
    document.cookie = `${name}=${encoded}; ${attrs}`;
  } catch {
    // ignore cookie size/privacy restrictions
  }
}

export function getCookieJson<T>(name: string): T | null {
  if (typeof document === 'undefined' || !document.cookie) return null;
  try {
    const prefix = `${name}=`;
    const parts = document.cookie.split(';');
    for (const raw of parts) {
      const part = raw.trim();
      if (part.startsWith(prefix)) {
        const rawVal = part.slice(prefix.length);
        return JSON.parse(decodeURIComponent(rawVal)) as T;
      }
    }
    return null;
  } catch {
    return null;
  }
}

export function deleteCookie(name: string): void {
  if (typeof document === 'undefined') return;
  try {
    document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=Lax`;
    if (typeof window !== 'undefined' && window.location.protocol === 'https:') {
      document.cookie = `${name}=; Path=/; Max-Age=0; SameSite=None; Secure; Partitioned`;
    }
  } catch {
    // ignore
  }
}

export function getStoredCookieConsent(): CookieConsentState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.localStorage.getItem(CONSENT_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as CookieConsentState;
      if (parsed && parsed.version === 1 && typeof parsed.preferences === 'boolean') {
        return parsed;
      }
    }
  } catch {
    // fallback to cookie
  }
  const fromCookie = getCookieJson<CookieConsentState>(CONSENT_KEY);
  if (fromCookie && fromCookie.version === 1 && typeof fromCookie.preferences === 'boolean') {
    return fromCookie;
  }
  return null;
}

export function clearOptionalCookiesAndStorage(): void {
  deleteCookie('atmiya_wishlist');
  deleteCookie('atmiya_recent');
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.removeItem('atmiya_wishlist_v1');
      window.localStorage.removeItem('atmiya_recent_v1');
    } catch {
      // ignore
    }
  }
}

export function saveCookieConsent(preferences: boolean): CookieConsentState {
  const state: CookieConsentState = {
    version: 1,
    necessary: true,
    preferences,
    updatedAt: new Date().toISOString(),
  };
  setCookieJson(CONSENT_KEY, state, 60 * 60 * 24 * 180);
  if (typeof window !== 'undefined') {
    try {
      window.localStorage.setItem(CONSENT_KEY, JSON.stringify(state));
    } catch {
      // ignore
    }
    if (!preferences) {
      clearOptionalCookiesAndStorage();
    }
    window.dispatchEvent(new CustomEvent(CONSENT_CHANGED_EVENT, { detail: state }));
  }
  return state;
}

export function requestOpenCookieSettings(opener?: HTMLElement | null): void {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent(OPEN_COOKIE_SETTINGS_EVENT, { detail: { opener: opener || null } }));
}

export function buildApiHeaders(
  token?: string | null,
  extra?: Record<string, string>,
): Record<string, string> {
  const headers: Record<string, string> = {
    'X-Requested-With': 'AtmiyaSPA',
    ...(extra || {}),
  };
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }
  return headers;
}
