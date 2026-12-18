import api from '@/lib/api/axios';
import { type User } from '@/types';

// ============================================================
// Auth Service — handles all authentication API calls
// ============================================================

export interface LoginCredentials {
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

  me: async (): Promise<User> => {
    const response = await api.get<User>('/auth/me');
    return response.data;
  },
};

export default authService;
