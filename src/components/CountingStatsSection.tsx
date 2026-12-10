import React, { useEffect, useRef, useState } from 'react';
import { useStore } from '../context/StoreContext.tsx';
import type { ImpactStatItem } from '../types.ts';

const FALLBACK_STATS: ImpactStatItem[] = [
  { id: 'customers', value: '25K+', label: 'Happy Customers' },
  { id: 'cities', value: '6+', label: 'Cities' },
  { id: 'associations', value: '6+', label: 'Associations' },
  { id: 'experience', value: '15+', label: 'Years Experience' },
];

interface ParsedStatValue {
  prefix: string;
  numeric: number;
  decimals: number;
  suffix: string;
}

function parseStatValue(val: string): ParsedStatValue {
  const trimmed = val.trim();
  const match = /^([^\d]*)(\d+(?:\.\d+)?)(.*)$/.exec(trimmed);
  if (!match) {
    return { prefix: '', numeric: 0, decimals: 0, suffix: trimmed };
  }
  const prefix = match[1] || '';
  const numStr = match[2] || '0';
  const suffix = match[3] || '';
  const decimals = numStr.includes('.') ? numStr.split('.')[1].length : 0;
  return {
    prefix,
    numeric: parseFloat(numStr) || 0,
    decimals,
    suffix,
  };
}

const SingleCounter: React.FC<{
  stat: ImpactStatItem;
  hasTriggered: boolean;
  delayIndex: number;
}> = ({ stat, hasTriggered, delayIndex }) => {
  const prefersReduced =
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const parsed = parseStatValue(stat.value);
  const [displayValue, setDisplayValue] = useState<string>(stat.value);

  useEffect(() => {
    if (prefersReduced || !hasTriggered) {
      setDisplayValue(stat.value);
      return;
    }

    if (parsed.numeric === 0) {
      setDisplayValue(stat.value);
      return;
    }

    let startTime: number | null = null;
    let animId: number;
    const duration = 2000;
    const delay = delayIndex * 120;

    const step = (now: number) => {
      if (!startTime) startTime = now;
      const elapsed = now - startTime - delay;

      if (elapsed < 0) {
        animId = requestAnimationFrame(step);
        return;
      }

      const progress = Math.min(elapsed / duration, 1);
      const easeProgress = 1 - Math.pow(1 - progress, 3);
      const currentNum = parsed.numeric * easeProgress;

      if (progress >= 1) {
        setDisplayValue(stat.value);
      } else {
        const formattedNum =
          parsed.decimals > 0
            ? currentNum.toFixed(parsed.decimals)
            : Math.round(currentNum).toString();
        setDisplayValue(`${parsed.prefix}${formattedNum}${parsed.suffix}`);
        animId = requestAnimationFrame(step);
      }
    };

    animId = requestAnimationFrame(step);
    return () => cancelAnimationFrame(animId);
  }, [hasTriggered, parsed.decimals, parsed.numeric, parsed.prefix, parsed.suffix, stat.value, delayIndex]);

  return (
    <div
      className="relative z-10 flex flex-col items-center justify-center text-center w-full"
      aria-label={`${stat.value} ${stat.label}`}
    >
      <div className="font-numeric font-semibold text-[clamp(2.25rem,4.5vw,3.5rem)] leading-none text-[#FFFFFF] tracking-tight select-none">
        {displayValue}
      </div>
      <p className="mt-3 text-xs font-nav font-medium tracking-[0.08em] text-[#E7D3A1] leading-snug">
        {stat.label}
      </p>
    </div>
  );
};

export const CountingStatsSection: React.FC<{ className?: string }> = ({ className = '' }) => {
  const { settings } = useStore();
  const containerRef = useRef<HTMLDivElement>(null);
  const [hasTriggered, setHasTriggered] = useState(false);

  const statsList =
    settings.impactStats && settings.impactStats.length > 0
      ? settings.impactStats
      : FALLBACK_STATS;

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        const [entry] = entries;
        if (entry.isIntersecting) {
          setHasTriggered(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15, rootMargin: '0px 0px -40px 0px' },
    );

    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  return (
    <section
      ref={containerRef}
      aria-label="Atmiya Ayurveda Clinical Impact & Proven Milestones"
      className={`relative bg-transparent text-[#FFFFFF] border-y border-white/10 py-16 sm:py-20 px-4 sm:px-6 ${className}`}
    >
      <div className="max-w-7xl mx-auto">
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6 lg:gap-8">
          {statsList.map((stat, idx) => (
            <div
              key={stat.id || idx}
              data-lg-surface="0"
              data-lg-light="0"
              data-lg-veil="0.9"
              className="relative z-[20] rounded-[24px] p-6 sm:py-8 flex flex-col items-center justify-center text-center border border-white/25 transition-[border-color,box-shadow] duration-200 group overflow-hidden"
            >
              <div className="relative z-[2] w-full">
                <SingleCounter stat={stat} hasTriggered={hasTriggered} delayIndex={idx} />
              </div>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
};
