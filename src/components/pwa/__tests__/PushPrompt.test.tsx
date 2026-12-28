import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';
import type { Establishment } from '@/types/establishment';

// ─── Hoisted mocks ─────────────────────────────────────────────────────────────

const {
  mockGetPushSupport,
  mockGetExistingSubscription,
  mockSubscribeDevice,
  mockRegisterEstablishments,
  mockHashEndpoint,
  mockGetIdsNeedingSync,
  mockUpdateMarkerLocales,
  mockIsPushDismissed,
  mockClearPushDismissed,
  mockToastError,
  mockI18nOn,
  mockI18nOff,
} = vi.hoisted(() => ({
  mockGetPushSupport: vi.fn(() => 'supported' as const),
  mockGetExistingSubscription: vi.fn().mockResolvedValue(null),
  mockSubscribeDevice: vi.fn().mockResolvedValue({
    endpoint: 'https://push.example.com/endpoint',
    keys: { p256dh: 'key', auth: 'auth' },
    userAgent: 'test-ua',
  }),
  mockRegisterEstablishments: vi.fn(),
  mockHashEndpoint: vi.fn().mockResolvedValue('abc123hash'),
  mockGetIdsNeedingSync: vi.fn(),
  mockUpdateMarkerLocales: vi.fn(),
  mockIsPushDismissed: vi.fn(() => false),
  mockClearPushDismissed: vi.fn(),
  mockToastError: vi.fn(),
  mockI18nOn: vi.fn(),
  mockI18nOff: vi.fn(),
}));

vi.mock('@/services/push.service', () => ({
  getPushSupport: mockGetPushSupport,
  getExistingSubscription: mockGetExistingSubscription,
  subscribeDevice: mockSubscribeDevice,
  registerEstablishments: mockRegisterEstablishments,
  unregisterDevice: vi.fn(),
  isPushDismissed: mockIsPushDismissed,
  setPushDismissed: vi.fn(),
  clearPushDismissed: mockClearPushDismissed,
  hashEndpoint: mockHashEndpoint,
  getIdsNeedingSync: mockGetIdsNeedingSync,
  updateMarkerLocales: mockUpdateMarkerLocales,
  normalizePushLocale: vi.fn((tag: string) => (tag.startsWith('en') ? 'en-US' : 'pt-BR')),
  clearMarker: vi.fn(),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: {
      language: 'pt-BR',
      on: mockI18nOn,
      off: mockI18nOff,
    },
  }),
}));

vi.mock('@/store/auth.store', () => ({
  useAuthStore: (selector: (s: { user: { id: number; token: string } }) => unknown) =>
    selector({ user: { id: 1, token: 'test-token' } }),
}));

vi.mock('sonner', () => ({
  toast: { error: mockToastError, success: vi.fn() },
}));

vi.mock('@/components/pwa/InstallPrompt', () => ({
  IOSInstructionsSheet: () => null,
}));

// ─── Fixtures ──────────────────────────────────────────────────────────────────

const makeAddress = () => ({ rua: '', bairro: '', numero: 1, cidade: '', estado: '' });

const establishments: Establishment[] = [
  { id: 1, nome: 'Est 1', star: 0, endereco: makeAddress() },
  { id: 2, nome: 'Est 2', star: 0, endereco: makeAddress() },
  { id: 3, nome: 'Est 3', star: 0, endereco: makeAddress() },
];

const allIds = [1, 2, 3];

// ─── Setup ─────────────────────────────────────────────────────────────────────

beforeEach(() => {
  vi.clearAllMocks();
  mockGetPushSupport.mockReturnValue('supported');
  mockGetExistingSubscription.mockResolvedValue(null);
  mockIsPushDismissed.mockReturnValue(false);
  mockSubscribeDevice.mockResolvedValue({
    endpoint: 'https://push.example.com/endpoint',
    keys: { p256dh: 'key', auth: 'auth' },
    userAgent: 'test-ua',
  });
  mockHashEndpoint.mockResolvedValue('abc123hash');

  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  });
});

// ─── Helper to wait for the activation card ───────────────────────────────────

