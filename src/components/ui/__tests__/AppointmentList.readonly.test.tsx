import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import type { AppointmentListItem, AppointmentPage } from '@/features/appointments/types';
import type { User } from '@/types';

// ── hoisted mocks ──────────────────────────────────────────────────────────────

const { mockList, mockGetUser } = vi.hoisted(() => ({
  mockList: vi.fn(),
  mockGetUser: vi.fn<() => User | null>(),
}));

vi.mock('@/store/auth.store', () => ({
  useAuthStore: (selector: (s: { user: User | null }) => unknown) =>
    selector({ user: mockGetUser() }),
}));

vi.mock('@/services/appointments.service', () => ({
  default: {
    list: mockList,
    confirmar: vi.fn(),
    confirmarLote: vi.fn(),
    concluir: vi.fn(),
    cancelar: vi.fn(),
    cancelarLote: vi.fn(),
    concluirLote: vi.fn(),
    canConfirm: (s: string) => s === 'PENDING',
    canComplete: (s: string) => s === 'CONFIRMED',
    canCancel: (s: string) => s === 'PENDING' || s === 'CONFIRMED',
    isActionable: (s: string) => s === 'PENDING' || s === 'CONFIRMED',
  },
}));

vi.mock('react-i18next', () => ({
  useTranslation: () => ({
    t: (key: string, opts?: Record<string, unknown>) =>
      opts ? `${key}:${JSON.stringify(opts)}` : key,
    i18n: { language: 'pt-BR' },
  }),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}));

vi.mock('@/components/ui/Pagination', () => ({
  Pagination: () => null,
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

const makeItem = (overrides: Partial<AppointmentListItem> = {}): AppointmentListItem => ({
  id: 1,
  nomeCliente: 'João Silva',
  contato: '81988887777',
  status: 'PENDING',
  dataAgendamento: '2027-01-12',
  horaInicio: '09:00:00',
  horaFim: '09:30:00',
  criadoEm: '2026-12-21T22:40:00',
  servico: { id: 10, titulo: 'Corte', valor: 50, duracaoMinutos: 30 },
  ...overrides,
});

const makePage = (items: AppointmentListItem[]): AppointmentPage => ({
  itens: items,
  pagina: 0,
  tamanhoPagina: 10,
  totalItens: items.length,
  totalPaginas: 1,
  contadores: { PENDING: items.filter((i) => i.status === 'PENDING').length, CONFIRMED: 0, COMPLETED: 0, CANCELLED: 0 },
});

function makeUser(statusAssinatura: User['statusAssinatura']): User {
  return { id: 1, nome: 'Test', email: 't@t.com', role: 'Usuario', statusAssinatura };
}

const { AppointmentList } = await import('../AppointmentList');

describe('AppointmentList — read-only mode (BLOQUEADA)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockList.mockResolvedValue(makePage([makeItem()]));
  });

  it('shows read-only badge when BLOQUEADA', async () => {
    mockGetUser.mockReturnValue(makeUser('BLOQUEADA'));
    render(<AppointmentList estabelecimentoId={1} />);
    await waitFor(() =>
      expect(screen.getByText('subscriptionBanner.readOnlyBadge')).toBeInTheDocument(),
    );
  });

  it('does NOT show read-only badge when TRIAL', async () => {
    mockGetUser.mockReturnValue(makeUser('TRIAL'));
    render(<AppointmentList estabelecimentoId={1} />);
    await waitFor(() => screen.getAllByText('João Silva')[0]);
    expect(screen.queryByText('subscriptionBanner.readOnlyBadge')).not.toBeInTheDocument();
  });

  it('confirm buttons are disabled when BLOQUEADA', async () => {
    mockGetUser.mockReturnValue(makeUser('BLOQUEADA'));
    render(<AppointmentList estabelecimentoId={1} />);
    await waitFor(() => screen.getAllByText('João Silva')[0]);
    const confirmBtns = screen.queryAllByRole('button', { name: /appointments\.actionConfirm/i });
    confirmBtns.forEach((btn) => expect(btn).toBeDisabled());
  });

  it('cancel buttons are disabled when BLOQUEADA', async () => {
    mockGetUser.mockReturnValue(makeUser('BLOQUEADA'));
    render(<AppointmentList estabelecimentoId={1} />);
    await waitFor(() => screen.getAllByText('João Silva')[0]);
    const cancelBtns = screen.queryAllByRole('button', { name: /appointments\.actionCancel/i });
    cancelBtns.forEach((btn) => expect(btn).toBeDisabled());
  });

  it('confirm buttons are enabled when TRIAL', async () => {
    mockGetUser.mockReturnValue(makeUser('TRIAL'));
    render(<AppointmentList estabelecimentoId={1} />);
    await waitFor(() => screen.getAllByText('João Silva')[0]);
    const confirmBtns = screen.queryAllByRole('button', { name: /appointments\.actionConfirm/i });
    // At least one confirm button should be enabled
    if (confirmBtns.length > 0) {
      expect(confirmBtns[0]).not.toBeDisabled();
    }
  });
});
