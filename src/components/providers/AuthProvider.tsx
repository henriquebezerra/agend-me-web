'use client';

import { useEffect } from 'react';
import { useAuthStore } from '@/store/auth.store';
import { STORAGE_KEYS } from '@/constants';
import { refreshSession } from '@/lib/api/refresh-session';
import { onAuthMessage, type AuthMessage } from '@/lib/auth/tab-sync';

function hasSessionHint(): boolean {
  if (typeof document === 'undefined') return false;
  return document.cookie.split(';').some((c) => c.trim().startsWith(`${STORAGE_KEYS.SESSION_HINT}=1`));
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
        .catch(() => useAuthStore.getState().logout())
        .finally(() => useAuthStore.getState().setLoading(false));
    }
  }, []);

  // Cross-tab auth coordination: react to login/logout events from other tabs.
  useEffect(() => {
    const unsubscribe = onAuthMessage((msg: AuthMessage) => {
      const store = useAuthStore.getState();

      if (msg.type === 'logout') {
        // Public booking pages don't require auth — no need to redirect.
        if (typeof window !== 'undefined' && window.location.pathname.startsWith('/agendar')) return;
        store.clearSession();
        if (typeof window !== 'undefined') window.location.href = '/login';
        return;
      }

      if (msg.type === 'login') {
        const currentId = store.user?.id != null ? String(store.user.id) : '';
        const incomingId = msg.userId ?? '';
        // Same user logged in again on another tab — no disruption needed.
        if (currentId !== '' && currentId === incomingId) return;
        // If this tab is already handling an auth transition, don't double-trigger.
        if (store.isLoading) return;
        // Different user: silently drop the old session and restore the new one
        // using the fresh HttpOnly refresh cookie that the other tab just set.
        store.setLoading(true);
        store.clearSession();
        refreshSession()
          .catch(() => {
            if (typeof window !== 'undefined') window.location.href = '/login';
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
