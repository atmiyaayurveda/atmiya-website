import React, { useState } from 'react';
import { ArrowUpRight, Eye, Heart, MessageCircle, Minus, Plus, ShoppingBag } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import type { Product } from '../types.ts';
import { formatProductPrice } from '../utils/display.ts';
import {
  getCompliantPackSize,
  getProductCardSummary,
  getProductDisplayTitle,
} from '../utils/productSeoHelpers.ts';
import { ProductVisualFrame } from './BotanicalArt.tsx';

export const ProductCard: React.FC<{ product: Product }> = ({ product }) => {
  const { cart, wishlist, toggleWishlist, addToCart, updateCartQty, setQuickViewProduct, navigate } = useStore();
  const [addError, setAddError] = useState<string | null>(null);
  const cartQty = cart.find((i) => i.productId === product.id)?.quantity || 0;
  const isWishlisted = wishlist.includes(product.id);
  const displayTitle = getProductDisplayTitle(product);
  const cardSummary = getProductCardSummary(product);
  const productHref = `/product/${product.slug}`;
  const handleLinkClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    if (!e.metaKey && !e.ctrlKey && !e.shiftKey && !e.altKey) {
      e.preventDefault();
      navigate(productHref);
    }
  };
  const hasVerifiedPrice = typeof product.price === 'number' && product.price > 0;
  const effectivelyInStock = product.inStock && product.stockCount > 1;
  const isLowStock = effectivelyInStock && product.stockCount <= 10;
  const canPurchase = hasVerifiedPrice && effectivelyInStock;

  return (
    <article className="ivory-card group flex flex-col rounded-[24px] border border-[rgba(29,21,32,0.10)] hover:border-[#C5A059] transition-[border-color,box-shadow,transform] duration-200 overflow-hidden">
      {/* Top Media Well */}
      <div className="relative aspect-[4/3] bg-[#EFE9DC] p-5 overflow-hidden border-b border-[rgba(29,21,32,0.10)]">
        <a
          href={productHref}
          onClick={handleLinkClick}
          className="w-full h-full block text-left"
          aria-label={`View details for ${displayTitle}`}
        >
          <ProductVisualFrame
            imageUrl={product.imageUrl}
            name={displayTitle}
            packSize={product.packSize}
            className="w-full h-full"
          />
        </a>

        {/* Top-Left Stock Highlight Badge */}
        {(isLowStock || !effectivelyInStock) && (
          <div className="absolute top-3.5 left-3.5 z-20 pointer-events-none">
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-nav font-bold uppercase tracking-wider backdrop-blur-md border ${
                !effectivelyInStock
                  ? 'bg-[#DC2626] border-[#FCA5A5] text-[#FFFFFF] shadow-[0_4px_16px_rgba(220,38,38,0.55)]'
                  : 'bg-gradient-to-r from-[#EA580C] to-[#D97706] border-[#FDE68A] text-[#FFFFFF] shadow-[0_4px_18px_rgba(234,88,12,0.65)]'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  !effectivelyInStock ? 'bg-[#FECACA]' : 'bg-[#FEF08A] animate-pulse'
                }`}
              />
              {!effectivelyInStock ? 'Out of Stock' : 'Few products left'}
            </span>
          </div>
        )}

        {/* Top Corner Luxury Controls */}
        <div className="absolute top-3.5 right-3.5 flex flex-col gap-1.5 z-10">
          <button
            type="button"
            onClick={() => toggleWishlist(product.id)}
            aria-label={
              isWishlisted ? `Remove ${product.name} from wishlist` : `Save ${product.name} to wishlist`
            }
            className={`w-10 h-10 rounded-full inline-flex items-center justify-center transition-colors border ${
              isWishlisted
                ? 'bg-[#231128] border-[#C5A059] text-[#F7F2E8]'
                : 'bg-[#FCFAF6]/90 backdrop-blur-md border-[rgba(29,21,32,0.15)] text-[#231128] hover:border-[#C5A059]'
            }`}
          >
            <Heart
              className={`w-4 h-4 ${isWishlisted ? 'fill-[#DFC285] text-[#DFC285]' : ''}`}
              strokeWidth={1.5}
            />
          </button>

          <button
            type="button"
            onClick={() => setQuickViewProduct(product)}
            aria-label={`Quick view ${product.name}`}
            className="w-10 h-10 rounded-full inline-flex items-center justify-center bg-[#FCFAF6]/90 backdrop-blur-md border border-[rgba(29,21,32,0.15)] text-[#231128] hover:border-[#C5A059] transition-colors"
          >
            <Eye className="w-4 h-4" strokeWidth={1.5} />
          </button>
        </div>
      </div>

      {/* Product Copy & Metadata */}
      <div className="flex-1 flex flex-col justify-between p-6">
        <div>
          <div className="flex items-center gap-2 text-xs font-nav text-[#695D6D]">
            <span className="truncate">{product.category}</span>
            <span aria-hidden="true">·</span>
            <span
              className={`shrink-0 ${
                !effectivelyInStock
                  ? 'px-2 py-0.5 rounded-full bg-[#991B1B]/12 border border-[#991B1B]/30 text-[#991B1B] font-semibold'
                  : isLowStock
                  ? 'px-2 py-0.5 rounded-full bg-[#C5A059]/20 border border-[#7D5B1C]/35 text-[#7D5B1C] font-semibold'
                  : 'font-semibold text-[#6B7A45]'
              }`}
            >
              {!effectivelyInStock ? 'Out of Stock' : isLowStock ? 'Few products left' : 'Available'}
            </span>
          </div>

          <div className="mt-2.5 flex items-baseline justify-between gap-3">
            <a
              href={productHref}
              onClick={handleLinkClick}
              className="font-editorial text-2xl font-medium text-[#1D1520] hover:text-[#7D5B1C] text-left leading-tight transition-colors"
            >
              {displayTitle}
            </a>
            <span className="font-numeric text-[15px] font-semibold text-[#7D5B1C] whitespace-nowrap shrink-0">
              {hasVerifiedPrice ? `₹${product.price!.toLocaleString('en-IN')}` : formatProductPrice(product.price)}
            </span>
          </div>

          <p className="mt-1 text-xs font-nav text-[#695D6D]">{getCompliantPackSize(product)}</p>
          <p className="mt-2.5 font-body text-sm text-[#4B404F] leading-relaxed line-clamp-2">
            {cardSummary}
          </p>

          {product.requiresConsultation && (
            <p className="mt-2.5 text-xs text-[#7D5B1C] font-medium">
              Practitioner guidance recommended
            </p>
          )}
        </div>

        <div className="mt-5 pt-4 border-t border-[rgba(29,21,32,0.10)] space-y-2">
          <div className="flex items-center gap-2.5">
            {canPurchase ? (
              cartQty > 0 ? (
                <div className="flex-1 min-h-[42px] rounded-full px-1.5 py-1 plum-pill-btn flex items-center justify-between gap-1">
                  <button
                    type="button"
                    aria-label={`Decrease quantity for ${product.name}`}
                    onClick={() => {
                      const res = updateCartQty(product.id, cartQty - 1);
                      setAddError(res.ok ? null : res.reason || 'Unable to update quantity.');
                    }}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-[#FFE69A] hover:bg-white/15 transition-colors cursor-pointer"
                  >
                    <Minus className="w-3.5 h-3.5" strokeWidth={2} />
                  </button>
                  <span className="font-numeric text-xs font-semibold text-[#FFFFFF] whitespace-nowrap px-1">
                    {cartQty} in Bag
                  </span>
                  <button
                    type="button"
                    aria-label={`Increase quantity for ${product.name}`}
                    onClick={() => {
                      const res = updateCartQty(product.id, cartQty + 1);
                      setAddError(res.ok ? null : res.reason || 'Unable to update quantity.');
                    }}
                    className="w-8 h-8 rounded-full flex items-center justify-center text-[#FFE69A] hover:bg-white/15 transition-colors cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" strokeWidth={2} />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => {
                    const res = addToCart(product.id, 1);
                    setAddError(res.ok ? null : res.reason || 'Unable to add item.');
                  }}
                  className="flex-1 min-h-[42px] rounded-full px-4 py-2 text-xs font-nav font-semibold plum-pill-btn inline-flex items-center justify-center gap-2 whitespace-nowrap transition-[filter,transform] duration-200"
                >
                  <ShoppingBag className="w-3.5 h-3.5 text-[#FFE69A]" strokeWidth={1.5} />
                  Add to Bag
                </button>
              )
            ) : (
              <button
                type="button"
                onClick={() => navigate('/consultations')}
                className="flex-1 min-h-[42px] rounded-full px-4 py-2 text-xs font-nav font-semibold plum-pill-btn inline-flex items-center justify-center gap-2 whitespace-nowrap transition-[filter,transform] duration-200"
              >
                <MessageCircle className="w-3.5 h-3.5 text-[#FFE69A]" strokeWidth={1.5} />
                {effectivelyInStock ? 'Enquire / Consult' : 'Out of Stock'}
              </button>
            )}

            <a
              href={productHref}
              onClick={handleLinkClick}
              aria-label={`View full details for ${displayTitle}`}
              className="min-h-[42px] rounded-full px-4 py-2 text-xs font-nav font-semibold ivory-pill-btn inline-flex items-center gap-1 whitespace-nowrap shrink-0 transition-[background-color,border-color,transform] duration-200"
            >
              Details
              <ArrowUpRight className="w-3.5 h-3.5" strokeWidth={1.5} />
            </a>
          </div>
          {addError && (
            <p role="alert" className="text-[11px] text-[#FFB3C6] leading-snug">
              {addError}
            </p>
          )}
        </div>
      </div>
    </article>
  );
};
