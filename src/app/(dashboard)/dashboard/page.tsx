'use client';

import { CalendarCheck2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { EmptyState } from '@/components/ui/EmptyState';

export default function DashboardPage() {
  const { t } = useTranslation();
  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-token-primary">
          {t('dashboard.title')}
        </h1>
        <p className="mt-1 text-sm text-token-muted">
          {t('dashboard.subtitle')}
        </p>
      </div>

      <EmptyState
        icon={<CalendarCheck2 className="h-12 w-12 text-[#268596]" strokeWidth={1.5} />}
        title={t('dashboard.emptyTitle')}
        subtitle={t('dashboard.emptySubtitle')}
      />
    </div>
  );
}
