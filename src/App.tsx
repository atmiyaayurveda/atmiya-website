/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { StoreProvider, useStore } from './context/StoreContext.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { AtmiyaChat } from './components/AtmiyaChat/AtmiyaChat.tsx';
import { CookieConsentBanner } from './components/CookieConsentBanner.tsx';
import { Footer } from './components/Footer.tsx';
import { LiquidGlassEngine } from './components/LiquidGlassEngine.tsx';
import { MobilePushMenu } from './components/MobilePushMenu.tsx';
import { Navbar } from './components/Navbar.tsx';
import { Overlays } from './components/Overlays.tsx';
import { AccountPage } from './pages/AccountPage.tsx';
import { AdminPage } from './pages/AdminPage.tsx';
import { CartPage, CheckoutPage, OrderConfirmationPage } from './pages/CartAndCheckoutPages.tsx';
import {
  ArticleDetailPage,
  ConsultationsPage,
  ContactPage,
  DoctorsPage,
  JournalPage,
  PhilosophyPage,
  PolicyPage,
} from './pages/EditorialPages.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { AssessmentsPage } from './pages/AssessmentsPage.tsx';
import { ProductDetailPage } from './pages/ProductDetailPage.tsx';
import { ShopPage } from './pages/ShopPage.tsx';

const TITLE_BASE = 'Atmiya Ayurveda | Personalised Ayurvedic Care & Premium Herbal Formulations';

