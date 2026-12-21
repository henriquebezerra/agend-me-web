import api from '@/lib/api/axios';
import type { Establishment, EstablishmentRequest } from '@/types/establishment';

const establishmentService = {
  getMyEstablishments: async (): Promise<Establishment[]> => {
    const response = await api.get<Establishment[]>(
      '/estabelecimento/usuario/meus-estabelecimentos',
    );
    return response.data;
  },

  getById: async (id: number): Promise<Establishment> => {
    const response = await api.get<Establishment>(`/estabelecimento/${id}`);
    return response.data;
  },

  create: async (payload: EstablishmentRequest): Promise<Establishment> => {
    const response = await api.post<Establishment>('/estabelecimento', payload);
    return response.data;
  },

  update: async (id: number, payload: EstablishmentRequest): Promise<Establishment> => {
    const response = await api.put<Establishment>(`/estabelecimento/${id}`, payload);
    return response.data;
  },

  delete: async (id: number): Promise<void> => {
    await api.delete(`/estabelecimento/${id}`);
  },

  checkSlug: async (slug: string, excludeId?: number): Promise<{ available: boolean }> => {
    const params = new URLSearchParams({ slug });
    if (excludeId !== undefined) params.set('excludeId', String(excludeId));
    const response = await api.get<{ available: boolean }>(
      `/estabelecimento/slug/check?${params.toString()}`,
    );
    return response.data;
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
