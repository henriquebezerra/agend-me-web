import { z } from 'zod';
import type { TFunction } from 'i18next';

// ============================================================
// Auth Validations
// ============================================================

export const createLoginSchema = (t: TFunction) =>
  z.object({
    email: z.string().trim().min(1, t('validation.emailRequired')).email(t('validation.emailInvalid')),
    password: z.string().trim().min(1, t('validation.passwordRequired')),
  });

export const createRegisterSchema = (t: TFunction) =>
  z.object({
    nome: z
      .string()
      .min(2, t('validation.nameMin', { count: 2 }))
      .max(100, t('validation.nameMax')),
    email: z
      .string()
      .trim()
      .min(1, t('validation.emailRequired'))
      .email(t('validation.emailInvalid'))
      .refine((val) => /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(val), t('validation.emailInvalid')),
    password: z
      .string()
      .min(8, t('validation.passwordMin', { count: 8 }))
      .max(72, t('validation.passwordMax'))
      .regex(/[A-Z]/, t('validation.passwordUppercase'))
      .regex(/[0-9]/, t('validation.passwordNumber')),
    confirmPassword: z.string().min(1, t('validation.confirmPasswordRequired')),
  })
  .superRefine(({ password, confirmPassword }, ctx) => {
    if (password !== confirmPassword) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        message: t('validation.passwordMismatch'),
        path: ['confirmPassword'],
      });
    }
  });

// ============================================================
// Establishment Validations
// ============================================================

export const createEstablishmentSchema = (t: TFunction) =>
  z.object({
    nome: z
      .string()
      .min(2, t('validation.nameMin', { count: 2 }))
      .max(100, t('validation.nameMax')),
    slug: z
      .string()
      .min(3, t('validation.slugMin'))
      .regex(/^[a-z0-9-]+$/, t('validation.slugInvalid')),
    codigoInternacional: z
      .string()
      .min(2, t('validation.codigoInternacionalRequired'))
      .max(4, t('validation.codigoInternacionalInvalid'))
      .regex(/^\+[0-9]{1,3}$/, t('validation.codigoInternacionalInvalid')),
    telefone: z
      .string()
      .min(1, t('validation.telefoneRequired'))
      .refine((v) => v.replace(/\D/g, '').length === 11, { message: t('validation.telefoneInvalid') }),
    logradouro: z.string().min(2, t('validation.streetMin')).max(100, t('validation.streetMax')),
    bairro: z
      .string()
      .min(2, t('validation.neighborhoodMin'))
      .max(100, t('validation.neighborhoodMax')),
    numero: z
      .string()
      .min(1, t('validation.numberPositive'))
      .refine((v) => /^\d+$/.test(v) && Number(v) > 0, { message: t('validation.numberPositive') }),
    cidade: z.string().min(2, t('validation.cityMin')).max(50, t('validation.cityMax')),
    estado: z.string().length(2, t('validation.stateLength')),
    complemento: z
      .string()
      .max(250, t('validation.complementMax'))
      .optional()
      .or(z.literal('')),
    avatar: z.instanceof(File).optional(),
  });

export type EstablishmentFormData = z.infer<ReturnType<typeof createEstablishmentSchema>>;

// ============================================================
// Appointment Validations
// ============================================================

export const createAppointmentSchema = (t: TFunction) =>
  z.object({
    clientId: z.string().min(1, t('validation.clientRequired')),
    serviceId: z.string().min(1, t('validation.serviceRequired')),
    professionalId: z.string().min(1, t('validation.professionalRequired')),
    date: z.string().min(1, t('validation.dateRequired')),
    time: z.string().min(1, t('validation.timeRequired')),
    notes: z.string().optional(),
  });

// ============================================================
// Client Validations
// ============================================================

export const createClientSchema = (t: TFunction) =>
  z.object({
    name: z.string().min(2, t('validation.nameMin', { count: 2 })),
    email: z.string().email(t('validation.emailInvalid')).optional().or(z.literal('')),
    phone: z
      .string()
      .min(10, t('validation.phoneInvalid'))
      .max(15, t('validation.phoneInvalid'))
      .regex(/^[\d\s\(\)\-\+]+$/, t('validation.phoneInvalid')),
    notes: z.string().optional(),
  });

// ============================================================
// Service Validations
// ============================================================

export const createServiceSchema = (t: TFunction) =>
  z.object({
    titulo: z
      .string()
      .trim()
      .min(1, t('validation.serviceTitleRequired'))
      .max(30, t('validation.serviceTitleMax')),
    descricao: z.string().max(70, t('validation.serviceDescriptionMax')).optional().or(z.literal('')),
    valor: z
      .number({ error: t('validation.servicePriceInvalid') })
      .positive(t('validation.servicePricePositive'))
      .max(999999.99, t('validation.servicePriceMax'))
      .refine(
        v => {
          const s = v.toString();
          const dot = s.indexOf('.');
          return dot === -1 || s.length - dot - 1 <= 2;
        },
        t('validation.servicePriceDecimals'),
      ),
    duracaoMinutos: z
      .number({ error: t('validation.serviceDurationInvalid') })
      .int(t('validation.serviceDurationInteger'))
      .min(1, t('validation.serviceDurationPositive'))
      .max(1440, t('validation.serviceDurationMax')),
  });

// ============================================================
// Booking Client Validations (public flow)
// ============================================================

export const createBookingClientSchema = (t: TFunction) =>
  z.object({
    nome: z
      .string()
      .trim()
      .min(1, t('bookingPage.confirmSheet.nameInvalid'))
      .refine(
        v => v.trim().split(/\s+/).filter(Boolean).length >= 2 || v.trim().length >= 3,
        { message: t('bookingPage.confirmSheet.nameInvalid') },
      ),
    whatsapp: z
      .string()
      .min(1, t('validation.phoneInvalid'))
      .refine(v => v.replace(/\D/g, '').length >= 10, { message: t('validation.phoneInvalid') }),
    observacao: z.string().max(150).optional().or(z.literal('')),
  });

export type LoginFormData = z.infer<ReturnType<typeof createLoginSchema>>;
export type RegisterFormData = z.infer<ReturnType<typeof createRegisterSchema>>;
export type AppointmentFormData = z.infer<ReturnType<typeof createAppointmentSchema>>;
export type ClientFormData = z.infer<ReturnType<typeof createClientSchema>>;
export type ServiceFormData = z.infer<ReturnType<typeof createServiceSchema>>;
export type BookingClientFormData = z.infer<ReturnType<typeof createBookingClientSchema>>;
