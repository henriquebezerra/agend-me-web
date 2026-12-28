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
  getIdsNeedingSync,
  updateMarkerLocales,
  writeMarker,
  clearMarker,
  registerEstablishments,
  normalizePushLocale,
} from '../push.service';

// ─── normalizePushLocale ──────────────────────────────────────────────────────

describe('normalizePushLocale', () => {
  it.each([
    ['pt', 'pt-BR'],
    ['pt-BR', 'pt-BR'],
    ['pt-PT', 'pt-BR'],
    ['PT_br', 'pt-BR'],
  ])('%s → pt-BR', (input, expected) => {
    expect(normalizePushLocale(input)).toBe(expected);
  });

  it.each([
    ['en', 'en-US'],
    ['en-US', 'en-US'],
    ['en-GB', 'en-US'],
    ['EN_us', 'en-US'],
  ])('%s → en-US', (input, expected) => {
    expect(normalizePushLocale(input)).toBe(expected);
  });

  it.each([['fr-FR'], ['es'], ['de'], ['zh-CN']])('%s → pt-BR (fallback)', (input) => {
    expect(normalizePushLocale(input)).toBe('pt-BR');
  });

  it.each([
    ['english', 'pt-BR'],
    ['entry', 'pt-BR'],
    ['portugues', 'pt-BR'],
    ['ptx', 'pt-BR'],
  ])('"%s" does not match prefix boundary → pt-BR (Issue 4)', (input, expected) => {
    expect(normalizePushLocale(input)).toBe(expected);
  });
});

// ─── getPushSupport ───────────────────────────────────────────────────────────

describe('getPushSupport', () => {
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
    expect(getPushSupport()).toBe('ios-needs-install');
  });

  it('returns unsupported when navigator.serviceWorker is falsy (jsdom default)', () => {
    vi.stubGlobal('PushManager', class FakePushManager {});
    expect(getPushSupport()).toBe('unsupported');
  });

  it('returns unsupported when PushManager is absent in window', () => {
    vi.stubGlobal('navigator', { serviceWorker: { ready: Promise.resolve(null) } });
    if ('PushManager' in window) return;
    expect(getPushSupport()).toBe('unsupported');
  });

  it('returns supported when all APIs are present on non-iOS', () => {
    vi.stubGlobal('navigator', { serviceWorker: { ready: Promise.resolve(null) } });
    vi.stubGlobal('PushManager', class FakePushManager {});
    if (!('Notification' in window)) vi.stubGlobal('Notification', { permission: 'default' });
    expect(getPushSupport()).toBe('supported');
  });
});

// ─── urlBase64ToUint8Array ────────────────────────────────────────────────────

