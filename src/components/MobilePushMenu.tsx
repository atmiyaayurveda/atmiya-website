import React, { useEffect, useRef } from 'react';
import { Calendar, Heart, User, X } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { AtmiyaLogo } from './BotanicalArt.tsx';
import { NAV_ITEMS } from './Navbar.tsx';
import { guideNavigationLinks } from '../seo/guidesRegistry.ts';

interface MobilePushMenuProps {
  isOpen: boolean;
  isRendered: boolean;
  prefersReducedMotion: boolean;
  onClose: (reason?: 'dismiss' | 'navigate') => void;
  onNavigate: (path: string) => void;
}

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

export const MobilePushMenu: React.FC<MobilePushMenuProps> = ({
  isOpen,
  isRendered,
  prefersReducedMotion,
  onClose,
  onNavigate,
}) => {
  const { currentPath, wishlist, customerUser } = useStore();
  const menuRef = useRef<HTMLElement>(null);
  const closeBtnRef = useRef<HTMLButtonElement>(null);

  // Sync DOM inert state cleanly so closed menu is unreachable by keyboard/AT
  useEffect(() => {
    const el = menuRef.current;
    if (!el) return;
    el.inert = !isOpen;
  }, [isOpen, isRendered]);

  // Move focus into menu on open and handle Escape + Tab focus trap
  useEffect(() => {
    if (!isOpen) return;

    const rafId = window.requestAnimationFrame(() => {
      closeBtnRef.current?.focus({ preventScroll: true });
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onClose('dismiss');
        return;
      }

      if (e.key === 'Tab' && menuRef.current) {
        const focusables = Array.from(
          menuRef.current.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)
        ).filter((node) => node.offsetParent !== null || node === document.activeElement);

        if (focusables.length === 0) {
          e.preventDefault();
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement as HTMLElement | null;

        if (!menuRef.current.contains(active)) {
          e.preventDefault();
          (e.shiftKey ? last : first).focus();
          return;
        }

        if (e.shiftKey && active === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    window.addEventListener('keydown', onKeyDown, true);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, [isOpen, onClose]);

  const baseRoute = currentPath.split('?')[0];
  const currentSearch = typeof window !== 'undefined' ? window.location.search : '';
  const isPreview = currentSearch.includes('preview=1');
  const guideLinks = guideNavigationLinks(isPreview);
  const isWishlistActive = baseRoute === '/account' && currentSearch.includes('tab=wishlist');
  const isAccountActive = baseRoute === '/account' && !isWishlistActive;

  const getItemMotionStyle = (index: number): React.CSSProperties => {
    if (prefersReducedMotion) {
      return {
        opacity: isOpen ? 1 : 0,
        transform: 'none',
        transition: 'none',
      };
    }
    return {
      opacity: isOpen ? 1 : 0,
      transform: isOpen ? 'translate3d(0, 0, 0)' : 'translate3d(0, 6px, 0)',
      transitionProperty: 'opacity, transform',
      transitionDuration: isOpen ? '280ms' : '160ms',
      transitionTimingFunction: 'cubic-bezier(0.22, 1, 0.36, 1)',
      transitionDelay: isOpen ? `${45 + index * 24}ms` : '0ms',
    };
  };

  if (!isRendered) return null;

  return (
    <aside
      ref={menuRef}
      id="mobile-push-nav"
      role="dialog"
      aria-modal="true"
      aria-label="Mobile navigation menu"
      aria-hidden={!isOpen}
      data-ios-glass-chrome="1"
      data-lenis-prevent
      className="fixed inset-y-0 right-0 w-[70vw] z-[55] lg:hidden flex flex-col justify-between ios-glass ios-glass--light bg-[#F7F3EB]/85 text-[#231128] border-l border-[#C5A059]/35 overflow-y-auto overscroll-contain no-scrollbar px-4 sm:px-6 pt-5 pb-7 select-none shadow-2xl"
    >
      <div className="space-y-6 max-w-md w-full">
        {/* Top Brand + Close Button Row */}
        <div
          className="flex items-center justify-between gap-2 pb-4 border-b border-[#231128]/12"
          style={getItemMotionStyle(0)}
        >
          <a
            href="/"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/');
            }}
            className="min-w-0 flex items-center min-h-[44px]"
            aria-label="Atmiya Ayurveda Home"
          >
            <AtmiyaLogo
              variant="dark"
              showWordmark={true}
              className="!gap-2 [&>img]:!w-8 [&>img]:!h-8 [&>span]:!text-lg sm:[&>span]:!text-xl truncate"
            />
          </a>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={() => onClose('dismiss')}
            aria-label="Close navigation menu"
            className="shrink-0 w-11 h-11 min-w-[44px] min-h-[44px] rounded-full flex items-center justify-center bg-[#231128]/8 border border-[#231128]/18 text-[#231128] hover:bg-[#231128]/14 hover:border-[#C5A059] active:scale-95 transition-colors"
          >
            <X className="w-5 h-5" strokeWidth={1.9} />
          </button>
        </div>

        {/* Single Vertical Column Navigation Links */}
        <nav aria-label="Primary mobile navigation" className="flex flex-col gap-1">
          {NAV_ITEMS.map((item, idx) => {
            const isActive =
              item.path === '/' ? baseRoute === '/' : baseRoute.startsWith(item.path);

            return (
              <a
                key={item.key}
                href={item.path}
                onClick={(e) => {
                  e.preventDefault();
                  onNavigate(item.path);
                }}
                aria-current={isActive ? 'page' : undefined}
                style={getItemMotionStyle(idx + 1)}
                className={`group relative w-full min-h-[44px] px-3.5 py-2.5 rounded-xl flex items-center justify-between text-left transition-colors ${
                  isActive
                    ? 'bg-[#C5A059]/20 text-[#231128] border border-[#C5A059]/55 font-semibold'
                    : 'text-[#231128]/88 border border-transparent hover:bg-[#231128]/[0.06] hover:text-[#231128]'
                }`}
              >
                <span className="flex items-center gap-3">
                  <span
                    aria-hidden="true"
                    className={`w-1.5 h-1.5 rounded-full transition-colors ${
                      isActive
                        ? 'bg-[#7D5B1C]'
                        : 'bg-[#231128]/25 group-hover:bg-[#7D5B1C]'
                    }`}
                  />
                  <span className="font-editorial text-[22px] leading-tight tracking-wide font-medium">
                    {item.label}
                  </span>
                </span>
                {isActive && (
                  <span className="text-[10px] font-nav uppercase tracking-[0.2em] text-[#7D5B1C]">
                    Active
                  </span>
                )}
              </a>
            );
          })}

          <div className="my-2 h-px bg-white/10" aria-hidden="true" />

          {guideLinks.length > 0 && (
            <div className="pt-1 pb-2 space-y-1">
              <p className="px-3.5 py-1 text-[10px] font-nav uppercase tracking-[0.2em] text-[#C5A059]">
                Guides &amp; Help
              </p>
              {guideLinks.map((g) => (
                <a
                  key={g.path}
                  href={g.path}
                  onClick={(e) => {
                    e.preventDefault();
                    onNavigate(g.path);
                  }}
                  className="w-full min-h-[40px] px-3.5 py-2 rounded-xl flex items-center text-sm font-nav text-[#E8DFD0]/90 hover:bg-white/[0.06] hover:text-white transition-colors"
                >
                  {g.label}
                </a>
              ))}
            </div>
          )}

          <div className="my-2 h-px bg-white/10" aria-hidden="true" />

          <a
            href="/account?tab=wishlist"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/account?tab=wishlist');
            }}
            aria-current={isWishlistActive ? 'page' : undefined}
            style={getItemMotionStyle(NAV_ITEMS.length + 1)}
            className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl flex items-center justify-between transition-colors ${
              isWishlistActive
                ? 'bg-[#C5A059]/15 text-[#DFC285] border border-[#C5A059]/45'
                : 'text-[#E8DFD0]/85 border border-transparent hover:bg-white/[0.06] hover:text-white'
            }`}
          >
            <span className="flex items-center gap-3 font-nav text-sm font-medium tracking-wide">
              <Heart className="w-4 h-4 text-[#C5A059]" strokeWidth={1.8} />
              <span>Wishlist</span>
            </span>
            <span className="font-numeric text-xs px-2 py-0.5 rounded-full bg-white/10 text-[#DFC285]">
              {wishlist.length}
            </span>
          </a>

          <a
            href="/account"
            onClick={(e) => {
              e.preventDefault();
              onNavigate('/account');
            }}
            aria-current={isAccountActive ? 'page' : undefined}
            style={getItemMotionStyle(NAV_ITEMS.length + 2)}
            className={`w-full min-h-[44px] px-3.5 py-2.5 rounded-xl flex items-center justify-between transition-colors ${
              isAccountActive
                ? 'bg-[#C5A059]/15 text-[#DFC285] border border-[#C5A059]/45'
                : 'text-[#E8DFD0]/85 border border-transparent hover:bg-white/[0.06] hover:text-white'
            }`}
          >
            <span className="flex items-center gap-3 font-nav text-sm font-medium tracking-wide">
              <User className="w-4 h-4 text-[#D4CAD8]" strokeWidth={1.8} />
              <span>{customerUser ? customerUser.name.split(' ')[0] : 'Account'}</span>
            </span>
          </a>
        </nav>
      </div>

      {/* Bottom Consultation CTA & Clinic Meta */}
      <div
        className="pt-5 mt-6 space-y-3 border-t border-white/10 max-w-md w-full"
        style={getItemMotionStyle(NAV_ITEMS.length + 3)}
      >
        <a
          href="/consultations"
          onClick={(e) => {
            e.preventDefault();
            onNavigate('/consultations');
          }}
          className="w-full min-h-[44px] py-3 px-4 rounded-full bg-[#C5A059] text-[#170B1C] hover:bg-[#DFC285] font-nav text-xs uppercase tracking-[0.14em] font-bold flex items-center justify-center gap-2 transition-colors shadow-[0_10px_28px_-10px_rgba(212,175,55,0.55)]"
        >
          <Calendar className="w-4 h-4" strokeWidth={2} />
          <span>Book a Consultation</span>
        </a>
        <p className="text-[11px] text-[#D4CAD8]/85 text-center font-nav tracking-wide">
          Andheri West, Mumbai · +91 9769113556
        </p>
      </div>
    </aside>
  );
};
