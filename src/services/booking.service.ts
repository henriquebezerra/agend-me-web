import publicApi from '@/lib/api/publicAxios';
import type { CreateBookingRequest, PublicEstablishment } from '@/features/scheduling/types';

const bookingService = {
  getBySlug: async (slug: string): Promise<PublicEstablishment> => {
    const response = await publicApi.get<PublicEstablishment>(
      `/estabelecimento/public/${slug}`,
    );
    return response.data;
  },

  create: async (data: CreateBookingRequest): Promise<void> => {
    await publicApi.post('/agendamento', data);
  },
};

export default bookingService;
