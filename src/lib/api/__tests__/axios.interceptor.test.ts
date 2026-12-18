import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import MockAdapter from 'axios-mock-adapter';

// vi.mock() is hoisted — variables must be initialized via vi.hoisted()
const { mockRefreshSession, mockLogout, mockGetState } = vi.hoisted(() => ({
  mockRefreshSession: vi.fn(),
  mockLogout: vi.fn(),
  mockGetState: vi.fn(() => ({ user: { token: 'initial-token' }, logout: vi.fn() })),
}));

vi.mock('@/localization/localization-manager', () => ({
  localization: { languageTag: 'pt-BR' },
}));

vi.mock('@/lib/api/refresh-session', () => ({
  refreshSession: mockRefreshSession,
}));

vi.mock('@/store/auth.store', () => ({
  useAuthStore: { getState: mockGetState },
}));

import api from '../axios';

describe('axios response interceptor', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(api);
    vi.clearAllMocks();
    Object.assign(window.location, { pathname: '/dashboard', href: 'http://localhost/dashboard' });
    mockGetState.mockReturnValue({ user: { token: 'initial-token' }, logout: mockLogout });
  });

  afterEach(() => {
    mock.restore();
  });

  describe('401 handling', () => {
    it('retries the original request once after a successful refresh', async () => {
      mockRefreshSession.mockResolvedValue('new-token');
      mock.onGet('/protected').replyOnce(401).onGet('/protected').reply(200, { ok: true });

      const result = await api.get('/protected');
      expect(result.data).toEqual({ ok: true });
      expect(mockRefreshSession).toHaveBeenCalledTimes(1);
    });

    it('calls logout and rejects if refresh fails', async () => {
      mockRefreshSession.mockRejectedValue(new Error('refresh failed'));
      mock.onGet('/protected').reply(401);

      await expect(api.get('/protected')).rejects.toThrow();
      expect(mockLogout).toHaveBeenCalled();
    });

    it('calls logout and does not loop if the retried request also returns 401', async () => {
      mockRefreshSession.mockResolvedValue('new-token');
      mock.onGet('/protected').reply(401);

      await expect(api.get('/protected')).rejects.toThrow();
      expect(mockRefreshSession).toHaveBeenCalledTimes(1);
      expect(mockLogout).toHaveBeenCalled();
    });

    it('does not trigger refresh for 401 on /auth/login', async () => {
      mock.onPost('/auth/login').reply(401, { message: 'Invalid credentials' });

      await expect(api.post('/auth/login', {})).rejects.toThrow();
      expect(mockRefreshSession).not.toHaveBeenCalled();
    });

    it('does not trigger refresh for 401 on /auth/refresh', async () => {
      mock.onPost('/auth/refresh').reply(401, { message: 'Token expired' });

      await expect(api.post('/auth/refresh', {})).rejects.toThrow();
      expect(mockRefreshSession).not.toHaveBeenCalled();
    });

    it('skips refresh if in-memory token already rotated since the failed request', async () => {
      // The request interceptor reads 'initial-token' and sets Authorization header with it.
      // By the time the 401 arrives, another concurrent refresh has already rotated the in-memory
      // token to 'rotated-token'. The interceptor detects this and retries directly — no refresh.
      mockGetState.mockReturnValueOnce({ user: { token: 'initial-token' }, logout: mockLogout });
      mockGetState.mockReturnValue({ user: { token: 'rotated-token' }, logout: mockLogout });

      mock.onGet('/protected').replyOnce(401).onGet('/protected').reply(200, { ok: true });

      const result = await api.get('/protected');
      expect(result.data).toEqual({ ok: true });
      expect(mockRefreshSession).not.toHaveBeenCalled();
    });
  });

  describe('429 handling', () => {
    it('appends wait time in minutes to the error message', async () => {
      mock.onGet('/rate-limited').reply(429, { message: 'Muitas tentativas' }, { 'retry-after': '65' });

      await expect(api.get('/rate-limited')).rejects.toThrow('Aguarde 2 minutos');
    });

    it('appends "1 minuto" for retry-after <= 60 seconds', async () => {
      mock.onGet('/rate-limited').reply(429, { message: 'Muitas tentativas' }, { 'retry-after': '60' });

      await expect(api.get('/rate-limited')).rejects.toThrow('Aguarde 1 minuto');
    });

    it('returns base error message when retry-after header is absent', async () => {
      mock.onGet('/rate-limited').reply(429, { message: 'Muitas tentativas' });

      const error = await api.get('/rate-limited').catch(e => e);
      expect(error.message).toContain('Muitas tentativas');
      expect(error.message).not.toContain('Aguarde');
    });
  });
});
