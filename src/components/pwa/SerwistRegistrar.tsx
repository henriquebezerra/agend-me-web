'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

declare global {
  interface Window {
    serwist?: import('@serwist/window').Serwist;
  }
}

const SW_URL = '/sw.js';

// Registers the service worker (production only) and shows a subtle "New
// version available" banner when a SW update is waiting.
export function SerwistRegistrar() {
  const { t } = useTranslation();
  const [updateReady, setUpdateReady] = useState(false);
  const [serwist, setSerwist] = useState<import('@serwist/window').Serwist | null>(null);

  useEffect(() => {
    // SW registration only in production and when supported.
    if (process.env.NODE_ENV !== 'production') return;
    if (typeof window === 'undefined') return;
    if (!('serviceWorker' in navigator)) return;

    let sw: import('@serwist/window').Serwist;

    // Dynamic import keeps the serwist/window bundle out of the initial JS.
    import('@serwist/window').then(({ Serwist }) => {
      sw = new Serwist(SW_URL, { scope: '/', type: 'module' });
      sw.register();
      setSerwist(sw);

      sw.addEventListener('waiting', () => setUpdateReady(true));

      const handleFocus = () => sw.update();
      window.addEventListener('focus', handleFocus);

      const hourlyCheck = setInterval(() => sw.update(), 60 * 60 * 1000);

      return () => {
        window.removeEventListener('focus', handleFocus);
        clearInterval(hourlyCheck);
      };
    });
  }, []);

  if (!updateReady) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed bottom-0 left-0 right-0 z-50 flex items-center justify-between gap-3 border-t border-[var(--border)] bg-[var(--surface)] px-4 py-3 shadow-lg sm:bottom-4 sm:left-auto sm:right-4 sm:w-80 sm:rounded-xl sm:border"
    >
      <span className="text-sm font-medium text-token-primary">
        {t('pwa.updateBanner')}
      </span>
      <button
        type="button"
        onClick={() => {
          serwist?.messageSkipWaiting();
          window.location.reload();
        }}
        className="shrink-0 rounded-lg bg-[#268596] px-3 py-1.5 text-xs font-semibold text-white hover:bg-[#1f6377] focus:outline-none focus:ring-2 focus:ring-[#268596] focus:ring-offset-2"
      >
        {t('pwa.updateButton')}
      </button>
    </div>
  );
}
