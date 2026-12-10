import React from 'react';
import { ArrowRight } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';

interface ShopComingSoonProps {
  compact?: boolean;
}

const STAR_NODES = [
  { top: '12%', left: '14%', size: 2, opacity: 0.45 },
  { top: '18%', left: '78%', size: 2.5, opacity: 0.55 },
  { top: '26%', left: '24%', size: 1.5, opacity: 0.35 },
  { top: '22%', left: '62%', size: 2, opacity: 0.5 },
  { top: '34%', left: '88%', size: 1.5, opacity: 0.4 },
  { top: '42%', left: '11%', size: 2, opacity: 0.45 },
  { top: '68%', left: '18%', size: 1.5, opacity: 0.35 },
  { top: '74%', left: '84%', size: 2, opacity: 0.5 },
  { top: '82%', left: '34%', size: 2, opacity: 0.4 },
  { top: '80%', left: '66%', size: 1.5, opacity: 0.4 },
  { top: '15%', left: '46%', size: 1.5, opacity: 0.45 },
  { top: '88%', left: '14%', size: 2, opacity: 0.35 },
];

export const ShopComingSoon: React.FC<ShopComingSoonProps> = ({ compact = false }) => {
  const { navigate } = useStore();

  return (
    <div
      data-testid="shop-coming-soon"
      className={`relative w-full rounded-[32px] overflow-hidden border border-white/15 bg-[#05030C] flex items-center justify-center px-6 py-16 sm:py-20 shadow-[0_32px_90px_-30px_rgba(3,1,8,0.95)] ${
        compact ? 'min-h-[430px] sm:min-h-[490px]' : 'min-h-[520px] sm:min-h-[600px]'
      }`}
    >
      {/* Subtle Cosmic Plum & Obsidian Backdrop Gradient */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0"
        style={{
          background:
            'radial-gradient(circle at 50% 44%, rgba(80, 52, 95, 0.34) 0%, rgba(16, 10, 30, 0.72) 48%, rgba(5, 3, 12, 1) 100%)',
        }}
      />

      {/* Ambient Starfield & Distant Light Flair */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-0 overflow-hidden">
        {STAR_NODES.map((star, idx) => (
          <span
            key={idx}
            className="absolute rounded-full bg-white"
            style={{
              top: star.top,
              left: star.left,
              width: `${star.size}px`,
              height: `${star.size}px`,
              opacity: star.opacity,
              boxShadow: '0 0 8px rgba(231, 211, 161, 0.45)',
            }}
          />
        ))}
        {/* Soft lower-right warm celestial glow */}
        <div
          className="hidden sm:block absolute -bottom-8 right-[10%] w-40 h-40 rounded-full blur-2xl"
          style={{
            background:
              'radial-gradient(circle, rgba(231, 211, 161, 0.24) 0%, rgba(200, 43, 82, 0.12) 42%, transparent 72%)',
          }}
        />
      </div>

      {/* Eclipse Horizon Orb */}
      <div
        aria-hidden="true"
        className={`pointer-events-none relative flex items-center justify-center ${
          compact
            ? 'w-[280px] h-[280px] sm:w-[370px] sm:h-[370px]'
            : 'w-[300px] h-[300px] sm:w-[440px] sm:h-[440px]'
        }`}
      >
        {/* Outer atmospheric corona around upper limb */}
        <div
          className="absolute -inset-6 rounded-full blur-2xl opacity-85"
          style={{
            background:
              'conic-gradient(from 290deg at 50% 50%, rgba(155, 118, 255, 0.42) 0deg, rgba(231, 211, 161, 0.56) 52deg, rgba(200, 43, 82, 0.34) 115deg, transparent 195deg, rgba(138, 180, 248, 0.28) 310deg, rgba(155, 118, 255, 0.42) 360deg)',
          }}
        />

        {/* Crisp lit eclipse ring rim */}
        <div
          className="absolute inset-0 rounded-full p-[1.5px]"
          style={{
            background:
              'linear-gradient(155deg, rgba(255, 250, 235, 0.85) 0%, rgba(212, 175, 55, 0.52) 22%, rgba(200, 43, 82, 0.36) 44%, rgba(185, 165, 202, 0.12) 66%, transparent 86%)',
            boxShadow:
              '0 -16px 46px -8px rgba(231, 211, 161, 0.26), 0 -4px 28px -2px rgba(185, 165, 202, 0.3)',
          }}
        >
          {/* Deep dark planetary shadow interior */}
          <div
            className="w-full h-full rounded-full"
            style={{
              background:
                'radial-gradient(circle at 54% 58%, #070510 0%, #05030C 64%, #0B0718 92%, #1D1230 100%)',
            }}
          />
        </div>
      </div>

      {/* Centered Editorial Copy + Luminous Capsule Progress Bar */}
      <div className="absolute inset-0 z-10 flex flex-col items-center justify-center text-center px-6 pt-10 sm:pt-12">
        <p className="text-[10px] sm:text-xs font-nav uppercase tracking-[0.34em] text-[#B9A5CA] font-medium -mr-[0.34em]">
          Apothecary In Preparation
        </p>

        <h2 className="mt-3 sm:mt-4 font-nav text-2xl sm:text-4xl lg:text-[42px] font-semibold uppercase tracking-[0.42em] text-[#FFFFFF] -mr-[0.42em] drop-shadow-[0_6px_24px_rgba(0,0,0,0.85)]">
          Coming Soon
        </h2>

        <p className="mt-5 text-xs sm:text-sm text-[#D6D1E0]/85 max-w-md leading-relaxed">
          Curated Ayurvedic formulations are undergoing final classical compounding and clinic quality verification.
        </p>

        <div className="mt-6">
          <button
            type="button"
            onClick={() => navigate('/consultations')}
            className="min-h-[44px] px-6 py-2.5 rounded-full bg-white/[0.08] hover:bg-white/[0.15] border border-[#D4AF37]/45 text-[#E7D3A1] text-xs font-nav uppercase tracking-[0.14em] font-semibold inline-flex items-center gap-2 transition-colors"
          >
            <span>Book Practitioner Consultation</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
};
