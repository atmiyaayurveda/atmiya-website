import type { Product } from '../types.ts';

const DISPLAY_TITLE_BY_SLUG: Record<string, string> = {
  ashwagandha: 'Ashwagandha Ghan Tablets',
  brahmi: 'Brahmi (Bacopa Monnieri) Ghan Tablets',
  giloy: 'Giloy (Guduchi) Ghan Tablets',
  gudmar: 'Gudmar (Gurmar) Ghan Tablets',
  neem: 'Neem Ghan Tablets',
  'safed-musli-ghan-tablet': 'Safed Musli Ghan Tablets',
  'shatavari-ghan-tablet': 'Shatavari Ghan Tablets',
  'shrigru-ghan-tablet': 'Moringa (Shrigru) Ghan Tablets',
  'tulsi-ghan-tablet': 'Tulsi Ghan Tablets',
};

export function getProductDisplayTitle(product: Pick<Product, 'slug' | 'name'>): string {
  return DISPLAY_TITLE_BY_SLUG[product.slug] || product.name;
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
    .replace(/glucose regulation and sweet-taste perception/gi, 'traditional Ayurvedic practice')
    .replace(/& Reproductive Health Support/gi, '& Everyday Vitality')
    .replace(/support female reproductive health/gi, "complement women's everyday wellness")
    .replace(/Immune & Respiratory Wellness Support/gi, 'Traditional Botanical Wellness')
    .replace(/Immune Health & Everyday Wellness/gi, 'Traditional Botanical Wellness')
    .replace(/natural defence functions/gi, 'traditional wellness routines')
    .replace(/and respiratory health/gi, 'and seasonal routines')
    .replace(/\s{2,}/g, ' ')
    .trim();
}

export function getEffectiveProductDescription(product: Product): string {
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
  const base = getEffectiveProductDescription(product);
  // Strip leading "Herb Extract | Subtitle  " prefix so card stays 1-2 clean lines
  const pipeIdx = base.indexOf('|');
  let cleaned = base;
  if (pipeIdx !== -1 && pipeIdx < 48) {
    const afterPipe = base.slice(pipeIdx + 1).trim();
    const dblSpace = afterPipe.indexOf('  ');
    cleaned = dblSpace !== -1 ? afterPipe.slice(dblSpace + 2).trim() : afterPipe;
  }
  return cleaned.replace(/\s*Official label details(?: and pricing)? pending\.?/i, '').trim() || 'Classical Ayurvedic botanical formulation.';
}
