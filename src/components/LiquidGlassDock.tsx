import React, { useEffect, useRef } from 'react';
import { useStore } from '../context/StoreContext.tsx';

export interface DockItem {
  id: string;
  label: string;
  href?: string;
  icon?: React.ReactNode;
  active: boolean;
  onClick?: () => void;
}

const SPRING = { stiffness: 320, damping: 24, dragStretch: 1, lensZoom: 1.12 };

export const LiquidGlassDock: React.FC<{
  items: DockItem[];
  lightMode?: boolean;
  chrome?: boolean;
  variant?: 'desktop-pill' | 'mobile-dock';
  className?: string;
  ariaLabel?: string;
}> = ({
  items,
  lightMode = false,
  chrome = true,
  variant = 'mobile-dock',
  className = '',
  ariaLabel = 'Navigation Dock',
}) => {
  const { navigate } = useStore();
  const dockRef = useRef<HTMLDivElement>(null);
  const baseRef = useRef<HTMLDivElement>(null);
  const bubbleRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);
  const lensRefs = useRef<Array<HTMLDivElement | null>>([]);
  const stateRef = useRef({
    x: 5,
    tx: 5,
    w: 78,
    tw: 78,
    vx: 0,
    vw: 0,
    drag: false,
    captured: false,
    pointerId: -1,
    moved: false,
    sx: 0,
    sbx: 0,
    lx: 0,
    raf: 0,
  });

  const activeIndex = items.findIndex((it) => it.active);

  useEffect(() => {
    const dock = dockRef.current;
    const base = baseRef.current;
    const bubble = bubbleRef.current;
    const track = trackRef.current;
    if (!dock || !base || !bubble) return;
    const st = stateRef.current;
    const padOffset = variant === 'mobile-dock' ? 5 : 4;

    const syncMetrics = (instant = false) => {
      tabRefs.current.forEach((t, idx) => {
        if (t && lensRefs.current[idx]) {
          lensRefs.current[idx]!.style.width = `${t.offsetWidth}px`;
        }
      });
      if (track) track.style.width = `${base.scrollWidth}px`;

      if (activeIndex < 0) {
        bubble.style.opacity = '0';
        base.style.setProperty('--bx0', '0px');
        base.style.setProperty('--bx1', '0px');
        base.style.setProperty('--bx2', '0px');
        base.style.setProperty('--bx3', '0px');
        return;
      }

      bubble.style.opacity = '1';
      const targetTab = tabRefs.current[activeIndex];
      if (!targetTab) return;
      st.tx = targetTab.offsetLeft + padOffset;
      st.tw = targetTab.offsetWidth;
      if (instant) {
        st.x = st.tx;
        st.w = st.tw;
        st.vx = 0;
        st.vw = 0;
      }
    };

    let lastTime = performance.now();
    const step = (now: number) => {
      st.raf = 0;
      if (activeIndex < 0 && !st.drag) {
        bubble.style.opacity = '0';
        return;
      }
      bubble.style.opacity = '1';

      const dt = Math.min((now - lastTime) * 0.001, 0.05);
      lastTime = now;
      const ax = (st.tx - st.x) * SPRING.stiffness - st.vx * SPRING.damping;
      st.vx += ax * dt;
      st.x += st.vx * dt;
      const aw = (st.tw - st.w) * SPRING.stiffness - st.vw * SPRING.damping;
      st.vw += aw * dt;
      st.w += st.vw * dt;

      const sg = Math.min(Math.abs(st.vx) * 0.00038 * SPRING.dragStretch, 0.28);
      const sxF = 1 + sg;
      const syF = 1 / Math.sqrt(sxF);
      const cw = st.w * sxF;
      const bx = st.x + (st.w - cw) * 0.5;
      const innerH = Math.max(20, dock.clientHeight - padOffset * 2);
      const ch = innerH * syF;
      const dy = (innerH - ch) * 0.5;

      bubble.style.width = `${cw.toFixed(1)}px`;
      bubble.style.height = `${ch.toFixed(1)}px`;
      bubble.style.transform = `translate3d(${bx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;

      const br = bx - padOffset;
      base.style.setProperty('--bx0', `${Math.max(0, br - 4)}px`);
      base.style.setProperty('--bx1', `${Math.max(0, br + 2)}px`);
      base.style.setProperty('--bx2', `${Math.max(0, br + cw - 2)}px`);
      base.style.setProperty('--bx3', `${Math.max(0, br + cw + 4)}px`);

      if (track) {
        const z = Math.min(1.2, 1 + (SPRING.lensZoom - 1) * 0.48);
        track.style.transformOrigin = `${(br + cw * 0.5).toFixed(1)}px center`;
        track.style.transform = `translate3d(${(padOffset - bx).toFixed(1)}px, 0, 0) scale(${z.toFixed(3)})`;
      }
      if (
        st.drag ||
        Math.abs(st.tx - st.x) > 0.1 ||
        Math.abs(st.vx) > 0.2 ||
        Math.abs(st.tw - st.w) > 0.1 ||
        Math.abs(st.vw) > 0.2
      ) {
        st.raf = requestAnimationFrame(step);
      }
    };

    const startSpring = () => {
      if (!st.raf) {
        lastTime = performance.now();
        st.raf = requestAnimationFrame(step);
      }
    };
    syncMetrics(false);
    startSpring();
    const ro = new ResizeObserver(() => {
      syncMetrics(false);
      startSpring();
    });
    ro.observe(dock);

    let disposed = false;
    if (document.fonts?.ready) {
      document.fonts.ready.then(() => {
        if (disposed) return;
        syncMetrics(false);
        startSpring();
      });
    }

    const onDown = (e: PointerEvent) => {
      st.drag = true;
      st.captured = false;
      st.pointerId = e.pointerId;
      st.moved = false;
      st.sx = e.clientX;
      st.lx = e.clientX;
      st.sbx = st.x;
      startSpring();
    };
    const onMove = (e: PointerEvent) => {
      if (!st.drag) return;
      if (Math.abs(e.clientX - st.sx) > 6) {
        st.moved = true;
        if (!st.captured) {
          st.captured = true;
          try {
            dock.setPointerCapture(st.pointerId);
          } catch {
            // ignore pointer capture error
          }
        }
      }
      if (!st.moved) return;
      st.tx = Math.max(
        padOffset,
        Math.min(dock.clientWidth - st.w - padOffset, st.sbx + (e.clientX - st.sx)),
      );
      st.vx = (e.clientX - st.lx) * 45;
      st.lx = e.clientX;
      startSpring();
    };
    const onUp = () => {
      if (!st.drag) return;
      st.drag = false;
      if (st.captured) {
        try {
          dock.releasePointerCapture(st.pointerId);
        } catch {
          // ignore
        }
        st.captured = false;
      }
      if (st.moved) {
        const r = dock.getBoundingClientRect();
        const rx = st.lx - r.left;
        let best = 0;
        let bd = 1e9;
        tabRefs.current.forEach((t, i) => {
          if (!t) return;
          const d = Math.abs(rx - (t.offsetLeft + t.offsetWidth * 0.5 + padOffset));
          if (d < bd) {
            bd = d;
            best = i;
          }
        });
        const chosen = items[best];
        if (chosen) {
          if (chosen.onClick) chosen.onClick();
          else if (chosen.href) navigate(chosen.href);
        }
      }
      syncMetrics(false);
      startSpring();
    };

    dock.addEventListener('pointerdown', onDown);
    dock.addEventListener('pointermove', onMove);
    dock.addEventListener('pointerup', onUp);
    dock.addEventListener('pointercancel', onUp);
    return () => {
      disposed = true;
      if (st.raf) {
        cancelAnimationFrame(st.raf);
        st.raf = 0;
      }
      ro.disconnect();
      dock.removeEventListener('pointerdown', onDown);
      dock.removeEventListener('pointermove', onMove);
      dock.removeEventListener('pointerup', onUp);
      dock.removeEventListener('pointercancel', onUp);
    };
  }, [activeIndex, items, navigate, variant]);

  return (
    <div
      ref={dockRef}
      role="tablist"
      aria-label={ariaLabel}
      data-ios-glass-chrome="1"
      data-lg-chrome={chrome ? '1' : undefined}
      data-lg-light={lightMode ? '1' : '0'}
      className={`lg-dock ${
        variant === 'mobile-dock'
          ? `ios-glass ${lightMode ? 'ios-glass--light' : ''} h-[64px] p-[5px] rounded-[32px] w-full flex items-center justify-between`
          : 'h-[46px] p-1 rounded-full inline-flex items-center'
      } relative ${className}`}
    >
      <div ref={baseRef} className="lg-dock-base w-full justify-between">
        {items.map((item, idx) => (
          <button
            key={item.id}
            ref={(el) => {
              tabRefs.current[idx] = el;
            }}
            type="button"
            role="tab"
            aria-selected={item.active}
            onClick={() => {
              if (stateRef.current.moved) return;
              if (item.onClick) item.onClick();
              else if (item.href) navigate(item.href);
            }}
            className={
              variant === 'mobile-dock'
                ? `flex-1 min-w-0 h-full px-0.5 border-none bg-transparent flex flex-col items-center justify-center gap-0.5 text-[10px] font-nav font-semibold cursor-pointer transition-colors duration-200 ${
                    lightMode ? 'text-[#231128]' : 'text-[#FFFFFF]'
                  }`
                : `h-full px-3.5 rounded-full border-none bg-transparent inline-flex items-center justify-center gap-1 font-nav text-[13px] tracking-[0.04em] font-semibold whitespace-nowrap cursor-pointer transition-colors duration-200 ${
                    lightMode
                      ? 'text-[#231128] hover:text-[#1D1520]'
                      : 'text-[#FFFFFF]/88 hover:text-[#FFFFFF]'
                  }`
            }
          >
            {item.icon}
            <span className="truncate">{item.label}</span>
          </button>
        ))}
      </div>

      <div
        ref={bubbleRef}
        data-lg-zoom="1.12"
        data-lg-chrome={chrome ? '1' : undefined}
        data-lg-light={lightMode ? '1' : '0'}
        style={{ top: variant === 'mobile-dock' ? 5 : 4 }}
        className={`lg-dock-bubble ${lightMode ? 'lg-dock-bubble--light' : 'lg-dock-bubble--dark'}`}
      >
        <div className="lg-dock-lens">
          <div ref={trackRef} className="lg-dock-lens-track">
            {items.map((item, idx) => (
              <div
                key={`lens-${item.id}`}
                ref={(el) => {
                  lensRefs.current[idx] = el;
                }}
                className={
                  variant === 'mobile-dock'
                    ? `flex-shrink-0 h-full px-0.5 flex flex-col items-center justify-center gap-0.5 text-[10px] font-nav font-bold ${
                        lightMode ? 'text-[#231128]' : 'text-[#FFFFFF]'
                      }`
                    : `flex-shrink-0 h-full inline-flex items-center justify-center gap-1 font-nav text-[13px] tracking-[0.04em] font-bold whitespace-nowrap ${
                        lightMode ? 'text-[#231128]' : 'text-[#FFFFFF]'
                      }`
                }
              >
                {item.icon}
                <span>{item.label}</span>
              </div>
            ))}
          </div>
        </div>
        {variant === 'desktop-pill' && (
          <span
            aria-hidden="true"
            className={`pointer-events-none absolute bottom-[4px] left-1/2 -translate-x-1/2 w-5 h-[2px] rounded-full ${
              lightMode ? 'bg-[#7D5B1C]' : 'bg-[#DFC285]'
            }`}
          />
        )}
      </div>
    </div>
  );
};
