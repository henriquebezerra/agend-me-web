'use client';

import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Check, Copy, Link, Plus } from 'lucide-react';
import { toast } from 'sonner';
import { EmptyState } from '@/components/ui/EmptyState';
import { AppointmentList } from '@/components/ui/AppointmentList';
import { Button } from '@/components/ui/Button';
import { InstallPrompt } from '@/components/pwa/InstallPrompt';
import { PushPrompt } from '@/components/pwa/PushPrompt';
import establishmentService from '@/services/establishment.service';
import type { Establishment } from '@/types/establishment';
import { APP_URL, ROUTES } from '@/constants';
import { useRouter } from 'next/navigation';

export default function DashboardPage() {
  const { t } = useTranslation();
  const router = useRouter();

  const [establishments, setEstablishments] = useState<Establishment[]>([]);
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [linkCopied, setLinkCopied] = useState(false);
  const [installVisible, setInstallVisible] = useState(false);

  useEffect(() => {
    establishmentService
      .getMyEstablishments()
      .then((list) => {
        setEstablishments(list);
        if (list.length > 0) setSelectedId(list[0].id);
      })
      .finally(() => setIsLoading(false));
  }, []);

  const selected = establishments.find((e) => e.id === selectedId) ?? null;
  const bookingUrl = selected?.slug ? `${APP_URL}/agendar/${selected.slug}` : null;

  const handleCopyLink = () => {
    if (!bookingUrl) return;
    navigator.clipboard.writeText(bookingUrl).then(() => {
      setLinkCopied(true);
      toast.success(t('appointments.linkCopied'));
      setTimeout(() => setLinkCopied(false), 2000);
    });
  };

  if (isLoading) {
    return (
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-2xl font-bold text-token-primary">{t('dashboard.title')}</h1>
          <p className="mt-1 text-sm text-token-muted">{t('dashboard.subtitle')}</p>
        </div>
        <div className="flex justify-center py-16">
          <div className="h-8 w-8 animate-spin rounded-full border-2 border-[#268596] border-t-transparent" />
        </div>
      </div>
    );
  }

  if (establishments.length === 0) {
    return (
      <div className="flex flex-col gap-6">
        <div>
          <h1 className="text-2xl font-bold text-token-primary">{t('dashboard.title')}</h1>
          <p className="mt-1 text-sm text-token-muted">{t('dashboard.subtitle')}</p>
        </div>
        <EmptyState
          icon={<Plus className="h-12 w-12 text-[#268596]" strokeWidth={1.5} />}
          title={t('appointments.noEstablishment')}
          subtitle={t('appointments.noEstablishmentCta')}
        />
        <div className="flex justify-center">
          <Button
            variant="primary"
            size="md"
            onClick={() => router.push(ROUTES.NEW_ESTABLISHMENT)}
          >
            {t('appointments.noEstablishmentCta')}
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-token-primary">{t('dashboard.title')}</h1>
        <p className="mt-1 text-sm text-token-muted">{t('appointments.subtitle')}</p>
      </div>
      <InstallPrompt className="" onVisibilityChange={setInstallVisible} />
      <PushPrompt establishments={establishments} installVisible={installVisible} />

      {/* Establishment selector + public link */}
      <div className="flex flex-col gap-3 rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800 sm:flex-row sm:flex-wrap sm:items-end">
        <div className="flex flex-col gap-1">
          <label
            htmlFor="est-select"
            className="text-xs font-semibold text-[#268596]"
          >
            {t('appointments.selectEstablishment')}
          </label>
          <select
            id="est-select"
            value={selectedId ?? ''}
            onChange={(e) => setSelectedId(Number(e.target.value))}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 focus:border-[#268596] focus:outline-none focus:ring-1 focus:ring-[#268596] dark:border-slate-600 dark:bg-slate-700 dark:text-slate-100 sm:min-w-[260px]"
          >
            {establishments.map((e) => (
              <option key={e.id} value={e.id}>
                {e.nome}
              </option>
            ))}
          </select>
        </div>

        {bookingUrl && (
          <div className="flex flex-1 flex-col gap-1 sm:min-w-[280px]">
            <span className="flex items-center gap-1 text-xs font-semibold text-[#268596]">
              <Link className="h-3 w-3" />
              {t('appointments.publicLink')}
            </span>
            <div className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 dark:border-slate-600 dark:bg-slate-700/50">
              <span className="flex-1 truncate font-mono text-xs text-[#268596]">
                {bookingUrl}
              </span>
              <button
                type="button"
                onClick={handleCopyLink}
                aria-label={t('appointments.copyLink')}
                className="flex-shrink-0 rounded p-1 transition-colors hover:bg-slate-200 dark:hover:bg-slate-600"
              >
                {linkCopied ? (
                  <Check className="h-4 w-4 text-green-500" />
                ) : (
                  <Copy className="h-4 w-4 text-slate-400" />
                )}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Appointments list */}
      {selectedId !== null && (
        <div className="rounded-xl border border-slate-200 bg-white p-4 dark:border-slate-700 dark:bg-slate-800">
          <AppointmentList
            key={selectedId}
            estabelecimentoId={selectedId}
            showShareCta
          />
        </div>
      )}
    </div>
  );
}
