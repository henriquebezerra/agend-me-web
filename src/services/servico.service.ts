import api from '@/lib/api/axios';
import type { Service } from '@/types/service';
import type { ServiceFormData } from '@/lib/validations';

const servicoService = {
  getByEstabelecimento: async (estabelecimentoId: number): Promise<Service[]> => {
    const response = await api.get<Service[]>(`/estabelecimento/${estabelecimentoId}/servicos`);
    return response.data;
  },

  create: async (estabelecimentoId: number, data: ServiceFormData): Promise<Service> => {
    const response = await api.post<Service>(`/estabelecimento/${estabelecimentoId}/servicos`, data);
    return response.data;
  },
};

export default servicoService;
