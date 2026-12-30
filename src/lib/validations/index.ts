import { z } from 'zod';
import type { TFunction } from 'i18next';

// ============================================================
// Shared email helpers
// ============================================================

const EMAIL_TLD_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const isValidEmailFormat = (email: string): boolean =>
  EMAIL_TLD_RE.test(email.trim());

const emailField = (t: TFunction) =>
  z.string()
    .trim()
    .min(1, t('validation.emailRequired'))
    .email(t('validation.emailInvalid'))
    .refine(isValidEmailFormat, t('validation.emailInvalid'));

// ============================================================
// Auth Validations
// ============================================================

export const createLoginSchema = (t: TFunction) =>
  z.object({
    email: emailField(t),
    password: z.string().trim().min(1, t('validation.passwordRequired')),
  });

export const createRegisterSchema = (t: TFunction) =>
  z.object({
    nome: z
      .string()
      .min(2, t('validation.nameMin', { count: 2 }))
      .max(100, t('validation.nameMax')),
    email: emailField(t),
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

export const SLUG_RESERVED_WORDS = [
  'login', 'agendar', 'dashboard', 'establishment', 'profile',
  'api', 'admin', 'register', 'cadastro', 'auth', 'public', 'storage-s3',
];

const AVATAR_ALLOWED_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const AVATAR_MAX_BYTES = 5 * 1024 * 1024;

export const createEstablishmentSchema = (t: TFunction) =>
  z.object({
    nome: z
      .string()
      .trim()
      .min(2, t('validation.nameMin', { count: 2 }))
      .max(100, t('validation.nameMax')),
    slug: z
      .string()
      .min(3, t('validation.slugMin'))
      .max(50, t('validation.slugMax'))
      .regex(/^[a-z0-9-]+$/, t('validation.slugInvalid'))
      .refine(
        (v) => !/-{2,}/.test(v) && !v.startsWith('-') && !v.endsWith('-'),
        { message: t('validation.slugHyphens') },
      )
      .refine(
        (v) => !SLUG_RESERVED_WORDS.includes(v),
        { message: t('validation.slugReserved') },
      ),
    codigoInternacional: z
      .string()
      .min(2, t('validation.codigoInternacionalRequired'))
      .max(4, t('validation.codigoInternacionalInvalid'))
      .regex(/^\+[0-9]{1,3}$/, t('validation.codigoInternacionalInvalid')),
    telefone: z
      .string()
      .min(1, t('validation.telefoneRequired'))
      .refine((v) => v.replace(/\D/g, '').length === 11, { message: t('validation.telefoneInvalid') }),
    capacidadeSimultanea: z
      .number({ error: t('validation.capacidadeInteger') })
      .int(t('validation.capacidadeInteger'))
      .min(1, t('validation.capacidadeMin'))
      .max(20, t('validation.capacidadeMax')),
    logradouro: z.string().trim().min(2, t('validation.streetMin')).max(100, t('validation.streetMax')),
    bairro: z
      .string()
      .trim()
      .min(2, t('validation.neighborhoodMin'))
      .max(100, t('validation.neighborhoodMax')),
    numero: z
      .string()
      .min(1, t('validation.numberPositive'))
      .refine((v) => /^\d+$/.test(v) && Number(v) > 0, { message: t('validation.numberPositive') }),
    cidade: z.string().trim().min(2, t('validation.cityMin')).max(50, t('validation.cityMax')),
    estado: z.string().length(2, t('validation.stateLength')),
    complemento: z
      .string()
      .max(250, t('validation.complementMax'))
      .optional()
      .or(z.literal('')),
    avatar: z
      .instanceof(File)
      .refine((f) => AVATAR_ALLOWED_TYPES.includes(f.type), { message: t('validation.avatarType') })
      .refine((f) => f.size <= AVATAR_MAX_BYTES, { message: t('validation.avatarSize') })
      .optional(),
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

// ============================================================
// Change Password Validations
// ============================================================

export const createChangePasswordSchema = (t: TFunction) =>
  z
    .object({
      senhaAtual: z.string().min(1, t('validation.passwordRequired')),
      novaSenha: z
        .string()
        .min(8, t('validation.passwordMin', { count: 8 }))
        .max(72, t('validation.passwordMax'))
        .regex(/[A-Z]/, t('validation.passwordUppercase'))
        .regex(/[0-9]/, t('validation.passwordNumber')),
      confirmaNovaSenha: z.string().min(1, t('validation.confirmPasswordRequired')),
    })
    .superRefine(({ novaSenha, confirmaNovaSenha }, ctx) => {
      if (novaSenha !== confirmaNovaSenha) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: t('validation.passwordMismatch'),
          path: ['confirmaNovaSenha'],
        });
      }
    });

// ============================================================
// Forgot / Reset Password Validations
// ============================================================

export const createForgotPasswordSchema = (t: TFunction) =>
  z.object({
    email: emailField(t),
  });

export const createResetPasswordSchema = (t: TFunction) =>
  z
    .object({
      novaSenha: z
        .string()
        .min(8, t('validation.passwordMin', { count: 8 }))
        .max(72, t('validation.passwordMax'))
        .regex(/[A-Z]/, t('validation.passwordUppercase'))
        .regex(/[0-9]/, t('validation.passwordNumber')),
      confirmaNovaSenha: z.string().min(1, t('validation.confirmPasswordRequired')),
    })
    .superRefine(({ novaSenha, confirmaNovaSenha }, ctx) => {
      if (novaSenha !== confirmaNovaSenha) {
        ctx.addIssue({
          code: z.ZodIssueCode.custom,
          message: t('validation.passwordMismatch'),
          path: ['confirmaNovaSenha'],
        });
      }
    });

export type ForgotPasswordFormData = z.infer<ReturnType<typeof createForgotPasswordSchema>>;
export type ResetPasswordFormData = z.infer<ReturnType<typeof createResetPasswordSchema>>;

export type LoginFormData = z.infer<ReturnType<typeof createLoginSchema>>;
export type RegisterFormData = z.infer<ReturnType<typeof createRegisterSchema>>;
export type ChangePasswordFormData = z.infer<ReturnType<typeof createChangePasswordSchema>>;
export type AppointmentFormData = z.infer<ReturnType<typeof createAppointmentSchema>>;
export type ClientFormData = z.infer<ReturnType<typeof createClientSchema>>;
export type ServiceFormData = z.infer<ReturnType<typeof createServiceSchema>>;
export type BookingClientFormData = z.infer<ReturnType<typeof createBookingClientSchema>>;
