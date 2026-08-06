import api from '@/lib/api/axios';
import { type User } from '@/types';

export interface CreateUsuarioPayload {
  nome: string;
  email: string;
  password: string;
}

export interface UpdateUsuarioPayload {
  nome: string;
  email: string;
}


const usuarioService = {
  create: async (payload: CreateUsuarioPayload): Promise<User> => {
    const {password, ...rest} = payload;
    const response = await api.post<User>('/usuario', {
      ...rest,
      senha: payload.password,
    });
    return response.data;
  },

  update: async (payload: UpdateUsuarioPayload): Promise<User> => {
    const response = await api.put<User>('/usuario', payload);
    return response.data;
  },
};

export default usuarioService;
