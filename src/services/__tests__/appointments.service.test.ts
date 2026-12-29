import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import type { AppointmentPage, AppointmentListItem, BatchTransitionResult } from '@/features/appointments/types';

const { mockGetState } = vi.hoisted(() => ({
  mockGetState: vi.fn(() => ({ user: { token: 'test-token' } })),
}));

vi.mock('@/localization/localization-manager', () => ({
  localization: { languageTag: 'pt-BR' },
}));

vi.mock('@/lib/api/refresh-session', () => ({
  refreshSession: vi.fn().mockResolvedValue(undefined),
}));

vi.mock('@/store/auth.store', () => ({
  useAuthStore: { getState: mockGetState },
}));

import api from '@/lib/api/axios';
import appointmentsService from '../appointments.service';

const makeItem = (overrides: Partial<AppointmentListItem> = {}): AppointmentListItem => ({
  id: 1,
  nomeCliente: 'Maria Silva',
  contato: '81999991234',
  status: 'PENDING',
  dataAgendamento: '2026-12-22',
  horaInicio: '09:00:00',
  horaFim: '09:30:00',
  criadoEm: '2026-12-21T15:42:00',
  servico: { id: 10, titulo: 'Corte', valor: 50, duracaoMinutos: 30 },
  ...overrides,
});

const makePage = (overrides: Partial<AppointmentPage> = {}): AppointmentPage => ({
  itens: [makeItem()],
  pagina: 0,
  tamanhoPagina: 20,
  totalItens: 1,
  totalPaginas: 1,
  contadores: { PENDING: 1, CONFIRMED: 0, COMPLETED: 0, CANCELLED: 0 },
  ...overrides,
});

