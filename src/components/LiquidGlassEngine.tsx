import React, { useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';

/**
 * Generates a 256x256 RGBA rounded-rect bevel displacement map where the centre
 * is neutral (128, 128) and the curved outer rim (bw = 0.26) encodes smooth
 * radial bevel normals for Snell lens refraction.
 */
function buildBevelDisplacementMap(): string {
  if (typeof document === 'undefined') return '';
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (!ctx) return '';

  const img = ctx.createImageData(size, size);
  const data = img.data;
  const bw = 0.26;
  const radius = 0.42;

  for (let y = 0; y < size; y++) {
    const ny = ((y + 0.5) / size) * 2 - 1;
    for (let x = 0; x < size; x++) {
      const nx = ((x + 0.5) / size) * 2 - 1;
      const ax = Math.abs(nx) - (1 - radius);
      const ay = Math.abs(ny) - (1 - radius);
      const ox = Math.max(ax, 0);
      const oy = Math.max(ay, 0);
      const distOut = Math.hypot(ox, oy) + Math.min(Math.max(ax, ay), 0) - radius;

      let r = 128;
      let g = 128;
      if (distOut < 0 && -distOut < bw) {
        const t = 1 - -distOut / bw;
        const curve = Math.sin(t * Math.PI * 0.5);
        let gx = 0;
        let gy = 0;
        if (ox > 0 || oy > 0) {
          const len = Math.hypot(ox, oy) || 1;
          gx = (ox / len) * Math.sign(nx);
          gy = (oy / len) * Math.sign(ny);
        } else if (ax > ay) {
          gx = Math.sign(nx);
        } else {
          gy = Math.sign(ny);
        }
        r = Math.round(128 + gx * curve * 120);
        g = Math.round(128 + gy * curve * 120);
      }

      const idx = (y * size + x) * 4;
      data[idx] = Math.max(0, Math.min(255, r));
      data[idx + 1] = Math.max(0, Math.min(255, g));
      data[idx + 2] = 128;
      data[idx + 3] = 255;
    }
  }

  ctx.putImageData(img, 0, 0);
  try {
    return canvas.toDataURL('image/png');
  } catch {
    return '';
  }
}

/**
 * Liquid Glass, SVG Snell Lens & Lenis Smooth Scroll Coordinator
 * - Ensures `obsidian-theme` is removed from <html> so the Plum, Ivory, Gold & Olive theme applies cleanly.
 * - Initializes Lenis smooth scrolling with native anchor support and reduced-motion compliance.
 * - Mounts the hidden `#ios-lens-refract` SVG displacement filter when reduced motion is not active.
 */
export const LiquidGlassEngine: React.FC = () => {
  const stageRef = useRef<HTMLDivElement>(null);
  const [dispUrl, setDispUrl] = useState<string>('');

  useEffect(() => {
    const html = document.documentElement;
    html.classList.remove('obsidian-theme');

    const lenis = new Lenis({
      autoRaf: true,
      anchors: true,
      lerp: 0.085,
      smoothWheel: true,
      wheelMultiplier: 0.95,
      allowNestedScroll: true,
      respectReducedMotion: true,
      prevent: (node) => Boolean(node?.closest?.('[data-lenis-prevent]')),
    });

    (window as Window & { __LENIS__?: Lenis }).__LENIS__ = lenis;

    const prefersReduced =
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const isCoarsePointer =
      typeof window !== 'undefined' &&
      window.matchMedia('(pointer: coarse)').matches;

    if (!prefersReduced) {
      setDispUrl(buildBevelDisplacementMap());
    }

    if (prefersReduced || isCoarsePointer) {
      return () => {
        lenis.destroy();
        delete (window as Window & { __LENIS__?: Lenis }).__LENIS__;
      };
    }

    let raf = 0;
    let pointerX = 0;
    let pointerY = 0;
    let pendingEvent = false;

    const flush = () => {
      raf = 0;
      if (!pendingEvent) return;
      pendingEvent = false;

      if (stageRef.current) {
        stageRef.current.style.setProperty('--lg-gx', `${pointerX}px`);
        stageRef.current.style.setProperty('--lg-gy', `${pointerY}px`);
        stageRef.current.style.setProperty('--lg-gactive', '1');
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      pointerX = e.clientX;
      pointerY = e.clientY;
      pendingEvent = true;
      if (!raf) raf = requestAnimationFrame(flush);
    };

    const onPointerLeave = () => {
      if (stageRef.current) {
        stageRef.current.style.setProperty('--lg-gactive', '0');
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('mouseleave', onPointerLeave, { passive: true });

    return () => {
      if (raf) cancelAnimationFrame(raf);
      lenis.destroy();
      delete (window as Window & { __LENIS__?: Lenis }).__LENIS__;
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('mouseleave', onPointerLeave);
    };
  }, []);

  return (
    <>
      {dispUrl && (
        <svg
          width="0"
          height="0"
          aria-hidden="true"
          style={{ position: 'absolute', width: 0, height: 0, pointerEvents: 'none' }}
        >
          <defs>
            <filter id="ios-lens-refract" x="0%" y="0%" width="100%" height="100%" colorInterpolationFilters="sRGB">
              <feImage href={dispUrl} preserveAspectRatio="none" result="bevelMap" />
              <feDisplacementMap
                in="SourceGraphic"
                in2="bevelMap"
                scale="32"
                xChannelSelector="R"
                yChannelSelector="G"
                result="refracted"
              />
              <feGaussianBlur in="refracted" stdDeviation="0.6" />
            </filter>
          </defs>
        </svg>
      )}
      <div
        ref={stageRef}
        id="obsidian-ambient-backdrop"
        aria-hidden="true"
        className="obsidian-ambient-stage"
      />
    </>
  );
};
