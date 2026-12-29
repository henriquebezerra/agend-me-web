// ============================================================
// Application-wide Constants
// ============================================================

export const APP_NAME = 'AgendMe';
export const APP_DESCRIPTION = 'Plataforma de agendamento inteligente';

// API
export const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL ?? 'http://localhost:8082';
export const APP_URL = process.env.NEXT_PUBLIC_APP_URL ?? 'http://localhost:3000';
export const API_TIMEOUT = 10000; // 10s
export const NOTIFICATIONS_BASE_URL = process.env.NEXT_PUBLIC_NOTIFICATIONS_URL ?? 'http://localhost:8083';

// Subscription support contact (digits only: DDI+DDD+number, e.g. 5581999999999)
export const SUPORTE_WHATSAPP = process.env.NEXT_PUBLIC_SUPORTE_WHATSAPP ?? '';

export const SUBSCRIPTION_MONTHLY_PRICE = 12.9;

// Local Storage Keys
export const STORAGE_KEYS = {
  AUTH_TOKEN: '@agend-me-web:token',
  THEME: '@agend-me-web:theme',
  LANGUAGE: '@agend-me-web:language',
  BOOKING_CLIENT_INFO: 'agendme_cliente_info',
  SESSION_HINT: 'agendme_session',
  INSTALL_DISMISSED: 'agendme_install_dismissed',
  PUSH_DISMISSED: 'agendme_push_dismissed',
  PUSH_REGISTERED: 'agendme_push_registered',
} as const;

// Routes
export const ROUTES = {
  LOGIN: '/login',
  REGISTER: '/register',
  DASHBOARD: '/dashboard',
  APPOINTMENTS: '/dashboard/appointments',
  PROFILE: '/profile',
  ESTABLISHMENTS: '/establishments',
  NEW_ESTABLISHMENT: '/establishment/new-establishment',
  EDIT_ESTABLISHMENT: (id: number) => `/establishment/new-establishment?id=${id}`,
  ESTABLISHMENT_DETAIL: (id: number) => `/establishment/${id}`,
  ADMIN: '/admin',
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

