// ============================================================
// Global TypeScript Types & Interfaces
// ============================================================

export interface User {
  id: number;
  nome: string;
  email: string;
  avatar?: string;
  role: UserRole;
  token?: string;
  senha?: string | null;
  dataExpiracao?: string;
  exp?: number;
}

export type UserRole = 'Admin';