const AppRouter: React.FC = () => {
  const { currentPath, navigate, cartOpen, searchOpen } = useStore();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [isViewportLocked, setIsViewportLocked] = useState(false);
  const [isPushed, setIsPushed] = useState(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState(() =>
    typeof window !== 'undefined' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  const savedScrollYRef = useRef(0);
  const navigatedCloseRef = useRef(false);
  const shouldReturnFocusRef = useRef(false);
  const isOpenRef = useRef(false);
  const wasLockedRef = useRef(false);

  const hamburgerRef = useRef<HTMLButtonElement>(null);
  const foregroundRef = useRef<HTMLDivElement>(null);
  const pageInnerRef = useRef<HTMLDivElement>(null);
  const openRafRef = useRef<number>(0);
  const openRaf2Ref = useRef<number>(0);
  const closeTimerRef = useRef<number>(0);

  const clearMotionTimers = useCallback(() => {
    if (openRafRef.current) {
      window.cancelAnimationFrame(openRafRef.current);
      openRafRef.current = 0;
    }
    if (openRaf2Ref.current) {
      window.cancelAnimationFrame(openRaf2Ref.current);
      openRaf2Ref.current = 0;
    }
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = 0;
    }
  }, []);

  const finishUnlock = useCallback(() => {
    if (isOpenRef.current) return;
    if (closeTimerRef.current) {
      window.clearTimeout(closeTimerRef.current);
      closeTimerRef.current = 0;
    }
    setIsViewportLocked(false);
  }, []);

  const openMobileMenu = useCallback(() => {
    clearMotionTimers();
    isOpenRef.current = true;
    navigatedCloseRef.current = false;
    shouldReturnFocusRef.current = false;

    if (!isViewportLocked) {
      savedScrollYRef.current = window.scrollY;
      (window as Window & { __LENIS__?: { stop?: () => void } }).__LENIS__?.stop?.();
      document.documentElement.style.overflow = 'hidden';
      document.body.style.overflow = 'hidden';
      setIsViewportLocked(true);
    }

    setMobileMenuOpen(true);

    if (prefersReducedMotion || isViewportLocked) {
      setIsPushed(true);
      return;
    }

    openRafRef.current = window.requestAnimationFrame(() => {
      openRafRef.current = 0;
      openRaf2Ref.current = window.requestAnimationFrame(() => {
        openRaf2Ref.current = 0;
        if (isOpenRef.current) setIsPushed(true);
      });
    });
  }, [clearMotionTimers, isViewportLocked, prefersReducedMotion]);

  const closeMobileMenu = useCallback(
    (reason: 'dismiss' | 'navigate' = 'dismiss') => {
      clearMotionTimers();
      isOpenRef.current = false;
      navigatedCloseRef.current = reason === 'navigate';
      shouldReturnFocusRef.current = reason === 'dismiss';
      setMobileMenuOpen(false);
      setIsPushed(false);

      if (prefersReducedMotion) {
        finishUnlock();
        return;
      }

      closeTimerRef.current = window.setTimeout(() => {
        finishUnlock();
      }, 260);
    },
    [clearMotionTimers, finishUnlock, prefersReducedMotion]
  );

  const toggleMobileMenu = useCallback(() => {
    if (isOpenRef.current) {
      closeMobileMenu('dismiss');
    } else {
      openMobileMenu();
    }
  }, [closeMobileMenu, openMobileMenu]);

  const handleMobileNavigate = useCallback(
    (path: string) => {
      savedScrollYRef.current = 0;
      closeMobileMenu('navigate');
      navigate(path);
    },
    [closeMobileMenu, navigate]
  );

  // Sync prefers-reduced-motion changes
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const update = () => setPrefersReducedMotion(mq.matches);
    update();
    mq.addEventListener('change', update);
    return () => mq.removeEventListener('change', update);
  }, []);

  // Automatically dismiss & restore desktop layout when resizing >= 1024px
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const onResize = () => {
      if (mq.matches && (isOpenRef.current || isViewportLocked)) {
        clearMotionTimers();
        isOpenRef.current = false;
        shouldReturnFocusRef.current = false;
        setMobileMenuOpen(false);
        setIsPushed(false);
        setIsViewportLocked(false);
      }
    };
    mq.addEventListener('change', onResize);
    return () => mq.removeEventListener('change', onResize);
  }, [clearMotionTimers, isViewportLocked]);

  // Close mobile nav if Cart drawer or Search overlay opens
  useEffect(() => {
    if ((cartOpen || searchOpen) && (isOpenRef.current || isViewportLocked)) {
      closeMobileMenu('navigate');
      shouldReturnFocusRef.current = false;
    }
  }, [cartOpen, searchOpen, isViewportLocked, closeMobileMenu]);

  // Keep foreground inner DOM inert when push-over drawer is open
  useEffect(() => {
    const el = pageInnerRef.current;
    if (!el) return;
    el.inert = mobileMenuOpen;
  }, [mobileMenuOpen]);

  // Restore exact scroll position + Lenis + overflow + focus after closing finishes
  useLayoutEffect(() => {
    if (wasLockedRef.current && !isViewportLocked) {
      const targetY = navigatedCloseRef.current ? 0 : savedScrollYRef.current;
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';

      const prevBehavior = document.documentElement.style.scrollBehavior;
      document.documentElement.style.scrollBehavior = 'auto';
      window.scrollTo(0, targetY);
      document.documentElement.style.scrollBehavior = prevBehavior;

      const lenis = (
        window as Window & {
          __LENIS__?: {
            start?: () => void;
            scrollTo?: (y: number, opts?: { immediate?: boolean }) => void;
          };
        }
      ).__LENIS__;
      lenis?.scrollTo?.(targetY, { immediate: true });
      lenis?.start?.();

      if (shouldReturnFocusRef.current) {
        shouldReturnFocusRef.current = false;
        window.requestAnimationFrame(() => {
          hamburgerRef.current?.focus({ preventScroll: true });
        });
      }
    }
    wasLockedRef.current = isViewportLocked;
  }, [isViewportLocked]);

  // Ensure timers and scroll lock are cleaned up on unmount
  useEffect(() => {
    return () => {
      clearMotionTimers();
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
    };
  }, [clearMotionTimers]);

  useEffect(() => {
    const map: Record<string, string> = {
      '/': TITLE_BASE,
      '/shop': 'Shop Herbal Formulations | Atmiya Ayurveda',
      '/cart': 'Shopping Bag | Atmiya Ayurveda',
      '/checkout': 'Checkout | Atmiya Ayurveda',
      '/order-confirmation': 'Order Confirmation | Atmiya Ayurveda',
      '/about': 'About Us | Atmiya Ayurveda',
      '/about-us': 'About Us | Atmiya Ayurveda',
      '/philosophy': 'About Us | Atmiya Ayurveda',
      '/consultations': 'Personalised Consultations | Atmiya Ayurveda',
      '/doctors': 'Our Doctors | Atmiya Ayurveda',
      '/journal': 'Botanical Journal | Atmiya Ayurveda',
      '/assessments': 'Ayurvedic Assessments | Atmiya Ayurveda',
      '/contact': 'Contact & Clinic Hours | Atmiya Ayurveda',
      '/account': 'Customer Account | Atmiya Ayurveda',
      '/090bddd3eb027de111292cb54cc5901c6b7cff110609daee06d50fe6daaf1114': 'Clinic Administration | Atmiya Ayurveda',
      '/privacy-policy': 'Privacy Policy | Atmiya Ayurveda',
      '/terms': 'Terms and Conditions | Atmiya Ayurveda',
      '/shipping-policy': 'Shipping Policy | Atmiya Ayurveda',
      '/refund-policy': 'Return and Refund Policy | Atmiya Ayurveda',
      '/cancellation-policy': 'Cancellation Policy | Atmiya Ayurveda',
      '/medical-disclaimer': 'Medical Disclaimer | Atmiya Ayurveda',
    };
    document.title = map[currentPath] || TITLE_BASE;
  }, [currentPath]);

  const renderPage = () => {
    if (currentPath === '/' || currentPath === '') return <HomePage />;
    if (currentPath === '/shop') return <ShopPage />;
    if (currentPath.startsWith('/product/')) {
      return <ProductDetailPage slug={currentPath.replace('/product/', '')} />;
    }
    if (currentPath === '/cart') return <CartPage />;
    if (currentPath === '/checkout') return <CheckoutPage />;
    if (currentPath === '/order-confirmation') return <OrderConfirmationPage />;
    if (currentPath === '/about' || currentPath === '/about-us' || currentPath === '/philosophy') {
      return <PhilosophyPage />;
    }
    if (currentPath === '/consultations') return <ConsultationsPage />;
    if (currentPath === '/doctors') return <DoctorsPage />;
    if (currentPath === '/journal') return <JournalPage />;
    if (currentPath.startsWith('/journal/')) {
      return <ArticleDetailPage slug={currentPath.replace('/journal/', '')} />;
    }
    if (currentPath === '/assessments') return <AssessmentsPage />;
    if (currentPath === '/contact') return <ContactPage />;
    if (currentPath === '/account') return <AccountPage />;
    if (currentPath === '/090bddd3eb027de111292cb54cc5901c6b7cff110609daee06d50fe6daaf1114') return <AdminPage />;
    if (currentPath === '/privacy-policy') return <PolicyPage type="privacy" />;
    if (currentPath === '/terms') return <PolicyPage type="terms" />;
    if (currentPath === '/shipping-policy') return <PolicyPage type="shipping" />;
    if (currentPath === '/refund-policy') return <PolicyPage type="refund" />;
    if (currentPath === '/cancellation-policy') return <PolicyPage type="cancellation" />;
    if (currentPath === '/medical-disclaimer') return <PolicyPage type="disclaimer" />;
    return <HomePage />;
  };

  const isAdminRoute = currentPath === '/090bddd3eb027de111292cb54cc5901c6b7cff110609daee06d50fe6daaf1114';

  if (isAdminRoute) {
    return (
      <div className="relative min-h-screen flex flex-col">
        <main className="flex-1">{renderPage()}</main>
        <Overlays />
      </div>
    );
  }

  const foregroundMotionStyle: React.CSSProperties | undefined = isViewportLocked
    ? {
        transformOrigin: 'right center',
        transform: isPushed
          ? 'perspective(1200px) translate3d(-70vw, 0, 0) scale(0.90) rotateY(3deg)'
          : 'perspective(1200px) translate3d(0px, 0, 0) scale(1) rotateY(0deg)',
        borderRadius: isPushed ? '20px' : '0px',
        boxShadow: isPushed
          ? '24px 0 56px rgba(0, 0, 0, 0.78), 0 0 0 1px rgba(212, 175, 55, 0.22)'
          : 'none',
        transition: prefersReducedMotion
          ? 'none'
          : isPushed
          ? 'transform 220ms cubic-bezier(0.22, 1, 0.36, 1), border-radius 220ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 220ms cubic-bezier(0.22, 1, 0.36, 1)'
          : 'transform 200ms cubic-bezier(0.22, 1, 0.36, 1), border-radius 200ms cubic-bezier(0.22, 1, 0.36, 1), box-shadow 200ms cubic-bezier(0.22, 1, 0.36, 1)',
        willChange: 'transform',
      }
    : undefined;

  return (
    <div className="relative min-h-screen overflow-x-clip bg-[#030305] text-[#FFFFFF] antialiased">
      {/* Layer 1: Upright Dark Push-Over Navigation Menu Underneath */}
      <MobilePushMenu
        isOpen={mobileMenuOpen}
        isRendered={isViewportLocked}
        prefersReducedMotion={prefersReducedMotion}
        onClose={closeMobileMenu}
        onNavigate={handleMobileNavigate}
      />

      {/* Layer 2: Opaque Foreground Container (Header + Content + Mobile Dock) */}
      <div
        ref={foregroundRef}
        onTransitionEnd={(e) => {
          if (e.target === e.currentTarget && e.propertyName === 'transform' && !isOpenRef.current) {
            finishUnlock();
          }
        }}
        style={foregroundMotionStyle}
        className={
          isViewportLocked
            ? 'fixed inset-0 h-[100dvh] w-full overflow-hidden bg-[#030305] z-[20] flex flex-col'
            : 'min-h-screen flex flex-col bg-[#030305] text-[#FFFFFF] antialiased relative z-[20]'
        }
      >
        <div
          ref={pageInnerRef}
          aria-hidden={mobileMenuOpen || undefined}
          className="min-h-screen flex flex-col relative w-full"
        >
          <LiquidGlassEngine />
          <Navbar
            mobileMenuOpen={mobileMenuOpen}
            onToggleMobileMenu={toggleMobileMenu}
            onCloseMobileMenu={() => closeMobileMenu('navigate')}
            hamburgerRef={hamburgerRef}
          />
          <div
            className="flex-1 flex flex-col w-full"
            style={
              isViewportLocked
                ? { transform: `translate3d(0, -${savedScrollYRef.current}px, 0)` }
                : undefined
            }
          >
            <main className="flex-1 relative z-[1]">{renderPage()}</main>
            <div className="relative z-[1]">
              <Footer />
            </div>
          </div>
        </div>

        {/* Tappable 30% Exposed Right Page Strip Scrim (closes drawer without activating page below) */}
        {mobileMenuOpen && (
          <button
            type="button"
            tabIndex={-1}
            aria-label="Close navigation menu"
            onClick={() => closeMobileMenu('dismiss')}
            className="fixed inset-0 z-[90] w-full h-full bg-transparent cursor-pointer focus:outline-none"
          />
        )}
      </div>

      {/* Cart & Search Overlays remain scoped independently outside push transform */}
      <Overlays />
      <CookieConsentBanner />
      <AtmiyaChat />
    </div>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <StoreProvider>
        <AppRouter />
      </StoreProvider>
    </ErrorBoundary>
  );
}
