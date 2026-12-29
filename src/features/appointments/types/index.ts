// ============================================================
// Appointment Dashboard — Domain Types (matches API response)
// ============================================================

export type AppointmentStatus = 'PENDING' | 'CONFIRMED' | 'COMPLETED' | 'CANCELLED';

export interface AppointmentService {
  id: number;
  titulo: string;
  descricao?: string;
  valor: number;
  duracaoMinutos: number;
}

export interface AppointmentListItem {
  id: number;
  nomeCliente: string;
  contato: string;
  observacao?: string;
  status: AppointmentStatus;
  dataAgendamento: string; // "2026-12-22"
  horaInicio: string;      // "09:00:00"
  horaFim: string;         // "09:30:00"
  criadoEm: string;        // "2026-12-21T15:42:00"
  servico: AppointmentService;
  canceladoPor?: 'ESTABELECIMENTO' | 'CLIENTE';
  justificativaCancelamento?: string;
}

export interface AppointmentCounters {
  PENDING: number;
  CONFIRMED: number;
  COMPLETED: number;
  CANCELLED: number;
}

export interface AppointmentPage {
  itens: AppointmentListItem[];
  pagina: number;
  tamanhoPagina: number;
  totalItens: number;
  totalPaginas: number;
  contadores: AppointmentCounters;
}

export interface BatchTransitionResult {
  atualizados: number;
  ignorados: number;
}

// Query params for the listing endpoint
export interface AppointmentListParams {
  status?: AppointmentStatus;
  dataInicio?: string;
  dataFim?: string;
  busca?: string;
  page?: number;
  size?: number;
}
