import React, { useCallback, useEffect, useRef, useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { useStore } from '../context/StoreContext.tsx';

declare const __APP_VERSION__: string | undefined;

const CHECK_INTERVAL_MS = 30 * 1000;
const RELOAD_COOLDOWN_KEY = 'atmiya_auto_reload_ts';

function isUserBusyOrEditing(pathname: string): boolean {
  if (pathname.startsWith('/checkout') || pathname.startsWith('/order-confirmation')) {
    return true;
  }
  const active = document.activeElement;
  if (
    active &&
    (active.tagName === 'INPUT' ||
      active.tagName === 'TEXTAREA' ||
      active.tagName === 'SELECT' ||
      (active as HTMLElement).isContentEditable)
  ) {
    return true;
  }
  return false;
}

export const AppVersionWatcher: React.FC = () => {
  const { currentPath } = useStore();
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const currentVersion = typeof __APP_VERSION__ !== 'undefined' ? __APP_VERSION__ : 'dev';
  const lastCheckRef = useRef(0);
  const reloadingRef = useRef(false);
  const pathRef = useRef(currentPath);
  pathRef.current = currentPath;

  const triggerReload = useCallback(async () => {
    if (reloadingRef.current) return;
    try {
      const lastTs = Number(window.sessionStorage.getItem(RELOAD_COOLDOWN_KEY) || '0');
      if (Date.now() - lastTs < 15_000) return;
      window.sessionStorage.setItem(RELOAD_COOLDOWN_KEY, String(Date.now()));
    } catch {
      // Ignore storage errors
    }
    reloadingRef.current = true;
    try {
      // Force browser HTTP cache to fetch fresh HTML before reloading
      await fetch(window.location.pathname || '/', { cache: 'reload' }).catch(() => {});
    } catch {
      // Ignore fetch errors
    }
    window.location.reload();
  }, []);

  const checkForUpdate = useCallback(async () => {
    if (import.meta.env.DEV || reloadingRef.current) return;
    const now = Date.now();
    if (now - lastCheckRef.current < 5_000) return;
    lastCheckRef.current = now;

    try {
      const resp = await fetch(`/version.json?t=${now}`, { cache: 'no-store' });
      if (!resp.ok) return;
      const data = (await resp.json().catch(() => null)) as { version?: string } | null;
      const remoteVersion = typeof data?.version === 'string' ? data.version.trim() : '';
      if (!remoteVersion || remoteVersion === currentVersion) return;

      if (isUserBusyOrEditing(pathRef.current)) {
        setUpdateAvailable(true);
      } else {
        void triggerReload();
      }
    } catch {
      // Ignore offline/transient network errors
    }
  }, [currentVersion, triggerReload]);

  useEffect(() => {
    if (import.meta.env.DEV) return;

    const initialTimer = window.setTimeout(() => {
      void checkForUpdate();
    }, 3000);

    const interval = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void checkForUpdate();
      }
    }, CHECK_INTERVAL_MS);

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void checkForUpdate();
      }
    };
    const handleFocus = () => {
      void checkForUpdate();
    };
    const handlePreloadError = () => {
      if (!isUserBusyOrEditing(pathRef.current)) {
        void triggerReload();
      } else {
        setUpdateAvailable(true);
      }
    };

    document.addEventListener('visibilitychange', handleVisibility);
    window.addEventListener('focus', handleFocus);
    window.addEventListener('vite:preloadError', handlePreloadError);

    return () => {
      window.clearTimeout(initialTimer);
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
      window.removeEventListener('focus', handleFocus);
      window.removeEventListener('vite:preloadError', handlePreloadError);
    };
  }, [checkForUpdate, triggerReload]);

  useEffect(() => {
    if (!import.meta.env.DEV) {
      void checkForUpdate();
    }
  }, [currentPath, checkForUpdate]);

  if (!updateAvailable) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-4 left-1/2 -translate-x-1/2 z-[120] flex items-center gap-3 px-4 py-2.5 rounded-full bg-[#1C1221]/95 border border-[#C69C6D]/50 text-[#F7F3EA] shadow-2xl backdrop-blur-md text-xs font-nav"
    >
      <span>A new site update is ready.</span>
      <button
        type="button"
        onClick={() => void triggerReload()}
        className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#DFC285] text-[#240B1A] font-semibold uppercase tracking-wider hover:bg-[#f2e2b8] transition-colors cursor-pointer"
      >
        <RefreshCw className="w-3.5 h-3.5" />
        Refresh
      </button>
    </div>
  );
};
