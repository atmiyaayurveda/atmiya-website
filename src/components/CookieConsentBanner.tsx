import React, { useEffect, useRef, useState } from 'react';
import { ShieldCheck, SlidersHorizontal, X } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';
import {
  getStoredCookieConsent,
  OPEN_COOKIE_SETTINGS_EVENT,
  saveCookieConsent,
} from '../utils/cookies.ts';

export const CookieConsentBanner: React.FC = () => {
  const { navigate } = useStore();
  const [bannerVisible, setBannerVisible] = useState<boolean>(() => !getStoredCookieConsent());
  const [bannerEntered, setBannerEntered] = useState(false);
  const [prefsOpen, setPrefsOpen] = useState(false);
  const [prefsEntered, setPrefsEntered] = useState(false);
  const [preferencesOn, setPreferencesOn] = useState<boolean>(
    () => getStoredCookieConsent()?.preferences ?? false,
  );

  const manageBtnRef = useRef<HTMLButtonElement>(null);
  const returnFocusRef = useRef<HTMLElement | null>(null);
  const closeModalBtnRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (bannerVisible) {
      const id = window.requestAnimationFrame(() => setBannerEntered(true));
      return () => window.cancelAnimationFrame(id);
    }
    setBannerEntered(false);
  }, [bannerVisible]);

  useEffect(() => {
    if (prefsOpen) {
      const id = window.requestAnimationFrame(() => {
        setPrefsEntered(true);
        closeModalBtnRef.current?.focus();
      });
      return () => window.cancelAnimationFrame(id);
    }
    setPrefsEntered(false);
  }, [prefsOpen]);

  useEffect(() => {
    const onOpenSettings = (e: Event) => {
      const opener = (e as CustomEvent<{ opener?: HTMLElement | null }>).detail?.opener || null;
      returnFocusRef.current = opener || (document.activeElement as HTMLElement | null);
      const stored = getStoredCookieConsent();
      setPreferencesOn(stored ? stored.preferences : false);
      setPrefsOpen(true);
    };
    window.addEventListener(OPEN_COOKIE_SETTINGS_EVENT, onOpenSettings);
    return () => window.removeEventListener(OPEN_COOKIE_SETTINGS_EVENT, onOpenSettings);
  }, []);

  const closePreferences = () => {
    setPrefsOpen(false);
    window.requestAnimationFrame(() => {
      returnFocusRef.current?.focus();
      returnFocusRef.current = null;
    });
  };

  useEffect(() => {
    if (!prefsOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        closePreferences();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [prefsOpen]);

  const handleAcceptAll = () => {
    saveCookieConsent(true);
    setPreferencesOn(true);
    setBannerVisible(false);
    if (prefsOpen) closePreferences();
  };

  const handleRejectOptional = () => {
    saveCookieConsent(false);
    setPreferencesOn(false);
    setBannerVisible(false);
    if (prefsOpen) closePreferences();
  };

  const handleSavePreferences = () => {
    saveCookieConsent(preferencesOn);
    setBannerVisible(false);
    closePreferences();
  };

  const handleOpenManageFromBanner = () => {
    returnFocusRef.current = manageBtnRef.current;
    const stored = getStoredCookieConsent();
    setPreferencesOn(stored ? stored.preferences : false);
    setPrefsOpen(true);
  };

  return (
    <>
      {/* Compact Bottom Cookie Banner */}
      {bannerVisible && !prefsOpen && (
        <aside
          role="region"
          aria-label="Cookie preferences"
          className={`fixed z-[60] left-3 right-3 sm:left-auto sm:right-6 bottom-[calc(env(safe-area-inset-bottom,0px)+84px)] lg:bottom-6 sm:max-w-[440px] obsidian-glass rounded-[24px] p-5 border border-[#D4AF37]/35 text-[#F7F3EA] shadow-[0_24px_54px_-16px_rgba(12,6,20,0.78)] transition-all duration-[180ms] ease-out motion-reduce:transition-none motion-reduce:transform-none ${
            bannerEntered ? 'opacity-100 translate-y-0' : 'opacity-0 translate-y-3'
          }`}
        >
          <div className="space-y-3.5">
            <div className="space-y-1.5">
              <h2 className="font-editorial text-xl font-medium text-[#FFFFFF] leading-tight">
                Cookie preferences
              </h2>
              <p className="text-xs text-[#E8DFD0]/90 leading-relaxed">
                We use essential cookies for sign-in, your cart, and checkout, plus optional preference
                cookies to remember your wishlist and recently viewed formulations.{' '}
                <a
                  href="/privacy-policy"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/privacy-policy');
                  }}
                  className="text-[#E7D3A1] underline underline-offset-2 hover:text-[#FFFFFF] focus-visible:outline-2 focus-visible:outline-[#D4AF37]"
                >
                  Privacy Policy
                </a>
              </p>
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={handleAcceptAll}
                className="min-h-[42px] px-4 py-2 rounded-full bg-[#D4AF37] text-[#24152F] border border-[#D4AF37] hover:bg-[#E7D3A1] text-xs font-nav uppercase tracking-[0.1em] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
              >
                Accept all
              </button>
              <button
                type="button"
                onClick={handleRejectOptional}
                className="min-h-[42px] px-4 py-2 rounded-full bg-white/12 text-[#FFFFFF] border border-white/30 hover:bg-white/20 text-xs font-nav uppercase tracking-[0.1em] font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
              >
                Reject optional
              </button>
            </div>

            <button
              ref={manageBtnRef}
              type="button"
              onClick={handleOpenManageFromBanner}
              className="w-full min-h-[38px] px-4 py-1.5 rounded-full bg-transparent text-[#E7D3A1] border border-[#D4AF37]/35 hover:bg-white/8 text-[11px] font-nav uppercase tracking-[0.12em] font-semibold inline-flex items-center justify-center gap-1.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
            >
              <SlidersHorizontal className="w-3.5 h-3.5" aria-hidden="true" />
              Manage preferences
            </button>
          </div>
        </aside>
      )}

      {/* Manage Preferences Modal */}
      {prefsOpen && (
        <div
          className={`fixed inset-0 z-[70] flex items-end sm:items-center justify-center p-3 sm:p-6 pb-[calc(env(safe-area-inset-bottom,0px)+16px)] bg-[#12081B]/75 backdrop-blur-sm transition-opacity duration-[180ms] motion-reduce:transition-none ${
            prefsEntered ? 'opacity-100' : 'opacity-0'
          }`}
          onClick={(e) => {
            if (e.target === e.currentTarget) closePreferences();
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="cookie-prefs-title"
            className={`w-full max-w-lg obsidian-glass rounded-[28px] p-6 sm:p-7 border border-[#D4AF37]/35 text-[#F7F3EA] shadow-[0_30px_70px_-15px_rgba(0,0,0,0.85)] space-y-5 transition-all duration-[180ms] ease-out motion-reduce:transition-none motion-reduce:transform-none ${
              prefsEntered ? 'translate-y-0 opacity-100' : 'translate-y-3 opacity-0'
            }`}
          >
            <div className="flex items-start justify-between gap-4 border-b border-white/10 pb-4">
              <div>
                <p className="text-[10px] font-nav uppercase tracking-[0.2em] text-[#D4AF37] font-semibold">
                  Privacy Controls
                </p>
                <h2 id="cookie-prefs-title" className="font-editorial text-2xl sm:text-3xl text-[#FFFFFF] mt-0.5">
                  Cookie preferences
                </h2>
              </div>
              <button
                ref={closeModalBtnRef}
                type="button"
                onClick={closePreferences}
                aria-label="Close cookie preferences"
                className="w-9 h-9 rounded-full bg-white/10 border border-white/20 text-[#F7F3EA] hover:bg-white/20 inline-flex items-center justify-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D4AF37]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <p className="text-xs sm:text-[13px] text-[#E8DFD0]/90 leading-relaxed">
              Choose which cookies this site may store in your browser. Essential cookies remain active so
              sign-in, your shopping cart, and checkout always work. Read more in our{' '}
              <a
                href="/privacy-policy"
                onClick={(e) => {
                  e.preventDefault();
                  closePreferences();
                  navigate('/privacy-policy');
                }}
                className="text-[#E7D3A1] underline underline-offset-2 hover:text-[#FFFFFF]"
              >
                Privacy Policy
              </a>
              .
            </p>

            <div className="space-y-3">
              {/* Essential Category */}
              <div className="plum-card rounded-2xl p-4 border border-white/12 flex items-start justify-between gap-4">
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <ShieldCheck className="w-4 h-4 text-[#D4AF37]" aria-hidden="true" />
                    <h3 className="text-sm font-semibold text-[#FFFFFF]">Essential cookies</h3>
                    <span className="text-[10px] font-nav uppercase tracking-[0.12em] text-[#D4AF37] bg-[#D4AF37]/15 border border-[#D4AF37]/30 px-2 py-0.5 rounded-full">
                      Always active
                    </span>
                  </div>
                  <p className="text-xs text-[#D6D1E0] leading-relaxed">
                    Keeps you signed in securely, preserves your shopping cart and saved-for-later items, and
                    supports checkout payments.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked
                  disabled
                  aria-label="Essential cookies (always active)"
                  className="mt-1 h-4 w-4 accent-[#D4AF37] cursor-not-allowed shrink-0"
                />
              </div>

              {/* Optional Preferences Category */}
              <label className="plum-card rounded-2xl p-4 border border-white/12 flex items-start justify-between gap-4 cursor-pointer hover:border-[#D4AF37]/40 transition-colors">
                <div className="space-y-1">
                  <h3 className="text-sm font-semibold text-[#FFFFFF]">Preference cookies</h3>
                  <p className="text-xs text-[#D6D1E0] leading-relaxed">
                    Remembers your wishlisted formulations and recently viewed products across visits. Turning
                    this off clears saved preference cookies and stops storing them.
                  </p>
                </div>
                <input
                  type="checkbox"
                  checked={preferencesOn}
                  onChange={(e) => setPreferencesOn(e.target.checked)}
                  aria-label="Enable optional preference cookies"
                  className="mt-1 h-5 w-5 accent-[#D4AF37] rounded cursor-pointer shrink-0"
                />
              </label>
            </div>

            <div className="pt-2 flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-2.5">
              <div className="grid grid-cols-2 gap-2 sm:flex sm:gap-2">
                <button
                  type="button"
                  onClick={handleRejectOptional}
                  className="min-h-[42px] px-4 py-2 rounded-full bg-white/12 text-[#FFFFFF] border border-white/30 hover:bg-white/20 text-xs font-nav uppercase tracking-[0.1em] font-semibold transition-colors"
                >
                  Reject optional
                </button>
                <button
                  type="button"
                  onClick={handleAcceptAll}
                  className="min-h-[42px] px-4 py-2 rounded-full bg-white/12 text-[#FFFFFF] border border-white/30 hover:bg-white/20 text-xs font-nav uppercase tracking-[0.1em] font-semibold transition-colors"
                >
                  Accept all
                </button>
              </div>

              <button
                type="button"
                onClick={handleSavePreferences}
                className="min-h-[44px] px-6 py-2.5 rounded-full bg-[#D4AF37] text-[#24152F] border border-[#D4AF37] hover:bg-[#E7D3A1] text-xs font-nav uppercase tracking-[0.12em] font-semibold transition-colors"
              >
                Save preferences
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
