'use client';

import { useEffect, useState, useMemo } from 'react';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { X } from 'lucide-react';
import { format } from 'date-fns';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { useLocalStorage } from '@/hooks/useLocalStorage';
import { createBookingClientSchema, type BookingClientFormData } from '@/lib/validations';
import { STORAGE_KEYS } from '@/constants';
import type { PublicService } from '@/features/scheduling/types';

// ============================================================
// Phone mask — (DD) DDDDD-DDDD (11 digits) or (DD) DDDD-DDDD (10)
// ============================================================

function maskPhone(raw: string): string {
  const digits = raw.replace(/\D/g, '').slice(0, 11);
  if (digits.length === 0) return '';
  if (digits.length <= 2) return `(${digits}`;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

// ============================================================

interface StoredClientInfo {
  nome: string;
  whatsapp: string;
}

interface BookingIdentificationSheetProps {
  open: boolean;
  onClose: () => void;
  service: PublicService;
  selectedDate: Date;
  selectedTime: string;
  onConfirm: (data: BookingClientFormData) => void;
}

export function BookingIdentificationSheet({
  open,
  onClose,
  service,
  selectedDate,
  selectedTime,
  onConfirm,
}: BookingIdentificationSheetProps) {
  const { t, i18n } = useTranslation();
  const [noteVisible, setNoteVisible] = useState(false);

  const [storedClientInfo, setStoredClientInfo] = useLocalStorage<StoredClientInfo | null>(
    STORAGE_KEYS.BOOKING_CLIENT_INFO,
    null,
  );

  const schema = useMemo(() => createBookingClientSchema(t), [t]);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<BookingClientFormData>({
    resolver: zodResolver(schema),
    defaultValues: { nome: '', whatsapp: '', observacao: '' },
  });

  // Auto-fill from localStorage and reset state whenever sheet opens
  useEffect(() => {
    if (!open) return;
    reset({
      nome: storedClientInfo?.nome ?? '',
      whatsapp: storedClientInfo ? maskPhone(storedClientInfo.whatsapp) : '',
      observacao: '',
    });
    setNoteVisible(false);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  // Lock body scroll + ESC to close
  useEffect(() => {
    if (!open) return;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      document.removeEventListener('keydown', onKey);
    };
  }, [open, onClose]);

  if (!open) return null;

  // ── Summary date formatting ──────────────────────────────
  const weekdayLong = new Intl.DateTimeFormat(i18n.language, { weekday: 'long' }).format(selectedDate);
  const weekdayDisplay =
    weekdayLong.split('-')[0].charAt(0).toUpperCase() + weekdayLong.split('-')[0].slice(1);
  const dateFormatted = format(selectedDate, 'dd/MM');

  // ── WhatsApp field with mask ─────────────────────────────
  const { onChange: rhfWhatsappChange, ref: whatsappRef, ...whatsappRest } = register('whatsapp');

  function onSubmit(data: BookingClientFormData) {
    setStoredClientInfo({ nome: data.nome, whatsapp: data.whatsapp });
    onConfirm(data);
  }

  return (
    <>
      {/* Backdrop */}
      <div
        aria-hidden="true"
        onClick={onClose}
        className="fixed inset-0 z-50 bg-black/50 backdrop-blur-sm"
      />

      {/* Sheet — bottom on mobile, centered modal on desktop */}
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="sheet-title"
        className={cn(
          'fixed z-50 flex flex-col overflow-hidden',
          'bg-white dark:bg-slate-900',
          // Mobile: bottom sheet
          'bottom-0 left-0 right-0 rounded-t-2xl max-h-[85vh]',
          // Desktop: centered modal
          'sm:bottom-auto sm:left-1/2 sm:top-1/2 sm:right-auto',
          'sm:-translate-x-1/2 sm:-translate-y-1/2',
          'sm:w-full sm:max-w-md sm:rounded-2xl sm:max-h-[90vh]',
        )}
      >
        {/* Drag handle — mobile only */}
        <div className="flex justify-center pt-3 pb-1 sm:hidden flex-shrink-0">
          <div className="h-1 w-10 rounded-full bg-slate-200 dark:bg-slate-700" />
        </div>

        {/* Header */}
        <div className="flex items-center justify-between px-6 pt-4 pb-3 flex-shrink-0">
          <h2
            id="sheet-title"
            className="text-base font-semibold text-token-primary"
          >
            {t('bookingPage.confirmSheet.title')}
          </h2>
          {/* Close button — desktop only */}
          <button
            onClick={onClose}
            aria-label={t('layout.closeMenu')}
            className="hidden sm:flex rounded-lg p-1 text-slate-400 transition-colors hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-700"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 overflow-y-auto px-6 pb-2 flex flex-col gap-5">

          {/* Summary card */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 dark:border-slate-700/50 dark:bg-slate-800/60 p-4">
            <div className="flex items-start justify-between gap-3">
              <div className="flex flex-col gap-1 min-w-0">
                <p className="text-sm font-semibold text-token-primary leading-snug">
                  {service.titulo}
                  <span className="font-normal text-token-muted">
                    {' · '}
                    {service.valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })}
                    {' · '}
                    {t('bookingPage.duration', { minutes: service.duracaoMinutos })}
                  </span>
                </p>
                <p className="text-sm text-token-secondary">
                  {weekdayDisplay}, {dateFormatted}{' '}
                  {t('bookingPage.confirmSheet.summaryAt')}{' '}
                  {selectedTime}
                </p>
              </div>
              <button
                type="button"
                onClick={onClose}
                className="shrink-0 text-xs font-medium text-[#268596] hover:underline"
              >
                {t('bookingPage.confirmSheet.changeLink')}
              </button>
            </div>
          </div>

          {/* Identification form */}
          <form
            id="booking-id-form"
            onSubmit={handleSubmit(onSubmit)}
            className="flex flex-col gap-4"
            noValidate
          >
            <Input
              label={t('bookingPage.confirmSheet.nameLabel')}
              placeholder={t('bookingPage.confirmSheet.namePlaceholder')}
              type="text"
              autoComplete="name"
              error={errors.nome?.message}
              {...register('nome')}
            />

            <Input
              label={t('bookingPage.confirmSheet.whatsappLabel')}
              placeholder={t('bookingPage.confirmSheet.whatsappPlaceholder')}
              type="tel"
              inputMode="tel"
              autoComplete="tel"
              error={errors.whatsapp?.message}
              ref={whatsappRef}
              {...whatsappRest}
              onChange={e => {
                e.target.value = maskPhone(e.target.value);
                rhfWhatsappChange(e);
              }}
            />

            {!noteVisible ? (
              <button
                type="button"
                onClick={() => setNoteVisible(true)}
                className="self-start text-sm font-medium text-[#268596] hover:underline"
              >
                {t('bookingPage.confirmSheet.noteToggle')}
              </button>
            ) : (
              <div className="flex flex-col gap-1.5">
                <label className="text-sm font-medium text-slate-700 dark:text-slate-200">
                  {t('bookingPage.confirmSheet.noteLabel')}
                </label>
                <textarea
                  maxLength={140}
                  rows={3}
                  placeholder={t('bookingPage.confirmSheet.notePlaceholder')}
                  className={cn(
                    'w-full resize-none rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm',
                    'text-slate-900 placeholder-slate-400',
                    'transition-colors focus:outline-none focus:ring-2 focus:ring-[#268596] focus:border-transparent',
                    'dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder-slate-500',
                  )}
                  {...register('observacao')}
                />
              </div>
            )}
          </form>
        </div>

        {/* Footer — sticky */}
        <div className="flex-shrink-0 flex flex-col gap-2 border-t border-slate-100 dark:border-slate-700/50 px-6 pb-8 pt-4">
          <Button
            variant="primary"
            size="lg"
            type="submit"
            form="booking-id-form"
            className="w-full"
          >
            {t('bookingPage.confirmSheet.confirmButton')}
          </Button>
          <p className="text-center text-xs text-slate-500 dark:text-slate-400">
            {t('bookingPage.confirmSheet.privacyNotice')}
          </p>
        </div>
      </div>
    </>
  );
}
