import api from '@/lib/api/axios';
import type { Establishment, EstablishmentForm } from '@/types/establishment';

const establishmentService = {
  getMyEstablishments: async (): Promise<Establishment[]> => {
    const response = await api.get<Establishment[]>(
      '/estabelecimento/usuario/meus-estabelecimentos',
    );
    return response.data;
  },

  create: async (payload: EstablishmentForm): Promise<Establishment> => {
    const response = await api.post<Establishment>('/estabelecimento', payload);
    return response.data;
  },

  delete: async (id: number): Promise<void> => {
    await api.delete(`/estabelecimento/${id}`);
  },

  uploadAvatar: async (id: number, file: File): Promise<void> => {
    const formData = new FormData();
    formData.append('filename', file.name);
    formData.append('mimetype', file.type);
    formData.append('file', file);
    formData.append('directory', 'avatar');
    await api.post(`/estabelecimento/${id}/avatar`, formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
  },
};

export default establishmentService;
