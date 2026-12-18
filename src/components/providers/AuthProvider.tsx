'use client';

import { useEffect } from 'react';
import { useAuthStore } from '@/store/auth.store';
import { STORAGE_KEYS } from '@/constants';

function hasSessionHint(): boolean {
  if (typeof document === 'undefined') return false;
  return document.cookie.split(';').some(c => c.trim().startsWith(`${STORAGE_KEYS.SESSION_HINT}=1`));
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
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

    // Restore in-memory access token from refresh cookie if session hint is present
    const store = useAuthStore.getState();
    if (!store.user?.token && hasSessionHint()) {
      store.setLoading(true);
      import('@/lib/api/axios').then(({ default: api }) => {
        api
          .post('/auth/refresh', null, { headers: { 'X-Requested-With': 'XMLHttpRequest' } })
          .then(res => useAuthStore.getState().login(res.data))
          .catch(() => useAuthStore.getState().logout())
          .finally(() => useAuthStore.getState().setLoading(false));
      });
    }
  }, []);

  return <>{children}</>;
}
