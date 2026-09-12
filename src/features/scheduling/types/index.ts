import type { BusinessHours } from '@/types/businessHours';

export interface PublicEstablishment {
  id: number;
  nome: string;
  slug: string;
  descricao?: string;
  foto?: string;
  servicos: PublicService[];
  horarioFuncionamento: BusinessHours[];
}

export interface PublicService {
  id: number;
  titulo: string;
  valor: number;
  duracaoMinutos: number;
}
