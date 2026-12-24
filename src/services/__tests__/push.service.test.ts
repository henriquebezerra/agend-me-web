import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';

// ─── Mocks (hoisted before imports) ──────────────────────────────────────────

const { mockGetState, mockIsIOSDevice, mockIsStandaloneMode, mockRefreshSession } = vi.hoisted(
  () => ({
    mockGetState: vi.fn(() => ({ user: { token: 'test-token', id: 1 } })),
    mockIsIOSDevice: vi.fn(() => false),
    mockIsStandaloneMode: vi.fn(() => false),
    mockRefreshSession: vi.fn().mockResolvedValue('new-token'),
  }),
);

vi.mock('@/store/auth.store', () => ({
  useAuthStore: { getState: mockGetState },
}));

vi.mock('@/lib/api/refresh-session', () => ({
  refreshSession: mockRefreshSession,
}));

vi.mock('@/components/pwa/InstallPrompt', () => ({
  isIOSDevice: mockIsIOSDevice,
  isStandaloneMode: mockIsStandaloneMode,
  isSafariIOSBrowser: () => false,
  isDismissed: () => false,
  setDismissed: () => {},
  IOSInstructionsSheet: () => null,
  InstallPrompt: () => null,
}));

vi.mock('@/constants', () => ({
  NOTIFICATIONS_BASE_URL: 'http://localhost:8083',
  STORAGE_KEYS: {
    PUSH_DISMISSED: 'agendme_push_dismissed',
    PUSH_REGISTERED: 'agendme_push_registered',
    AUTH_TOKEN: '@agend-me-web:token',
    SESSION_HINT: 'agendme_session',
    INSTALL_DISMISSED: 'agendme_install_dismissed',
    THEME: '@agend-me-web:theme',
    LANGUAGE: '@agend-me-web:language',
    BOOKING_CLIENT_INFO: 'agendme_cliente_info',
  },
}));

import {
  getPushSupport,
  urlBase64ToUint8Array,
  hashEndpoint,
  isPushDismissed,
  setPushDismissed,
  clearPushDismissed,
  getRegisteredIds,
  getMissingIds,
  writeMarker,
  clearMarker,
  registerEstablishments,
} from '../push.service';
import { refreshSession } from '@/lib/api/refresh-session';

// ─── getPushSupport ───────────────────────────────────────────────────────────

describe('getPushSupport', () => {
  // Each test manages its own stubs; afterEach cleans up all vi.stubGlobal calls.
  afterEach(() => {
    mockIsIOSDevice.mockReturnValue(false);
    mockIsStandaloneMode.mockReturnValue(false);
    vi.unstubAllGlobals();
  });

  it('returns ios-needs-install for iOS non-standalone', () => {
    mockIsIOSDevice.mockReturnValue(true);
    mockIsStandaloneMode.mockReturnValue(false);
    expect(getPushSupport()).toBe('ios-needs-install');
  });

  it('returns ios-needs-install for iOS non-standalone regardless of browser APIs', () => {
    mockIsIOSDevice.mockReturnValue(true);
    mockIsStandaloneMode.mockReturnValue(false);
    // iOS check fires before any browser API check
    expect(getPushSupport()).toBe('ios-needs-install');
  });

  it('returns unsupported when navigator.serviceWorker is falsy (jsdom default)', () => {
    // jsdom does not implement ServiceWorker — navigator.serviceWorker is undefined/null.
    // Stub PushManager so only the serviceWorker check is the failing condition.
    vi.stubGlobal('PushManager', class FakePushManager {});
    expect(getPushSupport()).toBe('unsupported');
  });

  it('returns unsupported when PushManager is absent in window', () => {
    // Provide a truthy serviceWorker so PushManager is the only missing API.
    vi.stubGlobal('navigator', { serviceWorker: { ready: Promise.resolve(null) } });
    // PushManager is intentionally NOT stubbed — jsdom does not have it natively.
    if ('PushManager' in window) {
      // If this environment has native PushManager, skip the assertion.
      return;
    }
    expect(getPushSupport()).toBe('unsupported');
  });

  it('returns supported when all APIs are present on non-iOS', () => {
    // Replace navigator so serviceWorker is truthy (jsdom returns undefined natively).
    vi.stubGlobal('navigator', { serviceWorker: { ready: Promise.resolve(null) } });
    vi.stubGlobal('PushManager', class FakePushManager {});
    if (!('Notification' in window)) vi.stubGlobal('Notification', { permission: 'default' });
    expect(getPushSupport()).toBe('supported');
  });
});

