'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { CalendarCheck2, Building2, ChevronLeft, Scissors } from 'lucide-react';
import bookingService from '@/services/booking.service';
import type { PublicEstablishment, PublicService } from '@/features/scheduling/types';
import { ServiceDetailCard } from '@/components/ui/ServiceDetailCard';
import { ScheduleCalendar } from '@/components/ui/ScheduleCalendar';
import { BookingIdentificationSheet } from '@/components/ui/BookingIdentificationSheet';
import { EmptyState } from '@/components/ui/EmptyState';
import { Button } from '@/components/ui/Button';
import type { BookingClientFormData } from '@/lib/validations';

export default function BookingServicePage() {
  const { slug, serviceId } = useParams<{ slug: string; serviceId: string }>();
  const router = useRouter();
  const { t } = useTranslation();

  const [establishment, setEstablishment] = useState<PublicEstablishment | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);
  const [selectedDate, setSelectedDate] = useState<Date | null>(null);
  const [selectedTime, setSelectedTime] = useState<string | null>(null);
  const [isSheetOpen, setIsSheetOpen] = useState(false);

  useEffect(() => {
    if (!slug) return;
    bookingService
      .getBySlug(slug)
      .then(setEstablishment)
      .catch(() => setNotFound(true))
      .finally(() => setIsLoading(false));
  }, [slug]);

  function handleAgendar() {
    setIsSheetOpen(true);
  }

  function handleConfirmBooking(_data: BookingClientFormData) {
    // Fase 4: implementar chamada à API de agendamento
    console.log('Fase 4: implementar agendamento', { _data, selectedDate, selectedTime });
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

          {/* Botão agendar — fixo no rodapé em mobile */}
          <div className="sticky bottom-0 pb-6 pt-2 bg-gradient-to-t from-[var(--background)] to-transparent">
            <Button
              variant="primary"
              size="lg"
              disabled={!selectedDate || !selectedTime}
              onClick={handleAgendar}
              className="w-full"
            >
              {t('bookingPage.scheduleButton')}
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
    </>
  );
}
