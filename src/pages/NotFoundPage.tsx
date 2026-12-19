import React from 'react';
import { ArrowRight, Home, ShoppingBag, Stethoscope } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';

export const NotFoundPage: React.FC = () => {
  const { navigate } = useStore();

  return (
    <div className="min-h-[72vh] flex items-center justify-center px-4 sm:px-6 py-24">
      <div className="max-w-2xl w-full obsidian-glass rounded-[28px] border border-white/20 p-8 sm:p-12 text-center space-y-6">
        <p className="text-xs font-nav uppercase tracking-[0.2em] text-[#D4AF37] font-semibold">
          404 · Page Not Found
        </p>
        <h1 className="font-editorial text-4xl sm:text-5xl font-medium text-[#FFFFFF] leading-tight">
          This Path Could Not Be Found
        </h1>
        <p className="text-base text-[#D6D1E0] leading-relaxed max-w-lg mx-auto">
          The page or formulation you are looking for may have moved or is no longer available.
          Continue exploring Atmiya Ayurveda using the links below.
        </p>

        <div className="pt-4 flex flex-wrap items-center justify-center gap-3">
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              navigate('/');
            }}
            className="inline-flex items-center gap-2 rounded-full bg-[#D4AF37] px-6 py-3 text-sm font-nav font-semibold text-[#180F1F] hover:bg-[#E7D3A1] transition-colors"
          >
            <Home className="w-4 h-4" />
            Home
          </a>

          <a
            href="/consultations"
            onClick={(e) => {
              e.preventDefault();
              navigate('/consultations');
            }}
            className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/5 px-6 py-3 text-sm font-nav font-medium text-[#FFFFFF] hover:border-[#D4AF37]/60 hover:bg-white/10 transition-colors"
          >
            <Stethoscope className="w-4 h-4 text-[#D4AF37]" />
            Consultations
          </a>

          <a
            href="/shop"
            onClick={(e) => {
              e.preventDefault();
              navigate('/shop');
            }}
            className="inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/5 px-6 py-3 text-sm font-nav font-medium text-[#FFFFFF] hover:border-[#D4AF37]/60 hover:bg-white/10 transition-colors"
          >
            <ShoppingBag className="w-4 h-4 text-[#D4AF37]" />
            Shop
            <ArrowRight className="w-3.5 h-3.5" />
          </a>
        </div>
      </div>
    </div>
  );
};
