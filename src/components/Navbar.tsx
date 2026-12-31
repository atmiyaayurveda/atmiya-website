import React, { useEffect, useMemo, useState } from 'react';
import {
  BookOpen,
  Calendar,
  Heart,
  Home,
  Menu,
  Search,
  ShoppingBag,
  Store,
  User,
} from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import { AtmiyaLogo } from './BotanicalArt.tsx';
import { LiquidGlassDock, type DockItem } from './LiquidGlassDock.tsx';
import { CONSENT_CHANGED_EVENT, getStoredCookieConsent } from '../utils/cookies.ts';
import { useIsOverLightSection } from '../utils/glassTheme.ts';

export const NAV_ITEMS = [
  { key: 'home', label: 'Home', path: '/' },
  { key: 'shop', label: 'Shop', path: '/shop' },
  { key: 'about', label: 'Our Philosophy', path: '/about' },
  { key: 'consultations', label: 'Consultations', path: '/consultations' },
  { key: 'doctors', label: 'Doctors', path: '/doctors' },
  { key: 'blogs', label: 'Blogs', path: '/blogs' },
  { key: 'journal', label: 'Journal', path: '/journal' },
  { key: 'gallery', label: 'Gallery', path: '/gallery' },
  { key: 'assessments', label: 'Assessments', path: '/assessments' },
  { key: 'contact', label: 'Contact', path: '/contact' },
] as const;

export interface NavbarProps {
  mobileMenuOpen?: boolean;
  onToggleMobileMenu?: () => void;
  onCloseMobileMenu?: () => void;
  hamburgerRef?: React.RefObject<HTMLButtonElement | null>;
}

