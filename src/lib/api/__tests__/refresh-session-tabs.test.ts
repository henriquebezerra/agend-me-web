import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import type { User } from '@/types';

const makeUser = (token = 'access-token'): User => ({
  id: 1,
  nome: 'Test',
  email: 'test@example.com',
  role: 'Admin',
  token,
});

// Navigator stub helpers — `navigator` in jsdom is not fully writable, so we
// redefine the whole property each time.
function stubNavigatorLocks(mockRequest: ReturnType<typeof vi.fn>) {
  Object.defineProperty(globalThis, 'navigator', {
    value: { locks: { request: mockRequest } },
    writable: true,
    configurable: true,
  });
}

function removeNavigatorLocks() {
  Object.defineProperty(globalThis, 'navigator', {
    value: {},
    writable: true,
    configurable: true,
  });
}

describe('refreshSession — Web Locks path', () => {
  let mockRequest: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.resetModules();
    // Immediate lock: callback is invoked synchronously (best-effort proxy for
    // an exclusive lock that grants immediately with no contention).
    mockRequest = vi.fn((name: string, cb: () => Promise<string>) => cb());
    stubNavigatorLocks(mockRequest);
  });

  afterEach(() => {
    removeNavigatorLocks();
  });

  it('acquires the named lock "agendme-refresh"', async () => {
    vi.doMock('axios', () => ({ default: { post: vi.fn().mockResolvedValue({ data: makeUser() }) } }));
    vi.doMock('@/store/auth.store', () => ({
      useAuthStore: { getState: () => ({ user: null, login: vi.fn() }) },
    }));
    vi.doMock('@/lib/auth/tab-sync', () => ({ broadcastAuth: vi.fn(), getLastRefreshAt: () => 0 }));

    const { refreshSession } = await import('../refresh-session');
    await refreshSession();

    expect(mockRequest).toHaveBeenCalledWith('agendme-refresh', expect.any(Function));
  });

  it('performs exactly one HTTP request inside the lock', async () => {
    const mockPost = vi.fn().mockResolvedValue({ data: makeUser('tok-123') });
    vi.doMock('axios', () => ({ default: { post: mockPost } }));
    vi.doMock('@/store/auth.store', () => ({
      useAuthStore: { getState: () => ({ user: null, login: vi.fn() }) },
    }));
    vi.doMock('@/lib/auth/tab-sync', () => ({ broadcastAuth: vi.fn(), getLastRefreshAt: () => 0 }));

    const { refreshSession } = await import('../refresh-session');
    const token = await refreshSession();

    expect(mockPost).toHaveBeenCalledTimes(1);
    expect(token).toBe('tok-123');
  });

  it('two concurrent calls on the same tab share one lock request (single-flight)', async () => {
    let resolvePost!: (v: { data: User }) => void;
    const postPromise = new Promise<{ data: User }>((res) => { resolvePost = res; });
    const mockPost = vi.fn().mockReturnValue(postPromise);
    const mockLogin = vi.fn();
    vi.doMock('axios', () => ({ default: { post: mockPost } }));
    vi.doMock('@/store/auth.store', () => ({
      useAuthStore: { getState: () => ({ user: null, login: mockLogin }) },
    }));
    vi.doMock('@/lib/auth/tab-sync', () => ({ broadcastAuth: vi.fn(), getLastRefreshAt: () => 0 }));

    const { refreshSession } = await import('../refresh-session');
    const p1 = refreshSession();
    const p2 = refreshSession();

    // Single-flight guard fires before the lock — only ONE lock request issued.
    expect(mockRequest).toHaveBeenCalledTimes(1);
    expect(mockPost).toHaveBeenCalledTimes(1);

    resolvePost({ data: makeUser('tok-shared') });
    const [t1, t2] = await Promise.all([p1, p2]);
    expect(t1).toBe('tok-shared');
    expect(t2).toBe('tok-shared');
    expect(mockLogin).toHaveBeenCalledTimes(1);
  });

  it('calls login() with the user returned by the API', async () => {
    const user = makeUser('tok-login');
    const mockLogin = vi.fn();
    vi.doMock('axios', () => ({ default: { post: vi.fn().mockResolvedValue({ data: user }) } }));
    vi.doMock('@/store/auth.store', () => ({
      useAuthStore: { getState: () => ({ user: null, login: mockLogin }) },
    }));
    vi.doMock('@/lib/auth/tab-sync', () => ({ broadcastAuth: vi.fn(), getLastRefreshAt: () => 0 }));

    const { refreshSession } = await import('../refresh-session');
    await refreshSession();

    expect(mockLogin).toHaveBeenCalledWith(user);
  });

  it('broadcasts a "refresh" event after a successful refresh', async () => {
    const mockBroadcast = vi.fn();
    vi.doMock('axios', () => ({ default: { post: vi.fn().mockResolvedValue({ data: makeUser() }) } }));
    vi.doMock('@/store/auth.store', () => ({
      useAuthStore: { getState: () => ({ user: null, login: vi.fn() }) },
    }));
    vi.doMock('@/lib/auth/tab-sync', () => ({ broadcastAuth: mockBroadcast, getLastRefreshAt: () => 0 }));

    const { refreshSession } = await import('../refresh-session');
    await refreshSession();

    expect(mockBroadcast).toHaveBeenCalledWith('refresh', expect.anything());
  });
});

