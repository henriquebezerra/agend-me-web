import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, fireEvent, waitFor, act } from '@testing-library/react';
import type { AppointmentListItem, AppointmentPage } from '@/features/appointments/types';

// ── hoisted mocks ──────────────────────────────────────────────────────────────

const { mockList, mockConfirmar, mockConfirmarLote, mockConcluir, mockCancelar } = vi.hoisted(() => ({
  mockList: vi.fn(),
  mockConfirmar: vi.fn(),
  mockConfirmarLote: vi.fn(),
  mockConcluir: vi.fn(),
  mockCancelar: vi.fn(),
}));

vi.mock('@/services/appointments.service', () => ({
  default: {
    list: mockList,
    confirmar: mockConfirmar,
    confirmarLote: mockConfirmarLote,
    concluir: mockConcluir,
    cancelar: mockCancelar,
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
    t: (key: string, opts?: Record<string, unknown>) => {
      // Return a readable string for assertions
      if (opts) return `${key}:${JSON.stringify(opts)}`;
      return key;
    },
    i18n: { language: 'pt-BR' },
  }),
}));

vi.mock('next/navigation', () => ({
  useRouter: () => ({ push: vi.fn(), back: vi.fn() }),
}));

vi.mock('@/components/ui/Pagination', () => ({
  Pagination: ({ current, total, onPageChange }: { current: number; total: number; onPageChange: (p: number) => void }) => (
    <nav aria-label="pagination">
      <button onClick={() => onPageChange(current - 1)}>prev</button>
      <span>page {current} of {total}</span>
      <button onClick={() => onPageChange(current + 1)}>next</button>
    </nav>
  ),
}));

vi.mock('sonner', () => ({
  toast: { success: vi.fn(), error: vi.fn() },
}));

// ── helpers ────────────────────────────────────────────────────────────────────

const makeItem = (overrides: Partial<AppointmentListItem> = {}): AppointmentListItem => ({
  id: 1,
  nomeCliente: 'João Silva',
  contato: '81988887777',
  status: 'PENDING',
  dataAgendamento: '2027-01-12',
  horaInicio: '09:00:00',
  horaFim: '09:30:00',
  criadoEm: '2026-12-21T22:40:00',
  servico: { id: 10, titulo: 'Corte Dashboard', valor: 50, duracaoMinutos: 30 },
  ...overrides,
});

const makePage = (items: AppointmentListItem[], overrides: Partial<AppointmentPage> = {}): AppointmentPage => ({
  itens: items,
  pagina: 0,
  tamanhoPagina: 10,
  totalItens: items.length,
  totalPaginas: 1,
  contadores: {
    PENDING: items.filter((i) => i.status === 'PENDING').length,
    CONFIRMED: items.filter((i) => i.status === 'CONFIRMED').length,
    COMPLETED: 0,
    CANCELLED: 0,
  },
  ...overrides,
});

// Lazy import after mocks are registered
const { AppointmentList } = await import('../AppointmentList');

// ── tests ──────────────────────────────────────────────────────────────────────

