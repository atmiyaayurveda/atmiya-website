import type { Product, StoreSettings } from '../types.ts';

// Conservative factual public descriptions while claims await label/regulatory review.
// Preserve underlying catalogue records, prices, inventory, ingredients, directions,
// precautions, product photos and order snapshots. This is not legal certification.
export function publicCatalogueProduct(product: Product): Product {
  const description = `${product.name}. Product information: refer to the package label for ingredients, pack details, directions and precautions.`;
  return { ...product, shortDescription: description, fullDescription: description };
}

export function publicGallerySettings(settings: StoreSettings): StoreSettings {
  // Do not delete the stored media. Only return non-testimonial items to the public.
  return { ...settings, galleryItems: Array.isArray(settings.galleryItems)
    ? settings.galleryItems.filter(item => item.category !== 'Testimonial')
    : settings.galleryItems };
}
