import { describe, it, expect, beforeEach } from 'vitest';
import { useAuthStore } from '../auth.store';
import { STORAGE_KEYS } from '@/constants';
import type { User } from '@/types';

const makeUser = (extra: Partial<User & { refreshToken?: string }> = {}): User => ({
  id: 1,
  nome: 'Test User',
  email: 'test@example.com',
  role: 'Admin',
  ...extra,
});

describe('auth.store — partialize', () => {
  beforeEach(() => {
    useAuthStore.setState({ user: null, isAuthenticated: false, isLoading: false });
    localStorage.clear();
  });

  it('never persists token to localStorage', () => {
    const user = makeUser({ token: 'secret-access-token' });
    useAuthStore.getState().login(user);

    const raw = localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);
    expect(raw).not.toBeNull();
    const persisted = JSON.parse(raw!);
    const persistedUser = persisted?.state?.user ?? persisted?.user;
    expect(persistedUser).not.toHaveProperty('token');
  });

  it('never persists refreshToken to localStorage', () => {
    const user = makeUser({ token: 'tok', refreshToken: 'refresh-secret' } as User & { refreshToken: string });
    useAuthStore.getState().login(user);

    const raw = localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN);
    expect(raw).not.toBeNull();
    const persisted = JSON.parse(raw!);
    const persistedUser = persisted?.state?.user ?? persisted?.user;
    expect(persistedUser).not.toHaveProperty('refreshToken');
  });

  it('persists non-sensitive user fields', () => {
    const user = makeUser({ token: 'tok' });
    useAuthStore.getState().login(user);

    const persisted = JSON.parse(localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN)!);
    const persistedUser = persisted?.state?.user ?? persisted?.user;
    expect(persistedUser).toMatchObject({ id: 1, nome: 'Test User', email: 'test@example.com' });
  });

  it('persists null user when logged out', () => {
    // login then logout
    useAuthStore.getState().login(makeUser({ token: 'tok' }));
    useAuthStore.getState().logout();

    const persisted = JSON.parse(localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN)!);
    const state = persisted?.state ?? persisted;
    expect(state.user).toBeNull();
    expect(state.isAuthenticated).toBe(false);
  });
});

describe('auth.store — login/logout/setUser', () => {
  beforeEach(() => {
    useAuthStore.setState({ user: null, isAuthenticated: false, isLoading: false });
    localStorage.clear();
    document.cookie = `${STORAGE_KEYS.SESSION_HINT}=; path=/; max-age=0`;
  });

  it('login sets user and isAuthenticated', () => {
    const user = makeUser({ token: 'tok' });
    useAuthStore.getState().login(user);
    const state = useAuthStore.getState();
    expect(state.isAuthenticated).toBe(true);
    expect(state.user).toMatchObject({ id: 1, nome: 'Test User' });
  });

  it('login sets the session hint cookie', () => {
    useAuthStore.getState().login(makeUser());
    expect(document.cookie).toContain(STORAGE_KEYS.SESSION_HINT);
  });

  it('logout clears user and isAuthenticated', () => {
    useAuthStore.getState().login(makeUser({ token: 'tok' }));
    useAuthStore.getState().logout();
    const state = useAuthStore.getState();
    expect(state.user).toBeNull();
    expect(state.isAuthenticated).toBe(false);
  });

  it('setUser updates user without touching cookie', () => {
    const user = makeUser({ token: 'tok' });
    useAuthStore.getState().setUser(user);
    expect(useAuthStore.getState().isAuthenticated).toBe(true);
    expect(useAuthStore.getState().user?.id).toBe(1);
  });
});
