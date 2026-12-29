/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { Suspense, lazy, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { StoreProvider, useStore } from './context/StoreContext.tsx';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { CookieConsentBanner } from './components/CookieConsentBanner.tsx';
import { AppVersionWatcher } from './components/AppVersionWatcher.tsx';
import { Footer } from './components/Footer.tsx';
import { LiquidGlassEngine } from './components/LiquidGlassEngine.tsx';
import { MobilePushMenu } from './components/MobilePushMenu.tsx';
import { Navbar } from './components/Navbar.tsx';
import { Overlays } from './components/Overlays.tsx';
import { HomePage } from './pages/HomePage.tsx';
import { SeoHead } from './components/SeoHead.tsx';

const AtmiyaChat = lazy(() => import('./components/AtmiyaChat/AtmiyaChat.tsx').then((m) => ({ default: m.AtmiyaChat })));
const AccountPage = lazy(() => import('./pages/AccountPage.tsx').then((m) => ({ default: m.AccountPage })));
const AdminPage = lazy(() => import('./pages/AdminPage.tsx').then((m) => ({ default: m.AdminPage })));
const CartPage = lazy(() => import('./pages/CartAndCheckoutPages.tsx').then((m) => ({ default: m.CartPage })));
const CheckoutPage = lazy(() => import('./pages/CartAndCheckoutPages.tsx').then((m) => ({ default: m.CheckoutPage })));
const OrderConfirmationPage = lazy(() => import('./pages/CartAndCheckoutPages.tsx').then((m) => ({ default: m.OrderConfirmationPage })));
const ArticleDetailPage = lazy(() => import('./pages/EditorialPages.tsx').then((m) => ({ default: m.ArticleDetailPage })));
const BlogsPage = lazy(() => import('./pages/EditorialPages.tsx').then((m) => ({ default: m.BlogsPage })));
const ConsultationsPage = lazy(() => import('./pages/EditorialPages.tsx').then((m) => ({ default: m.ConsultationsPage })));
const ContactPage = lazy(() => import('./pages/EditorialPages.tsx').then((m) => ({ default: m.ContactPage })));
const DoctorsPage = lazy(() => import('./pages/EditorialPages.tsx').then((m) => ({ default: m.DoctorsPage })));
const JournalPage = lazy(() => import('./pages/EditorialPages.tsx').then((m) => ({ default: m.JournalPage })));
const PhilosophyPage = lazy(() => import('./pages/EditorialPages.tsx').then((m) => ({ default: m.PhilosophyPage })));
const PolicyPage = lazy(() => import('./pages/EditorialPages.tsx').then((m) => ({ default: m.PolicyPage })));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage.tsx').then((m) => ({ default: m.NotFoundPage })));
const AndheriWestClinicPage = lazy(() => import('./pages/SeoLandingPages.tsx').then((m) => ({ default: m.AndheriWestClinicPage })));
const MaladWestClinicPage = lazy(() => import('./pages/SeoLandingPages.tsx').then((m) => ({ default: m.MaladWestClinicPage })));
const DoctorDetailPage = lazy(() => import('./pages/SeoLandingPages.tsx').then((m) => ({ default: m.DoctorDetailPage })));
const HerbsPage = lazy(() => import('./pages/SeoLandingPages.tsx').then((m) => ({ default: m.HerbsPage })));
const NadiParikshaPage = lazy(() => import('./pages/SeoLandingPages.tsx').then((m) => ({ default: m.NadiParikshaPage })));
const OnlineConsultationPage = lazy(() => import('./pages/SeoLandingPages.tsx').then((m) => ({ default: m.OnlineConsultationPage })));
const PanchakarmaConsultationPage = lazy(() => import('./pages/SeoLandingPages.tsx').then((m) => ({ default: m.PanchakarmaConsultationPage })));
const AssessmentsPage = lazy(() => import('./pages/AssessmentsPage.tsx').then((m) => ({ default: m.AssessmentsPage })));
const GalleryPage = lazy(() => import('./pages/GalleryPage.tsx').then((m) => ({ default: m.GalleryPage })));
const ProductDetailPage = lazy(() => import('./pages/ProductDetailPage.tsx').then((m) => ({ default: m.ProductDetailPage })));
const ShopPage = lazy(() => import('./pages/ShopPage.tsx').then((m) => ({ default: m.ShopPage })));
const KnowledgePage = lazy(() => import('./pages/KnowledgePage.tsx').then((m) => ({ default: m.KnowledgePage })));
const GuideDetailPage = lazy(() => import('./pages/GuideDetailPage.tsx').then((m) => ({ default: m.GuideDetailPage })));
const CityConsultationPage = lazy(() => import('./pages/CityConsultationPage.tsx').then((m) => ({ default: m.CityConsultationPage })));
import { findPublishedKnowledgePage } from './seo/knowledgeRegistry.ts';
import { findGuideByPath } from './seo/guidesRegistry.ts';
import { findCityConsultationPage } from './seo/cityConsultationRegistry.ts';
import { ADMIN_ROUTE_PATH } from './seo/seoConfig.ts';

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

  const normalizedPath =
    currentPath.length > 1 && currentPath.endsWith('/')
      ? currentPath.slice(0, -1)
      : currentPath || '/';

  const renderPage = () => {
    const isPreview =
      typeof window !== 'undefined' &&
      new URLSearchParams(window.location.search).get('preview') === '1';
    const cityPage = findCityConsultationPage(normalizedPath, { includeDrafts: true });
    if (cityPage) return <CityConsultationPage city={cityPage} />;
    const guide = findGuideByPath(normalizedPath, { includeDrafts: isPreview });
    if (guide) return <GuideDetailPage guide={guide} isPreview={isPreview} />;
    const knowledge = findPublishedKnowledgePage(normalizedPath);
    if (knowledge) return <KnowledgePage page={knowledge.page} review={knowledge.review} />;
    if (normalizedPath === '/') return <HomePage />;
    if (normalizedPath === '/shop') return <ShopPage />;
    if (normalizedPath.startsWith('/product/')) {
      return <ProductDetailPage slug={normalizedPath.replace('/product/', '')} />;
    }
    if (normalizedPath === '/cart') return <CartPage />;
    if (normalizedPath === '/checkout') return <CheckoutPage />;
    if (normalizedPath === '/order-confirmation') return <OrderConfirmationPage />;
    if (normalizedPath === '/about' || normalizedPath === '/about-us' || normalizedPath === '/philosophy') {
      return <PhilosophyPage />;
    }
    if (normalizedPath === '/consultations') return <ConsultationsPage />;
    if (normalizedPath === '/online-consultation') return <OnlineConsultationPage />;
    if (normalizedPath === '/nadi-pariksha-mumbai') return <NadiParikshaPage />;
    if (normalizedPath === '/panchakarma-consultation') return <PanchakarmaConsultationPage />;
    if (normalizedPath === '/ayurvedic-clinic-andheri-west') return <AndheriWestClinicPage />;
    if (normalizedPath === '/ayurvedic-clinic-malad-west') return <MaladWestClinicPage />;
    if (normalizedPath === '/doctors') return <DoctorsPage />;
    if (normalizedPath === '/doctors/dr-sahaj-shah') return <DoctorDetailPage doctorId="doc-sahaj" />;
    if (normalizedPath === '/doctors/dr-pranita-shah') return <DoctorDetailPage doctorId="doc-pranita" />;
    if (normalizedPath === '/herbs') return <HerbsPage />;
    if (normalizedPath === '/blogs') return <BlogsPage />;
    if (normalizedPath.startsWith('/blogs/')) {
      return <ArticleDetailPage slug={normalizedPath.replace('/blogs/', '')} />;
    }
    if (normalizedPath === '/journal') return <JournalPage />;
    if (normalizedPath.startsWith('/journal/')) {
      return <ArticleDetailPage slug={normalizedPath.replace('/journal/', '')} />;
    }
    if (normalizedPath === '/assessments') return <AssessmentsPage />;
    if (normalizedPath === '/gallery') return <GalleryPage />;
    if (normalizedPath === '/contact') return <ContactPage />;
    if (normalizedPath === '/account') return <AccountPage />;
    if (normalizedPath === ADMIN_ROUTE_PATH) return <AdminPage />;
    if (normalizedPath === '/privacy-policy') return <PolicyPage type="privacy" />;
    if (normalizedPath === '/terms') return <PolicyPage type="terms" />;
    if (normalizedPath === '/shipping-policy') return <PolicyPage type="shipping" />;
    if (normalizedPath === '/refund-policy') return <PolicyPage type="refund" />;
    if (normalizedPath === '/cancellation-policy') return <PolicyPage type="cancellation" />;
    if (normalizedPath === '/medical-disclaimer') return <PolicyPage type="disclaimer" />;
    return <NotFoundPage />;
  };

  const isAdminRoute = normalizedPath === ADMIN_ROUTE_PATH;

  if (isAdminRoute) {
    return (
      <div className="relative min-h-screen flex flex-col">
        <SeoHead />
        <main className="flex-1">
          <Suspense fallback={<div className="min-h-[60vh]" />}>{renderPage()}</Suspense>
        </main>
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
      <SeoHead />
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
            <main className="flex-1 relative z-[1]">
              <Suspense fallback={<div className="min-h-[60vh]" />}>{renderPage()}</Suspense>
            </main>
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
      <AppVersionWatcher />
      <Suspense fallback={null}>
        <AtmiyaChat />
      </Suspense>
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
