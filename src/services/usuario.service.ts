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

export interface ChangePasswordPayload {
  senhaAtual: string;
  novaSenha: string;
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

  changePassword: async (payload: ChangePasswordPayload): Promise<void> => {
    await api.put('/usuario/senha', payload);
  },

  uploadAvatar: async (file: File): Promise<User> => {
    const formData = new FormData();
    formData.append('filename', file.name);
    formData.append('mimetype', file.type);
    formData.append('file', file);
    formData.append('directory', 'avatar');
    const response = await api.patch<User>('/usuario/avatar', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
    });
    return response.data;
  },
};

export default usuarioService;
