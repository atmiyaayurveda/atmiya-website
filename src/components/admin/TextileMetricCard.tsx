import React, { useRef, useState } from 'react';
import { StitchedNumber } from './StitchedNumber.tsx';

interface TextileMetricCardProps {
  title: string;
  value: string;
  deltaLabel?: string;
  deltaPositive?: boolean;
  description: string;
  bgColor: string;
  accentColor?: string;
  motif: 'lotus' | 'parcel' | 'pulse' | 'transit' | 'knot' | 'scale';
  animationKey?: string | number;
  className?: string;
  onClick?: () => void;
}

const TextileMotifSvg: React.FC<{
  motif: TextileMetricCardProps['motif'];
  hovered: boolean;
}> = ({ motif, hovered }) => {
  const strokeClass = `transition-transform duration-500 ease-out ${
    hovered ? 'scale-105 rotate-3' : 'scale-100 rotate-0'
  }`;

  return (
    <svg
      viewBox="0 0 96 96"
      fill="none"
      aria-hidden="true"
      className={`w-20 h-20 sm:w-24 sm:h-24 text-white/25 pointer-events-none select-none ${strokeClass}`}
    >
      {motif === 'lotus' && (
        <g stroke="currentColor" strokeWidth="1.6" strokeDasharray="3 2.5" strokeLinecap="round">
          <path d="M48 16C56 30 56 48 48 64C40 48 40 30 48 16Z" />
          <path d="M48 64C34 56 22 44 20 28C34 32 42 46 48 64Z" />
          <path d="M48 64C62 56 74 44 76 28C62 32 54 46 48 64Z" />
          <path d="M24 72H72" />
        </g>
      )}
      {motif === 'parcel' && (
        <g stroke="currentColor" strokeWidth="1.6" strokeDasharray="3 2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M48 16L76 31V65L48 80L20 65V31L48 16Z" />
          <path d="M20 31L48 46L76 31M48 46V80" />
          <path d="M34 23.5L62 38.5" />
        </g>
      )}
      {motif === 'pulse' && (
        <g stroke="currentColor" strokeWidth="1.7" strokeDasharray="3 2.5" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="48" cy="48" r="30" />
          <path d="M22 50H34L41 34L49 64L56 44L62 50H74" />
        </g>
      )}
      {motif === 'transit' && (
        <g stroke="currentColor" strokeWidth="1.6" strokeDasharray="3 2.5" strokeLinecap="round">
          <circle cx="48" cy="48" r="28" />
          <circle cx="48" cy="48" r="16" />
          <path d="M48 14V24M48 72V82M14 48H24M72 48H82" />
          <path d="M48 48L62 34" strokeWidth="2.2" />
        </g>
      )}
      {motif === 'knot' && (
        <g stroke="currentColor" strokeWidth="1.7" strokeDasharray="3 2.5" strokeLinecap="round">
          <rect x="24" y="24" width="32" height="32" rx="10" />
          <rect x="40" y="40" width="32" height="32" rx="10" />
        </g>
      )}
      {motif === 'scale' && (
        <g stroke="currentColor" strokeWidth="1.6" strokeDasharray="3 2.5" strokeLinecap="round" strokeLinejoin="round">
          <path d="M48 18V76M32 76H64M24 34H72" />
          <path d="M24 34L16 54H32L24 34Z" />
          <path d="M72 34L64 54H80L72 34Z" />
        </g>
      )}
    </svg>
  );
};

export const TextileMetricCard: React.FC<TextileMetricCardProps> = ({
  title,
  value,
  deltaLabel,
  deltaPositive = true,
  description,
  bgColor,
  motif,
  animationKey,
  className = '',
  onClick,
}) => {
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [tilt, setTilt] = useState({ rx: 0, ry: 0, mx: 50, my: 50, hovered: false });

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = cardRef.current;
    if (!el || e.pointerType === 'touch') return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    const ry = (px - 0.5) * 6;
    const rx = (0.5 - py) * 6;
    setTilt({
      rx,
      ry,
      mx: Math.round(px * 100),
      my: Math.round(py * 100),
      hovered: true,
    });
  };

  const handlePointerLeave = () => {
    setTilt({ rx: 0, ry: 0, mx: 50, my: 50, hovered: false });
  };

  return (
    <div
      ref={cardRef}
      onPointerMove={handlePointerMove}
      onPointerLeave={handlePointerLeave}
      onClick={onClick}
      role={onClick ? 'button' : undefined}
      tabIndex={onClick ? 0 : undefined}
      onKeyDown={
        onClick
          ? (e) => {
              if (e.key === 'Enter' || e.key === ' ') {
                e.preventDefault();
                onClick();
              }
            }
          : undefined
      }
      style={{
        backgroundColor: bgColor,
        transform: `perspective(900px) rotateX(${tilt.rx.toFixed(2)}deg) rotateY(${tilt.ry.toFixed(
          2
        )}deg) translateY(${tilt.hovered ? '-2px' : '0px'})`,
        transition: tilt.hovered
          ? 'transform 90ms ease-out, box-shadow 180ms ease'
          : 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 260ms ease',
      }}
      className={`relative overflow-hidden rounded-[22px] p-5 sm:p-6 text-[#FFFCF7] select-none shadow-[0_10px_26px_-14px_rgba(32,24,46,0.42)] hover:shadow-[0_18px_36px_-14px_rgba(32,24,46,0.5)] ${
        onClick ? 'cursor-pointer' : ''
      } ${className}`}
    >
      {/* Fine Woven Linen Warp-and-Weft Overlay */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 textile-linen-weave opacity-95"
      />

      {/* Dynamic Cursor Edge Lighting & Subtle Woven Sheen */}
      <div
        aria-hidden="true"
        style={{
          background: `radial-gradient(circle at ${tilt.mx}% ${tilt.my}%, rgba(255,252,247,${
            tilt.hovered ? '0.22' : '0.08'
          }) 0%, transparent 62%)`,
          transition: 'opacity 200ms ease',
        }}
        className="pointer-events-none absolute inset-0"
      />

      {/* Subtle Stitched Inner Border */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-[6px] rounded-[16px] border border-dashed border-white/20"
      />

      <div className="relative z-10 flex flex-col justify-between h-full min-h-[146px] gap-4">
        <div className="flex items-start justify-between gap-2">
          <div className="space-y-1">
            <p className="text-[13px] font-semibold tracking-[-0.01em] text-[#FFFCF7]/95">
              {title}
            </p>
            {deltaLabel && (
              <span
                className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-semibold tracking-tight ${
                  deltaPositive
                    ? 'bg-white/20 text-[#FFFCF7]'
                    : 'bg-black/20 text-[#FFFCF7]'
                }`}
              >
                {deltaLabel}
              </span>
            )}
          </div>

          <div className="-mr-2 -mt-2 shrink-0">
            <TextileMotifSvg motif={motif} hovered={tilt.hovered} />
          </div>
        </div>

        <div className="space-y-1.5">
          <div className="overflow-x-auto no-scrollbar">
            <StitchedNumber
              value={value}
              size="lg"
              color="#FFFCF7"
              animationKey={animationKey}
            />
          </div>
          <p className="text-xs text-[#FFFCF7]/80 leading-snug">{description}</p>
        </div>
      </div>
    </div>
  );
};
