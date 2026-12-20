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

// Helpers to manipulate window.location in jsdom (read-only by default).
function setPathname(pathname: string) {
  Object.defineProperty(window, 'location', {
    value: { ...window.location, href: `http://localhost${pathname}`, pathname },
    writable: true,
    configurable: true,
  });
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

  describe('logout message', () => {
    it('calls clearSession and redirects to /login', () => {
      render(<AuthProvider><div /></AuthProvider>);
      registeredHandler!({ type: 'logout', timestamp: Date.now() });
      expect(mockClearSession).toHaveBeenCalled();
      expect(window.location.href).toBe('/login');
    });

    it('does not clear session or redirect when on /agendar page', () => {
      setPathname('/agendar/my-salon');
      render(<AuthProvider><div /></AuthProvider>);
      registeredHandler!({ type: 'logout', timestamp: Date.now() });
      expect(mockClearSession).not.toHaveBeenCalled();
      expect(window.location.href).not.toBe('/login');
    });

    it('does not clear session or redirect on nested /agendar sub-paths', () => {
      setPathname('/agendar/my-salon/servico/5');
      render(<AuthProvider><div /></AuthProvider>);
      registeredHandler!({ type: 'logout', timestamp: Date.now() });
      expect(mockClearSession).not.toHaveBeenCalled();
    });
  });

  describe('login message — same user', () => {
    it('ignores the event when the incoming userId matches the current user', () => {
      mockUser = { id: 7, token: 'current-token' };
      render(<AuthProvider><div /></AuthProvider>);
      registeredHandler!({ type: 'login', userId: '7', timestamp: Date.now() });
      expect(mockClearSession).not.toHaveBeenCalled();
      expect(mockRefreshSession).not.toHaveBeenCalled();
    });
  });

  describe('login message — different user', () => {
    it('calls clearSession and refreshSession when a different user logs in', async () => {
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

  describe('refresh message', () => {
    it('does not trigger clearSession or refreshSession (handled inside tab-sync)', () => {
      render(<AuthProvider><div /></AuthProvider>);
      registeredHandler!({ type: 'refresh', timestamp: Date.now() });
      expect(mockClearSession).not.toHaveBeenCalled();
      expect(mockRefreshSession).not.toHaveBeenCalled();
    });
  });
});
