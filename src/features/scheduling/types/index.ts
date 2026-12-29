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
  aceitaAgendamentos?: boolean;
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
  horaInicio: string;
  dataAgendamento: string;
}

export interface CreateBookingResponse {
  tokenAcompanhamento: string;
}

export type PublicAppointmentStatus = 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';
export type CancelledBy = 'ESTABELECIMENTO' | 'CLIENTE';

export interface PublicAppointment {
  token: string;
  nomeCliente: string;
  estabelecimento: {
    nome: string;
    slug: string;
  };
  servico: {
    titulo: string;
    valor: number;
  };
  status: PublicAppointmentStatus;
  dataAgendamento: string;
  horaInicio: string;
  horaFim: string;
  podeCancelar: boolean;
  canceladoPor?: CancelledBy;
  justificativaCancelamento?: string;
}
