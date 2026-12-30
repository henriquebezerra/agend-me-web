'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { CalendarCheck2, Building2, ChevronLeft, Scissors } from 'lucide-react';
import { toast } from 'sonner';
import bookingService from '@/services/booking.service';
import type { PublicEstablishment, PublicService } from '@/features/scheduling/types';
import { ServiceDetailCard } from '@/components/ui/ServiceDetailCard';
import { ScheduleCalendar } from '@/components/ui/ScheduleCalendar';
import { BookingIdentificationSheet } from '@/components/ui/BookingIdentificationSheet';
import { Dialog } from '@/components/ui/Dialog';
import { EmptyState } from '@/components/ui/EmptyState';
import { Button } from '@/components/ui/Button';
import type { BookingClientFormData } from '@/lib/validations';

export default function BookingServicePage() {
  const { slug, serviceId } = useParams<{ slug: string; serviceId: string }>();
  const router = useRouter();
  const { t, i18n } = useTranslation();

  const [establishment, setEstablishment] = useState<PublicEstablishment | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [isSheetOpen, setIsSheetOpen] = useState(false);
  const [isConfirmDialogOpen, setIsConfirmDialogOpen] = useState(false);
  const [pendingBookingData, setPendingBookingData] = useState<BookingClientFormData | null>(null);
  const [isBooking, setIsBooking] = useState(false);

  useEffect(() => {
    if (!slug) return;
    bookingService
      .getBySlug(slug)
      .then((est) => {
        if (est.aceitaAgendamentos === false) {
          router.replace(`/agendar/${slug}`);
        } else {
          setEstablishment(est);
        }
      })
      .catch(() => setNotFound(true))
      .finally(() => setIsLoading(false));
  }, [slug, router]);

  function handleAgendar() {
    setIsSheetOpen(true);
  }

  function handleConfirmBooking(data: BookingClientFormData) {
    setPendingBookingData(data);
    setIsSheetOpen(false);
    setIsConfirmDialogOpen(true);
  }

  async function handleSubmitBooking() {
    if (!selectedDate || !selectedTime || !pendingBookingData || !establishment || !service) return;

    const year = selectedDate.getFullYear();
    const month = String(selectedDate.getMonth() + 1).padStart(2, '0');
    const day = String(selectedDate.getDate()).padStart(2, '0');
    const dataAgendamento = `${year}-${month}-${day}`;
    setIsBooking(true);
    try {
      const result = await bookingService.create({
        estabelecimento: { id: establishment.id },
        servico: { id: service.id },
        nome: pendingBookingData.nome,
        contato: pendingBookingData.whatsapp,
        observacao: pendingBookingData.observacao || null,
        horaInicio: selectedTime,
        dataAgendamento,
      });
      setIsConfirmDialogOpen(false);
      const params = new URLSearchParams({
        token: result.tokenAcompanhamento,
        servico: service.titulo,
        estabelecimento: establishment.nome,
        data: dataAgendamento,
        hora: selectedTime,
      });
      router.push(`/agendar/${slug}/sucesso?${params.toString()}`);
    } catch (err: unknown) {
      setIsConfirmDialogOpen(false);
      const errObj = err as { response?: { status?: number; data?: { message?: string; codigo?: string } } };
      const status = errObj?.response?.status;
      const apiMessage = errObj?.response?.data?.message;
      const codigo = errObj?.response?.data?.codigo;
      if (status === 403 && codigo === 'ASSINATURA_VENCIDA') {
        router.push(`/agendar/${slug}`);
      } else if (status === 429) {
        toast.error(t('bookingPage.rateLimitError'));
      } else if (status === 409 && codigo === 'HORARIO_LOTADO') {
        toast.error(apiMessage ?? t('bookingPage.bookingError'));
        setSelectedTime(null);
      } else if ((status === 409 || status === 422) && apiMessage) {
        toast.error(apiMessage);
        setSelectedTime(null);
      } else {
        toast.error(t('bookingPage.bookingError'));
      }
    } finally {
      setIsBooking(false);
    }
  }

  if (isLoading) {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <CalendarCheck2 className="h-8 w-8 animate-spin text-[#268596]" strokeWidth={1.5} />
      </div>
    );
  }

  if (notFound || !establishment) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
        <Building2 className="h-16 w-16 text-slate-300" strokeWidth={1.5} />
        <p className="text-lg font-medium text-slate-600 dark:text-slate-400">
          {t('bookingPage.notFound')}
        </p>
      </div>
    );
  }

  const service: PublicService | undefined = establishment.servicos.find(
    s => s.id === Number(serviceId),
  );

  if (!service) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center px-4">
        <EmptyState
          icon={<Scissors className="h-10 w-10 text-slate-300" strokeWidth={1.5} />}
          title={t('bookingPage.serviceNotFound')}
        />
      </div>
    );
  }

  const formattedDate = selectedDate
    ? new Intl.DateTimeFormat(i18n.language, {
        weekday: 'long',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(selectedDate)
    : '';

  const capitalizedDate = formattedDate
    ? formattedDate.charAt(0).toLocaleUpperCase(i18n.language) + formattedDate.slice(1)
    : '';

  return (
    <>
      <div className="flex min-h-screen flex-col items-center px-4 py-12">
        <div className="flex w-full max-w-lg flex-col gap-6">

          {/* Botão voltar */}
          <button
            onClick={() => router.back()}
            className="flex items-center gap-1 self-start text-sm text-token-muted hover:text-token-primary transition-colors"
          >
            <ChevronLeft className="h-4 w-4" strokeWidth={2} />
            {t('layout.back')}
          </button>

          {/* Detalhes do serviço */}
          <ServiceDetailCard service={service} />

          {/* Calendário */}
          <ScheduleCalendar
            horarioFuncionamento={establishment.horarioFuncionamento}
            duracaoMinutos={service.duracaoMinutos}
            selectedDate={selectedDate}
            selectedTime={selectedTime}
            onSelectDate={setSelectedDate}
            onSelectTime={setSelectedTime}
          />

          {/* Botão continuar — fixo no rodapé em mobile */}
          <div className="sticky bottom-0 pb-6 pt-2 bg-gradient-to-t from-[var(--background)] to-transparent">
            <Button
              variant="primary"
              size="lg"
              disabled={!selectedDate || !selectedTime}
              onClick={handleAgendar}
              className="w-full"
            >
              {t('bookingPage.continueButton')}
            </Button>
          </div>

        </div>
      </div>

      {/* Sheet de identificação — declarado na page (fora de qualquer overflow container) */}
      {selectedDate && selectedTime && (
        <BookingIdentificationSheet
          open={isSheetOpen}
          onClose={() => setIsSheetOpen(false)}
          service={service}
          selectedDate={selectedDate}
          selectedTime={selectedTime}
          onConfirm={handleConfirmBooking}
        />
      )}

      {/* Dialog de confirmação — declarado na page */}
      <Dialog
        open={isConfirmDialogOpen}
        onClose={() => setIsConfirmDialogOpen(false)}
        title={t('bookingPage.confirmDialog.title')}
        confirmLabel={t('bookingPage.confirmDialog.ok')}
        cancelLabel={t('bookingPage.confirmDialog.cancel')}
        onConfirm={handleSubmitBooking}
        isLoading={isBooking}
      >
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-0.5">
            <span className="text-lg font-bold text-token-primary">{service.titulo}</span>
            <span className="text-sm text-token-secondary">{establishment.nome}</span>
          </div>
          <div className="h-px bg-[var(--border-float)]" />
          <div className="flex items-center justify-between text-sm">
            <div className="flex flex-col gap-1 text-token-primary">
              <span>{capitalizedDate}</span>
              <span>
                {t('bookingPage.confirmDialog.at')} {selectedTime}
              </span>
            </div>
            <span className="text-base font-semibold text-[#268596]">
              {service.valor.toLocaleString(i18n.language, { style: 'currency', currency: 'BRL' })}
            </span>
          </div>
        </div>
      </Dialog>
    </>
  );
}
