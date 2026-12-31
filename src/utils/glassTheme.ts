import { useEffect, useState, type DependencyList } from 'react';

export interface SamplePoint {
  x: number;
  y: number;
}

function parseRgbString(color: string): [number, number, number, number] | null {
  const m = color.match(/rgba?\(\s*(\d+(?:\.\d+)?)\s*[,\s]\s*(\d+(?:\.\d+)?)\s*[,\s]\s*(\d+(?:\.\d+)?)(?:\s*[,/]\s*(\d+(?:\.\d+)?))?\s*\)/i);
  if (!m) return null;
  const r = Number(m[1]);
  const g = Number(m[2]);
  const b = Number(m[3]);
  const a = m[4] !== undefined ? Number(m[4]) : 1;
  return [r, g, b, a];
}

function relativeLuminance(r: number, g: number, b: number): number {
  const toLinear = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : Math.pow((s + 0.055) / 1.055, 2.4);
  };
  return 0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(b);
}

function extractGradientLuminance(bgImage: string): number | null {
  if (!bgImage || bgImage === 'none') return null;
  const matches = bgImage.match(/rgba?\([^)]+\)/gi);
  if (!matches || matches.length === 0) return null;
  let totalLum = 0;
  let totalWeight = 0;
  for (const token of matches) {
    const parsed = parseRgbString(token);
    if (!parsed || parsed[3] <= 0.05) continue;
    totalLum += relativeLuminance(parsed[0], parsed[1], parsed[2]) * parsed[3];
    totalWeight += parsed[3];
  }
  if (totalWeight <= 0.05) return null;
  return totalLum / totalWeight;
}

function isSkippedElement(el: Element): boolean {
  const tag = el.tagName;
  if (tag === 'CANVAS' || tag === 'IMG' || tag === 'SVG' || tag === 'BUTTON' || tag === 'A') {
    return true;
  }
  if (el.closest('header, #atmiya-chat-root, [data-ios-glass-chrome="1"]')) {
    return true;
  }
  return false;
}

function samplePointIsLight(x: number, y: number): boolean | null {
  if (typeof document === 'undefined' || typeof window === 'undefined') return null;
  const cx = Math.max(0, Math.min(window.innerWidth - 1, Math.round(x)));
  const cy = Math.max(0, Math.min(window.innerHeight - 1, Math.round(y)));
  const stack = document.elementsFromPoint(cx, cy);

  for (const el of stack) {
    if (isSkippedElement(el)) continue;
    const style = window.getComputedStyle(el);

    const gradLum = extractGradientLuminance(style.backgroundImage);
    if (gradLum !== null) {
      return gradLum > 0.36;
    }

    const bg = parseRgbString(style.backgroundColor);
    if (bg && bg[3] >= 0.45) {
      return relativeLuminance(bg[0], bg[1], bg[2]) > 0.36;
    }
  }
  return null;
}

export function useIsOverLightSection(
  getPoints: () => SamplePoint[],
  deps: DependencyList = [],
  fallbackLight = true,
): boolean {
  const [isLight, setIsLight] = useState<boolean>(fallbackLight);

  useEffect(() => {
    if (typeof window === 'undefined' || typeof document === 'undefined') return;

    let raf = 0;
    const measure = () => {
      raf = 0;
      const pts = getPoints();
      let lightVotes = 0;
      let darkVotes = 0;
      for (const pt of pts) {
        const res = samplePointIsLight(pt.x, pt.y);
        if (res === true) lightVotes++;
        else if (res === false) darkVotes++;
      }
      if (lightVotes + darkVotes === 0) {
        setIsLight(fallbackLight);
      } else {
        setIsLight(lightVotes >= darkVotes);
      }
    };

    const scheduleMeasure = () => {
      if (!raf) raf = window.requestAnimationFrame(measure);
    };

    measure();
    window.addEventListener('scroll', scheduleMeasure, { passive: true });
    window.addEventListener('resize', scheduleMeasure, { passive: true });
    window.addEventListener('popstate', scheduleMeasure);

    const mainEl = document.querySelector('main');
    const observer = mainEl
      ? new MutationObserver(() => scheduleMeasure())
      : null;
    if (mainEl && observer) {
      observer.observe(mainEl, { childList: true, subtree: true, attributes: true });
    }

    return () => {
      if (raf) window.cancelAnimationFrame(raf);
      window.removeEventListener('scroll', scheduleMeasure);
      window.removeEventListener('resize', scheduleMeasure);
      window.removeEventListener('popstate', scheduleMeasure);
      observer?.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);

  return isLight;
}
