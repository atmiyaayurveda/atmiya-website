import test from 'node:test';
import assert from 'node:assert/strict';
import { SINGLE_HERBS_REGISTRY, SELLER_STATUTORY_DETAILS } from '../src/data/singleHerbsRegistry.ts';
import { buildProductSchema, resolveSeoForRoute } from '../src/seo/seoConfig.ts';
import { publicCatalogueProduct } from '../src/utils/publicCatalogueCopy.ts';

const REQUIRED_SLUGS = [
  'safed-musli-ghan-tablet',
  'ashwagandha',
  'brahmi',
  'giloy',
  'gudmar',
  'neem',
  'shatavari-ghan-tablet',
  'shrigru-ghan-tablet',
  'tulsi-ghan-tablet',
];

function makeMockProduct(slug) {
  return {
    id: `prod-${slug}`,
    slug,
    name: slug,
    category: 'Daily Wellness',
    packSize: '60 Tab',
    shortDescription: 'Vitality blood sugar cognitive memory antioxidant',
    fullDescription: 'Vitality blood sugar cognitive memory antioxidant',
    price: 549,
    inStock: true,
    stockCount: 25,
    imageUrl: '/assets/atmiya/placeholder.png',
    galleryUrls: [],
    ingredients: 'Bramhi Asparagus Adscendens 250mg#',
    usageInstructions: 'Take 1 tablet twice daily.',
    storageInstructions: 'Store in a cool dry place.',
    precautions: 'Consult physician.',
    requiresConsultation: true,
    labTestedHeavyMetals: true,
    noPreservatives: true,
    published: true,
    updatedAt: '2026-12-30T00:00:00Z',
  };
}

test('All 9 single-herb SKUs exist in SINGLE_HERBS_REGISTRY with DMRA/ASCI-compliant copy', () => {
  for (const slug of REQUIRED_SLUGS) {
    const entry = SINGLE_HERBS_REGISTRY[slug];
    assert.ok(entry, `Missing registry entry for ${slug}`);
    assert.equal(entry.packSizeDisplay, '60 Tablets');
    const combined = `${entry.compliantShortSummary} ${entry.compliantOverview} ${entry.seoTitle} ${entry.seoDescription}`.toLowerCase();
    assert.doesNotMatch(
      combined,
      /\b(cure|treat|diabetes|blood sugar|impotence|sexual|doctor recommended|100% safe|no side effects)\b/,
    );
  }
});

test('Safed Musli includes explicit Asparagus adscendens vs Chlorophytum borivilianum note', () => {
  const safedMusli = SINGLE_HERBS_REGISTRY['safed-musli-ghan-tablet'];
  assert.match(safedMusli.speciesNote, /Asparagus adscendens/);
  assert.match(safedMusli.speciesNote, /Chlorophytum borivilianum/);
});

test('publicCatalogueProduct gates unverified quality badges off by default and fixes Bramhi typo', () => {
  const brahmi = publicCatalogueProduct(makeMockProduct('brahmi'));
  assert.equal(brahmi.labTestedHeavyMetals, false);
  assert.equal(brahmi.noPreservatives, false);
  assert.doesNotMatch(brahmi.ingredients, /Bramhi/);
  assert.match(brahmi.ingredients, /Brahmi/);
  assert.equal(brahmi.packSize, '60 Tablets');
});

test('Product SSR HTML includes all 8 sections and JSON-LD omits aggregateRating', () => {
  const mockProd = publicCatalogueProduct(makeMockProduct('safed-musli-ghan-tablet'));
  const seo = resolveSeoForRoute('/product/safed-musli-ghan-tablet', {
    products: [mockProd],
    articles: [],
  });
  assert.equal(seo.statusCode, 200);
  const html = seo.bodySnapshotHtml;
  for (const heading of [
    'Overview',
    'Composition &amp; Label',
    'How to Use &amp; Precautions',
    'Quality &amp; Testing',
    'Ayurvedic Background',
    'Reviewed By',
    'FAQs',
    'Shipping, Returns &amp; Seller',
  ]) {
    assert.ok(html.includes(heading), `Missing SSR section: ${heading}`);
  }
  assert.ok(html.includes(SELLER_STATUTORY_DETAILS.gstin));
  assert.ok(html.includes('Asparagus adscendens'));

  const schema = buildProductSchema(mockProd);
  assert.equal(schema.aggregateRating, undefined);
  assert.equal(schema.offers.priceCurrency, 'INR');
  assert.ok(schema.offers.shippingDetails);
  assert.ok(schema.offers.hasMerchantReturnPolicy);
});