export const Navbar: React.FC<NavbarProps> = ({
  mobileMenuOpen = false,
  onToggleMobileMenu,
  onCloseMobileMenu,
  hamburgerRef,
}) => {
  const {
    currentPath,
    navigate,
    cartCount,
    wishlist,
    setCartOpen,
    setSearchOpen,
    customerUser,
    cartBounceKey,
    cartAnnouncement,
  } = useStore();
  const [scrolled, setScrolled] = useState(false);
  const [hasConsentChoice, setHasConsentChoice] = useState(() =>
    typeof window !== 'undefined' ? Boolean(getStoredCookieConsent()) : true,
  );

  useEffect(() => {
    const sync = () => setHasConsentChoice(Boolean(getStoredCookieConsent()));
    sync();
    window.addEventListener(CONSENT_CHANGED_EVENT, sync);
    return () => window.removeEventListener(CONSENT_CHANGED_EVENT, sync);
  }, []);

  const isHeroPage = currentPath === '/' || currentPath === '';
  const headerLight = useIsOverLightSection(
    () => {
      const w = typeof window !== 'undefined' ? window.innerWidth : 1280;
      return [
        { x: w * 0.25, y: 36 },
        { x: w * 0.5, y: 36 },
        { x: w * 0.75, y: 36 },
      ];
    },
    [currentPath],
    !isHeroPage,
  );
  const mobileDockLight = useIsOverLightSection(
    () => {
      const w = typeof window !== 'undefined' ? window.innerWidth : 390;
      const h = typeof window !== 'undefined' ? window.innerHeight : 844;
      const y = Math.max(80, h - 46);
      return [
        { x: w * 0.25, y },
        { x: w * 0.5, y },
        { x: w * 0.75, y },
      ];
    },
    [currentPath],
    true,
  );
  const isLight = headerLight;

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 36);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  const handleNav = (path: string) => {
    if (mobileMenuOpen) onCloseMobileMenu?.();
    navigate(path);
  };

  const desktopItems: DockItem[] = useMemo(
    () =>
      NAV_ITEMS.map((item) => {
        let active = false;
        if (item.path === '/') active = currentPath === '/' || currentPath === '';
        else if (item.path === '/shop')
          active = currentPath === '/shop' || currentPath.startsWith('/product/');
        else if (item.path === '/about')
          active =
            currentPath === '/about' || currentPath === '/about-us' || currentPath === '/philosophy';
        else if (item.path === '/blogs')
          active = currentPath === '/blogs' || currentPath.startsWith('/blogs/');
        else if (item.path === '/journal')
          active = currentPath === '/journal' || currentPath.startsWith('/journal/');
        else active = currentPath === item.path;

        return {
          id: item.key,
          label: item.label,
          href: item.path,
          active,
        };
      }),
    [currentPath],
  );

  const mobileDockItems: DockItem[] = useMemo(
    () => [
      {
        id: 'm-home',
        label: 'Home',
        href: '/',
        icon: <Home className="w-4 h-4" strokeWidth={1.5} />,
        active: currentPath === '/' || currentPath === '',
      },
      {
        id: 'm-shop',
        label: 'Shop',
        href: '/shop',
        icon: <Store className="w-4 h-4" strokeWidth={1.5} />,
        active: currentPath === '/shop' || currentPath.startsWith('/product/'),
      },
      {
        id: 'm-consultation',
        label: 'Consultation',
        href: '/consultations',
        icon: <Calendar className="w-4 h-4" strokeWidth={1.5} />,
        active: currentPath === '/consultations',
      },
      {
        id: 'm-journal',
        label: 'Journal',
        href: '/journal',
        icon: <BookOpen className="w-4 h-4" strokeWidth={1.5} />,
        active: currentPath === '/journal' || currentPath.startsWith('/journal/'),
      },
      {
        id: 'm-account',
        label: 'Account',
        href: '/account',
        icon: <User className="w-4 h-4" strokeWidth={1.5} />,
        active: currentPath === '/account',
      },
    ],
    [currentPath],
  );

  const iconBtnClass = isLight
    ? 'w-9 h-9 rounded-full inline-flex items-center justify-center text-[#231128] hover:bg-[#231128]/8 hover:text-[#1D1520] transition-colors duration-200 relative'
    : 'w-9 h-9 rounded-full inline-flex items-center justify-center text-[#FFFFFF] hover:bg-white/12 hover:text-[#DFC285] transition-colors duration-200 relative';

  return (
    <>
      {/* Floating Top Pill Navbar */}
      <header className="fixed top-0 inset-x-0 z-50 px-3 sm:px-6 pt-3 pointer-events-none">
        <div
          data-ios-glass-chrome="1"
          data-lg-chrome="1"
          data-lg-light={isLight ? '1' : '0'}
          className={`pointer-events-auto max-w-7xl mx-auto rounded-full px-4 sm:px-6 py-2 flex items-center justify-between gap-3 ios-glass ${
            isLight ? 'ios-glass--light text-[#231128]' : 'text-[#FFFFFF]'
          } ${scrolled ? 'shadow-[0_14px_38px_-14px_rgba(23,11,28,0.28)]' : ''}`}
        >
          {/* Left: Brand Logo (icon only, no text) */}
          <button
            type="button"
            onClick={() => handleNav('/')}
            className="relative z-[2] text-left rounded-full shrink-0 inline-flex items-center focus-visible:outline-none"
            aria-label="Atmiya Ayurveda Home"
          >
            <AtmiyaLogo
              variant={isLight ? 'dark' : 'light'}
              showWordmark={false}
              className="[&>img]:!w-8 [&>img]:!h-8 sm:[&>img]:!w-9 sm:[&>img]:!h-9"
            />
          </button>

          {/* Center: Spring-Physics Sliding LiquidGlassDock */}
          <div className="relative z-[2] hidden lg:flex items-center justify-center">
            <LiquidGlassDock
              items={desktopItems}
              lightMode={isLight}
              chrome={true}
              variant="desktop-pill"
              ariaLabel="Primary navigation"
            />
          </div>

          {/* Right: Direct Utility Actions */}
          <div className="relative z-[2] flex items-center gap-0.5 sm:gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setSearchOpen(true)}
              aria-label="Search formulations and articles"
              className={iconBtnClass}
            >
              <Search className="w-[17px] h-[17px]" strokeWidth={1.75} />
            </button>

            <button
              type="button"
              onClick={() => handleNav('/account?tab=wishlist')}
              aria-label={`Wishlist (${wishlist.length} items)`}
              className={`hidden sm:inline-flex ${iconBtnClass}`}
            >
              <Heart className="w-[17px] h-[17px]" strokeWidth={1.75} />
              {wishlist.length > 0 && (
                <span className="absolute top-1 right-0.5 min-w-[15px] h-[15px] px-1 text-[9px] leading-[15px] text-center font-numeric font-semibold bg-[#231128] text-[#F7F2E8] border border-[#C5A059]/60 rounded-full">
                  {wishlist.length}
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={() => handleNav('/account')}
              aria-label={customerUser ? `Account (${customerUser.name})` : 'Customer Account'}
              className={`hidden sm:inline-flex ${iconBtnClass}`}
            >
              <User className="w-[17px] h-[17px]" strokeWidth={1.75} />
            </button>

            <button
              type="button"
              onClick={() => setCartOpen(true)}
              aria-label={`Shopping bag (${cartCount} items)`}
              className={iconBtnClass}
            >
              <ShoppingBag className="w-[17px] h-[17px]" strokeWidth={1.75} />
              {cartCount > 0 && (
                <span
                  key={cartBounceKey}
                  className={`absolute top-1 right-0.5 min-w-[15px] h-[15px] px-1 text-[9px] leading-[15px] text-center font-numeric font-semibold bg-[#C5A059] text-[#170B1C] rounded-full ${
                    cartBounceKey > 0 ? 'cart-badge-bounce' : ''
                  }`}
                >
                  {cartCount}
                </span>
              )}
              <span className="sr-only" role="status" aria-live="polite">
                {cartAnnouncement}
              </span>
            </button>

            <button
              ref={hamburgerRef}
              type="button"
              onClick={() => onToggleMobileMenu?.()}
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-push-nav"
              aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              className={`lg:hidden min-w-[44px] min-h-[44px] ${iconBtnClass}`}
            >
              <Menu className="w-[18px] h-[18px]" strokeWidth={1.8} />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Floating Bottom LiquidGlassDock (hidden while cookie banner is open) */}
      {hasConsentChoice && (
        <div className="fixed bottom-3 left-3 right-3 z-[48] lg:hidden">
          <LiquidGlassDock
            items={mobileDockItems}
            lightMode={mobileDockLight}
            chrome={true}
            variant="mobile-dock"
            ariaLabel="Mobile quick navigation"
          />
        </div>
      )}
    </>
  );
};
