import type { Product, StoreSettings } from '../types.ts';
import { getProductDisplayTitle, isPlaceholderText } from './productSeoHelpers.ts';

// Conservative factual public descriptions built from each product's own label facts
// (botanical name, plant part, extract strength, pack size, storage).
// Preserves underlying catalogue records, prices, inventory, ingredients, directions,
// precautions, product photos and order snapshots with zero disease or treatment claims.
export function publicCatalogueProduct(product: Product): Product {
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
  const description = ingredients
    ? `${head} Composition: ${ingredients}. ${storage}`
    : `${head} ${storage}`;
  return { ...product, shortDescription: description, fullDescription: description };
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
