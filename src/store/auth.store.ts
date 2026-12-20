'use client';

import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { type User } from '@/types';
import { STORAGE_KEYS } from '@/constants';
import { broadcastAuth } from '@/lib/auth/tab-sync';

const setSessionHintCookie = () => {
  document.cookie = `${STORAGE_KEYS.SESSION_HINT}=1; path=/; SameSite=Lax`;
};

const clearSessionHintCookie = () => {
  document.cookie = `${STORAGE_KEYS.SESSION_HINT}=; path=/; max-age=0`;
};

interface AuthState {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;

  // Actions
  setUser: (user: User) => void;
  login: (user: User) => void;
  logout: () => void;
  /** Silent cleanup used when receiving a cross-tab broadcast — does NOT re-broadcast. */
  clearSession: () => void;
  setLoading: (isLoading: boolean) => void;
}

export const useAuthStore = create<AuthState>()(
  persist(
    (set, get) => ({
      user: null,
      isAuthenticated: false,
      isLoading: false,

      setUser: (user) => set({ user, isAuthenticated: true }),

      login: (user) => {
        setSessionHintCookie();
        set({ user, isAuthenticated: true, isLoading: false });
        broadcastAuth('login', user.id != null ? String(user.id) : undefined);
      },

      logout: () => {
        const wasAuthenticated = get().isAuthenticated;
        clearSessionHintCookie();
        set({ user: null, isAuthenticated: false });
        if (wasAuthenticated) broadcastAuth('logout');
      },

      clearSession: () => {
        clearSessionHintCookie();
        set({ user: null, isAuthenticated: false });
      },

      setLoading: (isLoading) => set({ isLoading }),
    }),
    {
      name: STORAGE_KEYS.AUTH_TOKEN,
      partialize: (state) => {
        if (!state.user) return { user: null, isAuthenticated: false };
        // Strip tokens — access token lives in memory only, refresh token is HttpOnly cookie
        const safeUser = Object.fromEntries(
          Object.entries(state.user).filter(([k]) => k !== 'token' && k !== 'refreshToken'),
        ) as User;
        return { user: safeUser, isAuthenticated: state.isAuthenticated };
      },
    },
  ),
);