async function renderAndWaitForCard() {
  const { PushPrompt } = await import('@/components/pwa/PushPrompt');
  render(<PushPrompt establishments={establishments} installVisible={false} />);
  await waitFor(() => screen.getByText('pushNotifications.activateButton'));
}

// ─── Tests ─────────────────────────────────────────────────────────────────────

describe('PushPrompt — partial activation failure', () => {
  it('partial failure: keeps activation card and writes confirmed locales to marker', async () => {
    mockGetIdsNeedingSync.mockReturnValueOnce(allIds);
    mockRegisterEstablishments.mockResolvedValueOnce({
      registered: [1, 3],
      failed: [2],
      confirmedLocale: { 1: 'pt-BR', 3: 'pt-BR' },
    });

    await renderAndWaitForCard();
    fireEvent.click(screen.getByRole('button', { name: 'pushNotifications.activateButton' }));

    await waitFor(() => {
      expect(screen.getByText('pushNotifications.activateTitle')).toBeInTheDocument();
      expect(screen.queryByText('pushNotifications.activatedLabel')).not.toBeInTheDocument();
    });

    expect(mockToastError).toHaveBeenCalledWith('pushNotifications.errorRegister');
    expect(mockUpdateMarkerLocales).toHaveBeenCalledWith('1', 'abc123hash', { 1: 'pt-BR', 3: 'pt-BR' });
  });

  it('retry after partial failure: registers only ids needing sync and shows activated line', async () => {
    mockGetIdsNeedingSync
      .mockReturnValueOnce(allIds)
      .mockReturnValueOnce([2]);

    mockRegisterEstablishments
      .mockResolvedValueOnce({ registered: [1, 3], failed: [2], confirmedLocale: { 1: 'pt-BR', 3: 'pt-BR' } })
      .mockResolvedValueOnce({ registered: [2], failed: [], confirmedLocale: { 2: 'pt-BR' } });

    await renderAndWaitForCard();

    fireEvent.click(screen.getByRole('button', { name: 'pushNotifications.activateButton' }));
    await waitFor(() => {
      expect(screen.getByText('pushNotifications.activateTitle')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByRole('button', { name: 'pushNotifications.activateButton' }));
    await waitFor(() => {
      expect(screen.getByText('pushNotifications.activatedLabel')).toBeInTheDocument();
      expect(screen.queryByText('pushNotifications.activateTitle')).not.toBeInTheDocument();
    });

    expect(mockRegisterEstablishments).toHaveBeenCalledTimes(2);
    expect(mockRegisterEstablishments).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ endpoint: 'https://push.example.com/endpoint' }),
      [2],
      'pt-BR',
    );
  });
});

describe('PushPrompt — language change sync', () => {
  it('registers i18n.on(languageChanged) listener when state is granted', async () => {
    // Simulate already-granted: existing subscription + granted permission
    const fakeSub = {
      toJSON: () => ({ endpoint: 'https://push.example.com/ep', keys: { p256dh: 'k', auth: 'a' } }),
    };
    mockGetExistingSubscription.mockResolvedValue(fakeSub);
    mockGetIdsNeedingSync.mockReturnValue([]); // already synced

    Object.defineProperty(window, 'Notification', {
      writable: true,
      value: { permission: 'granted', requestPermission: vi.fn() },
    });

    const { PushPrompt } = await import('@/components/pwa/PushPrompt');
    render(<PushPrompt establishments={establishments} installVisible={false} />);

    await waitFor(() => screen.getByText('pushNotifications.activatedLabel'));

    expect(mockI18nOn).toHaveBeenCalledWith('languageChanged', expect.any(Function));
  });

  it('does not register language listener when state is not granted', async () => {
    mockGetExistingSubscription.mockResolvedValue(null);

    const { PushPrompt } = await import('@/components/pwa/PushPrompt');
    render(<PushPrompt establishments={establishments} installVisible={false} />);

    await waitFor(() => screen.getByText('pushNotifications.activateButton'));

    // languageChanged listener should not be registered for non-granted state
    expect(mockI18nOn).not.toHaveBeenCalledWith('languageChanged', expect.any(Function));
  });
});
