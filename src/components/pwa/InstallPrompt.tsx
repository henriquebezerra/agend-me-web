'use client';

import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { X } from 'lucide-react';
import { STORAGE_KEYS } from '@/constants';
import { cn } from '@/lib/utils';

type BeforeInstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>;
};

const DISMISS_DURATION_MS = 30 * 24 * 60 * 60 * 1000; // 30 days

// ─── pure helpers (exported for unit tests) ─────────────────────────────────

export function isStandaloneMode(): boolean {
  if (typeof window === 'undefined') return false;
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    (('standalone' in navigator) &&
      (navigator as unknown as { standalone: boolean }).standalone === true)
  );
}

export function isIOSDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  // Classic iOS user agents (iPhone, iPod, older iPad)
  if (/iPad|iPhone|iPod/.test(navigator.userAgent) && !('MSStream' in window)) return true;
  // iPadOS 13+ can report as "Macintosh" — distinguish from real Mac via touch points
  if (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1) return true;
  return false;
}

export function isSafariIOSBrowser(): boolean {
  if (!isIOSDevice()) return false;
  const ua = navigator.userAgent;
  // Exclude Chrome/Firefox/Opera for iOS and embedded webviews.
  return (
    /Safari/.test(ua) &&
    !/CriOS/.test(ua) &&
    !/FxiOS/.test(ua) &&
    !/OPiOS/.test(ua) &&
    !/FBAN/.test(ua) &&
    !/FBAV/.test(ua) &&
    !/Instagram/.test(ua) &&
    !/WhatsApp/.test(ua)
  );
}

export function isDismissed(): boolean {
  try {
    const val = localStorage.getItem(STORAGE_KEYS.INSTALL_DISMISSED);
    if (!val) return false;
    return Date.now() - parseInt(val, 10) < DISMISS_DURATION_MS;
  } catch {
    return false;
  }
}

export function setDismissed(): void {
  try {
    localStorage.setItem(STORAGE_KEYS.INSTALL_DISMISSED, Date.now().toString());
  } catch {
    // ignore storage errors
  }
}

// ─── iOS share icon (the real iOS square-with-upward-arrow icon) ─────────────

function IOSShareIcon({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <polyline points="8 7 12 3 16 7" />
      <line x1="12" y1="3" x2="12" y2="16" />
      <path d="M4 15v3a2 2 0 002 2h12a2 2 0 002-2v-3" />
    </svg>
  );
}

// ─── iOS instruction sheet ───────────────────────────────────────────────────

interface IOSSheetProps {
  /** "Entendi" — close sheet, no dismiss stored */
  onClose: () => void;
  /** "Agora não" — store 30-day dismiss and close */
  onDismiss: () => void;
}

export function IOSInstructionsSheet({ onClose, onDismiss }: IOSSheetProps) {
  const { t } = useTranslation();

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleKeyDown);
    document.body.style.overflow = 'hidden';
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.body.style.overflow = '';
    };
  }, [onClose]);

  return (
    // z-[60] to sit above the FAB container (z-50) and BottomTabBar (z-40)
    <div
      role="dialog"
      aria-modal="true"
      aria-label={t('pwa.iosSheetTitle')}
      className="fixed inset-0 z-[60] flex items-end justify-center"
    >
      {/* Backdrop */}
      <div
        className="absolute inset-0 bg-black/50"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Sheet */}
      <div className="relative z-10 w-full max-w-sm rounded-t-2xl bg-[var(--surface)] px-6 pb-8 pt-4 shadow-lg">
        {/* Handle bar */}
        <div className="mb-5 flex justify-center">
          <div className="h-1 w-10 rounded-full bg-[var(--border)]" />
        </div>

        {/* Header: icon + title */}
        <div className="mb-6 flex items-center gap-3">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src="/icons/icon-192.png"
            alt=""
            className="h-12 w-12 rounded-xl"
            aria-hidden="true"
          />
          <h2 className="text-base font-bold text-token-primary leading-snug">
            {t('pwa.iosSheetTitle')}
          </h2>
        </div>

        {/* Steps */}
        <ol className="mb-8 flex flex-col gap-5">
          <li className="flex items-start gap-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#268596] text-xs font-bold text-white">
              1
            </span>
            <span className="pt-0.5 text-sm text-token-secondary">
              {t('pwa.iosStep1Before')}{' '}
              <strong className="inline-flex items-center gap-1 font-semibold text-token-primary">
                <IOSShareIcon className="h-4 w-4 text-[#268596]" />
                {t('pwa.iosStep1Label')}
              </strong>
              {t('pwa.iosStep1After')}
            </span>
          </li>
          <li className="flex items-start gap-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#268596] text-xs font-bold text-white">
              2
            </span>
            <span className="pt-0.5 text-sm text-token-secondary">
              {t('pwa.iosStep2Before')}{' '}
              <strong className="font-semibold text-token-primary">
                &ldquo;{t('pwa.iosStep2Label')}&rdquo;
              </strong>
              {t('pwa.iosStep2After')}
            </span>
          </li>
          <li className="flex items-start gap-3">
            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#268596] text-xs font-bold text-white">
              3
            </span>
            <span className="pt-0.5 text-sm text-token-secondary">
              {t('pwa.iosStep3Before')}{' '}
              <strong className="font-semibold text-token-primary">
                &ldquo;{t('pwa.iosStep3Label')}&rdquo;
              </strong>
              {t('pwa.iosStep3After')}
            </span>
          </li>
        </ol>

        {/* Footer buttons */}
        <div className="flex flex-col items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="btn-brand w-full min-h-[48px] rounded-xl text-sm font-semibold text-white"
          >
            {t('pwa.iosConfirm')}
          </button>
          <button
            type="button"
            onClick={onDismiss}
            className="min-h-[44px] px-4 text-sm text-token-muted hover:text-token-secondary"
          >
            {t('pwa.iosDismiss')}
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── main component ──────────────────────────────────────────────────────────

