import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render } from '@testing-library/react';
import { AuthProvider } from '../AuthProvider';
import { STORAGE_KEYS } from '@/constants';

// vi.mock() is hoisted — variables must be initialized via vi.hoisted()
const { mockRefreshSession, mockLogout, mockSetLoading } = vi.hoisted(() => ({
  mockRefreshSession: vi.fn(),
  mockLogout: vi.fn(),
  mockSetLoading: vi.fn(),
}));

vi.mock('@/lib/api/refresh-session', () => ({
  refreshSession: mockRefreshSession,
}));

let mockUser: { token?: string } | null = null;

vi.mock('@/store/auth.store', () => ({
  useAuthStore: {
    getState: () => ({
      user: mockUser,
      logout: mockLogout,
      setLoading: mockSetLoading,
    }),
  },
}));

const setSessionHintCookie = () => {
  document.cookie = `${STORAGE_KEYS.SESSION_HINT}=1; path=/`;
};

const clearSessionHintCookie = () => {
  document.cookie = `${STORAGE_KEYS.SESSION_HINT}=; path=/; max-age=0`;
};

describe('AuthProvider', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    clearSessionHintCookie();
    mockUser = null;
  });

  it('calls refreshSession when session hint cookie is present and no in-memory token', async () => {
    setSessionHintCookie();
    mockRefreshSession.mockResolvedValue('new-token');

    render(<AuthProvider><div /></AuthProvider>);

    await vi.waitFor(() => {
      expect(mockRefreshSession).toHaveBeenCalledTimes(1);
    });
  });

  it('does not call refreshSession when session hint is absent', async () => {
    render(<AuthProvider><div /></AuthProvider>);

    await new Promise(resolve => setTimeout(resolve, 50));
    expect(mockRefreshSession).not.toHaveBeenCalled();
  });

  it('does not call refreshSession when user already has an in-memory token', async () => {
    setSessionHintCookie();
    mockUser = { token: 'already-in-memory' };

    render(<AuthProvider><div /></AuthProvider>);

    await new Promise(resolve => setTimeout(resolve, 50));
    expect(mockRefreshSession).not.toHaveBeenCalled();
  });

  it('calls logout if refreshSession fails', async () => {
    setSessionHintCookie();
    mockRefreshSession.mockRejectedValue(new Error('refresh failed'));

    render(<AuthProvider><div /></AuthProvider>);

    await vi.waitFor(() => {
      expect(mockLogout).toHaveBeenCalled();
    });
  });

  it('removes old localStorage entry that contains a token (migration)', async () => {
    const oldData = JSON.stringify({ state: { user: { id: 1, token: 'old-token' } } });
    localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, oldData);

    render(<AuthProvider><div /></AuthProvider>);

    await vi.waitFor(() => {
      expect(localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN)).toBeNull();
    });
  });

  it('removes old localStorage entry that contains a refreshToken (migration)', async () => {
    const oldData = JSON.stringify({ state: { user: { id: 1, refreshToken: 'old-refresh' } } });
    localStorage.setItem(STORAGE_KEYS.AUTH_TOKEN, oldData);

    render(<AuthProvider><div /></AuthProvider>);

    await vi.waitFor(() => {
      expect(localStorage.getItem(STORAGE_KEYS.AUTH_TOKEN)).toBeNull();
    });
  });

  it('renders children', () => {
    const { getByText } = render(<AuthProvider><span>child content</span></AuthProvider>);
    expect(getByText('child content')).toBeInTheDocument();
  });
});
