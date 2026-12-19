import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowRight } from 'lucide-react';
import { MagneticButton } from './LuxuryChrome.tsx';

function useReducedMotionOrLowPower() {
  const [reduced, setReduced] = useState(false);
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => {
      const lowMem = (navigator as unknown as { deviceMemory?: number }).deviceMemory;
      setReduced(mq.matches || Boolean(lowMem && lowMem <= 2));
    };
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);
  return reduced;
}

interface HeroHerbSpec {
  url: string;
  alt: string;
  mobileUrl?: string;
  nx: number; // normalized screen X (-0.5 left to +0.5 right)
  ny: number; // normalized screen Y (-0.5 bottom to +0.5 top)
  sizePx: number;
  baseRotDeg: number;
  phase: number;
  mobile?: boolean;
  mobileNx?: number;
  mobileNy?: number;
  mobileSizePx?: number;
}

const BACK_HERBS: HeroHerbSpec[] = [
  {
    url: '/hero-herbs/ashwagandha.png',
    alt: 'Ashwagandha',
    nx: -0.4,
    ny: -0.04,
    sizePx: 145,
    baseRotDeg: -6,
    phase: 0.2,
    mobile: true,
    mobileNx: -0.36,
    mobileNy: 0.29,
    mobileSizePx: 86,
  },
  {
    url: '/hero-herbs/ashwagandha.png',
    alt: 'Ashwagandha',
    mobileUrl: '/hero-herbs/brahmi.png',
    nx: 0.4,
    ny: -0.02,
    sizePx: 145,
    baseRotDeg: 6,
    phase: 1.4,
    mobile: true,
    mobileNx: 0.36,
    mobileNy: 0.29,
    mobileSizePx: 118,
  },
  {
    url: '/hero-herbs/guduchi.png',
    alt: 'Guduchi',
    nx: -0.22,
    ny: -0.32,
    sizePx: 175,
    baseRotDeg: -5,
    phase: 2.1,
    mobile: true,
    mobileNx: -0.32,
    mobileNy: -0.36,
    mobileSizePx: 108,
  },
  {
    url: '/hero-herbs/pudina.png',
    alt: 'Pudina',
    nx: 0.22,
    ny: -0.32,
    sizePx: 185,
    baseRotDeg: 5,
    phase: 3.0,
    mobile: true,
    mobileNx: 0.32,
    mobileNy: -0.36,
    mobileSizePx: 112,
  },
  {
    url: '/hero-herbs/jatamansi.png',
    alt: 'Jatamansi',
    nx: -0.41,
    ny: 0.22,
    sizePx: 165,
    baseRotDeg: -8,
    phase: 4.1,
  },
  {
    url: '/hero-herbs/brahmi.png',
    alt: 'Brahmi',
    nx: 0.41,
    ny: 0.23,
    sizePx: 180,
    baseRotDeg: 6,
    phase: 5.2,
  },
];

const FRONT_HERBS: HeroHerbSpec[] = [
  {
    url: '/hero-herbs/pudina.png',
    alt: 'Pudina',
    nx: -0.38,
    ny: -0.27,
    sizePx: 185,
    baseRotDeg: -7,
    phase: 0.8,
  },
  {
    url: '/hero-herbs/jatamansi.png',
    alt: 'Jatamansi',
    nx: 0.38,
    ny: -0.26,
    sizePx: 175,
    baseRotDeg: 7,
    phase: 2.4,
  },
];

