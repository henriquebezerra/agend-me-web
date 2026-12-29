import api from '@/lib/api/axios';
import type {
  AppointmentListItem,
  AppointmentListParams,
  AppointmentPage,
  AppointmentStatus,
  BatchTransitionResult,
} from '@/features/appointments/types';

const appointmentsService = {
  list: async (
    estabelecimentoId: number,
    params: AppointmentListParams = {},
  ): Promise<AppointmentPage> => {
    const queryParams: Record<string, string | number> = {};
    if (params.status) queryParams.status = params.status;
    if (params.dataInicio) queryParams.dataInicio = params.dataInicio;
    if (params.dataFim) queryParams.dataFim = params.dataFim;
    if (params.busca) queryParams.busca = params.busca;
    if (params.page !== undefined) queryParams.page = params.page;
    if (params.size !== undefined) queryParams.size = params.size;

    const response = await api.get<AppointmentPage>(
      `/estabelecimento/${estabelecimentoId}/agendamentos`,
      { params: queryParams },
    );
    return response.data;
  },

  confirmar: async (
    estabelecimentoId: number,
    agendamentoId: number,
  ): Promise<AppointmentListItem> => {
    const response = await api.put<AppointmentListItem>(
      `/estabelecimento/${estabelecimentoId}/agendamentos/${agendamentoId}/confirmar`,
    );
    return response.data;
  },

  concluir: async (
    estabelecimentoId: number,
    agendamentoId: number,
  ): Promise<AppointmentListItem> => {
    const response = await api.put<AppointmentListItem>(
      `/estabelecimento/${estabelecimentoId}/agendamentos/${agendamentoId}/concluir`,
    );
    return response.data;
  },

  cancelar: async (
    estabelecimentoId: number,
    agendamentoId: number,
    justificativa?: string,
  ): Promise<AppointmentListItem> => {
    const response = await api.put<AppointmentListItem>(
      `/estabelecimento/${estabelecimentoId}/agendamentos/${agendamentoId}/cancelar`,
      justificativa ? { justificativa } : {},
    );
    return response.data;
  },

  confirmarLote: async (
    estabelecimentoId: number,
    ids: number[],
  ): Promise<BatchTransitionResult> => {
    const response = await api.put<BatchTransitionResult>(
      `/estabelecimento/${estabelecimentoId}/agendamentos/confirmar`,
      { ids },
    );
    return response.data;
  },

  concluirLote: async (
    estabelecimentoId: number,
    ids: number[],
  ): Promise<BatchTransitionResult> => {
    const response = await api.put<BatchTransitionResult>(
      `/estabelecimento/${estabelecimentoId}/agendamentos/concluir`,
      { ids },
    );
    return response.data;
  },

  cancelarLote: async (
    estabelecimentoId: number,
    ids: number[],
    justificativa?: string,
  ): Promise<BatchTransitionResult> => {
    const response = await api.put<BatchTransitionResult>(
      `/estabelecimento/${estabelecimentoId}/agendamentos/cancelar`,
      justificativa ? { ids, justificativa } : { ids },
    );
    return response.data;
  },

  canConfirm: (status: AppointmentStatus) => status === 'PENDING',
  canComplete: (status: AppointmentStatus) => status === 'PENDING' || status === 'CONFIRMED',
  canCancel: (status: AppointmentStatus) =>
    status === 'PENDING' || status === 'CONFIRMED',
  isActionable: (status: AppointmentStatus) =>
    status === 'PENDING' || status === 'CONFIRMED',
};

export default appointmentsService;
