'use client';

import { useState } from 'react';
import { useParams, useRouter, useSearchParams } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { CalendarCheck2, Copy, Check, ExternalLink } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/Button';
import { APP_URL, STORAGE_KEYS } from '@/constants';

export default function BookingSuccessPage() {
  const { slug } = useParams<{ slug: string }>();
  const searchParams = useSearchParams();
  const router = useRouter();
  const { t, i18n } = useTranslation();
  const [linkCopied, setLinkCopied] = useState(false);

  const token = searchParams.get('token') ?? '';
  const servico = searchParams.get('servico') ?? '';
  const estabelecimento = searchParams.get('estabelecimento') ?? '';
  const dataStr = searchParams.get('data') ?? '';
  const hora = searchParams.get('hora') ?? '';

  const trackingUrl = token ? `${APP_URL}/acompanhar/${token}` : null;

  const formattedDate = dataStr
    ? (() => {
        const [year, month, day] = dataStr.split('-').map(Number);
        const d = new Date(year, month - 1, day);
        return new Intl.DateTimeFormat(i18n.language, {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          year: 'numeric',
        }).format(d);
      })()
    : '';
  const capitalizedDate = formattedDate
    ? formattedDate.charAt(0).toLocaleUpperCase(i18n.language) + formattedDate.slice(1)
    : '';

  const handleCopyLink = () => {
    if (!trackingUrl) return;
    navigator.clipboard.writeText(trackingUrl).then(() => {
      setLinkCopied(true);
      toast.success(t('bookingSuccess.linkCopied'));
      setTimeout(() => setLinkCopied(false), 2000);
    });
  };

  const handleWhatsApp = () => {
    if (!trackingUrl) return;
    let phone = '';
    try {
      const stored = localStorage.getItem(STORAGE_KEYS.BOOKING_CLIENT_INFO);
      if (stored) {
        const parsed = JSON.parse(stored) as { whatsapp?: string };
        phone = (parsed.whatsapp ?? '').replace(/\D/g, '');
        if (phone.length === 11) phone = `55${phone}`;
      }
    } catch {
      // ignore localStorage errors
    }

    const message = `${t('bookingSuccess.whatsappMessage')} ${trackingUrl}`;
    const encoded = encodeURIComponent(message);
    const url = phone
      ? `https://wa.me/${phone}?text=${encoded}`
      : `https://wa.me/?text=${encoded}`;
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  // slug is used to build the back-link if needed; suppress unused warning
  void slug;

  return (
    <div className="flex min-h-screen flex-col items-center justify-center px-4 py-12">
      <div className="flex w-full max-w-sm flex-col items-center gap-6 text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-emerald-100 dark:bg-emerald-900/30">
          <CalendarCheck2 className="h-10 w-10 text-emerald-600 dark:text-emerald-400" strokeWidth={1.5} />
        </div>

        <div className="flex flex-col gap-2">
          <h1 className="text-2xl font-bold text-token-primary">{t('bookingSuccess.title')}</h1>
          <p className="text-sm text-token-muted">{t('bookingSuccess.subtitle')}</p>
        </div>

        <div className="w-full rounded-xl border border-slate-200 bg-white p-4 text-left dark:border-slate-700 dark:bg-slate-800">
          {servico && (
            <div className="mb-3 border-b border-slate-100 pb-3 dark:border-slate-700">
              <p className="text-xs font-semibold uppercase tracking-wide text-token-muted">
                {t('trackingPage.service')}
              </p>
              <p className="mt-0.5 font-semibold text-token-primary">{servico}</p>
            </div>
          )}
          {estabelecimento && (
            <div className="mb-3 border-b border-slate-100 pb-3 dark:border-slate-700">
              <p className="text-xs font-semibold uppercase tracking-wide text-token-muted">
                {t('trackingPage.establishment')}
              </p>
              <p className="mt-0.5 text-sm text-token-primary">{estabelecimento}</p>
            </div>
          )}
          {(capitalizedDate || hora) && (
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-token-muted">
                {t('trackingPage.dateTime')}
              </p>
              <p className="mt-0.5 text-sm text-token-primary">
                {capitalizedDate}
                {hora && ` ${t('trackingPage.atTime')} ${hora}`}
              </p>
            </div>
          )}
        </div>

        {trackingUrl && (
          <div className="w-full rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-700 dark:bg-slate-800/50">
            <p className="truncate font-mono text-xs text-[#268596]">{trackingUrl}</p>
          </div>
        )}

        <div className="flex w-full flex-col gap-3">
          <Button variant="primary" size="lg" className="w-full" onClick={handleWhatsApp}>
            {t('bookingSuccess.sendWhatsApp')}
          </Button>

          <Button
            variant="outline"
            size="lg"
            className="w-full"
            onClick={handleCopyLink}
            leftIcon={
              linkCopied ? (
                <Check className="h-4 w-4 text-green-500" />
              ) : (
                <Copy className="h-4 w-4" />
              )
            }
          >
            {t('bookingSuccess.copyLink')}
          </Button>

          {trackingUrl && (
            <Button
              variant="ghost"
              size="lg"
              className="w-full"
              rightIcon={<ExternalLink className="h-4 w-4" />}
              onClick={() => router.push(`/acompanhar/${token}`)}
            >
              {t('bookingSuccess.viewAppointment')}
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
