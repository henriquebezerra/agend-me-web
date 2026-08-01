import api from '@/lib/api/axios';
import type { BusinessHours } from '@/types/businessHours';

const businessHoursService = {
  getByEstabelecimento: async (idEstabelecimento: number): Promise<BusinessHours[]> => {
    const response = await api.get<BusinessHours[]>(
      `/horario-funcionamento/estabelecimento/${idEstabelecimento}`,
    );
    return response.data;
  },

  save: async (idEstabelecimento: number, horarios: BusinessHours[]): Promise<BusinessHours[]> => {
    const response = await api.post<BusinessHours[]>(
      `/horario-funcionamento/estabelecimento/${idEstabelecimento}`,
      horarios,
    );
    return response.data;
  },

  update: async (idEstabelecimento: number, horarios: BusinessHours[]): Promise<BusinessHours[]> => {
    const response = await api.put<BusinessHours[]>(
      `/horario-funcionamento/estabelecimento/${idEstabelecimento}`,
      horarios,
    );
    return response.data;
  },
};

export default businessHoursService;
