import api from '@/lib/api/axios';
import type { SubscriptionStatus, UserRole } from '@/types';

export interface AdminUserItem {
  id: number;
  nome: string;
  email: string;
  role: UserRole;
  statusAssinatura: SubscriptionStatus;
  vencimentoAssinatura: string;
}

export interface AdminUsersPage {
  itens: AdminUserItem[];
  total: number;
  pagina: number;
  tamanho: number;
}

const adminService = {
  listUsers: async (params: {
    busca?: string;
    pagina?: number;
    tamanho?: number;
  }): Promise<AdminUsersPage> => {
    const response = await api.get<AdminUsersPage>('/admin/usuarios', { params });
    return response.data;
  },

  ativar: async (id: number): Promise<AdminUserItem> => {
    const response = await api.post<AdminUserItem>(`/admin/usuarios/${id}/ativar`);
    return response.data;
  },

  bloquear: async (id: number): Promise<AdminUserItem> => {
    const response = await api.post<AdminUserItem>(`/admin/usuarios/${id}/bloquear`);
    return response.data;
  },
};

export default adminService;
