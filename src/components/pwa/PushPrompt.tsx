'use client';

import { useState, useEffect, useCallback, useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Bell, BellOff, X } from 'lucide-react';
import { toast } from 'sonner';
import {
  getPushSupport,
  getExistingSubscription,
  subscribeDevice,
  registerEstablishments,
  unregisterDevice,
  isPushDismissed,
  setPushDismissed,
  clearPushDismissed,
  hashEndpoint,
  getMissingIds,
  getRegisteredIds,
  writeMarker,
  clearMarker,
} from '@/services/push.service';
import { IOSInstructionsSheet } from '@/components/pwa/InstallPrompt';
import type { Establishment } from '@/types/establishment';
import { useAuthStore } from '@/store/auth.store';

type PushState =
  | 'initializing'
  | 'unsupported'
  | 'ios-needs-install'
  | 'default'
  | 'activating'
  | 'granted'
  | 'denied';

interface PushPromptProps {
  establishments: Establishment[];
  installVisible: boolean;
}

export function PushPrompt({ establishments, installVisible }: PushPromptProps) {
  const { t } = useTranslation();
  const user = useAuthStore((s) => s.user);

  const [pushState, setPushState] = useState<PushState>(() => {
    if (typeof window === 'undefined') return 'initializing';
    const support = getPushSupport();
    if (support === 'unsupported') return 'unsupported';
    if (support === 'ios-needs-install') return 'ios-needs-install';
    const permission = typeof Notification !== 'undefined' ? Notification.permission : 'default';
    if (permission === 'denied') return 'denied';
    return 'initializing';
  });
  const [isLgScreen, setIsLgScreen] = useState(() =>
    typeof window !== 'undefined' && window.matchMedia('(min-width: 1024px)').matches,
  );
  const [iosSheetOpen, setIosSheetOpen] = useState(false);
  const currentSubscriptionRef = useRef<PushSubscription | null>(null);

  const silentlyRegisterMissing = useCallback(
    async (sub: PushSubscription, allIds: number[], userId: number) => {
      try {
        const json = sub.toJSON() as { endpoint: string; keys?: { p256dh?: string; auth?: string } };
        if (!json.keys?.p256dh || !json.keys?.auth) return;

        const hash = await hashEndpoint(json.endpoint);
        const missing = getMissingIds(String(userId), hash, allIds);
        if (missing.length === 0) return;

        const { registered } = await registerEstablishments(
          { endpoint: json.endpoint, keys: { p256dh: json.keys.p256dh, auth: json.keys.auth }, userAgent: navigator.userAgent },
          missing,
        );

        if (registered.length > 0) {
          const alreadyRegistered = getRegisteredIds(String(userId), hash);
          writeMarker({
            userId: String(userId),
            endpointHash: hash,
            registeredIds: [...alreadyRegistered, ...registered],
          });
        }
      } catch {
        // Silent failure — will retry on next Dashboard open
      }
    },
    [],
  );

  // Subscribe to large-screen breakpoint changes (lg = 1024px)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1024px)');
    const handler = (e: MediaQueryListEvent) => setIsLgScreen(e.matches);
    mq.addEventListener('change', handler);
    return () => mq.removeEventListener('change', handler);
  }, []);

  // Async init: resolve 'initializing' by checking for an existing subscription
  useEffect(() => {
    const support = getPushSupport();
    if (support !== 'supported') return;
    const permission = typeof Notification !== 'undefined' ? Notification.permission : 'default';
    if (permission === 'denied') return;

    getExistingSubscription().then((sub) => {
      currentSubscriptionRef.current = sub;
      if (permission === 'granted' && sub) {
        setPushState('granted');
        if (user && establishments.length > 0) {
          void silentlyRegisterMissing(sub, establishments.map((e) => e.id), user.id);
        }
      } else {
        setPushState('default');
      }
    });
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const handleActivate = useCallback(async () => {
    if (pushState === 'activating') return;
    setPushState('activating');

    try {
      const sub = await subscribeDevice();
      currentSubscriptionRef.current = await getExistingSubscription();

      const allIds = establishments.map((e) => e.id);
      const hash = await hashEndpoint(sub.endpoint);
      const idsToRegister = user ? getMissingIds(String(user.id), hash, allIds) : allIds;

      if (idsToRegister.length === 0) {
        clearPushDismissed();
        setPushState('granted');
        return;
      }

      const { registered, failed } = await registerEstablishments(sub, idsToRegister);

      if (user && registered.length > 0) {
        const alreadyRegistered = getRegisteredIds(String(user.id), hash);
        writeMarker({
          userId: String(user.id),
          endpointHash: hash,
          registeredIds: [...new Set([...alreadyRegistered, ...registered])],
        });
      }

      if (failed.length > 0) {
        toast.error(t('pushNotifications.errorRegister'));
        setPushState('default');
        return;
      }

      clearPushDismissed();
      setPushState('granted');
    } catch (err) {
      const message = err instanceof Error ? err.message : '';
      if (message === 'permission-denied') {
        setPushState('denied');
      } else {
        toast.error(t('pushNotifications.errorRegister'));
        setPushState('default');
      }
    }
  }, [pushState, establishments, user, t]);

  const handleDeactivate = useCallback(async () => {
    const sub = currentSubscriptionRef.current;
    if (!sub) return;

    const json = sub.toJSON() as { endpoint: string };
    try {
      await unregisterDevice(json.endpoint);
      // DELETE succeeded — now cancel the browser subscription
      try {
        await sub.unsubscribe();
      } catch {
        // If unsubscribe fails after DELETE success, treat as deactivated
      }
      currentSubscriptionRef.current = null;
      clearMarker();
      setPushState('default');
    } catch {
      toast.error(t('pushNotifications.errorDeactivate'));
      // Stay in granted — don't unsubscribe locally to avoid orphan registration in ms
    }
  }, [t]);

  const handleDismiss = useCallback(() => {
    setPushDismissed();
    setPushState('unsupported'); // effectively hide; 'unsupported' renders null
  }, []);

  // ─── Render guards ───────────────────────────────────────────────────────────

  if (pushState === 'initializing' || pushState === 'unsupported') return null;

  // On mobile: hide when InstallPrompt is visible (install-first rule)
  // On desktop (lg+): ignore installVisible — push always shows there
  if (installVisible && !isLgScreen) return null;

  if (
    (pushState === 'default' ||
      pushState === 'activating' ||
      pushState === 'ios-needs-install' ||
      pushState === 'denied') &&
    isPushDismissed()
  ) {
    return null;
  }

  // ─── State 2: Activated — status line (always visible, no dismiss) ────────────

  if (pushState === 'granted') {
    return (
      <div className="flex items-center gap-2 rounded-xl border border-[var(--border)] bg-[var(--surface-raised)] px-4 py-2.5">
        <span
          className="h-2 w-2 shrink-0 rounded-full bg-green-600 dark:bg-green-500"
          aria-hidden="true"
        />
        <span className="flex-1 text-xs font-medium text-slate-700 dark:text-slate-300">
          {t('pushNotifications.activatedLabel')}
        </span>
        <button
          type="button"
          onClick={handleDeactivate}
          className="ml-auto min-h-[32px] rounded px-2 text-xs font-semibold text-[#268596] hover:text-[#1f6377] focus:outline-none focus:ring-2 focus:ring-[#268596]"
        >
          {t('pushNotifications.deactivateButton')}
        </button>
      </div>
    );
  }

  // ─── iOS sheet (state 4 "Como instalar" action) ───────────────────────────────

  if (iosSheetOpen) {
    return (
      <IOSInstructionsSheet
        onClose={() => setIosSheetOpen(false)}
        onDismiss={() => {
          handleDismiss();
          setIosSheetOpen(false);
        }}
      />
    );
  }

  // ─── State 3: Denied ──────────────────────────────────────────────────────────

  if (pushState === 'denied') {
    return (
      <div
        role="complementary"
        aria-label={t('pushNotifications.deniedTitle')}
        className="flex items-start gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-lg max-w-lg"
      >
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-slate-400 dark:bg-slate-500">
          <BellOff className="h-5 w-5 text-white" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-token-primary">{t('pushNotifications.deniedTitle')}</p>
          <p className="mt-0.5 text-xs text-token-muted">{t('pushNotifications.deniedBody')}</p>
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={handleDismiss}
              className="min-h-[44px] rounded-lg px-3 py-2 text-xs font-medium text-token-muted hover:bg-[var(--surface-raised)]"
            >
              {t('pushNotifications.deniedConfirm')}
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label={t('pushNotifications.deniedConfirm')}
          className="shrink-0 rounded-full p-1 text-token-muted hover:bg-[var(--surface-raised)] focus:outline-none focus:ring-2 focus:ring-[#268596]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  // ─── State 4: iOS needs install ───────────────────────────────────────────────

  if (pushState === 'ios-needs-install') {
    return (
      <div
        role="complementary"
        aria-label={t('pushNotifications.iosTitle')}
        className="flex items-start gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-lg max-w-lg"
      >
        <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#268596]">
          <Bell className="h-5 w-5 text-white" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-semibold text-token-primary">{t('pushNotifications.iosTitle')}</p>
          <p className="mt-0.5 text-xs text-token-muted">{t('pushNotifications.iosBody')}</p>
          <div className="mt-3 flex items-center gap-2">
            <button
              type="button"
              onClick={() => setIosSheetOpen(true)}
              className="btn-brand min-h-[44px] rounded-lg px-4 py-2 text-xs font-semibold text-white"
            >
              {t('pushNotifications.iosInstallButton')}
            </button>
            <button
              type="button"
              onClick={handleDismiss}
              className="min-h-[44px] rounded-lg px-3 py-2 text-xs font-medium text-token-muted hover:bg-[var(--surface-raised)]"
            >
              {t('pushNotifications.iosLater')}
            </button>
          </div>
        </div>
        <button
          type="button"
          onClick={handleDismiss}
          aria-label={t('pushNotifications.iosLater')}
          className="shrink-0 rounded-full p-1 text-token-muted hover:bg-[var(--surface-raised)] focus:outline-none focus:ring-2 focus:ring-[#268596]"
        >
          <X className="h-4 w-4" />
        </button>
      </div>
    );
  }

  // ─── State 1: Default / activating ───────────────────────────────────────────

  return (
    <div
      role="complementary"
      aria-label={t('pushNotifications.activateTitle')}
      className="flex items-start gap-3 rounded-2xl border border-[var(--border)] bg-[var(--surface)] p-4 shadow-lg max-w-lg"
    >
      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#268596]">
        <Bell className="h-5 w-5 text-white" aria-hidden="true" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-sm font-semibold text-token-primary">{t('pushNotifications.activateTitle')}</p>
        <p className="mt-0.5 text-xs text-token-muted">{t('pushNotifications.activateBody')}</p>
        <div className="mt-3 flex items-center gap-2">
          <button
            type="button"
            onClick={handleActivate}
            disabled={pushState === 'activating'}
            className="cursor-pointer btn-brand min-h-[44px] rounded-lg px-4 py-2 text-xs font-semibold text-white disabled:opacity-60 disabled:cursor-not-allowed"
          >
            {t('pushNotifications.activateButton')}
          </button>
          <button
            type="button"
            onClick={handleDismiss}
            disabled={pushState === 'activating'}
            className="cursor-pointer min-h-[44px] rounded-lg px-3 py-2 text-xs font-medium text-token-muted hover:bg-[var(--surface-raised)] disabled:opacity-60"
          >
            {t('pushNotifications.activateLater')}
          </button>
        </div>
      </div>
      <button
        type="button"
        onClick={handleDismiss}
        disabled={pushState === 'activating'}
        aria-label={t('pushNotifications.activateLater')}
        className="shrink-0 rounded-full p-1 text-token-muted hover:bg-[var(--surface-raised)] focus:outline-none focus:ring-2 focus:ring-[#268596] disabled:opacity-60"
      >
        <X className="h-4 w-4" />
      </button>
    </div>
  );
}
