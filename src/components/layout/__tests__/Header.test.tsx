import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor } from '@testing-library/react';

// ─── Hoisted mocks ─────────────────────────────────────────────────────────────

const {
  mockLogout,
  mockPush,
  mockGetExistingSubscription,
  mockUnregisterDevice,
  mockClearMarker,
  mockAuthLogout,
} = vi.hoisted(() => ({
  mockLogout: vi.fn(),
  mockPush: vi.fn(),
  mockGetExistingSubscription: vi.fn(),
  mockUnregisterDevice: vi.fn(),
  mockClearMarker: vi.fn(),
  mockAuthLogout: vi.fn(),
}));

vi.mock('@/store/auth.store', () => ({
  useAuthStore: (selector: (s: { logout: typeof mockLogout }) => unknown) =>
    selector({ logout: mockLogout }),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: mockPush }),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'pt-BR' },
  }),
}));

vi.mock('@/services/auth.service', () => ({
  default: { logout: mockAuthLogout },
}));

vi.mock('@/services/push.service', () => ({
  getExistingSubscription: mockGetExistingSubscription,
  unregisterDevice: mockUnregisterDevice,
  clearMarker: mockClearMarker,
}));

vi.mock('@/components/layout/Drawer', () => ({
  Drawer: () => null,
}));

// Minimal Dialog that renders confirm/cancel buttons when open
vi.mock('@/components/ui', () => ({
  Dialog: ({
    open,
    onConfirm,
    confirmLabel,
    cancelLabel,
    onClose,
  }: {
    open: boolean;
    onConfirm: () => void;
    confirmLabel: string;
    cancelLabel: string;
    onClose: () => void;
  }) =>
    open ? (
      <div role="dialog">
        <button onClick={onConfirm}>{confirmLabel}</button>
        <button onClick={onClose}>{cancelLabel}</button>
      </div>
    ) : null,
}));

import { Header } from '../Header';

// ─── Setup ─────────────────────────────────────────────────────────────────────

beforeEach(() => {
  vi.clearAllMocks();
  mockAuthLogout.mockResolvedValue(undefined);
  mockGetExistingSubscription.mockResolvedValue(null);
  mockUnregisterDevice.mockResolvedValue(undefined);

  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: vi.fn().mockReturnValue({
      matches: false,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    }),
  });
});

// ─── Helpers ───────────────────────────────────────────────────────────────────

async function openLogoutDialog() {
  render(<Header />);
  fireEvent.click(screen.getByRole('button', { name: 'layout.logout' }));
  await waitFor(() => screen.getByRole('dialog'));
}

// ─── Tests ─────────────────────────────────────────────────────────────────────

describe('Header — logout push cleanup (Issue 5)', () => {
  it('calls DELETE /push before clearing session and token', async () => {
    const callOrder: string[] = [];

    const fakeSub = { toJSON: () => ({ endpoint: 'https://push.example.com/ep' }) };
    mockGetExistingSubscription.mockResolvedValue(fakeSub);
    mockUnregisterDevice.mockImplementation(async () => {
      callOrder.push('DELETE');
    });
    mockAuthLogout.mockImplementation(async () => {
      callOrder.push('logout');
    });
    mockLogout.mockImplementation(() => {
      callOrder.push('clearSession');
    });

    await openLogoutDialog();
    fireEvent.click(screen.getByText('layout.logoutDialogConfirm'));

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/login'));

    // DELETE must run before session is cleared and before authService.logout
    expect(callOrder.indexOf('DELETE')).toBeLessThan(callOrder.indexOf('clearSession'));
    expect(callOrder.indexOf('DELETE')).toBeLessThan(callOrder.indexOf('logout'));
  });

  it('navigates to /login even if unregisterDevice throws', async () => {
    const fakeSub = { toJSON: () => ({ endpoint: 'https://push.example.com/ep' }) };
    mockGetExistingSubscription.mockResolvedValue(fakeSub);
    mockUnregisterDevice.mockRejectedValue(new Error('Network error'));

    await openLogoutDialog();
    fireEvent.click(screen.getByText('layout.logoutDialogConfirm'));

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/login'));
    expect(mockClearMarker).toHaveBeenCalled();
    expect(mockLogout).toHaveBeenCalled();
  });

  it('navigates to /login when no push subscription exists', async () => {
    mockGetExistingSubscription.mockResolvedValue(null);

    await openLogoutDialog();
    fireEvent.click(screen.getByText('layout.logoutDialogConfirm'));

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/login'));
    expect(mockUnregisterDevice).not.toHaveBeenCalled();
    expect(mockClearMarker).toHaveBeenCalled();
  });

  it('navigates to /login even if authService.logout throws', async () => {
    mockAuthLogout.mockRejectedValue(new Error('Server error'));

    await openLogoutDialog();
    fireEvent.click(screen.getByText('layout.logoutDialogConfirm'));

    await waitFor(() => expect(mockPush).toHaveBeenCalledWith('/login'));
    expect(mockLogout).toHaveBeenCalled();
  });
});
