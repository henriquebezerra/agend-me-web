'use client';

import { useTranslation } from 'react-i18next';
import { AlertTriangle, Clock } from 'lucide-react';
import { useAuthStore } from '@/store/auth.store';
import { SUPORTE_WHATSAPP, SUBSCRIPTION_MONTHLY_PRICE } from '@/constants';

function daysUntil(dateStr: string): number {
  const [y, m, d] = dateStr.split('-').map(Number);
  const exp = new Date(y, m - 1, d);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  return Math.floor((exp.getTime() - today.getTime()) / 86400000);
}

function formatExpiry(dateStr: string, lang: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  return new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'long', year: 'numeric' }).format(date);
}

function formatMonthlyPrice(price: number, lang: string): string {
  return new Intl.NumberFormat(lang, { style: 'currency', currency: 'BRL' }).format(price);
}

export function SubscriptionBanner() {
  const { t, i18n } = useTranslation();
  const user = useAuthStore((s) => s.user);

  if (!user?.statusAssinatura || !user.vencimentoAssinatura) return null;

  const { statusAssinatura, vencimentoAssinatura, email } = user;
  const formattedPrice = formatMonthlyPrice(SUBSCRIPTION_MONTHLY_PRICE, i18n.language);

  if (statusAssinatura === 'BLOQUEADA') {
    return (
      <div className="rounded-xl border border-red-300 bg-red-50 p-4 dark:border-red-800/60 dark:bg-red-950/30">
        <div className="flex items-start gap-3">
          <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-red-600 dark:text-red-400" strokeWidth={1.5} />
          <div className="flex-1 min-w-0">
            <p className="font-semibold text-red-800 dark:text-red-200">
              {t('subscriptionBanner.blockedTitle')}
            </p>
            <p className="mt-1 text-sm text-red-700 dark:text-red-300">
              {t('subscriptionBanner.blockedDesc')}
            </p>
            <p className="mt-0.5 text-sm text-red-700 dark:text-red-300">
              {t('subscriptionBanner.blockedPrice', { price: formattedPrice })}
            </p>
            {SUPORTE_WHATSAPP && (
              <a
                href={`https://wa.me/${SUPORTE_WHATSAPP}?text=${encodeURIComponent(
                  t('subscriptionBanner.whatsappMessage', { email: email ?? '' }),
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-3 inline-flex items-center gap-2 rounded-lg bg-red-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-red-700 dark:bg-red-700 dark:hover:bg-red-600"
              >
                {t('subscriptionBanner.regularizeWhatsApp')}
              </a>
            )}
          </div>
        </div>
      </div>
    );
  }

  const days = daysUntil(vencimentoAssinatura);
  if (days > 3) return null;

  const isTrial = statusAssinatura === 'TRIAL';
  let warningText: string;
  if (days <= 0) {
    warningText = isTrial
      ? t('subscriptionBanner.trialEndsToday')
      : t('subscriptionBanner.activeExpiresToday');
  } else {
    warningText = isTrial
      ? t('subscriptionBanner.trialEndsInDays', { count: days })
      : t('subscriptionBanner.activeExpiresInDays', { count: days });
  }

  return (
    <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-700/60 dark:bg-amber-950/30">
      <div className="flex items-start gap-3">
        <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-600 dark:text-amber-400" strokeWidth={1.5} />
        <div className="flex-1 min-w-0">
          <p className="font-semibold text-amber-800 dark:text-amber-200">{warningText}</p>
          <p className="mt-0.5 text-sm text-amber-700 dark:text-amber-300">
            {t('subscriptionBanner.expiresOn', {
              date: formatExpiry(vencimentoAssinatura, i18n.language),
            })}
            {' · '}
            {t('subscriptionBanner.price', { price: formattedPrice })}
          </p>
          {SUPORTE_WHATSAPP && (
            <a
              href={`https://wa.me/${SUPORTE_WHATSAPP}?text=${encodeURIComponent(
                t('subscriptionBanner.whatsappMessage', { email: email ?? '' }),
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="mt-3 inline-flex items-center gap-2 rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white transition-colors hover:bg-amber-700 dark:bg-amber-700 dark:hover:bg-amber-600"
            >
              {t('subscriptionBanner.subscribeWhatsApp')}
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