// ─── urlBase64ToUint8Array ────────────────────────────────────────────────────

describe('urlBase64ToUint8Array', () => {
  it('converts base64url string to Uint8Array', () => {
    // 'hello' → base64 'aGVsbG8=' → base64url 'aGVsbG8'
    const result = urlBase64ToUint8Array('aGVsbG8');
    expect(result).toBeInstanceOf(Uint8Array);
    expect(result[0]).toBe(0x68); // 'h'
    expect(result[1]).toBe(0x65); // 'e'
  });

  it('handles base64url with - and _ replacing + and /', () => {
    const result = urlBase64ToUint8Array('dGVzdC10ZXN0');
    expect(result).toBeInstanceOf(Uint8Array);
    expect(result.length).toBeGreaterThan(0);
  });

  it('handles strings requiring padding', () => {
    // Length 1 mod 4 → 3 padding chars
    const result = urlBase64ToUint8Array('YQ');
    expect(result).toBeInstanceOf(Uint8Array);
    expect(result[0]).toBe(0x61); // 'a'
  });
});

// ─── hashEndpoint ─────────────────────────────────────────────────────────────

describe('hashEndpoint', () => {
  it('returns a 64-char hex string (SHA-256)', async () => {
    const hash = await hashEndpoint('https://push.example.com/endpoint/abc');
    expect(hash).toMatch(/^[0-9a-f]{64}$/);
  });

  it('returns different hashes for different endpoints', async () => {
    const h1 = await hashEndpoint('https://a.example.com/1');
    const h2 = await hashEndpoint('https://b.example.com/2');
    expect(h1).not.toBe(h2);
  });

  it('returns the same hash for the same endpoint (deterministic)', async () => {
    const ep = 'https://example.com/stable';
    expect(await hashEndpoint(ep)).toBe(await hashEndpoint(ep));
  });
});

// ─── isPushDismissed / setPushDismissed / clearPushDismissed ──────────────────

describe('dismiss helpers', () => {
  beforeEach(() => localStorage.clear());

  it('returns false when nothing is stored', () => {
    expect(isPushDismissed()).toBe(false);
  });

  it('returns true right after setPushDismissed', () => {
    setPushDismissed();
    expect(isPushDismissed()).toBe(true);
  });

  it('returns false when stored timestamp is older than 30 days', () => {
    const thirtyOneDaysAgo = Date.now() - 31 * 24 * 60 * 60 * 1000;
    localStorage.setItem('agendme_push_dismissed', thirtyOneDaysAgo.toString());
    expect(isPushDismissed()).toBe(false);
  });

  it('returns true when stored timestamp is within 30 days', () => {
    const twentyNineDaysAgo = Date.now() - 29 * 24 * 60 * 60 * 1000;
    localStorage.setItem('agendme_push_dismissed', twentyNineDaysAgo.toString());
    expect(isPushDismissed()).toBe(true);
  });

  it('clearPushDismissed removes the dismiss flag', () => {
    setPushDismissed();
    clearPushDismissed();
    expect(isPushDismissed()).toBe(false);
  });

  it('setPushDismissed silently ignores localStorage errors', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota exceeded');
    });
    expect(() => setPushDismissed()).not.toThrow();
    vi.restoreAllMocks();
  });

  it('isPushDismissed returns false when localStorage throws', () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('storage unavailable');
    });
    expect(isPushDismissed()).toBe(false);
    vi.restoreAllMocks();
  });
});

// ─── Marker helpers ───────────────────────────────────────────────────────────

