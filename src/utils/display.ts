/**
 * Public-facing display formatters.
 * Strips internal template brackets (e.g. `[ADD PRICE]`, `[ADD COMPLETE CLINIC ADDRESS]`)
 * from customer-visible storefronts while leaving Admin inputs unaffected.
 */

export function formatClinicAddress(raw?: string | null): string {
  if (!raw || raw.includes('[ADD')) {
    return 'Atmiya Ayurveda Clinic, Andheri West, Mumbai, Maharashtra, India';
  }
  return raw;
}

export function formatClinicHours(raw?: string | null): string {
  if (!raw || raw.includes('[ADD')) {
    return 'Mon – Sat · By Scheduled Appointment';
  }
  return raw;
}

export function hasVerifiedMapsUrl(raw?: string | null): boolean {
  return Boolean(raw && !raw.includes('[ADD') && raw.startsWith('http'));
}

export function formatProductPrice(price: number | null | undefined, suffix = ''): string {
  if (typeof price === 'number' && price > 0) {
    return `₹${price.toLocaleString('en-IN')}${suffix}`;
  }
  return 'Price on Consultation';
}

export function formatLabelField(raw?: string | null, fallback = ''): string {
  if (!raw || raw.includes('[ADD')) {
    return fallback;
  }
  return raw;
}
