'use client';

import { useEffect, useState } from 'react';
import { useParams, useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  AlertTriangle,
  CalendarCheck2,
  CheckCircle2,
  Clock,
  Star,
  XCircle,
} from 'lucide-react';
import { toast } from 'sonner';
import trackingService from '@/services/tracking.service';
import type { PublicAppointment } from '@/features/scheduling/types';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';

function formatDate(dateStr: string, lang: string): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  const d = new Date(year, month - 1, day);
  const formatted = new Intl.DateTimeFormat(lang, {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(d);
  return formatted.charAt(0).toLocaleUpperCase(lang) + formatted.slice(1);
}

function formatTime(timeStr: string): string {
  return timeStr.slice(0, 5);
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
}

type PageState = 'loading' | 'invalid' | 'error' | 'loaded';

export default function TrackingPage() {
  const { token } = useParams<{ token: string }>();
  const { t, i18n } = useTranslation();
  const router = useRouter();

  const [pageState, setPageState] = useState<PageState>('loading');
  const [appointment, setAppointment] = useState<PublicAppointment | null>(null);
  const [cancelDialogOpen, setCancelDialogOpen] = useState(false);
  const [justificativa, setJustificativa] = useState('');
  const [isCancelling, setIsCancelling] = useState(false);

  const doFetch = (tok: string) => {
    trackingService
      .getByToken(tok)
      .then((data) => {
        setAppointment(data);
        setPageState('loaded');
      })
      .catch((err: unknown) => {
        const status = (err as { response?: { status?: number } })?.response?.status;
        setPageState(status === 404 ? 'invalid' : 'error');
      });
  };

  const handleRetry = () => {
    if (!token) return;
    setPageState('loading');
    doFetch(token);
  };

  useEffect(() => {
    if (!token) return;
    doFetch(token);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [token]);

  async function handleCancel() {
    if (!token) return;
    setIsCancelling(true);
    try {
      const updated = await trackingService.cancelar(token, justificativa.trim() || undefined);
      setAppointment(updated);
      setCancelDialogOpen(false);
      setJustificativa('');
      toast.success(t('trackingPage.cancelSuccess'));
    } catch {
      toast.error(t('trackingPage.cancelError'));
    } finally {
      setIsCancelling(false);
    }
  }

  if (pageState === 'loading') {
    return (
      <div className="flex min-h-screen items-center justify-center">
        <CalendarCheck2 className="h-8 w-8 animate-spin text-[#268596]" strokeWidth={1.5} />
      </div>
    );
  }

  if (pageState === 'invalid') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-red-100 dark:bg-red-900/30">
          <AlertTriangle className="h-10 w-10 text-red-500 dark:text-red-400" strokeWidth={1.5} />
        </div>
        <h1 className="text-xl font-bold text-token-primary">{t('trackingPage.invalidToken')}</h1>
        <p className="text-sm text-token-muted">{t('trackingPage.invalidTokenDesc')}</p>
      </div>
    );
  }

  if (pageState === 'error') {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-4 px-4 text-center">
        <div className="flex h-20 w-20 items-center justify-center rounded-full bg-slate-100 dark:bg-slate-800">
          <AlertCircle className="h-10 w-10 text-slate-500 dark:text-slate-400" strokeWidth={1.5} />
        </div>
        <p className="text-sm text-token-muted">{t('trackingPage.networkError')}</p>
        <Button variant="outline" size="md" onClick={handleRetry}>
          {t('trackingPage.retry')}
        </Button>
      </div>
    );
  }

  if (!appointment) return null;

  const { status, canceladoPor } = appointment;

  const statusConfig = {
    PENDING: {
      icon: <Clock className="h-10 w-10 text-amber-500" strokeWidth={1.5} />,
      bgClass: 'bg-amber-100 dark:bg-amber-900/30',
      label: t('trackingPage.statusPending'),
      badgeClass: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200',
      supportText: t('trackingPage.pendingSupportText'),
    },
    CONFIRMED: {
      icon: (
        <CheckCircle2
          className="h-10 w-10 text-emerald-600 dark:text-emerald-400"
          strokeWidth={1.5}
        />
      ),
      bgClass: 'bg-emerald-100 dark:bg-emerald-900/30',
      label: t('trackingPage.statusConfirmed'),
      badgeClass: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200',
      supportText: t('trackingPage.confirmedSupportText'),
    },
    COMPLETED: {
      icon: <Star className="h-10 w-10 text-[#268596]" strokeWidth={1.5} />,
      bgClass: 'bg-[#e8f5f8] dark:bg-[#268596]/20',
      label: t('trackingPage.statusCompleted'),
      badgeClass: 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300',
      supportText: '',
    },
    CANCELLED: {
      icon: (
        <XCircle className="h-10 w-10 text-red-500 dark:text-red-400" strokeWidth={1.5} />
      ),
      bgClass: 'bg-red-100 dark:bg-red-900/30',
      label:
        canceladoPor === 'ESTABELECIMENTO'
          ? t('trackingPage.statusCancelledByEstablishment')
          : canceladoPor === 'CLIENTE'
            ? t('trackingPage.statusCancelledByClient')
            : t('trackingPage.statusCancelled'),
      badgeClass: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200',
      supportText: '',
    },
  };

  const { icon, bgClass, label, badgeClass, supportText } = statusConfig[status];

  const detailRows = [
    { label: t('trackingPage.cliente'), value: appointment.nomeCliente },
    { label: t('trackingPage.service'), value: appointment.servico.titulo },
    {
      label: t('trackingPage.price'),
      value: formatCurrency(appointment.servico.valor),
    },
    { label: t('trackingPage.establishment'), value: appointment.estabelecimento.nome },
    {
      label: t('trackingPage.dateTime'),
      value: `${formatDate(appointment.dataAgendamento, i18n.language)} · ${formatTime(appointment.horaInicio)} – ${formatTime(appointment.horaFim)}`,
    },
  ];

  return (
    <>
      <div className="flex min-h-screen flex-col items-center px-4 py-12">
        <div className="flex w-full max-w-sm flex-col gap-6">
          <h1 className="text-center text-xl font-bold text-token-primary">
            {t('trackingPage.title')}
          </h1>

          <div className="flex flex-col items-center gap-3">
            <div
              className={`flex h-20 w-20 items-center justify-center rounded-full ${bgClass}`}
            >
              {icon}
            </div>
            <span
              className={`inline-flex items-center rounded-full px-3 py-1 text-sm font-semibold ${badgeClass}`}
            >
              {label}
            </span>
            {supportText && (
              <p className="text-center text-sm text-token-muted">{supportText}</p>
            )}
          </div>

          {/* Justificativa do estabelecimento */}
          {status === 'CANCELLED' &&
            canceladoPor === 'ESTABELECIMENTO' &&
            appointment.justificativaCancelamento && (
              <div className="rounded-xl border border-red-200 bg-red-50 p-4 dark:border-red-800/40 dark:bg-red-950/20">
                <p className="mb-1 text-xs font-semibold uppercase tracking-wide text-red-700 dark:text-red-400">
                  {t('trackingPage.justificativaLabel')}
                </p>
                <p className="text-sm text-red-800 dark:text-red-200">
                  {appointment.justificativaCancelamento}
                </p>
              </div>
            )}

          {/* Detalhes do agendamento */}
          <div className="rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
            {detailRows.map((row, i) => (
              <div
                key={i}
                className={`flex justify-between gap-4 px-4 py-3 text-sm ${
                  i < detailRows.length - 1
                    ? 'border-b border-slate-100 dark:border-slate-700'
                    : ''
                }`}
              >
                <span className="font-medium text-token-muted">{row.label}</span>
                <span className="text-right text-token-primary">{row.value}</span>
              </div>
            ))}
          </div>

          {/* Agendar outro horário (cancelado pelo estabelecimento) */}
          {status === 'CANCELLED' && canceladoPor === 'ESTABELECIMENTO' && (
            <Button
              variant="primary"
              size="lg"
              className="w-full"
              onClick={() => router.push(`/agendar/${appointment.estabelecimento.slug}`)}
            >
              {t('trackingPage.bookAnother')}
            </Button>
          )}

          {/* Cancelar (só quando podeCancelar) */}
          {appointment.podeCancelar && (
            <Button
              variant="outline"
              size="lg"
              className="w-full border-red-300 text-red-700 hover:bg-red-50 dark:border-red-700 dark:text-red-400"
              onClick={() => setCancelDialogOpen(true)}
            >
              {t('trackingPage.cancelButton')}
            </Button>
          )}
        </div>
      </div>

      <Dialog
        open={cancelDialogOpen}
        onClose={() => !isCancelling && setCancelDialogOpen(false)}
        title={t('trackingPage.cancelDialogTitle')}
        confirmLabel={t('trackingPage.cancelConfirmButton')}
        cancelLabel={t('trackingPage.cancelDialogCancel')}
        onConfirm={handleCancel}
        confirmVariant="danger"
        isLoading={isCancelling}
      >
        <div className="flex flex-col gap-3">
          <p className="text-sm text-token-muted">{t('trackingPage.cancelDialogDesc')}</p>
          <div className="relative">
            <textarea
              value={justificativa}
              onChange={(e) => setJustificativa(e.target.value.slice(0, 150))}
              placeholder={t('trackingPage.cancelJustificativaPlaceholder')}
              rows={3}
              className="w-full resize-none rounded-lg border border-slate-200 bg-white px-3 py-2 pb-6 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#268596] focus:outline-none focus:ring-1 focus:ring-[#268596] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <span className="absolute bottom-2 right-3 text-xs text-slate-400">
              {justificativa.length}/150
            </span>
          </div>
        </div>
      </Dialog>
    </>
  );
}