describe('refreshSession — 401 safety retry (no Web Locks)', () => {
  beforeEach(() => {
    vi.resetModules();
    removeNavigatorLocks();
    // Provide the session hint cookie so hasSessionHintCookie() returns true.
    document.cookie = 'agendme_session=1; path=/';
  });

  afterEach(() => {
    document.cookie = 'agendme_session=; path=/; max-age=0';
  });

  it('retries once after 401 when another tab recently refreshed', async () => {
    const mockPost = vi.fn()
      .mockRejectedValueOnce({ response: { status: 401 } })
      .mockResolvedValueOnce({ data: makeUser('retry-tok') });
    vi.doMock('axios', () => ({ default: { post: mockPost } }));
    vi.doMock('@/store/auth.store', () => ({
      useAuthStore: { getState: () => ({ user: null, login: vi.fn() }) },
    }));
    // Simulate another tab refreshed 2 seconds ago (well within the 10 s window).
    vi.doMock('@/lib/auth/tab-sync', () => ({
      broadcastAuth: vi.fn(),
      getLastRefreshAt: () => Date.now() - 2_000,
    }));

    const { refreshSession } = await import('../refresh-session');
    const token = await refreshSession();

    expect(mockPost).toHaveBeenCalledTimes(2);
    expect(token).toBe('retry-tok');
  });

  it('does not retry when the cross-tab refresh timestamp is stale (> 10 s)', async () => {
    const error = { response: { status: 401 } };
    vi.doMock('axios', () => ({ default: { post: vi.fn().mockRejectedValue(error) } }));
    vi.doMock('@/store/auth.store', () => ({
      useAuthStore: { getState: () => ({ user: null, login: vi.fn() }) },
    }));
    vi.doMock('@/lib/auth/tab-sync', () => ({
      broadcastAuth: vi.fn(),
      getLastRefreshAt: () => Date.now() - 60_000, // 60 s ago
    }));

    const { refreshSession } = await import('../refresh-session');
    await expect(refreshSession()).rejects.toMatchObject({ response: { status: 401 } });
    // Confirm: no retry was attempted.
    const { default: axios } = await import('axios');
    expect(axios.post).toHaveBeenCalledTimes(1);
  });

  it('does not retry a non-401 error regardless of recent cross-tab refresh', async () => {
    const networkError = new Error('network error');
    vi.doMock('axios', () => ({ default: { post: vi.fn().mockRejectedValue(networkError) } }));
    vi.doMock('@/store/auth.store', () => ({
      useAuthStore: { getState: () => ({ user: null, login: vi.fn() }) },
    }));
    vi.doMock('@/lib/auth/tab-sync', () => ({
      broadcastAuth: vi.fn(),
      getLastRefreshAt: () => Date.now() - 1_000,
    }));

    const { refreshSession } = await import('../refresh-session');
    await expect(refreshSession()).rejects.toThrow('network error');
    const { default: axios } = await import('axios');
    expect(axios.post).toHaveBeenCalledTimes(1);
  });
});