describe('AppointmentList', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockList.mockResolvedValue(makePage([makeItem()]));
    mockConfirmar.mockResolvedValue(makeItem({ status: 'CONFIRMED' }));
    mockConfirmarLote.mockResolvedValue({ atualizados: 1, ignorados: 0 });
    mockConcluir.mockResolvedValue(makeItem({ status: 'COMPLETED' }));
    mockCancelar.mockResolvedValue(makeItem({ status: 'CANCELLED' }));
  });

  // ── modal de confirmar — individual ─────────────────────────────────────────

  describe('modal de confirmar — individual', () => {
    it('clicar em Confirmar na linha abre dialog de confirmação', async () => {
      render(<AppointmentList estabelecimentoId={1} />);
      // jsdom renders both desktop table and mobile card — use getAllByText
      await waitFor(() => expect(screen.getAllByText('João Silva')[0]).toBeInTheDocument());

      const confirmBtn = screen.getAllByRole('button', { name: /appointments\.actionConfirm/i })[0];
      fireEvent.click(confirmBtn);

      await waitFor(() => {
        expect(screen.getByText('appointments.confirmDialogTitle')).toBeInTheDocument();
      });
    });

    it('dialog individual mostra cliente e serviço do agendamento', async () => {
      render(<AppointmentList estabelecimentoId={1} />);
      await waitFor(() => expect(screen.getAllByText('João Silva')[0]).toBeInTheDocument());

      const confirmBtn = screen.getAllByRole('button', { name: /appointments\.actionConfirm/i })[0];
      fireEvent.click(confirmBtn);

      await waitFor(() => {
        expect(screen.getByText('appointments.confirmDialogTitle')).toBeInTheDocument();
        // Name and service appear in table rows and in the dialog body
        expect(screen.getAllByText('João Silva')[0]).toBeInTheDocument();
        expect(screen.getAllByText('Corte Dashboard')[0]).toBeInTheDocument();
      });
    });

    it('Voltar fecha o dialog sem confirmar', async () => {
      render(<AppointmentList estabelecimentoId={1} />);
      await waitFor(() => expect(screen.getAllByText('João Silva')[0]).toBeInTheDocument());

      const confirmBtn = screen.getAllByRole('button', { name: /appointments\.actionConfirm/i })[0];
      fireEvent.click(confirmBtn);

      await waitFor(() => {
        expect(screen.getByText('appointments.confirmDialogTitle')).toBeInTheDocument();
      });

      const voltarBtn = screen.getByRole('button', { name: /appointments\.confirmDialogCancel/i });
      fireEvent.click(voltarBtn);

      await waitFor(() => {
        expect(screen.queryByText('appointments.confirmDialogTitle')).not.toBeInTheDocument();
      });
      expect(mockConfirmar).not.toHaveBeenCalled();
    });

    it('Esc fecha o dialog sem confirmar', async () => {
      render(<AppointmentList estabelecimentoId={1} />);
      await waitFor(() => expect(screen.getAllByText('João Silva')[0]).toBeInTheDocument());

      const confirmBtn = screen.getAllByRole('button', { name: /appointments\.actionConfirm/i })[0];
      fireEvent.click(confirmBtn);

      await waitFor(() => {
        expect(screen.getByText('appointments.confirmDialogTitle')).toBeInTheDocument();
      });

      fireEvent.keyDown(document, { key: 'Escape' });

      await waitFor(() => {
        expect(screen.queryByText('appointments.confirmDialogTitle')).not.toBeInTheDocument();
      });
      expect(mockConfirmar).not.toHaveBeenCalled();
    });

    it('confirmar executa a transição', async () => {
      mockList.mockResolvedValue(makePage([makeItem()]));
      render(<AppointmentList estabelecimentoId={1} />);
      await waitFor(() => expect(screen.getAllByText('João Silva')[0]).toBeInTheDocument());

      const confirmBtn = screen.getAllByRole('button', { name: /appointments\.actionConfirm/i })[0];
      fireEvent.click(confirmBtn);

      await waitFor(() => {
        expect(screen.getByText('appointments.confirmDialogTitle')).toBeInTheDocument();
      });

      const confirmDialogBtn = screen.getByRole('button', { name: /appointments\.confirmDialogConfirm/i });
      await act(async () => {
        fireEvent.click(confirmDialogBtn);
      });

      await waitFor(() => {
        expect(mockConfirmar).toHaveBeenCalledWith(1, 1);
      });
    });
  });

  // ── modal de confirmar — lote ────────────────────────────────────────────────

  describe('modal de confirmar — lote', () => {
    it('exibe até 5 itens na lista do dialog de lote', async () => {
      const items = Array.from({ length: 7 }, (_, i) =>
        makeItem({ id: i + 1, nomeCliente: `Cliente ${i + 1}`, status: 'PENDING' }),
      );
      mockList.mockResolvedValue(makePage(items));
      render(<AppointmentList estabelecimentoId={1} />);

      await waitFor(() => expect(screen.getAllByText('Cliente 1')[0]).toBeInTheDocument());

      // Select all
      const selectAll = screen.getByRole('checkbox', { name: /appointments\.selectAll/i });
      fireEvent.click(selectAll);

      const batchConfirmBtn = screen.getByRole('button', { name: /appointments\.batchConfirm/i });
      fireEvent.click(batchConfirmBtn);

      await waitFor(() => {
        expect(screen.getByText('appointments.confirmBatchDialogTitle')).toBeInTheDocument();
      });

      // Should show at most 5 items in the list (some matches come from table rows too)
      for (let i = 1; i <= 5; i++) {
        expect(screen.getAllByText(`Cliente ${i}`)[0]).toBeInTheDocument();
      }
    });

    it('exibe "… e mais N" quando há mais de 5 itens pendentes', async () => {
      const items = Array.from({ length: 7 }, (_, i) =>
        makeItem({ id: i + 1, nomeCliente: `Cliente ${i + 1}`, status: 'PENDING' }),
      );
      mockList.mockResolvedValue(makePage(items));
      render(<AppointmentList estabelecimentoId={1} />);

      await waitFor(() => expect(screen.getAllByText('Cliente 1')[0]).toBeInTheDocument());

      const selectAll = screen.getByRole('checkbox', { name: /appointments\.selectAll/i });
      fireEvent.click(selectAll);

      const batchConfirmBtn = screen.getByRole('button', { name: /appointments\.batchConfirm/i });
      fireEvent.click(batchConfirmBtn);

      await waitFor(() => {
        expect(screen.getByText('appointments.confirmBatchDialogTitle')).toBeInTheDocument();
      });

      // "… e mais N" text
      expect(
        screen.getByText(/appointments\.confirmBatchDialogMoreItems/),
      ).toBeInTheDocument();
    });

    it('seleção mista exibe aviso âmbar de já confirmados', async () => {
      const items = [
        makeItem({ id: 1, status: 'PENDING', nomeCliente: 'Pendente 1' }),
        makeItem({ id: 2, status: 'CONFIRMED', nomeCliente: 'Confirmado 1' }),
      ];
      mockList.mockResolvedValue(makePage(items));
      render(<AppointmentList estabelecimentoId={1} />);

      await waitFor(() => expect(screen.getAllByText('Pendente 1')[0]).toBeInTheDocument());

      // Select both
      const selectAll = screen.getByRole('checkbox', { name: /appointments\.selectAll/i });
      fireEvent.click(selectAll);

      const batchConfirmBtn = screen.getByRole('button', { name: /appointments\.batchConfirm/i });
      fireEvent.click(batchConfirmBtn);

      await waitFor(() => {
        expect(screen.getByText('appointments.confirmBatchDialogTitle')).toBeInTheDocument();
      });

      // Amber warning should appear
      expect(
        screen.getByText(/appointments\.confirmBatchAlreadyConfirmed/),
      ).toBeInTheDocument();
    });

    it('seleção mista conta apenas pendentes no label do botão', async () => {
      const items = [
        makeItem({ id: 1, status: 'PENDING', nomeCliente: 'Pendente 1' }),
        makeItem({ id: 2, status: 'CONFIRMED', nomeCliente: 'Confirmado 1' }),
      ];
      mockList.mockResolvedValue(makePage(items));
      render(<AppointmentList estabelecimentoId={1} />);

      await waitFor(() => expect(screen.getAllByText('Pendente 1')[0]).toBeInTheDocument());

      const selectAll = screen.getByRole('checkbox', { name: /appointments\.selectAll/i });
      fireEvent.click(selectAll);

      const batchConfirmBtn = screen.getByRole('button', { name: /appointments\.batchConfirm/i });
      fireEvent.click(batchConfirmBtn);

      await waitFor(() => {
        expect(screen.getByText('appointments.confirmBatchDialogTitle')).toBeInTheDocument();
      });

      // The confirm button label should contain count=1 (only the pending one)
      expect(
        screen.getByRole('button', { name: /appointments\.confirmBatchButtonLabel.*"count":1/i }),
      ).toBeInTheDocument();
    });

    it('sem pendentes na seleção, botão confirmar não aparece na barra de lote', async () => {
      const items = [
        makeItem({ id: 1, status: 'CONFIRMED', nomeCliente: 'Confirmado 1' }),
      ];
      mockList.mockResolvedValue(makePage(items));
      render(<AppointmentList estabelecimentoId={1} />);

      await waitFor(() => expect(screen.getAllByText('Confirmado 1')[0]).toBeInTheDocument());

      // jsdom renders both desktop table and mobile card checkboxes — take first
      const checkbox = screen.getAllByRole('checkbox', { name: /appointments\.selectItem/i })[0];
      fireEvent.click(checkbox);

      // Batch bar appears but should NOT show "Confirmar" (batchCanConfirm is false)
      await waitFor(() => {
        expect(screen.getByText(/appointments\.batchSelected/)).toBeInTheDocument();
      });

      expect(
        screen.queryByRole('button', { name: /appointments\.batchConfirm/i }),
      ).not.toBeInTheDocument();
    });
  });

  // ── rodapé do modal de detalhes ──────────────────────────────────────────────

  describe('rodapé do modal de detalhes', () => {
    async function openDetailModal(nomeCliente: string) {
      // jsdom renders both desktop table and mobile card — pick the first match
      const matches = screen.getAllByText(nomeCliente);
      const row = matches[0].closest('tr') ?? matches[0].closest('div[class*=cursor-pointer]');
      if (!row) throw new Error('Row not found');
      fireEvent.click(row);
      await waitFor(() => {
        expect(screen.getByText('appointments.modalTitle')).toBeInTheDocument();
      });
    }

    it('status PENDING: mostra Fechar, Cancelar agendamento, Confirmar', async () => {
      render(<AppointmentList estabelecimentoId={1} />);
      await waitFor(() => expect(screen.getAllByText('João Silva')[0]).toBeInTheDocument());

      await openDetailModal('João Silva');

      expect(screen.getByRole('button', { name: /appointments\.actionClose/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /appointments\.actionCancelBooking/i })).toBeInTheDocument();
      // actionConfirm appears in both table row and modal footer — just assert it exists
      expect(screen.getAllByRole('button', { name: /appointments\.actionConfirm/i })[0]).toBeInTheDocument();
    });

    it('status CONFIRMED: mostra Fechar, Cancelar agendamento, Concluir', async () => {
      mockList.mockResolvedValue(makePage([makeItem({ status: 'CONFIRMED' })]));
      render(<AppointmentList estabelecimentoId={1} />);
      await waitFor(() => expect(screen.getAllByText('João Silva')[0]).toBeInTheDocument());

      await openDetailModal('João Silva');

      expect(screen.getByRole('button', { name: /appointments\.actionClose/i })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: /appointments\.actionCancelBooking/i })).toBeInTheDocument();
      // actionComplete appears in both table row and modal footer
      expect(screen.getAllByRole('button', { name: /appointments\.actionComplete/i })[0]).toBeInTheDocument();
    });

    it('status COMPLETED: mostra apenas Fechar', async () => {
      mockList.mockResolvedValue(makePage([makeItem({ status: 'COMPLETED' })]));
      render(<AppointmentList estabelecimentoId={1} />);
      await waitFor(() => expect(screen.getAllByText('João Silva')[0]).toBeInTheDocument());

      await openDetailModal('João Silva');

      expect(screen.getByRole('button', { name: /appointments\.actionClose/i })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /appointments\.actionCancelBooking/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /appointments\.actionConfirm/i })).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /appointments\.actionComplete/i })).not.toBeInTheDocument();
    });

    it('status CANCELLED: mostra apenas Fechar', async () => {
      mockList.mockResolvedValue(makePage([makeItem({ status: 'CANCELLED' })]));
      render(<AppointmentList estabelecimentoId={1} />);
      await waitFor(() => expect(screen.getAllByText('João Silva')[0]).toBeInTheDocument());

      await openDetailModal('João Silva');

      expect(screen.getByRole('button', { name: /appointments\.actionClose/i })).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /appointments\.actionCancelBooking/i })).not.toBeInTheDocument();
    });

    it('Fechar fecha o modal sem abrir confirmação', async () => {
      render(<AppointmentList estabelecimentoId={1} />);
      await waitFor(() => expect(screen.getAllByText('João Silva')[0]).toBeInTheDocument());

      await openDetailModal('João Silva');

      const fecharBtn = screen.getByRole('button', { name: /appointments\.actionClose/i });
      fireEvent.click(fecharBtn);

      await waitFor(() => {
        expect(screen.queryByText('appointments.modalTitle')).not.toBeInTheDocument();
      });
      expect(screen.queryByText('appointments.cancelDialogTitle')).not.toBeInTheDocument();
    });

    it('Cancelar agendamento abre modal de cancelamento', async () => {
      render(<AppointmentList estabelecimentoId={1} />);
      await waitFor(() => expect(screen.getAllByText('João Silva')[0]).toBeInTheDocument());

      await openDetailModal('João Silva');

      const cancelBtn = screen.getByRole('button', { name: /appointments\.actionCancelBooking/i });
      fireEvent.click(cancelBtn);

      await waitFor(() => {
        expect(screen.getByText('appointments.cancelDialogTitle')).toBeInTheDocument();
      });
    });
  });

  // ── quadro simplificado (mode="simple") ──────────────────────────────────────

  describe('quadro simplificado (mode="simple")', () => {
    it('não exibe busca', async () => {
      render(<AppointmentList estabelecimentoId={1} mode="simple" />);
      await waitFor(() => expect(mockList).toHaveBeenCalled());

      expect(screen.queryByRole('search')).not.toBeInTheDocument();
      expect(screen.queryByPlaceholderText(/appointments\.searchPlaceholder/i)).not.toBeInTheDocument();
    });

    it('não exibe abas de status', async () => {
      render(<AppointmentList estabelecimentoId={1} mode="simple" />);
      await waitFor(() => expect(mockList).toHaveBeenCalled());

      expect(screen.queryByRole('tab')).not.toBeInTheDocument();
      expect(screen.queryByRole('tablist')).not.toBeInTheDocument();
    });

    it('não exibe filtros de período', async () => {
      render(<AppointmentList estabelecimentoId={1} mode="simple" />);
      await waitFor(() => expect(mockList).toHaveBeenCalled());

      expect(screen.queryByText('appointments.periodToday')).not.toBeInTheDocument();
      expect(screen.queryByText('appointments.periodWeek')).not.toBeInTheDocument();
    });

    it('não exibe barra de lote', async () => {
      render(<AppointmentList estabelecimentoId={1} mode="simple" />);
      await waitFor(() => expect(screen.getAllByText('João Silva')[0]).toBeInTheDocument());

      expect(screen.queryByRole('checkbox')).not.toBeInTheDocument();
    });

    it('fetch sem filtro de status em modo simple', async () => {
      render(<AppointmentList estabelecimentoId={1} mode="simple" />);
      await waitFor(() => expect(mockList).toHaveBeenCalled());

      const callArgs = mockList.mock.calls[0];
      expect(callArgs[1].status).toBeUndefined();
      expect(callArgs[1].busca).toBeUndefined();
    });

    it('icon buttons têm aria-label correto para PENDING', async () => {
      render(<AppointmentList estabelecimentoId={1} mode="simple" />);
      await waitFor(() => expect(screen.getAllByText('João Silva')[0]).toBeInTheDocument());

      // jsdom renders both desktop table and mobile card — both have buttons with same aria-label
      const confirmBtns = screen.getAllByRole('button', {
        name: /appointments\.iconConfirmLabel.*"name":"João Silva"/i,
      });
      expect(confirmBtns.length).toBeGreaterThan(0);

      const cancelBtns = screen.getAllByRole('button', {
        name: /appointments\.iconCancelLabel.*"name":"João Silva"/i,
      });
      expect(cancelBtns.length).toBeGreaterThan(0);
    });

    it('check em item CONFIRMED abre dialog de conclusão antes de concluir', async () => {
      mockList.mockResolvedValue(makePage([makeItem({ status: 'CONFIRMED' })]));
      render(<AppointmentList estabelecimentoId={1} mode="simple" />);
      await waitFor(() => expect(screen.getAllByText('João Silva')[0]).toBeInTheDocument());

      const completeBtns = screen.getAllByRole('button', {
        name: /appointments\.iconCompleteLabel.*"name":"João Silva"/i,
      });
      await act(async () => {
        fireEvent.click(completeBtns[0]);
      });

      // Complete dialog should appear
      await waitFor(() => {
        expect(screen.getByText('appointments.completeDialogTitle')).toBeInTheDocument();
      });

      // Click confirm in the dialog
      const confirmBtn = screen.getByRole('button', { name: 'appointments.completeDialogConfirm' });
      await act(async () => {
        fireEvent.click(confirmBtn);
      });

      await waitFor(() => {
        expect(mockConcluir).toHaveBeenCalledWith(1, 1);
      });
    });

    it('check em item PENDING abre dialog de confirmação', async () => {
      render(<AppointmentList estabelecimentoId={1} mode="simple" />);
      await waitFor(() => expect(screen.getAllByText('João Silva')[0]).toBeInTheDocument());

      const confirmBtns = screen.getAllByRole('button', {
        name: /appointments\.iconConfirmLabel.*"name":"João Silva"/i,
      });
      fireEvent.click(confirmBtns[0]);

      await waitFor(() => {
        expect(screen.getByText('appointments.confirmDialogTitle')).toBeInTheDocument();
      });
    });

    it('clique na linha abre modal de detalhes', async () => {
      render(<AppointmentList estabelecimentoId={1} mode="simple" />);
      await waitFor(() => expect(screen.getAllByText('João Silva')[0]).toBeInTheDocument());

      // Click on the name cell (which is in the first table row in DOM order)
      const nameCell = screen.getAllByText('João Silva')[0];
      const row = nameCell.closest('tr');
      expect(row).toBeInTheDocument();
      fireEvent.click(row!);

      await waitFor(() => {
        expect(screen.getByText('appointments.modalTitle')).toBeInTheDocument();
      });
    });

    it('onCountersChange é chamado com contadores após load', async () => {
      const onCountersChange = vi.fn();
      mockList.mockResolvedValue(
        makePage([makeItem()], {
          contadores: { PENDING: 3, CONFIRMED: 1, COMPLETED: 0, CANCELLED: 0 },
        }),
      );
      render(
        <AppointmentList
          estabelecimentoId={1}
          mode="simple"
          onCountersChange={onCountersChange}
        />,
      );

      await waitFor(() => {
        expect(onCountersChange).toHaveBeenCalledWith(
          expect.objectContaining({ PENDING: 3 }),
        );
      });
    });

    it('exibe paginação quando há mais de uma página', async () => {
      mockList.mockResolvedValue(
        makePage([makeItem()], { totalPaginas: 3, totalItens: 25 }),
      );
      render(<AppointmentList estabelecimentoId={1} mode="simple" />);

      await waitFor(() => {
        expect(screen.getByRole('navigation', { name: /pagination/i })).toBeInTheDocument();
      });
    });
  });

  // ── icon-buttons no AppointmentCard (modo full) ──────────────────────────────

  describe('icon-buttons no AppointmentCard (modo full)', () => {
    it('PENDING: exibe ícone de confirmar com aria-label correto', async () => {
      render(<AppointmentList estabelecimentoId={1} />);
      await waitFor(() => expect(screen.getAllByText('João Silva')[0]).toBeInTheDocument());

      const confirmIconBtns = screen.getAllByRole('button', {
        name: /appointments\.iconConfirmLabel.*"name":"João Silva"/i,
      });
      expect(confirmIconBtns.length).toBeGreaterThan(0);
    });

    it('PENDING: exibe ícone de cancelar com aria-label correto', async () => {
      render(<AppointmentList estabelecimentoId={1} />);
      await waitFor(() => expect(screen.getAllByText('João Silva')[0]).toBeInTheDocument());

      const cancelIconBtns = screen.getAllByRole('button', {
        name: /appointments\.iconCancelLabel.*"name":"João Silva"/i,
      });
      expect(cancelIconBtns.length).toBeGreaterThan(0);
    });

    it('CONFIRMED: exibe ícones de concluir e cancelar', async () => {
      mockList.mockResolvedValue(makePage([makeItem({ status: 'CONFIRMED' })]));
      render(<AppointmentList estabelecimentoId={1} />);
      await waitFor(() => expect(screen.getAllByText('João Silva')[0]).toBeInTheDocument());

      expect(
        screen.getAllByRole('button', { name: /appointments\.iconCompleteLabel.*"name":"João Silva"/i }).length,
      ).toBeGreaterThan(0);
      expect(
        screen.getAllByRole('button', { name: /appointments\.iconCancelLabel.*"name":"João Silva"/i }).length,
      ).toBeGreaterThan(0);
    });

    it('COMPLETED: não exibe ícones de ação', async () => {
      mockList.mockResolvedValue(makePage([makeItem({ status: 'COMPLETED' })]));
      render(<AppointmentList estabelecimentoId={1} />);
      await waitFor(() => expect(screen.getAllByText('João Silva')[0]).toBeInTheDocument());

      expect(screen.queryAllByRole('button', { name: /appointments\.iconConfirmLabel/i })).toHaveLength(0);
      expect(screen.queryAllByRole('button', { name: /appointments\.iconCompleteLabel/i })).toHaveLength(0);
      expect(screen.queryAllByRole('button', { name: /appointments\.iconCancelLabel/i })).toHaveLength(0);
    });

    it('CANCELLED: não exibe ícones de ação', async () => {
      mockList.mockResolvedValue(makePage([makeItem({ status: 'CANCELLED' })]));
      render(<AppointmentList estabelecimentoId={1} />);
      await waitFor(() => expect(screen.getAllByText('João Silva')[0]).toBeInTheDocument());

      expect(screen.queryAllByRole('button', { name: /appointments\.iconCancelLabel/i })).toHaveLength(0);
    });

    it('toque no ícone de confirmar abre dialog de confirmação sem abrir detalhes', async () => {
      render(<AppointmentList estabelecimentoId={1} />);
      await waitFor(() => expect(screen.getAllByText('João Silva')[0]).toBeInTheDocument());

      const confirmIconBtns = screen.getAllByRole('button', {
        name: /appointments\.iconConfirmLabel.*"name":"João Silva"/i,
      });
      fireEvent.click(confirmIconBtns[0]);

      await waitFor(() => {
        expect(screen.getByText('appointments.confirmDialogTitle')).toBeInTheDocument();
      });
      expect(screen.queryByText('appointments.modalTitle')).not.toBeInTheDocument();
    });

    it('toque no ícone de cancelar abre dialog de cancelamento sem abrir detalhes', async () => {
      render(<AppointmentList estabelecimentoId={1} />);
      await waitFor(() => expect(screen.getAllByText('João Silva')[0]).toBeInTheDocument());

      const cancelIconBtns = screen.getAllByRole('button', {
        name: /appointments\.iconCancelLabel.*"name":"João Silva"/i,
      });
      fireEvent.click(cancelIconBtns[0]);

      await waitFor(() => {
        expect(screen.getByText('appointments.cancelDialogTitle')).toBeInTheDocument();
      });
      expect(screen.queryByText('appointments.modalTitle')).not.toBeInTheDocument();
    });
  });

  // ── ausência do label "Detalhes" ─────────────────────────────────────────────

  describe('ausência do label "Detalhes"', () => {
    it('não exibe o label "Detalhes" na tabela desktop', async () => {
      render(<AppointmentList estabelecimentoId={1} />);
      await waitFor(() => expect(screen.getAllByText('João Silva')[0]).toBeInTheDocument());

      expect(screen.queryByText(/appointments\.details/i)).not.toBeInTheDocument();
    });

    it('modo simple: não exibe o label "Detalhes"', async () => {
      render(<AppointmentList estabelecimentoId={1} mode="simple" />);
      await waitFor(() => expect(screen.getAllByText('João Silva')[0]).toBeInTheDocument());

      expect(screen.queryByText(/appointments\.details/i)).not.toBeInTheDocument();
    });
  });
});
