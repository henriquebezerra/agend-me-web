// ============================================================
// Application-wide Constants
// ============================================================

export const APP_NAME = 'AgendMe';
export const APP_DESCRIPTION = 'Plataforma de agendamento inteligente';
export const APP_VERSION = '0.1.0';

// API
export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8082';
export const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000';
export const API_TIMEOUT = 10000; // 10s

// Pagination
export const DEFAULT_PAGE = 1;
export const DEFAULT_PAGE_SIZE = 10;

// Date/Time
export const DATE_FORMAT = 'dd/MM/yyyy';
export const TIME_FORMAT = 'HH:mm';
export const DATETIME_FORMAT = `${DATE_FORMAT} ${TIME_FORMAT}`;

// Local Storage Keys
export const STORAGE_KEYS = {
  AUTH_TOKEN: '@agend-me-web:token',
  REFRESH_TOKEN: '@agend-me-web:refresh_token',
  USER: '@agend-me-web:user',
  THEME: '@agend-me-web:theme',
  LANGUAGE: '@agend-me-web:language',
  BOOKING_CLIENT_INFO: 'agendme_cliente_info',
  SESSION_HINT: 'agendme_session',
} as const;

// Routes
export const ROUTES = {
  HOME: '/',
  LOGIN: '/login',
  REGISTER: '/register',
  DASHBOARD: '/dashboard',
  SCHEDULING: '/dashboard/scheduling',
  APPOINTMENTS: '/dashboard/appointments',
  CLIENTS: '/dashboard/clients',
  SETTINGS: '/dashboard/settings',
  PROFILE: '/profile',
  NEW_ESTABLISHMENT: '/establishment/new-establishment',
  EDIT_ESTABLISHMENT: (id: number) => `/establishment/new-establishment?id=${id}`,
  ESTABLISHMENT_DETAIL: (id: number) => `/establishment/${id}`,
  BOOKING: (slug: string) => `/agendar/${slug}`,
} as const;

// Status Labels
export const APPOINTMENT_STATUS = {
  PENDING: 'pending',
  CONFIRMED: 'confirmed',
  CANCELLED: 'cancelled',
  COMPLETED: 'completed',
  NO_SHOW: 'no_show',
} as const;


export const ESTADOS_BR = [
  { value: 'AC', label: 'Acre' },
  { value: 'AL', label: 'Alagoas' },
  { value: 'AP', label: 'Amapá' },
  { value: 'AM', label: 'Amazonas' },
  { value: 'BA', label: 'Bahia' },
  { value: 'CE', label: 'Ceará' },
  { value: 'DF', label: 'Distrito Federal' },
  { value: 'ES', label: 'Espírito Santo' },
  { value: 'GO', label: 'Goiás' },
  { value: 'MA', label: 'Maranhão' },
  { value: 'MT', label: 'Mato Grosso' },
  { value: 'MS', label: 'Mato Grosso do Sul' },
  { value: 'MG', label: 'Minas Gerais' },
  { value: 'PA', label: 'Pará' },
  { value: 'PB', label: 'Paraíba' },
  { value: 'PR', label: 'Paraná' },
  { value: 'PE', label: 'Pernambuco' },
  { value: 'PI', label: 'Piauí' },
  { value: 'RJ', label: 'Rio de Janeiro' },
  { value: 'RN', label: 'Rio Grande do Norte' },
  { value: 'RS', label: 'Rio Grande do Sul' },
  { value: 'RO', label: 'Rondônia' },
  { value: 'RR', label: 'Roraima' },
  { value: 'SC', label: 'Santa Catarina' },
  { value: 'SP', label: 'São Paulo' },
  { value: 'SE', label: 'Sergipe' },
  { value: 'TO', label: 'Tocantins' },
] as const;

export type AppointmentStatus = (typeof APPOINTMENT_STATUS)[keyof typeof APPOINTMENT_STATUS];
