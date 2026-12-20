import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import { AuthProvider } from '../AuthProvider';
import type { AuthMessage } from '@/lib/auth/tab-sync';

// Capture the handler registered by onAuthMessage so tests can fire messages.
let registeredHandler: ((msg: AuthMessage) => void) | null = null;

const { mockRefreshSession, mockClearSession, mockSetLoading, mockLogout } = vi.hoisted(() => ({
  mockRefreshSession: vi.fn(),
  mockClearSession: vi.fn(),
  mockSetLoading: vi.fn(),
  mockLogout: vi.fn(),
}));

vi.mock('@/lib/api/refresh-session', () => ({ refreshSession: mockRefreshSession }));

vi.mock('@/lib/auth/tab-sync', () => ({
  onAuthMessage: vi.fn((handler: (msg: AuthMessage) => void) => {
    registeredHandler = handler;
    return () => { registeredHandler = null; };
  }),
}));

let mockUser: { id?: number; token?: string } | null = null;
let mockIsLoading = false;

vi.mock('@/store/auth.store', () => ({
  useAuthStore: {
    getState: () => ({
      user: mockUser,
      isLoading: mockIsLoading,
      logout: mockLogout,
      setLoading: mockSetLoading,
      clearSession: mockClearSession,
    }),
  },
}));

// Set window.location.pathname (and optionally search) in jsdom.
function setUrl(pathname: string, search = '') {
  Object.defineProperty(window, 'location', {
    value: { ...window.location, href: `http://localhost${pathname}${search}`, pathname, search },
    writable: true,
    configurable: true,
  });
}

// Shorthand for path-only navigation (no query string).
function setPathname(pathname: string) {
  setUrl(pathname, '');
}