describe('urlBase64ToUint8Array', () => {
  it('converts base64url string to Uint8Array', () => {
    const result = urlBase64ToUint8Array('aGVsbG8');
    expect(result).toBeInstanceOf(Uint8Array);
    expect(result[0]).toBe(0x68);
    expect(result[1]).toBe(0x65);
  });

  it('handles base64url with - and _ replacing + and /', () => {
    const result = urlBase64ToUint8Array('dGVzdC10ZXN0');
    expect(result).toBeInstanceOf(Uint8Array);
    expect(result.length).toBeGreaterThan(0);
  });

  it('handles strings requiring padding', () => {
    const result = urlBase64ToUint8Array('YQ');
    expect(result).toBeInstanceOf(Uint8Array);
    expect(result[0]).toBe(0x61);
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

// ─── Marker helpers (v2) ──────────────────────────────────────────────────────

describe('getIdsNeedingSync — corrupted v2 marker (Issue 3)', () => {
  beforeEach(() => localStorage.clear());

  it('treats v2 marker with missing localeByEstablishmentId as absent → all ids need sync', () => {
    localStorage.setItem('agendme_push_registered', JSON.stringify({
      version: 2,
      userId: 'u1',
      endpointHash: 'h1',
      // localeByEstablishmentId missing
    }));
    expect(getIdsNeedingSync('u1', 'h1', [1, 2], 'pt-BR')).toEqual([1, 2]);
  });

  it('treats v2 marker with invalid locale value as absent → all ids need sync', () => {
    localStorage.setItem('agendme_push_registered', JSON.stringify({
      version: 2,
      userId: 'u1',
      endpointHash: 'h1',
      localeByEstablishmentId: { '1': 'fr-FR' }, // invalid value
    }));
    expect(getIdsNeedingSync('u1', 'h1', [1, 2], 'pt-BR')).toEqual([1, 2]);
  });

  it('treats v2 marker with numeric locale value as absent → all ids need sync', () => {
    localStorage.setItem('agendme_push_registered', JSON.stringify({
      version: 2,
      userId: 'u1',
      endpointHash: 'h1',
      localeByEstablishmentId: { '1': 123 }, // wrong type
    }));
    expect(getIdsNeedingSync('u1', 'h1', [1, 2], 'pt-BR')).toEqual([1, 2]);
  });

  it('treats v2 marker with array localeByEstablishmentId as absent → all ids need sync', () => {
    localStorage.setItem('agendme_push_registered', JSON.stringify({
      version: 2,
      userId: 'u1',
      endpointHash: 'h1',
      localeByEstablishmentId: ['pt-BR'], // array instead of object
    }));
    expect(getIdsNeedingSync('u1', 'h1', [1, 2], 'pt-BR')).toEqual([1, 2]);
  });

  it('accepts v2 marker with empty localeByEstablishmentId as valid', () => {
    localStorage.setItem('agendme_push_registered', JSON.stringify({
      version: 2,
      userId: 'u1',
      endpointHash: 'h1',
      localeByEstablishmentId: {},
    }));
    expect(getIdsNeedingSync('u1', 'h1', [1], 'pt-BR')).toEqual([1]);
  });
});

describe('getIdsNeedingSync', () => {
  beforeEach(() => localStorage.clear());

  it('returns all ids when no marker exists', () => {
    expect(getIdsNeedingSync('u1', 'h1', [1, 2, 3], 'pt-BR')).toEqual([1, 2, 3]);
  });

  it('returns all ids when userId does not match', () => {
    writeMarker({ version: 2, userId: 'u1', endpointHash: 'h1', localeByEstablishmentId: { '1': 'pt-BR', '2': 'pt-BR' } });
    expect(getIdsNeedingSync('u2', 'h1', [1, 2], 'pt-BR')).toEqual([1, 2]);
  });

  it('returns all ids when endpointHash does not match', () => {
    writeMarker({ version: 2, userId: 'u1', endpointHash: 'h1', localeByEstablishmentId: { '1': 'pt-BR' } });
    expect(getIdsNeedingSync('u1', 'h2', [1, 2], 'pt-BR')).toEqual([1, 2]);
  });

  it('returns empty when all ids have correct locale', () => {
    writeMarker({ version: 2, userId: 'u1', endpointHash: 'h1', localeByEstablishmentId: { '1': 'en-US', '2': 'en-US' } });
    expect(getIdsNeedingSync('u1', 'h1', [1, 2], 'en-US')).toEqual([]);
  });

  it('returns only ids with wrong locale', () => {
    writeMarker({ version: 2, userId: 'u1', endpointHash: 'h1', localeByEstablishmentId: { '1': 'pt-BR', '2': 'en-US' } });
    expect(getIdsNeedingSync('u1', 'h1', [1, 2], 'en-US')).toEqual([1]);
  });

  it('returns ids absent from marker', () => {
    writeMarker({ version: 2, userId: 'u1', endpointHash: 'h1', localeByEstablishmentId: { '1': 'pt-BR' } });
    expect(getIdsNeedingSync('u1', 'h1', [1, 2, 3], 'pt-BR')).toEqual([2, 3]);
  });

  it('migrates v1 marker: treats all registeredIds as unknown locale → needs sync', () => {
    // v1 format: no version field
    localStorage.setItem('agendme_push_registered', JSON.stringify({
      userId: 'u1',
      endpointHash: 'h1',
      registeredIds: [1, 2],
    }));
    expect(getIdsNeedingSync('u1', 'h1', [1, 2, 3], 'pt-BR')).toEqual([1, 2, 3]);
  });
});

describe('updateMarkerLocales', () => {
  beforeEach(() => localStorage.clear());

  it('creates a new v2 marker when none exists', () => {
    updateMarkerLocales('u1', 'h1', { 1: 'pt-BR', 2: 'en-US' });
    expect(getIdsNeedingSync('u1', 'h1', [1, 2], 'pt-BR')).toEqual([2]);
    expect(getIdsNeedingSync('u1', 'h1', [1, 2], 'en-US')).toEqual([1]);
  });

  it('merges into existing marker without erasing other ids', () => {
    writeMarker({ version: 2, userId: 'u1', endpointHash: 'h1', localeByEstablishmentId: { '1': 'pt-BR' } });
    updateMarkerLocales('u1', 'h1', { 2: 'en-US' });
    expect(getIdsNeedingSync('u1', 'h1', [1, 2], 'pt-BR')).toEqual([2]);
    expect(getIdsNeedingSync('u1', 'h1', [1, 2], 'en-US')).toEqual([1]);
  });

  it('overwrites locale for an already-confirmed id', () => {
    writeMarker({ version: 2, userId: 'u1', endpointHash: 'h1', localeByEstablishmentId: { '1': 'pt-BR' } });
    updateMarkerLocales('u1', 'h1', { 1: 'en-US' });
    expect(getIdsNeedingSync('u1', 'h1', [1], 'en-US')).toEqual([]);
    expect(getIdsNeedingSync('u1', 'h1', [1], 'pt-BR')).toEqual([1]);
  });

  it('starts fresh when userId differs', () => {
    writeMarker({ version: 2, userId: 'u1', endpointHash: 'h1', localeByEstablishmentId: { '1': 'pt-BR' } });
    updateMarkerLocales('u2', 'h1', { 2: 'pt-BR' });
    // u1's id 1 should be gone — different user
    expect(getIdsNeedingSync('u2', 'h1', [1, 2], 'pt-BR')).toEqual([1]);
  });

  it('clearMarker removes the stored marker', () => {
    updateMarkerLocales('u1', 'h1', { 1: 'pt-BR' });
    clearMarker();
    expect(getIdsNeedingSync('u1', 'h1', [1], 'pt-BR')).toEqual([1]);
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

  it('sends locale in subscription payload', async () => {
    vi.mocked(fetch).mockResolvedValue(
      new Response(JSON.stringify({ id: '1', locale: 'en-US' }), { status: 201 }),
    );
    await registerEstablishments(sub, [1], 'en-US');
    const body = JSON.parse((vi.mocked(fetch).mock.calls[0][1] as RequestInit).body as string) as {
      subscription: { locale: string };
    };
    expect(body.subscription.locale).toBe('en-US');
  });

  it('confirms locale when response.locale matches sent locale', async () => {
    vi.mocked(fetch).mockResolvedValue(
      new Response(JSON.stringify({ id: '42', locale: 'en-US' }), { status: 201 }),
    );
    const result = await registerEstablishments(sub, [42], 'en-US');
    expect(result.registered).toEqual([42]);
    expect(result.confirmedLocale).toEqual({ 42: 'en-US' });
  });

  it('leaves locale unconfirmed when response has no locale field', async () => {
    vi.mocked(fetch).mockResolvedValue(
      new Response(JSON.stringify({ id: '1' }), { status: 201 }),
    );
    const result = await registerEstablishments(sub, [1], 'pt-BR');
    expect(result.registered).toEqual([1]);
    expect(result.confirmedLocale).toEqual({});
  });

  it('leaves locale unconfirmed when response.locale differs from sent locale', async () => {
    vi.mocked(fetch).mockResolvedValue(
      new Response(JSON.stringify({ id: '1', locale: 'pt-BR' }), { status: 201 }),
    );
    const result = await registerEstablishments(sub, [1], 'en-US');
    expect(result.registered).toEqual([1]);
    expect(result.confirmedLocale).toEqual({});
  });

  it('leaves locale unconfirmed when response body is empty', async () => {
    vi.mocked(fetch).mockResolvedValue(new Response(null, { status: 201 }));
    const result = await registerEstablishments(sub, [1], 'pt-BR');
    expect(result.registered).toEqual([1]);
    expect(result.confirmedLocale).toEqual({});
  });

  it('registers all establishments on 201 responses', async () => {
    vi.mocked(fetch).mockResolvedValue(
      new Response(JSON.stringify({ locale: 'pt-BR' }), { status: 201 }),
    );
    const result = await registerEstablishments(sub, [1, 2, 3], 'pt-BR');
    expect(result.registered).toEqual([1, 2, 3]);
    expect(result.failed).toEqual([]);
  });

  it('registers all on 200 (upsert)', async () => {
    vi.mocked(fetch).mockResolvedValue(
      new Response(JSON.stringify({ locale: 'pt-BR' }), { status: 200 }),
    );
    const result = await registerEstablishments(sub, [1, 2], 'pt-BR');
    expect(result.registered).toEqual([1, 2]);
    expect(result.failed).toEqual([]);
  });

  it('handles partial failure — partial successes write confirmedLocale, failed ids absent', async () => {
    let callCount = 0;
    vi.mocked(fetch).mockImplementation(() => {
      callCount++;
      if (callCount === 2) return Promise.resolve(new Response(null, { status: 502 }));
      return Promise.resolve(
        new Response(JSON.stringify({ locale: 'pt-BR' }), { status: 201 }),
      );
    });
    const result = await registerEstablishments(sub, [1, 2, 3], 'pt-BR');
    expect(result.registered).toEqual([1, 3]);
    expect(result.failed).toEqual([2]);
    expect(result.confirmedLocale).toEqual({ 1: 'pt-BR', 3: 'pt-BR' });
  });

  it('marks as failed when fetch throws (network error)', async () => {
    vi.mocked(fetch).mockRejectedValue(new Error('Network error'));
    const result = await registerEstablishments(sub, [1], 'pt-BR');
    expect(result.failed).toEqual([1]);
    expect(result.registered).toEqual([]);
    expect(result.confirmedLocale).toEqual({});
  });

  it('retries once on 401 and succeeds', async () => {
    let callCount = 0;
    vi.mocked(fetch).mockImplementation(() => {
      callCount++;
      const status = callCount === 1 ? 401 : 201;
      return Promise.resolve(
        new Response(JSON.stringify({ locale: 'pt-BR' }), { status }),
      );
    });
    const result = await registerEstablishments(sub, [1], 'pt-BR');
    expect(mockRefreshSession).toHaveBeenCalledTimes(1);
    expect(result.registered).toEqual([1]);
  });

  it('marks as failed when both attempt and retry return non-2xx', async () => {
    let callCount = 0;
    vi.mocked(fetch).mockImplementation(() => {
      callCount++;
      return Promise.resolve(new Response(null, { status: callCount === 1 ? 401 : 429 }));
    });
    const result = await registerEstablishments(sub, [1], 'pt-BR');
    expect(result.failed).toEqual([1]);
  });
});
