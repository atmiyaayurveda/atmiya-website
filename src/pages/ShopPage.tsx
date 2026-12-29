import React, { useMemo, useState } from 'react';
import { Search, SlidersHorizontal } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import type { ProductCategory } from '../types.ts';
import { calculateShippingForQty } from '../utils/shipping.ts';
import { GoldSeparator } from '../components/LuxuryChrome.tsx';
import { ProductCard } from '../components/ProductCard.tsx';
import { RelatedGuidesBar } from '../components/RelatedGuidesBar.tsx';
import { ShopComingSoon } from '../components/ShopComingSoon.tsx';

const CATEGORIES: Array<'All Products' | ProductCategory> = [
  'All Products',
  'Digestive Wellness',
  'Mind & Emotional Well-being',
  "Women's Wellness",
  'Respiratory Wellness',
  'Skin & Hair Care',
  'Daily Wellness',
  'Herbal Oils',
];

export const ShopPage: React.FC = () => {
  const { products, recentlyViewed, settings } = useStore();
  const productsVisible = settings.showProductsOnWebsite !== false;
  const [search, setSearch] = useState('');
  const [category, setCategory] = useState<'All Products' | ProductCategory>('All Products');
  const [stockOnly, setStockOnly] = useState(false);
  const [priceFilter, setPriceFilter] = useState<'all' | 'priced' | 'under1000' | 'over1000'>('all');
  const [sortBy, setSortBy] = useState<'alpha-asc' | 'alpha-desc' | 'price-asc' | 'price-desc'>(
    'alpha-asc',
  );
  const [mobileFiltersOpen, setMobileFiltersOpen] = useState(false);
  const activeFilterCount =
    (search.trim() ? 1 : 0) +
    (category !== 'All Products' ? 1 : 0) +
    (stockOnly ? 1 : 0) +
    (priceFilter !== 'all' ? 1 : 0);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      if (category !== 'All Products' && p.category !== category) return false;
      if (stockOnly && !p.inStock) return false;
      if (priceFilter === 'priced' && (p.price === null || p.price <= 0)) return false;
      if (priceFilter === 'under1000' && (p.price === null || p.price >= 1000)) return false;
      if (priceFilter === 'over1000' && (p.price === null || p.price < 1000)) return false;
      if (q) {
        return (
          p.name.toLowerCase().includes(q) ||
          p.category.toLowerCase().includes(q) ||
          p.shortDescription.toLowerCase().includes(q)
        );
      }
      return true;
    });

    return [...list].sort((a, b) => {
      if (sortBy === 'alpha-asc') return a.name.localeCompare(b.name);
      if (sortBy === 'alpha-desc') return b.name.localeCompare(a.name);
      if (sortBy === 'price-asc') {
        const pa = a.price ?? Number.MAX_SAFE_INTEGER;
        const pb = b.price ?? Number.MAX_SAFE_INTEGER;
        return pa - pb || a.name.localeCompare(b.name);
      }
      const pa = a.price ?? -1;
      const pb = b.price ?? -1;
      return pb - pa || a.name.localeCompare(b.name);
    });
  }, [products, category, stockOnly, priceFilter, sortBy, search]);

  const visibleCategories = useMemo(() => {
    const present = new Set(products.map((p) => p.category));
    const active = CATEGORIES.filter((c) => c === 'All Products' || present.has(c));
    return active.length > 2 ? active : [];
  }, [products]);
  const prepaidStart = calculateShippingForQty(1, false, settings.shippingTiers);
  const codStart = calculateShippingForQty(1, true, settings.shippingTiers);

  const recentProducts = useMemo(
    () =>
      recentlyViewed
        .map((id) => products.find((p) => p.id === id))
        .filter((p): p is NonNullable<typeof p> => Boolean(p)),
    [recentlyViewed, products],
  );

  if (!productsVisible) {
    return (
      <div className="bg-transparent text-[#FFFFFF] pt-28 pb-20 min-h-screen px-4 sm:px-6">
        <div className="max-w-7xl mx-auto">
          <div className="pb-8">
            <p className="text-xs font-nav tracking-[0.08em] text-[#D4AF37] font-medium">
              Atmiya Shop
            </p>
            <h1 className="font-editorial text-4xl sm:text-5xl font-medium text-[#FFFFFF] mt-2">
              Buy Ayurvedic Herbal <span className="text-[#E7D3A1]">Tablets Online</span>
            </h1>
          </div>
          <GoldSeparator className="mb-10" />
          <ShopComingSoon />
        </div>
      </div>
    );
  }

  return (
    <div className="bg-transparent text-[#FFFFFF] pt-28 pb-20 min-h-screen px-4 sm:px-6">
      <div className="max-w-7xl mx-auto">
        <div className="pb-8">
          <p className="text-xs font-nav tracking-[0.08em] text-[#D4AF37] font-medium">
            Atmiya Shop
          </p>
          <h1 className="font-editorial text-4xl sm:text-5xl font-medium text-[#FFFFFF] mt-2">
            Buy Ayurvedic Herbal <span className="text-[#E7D3A1]">Tablets Online</span>
          </h1>
          <p className="mt-2 text-sm text-[#D6D1E0] max-w-2xl">
            Shop Ayurvedic herbal tablets from Atmiya Ayurveda, including Ashwagandha, Brahmi, Giloy and Shatavari. View ingredients, pack sizes and prices.
          </p>
        </div>

        <GoldSeparator />

        {/* Mobile single Filter button so products appear on the first screen */}
        <div className="mt-5 flex items-center justify-between gap-3 md:hidden">
          <button
            type="button"
            onClick={() => setMobileFiltersOpen((v) => !v)}
            aria-expanded={mobileFiltersOpen}
            className="inline-flex items-center gap-2 min-h-[42px] px-4 py-2 rounded-full obsidian-glass border border-[#D4AF37]/45 text-xs font-nav uppercase tracking-[0.1em] font-semibold text-[#E7D3A1]"
          >
            <SlidersHorizontal className="w-3.5 h-3.5 text-[#D4AF37]" />
            <span>Filter{activeFilterCount > 0 ? ` (${activeFilterCount})` : ''}</span>
          </button>
          <span className="text-xs font-nav text-[#D6D1E0] font-numeric">
            {filtered.length} of {products.length}
          </span>
        </div>

        {/* Obsidian Liquid Glass Filter & Search Toolbar */}
        <div className={`${mobileFiltersOpen ? 'block' : 'hidden md:block'} mt-4 md:mt-8 obsidian-glass rounded-[24px] p-5 sm:p-6 space-y-5`}>
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
            <div className="md:col-span-5 relative">
              <Search className="w-4 h-4 text-[#D4AF37] absolute left-3.5 top-1/2 -translate-y-1/2" strokeWidth={1.5} />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Filter by formulation or concern"
                aria-label="Search formulations"
                className="w-full min-h-[44px] pl-10 pr-4 py-2 rounded-xl ivory-input"
              />
            </div>

            <div className="md:col-span-3">
              <select
                aria-label="Price filter"
                value={priceFilter}
                onChange={(e) =>
                  setPriceFilter(e.target.value as 'all' | 'priced' | 'under1000' | 'over1000')
                }
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl ivory-input"
              >
                <option value="all">Filter by price</option>
                <option value="priced">Verified INR Price Only</option>
                <option value="under1000">Under ₹1,000</option>
                <option value="over1000">₹1,000 and Above</option>
              </select>
            </div>

            <div className="md:col-span-2">
              <select
                aria-label="Sort products"
                value={sortBy}
                onChange={(e) =>
                  setSortBy(
                    e.target.value as 'alpha-asc' | 'alpha-desc' | 'price-asc' | 'price-desc',
                  )
                }
                className="w-full min-h-[44px] px-3.5 py-2 rounded-xl ivory-input"
              >
                <option value="alpha-asc">Alphabetical (A–Z)</option>
                <option value="alpha-desc">Alphabetical (Z–A)</option>
                <option value="price-asc">Price: Low to High</option>
                <option value="price-desc">Price: High to Low</option>
              </select>
            </div>

            <label className="md:col-span-2 inline-flex items-center gap-2.5 min-h-[44px] cursor-pointer text-xs font-nav text-[#FFFFFF] font-medium">
              <input
                type="checkbox"
                checked={stockOnly}
                onChange={(e) => setStockOnly(e.target.checked)}
                className="w-4 h-4 accent-[#C82B52]"
              />
              In Stock Only
            </label>
          </div>

          {visibleCategories.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-4 border-t border-white/15">
              {visibleCategories.map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategory(cat)}
                  className={`min-h-[36px] px-4 py-1.5 rounded-full text-xs font-nav transition-[border-color,background-color] duration-200 whitespace-nowrap ${
                    category === cat
                      ? 'bg-[#C82B52]/85 text-[#FFFFFF] border border-white/40 font-semibold shadow-[0_8px_20px_-6px_rgba(200,43,82,0.55)]'
                      : 'bg-white/6 text-[#D6D1E0] border border-white/15 hover:border-[#D4AF37]/60 hover:text-[#FFFFFF]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="mt-4 rounded-2xl border border-white/15 bg-white/[0.04] px-4 py-3 text-xs text-[#D6D1E0] flex flex-wrap items-center justify-between gap-2">
          <span>
            <strong className="text-[#E7D3A1]">Delivery &amp; Payment:</strong> Online payment (UPI, cards, net banking) shipping starts at ₹{prepaidStart.toLocaleString('en-IN')}
            {settings.codEnabled ? ` · Cash on Delivery starts at ₹${codStart.toLocaleString('en-IN')}` : ''}.
          </span>
        </div>

        {/* Results */}
        <p className="mt-6 text-xs font-nav text-[#D6D1E0] font-numeric">
          Showing {filtered.length} of {products.length} formulations
        </p>

        {filtered.length === 0 ? (
          <div className="mt-8 obsidian-glass rounded-[24px] p-12 text-center space-y-4">
            <p className="font-editorial text-2xl text-[#FFFFFF]">
              No formulations match your current filter selection.
            </p>
            <button
              type="button"
              onClick={() => {
                setSearch('');
                setCategory('All Products');
                setPriceFilter('all');
                setStockOnly(false);
              }}
              className="min-h-[44px] px-6 py-2.5 plum-pill-btn text-xs font-nav tracking-[0.08em] uppercase font-semibold"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="mt-6 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 lg:gap-8">
            {filtered.map((product) => (
              <ProductCard key={product.id} product={product} />
            ))}
          </div>
        )}

        {/* Recently Viewed */}
        {recentProducts.length > 0 && (
          <section className="mt-20 pt-12 border-t border-white/15">
            <h2 className="font-editorial text-3xl font-medium text-[#FFFFFF] mb-6">
              Recently Viewed
            </h2>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
              {recentProducts.slice(0, 3).map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </section>
        )}

        <RelatedGuidesBar
          className="mt-12"
          heading="Product Guides & Help"
          paths={[
            '/faqs',
            '/guides/ghan-vati-and-churna',
            '/guides/ayurvedic-tablets-comparison',
            '/blogs/ayurvedic-medicine-storage-and-expiry',
          ]}
        />
      </div>
    </div>
  );
};
