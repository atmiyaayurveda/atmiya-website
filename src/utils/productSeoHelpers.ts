import type { Product } from '../types.ts';
import { getSingleHerbEntry } from '../data/singleHerbsRegistry.ts';

const DISPLAY_TITLE_BY_SLUG: Record<string, string> = {
  ashwagandha: 'Ashwagandha Ghan Tablets',
  brahmi: 'Brahmi (Bacopa monnieri) Ghan Tablets',
  giloy: 'Giloy (Guduchi) Ghan Tablets',
  gudmar: 'Gudmar (Gurmar) Ghan Tablets',
  neem: 'Neem Ghan Tablets',
  'safed-musli-ghan-tablet': 'Safed Musli Ghan Tablets',
  'shatavari-ghan-tablet': 'Shatavari Ghan Tablets',
  'shrigru-ghan-tablet': 'Moringa (Shigru) Ghan Tablets',
  'tulsi-ghan-tablet': 'Tulsi Ghan Tablets',
};

export function getProductDisplayTitle(product: Pick<Product, 'slug' | 'name'>): string {
  const registry = getSingleHerbEntry(product.slug);
  if (registry) return registry.displayTitle;
  return DISPLAY_TITLE_BY_SLUG[product.slug] || product.name;
}

export function hasVerifiedQualityProof(product: Pick<Product, 'coaUrl' | 'hasBatchCoa'>): boolean {
  return Boolean(product.hasBatchCoa || (product.coaUrl && product.coaUrl.trim()));
}

export function getCompliantPackSize(product: Pick<Product, 'slug' | 'packSize'>): string {
  const registry = getSingleHerbEntry(product.slug);
  if (registry) return registry.packSizeDisplay;
  return product.packSize;
}

export function isPlaceholderText(raw?: string | null): boolean {
  if (!raw) return true;
  const trimmed = raw.trim();
  if (!trimmed) return true;
  return (
    /official description to be verified/i.test(trimmed) ||
    /\[ADD/i.test(trimmed) ||
    /official label details(?: and pricing)? pending/i.test(trimmed)
  );
}

export function sanitizeProductClaims(raw: string): string {
  return raw
    .replace(/Healthy Sugar Management Support/gi, 'Traditional Botanical Formulation')
    .replace(/sugar metabolism/gi, 'traditional dietary routines')
    .replace(/glucose regulation(?: and sweet-taste perception)?/gi, 'traditional Ayurvedic practice')
    .replace(/& Reproductive Health Support/gi, '& Everyday Vitality')
    .replace(/support female reproductive health/gi, "complement women's everyday wellness")
    .replace(/Immune & Respiratory Wellness Support/gi, 'Traditional Botanical Wellness')
    .replace(/Immune Health & Everyday Wellness/gi, 'Traditional Botanical Wellness')
    .replace(/natural defence functions/gi, 'traditional wellness routines')
    .replace(/and respiratory health/gi, 'and seasonal routines')
    .replace(/Bramhi/g, 'Brahmi')
    .replace(/Asparagus Adscendens/g, 'Asparagus adscendens')
    .replace(/Moringa Oleifera/g, 'Moringa oleifera')
    .replace(/Ocimum Sanctum/g, 'Ocimum sanctum')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function getEffectiveProductDescription(product: Product): string {
  const registry = getSingleHerbEntry(product.slug);
  if (registry) {
    return registry.compliantOverview;
  }
  if (!isPlaceholderText(product.fullDescription)) {
    return sanitizeProductClaims(product.fullDescription);
  }
  if (!isPlaceholderText(product.shortDescription)) {
    return sanitizeProductClaims(product.shortDescription);
  }
  const title = getProductDisplayTitle(product);
  const pack = product.packSize ? ` (${product.packSize})` : '';
  const ing = !isPlaceholderText(product.ingredients) ? ` Listed ingredients: ${product.ingredients}.` : '';
  return `${title}${pack} by Atmiya Ayurveda.${ing}`.trim();
}

export function getProductCardSummary(product: Product): string {
  const registry = getSingleHerbEntry(product.slug);
  if (registry) {
    return registry.compliantShortSummary;
  }
  const base = !isPlaceholderText(product.shortDescription)
    ? sanitizeProductClaims(product.shortDescription)
    : getEffectiveProductDescription(product);
  return base.replace(/\s*Official label details(?: and pricing)? pending\.?/i, '').trim() || 'Classical Ayurvedic botanical formulation.';
}