describe('marker helpers', () => {
  beforeEach(() => localStorage.clear());

  it('getRegisteredIds returns empty array when no marker', () => {
    expect(getRegisteredIds('user-1', 'hash-abc')).toEqual([]);
  });

  it('getRegisteredIds returns empty when userId does not match', () => {
    writeMarker({ userId: 'user-1', endpointHash: 'hash-abc', registeredIds: [1, 2] });
    expect(getRegisteredIds('user-2', 'hash-abc')).toEqual([]);
  });

  it('getRegisteredIds returns empty when endpointHash does not match', () => {
    writeMarker({ userId: 'user-1', endpointHash: 'hash-abc', registeredIds: [1, 2] });
    expect(getRegisteredIds('user-1', 'hash-xyz')).toEqual([]);
  });

  it('getRegisteredIds returns ids when marker matches', () => {
    writeMarker({ userId: 'user-1', endpointHash: 'hash-abc', registeredIds: [1, 2, 3] });
    expect(getRegisteredIds('user-1', 'hash-abc')).toEqual([1, 2, 3]);
  });

  it('getMissingIds returns ids not yet in marker', () => {
    writeMarker({ userId: 'u1', endpointHash: 'h1', registeredIds: [1, 2] });
    expect(getMissingIds('u1', 'h1', [1, 2, 3, 4])).toEqual([3, 4]);
  });

  it('getMissingIds returns all ids when no marker exists', () => {
    expect(getMissingIds('u1', 'h1', [10, 20])).toEqual([10, 20]);
  });

  it('clearMarker removes the stored marker', () => {
    writeMarker({ userId: 'u1', endpointHash: 'h1', registeredIds: [1] });
    clearMarker();
    expect(getRegisteredIds('u1', 'h1')).toEqual([]);
  });
});

// ─── registerEstablishments ───────────────────────────────────────────────────

describe('registerEstablishments', () => {
  const sub = {
    endpoint: 'https://push.example.com/endpoint',
    keys: { p256dh: 'key', auth: 'auth' },
    userAgent: 'test-ua',
  };

  beforeEach(() => {
    vi.stubGlobal('fetch', vi.fn());
    mockGetState.mockReturnValue({ user: { token: 'test-token', id: 1 } });
    vi.clearAllMocks();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('registers all establishments on 201 responses', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 201 }));
    const result = await registerEstablishments(sub, [1, 2, 3]);
    expect(result.registered).toEqual([1, 2, 3]);
    expect(result.failed).toEqual([]);
  });

  it('registers all on 200 (upsert)', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 200 }));
    const result = await registerEstablishments(sub, [1, 2]);
    expect(result.registered).toEqual([1, 2]);
    expect(result.failed).toEqual([]);
  });

  it('handles partial failure — some succeed, some fail', async () => {
    let callCount = 0;
    vi.mocked(fetch).mockImplementation(() => {
      callCount++;
      return Promise.resolve(new Response(null, { status: callCount === 2 ? 502 : 201 }));
    });
    const result = await registerEstablishments(sub, [1, 2, 3]);
    expect(result.registered).toEqual([1, 3]);
    expect(result.failed).toEqual([2]);
  });

  it('marks as failed when fetch throws (network error)', async () => {
    vi.mocked(fetch).mockRejectedValue(new Error('Network error'));
    const result = await registerEstablishments(sub, [1]);
    expect(result.failed).toEqual([1]);
    expect(result.registered).toEqual([]);
  });

  it('retries once on 401 and succeeds', async () => {
    let callCount = 0;
    vi.mocked(fetch).mockImplementation(() => {
      callCount++;
      // First call → 401; retry → 201
      return Promise.resolve(new Response(null, { status: callCount === 1 ? 401 : 201 }));
    });
    const result = await registerEstablishments(sub, [1]);
    expect(mockRefreshSession).toHaveBeenCalledTimes(1);
    expect(result.registered).toEqual([1]);
  });

  it('marks as failed when both attempt and retry return non-2xx', async () => {
    // 401 → refreshSession → retry → 429
    let callCount = 0;
    vi.mocked(fetch).mockImplementation(() => {
      callCount++;
      return Promise.resolve(new Response(null, { status: callCount === 1 ? 401 : 429 }));
    });
    const result = await registerEstablishments(sub, [1]);
    expect(result.failed).toEqual([1]);
  });
});
