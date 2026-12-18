import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { User } from '@/types';

const makeUser = (token = 'access-token'): User => ({
  id: 1,
  nome: 'Test',
  email: 'test@example.com',
  role: 'Admin',
  token,
});

describe('refreshSession — single-flight', () => {
  beforeEach(() => {
    vi.resetModules();
  });

  it('concurrent calls share exactly one HTTP request', async () => {
    let resolvePost!: (value: { data: User }) => void;
    const postPromise = new Promise<{ data: User }>(res => { resolvePost = res; });
    const mockPost = vi.fn().mockReturnValue(postPromise);
    const mockLogin = vi.fn();

    vi.doMock('axios', () => ({ default: { post: mockPost } }));
    vi.doMock('@/store/auth.store', () => ({
      useAuthStore: { getState: () => ({ login: mockLogin }) },
    }));

    const { refreshSession } = await import('../refresh-session');

    const p1 = refreshSession();
    const p2 = refreshSession();

    // Both calls share the same in-flight request
    expect(mockPost).toHaveBeenCalledTimes(1);

    resolvePost({ data: makeUser('tok-abc') });
    const [t1, t2] = await Promise.all([p1, p2]);

    expect(t1).toBe('tok-abc');
    expect(t2).toBe('tok-abc');
    // login() called once despite two callers
    expect(mockLogin).toHaveBeenCalledTimes(1);
  });

  it('after failure, next call starts a fresh request', async () => {
    const mockPost = vi.fn()
      .mockRejectedValueOnce(new Error('network error'))
      .mockResolvedValueOnce({ data: makeUser('tok-new') });
    const mockLogin = vi.fn();

    vi.doMock('axios', () => ({ default: { post: mockPost } }));
    vi.doMock('@/store/auth.store', () => ({
      useAuthStore: { getState: () => ({ login: mockLogin }) },
    }));

    const { refreshSession } = await import('../refresh-session');

    await expect(refreshSession()).rejects.toThrow('network error');

    // inFlightRefresh should be null now — a second call must trigger a new request
    const result = await refreshSession();
    expect(result).toBe('tok-new');
    expect(mockPost).toHaveBeenCalledTimes(2);
  });

  it('calls login() with the user data returned by the API', async () => {
    const user = makeUser('the-token');
    const mockPost = vi.fn().mockResolvedValue({ data: user });
    const mockLogin = vi.fn();

    vi.doMock('axios', () => ({ default: { post: mockPost } }));
    vi.doMock('@/store/auth.store', () => ({
      useAuthStore: { getState: () => ({ login: mockLogin }) },
    }));

    const { refreshSession } = await import('../refresh-session');
    const token = await refreshSession();

    expect(token).toBe('the-token');
    expect(mockLogin).toHaveBeenCalledWith(user);
  });
});