describe('AuthProvider — cross-tab coordination', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    registeredHandler = null;
    mockUser = null;
    mockIsLoading = false;
    mockRefreshSession.mockResolvedValue('new-token');
    setPathname('/');
  });

  it('subscribes to onAuthMessage on mount', () => {
    render(<AuthProvider><div /></AuthProvider>);
    expect(registeredHandler).not.toBeNull();
  });

  it('unsubscribes from onAuthMessage on unmount', () => {
    const { unmount } = render(<AuthProvider><div /></AuthProvider>);
    expect(registeredHandler).not.toBeNull();
    unmount();
    expect(registeredHandler).toBeNull();
  });

  // ─────────────────────────────────────────────────────────────────────────
  // Logout message
  // ─────────────────────────────────────────────────────────────────────────

  describe('logout message', () => {
    it('calls clearSession and redirects with callbackUrl when on a protected route', () => {
      setPathname('/');
      render(<AuthProvider><div /></AuthProvider>);
      registeredHandler!({ type: 'logout', timestamp: Date.now() });
      expect(mockClearSession).toHaveBeenCalled();
      expect(window.location.href).toBe('/login?callbackUrl=%2F');
    });

    it('includes the current pathname in callbackUrl', () => {
      setPathname('/profile');
      render(<AuthProvider><div /></AuthProvider>);
      registeredHandler!({ type: 'logout', timestamp: Date.now() });
      expect(window.location.href).toBe('/login?callbackUrl=%2Fprofile');
    });

    it('does not redirect or clear session when already on /login', () => {
      setPathname('/login');
      render(<AuthProvider><div /></AuthProvider>);
      registeredHandler!({ type: 'logout', timestamp: Date.now() });
      expect(mockClearSession).not.toHaveBeenCalled();
      expect(window.location.href).not.toContain('%2Flogin');
    });

    it('does not redirect or clear session when already on /register', () => {
      setPathname('/register');
      render(<AuthProvider><div /></AuthProvider>);
      registeredHandler!({ type: 'logout', timestamp: Date.now() });
      expect(mockClearSession).not.toHaveBeenCalled();
    });

    it('does not clear session or redirect when on /agendar page', () => {
      setPathname('/agendar/my-salon');
      render(<AuthProvider><div /></AuthProvider>);
      registeredHandler!({ type: 'logout', timestamp: Date.now() });
      expect(mockClearSession).not.toHaveBeenCalled();
      expect(window.location.href).not.toContain('/login');
    });

    it('does not clear session or redirect on nested /agendar sub-paths', () => {
      setPathname('/agendar/my-salon/servico/5');
      render(<AuthProvider><div /></AuthProvider>);
      registeredHandler!({ type: 'logout', timestamp: Date.now() });
      expect(mockClearSession).not.toHaveBeenCalled();
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // Login message — same user
  // ─────────────────────────────────────────────────────────────────────────

  describe('login message — same user', () => {
    it('ignores the event when on a protected route (no disruption)', () => {
      mockUser = { id: 7, token: 'current-token' };
      setPathname('/profile');
      render(<AuthProvider><div /></AuthProvider>);
      registeredHandler!({ type: 'login', userId: '7', timestamp: Date.now() });
      expect(mockClearSession).not.toHaveBeenCalled();
      expect(mockRefreshSession).not.toHaveBeenCalled();
      // href unchanged — no redirect from a non-auth page
      expect(window.location.href).toBe('http://localhost/profile');
    });

    it('redirects to /dashboard when on /login (no callbackUrl)', () => {
      mockUser = { id: 7, token: 'current-token' };
      setPathname('/login');
      render(<AuthProvider><div /></AuthProvider>);
      registeredHandler!({ type: 'login', userId: '7', timestamp: Date.now() });
      expect(window.location.href).toBe('/dashboard');
    });

    it('redirects to callbackUrl when on /login?callbackUrl=/settings', () => {
      mockUser = { id: 7, token: 'current-token' };
      setUrl('/login', '?callbackUrl=/settings');
      render(<AuthProvider><div /></AuthProvider>);
      registeredHandler!({ type: 'login', userId: '7', timestamp: Date.now() });
      expect(window.location.href).toBe('/settings');
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // Login message — different user
  // ─────────────────────────────────────────────────────────────────────────

  describe('login message — different user', () => {
    it('calls clearSession and refreshSession', async () => {
      mockUser = { id: 3, token: 'old-token' };
      render(<AuthProvider><div /></AuthProvider>);
      registeredHandler!({ type: 'login', userId: '99', timestamp: Date.now() });
      expect(mockClearSession).toHaveBeenCalled();
      await vi.waitFor(() => {
        expect(mockRefreshSession).toHaveBeenCalled();
      });
    });

    it('acts when no current user (tab was logged out before)', async () => {
      mockUser = null;
      render(<AuthProvider><div /></AuthProvider>);
      registeredHandler!({ type: 'login', userId: '99', timestamp: Date.now() });
      expect(mockClearSession).toHaveBeenCalled();
      await vi.waitFor(() => {
        expect(mockRefreshSession).toHaveBeenCalled();
      });
    });

    it('skips the transition if the tab is already loading', () => {
      mockIsLoading = true;
      render(<AuthProvider><div /></AuthProvider>);
      registeredHandler!({ type: 'login', userId: '99', timestamp: Date.now() });
      expect(mockClearSession).not.toHaveBeenCalled();
      expect(mockRefreshSession).not.toHaveBeenCalled();
    });

    it('redirects to /dashboard after successful refresh when on /login (no callbackUrl)', async () => {
      setPathname('/login');
      mockUser = null;
      render(<AuthProvider><div /></AuthProvider>);
      registeredHandler!({ type: 'login', userId: '99', timestamp: Date.now() });
      await vi.waitFor(() => {
        expect(window.location.href).toBe('/dashboard');
      });
    });

    it('redirects to callbackUrl after successful refresh when on /login?callbackUrl=/profile', async () => {
      setUrl('/login', '?callbackUrl=/profile');
      mockUser = null;
      render(<AuthProvider><div /></AuthProvider>);
      registeredHandler!({ type: 'login', userId: '99', timestamp: Date.now() });
      await vi.waitFor(() => {
        expect(window.location.href).toBe('/profile');
      });
    });

    it('does not redirect after successful refresh when on a protected route', async () => {
      setPathname('/profile');
      mockUser = { id: 3, token: 'old-token' };
      render(<AuthProvider><div /></AuthProvider>);
      registeredHandler!({ type: 'login', userId: '99', timestamp: Date.now() });
      await vi.waitFor(() => {
        expect(mockRefreshSession).toHaveBeenCalled();
      });
      // href stays on /profile — no redirect from a non-auth page
      expect(window.location.href).toBe('http://localhost/profile');
    });

    it('rejects an external callbackUrl and falls back to /dashboard', async () => {
      setUrl('/login', '?callbackUrl=//evil.com/steal');
      mockUser = null;
      render(<AuthProvider><div /></AuthProvider>);
      registeredHandler!({ type: 'login', userId: '99', timestamp: Date.now() });
      await vi.waitFor(() => {
        expect(window.location.href).toBe('/dashboard');
      });
    });

    it('redirects to /login when refreshSession fails', async () => {
      mockUser = { id: 3, token: 'old-token' };
      mockRefreshSession.mockRejectedValue(new Error('refresh failed'));
      render(<AuthProvider><div /></AuthProvider>);
      registeredHandler!({ type: 'login', userId: '99', timestamp: Date.now() });
      await vi.waitFor(() => {
        expect(window.location.href).toBe('/login');
      });
    });
  });

  // ─────────────────────────────────────────────────────────────────────────
  // Refresh message
  // ─────────────────────────────────────────────────────────────────────────

  describe('refresh message', () => {
    it('does not trigger clearSession or refreshSession (handled inside tab-sync)', () => {
      render(<AuthProvider><div /></AuthProvider>);
      registeredHandler!({ type: 'refresh', timestamp: Date.now() });
      expect(mockClearSession).not.toHaveBeenCalled();
      expect(mockRefreshSession).not.toHaveBeenCalled();
    });
  });
});
