import api from '@/lib/api/axios';
import type { Service } from '@/types/service';

const servicoService = {
  getByEstabelecimento: async (estabelecimentoId: number): Promise<Service[]> => {
    const response = await api.get<Service[]>(`/servico/estabelecimento/${estabelecimentoId}`);
    return response.data;
  },
};

export default servicoService;
