import publicApi from '@/lib/api/publicAxios';
import type { PublicAppointment } from '@/features/scheduling/types';

const trackingService = {
  getByToken: async (token: string): Promise<PublicAppointment> => {
    const response = await publicApi.get<PublicAppointment>(`/publico/agendamentos/${token}`);
    return response.data;
  },

  cancelar: async (token: string, justificativa?: string): Promise<PublicAppointment> => {
    const response = await publicApi.post<PublicAppointment>(
      `/publico/agendamentos/${token}/cancelar`,
      justificativa ? { justificativa } : {},
    );
    return response.data;
  },
};

export default trackingService;
