import React, { useEffect, useMemo, useRef, useState } from 'react';

/**
 * 5x7 cross-stitch matrix definitions for digits 0-9, ₹, %, ., ,, +, -
 */
const STITCH_GLYPHS: Record<string, string[]> = {
  '0': [
    '.###.',
    '#...#',
    '#..##',
    '#.#.#',
    '##..#',
    '#...#',
    '.###.',
  ],
  '1': [
    '..#..',
    '.##..',
    '..#..',
    '..#..',
    '..#..',
    '..#..',
    '.###.',
  ],
  '2': [
    '.###.',
    '#...#',
    '....#',
    '..##.',
    '.#...',
    '#....',
    '#####',
  ],
  '3': [
    '####.',
    '....#',
    '....#',
    '.###.',
    '....#',
    '....#',
    '####.',
  ],
  '4': [
    '...#.',
    '..##.',
    '.#.#.',
    '#..#.',
    '#####',
    '...#.',
    '...#.',
  ],
  '5': [
    '#####',
    '#....',
    '####.',
    '....#',
    '....#',
    '#...#',
    '.###.',
  ],
  '6': [
    '.###.',
    '#....',
    '#....',
    '####.',
    '#...#',
    '#...#',
    '.###.',
  ],
  '7': [
    '#####',
    '....#',
    '...#.',
    '..#..',
    '.#...',
    '.#...',
    '.#...',
  ],
  '8': [
    '.###.',
    '#...#',
    '#...#',
    '.###.',
    '#...#',
    '#...#',
    '.###.',
  ],
  '9': [
    '.###.',
    '#...#',
    '#...#',
    '.####',
    '....#',
    '....#',
    '.###.',
  ],
  '₹': [
    '#####',
    '..#..',
    '#####',
    '..#..',
    '.#...',
    '..#..',
    '...#.',
  ],
  '%': [
    '##..#',
    '##.#.',
    '..#..',
    '.#...',
    '#..##',
    '#..##',
    '.....',
  ],
  '+': [
    '.....',
    '..#..',
    '..#..',
    '#####',
    '..#..',
    '..#..',
    '.....',
  ],
  '-': [
    '.....',
    '.....',
    '.....',
    '.###.',
    '.....',
    '.....',
    '.....',
  ],
  '.': [
    '..',
    '..',
    '..',
    '..',
    '..',
    '#.',
    '#.',
  ],
  ',': [
    '..',
    '..',
    '..',
    '..',
    '..',
    '.#',
    '#.',
  ],
  ' ': [
    '..',
    '..',
    '..',
    '..',
    '..',
    '..',
    '..',
  ],
};

interface StitchMark {
  cx: number;
  cy: number;
  index: number;
}

interface StitchedNumberProps {
  value: string;
  size?: 'lg' | 'md' | 'sm';
  color?: string;
  animationKey?: string | number;
  className?: string;
}

export const StitchedNumber: React.FC<StitchedNumberProps> = ({
  value,
  size = 'lg',
  color = '#FFFCF7',
  animationKey,
  className = '',
}) => {
  const containerRef = useRef<HTMLSpanElement | null>(null);
  const [inView, setInView] = useState(false);
  const [cycle, setCycle] = useState(0);

  useEffect(() => {
    const el = containerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') {
      setInView(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) {
          setInView(true);
          observer.disconnect();
        }
      },
      { threshold: 0.15 }
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (inView) {
      setCycle((c) => c + 1);
    }
  }, [value, animationKey, inView]);

  const cell = size === 'lg' ? 6.2 : size === 'md' ? 5.0 : 3.8;
  const gap = size === 'lg' ? 5 : size === 'md' ? 4 : 3;
  const strokeWidth = size === 'lg' ? 1.85 : size === 'md' ? 1.55 : 1.25;
  const half = cell * 0.42;

  const { marks, totalWidth, totalHeight } = useMemo(() => {
    const chars = Array.from(value);
    const list: StitchMark[] = [];
    let cursorX = 1;
    let stitchIdx = 0;

    for (const ch of chars) {
      const glyph = STITCH_GLYPHS[ch] || STITCH_GLYPHS[' '];
      const cols = glyph[0]?.length || 2;
      for (let r = 0; r < glyph.length; r++) {
        const rowStr = glyph[r];
        for (let c = 0; c < rowStr.length; c++) {
          if (rowStr[c] === '#') {
            list.push({
              cx: cursorX + c * cell + cell / 2,
              cy: 1 + r * cell + cell / 2,
              index: stitchIdx++,
            });
          }
        }
      }
      cursorX += cols * cell + gap;
    }

    return {
      marks: list,
      totalWidth: Math.max(cursorX - gap + 2, 16),
      totalHeight: 7 * cell + 2,
    };
  }, [value, cell, gap]);

  const totalMarks = Math.max(marks.length, 1);
  const stepMs = Math.min(18, Math.max(6, Math.round(620 / totalMarks)));

  return (
    <span
      ref={containerRef}
      aria-label={value}
      className={`inline-flex items-center max-w-full ${className}`}
    >
      <span className="sr-only">{value}</span>
      <svg
        key={`${value}-${cycle}`}
        aria-hidden="true"
        viewBox={`0 0 ${totalWidth} ${totalHeight}`}
        style={{
          height: `${totalHeight}px`,
          maxWidth: '100%',
          width: 'auto',
          overflow: 'visible',
        }}
      >
        {marks.map((m) => {
          const d1 = m.index * stepMs;
          const d2 = d1 + 45;
          const x1 = (m.cx - half).toFixed(2);
          const x2 = (m.cx + half).toFixed(2);
          const y1 = (m.cy - half).toFixed(2);
          const y2 = (m.cy + half).toFixed(2);

          return (
            <g key={m.index}>
              {/* Subtle thread shadow for woven depth */}
              <line
                x1={x1}
                y1={Number(y1) + 0.7}
                x2={x2}
                y2={Number(y2) + 0.7}
                stroke="rgba(20, 14, 30, 0.22)"
                strokeWidth={strokeWidth}
                strokeLinecap="round"
              />
              <line
                x1={x1}
                y1={y1}
                x2={x2}
                y2={y2}
                stroke={color}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                className={inView ? 'stitch-stroke' : ''}
                style={inView ? { animationDelay: `${d1}ms` } : undefined}
              />
              <line
                x1={x2}
                y1={y1}
                x2={x1}
                y2={y2}
                stroke={color}
                strokeWidth={strokeWidth}
                strokeLinecap="round"
                className={inView ? 'stitch-stroke' : ''}
                style={inView ? { animationDelay: `${d2}ms` } : undefined}
              />
            </g>
          );
        })}
      </svg>
    </span>
  );
};