type View = 'banner' | 'ios-sheet' | null;

interface InstallPromptProps {
  className?: string;
  onVisibilityChange?: (visible: boolean) => void;
}

export function InstallPrompt({ className, onVisibilityChange }: InstallPromptProps = {}) {
  const { t } = useTranslation();
  // Always start null to match SSR output and avoid hydration mismatch.
  // iOS and Android checks run inside useEffect (client-only).
  const [view, setView] = useState<View>(null);
  const [promptEvent, setPromptEvent] = useState<BeforeInstallPromptEvent | null>(null);

  useEffect(() => {
    // Never show if running as an installed app or already dismissed.
    if (isStandaloneMode() || isDismissed()) return;

    // iOS Safari has no install event — schedule banner after mount
    // (setTimeout defers the setState out of the effect body, satisfying
    // the react-hooks/set-state-in-effect rule without a hydration mismatch).
    if (isSafariIOSBrowser()) {
      const id = setTimeout(() => setView('banner'), 0);
      return () => clearTimeout(id);
    }

    // Android/Chrome: capture the beforeinstallprompt event.
    const handleBeforeInstall = (e: Event) => {
      e.preventDefault();
      setPromptEvent(e as BeforeInstallPromptEvent);
      setView('banner');
    };
    window.addEventListener('beforeinstallprompt', handleBeforeInstall);

    // Hide permanently once installed.
    const handleInstalled = () => setView(null);
    window.addEventListener('appinstalled', handleInstalled);

    return () => {
      window.removeEventListener('beforeinstallprompt', handleBeforeInstall);
      window.removeEventListener('appinstalled', handleInstalled);
    };
  }, []);

  const handleInstall = useCallback(async () => {
    if (promptEvent) {
      // Android: trigger the native install dialog.
      await promptEvent.prompt();
      const { outcome } = await promptEvent.userChoice;
      // The event is consumed regardless of outcome; hide the card.
      // On dismiss, record 30-day cooldown so the banner stays away.
      if (outcome === 'dismissed') setDismissed();
      setView(null);
    } else if (isSafariIOSBrowser()) {
      // iOS: open the step-by-step instruction sheet.
      setView('ios-sheet');
    }
  }, [promptEvent]);

  const handleDismiss = useCallback(() => {
    setDismissed();
    setView(null);
  }, []);

  useEffect(() => {
    onVisibilityChange?.(view !== null);
  }, [view, onVisibilityChange]);

  if (view === 'ios-sheet') {
    return (
      <IOSInstructionsSheet
        onClose={() => setView(null)}
        onDismiss={() => { setDismissed(); setView(null); }}
      />
    );
  }

  if (view !== 'banner') return null;

  return (
    <div
      role="complementary"
      aria-label={t('pwa.bannerTitle')}
      className={cn(
        'flex items-start gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-lg max-w-lg lg:hidden',
        className ?? 'mx-4 mb-4',
      )}
    >
      {/* Brand icon */}
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#268596]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/icons/icon-192.png"
          alt=""
          className="h-8 w-8 rounded-lg"
          aria-hidden="true"
        />
      </div>

      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-token-primary">{t('pwa.bannerTitle')}</p>
        <p className="mt-0.5 text-xs text-token-muted">{t('pwa.bannerBody')}</p>

        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={handleInstall}
            className="btn-brand min-h-[44px] rounded-lg px-4 py-2 text-xs font-semibold text-white"
          >
            {t('pwa.bannerInstall')}
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            className="min-h-[44px] rounded-lg px-3 py-2 text-xs font-medium text-token-muted hover:bg-[var(--surface-raised)]"
          >
            {t('pwa.bannerLater')}
          </button>
        </div>
      </div>

      <button
        type="button"
        onClick={handleDismiss}
        aria-label={t('pwa.bannerLater')}
        className="shrink-0 rounded-full p-1 text-token-muted hover:bg-[var(--surface-raised)] focus:outline-none focus:ring-2 focus:ring-[#268596]"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
