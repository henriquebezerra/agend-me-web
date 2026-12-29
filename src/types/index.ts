// ============================================================
// Global TypeScript Types & Interfaces
// ============================================================

export type SubscriptionStatus = 'TRIAL' | 'ATIVA' | 'BLOQUEADA';
export type UserRole = 'Admin' | 'Usuario';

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
  statusAssinatura?: SubscriptionStatus;
  vencimentoAssinatura?: string;
}
