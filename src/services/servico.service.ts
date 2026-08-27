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

  update: async (estabelecimentoId: number, id: number, data: ServiceFormData): Promise<Service> => {
    const response = await api.put<Service>(`/estabelecimento/${estabelecimentoId}/servicos/${id}`, data);
    return response.data;
  },

  delete: async (estabelecimentoId: number, id: number): Promise<void> => {
    await api.delete(`/estabelecimento/${estabelecimentoId}/servicos/${id}`);
  },
};

export default servicoService;
