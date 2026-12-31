import type { Product, StoreSettings } from '../types.ts';
import { getSingleHerbEntry } from '../data/singleHerbsRegistry.ts';
import {
  getProductDisplayTitle,
  hasVerifiedQualityProof,
  isPlaceholderText,
  sanitizeProductClaims,
} from './productSeoHelpers.ts';

// Conservative factual public descriptions with disease/treatment claims sanitized.
// Preserves underlying catalogue records, prices, inventory, ingredients, directions,
// precautions, product photos and order snapshots.
export function publicCatalogueProduct(product: Product): Product {
  const registry = getSingleHerbEntry(product.slug);
  const verifiedProof = hasVerifiedQualityProof(product);
  if (registry) {
    return {
      ...product,
      packSize: registry.packSizeDisplay,
      shortDescription: registry.compliantShortSummary,
      fullDescription: registry.compliantOverview,
      ingredients: registry.verbatimIngredients,
      usageInstructions: registry.usageInstructions,
      storageInstructions: registry.storageInstructions,
      precautions: registry.precautions,
      extractFootnote: product.extractFootnote || registry.extractFootnote,
      labTestedHeavyMetals: verifiedProof && product.labTestedHeavyMetals,
      noPreservatives: verifiedProof && product.noPreservatives,
    };
  }

  const title = getProductDisplayTitle(product);
  const pack =
    product.packSize && product.packSize.trim() && !isPlaceholderText(product.packSize)
      ? product.packSize.trim()
      : '';
  const ingredients =
    product.ingredients && product.ingredients.trim() && !isPlaceholderText(product.ingredients)
      ? product.ingredients.trim()
      : '';
  const storage =
    product.storageInstructions &&
    product.storageInstructions.trim() &&
    !isPlaceholderText(product.storageInstructions)
      ? product.storageInstructions.trim()
      : 'Store in a cool, dry place away from direct sunlight.';
  const head = pack ? `${title} (${pack}).` : `${title}.`;
  const labelFallback = ingredients
    ? `${head} Composition: ${ingredients}. ${storage}`
    : `${head} ${storage}`;

  const shortDescription = !isPlaceholderText(product.shortDescription)
    ? sanitizeProductClaims(product.shortDescription)
    : labelFallback;
  const fullDescription = !isPlaceholderText(product.fullDescription)
    ? sanitizeProductClaims(product.fullDescription)
    : labelFallback;

  return {
    ...product,
    shortDescription,
    fullDescription,
    labTestedHeavyMetals: verifiedProof && product.labTestedHeavyMetals,
    noPreservatives: verifiedProof && product.noPreservatives,
  };
}

export function publicGallerySettings(settings: StoreSettings): StoreSettings {
  // Do not delete the stored media. Only return non-testimonial items to the public.
  return {
    ...settings,
    galleryItems: Array.isArray(settings.galleryItems)
      ? settings.galleryItems.filter((item) => item.category !== 'Testimonial')
      : settings.galleryItems,
  };
}
