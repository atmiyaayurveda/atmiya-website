import React, { useEffect, useRef } from 'react';
import Lenis from 'lenis';

/**
 * Obsidian Liquid Glass & Lenis Smooth Scroll Coordinator
 * - Activates `html.obsidian-theme` for storefront pages (cleaned up automatically on /admin).
 * - Initializes Lenis smooth scrolling with native anchor support and reduced-motion compliance.
 * - Renders the non-blocking fixed Obsidian atmospheric depth backdrop behind all pages.
 * - Tracks pointer coordinates (`followCursor: true`) with rAF batching and zero idle GPU cost.
 */
export const LiquidGlassEngine: React.FC = () => {
  const stageRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const html = document.documentElement;
    html.classList.add('obsidian-theme');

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

    if (prefersReduced || isCoarsePointer) {
      return () => {
        lenis.destroy();
        html.classList.remove('obsidian-theme');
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
      html.classList.remove('obsidian-theme');
      window.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('mouseleave', onPointerLeave);
    };
  }, []);

  return (
    <div
      ref={stageRef}
      id="obsidian-ambient-backdrop"
      aria-hidden="true"
      className="obsidian-ambient-stage"
    >
      <div className="obsidian-ambient-cursor" />
      <div className="obsidian-ambient-grid" />
    </div>
  );
};
