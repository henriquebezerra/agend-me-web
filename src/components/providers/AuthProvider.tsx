'use client';

import { useEffect } from 'react';
import { useAuthStore } from '@/store/auth.store';
import { STORAGE_KEYS, ROUTES } from '@/constants';
import { refreshSession } from '@/lib/api/refresh-session';
import { onAuthMessage, type AuthMessage } from '@/lib/auth/tab-sync';
import { getSafeRedirect } from '@/lib/auth/redirect';

function hasSessionHint(): boolean {
  if (typeof document === 'undefined') return false;
  return document.cookie.split(';').some((c) => c.trim().startsWith(`${STORAGE_KEYS.SESSION_HINT}=1`));
}

const AUTH_PAGES: string[] = [ROUTES.LOGIN, ROUTES.REGISTER];

function isOnAuthPage(): boolean {
  return typeof window !== 'undefined' && AUTH_PAGES.includes(window.location.pathname);
}

function getPostLoginDestination(): string {
  if (typeof window === 'undefined') return ROUTES.DASHBOARD;
  const callbackUrl = new URLSearchParams(window.location.search).get('callbackUrl');
  return getSafeRedirect(callbackUrl);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  // Bootstrap: restore in-memory token on page load.
  useEffect(() => {
    // Migration: if old storage has a token, remove it (force re-login once)
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);
      if (raw) {
        const parsed = JSON.parse(raw);
        const state = parsed?.state ?? parsed;
        if (state?.user?.token || state?.user?.refreshToken) {
          localStorage.removeItem(STORAGE_KEYS.AUTH_TOKEN);
        }
      }
    } catch {}
    // Clear old access-token cookie (replaced by session hint)
    document.cookie = `${STORAGE_KEYS.AUTH_TOKEN}=; path=/; max-age=0`;

    // Restore in-memory access token from refresh cookie if session hint is present.
    // refreshSession() is single-flight: if the Axios interceptor already started a
    // refresh, this call returns the same promise instead of firing a second request.
    const store = useAuthStore.getState();
    if (!store.user?.token && hasSessionHint()) {
      store.setLoading(true);
      refreshSession()
        .catch((err: unknown) => {
          const status =
            typeof err === 'object' &&
            err !== null &&
            'response' in err
              ? (err as { response?: { status?: number } }).response?.status
              : undefined;
          // Only clear the session on explicit auth rejection (401/403).
          // Network failures keep the hint so the user can recover when connectivity returns.
          if (status === 401 || status === 403) {
            useAuthStore.getState().logout();
          }
        })
        .finally(() => useAuthStore.getState().setLoading(false));
    }
  }, []);

  // Cross-tab auth coordination: react to login/logout events from other tabs.
  useEffect(() => {
    const unsubscribe = onAuthMessage((msg: AuthMessage) => {
      const store = useAuthStore.getState();

      if (msg.type === 'logout') {
        const pathname = typeof window !== 'undefined' ? window.location.pathname : '/';
        // Public booking pages don't require auth — no need to redirect.
        if (pathname.startsWith('/agendar')) return;
        // Already on an auth page — nothing to disrupt.
        if (AUTH_PAGES.includes(pathname)) return;
        // Protected route: clear session and redirect, preserving the current
        // pathname as callbackUrl so the user returns here after re-login.
        store.clearSession();
        if (typeof window !== 'undefined') {
          window.location.href = `${ROUTES.LOGIN}?callbackUrl=${encodeURIComponent(pathname)}`;
        }
        return;
      }

      if (msg.type === 'login') {
        const currentId = store.user?.id != null ? String(store.user.id) : '';
        const incomingId = msg.userId ?? '';
        // Same user logged in again on another tab.
        if (currentId !== '' && currentId === incomingId) {
          // If the tab is stuck on an auth page, navigate away so the sign-in
          // form isn't displayed while a valid session already exists.
          if (isOnAuthPage() && typeof window !== 'undefined') {
            window.location.href = getPostLoginDestination();
          }
          return;
        }
        // If this tab is already handling an auth transition, don't double-trigger.
        if (store.isLoading) return;
        // Different user (or no current user): silently drop the old session and
        // restore the new one via the fresh HttpOnly refresh cookie.
        store.setLoading(true);
        store.clearSession();
        refreshSession()
          .then(() => {
            // Session restored: navigate away from auth pages to avoid leaving
            // the user at the sign-in form while already authenticated.
            if (isOnAuthPage() && typeof window !== 'undefined') {
              window.location.href = getPostLoginDestination();
            }
          })
          .catch(() => {
            if (typeof window !== 'undefined') window.location.href = ROUTES.LOGIN;
          })
          .finally(() => useAuthStore.getState().setLoading(false));
      }

      // 'refresh' messages update the lastRefreshAt timestamp inside tab-sync directly.
      // AuthProvider does not need to act on them.
    });

    return unsubscribe;
  }, []);

  return <>{children}</>;
}
