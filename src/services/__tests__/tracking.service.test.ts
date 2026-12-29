import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest';
import MockAdapter from 'axios-mock-adapter';
import type { PublicAppointment } from '@/features/scheduling/types';

vi.mock('@/localization/localization-manager', () => ({
  localization: { languageTag: 'pt-BR' },
}));

import publicApi from '@/lib/api/publicAxios';
import trackingService from '../tracking.service';

const makeAppointment = (overrides: Partial<PublicAppointment> = {}): PublicAppointment => ({
  id: 1,
  token: 'abc123',
  nomeCliente: 'Maria Silva',
  nomeEstabelecimento: 'Salão Teste',
  slugEstabelecimento: 'salao-teste',
  servico: { titulo: 'Corte', duracaoMinutos: 30, valor: 50 },
  status: 'PENDING',
  dataAgendamento: '2026-12-22',
  horaInicio: '09:00:00',
  horaFim: '09:30:00',
  podeCancelar: true,
  ...overrides,
});

describe('trackingService', () => {
  let mock: MockAdapter;

  beforeEach(() => {
    mock = new MockAdapter(publicApi);
    vi.clearAllMocks();
  });

  afterEach(() => mock.restore());

  describe('getByToken', () => {
    it('calls GET /publico/agendamentos/{token}', async () => {
      const appt = makeAppointment();
      mock.onGet('/publico/agendamentos/abc123').reply(200, appt);

      const result = await trackingService.getByToken('abc123');
      expect(result).toEqual(appt);
    });

    it('throws on 404 (invalid token)', async () => {
      mock.onGet('/publico/agendamentos/invalid').reply(404);

      await expect(trackingService.getByToken('invalid')).rejects.toThrow();
    });
  });

  describe('cancelar', () => {
    it('calls POST /publico/agendamentos/{token}/cancelar without justificativa', async () => {
      const cancelled = makeAppointment({ status: 'CANCELLED', canceladoPor: 'CLIENT' });
      mock
        .onPost('/publico/agendamentos/abc123/cancelar', {})
        .reply(200, cancelled);

      const result = await trackingService.cancelar('abc123');
      expect(result.status).toBe('CANCELLED');
      expect(result.canceladoPor).toBe('CLIENT');
    });

    it('calls POST with justificativa when provided', async () => {
      const cancelled = makeAppointment({ status: 'CANCELLED', canceladoPor: 'CLIENT' });
      mock
        .onPost('/publico/agendamentos/abc123/cancelar', { justificativa: 'Não posso comparecer' })
        .reply(200, cancelled);

      const result = await trackingService.cancelar('abc123', 'Não posso comparecer');
      expect(result.status).toBe('CANCELLED');
    });

    it('throws on error', async () => {
      mock.onPost('/publico/agendamentos/abc123/cancelar').reply(400);

      await expect(trackingService.cancelar('abc123')).rejects.toThrow();
    });
  });
});
