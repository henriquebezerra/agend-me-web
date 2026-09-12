'use client';

import { useEffect, useState } from 'react';
import { useParams } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { CalendarCheck2, Building2 } from 'lucide-react';
import bookingService from '@/services/booking.service';
import type { PublicEstablishment } from '@/features/scheduling/types';

export default function BookingPage() {
  const { slug } = useParams<{ slug: string }>();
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

  return (
    <div className="flex min-h-screen flex-col items-center px-4 py-12">
      <div className="w-full max-w-lg">
        <h1 className="text-2xl font-bold text-slate-900 dark:text-slate-100">
          {establishment.nome}
        </h1>
      </div>
    </div>
  );
}
