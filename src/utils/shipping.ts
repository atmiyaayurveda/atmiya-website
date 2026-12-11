import type { ShippingTier } from '../types.ts';

export const DEFAULT_SHIPPING_TIERS: ShippingTier[] = [
  { maxProducts: 4, prepaidCharge: 125, codCharge: 175 },
  { maxProducts: 8, prepaidCharge: 175, codCharge: 225 },
  { maxProducts: 12, prepaidCharge: 275, codCharge: 325 },
];

export function sanitizeShippingTiers(raw: unknown): ShippingTier[] {
  if (!Array.isArray(raw)) return [...DEFAULT_SHIPPING_TIERS];
  const cleaned = raw
    .map((entry) => {
      const rec = (entry && typeof entry === 'object' ? entry : {}) as Record<string, unknown>;
      const maxProducts = Math.max(1, Math.round(Number(rec.maxProducts || 0)));
      const prepaidCharge = Math.max(0, Math.round(Number(rec.prepaidCharge ?? 0)));
      const codCharge = Math.max(0, Math.round(Number(rec.codCharge ?? 0)));
      if (!Number.isFinite(maxProducts) || maxProducts < 1) return null;
      return { maxProducts, prepaidCharge, codCharge };
    })
    .filter((t): t is ShippingTier => Boolean(t))
    .sort((a, b) => a.maxProducts - b.maxProducts);
  return cleaned.length > 0 ? cleaned : [...DEFAULT_SHIPPING_TIERS];
}

export function getMatchingShippingTier(totalQuantity: number, tiers?: ShippingTier[]): ShippingTier {
  const sorted = sanitizeShippingTiers(tiers && tiers.length > 0 ? tiers : DEFAULT_SHIPPING_TIERS);
  for (const tier of sorted) {
    if (totalQuantity <= tier.maxProducts) {
      return tier;
    }
  }
  return sorted[sorted.length - 1];
}

export function calculateShippingForQty(
  totalQuantity: number,
  isCod: boolean,
  tiers?: ShippingTier[],
): number {
  if (totalQuantity <= 0) return 0;
  const tier = getMatchingShippingTier(totalQuantity, tiers);
  return isCod ? tier.codCharge : tier.prepaidCharge;
}
