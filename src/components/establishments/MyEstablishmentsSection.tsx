'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Calendar, Plus } from 'lucide-react';
import { ROUTES } from '@/constants';
import { Button } from '@/components/ui/Button';
import { EmptyState } from '@/components/ui/EmptyState';
import { EstablishmentCard } from '@/components/ui/EstablishmentCard';
import establishmentService from '@/services/establishment.service';
import type { Establishment } from '@/types/establishment';

export function MyEstablishmentsSection() {
  const router = useRouter();
  const { t } = useTranslation();
  const [establishments, setEstablishments] = useState<Establishment[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    establishmentService.getMyEstablishments()
      .then(setEstablishments)
      .catch((err: Error) => setError(err.message ?? t('profile.errorLoading')))
      .finally(() => setIsLoading(false));
  }, [t]);

  return (
    <div className="flex flex-col gap-3">
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold text-token-primary">
          {t('profile.myEstablishments')}
        </h2>
        <Button
          variant="primary"
          size="sm"
          leftIcon={<Plus className="h-4 w-4" />}
          className="cursor-pointer"
          tooltip={t('profile.addEstablishmentTooltip')}
          tooltipSide="top"
          onClick={() => router.push(ROUTES.NEW_ESTABLISHMENT)}
        >
          {t('profile.addEstablishment')}
        </Button>
      </div>

      {isLoading && (
        <div className="flex justify-center py-16">
          <Calendar className="h-8 w-8 text-token-brand animate-spin" strokeWidth={1.5} />
        </div>
      )}

      {!isLoading && error && (
        <div className="rounded-xl border border-red-200 bg-red-50/90 p-3 text-sm text-red-700 dark:border-red-800/60 dark:bg-red-950/30 dark:text-red-300">
          {error}
        </div>
      )}

      {!isLoading && !error && establishments.length === 0 && (
        <EmptyState
          icon={<Calendar className="h-12 w-12 text-token-brand color-primary-details" strokeWidth={1.5} />}
          title={t('profile.emptyEstablishmentsTitle')}
          subtitle={t('profile.emptyEstablishmentsSubtitle')}
        />
      )}

      {!isLoading && !error && establishments.map((establishment) => (
        <EstablishmentCard
          key={establishment.id}
          establishment={establishment}
          onDelete={() => setEstablishments((prev) => prev.filter((e) => e.id !== establishment.id))}
        />
      ))}
    </div>
  );
}
