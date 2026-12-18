import { type ClassValue, clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';
import { API_BASE_URL } from '@/constants';
import type { BusinessDay, ShiftError } from '@/types/businessHours';

/**
 * Merges Tailwind CSS classes safely, resolving conflicts.
 * Usage: cn('px-2 py-1', condition && 'bg-blue-500', 'text-sm')
 */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}

/**
 * Formats a number as BRL currency.
 */
export function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(value);
}

/**
 * Formats a Brazilian phone number.
 */
export function formatPhone(phone: string): string {
  const cleaned = phone.replace(/\D/g, '');
  if (cleaned.length === 11) {
    return cleaned.replace(/(\d{2})(\d{5})(\d{4})/, '($1) $2-$3');
  }
  return cleaned.replace(/(\d{2})(\d{4})(\d{4})/, '($1) $2-$3');
}

/**
 * Formats a CPF number.
 */
export function formatCPF(cpf: string): string {
  const cleaned = cpf.replace(/\D/g, '');
  return cleaned.replace(/(\d{3})(\d{3})(\d{3})(\d{2})/, '$1.$2.$3-$4');
}

/**
 * Truncates a string to a given length.
 */
export function truncate(str: string, maxLength: number): string {
  if (str.length <= maxLength) return str;
  return `${str.slice(0, maxLength)}...`;
}

/**
 * Returns initials from a full name (e.g., "João Silva" → "JS").
 */
export function getInitials(name: string): string {
  return name
    .split(' ')
    .map((n) => n[0])
    .slice(0, 2)
    .join('')
    .toUpperCase();
}

/**
 * Delays execution for a given number of milliseconds.
 */
export function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Returns true if the code is running on the server side.
 */
export const isServer = typeof window === 'undefined';

export function getEstablishmentAvatarUrl(uuidStorage: string, avatar: string): string {
  return `${API_BASE_URL}/storage-s3/download/${uuidStorage}/avatar/${avatar}`;
}

export function getUserAvatarUrl(avatar: string): string {
  return `${API_BASE_URL}/storage-s3/download/${avatar}`;
}

export const DIAL_CODES: Record<string, string> = {
  BR: '+55', US: '+1', CA: '+1', PT: '+351', GB: '+44',
  DE: '+49', FR: '+33', IT: '+39', ES: '+34', MX: '+52',
  AR: '+54', CL: '+56', CO: '+57', PE: '+51', JP: '+81',
  CN: '+86', IN: '+91', AU: '+61',
};

export const DEFAULT_BUSINESS_HOURS = [
  { diaSemana: 0, ativo: false, turnos: [{ id: null, horaInicio: '08:00', horaFim: '12:00' }] },
  { diaSemana: 1, ativo: true,  turnos: [{ id: null, horaInicio: '08:00', horaFim: '12:00' }, { id: null, horaInicio: '13:30', horaFim: '18:00' }] },
  { diaSemana: 2, ativo: true,  turnos: [{ id: null, horaInicio: '08:00', horaFim: '12:00' }, { id: null, horaInicio: '13:30', horaFim: '18:00' }] },
  { diaSemana: 3, ativo: true,  turnos: [{ id: null, horaInicio: '08:00', horaFim: '12:00' }, { id: null, horaInicio: '13:30', horaFim: '18:00' }] },
  { diaSemana: 4, ativo: true,  turnos: [{ id: null, horaInicio: '08:00', horaFim: '12:00' }, { id: null, horaInicio: '13:30', horaFim: '18:00' }] },
  { diaSemana: 5, ativo: true,  turnos: [{ id: null, horaInicio: '08:00', horaFim: '12:00' }, { id: null, horaInicio: '13:30', horaFim: '18:00' }] },
  { diaSemana: 6, ativo: true,  turnos: [{ id: null, horaInicio: '08:00', horaFim: '12:00' }, { id: null, horaInicio: '13:30', horaFim: '18:00' }] },
];

function isValidTime(value: string | null | undefined): boolean {
  if (!value || !/^\d{2}:\d{2}(:\d{2})?$/.test(value)) return false;
  const [hh, mm] = value.split(':').map(Number);
  return hh >= 0 && hh <= 23 && mm >= 0 && mm <= 59;
}

export function validateBusinessHours(days: BusinessDay[]): ShiftError[][] {
  return days.map((dia) => {
    if (!dia.ativo) return dia.turnos.map(() => ({}));

    const errors: ShiftError[] = dia.turnos.map(() => ({}));

    dia.turnos.forEach((turno, i) => {
      if (!turno.horaInicio) {
        errors[i].horaInicio = 'establishment.errorShiftStartRequired';
      } else if (!isValidTime(turno.horaInicio)) {
        errors[i].horaInicio = 'establishment.errorShiftInvalidTime';
      }

      if (!turno.horaFim) {
        errors[i].horaFim = 'establishment.errorShiftEndRequired';
      } else if (!isValidTime(turno.horaFim)) {
        errors[i].horaFim = 'establishment.errorShiftInvalidTime';
      }

      if (!errors[i].horaInicio && !errors[i].horaFim) {
        if (turno.horaFim! === turno.horaInicio!) {
          errors[i].horaFim = 'establishment.errorShiftEqualTimes';
        } else if (turno.horaFim! < turno.horaInicio!) {
          errors[i].horaFim = 'establishment.errorShiftEndBeforeStart';
        }
      }
    });

    dia.turnos.forEach((turnoJ, j) => {
      if (errors[j].horaInicio || errors[j].horaFim) return;
      for (let i = 0; i < j; i++) {
        if (errors[i].horaInicio || errors[i].horaFim) continue;
        if (turnoJ.horaInicio! <= dia.turnos[i].horaFim!) {
          errors[j].overlap = `establishment.errorShiftOverlap:${i + 1}`;
          break;
        }
      }
    });

    return errors;
  });
}

export function generateSlug(name: string): string {
  return name
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .replace(/^-|-$/g, '');
}

export function normalizeTimeValue(value: string | null | undefined): string | null {
  if (value == null) return null;
  // 08:00:00 → 08:00
  if (/^\d{2}:\d{2}:\d{2}$/.test(value)) return value.slice(0, 5);
  // 0800 → 08:00
  if (/^\d{4}$/.test(value)) return `${value.slice(0, 2)}:${value.slice(2)}`;
  // 8:00 → 08:00
  if (/^\d:\d{2}$/.test(value)) return `0${value}`;
  return value;
}

export function applyPhoneMask(value: string): string {
  const digits = value.replace(/\D/g, '').slice(0, 11);
  if (!digits.length) return '';
  let result = '(' + digits.slice(0, 2);
  if (digits.length > 2) result += ')' + digits.slice(2, 3);
  if (digits.length > 3) result += '.' + digits.slice(3, 7);
  if (digits.length > 7) result += '-' + digits.slice(7, 11);
  return result;
}