function HeroBotanicalLayer({
  layer,
  pointerRef,
}: {
  layer: 'back' | 'front';
  pointerRef: React.MutableRefObject<{ x: number; y: number; active: boolean }>;
}) {
  const reduced = useReducedMotionOrLowPower();
  const [isMobile, setIsMobile] = useState(false);
  const itemRefs = useRef<Array<HTMLDivElement | null>>([]);
  const offsetsRef = useRef<Array<{ x: number; y: number; rot: number }>>([]);

  useEffect(() => {
    const check = () => setIsMobile(window.innerWidth < 768);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);

  const specs = useMemo(() => {
    const list = layer === 'back' ? BACK_HERBS : FRONT_HERBS;
    return isMobile ? list.filter((s) => s.mobile) : list;
  }, [layer, isMobile]);

  useEffect(() => {
    if (reduced || isMobile) return;
    let raf = 0;
    let last = performance.now();

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const t = now / 1000;
      const damp = Math.min(1, dt * 6.5);

      specs.forEach((spec, idx) => {
        const el = itemRefs.current[idx];
        if (!el) return;
        if (!offsetsRef.current[idx]) {
          offsetsRef.current[idx] = { x: 0, y: 0, rot: 0 };
        }
        const off = offsetsRef.current[idx];

        let targetX = 0;
        let targetY = 0;
        let targetRot = 0;

        if (pointerRef.current.active) {
          const cursorNx = pointerRef.current.x * 0.5;
          const cursorNy = pointerRef.current.y * 0.5;
          const dx = spec.nx - cursorNx;
          const dy = spec.ny - cursorNy;
          const dist = Math.hypot(dx, dy);
          const repelRadius = 0.28;
          if (dist < repelRadius && dist > 0.001) {
            const force = Math.pow(1 - dist / repelRadius, 1.75);
            const ux = dx / dist;
            const uy = dy / dist;
            targetX = ux * force * 64;
            targetY = -uy * force * 44;
            targetRot = ux * force * 14;
          }
        }

        off.x += (targetX - off.x) * damp;
        off.y += (targetY - off.y) * damp;
        off.rot += (targetRot - off.rot) * damp;

        const breezeY = Math.cos(t * 0.7 + spec.phase) * 6;
        const breezeRot = Math.sin(t * 0.85 + spec.phase) * 2.2;

        el.style.transform = `translate3d(calc(-50% + ${(off.x).toFixed(1)}px), calc(-50% + ${(
          breezeY + off.y
        ).toFixed(1)}px), 0) rotate(${(spec.baseRotDeg + breezeRot + off.rot).toFixed(2)}deg)`;
      });

      raf = requestAnimationFrame(tick);
    };

    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [isMobile, pointerRef, reduced, specs]);

  if (reduced) return null;

  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none absolute inset-0 overflow-hidden ${
        layer === 'front' ? 'z-[12]' : 'z-[2]'
      }`}
    >
      {specs.map((spec, idx) => {
        const activeUrl = isMobile && spec.mobileUrl ? spec.mobileUrl : spec.url;
        const nx = isMobile && spec.mobileNx !== undefined ? spec.mobileNx : spec.nx;
        const ny = isMobile && spec.mobileNy !== undefined ? spec.mobileNy : spec.ny;
        const sizePx = isMobile && spec.mobileSizePx !== undefined ? spec.mobileSizePx : spec.sizePx;
        const leftPct = (0.5 + nx) * 100;
        const topPct = (0.5 - ny) * 100;

        return (
          <div
            key={`${layer}-${activeUrl}-${idx}`}
            ref={(node) => {
              itemRefs.current[idx] = node;
            }}
            style={{
              left: `${leftPct}%`,
              top: `${topPct}%`,
              width: `${sizePx}px`,
              transform: `translate3d(-50%, -50%, 0) rotate(${spec.baseRotDeg}deg)`,
              willChange: isMobile ? undefined : 'transform',
            }}
            className="absolute select-none"
          >
            <img
              src={activeUrl}
              alt={spec.alt}
              loading="eager"
              decoding="async"
              draggable={false}
              className="w-full h-auto max-h-[190px] md:max-h-[210px] object-contain drop-shadow-[0_18px_28px_rgba(0,0,0,0.55)]"
            />
          </div>
        );
      })}
    </div>
  );
}

/* -------------------------------------------------------------------------- */
/* Complete Self-Contained Hero Section                                       */
/* -------------------------------------------------------------------------- */

export const HeroSection: React.FC = () => {
  const heroPointerRef = useRef<{ x: number; y: number; active: boolean }>({
    x: 0,
    y: 0,
    active: false,
  });

  return (
    <section
      onPointerMove={(e) => {
        if (e.pointerType === 'touch') return;
        const rect = e.currentTarget.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        heroPointerRef.current = {
          x: ((e.clientX - rect.left) / rect.width) * 2 - 1,
          y: -(((e.clientY - rect.top) / rect.height) * 2 - 1),
          active: true,
        };
      }}
      onPointerLeave={() => {
        heroPointerRef.current.active = false;
      }}
      style={{
        background: 'linear-gradient(180deg, #090610 0%, #241332 50%, #08050E 100%)',
      }}
      className="relative min-h-[100svh] text-[#FFFFFF] pt-28 pb-24 px-4 sm:px-6 flex items-center justify-center overflow-hidden"
    >
      {/* Atmospheric Radial Sky & Botanical Horizon Glow */}
      <div
        aria-hidden="true"
        style={{
          background:
            'radial-gradient(ellipse at 50% 38%, rgba(212,175,55,0.16), transparent 58%), radial-gradient(ellipse at 50% 100%, rgba(67,104,72,0.42), transparent 55%), radial-gradient(circle at 15% 85%, rgba(185,165,202,0.14), transparent 48%)',
        }}
        className="pointer-events-none absolute inset-0"
      />

      {/* Back Botanical PNG Layer (behind headline) */}
      <HeroBotanicalLayer layer="back" pointerRef={heroPointerRef} />

      {/* Centered Editorial Headline & CTAs */}
      <div className="max-w-4xl mx-auto w-full text-center space-y-5 sm:space-y-6 relative z-[20] px-2">
        <h1 className="font-nav text-xs tracking-[0.08em] text-[#E7D3A1] font-medium">
          Ayurvedic Clinic in Mumbai · Rooted in Ayurveda
        </h1>
        <p
          role="presentation"
          className="font-editorial text-4xl sm:text-6xl xl:text-[78px] leading-[1.04] font-medium text-[#FFFFFF] [text-shadow:0_10px_30px_rgba(15,7,22,0.55)]"
        >
          Nature&apos;s <span className="text-[#D4AF37]">Wisdom.</span>
          <br />
          Modern Wellness.
        </p>
        <p className="font-body text-sm sm:text-lg text-[#E2DFEB] max-w-2xl mx-auto leading-relaxed">
          Thoughtfully developed Ayurvedic herbal formulations, guided by knowledge, quality and
          personalised care.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-3 sm:gap-4 pt-2">
          <MagneticButton href="/shop" variant="gold-solid">
            <span>Explore Our Formulations</span>
            <ArrowRight className="w-4 h-4" strokeWidth={1.5} />
          </MagneticButton>
          <MagneticButton href="/consultations" variant="secondary">
            <span>Book a Consultation</span>
          </MagneticButton>
        </div>
      </div>

      {/* Front Botanical PNG Layer (scatters away from cursor) */}
      <HeroBotanicalLayer layer="front" pointerRef={heroPointerRef} />

      {/* Soft Organic Ground Horizon Fade */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-x-0 bottom-0 h-28 sm:h-36 z-20 bg-gradient-to-t from-[#030305] via-[#0B0612]/75 to-transparent"
      />

      {/* Quiet Scroll Indicator (hidden on mobile where dock sits) */}
      <div className="hidden md:flex absolute bottom-6 left-1/2 -translate-x-1/2 z-30 flex-col items-center gap-2 text-[#E7D3A1]/85">
        <span className="text-xs tracking-[0.12em] font-medium">
          Scroll to explore
        </span>
        <div className="w-px h-5 bg-gradient-to-b from-[#D4AF37] to-transparent" />
      </div>
    </section>
  );
};

export default HeroSection;
