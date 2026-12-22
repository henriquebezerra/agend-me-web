'use client';

import { WifiOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';

export default function OfflinePage() {
  const { t } = useTranslation();

  return (
    <div className="flex min-h-screen flex-col items-center justify-center gap-6 bg-[var(--background)] px-4 text-center">
      <div className="flex h-20 w-20 items-center justify-center rounded-full bg-[var(--surface-raised)]">
        <WifiOff className="h-10 w-10 text-token-muted" strokeWidth={1.5} />
      </div>

      <div className="max-w-xs">
        <h1 className="text-xl font-bold text-token-primary">
          {t('offline.title')}
        </h1>
        <p className="mt-2 text-sm text-token-muted">{t('offline.description')}</p>
      </div>

      <button
        type="button"
        onClick={() => window.location.reload()}
        className="btn-brand rounded-xl px-6 py-3 text-sm font-semibold text-white"
      >
        {t('offline.retry')}
      </button>
    </div>
  );
}
