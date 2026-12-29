'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { CalendarCheck2, Building2, MapPin } from 'lucide-react';
import bookingService from '@/services/booking.service';
import type { PublicEstablishment, PublicService } from '@/features/scheduling/types';
import { PublicServiceCard } from '@/components/ui/PublicServiceCard';
import { EmptyState } from '@/components/ui/EmptyState';
import { ScrollableList } from '@/components/ui/ScrollableList';
import { Scissors } from 'lucide-react';

export default function BookingPage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const { t } = useTranslation();
  const [establishment, setEstablishment] = useState<PublicEstablishment | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [notFound, setNotFound] = useState(false);

  useEffect(() => {
    if (!slug) return;
    bookingService
      .getBySlug(slug)
      .then(setEstablishment)
      .catch((err: unknown) => {
        const status = (err as { response?: { status?: number } })?.response?.status;
        if (status === 404) {
          setNotFound(true);
        } else {
          setNotFound(true);
        }
      })
      .finally(() => setIsLoading(false));
  }, [slug]);

  function handleSelectService(service: PublicService) {
    router.push(`/agendar/${slug}/servico/${service.id}`);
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

  const { nome, foto, endereco, servicos, aceitaAgendamentos } = establishment;

  return (
    <div className="flex min-h-screen flex-col items-center px-4 py-12">
      <div className="flex w-full max-w-lg flex-col gap-6">

        {/* Cabeçalho do estabelecimento */}
        <div className="flex flex-col items-center gap-3 text-center">
          <div className="flex h-24 w-24 items-center justify-center overflow-hidden rounded-full border-2 border-[#268596] bg-token-surface-raised">
            {foto ? (
              <img src={foto} alt={nome} className="h-full w-full object-cover" />
            ) : (
              <Building2 className="h-10 w-10 text-token-muted" strokeWidth={1.5} />
            )}
          </div>
          <h1 className="text-xl font-bold text-token-primary">{nome}</h1>
          {endereco && (
            <p className="flex items-center gap-1 text-sm text-token-muted">
              <MapPin className="h-4 w-4 shrink-0" strokeWidth={1.5} />
              {endereco.rua}, {endereco.numero} — {endereco.cidade}/{endereco.estado}
            </p>
          )}
        </div>

        {/* Agendamento indisponível */}
        {aceitaAgendamentos === false ? (
          <div className="flex flex-col items-center gap-3 rounded-xl border border-slate-200 bg-slate-50 px-6 py-10 text-center dark:border-slate-700 dark:bg-slate-800/50">
            <CalendarCheck2 className="h-12 w-12 text-slate-300 dark:text-slate-600" strokeWidth={1.5} />
            <p className="font-semibold text-slate-700 dark:text-slate-300">
              {t('bookingPage.unavailable')}
            </p>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {t('bookingPage.unavailableDesc')}
            </p>
          </div>
        ) : (
          /* Listagem de serviços */
          <div className="flex flex-col gap-3">
            <h2 className="text-base font-semibold text-token-primary">
              {t('bookingPage.servicesTitle')}
            </h2>
            {servicos.length === 0 ? (
              <EmptyState
                icon={<Scissors className="h-10 w-10 text-slate-300" strokeWidth={1.5} />}
                title={t('bookingPage.noServices')}
              />
            ) : (
              <ScrollableList maxHeight="360px">
                <div className="flex flex-col gap-3">
                  {servicos.map((s) => (
                    <PublicServiceCard key={s.id} service={s} onClick={handleSelectService} />
                  ))}
                </div>
              </ScrollableList>
            )}
          </div>
        )}

      </div>
    </div>
  );
}
