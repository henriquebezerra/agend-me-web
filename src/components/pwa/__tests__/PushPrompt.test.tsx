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
  mockGetMissingIds,
  mockGetRegisteredIds,
  mockWriteMarker,
  mockIsPushDismissed,
  mockClearPushDismissed,
  mockToastError,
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
  mockGetMissingIds: vi.fn(),
  mockGetRegisteredIds: vi.fn().mockReturnValue([]),
  mockWriteMarker: vi.fn(),
  mockIsPushDismissed: vi.fn(() => false),
  mockClearPushDismissed: vi.fn(),
  mockToastError: vi.fn(),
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
  getMissingIds: mockGetMissingIds,
  getRegisteredIds: mockGetRegisteredIds,
  writeMarker: mockWriteMarker,
  clearMarker: vi.fn(),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'pt-BR' },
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
  mockGetRegisteredIds.mockReturnValue([]);

  // Stub matchMedia (not implemented in jsdom)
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
  // Wait for async init (getExistingSubscription) to resolve 'initializing' → 'default'
  await waitFor(() => screen.getByText('pushNotifications.activateButton'));
}

// ─── Tests ─────────────────────────────────────────────────────────────────────

describe('PushPrompt — partial activation failure', () => {
  it('partial failure: keeps activation card and does not show activated line', async () => {
    // First attempt: 2 succeed, 1 fails
    mockGetMissingIds.mockReturnValueOnce(allIds);
    mockRegisterEstablishments.mockResolvedValueOnce({ registered: [1, 3], failed: [2] });

    await renderAndWaitForCard();

    fireEvent.click(screen.getByRole('button', { name: 'pushNotifications.activateButton' }));

    await waitFor(() => {
      // Activation card must remain visible
      expect(screen.getByText('pushNotifications.activateTitle')).toBeInTheDocument();
      // Activated status line must NOT appear
      expect(screen.queryByText('pushNotifications.activatedLabel')).not.toBeInTheDocument();
    });

    // Error toast must have fired
    expect(mockToastError).toHaveBeenCalledWith('pushNotifications.errorRegister');
    // Partial successes written to marker
    expect(mockWriteMarker).toHaveBeenCalledWith(
      expect.objectContaining({ registeredIds: expect.arrayContaining([1, 3]) }),
    );
  });

  it('retry after partial failure: registers only missing ids and shows activated line', async () => {
    // First attempt: register all, 1 fails
    mockGetMissingIds
      .mockReturnValueOnce(allIds) // first activation
      .mockReturnValueOnce([2]);   // retry: only the failed id

    mockGetRegisteredIds
      .mockReturnValueOnce([])    // writeMarker after first attempt
      .mockReturnValueOnce([1, 3]); // writeMarker after retry

    mockRegisterEstablishments
      .mockResolvedValueOnce({ registered: [1, 3], failed: [2] })
      .mockResolvedValueOnce({ registered: [2], failed: [] });

    await renderAndWaitForCard();

    // First click → partial failure
    fireEvent.click(screen.getByRole('button', { name: 'pushNotifications.activateButton' }));

    await waitFor(() => {
      expect(screen.getByText('pushNotifications.activateTitle')).toBeInTheDocument();
    });

    // Second click → retry with missing ids only
    fireEvent.click(screen.getByRole('button', { name: 'pushNotifications.activateButton' }));

    await waitFor(() => {
      // Activated status line must now appear
      expect(screen.getByText('pushNotifications.activatedLabel')).toBeInTheDocument();
      // Activation card must be gone
      expect(screen.queryByText('pushNotifications.activateTitle')).not.toBeInTheDocument();
    });

    // Second call must register only the missing id [2]
    expect(mockRegisterEstablishments).toHaveBeenCalledTimes(2);
    expect(mockRegisterEstablishments).toHaveBeenNthCalledWith(
      2,
      expect.objectContaining({ endpoint: 'https://push.example.com/endpoint' }),
      [2],
    );
  });
});
