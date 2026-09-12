import publicApi from '@/lib/api/publicAxios';
import type { PublicEstablishment } from '@/features/scheduling/types';

const bookingService = {
  getBySlug: async (slug: string): Promise<PublicEstablishment> => {
    const response = await publicApi.get<PublicEstablishment>(
      `/estabelecimento/public/${slug}`,
    );
    return response.data;
  },
};

export default bookingService;
