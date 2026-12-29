import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor, fireEvent } from '@testing-library/react';
import type { PublicAppointment } from '@/features/scheduling/types';

// Mocks must be hoisted before imports
const { mockGetByToken, mockCancelar } = vi.hoisted(() => ({
  mockGetByToken: vi.fn(),
  mockCancelar: vi.fn(),
}));

vi.mock('@/services/tracking.service', () => ({
  default: {
    getByToken: mockGetByToken,
    cancelar: mockCancelar,
  },
}));

vi.mock('next/navigation', () => ({
  useParams: () => ({ token: 'abc123' }),
  useRouter: () => ({ push: vi.fn() }),
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, opts?: Record<string, unknown>) => {
      if (opts) return `${key}:${JSON.stringify(opts)}`;
      return key;
    },
    i18n: { language: 'pt-BR' },
  }),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

import TrackingPage from '../[token]/page';

function makeAppointment(overrides: Partial<PublicAppointment> = {}): PublicAppointment {
  return {
    token: 'abc123',
    nomeCliente: 'Maria Silva',
    estabelecimento: { nome: 'Salão Teste', slug: 'salao-teste' },
    servico: { titulo: 'Corte', valor: 50 },
    status: 'PENDING',
    dataAgendamento: '2026-12-22',
    horaInicio: '09:00:00',
    horaFim: '09:30:00',
    podeCancelar: true,
    ...overrides,
  };
}

describe('TrackingPage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('shows loading state initially', () => {
    mockGetByToken.mockReturnValue(new Promise(() => {}));
    render(<TrackingPage />);
    // Loading spinner present — no content yet
    expect(screen.queryByText('trackingPage.invalidToken')).not.toBeInTheDocument();
    expect(screen.queryByText('trackingPage.title')).not.toBeInTheDocument();
  });

  it('shows invalid state on 404 error', async () => {
    const axiosLike404 = Object.assign(new Error('Not Found'), { response: { status: 404 } });
    mockGetByToken.mockRejectedValue(axiosLike404);
    render(<TrackingPage />);
    await waitFor(() =>
      expect(screen.getByText('trackingPage.invalidToken')).toBeInTheDocument(),
    );
  });

  it('shows network error state and retry button on non-404 error', async () => {
    mockGetByToken.mockRejectedValue(new Error('Network Error'));
    render(<TrackingPage />);
    await waitFor(() =>
      expect(screen.getByText('trackingPage.networkError')).toBeInTheDocument(),
    );
    expect(screen.getByText('trackingPage.retry')).toBeInTheDocument();
  });

  it('shows PENDING status', async () => {
    mockGetByToken.mockResolvedValue(makeAppointment({ status: 'PENDING' }));
    render(<TrackingPage />);
    await waitFor(() =>
      expect(screen.getByText('trackingPage.statusPending')).toBeInTheDocument(),
    );
  });

  it('shows CONFIRMED status', async () => {
    mockGetByToken.mockResolvedValue(
      makeAppointment({ status: 'CONFIRMED', podeCancelar: false }),
    );
    render(<TrackingPage />);
    await waitFor(() =>
      expect(screen.getByText('trackingPage.statusConfirmed')).toBeInTheDocument(),
    );
  });

  it('shows COMPLETED status', async () => {
    mockGetByToken.mockResolvedValue(
      makeAppointment({ status: 'COMPLETED', podeCancelar: false }),
    );
    render(<TrackingPage />);
    await waitFor(() =>
      expect(screen.getByText('trackingPage.statusCompleted')).toBeInTheDocument(),
    );
  });

  it('shows cancelled-by-establishment status with justificativaCancelamento', async () => {
    mockGetByToken.mockResolvedValue(
      makeAppointment({
        status: 'CANCELLED',
        canceladoPor: 'ESTABELECIMENTO',
        justificativaCancelamento: 'Fecharemos neste horário',
        podeCancelar: false,
      }),
    );
    render(<TrackingPage />);
    await waitFor(() =>
      expect(
        screen.getByText('trackingPage.statusCancelledByEstablishment'),
      ).toBeInTheDocument(),
    );
    expect(screen.getByText('Fecharemos neste horário')).toBeInTheDocument();
    expect(screen.getByText('trackingPage.bookAnother')).toBeInTheDocument();
  });

  it('shows cancelled-by-client status without justificativa box', async () => {
    mockGetByToken.mockResolvedValue(
      makeAppointment({
        status: 'CANCELLED',
        canceladoPor: 'CLIENTE',
        podeCancelar: false,
      }),
    );
    render(<TrackingPage />);
    await waitFor(() =>
      expect(screen.getByText('trackingPage.statusCancelledByClient')).toBeInTheDocument(),
    );
    expect(screen.queryByText('trackingPage.justificativaLabel')).not.toBeInTheDocument();
    expect(screen.queryByText('trackingPage.bookAnother')).not.toBeInTheDocument();
  });

  it('shows cancel button only when podeCancelar is true', async () => {
    mockGetByToken.mockResolvedValue(makeAppointment({ podeCancelar: true }));
    render(<TrackingPage />);
    await waitFor(() =>
      expect(screen.getByText('trackingPage.cancelButton')).toBeInTheDocument(),
    );
  });

  it('hides cancel button when podeCancelar is false', async () => {
    mockGetByToken.mockResolvedValue(makeAppointment({ podeCancelar: false }));
    render(<TrackingPage />);
    await waitFor(() => screen.getByText('trackingPage.title'));
    expect(screen.queryByText('trackingPage.cancelButton')).not.toBeInTheDocument();
  });

  it('opens cancel dialog on cancel button click', async () => {
    mockGetByToken.mockResolvedValue(makeAppointment({ podeCancelar: true }));
    render(<TrackingPage />);
    await waitFor(() => screen.getByText('trackingPage.cancelButton'));
    fireEvent.click(screen.getByText('trackingPage.cancelButton'));
    expect(screen.getByText('trackingPage.cancelDialogTitle')).toBeInTheDocument();
  });

  it('calls cancelar without justificativa when textarea is empty', async () => {
    mockGetByToken.mockResolvedValue(makeAppointment({ podeCancelar: true }));
    mockCancelar.mockResolvedValue(
      makeAppointment({ status: 'CANCELLED', canceladoPor: 'CLIENTE', podeCancelar: false }),
    );
    render(<TrackingPage />);
    await waitFor(() => screen.getByText('trackingPage.cancelButton'));
    fireEvent.click(screen.getByText('trackingPage.cancelButton'));

    // Confirm without typing justificativa
    fireEvent.click(screen.getByText('trackingPage.cancelConfirmButton'));
    await waitFor(() =>
      expect(mockCancelar).toHaveBeenCalledWith('abc123', undefined),
    );
  });

  it('calls cancelar with justificativa when filled', async () => {
    mockGetByToken.mockResolvedValue(makeAppointment({ podeCancelar: true }));
    mockCancelar.mockResolvedValue(
      makeAppointment({ status: 'CANCELLED', canceladoPor: 'CLIENTE', podeCancelar: false }),
    );
    render(<TrackingPage />);
    await waitFor(() => screen.getByText('trackingPage.cancelButton'));
    fireEvent.click(screen.getByText('trackingPage.cancelButton'));

    const textarea = screen.getByPlaceholderText('trackingPage.cancelJustificativaPlaceholder');
    fireEvent.change(textarea, { target: { value: 'Não posso comparecer' } });
    fireEvent.click(screen.getByText('trackingPage.cancelConfirmButton'));

    await waitFor(() =>
      expect(mockCancelar).toHaveBeenCalledWith('abc123', 'Não posso comparecer'),
    );
  });
});
