import type { BusinessHours } from '@/types/businessHours';

export interface PublicEstablishmentAddress {
  rua: string;
  numero: number;
  cidade: string;
  estado: string;
}

export interface PublicEstablishment {
  id: number;
  nome: string;
  slug: string;
  foto?: string;
  endereco?: PublicEstablishmentAddress;
  servicos: PublicService[];
  horarioFuncionamento: BusinessHours[];
}

export interface PublicService {
  id: number;
  titulo: string;
  descricao?: string | null;
  valor: number;
  duracaoMinutos: number;
}

export interface CreateBookingRequest {
  estabelecimento: { id: number };
  servico: { id: number };
  nome: string;
  contato: string;
  observacao?: string | null;
  status: 'PENDING';
  horaInicio: string;
  dataAgendamento: string;
}