describe('appointmentsService', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(api);
    vi.clearAllMocks();
    mockGetState.mockReturnValue({ user: { token: 'test-token' } });
  });

  afterEach(() => mock.restore());

  // ── list ──────────────────────────────────────────────────────────────────

  describe('list', () => {
    it('calls GET /estabelecimento/{id}/agendamentos with no params', async () => {
      const page = makePage();
      mock.onGet('/estabelecimento/1/agendamentos').reply(200, page);

      const result = await appointmentsService.list(1);
      expect(result).toEqual(page);
    });

    it('appends query params when provided', async () => {
      const page = makePage();
      mock.onGet('/estabelecimento/1/agendamentos').reply((config) => {
        expect(config.params).toMatchObject({
          status: 'PENDING',
          dataInicio: '2026-12-01',
          dataFim: '2026-12-31',
          busca: 'maria',
          page: 0,
          size: 20,
        });
        return [200, page];
      });

      await appointmentsService.list(1, {
        status: 'PENDING',
        dataInicio: '2026-12-01',
        dataFim: '2026-12-31',
        busca: 'maria',
        page: 0,
        size: 20,
      });
    });

    it('omits optional params when not provided', async () => {
      mock.onGet('/estabelecimento/1/agendamentos').reply((config) => {
        expect(config.params).not.toHaveProperty('status');
        expect(config.params).not.toHaveProperty('busca');
        return [200, makePage()];
      });

      await appointmentsService.list(1, { page: 0, size: 20 });
    });
  });

  // ── confirmar ─────────────────────────────────────────────────────────────

  describe('confirmar', () => {
    it('calls PUT /{estId}/agendamentos/{agId}/confirmar', async () => {
      const item = makeItem({ status: 'CONFIRMED' });
      mock.onPut('/estabelecimento/1/agendamentos/5/confirmar').reply(200, item);

      const result = await appointmentsService.confirmar(1, 5);
      expect(result.status).toBe('CONFIRMED');
    });
  });

  // ── concluir ──────────────────────────────────────────────────────────────

  describe('concluir', () => {
    it('calls PUT /{estId}/agendamentos/{agId}/concluir', async () => {
      const item = makeItem({ status: 'COMPLETED' });
      mock.onPut('/estabelecimento/1/agendamentos/5/concluir').reply(200, item);

      const result = await appointmentsService.concluir(1, 5);
      expect(result.status).toBe('COMPLETED');
    });
  });

  // ── cancelar ──────────────────────────────────────────────────────────────

  describe('cancelar', () => {
    it('calls PUT /{estId}/agendamentos/{agId}/cancelar without justificativa', async () => {
      const item = makeItem({ status: 'CANCELLED' });
      mock.onPut('/estabelecimento/1/agendamentos/5/cancelar', {}).reply(200, item);

      const result = await appointmentsService.cancelar(1, 5);
      expect(result.status).toBe('CANCELLED');
    });

    it('sends justificativa in body when provided', async () => {
      const item = makeItem({ status: 'CANCELLED' });
      mock
        .onPut('/estabelecimento/1/agendamentos/5/cancelar', { justificativa: 'Imprevisto' })
        .reply(200, item);

      const result = await appointmentsService.cancelar(1, 5, 'Imprevisto');
      expect(result.status).toBe('CANCELLED');
    });
  });

  // ── confirmarLote ─────────────────────────────────────────────────────────

  describe('confirmarLote', () => {
    it('calls PUT /agendamentos/confirmar with ids array', async () => {
      const result: BatchTransitionResult = { atualizados: 2, ignorados: 0 };
      mock.onPut('/estabelecimento/1/agendamentos/confirmar', { ids: [2, 3] }).reply(200, result);

      const res = await appointmentsService.confirmarLote(1, [2, 3]);
      expect(res.atualizados).toBe(2);
    });
  });

  // ── cancelarLote ──────────────────────────────────────────────────────────

  describe('cancelarLote', () => {
    it('calls PUT /agendamentos/cancelar with ids array only', async () => {
      const result: BatchTransitionResult = { atualizados: 1, ignorados: 1 };
      mock.onPut('/estabelecimento/1/agendamentos/cancelar', { ids: [4] }).reply(200, result);

      const res = await appointmentsService.cancelarLote(1, [4]);
      expect(res.ignorados).toBe(1);
    });

    it('includes justificativa in body when provided', async () => {
      const result: BatchTransitionResult = { atualizados: 2, ignorados: 0 };
      mock
        .onPut('/estabelecimento/1/agendamentos/cancelar', {
          ids: [4, 5],
          justificativa: 'Fecharemos neste horário',
        })
        .reply(200, result);

      const res = await appointmentsService.cancelarLote(1, [4, 5], 'Fecharemos neste horário');
      expect(res.atualizados).toBe(2);
    });
  });

  // ── status helpers ────────────────────────────────────────────────────────

  describe('status helpers', () => {
    it('canConfirm: true only for PENDING', () => {
      expect(appointmentsService.canConfirm('PENDING')).toBe(true);
      expect(appointmentsService.canConfirm('CONFIRMED')).toBe(false);
      expect(appointmentsService.canConfirm('COMPLETED')).toBe(false);
      expect(appointmentsService.canConfirm('CANCELLED')).toBe(false);
    });

    it('canComplete: true for PENDING and CONFIRMED', () => {
      expect(appointmentsService.canComplete('PENDING')).toBe(true);
      expect(appointmentsService.canComplete('CONFIRMED')).toBe(true);
      expect(appointmentsService.canComplete('COMPLETED')).toBe(false);
      expect(appointmentsService.canComplete('CANCELLED')).toBe(false);
    });

    it('canCancel: true for PENDING and CONFIRMED only', () => {
      expect(appointmentsService.canCancel('PENDING')).toBe(true);
      expect(appointmentsService.canCancel('CONFIRMED')).toBe(true);
      expect(appointmentsService.canCancel('COMPLETED')).toBe(false);
      expect(appointmentsService.canCancel('CANCELLED')).toBe(false);
    });

    it('isActionable: true for PENDING and CONFIRMED', () => {
      expect(appointmentsService.isActionable('PENDING')).toBe(true);
      expect(appointmentsService.isActionable('CONFIRMED')).toBe(true);
      expect(appointmentsService.isActionable('COMPLETED')).toBe(false);
      expect(appointmentsService.isActionable('CANCELLED')).toBe(false);
    });
  });
});
