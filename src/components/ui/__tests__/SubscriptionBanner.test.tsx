import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import type { User } from '@/types';

// ── hoisted mocks ──────────────────────────────────────────────────────────────

const { mockGetUser, waRef } = vi.hoisted(() => ({
  mockGetUser: vi.fn<() => User | null>(),
  waRef: { value: '' as string },
}));

vi.mock('@/store/auth.store', () => ({
  useAuthStore: (selector: (s: { user: User | null }) => unknown) =>
    selector({ user: mockGetUser() }),
}));

vi.mock('@/constants', () => ({
  get SUPORTE_WHATSAPP() { return waRef.value; },
  SUBSCRIPTION_MONTHLY_PRICE: 12.9,
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, opts?: Record<string, unknown>) =>
      opts ? `${key}:${JSON.stringify(opts)}` : key,
    i18n: { language: 'pt-BR' },
  }),
}));

import { SubscriptionBanner } from '../SubscriptionBanner';

function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: 1,
    nome: 'Zé Barbeiro',
    email: 'ze@exemplo.com',
    role: 'Usuario',
    statusAssinatura: 'TRIAL',
    vencimentoAssinatura: '2027-01-28',
    ...overrides,
  };
}

function todayPlus(days: number): string {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return d.toISOString().slice(0, 10);
}

describe('SubscriptionBanner', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    waRef.value = '';
  });

  it('renders nothing when no user', () => {
    mockGetUser.mockReturnValue(null);
    const { container } = render(<SubscriptionBanner />);
    expect(container.firstChild).toBeNull();
  });

  it('renders nothing for TRIAL with 10 days remaining', () => {
    mockGetUser.mockReturnValue(makeUser({ statusAssinatura: 'TRIAL', vencimentoAssinatura: todayPlus(10) }));
    const { container } = render(<SubscriptionBanner />);
    expect(container.firstChild).toBeNull();
  });

  it('renders yellow banner for TRIAL with 3 days remaining', () => {
    mockGetUser.mockReturnValue(makeUser({ statusAssinatura: 'TRIAL', vencimentoAssinatura: todayPlus(3) }));
    render(<SubscriptionBanner />);
    expect(screen.getByText(/subscriptionBanner\.trialEndsInDays/)).toBeInTheDocument();
  });

  it('renders yellow banner for TRIAL expiring today (0 days)', () => {
    mockGetUser.mockReturnValue(makeUser({ statusAssinatura: 'TRIAL', vencimentoAssinatura: todayPlus(0) }));
    render(<SubscriptionBanner />);
    expect(screen.getByText('subscriptionBanner.trialEndsToday')).toBeInTheDocument();
  });

  it('renders yellow banner for ATIVA with 1 day remaining', () => {
    mockGetUser.mockReturnValue(makeUser({ statusAssinatura: 'ATIVA', vencimentoAssinatura: todayPlus(1) }));
    render(<SubscriptionBanner />);
    expect(screen.getByText(/subscriptionBanner\.activeExpiresInDays/)).toBeInTheDocument();
  });

  it('renders red banner for BLOQUEADA regardless of expiry', () => {
    mockGetUser.mockReturnValue(makeUser({ statusAssinatura: 'BLOQUEADA', vencimentoAssinatura: todayPlus(-5) }));
    render(<SubscriptionBanner />);
    expect(screen.getByText('subscriptionBanner.blockedTitle')).toBeInTheDocument();
    expect(screen.getByText('subscriptionBanner.blockedDesc')).toBeInTheDocument();
  });

  it('no WhatsApp button when SUPORTE_WHATSAPP is empty', () => {
    waRef.value = '';
    mockGetUser.mockReturnValue(makeUser({ statusAssinatura: 'BLOQUEADA', vencimentoAssinatura: todayPlus(-1) }));
    render(<SubscriptionBanner />);
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  it('shows WhatsApp button with correct link when SUPORTE_WHATSAPP is set', () => {
    waRef.value = '5581999999999';
    mockGetUser.mockReturnValue(makeUser({ statusAssinatura: 'BLOQUEADA', vencimentoAssinatura: todayPlus(-1) }));
    render(<SubscriptionBanner />);
    const link = screen.getByRole('link');
    expect(link.getAttribute('href')).toContain('wa.me/5581999999999');
  });

  it('shows subscribe WhatsApp button for expiring TRIAL', () => {
    waRef.value = '5581999999999';
    mockGetUser.mockReturnValue(makeUser({ statusAssinatura: 'TRIAL', vencimentoAssinatura: todayPlus(2) }));
    render(<SubscriptionBanner />);
    expect(screen.getByText('subscriptionBanner.subscribeWhatsApp')).toBeInTheDocument();
  });
});
