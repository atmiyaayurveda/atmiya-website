import React, { useEffect, useRef } from 'react';
import Lenis from 'lenis';

const GLASS_SELECTOR =
  '[data-lg-surface], .ivory-card, .plum-card, .obsidian-glass';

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
      lerp: 0.1,
      smoothWheel: true,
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
    let activeCard: HTMLElement | null = null;
    let pendingEvent = false;

    const clearActiveCard = () => {
      if (activeCard) {
        activeCard.style.setProperty('--lg-hover', '0');
        activeCard.style.setProperty('--lg-rx', '0deg');
        activeCard.style.setProperty('--lg-ry', '0deg');
        activeCard = null;
      }
    };

    const flush = () => {
      raf = 0;
      if (!pendingEvent) return;
      pendingEvent = false;

      if (stageRef.current) {
        stageRef.current.style.setProperty('--lg-gx', `${pointerX}px`);
        stageRef.current.style.setProperty('--lg-gy', `${pointerY}px`);
        stageRef.current.style.setProperty('--lg-gactive', '1');
      }

      const target = document.elementFromPoint(pointerX, pointerY);
      const card = target instanceof Element
        ? (target.closest(GLASS_SELECTOR) as HTMLElement | null)
        : null;

      if (activeCard && activeCard !== card) {
        activeCard.style.setProperty('--lg-hover', '0');
        activeCard.style.setProperty('--lg-rx', '0deg');
        activeCard.style.setProperty('--lg-ry', '0deg');
      }

      if (card) {
        const rect = card.getBoundingClientRect();
        if (rect.width > 0 && rect.height > 0) {
          const nx = (pointerX - rect.left) / rect.width;
          const ny = (pointerY - rect.top) / rect.height;
          card.style.setProperty('--lg-px', `${(nx * 100).toFixed(1)}%`);
          card.style.setProperty('--lg-py', `${(ny * 100).toFixed(1)}%`);
          card.style.setProperty('--lg-hover', '1');

          // Subtle tiltStrength: 0.85 on interactive cards only (keeps large forms & navbars steady)
          if (card.classList.contains('obsidian-glass-interactive')) {
            const rx = ((0.5 - ny) * 2.2).toFixed(2);
            const ry = ((nx - 0.5) * 2.2).toFixed(2);
            card.style.setProperty('--lg-rx', `${rx}deg`);
            card.style.setProperty('--lg-ry', `${ry}deg`);
          }
          activeCard = card;
        }
      } else {
        activeCard = null;
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      pointerX = e.clientX;
      pointerY = e.clientY;
      pendingEvent = true;
      if (!raf) raf = requestAnimationFrame(flush);
    };

    const onPointerLeave = () => {
      clearActiveCard();
      if (stageRef.current) {
        stageRef.current.style.setProperty('--lg-gactive', '0');
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    document.addEventListener('mouseleave', onPointerLeave, { passive: true });

    return () => {
      if (raf) cancelAnimationFrame(raf);
      clearActiveCard();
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
