import React, { useEffect, useRef, useState } from 'react';

const SEGMENT_COUNT = 24;
const SEGMENTS = Array.from({ length: SEGMENT_COUNT }, (_, i) => i);

export const SecurityVault: React.FC<{ className?: string }> = ({ className = '' }) => {
  const hostRef = useRef<HTMLDivElement>(null);
  const [hasEntered, setHasEntered] = useState(false);
  const [prefersReduced, setPrefersReduced] = useState(() =>
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches,
  );

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setPrefersReduced(mq.matches);
    onChange();
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    if (prefersReduced) {
      setHasEntered(true);
      return;
    }
    const el = hostRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setHasEntered(true);
      return;
    }
    const obs = new IntersectionObserver(
      (entries) => {
        if (entries[0]?.isIntersecting) {
          setHasEntered(true);
          obs.disconnect();
        }
      },
      { threshold: 0.2 },
    );
    obs.observe(el);
    return () => obs.disconnect();
  }, [prefersReduced]);

  const modeClass = prefersReduced
    ? 'is-vault-static'
    : hasEntered
    ? 'is-vault-active'
    : 'is-vault-idle';

  return (
    <div
      ref={hostRef}
      aria-hidden="true"
      className={`security-vault pointer-events-none select-none shrink-0 relative w-[148px] h-[148px] sm:w-[164px] sm:h-[164px] ${modeClass} ${className}`}
    >
      <svg
        viewBox="0 0 200 200"
        className="w-full h-full overflow-visible block"
        aria-hidden="true"
        focusable="false"
      >
        <defs>
          {/* Brushed gunmetal radial + diagonal grain */}
          <radialGradient id="vault-gunmetal-face" cx="38%" cy="32%" r="72%">
            <stop offset="0%" stopColor="#586170" />
            <stop offset="38%" stopColor="#353B46" />
            <stop offset="76%" stopColor="#1E222A" />
            <stop offset="100%" stopColor="#12151B" />
          </radialGradient>

          <linearGradient id="vault-bevel-ring" x1="15%" y1="10%" x2="85%" y2="90%">
            <stop offset="0%" stopColor="#8E99AA" stopOpacity="0.85" />
            <stop offset="35%" stopColor="#3B424E" stopOpacity="0.6" />
            <stop offset="70%" stopColor="#1B1F27" stopOpacity="0.95" />
            <stop offset="100%" stopColor="#6F7989" stopOpacity="0.65" />
          </linearGradient>

          <linearGradient id="vault-steel-pin" x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#E4E9F2" />
            <stop offset="50%" stopColor="#909AA8" />
            <stop offset="100%" stopColor="#4A5260" />
          </linearGradient>

          <linearGradient id="vault-sweep-sheen" x1="0%" y1="0%" x2="100%" y2="0%">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0" />
            <stop offset="45%" stopColor="#F5F7FA" stopOpacity="0.42" />
            <stop offset="55%" stopColor="#FFDCE6" stopOpacity="0.32" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>

          <filter id="vault-handle-shadow" x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="2" dy="4" stdDeviation="3" floodColor="#000000" floodOpacity="0.65" />
          </filter>

          <clipPath id="vault-door-clip">
            <circle cx="100" cy="100" r="76" />
          </clipPath>
        </defs>

        {/* Outer Dark Housing Chassis */}
        <circle cx="100" cy="100" r="97" fill="#0B0C12" stroke="rgba(255,255,255,0.12)" strokeWidth="1.2" />

        {/* 24 Short Outer Segments (illuminate clockwise 1.0s-1.6s then calm to steady highlight) */}
        <g className="vault-segments">
          {SEGMENTS.map((idx) => {
            const angle = idx * (360 / SEGMENT_COUNT) - 90;
            return (
              <rect
                key={idx}
                x="98.3"
                y="6"
                width="3.4"
                height="8.5"
                rx="1.5"
                transform={`rotate(${angle} 100 100)`}
                className="vault-segment"
                style={{ '--seg-idx': idx } as React.CSSProperties}
              />
            );
          })}
        </g>

        {/* 0.0-0.4s Thin Accent Tracer Across Outer Rim */}
        <circle
          cx="100"
          cy="100"
          r="84.5"
          fill="none"
          stroke="#C82B52"
          strokeWidth="2"
          strokeLinecap="round"
          className="vault-rim-tracer"
        />

        {/* Beveled Door Ring (revealed as reflection sweeps) */}
        <circle
          cx="100"
          cy="100"
          r="80.5"
          fill="none"
          stroke="url(#vault-bevel-ring)"
          strokeWidth="5"
          className="vault-bevel-edge"
        />

        {/* Four Steel Locking Pins (opposing pairs slide outward at 1.0s and 1.32s) */}
        {/* Pair 1: Top & Bottom */}
        <rect
          x="94"
          y="22"
          width="12"
          height="13"
          rx="2.5"
          fill="url(#vault-steel-pin)"
          stroke="#1B1F27"
          strokeWidth="1"
          className="vault-pin vault-pin-top"
        />
        <rect
          x="94"
          y="165"
          width="12"
          height="13"
          rx="2.5"
          fill="url(#vault-steel-pin)"
          stroke="#1B1F27"
          strokeWidth="1"
          className="vault-pin vault-pin-bottom"
        />

        {/* Pair 2: Left & Right */}
        <rect
          x="22"
          y="94"
          width="13"
          height="12"
          rx="2.5"
          fill="url(#vault-steel-pin)"
          stroke="#1B1F27"
          strokeWidth="1"
          className="vault-pin vault-pin-left"
        />
        <rect
          x="165"
          y="94"
          width="13"
          height="12"
          rx="2.5"
          fill="url(#vault-steel-pin)"
          stroke="#1B1F27"
          strokeWidth="1"
          className="vault-pin vault-pin-right"
        />

        {/* Brushed Gunmetal Door Face */}
        <g clipPath="url(#vault-door-clip)">
          <circle cx="100" cy="100" r="76" fill="url(#vault-gunmetal-face)" />
          {/* Fine concentric brushed steel rings */}
          <circle cx="100" cy="100" r="68" fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="1" />
          <circle cx="100" cy="100" r="56" fill="none" stroke="rgba(0,0,0,0.32)" strokeWidth="1" />
          <circle cx="100" cy="100" r="46" fill="none" stroke="rgba(255,255,255,0.05)" strokeWidth="1" />

          {/* 0.0-0.4s Specular Narrow Reflection Sweep */}
          <rect
            x="-40"
            y="0"
            width="42"
            height="200"
            fill="url(#vault-sweep-sheen)"
            className="vault-face-reflection"
          />
        </g>

        {/* Crisp inner door lip */}
        <circle
          cx="100"
          cy="100"
          r="76"
          fill="none"
          stroke="rgba(255,255,255,0.22)"
          strokeWidth="1.2"
          className="vault-door-rim"
        />

        {/* 0.4-1.0s Three-Spoke Handle + Attached Cast Shadow Rotating Together ~35deg */}
        <g className="vault-handle-group" filter="url(#vault-handle-shadow)">
          {[0, 120, 240].map((deg) => (
            <g key={deg} transform={`rotate(${deg} 100 100)`}>
              {/* Spoke arm */}
              <rect
                x="96"
                y="54"
                width="8"
                height="44"
                rx="4"
                fill="url(#vault-steel-pin)"
                stroke="#181C24"
                strokeWidth="0.9"
              />
              {/* Weighted spoke grip tip */}
              <circle
                cx="100"
                cy="53"
                r="7"
                fill="url(#vault-steel-pin)"
                stroke="#181C24"
                strokeWidth="1"
              />
            </g>
          ))}
          {/* Center machined hub */}
          <circle
            cx="100"
            cy="100"
            r="17"
            fill="url(#vault-steel-pin)"
            stroke="#161922"
            strokeWidth="1.4"
          />
          <circle cx="100" cy="100" r="9" fill="#232833" stroke="rgba(255,255,255,0.25)" strokeWidth="1" />
          <circle cx="100" cy="100" r="3" fill="#10B981" className="vault-hub-led" />
        </g>

        {/* 1.6-2.2s Emerald Green Decorative "LOCKED" Stamp */}
        <g transform="translate(100 134) rotate(-11)">
          <g className="vault-locked-stamp">
            <rect
              x="-42"
              y="-14"
              width="84"
              height="28"
              rx="6"
              fill="rgba(6, 28, 20, 0.92)"
              stroke="#10B981"
              strokeWidth="1.8"
            />
            <text
              x="0"
              y="4"
              textAnchor="middle"
              fill="#34D399"
              fontSize="12.5"
              fontWeight="700"
              letterSpacing="2.4"
              fontFamily="Manrope, system-ui, sans-serif"
            >
              LOCKED
            </text>
          </g>
        </g>
      </svg>
    </div>
  );
};
