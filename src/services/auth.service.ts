import api from '@/lib/api/axios';
import publicApi from '@/lib/api/publicAxios';
import { type User } from '@/types';

// ============================================================
// Auth Service — handles all authentication API calls
// ============================================================

interface LoginCredentials {
  email: string;
  password: string;
}

const authService = {
  login: async (credentials: LoginCredentials): Promise<User> => {
    const response = await api.post<User>('/auth/login', {
      email: credentials.email,
      senha: credentials.password,
    });
    return response.data;
  },

  // Access token is sent via Authorization header (request interceptor).
  // Refresh token is sent via HttpOnly cookie (withCredentials).
  logout: async (): Promise<void> => {
    await api.post('/auth/logout', null, {
      headers: { 'X-Requested-With': 'XMLHttpRequest' },
    });
  },

  forgotPassword: async (email: string): Promise<void> => {
    await publicApi.post('/auth/esqueci-senha', { email });
  },

  resetPassword: async (token: string, novaSenha: string): Promise<void> => {
    await publicApi.post('/auth/redefinir-senha', { token, novaSenha });
  },
};

export default authService;
