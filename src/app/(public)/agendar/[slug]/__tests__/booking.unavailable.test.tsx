import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import type { PublicEstablishment } from '@/features/scheduling/types';

// ── hoisted mocks ──────────────────────────────────────────────────────────────

const { mockGetBySlug } = vi.hoisted(() => ({
  mockGetBySlug: vi.fn(),
}));

vi.mock('@/services/booking.service', () => ({
  default: { getBySlug: mockGetBySlug },
}));

vi.mock('next/navigation', () => ({
  useParams: () => ({ slug: 'salao-teste' }),
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string) => key,
    i18n: { language: 'pt-BR' },
  }),
}));

import BookingPage from '../page';

function makeEstablishment(overrides: Partial<PublicEstablishment> = {}): PublicEstablishment {
  return {
    id: 1,
    nome: 'Salão Teste',
    slug: 'salao-teste',
    servicos: [{ id: 10, titulo: 'Corte', valor: 50, duracaoMinutos: 30 }],
    horarioFuncionamento: [],
    aceitaAgendamentos: true,
    ...overrides,
  };
}

describe('BookingPage — aceitaAgendamentos', () => {
  beforeEach(() => vi.clearAllMocks());

  it('shows services when aceitaAgendamentos is true', async () => {
    mockGetBySlug.mockResolvedValue(makeEstablishment({ aceitaAgendamentos: true }));
    render(<BookingPage />);
    await waitFor(() =>
      expect(screen.getByText('bookingPage.servicesTitle')).toBeInTheDocument(),
    );
    expect(screen.getByText('Corte')).toBeInTheDocument();
  });

  it('shows services when aceitaAgendamentos is absent (legacy API)', async () => {
    const { aceitaAgendamentos: _, ...est } = makeEstablishment();
    mockGetBySlug.mockResolvedValue(est);
    render(<BookingPage />);
    await waitFor(() =>
      expect(screen.getByText('bookingPage.servicesTitle')).toBeInTheDocument(),
    );
  });

  it('shows unavailability card and hides services when aceitaAgendamentos is false', async () => {
    mockGetBySlug.mockResolvedValue(makeEstablishment({ aceitaAgendamentos: false }));
    render(<BookingPage />);
    await waitFor(() =>
      expect(screen.getByText('bookingPage.unavailable')).toBeInTheDocument(),
    );
    expect(screen.queryByText('bookingPage.servicesTitle')).not.toBeInTheDocument();
    expect(screen.queryByText('Corte')).not.toBeInTheDocument();
  });

  it('unavailability card does not mention subscription or payment', async () => {
    mockGetBySlug.mockResolvedValue(makeEstablishment({ aceitaAgendamentos: false }));
    render(<BookingPage />);
    await waitFor(() => screen.getByText('bookingPage.unavailable'));
    // No i18n key referencing subscription should appear
    expect(screen.queryByText(/assinatura/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/pagamento/i)).not.toBeInTheDocument();
  });

  it('establishment header (name) always shows even when unavailable', async () => {
    mockGetBySlug.mockResolvedValue(makeEstablishment({ aceitaAgendamentos: false }));
    render(<BookingPage />);
    await waitFor(() => expect(screen.getByText('Salão Teste')).toBeInTheDocument());
  });
});
