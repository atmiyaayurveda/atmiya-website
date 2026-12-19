export type AtmiyaAnalyticsEvent =
  | 'consultation_booking_start'
  | 'consultation_booking_complete'
  | 'whatsapp_enquiry_click'
  | 'phone_enquiry_click'
  | 'contact_form_complete'
  | 'view_item'
  | 'add_to_cart'
  | 'purchase';

const FORBIDDEN_PII_KEYS = new Set([
  'name',
  'fullName',
  'email',
  'phone',
  'mobile',
  'whatsapp',
  'address',
  'street',
  'houseNo',
  'landmark',
  'dob',
  'gender',
  'symptoms',
  'notes',
  'medicalHistory',
  'health',
  'message',
  'reason',
]);

declare global {
  interface Window {
    dataLayer?: Array<Record<string, unknown>>;
    gtag?: (...args: unknown[]) => void;
  }
}

export function sanitizeAnalyticsParams(
  params: Record<string, unknown> = {}
): Record<string, string | number | boolean> {
  const clean: Record<string, string | number | boolean> = {};
  for (const [key, value] of Object.entries(params)) {
    if (FORBIDDEN_PII_KEYS.has(key)) continue;
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') {
      clean[key] = value;
    }
  }
  return clean;
}

export function trackEvent(
  eventName: AtmiyaAnalyticsEvent,
  params: Record<string, unknown> = {}
): void {
  if (typeof window === 'undefined') return;
  const safeParams = sanitizeAnalyticsParams(params);
  try {
    if (Array.isArray(window.dataLayer)) {
      window.dataLayer.push({ event: eventName, ...safeParams });
    }
    if (typeof window.gtag === 'function') {
      window.gtag('event', eventName, safeParams);
    }
  } catch {
    // Analytics must never interrupt user flows
  }
}
