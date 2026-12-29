import publicApi from '@/lib/api/publicAxios';
import type { CreateBookingRequest, CreateBookingResponse, PublicEstablishment } from '@/features/scheduling/types';

const bookingService = {
  getBySlug: async (slug: string): Promise<PublicEstablishment> => {
    const response = await publicApi.get<PublicEstablishment>(
      `/estabelecimento/public/${slug}`,
    );
    return response.data;
  },

  create: async (data: CreateBookingRequest): Promise<CreateBookingResponse> => {
    const response = await publicApi.post<CreateBookingResponse>('/agendamento', data);
    return response.data;
  },
};

export default bookingService;
