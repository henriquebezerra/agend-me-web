'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AlertCircle,
  CalendarCheck2,
  Check,
  Lock,
  Loader2,
  Search,
  ThumbsUp,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import type { AppointmentCounters, AppointmentListItem, AppointmentPage, AppointmentStatus } from '@/features/appointments/types';
import appointmentsService from '@/services/appointments.service';
import { useAuthStore } from '@/store/auth.store';
import { buildPageWindow } from '@/lib/utils/paginationUtils';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { Pagination } from './Pagination';

// ─── helpers ─────────────────────────────────────────────────────────────────

const formatDate = (d: Date) => d.toISOString().slice(0, 10);

function todayStr() {
  return formatDate(new Date());
}
function weekEndStr() {
  const d = new Date();
  d.setDate(d.getDate() + 6);
  return formatDate(d);
}
function maxDateStr() {
  const d = new Date();
  d.setDate(d.getDate() + 180);
  return formatDate(d);
}

function formatDisplayDate(dateStr: string, lang: string): string {
  const [year, month, day] = dateStr.split('-').map(Number);
  const d = new Date(year, month - 1, day);
  return new Intl.DateTimeFormat(lang, {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d);
}

function formatTime(timeStr: string): string {
  return timeStr.slice(0, 5);
}

function formatPhone(digits: string): string {
  if (digits.length === 11)
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
  if (digits.length === 10)
    return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return digits;
}

function formatCurrency(value: number): string {
  return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(value);
}

function formatCreatedAt(isoStr: string, lang: string): string {
  if (!isoStr) return '';
  const d = new Date(isoStr);
  return new Intl.DateTimeFormat(lang, {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(d);
}

// ─── status badge ─────────────────────────────────────────────────────────────

const STATUS_BADGE: Record<AppointmentStatus, string> = {
  PENDING: 'bg-amber-100 text-amber-800 dark:bg-amber-900/40 dark:text-amber-200',
  CONFIRMED: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200',
  COMPLETED: 'bg-slate-100 text-slate-700 dark:bg-slate-700 dark:text-slate-300',
  CANCELLED: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200',
};

function StatusBadge({ status, label }: { status: AppointmentStatus; label: string }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_BADGE[status]}`}
    >
      {label}
    </span>
  );
}

// ─── types ────────────────────────────────────────────────────────────────────

type TabKey = AppointmentStatus;

interface CancelTarget {
  ids: number[];
  isBatch: boolean;
}

interface ConfirmTarget {
  ids: number[];
  isBatch: boolean;
}

interface CompleteTarget {
  ids: number[];
  isBatch: boolean;
}

// ─── main component ───────────────────────────────────────────────────────────

interface AppointmentListProps {
  estabelecimentoId: number;
  /** When false (establishment detail), hides the empty-state CTA about sharing the link. */
  showShareCta?: boolean;
  /** 'full' = Dashboard (search, tabs, period, batch); 'simple' = establishment detail (list + icon buttons only). */
  mode?: 'full' | 'simple';
  /** Called whenever counters are refreshed. Used by parent to show pending count. */
  onCountersChange?: (counters: AppointmentCounters | undefined) => void;
}

export function AppointmentList({
  estabelecimentoId,
  showShareCta = true,
  mode = 'full',
  onCountersChange,
}: AppointmentListProps) {
  const { t, i18n } = useTranslation();
  const statusAssinatura = useAuthStore((s) => s.user?.statusAssinatura);
  const isReadOnly = statusAssinatura === 'BLOQUEADA';

  // ── filter state ──────────────────────────────────────────────────────────
  const [activeTab, setActiveTab] = useState<TabKey>('PENDING');
  const [period, setPeriod] = useState<'today' | 'week' | 'all' | 'custom'>('all');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [busca, setBusca] = useState('');
  const [page, setPage] = useState(0); // 0-based

  // ── data state ────────────────────────────────────────────────────────────
  const [data, setData] = useState<AppointmentPage | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // ── selection state ───────────────────────────────────────────────────────
  const [selectedIds, setSelectedIds] = useState<Set<number>>(new Set());

  // ── modal / dialog state ──────────────────────────────────────────────────
  const [detailItem, setDetailItem] = useState<AppointmentListItem | null>(null);
  const [cancelTarget, setCancelTarget] = useState<CancelTarget | null>(null);
  const [cancelJustificativa, setCancelJustificativa] = useState('');
  const [confirmTarget, setConfirmTarget] = useState<ConfirmTarget | null>(null);
  const [completeTarget, setCompleteTarget] = useState<CompleteTarget | null>(null);
  const [isTransitioning, setIsTransitioning] = useState(false);

  const searchTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const maxDate = maxDateStr();

  // ── fetch ──────────────────────────────────────────────────────────────────
  const fetchData = useCallback(
    async (targetPage = page) => {
      setIsLoading(true);
      setError(null);
      try {
        const result = await appointmentsService.list(estabelecimentoId, {
          status: mode === 'simple' ? undefined : activeTab,
          dataInicio: mode === 'simple' ? undefined : (dateFrom || undefined),
          dataFim: mode === 'simple' ? undefined : (dateTo || undefined),
          busca: mode === 'simple' ? undefined : (busca || undefined),
          page: targetPage,
          size: 10,
        });
        setData(result);
        onCountersChange?.(result.contadores);
        // If the page is now empty and we're not on page 0, go back one
        if (result.itens.length === 0 && targetPage > 0) {
          setPage(targetPage - 1);
        }
      } catch {
        setError(t('appointments.errorLoading'));
        onCountersChange?.(undefined);
      } finally {
        setIsLoading(false);
      }
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [estabelecimentoId, activeTab, dateFrom, dateTo, busca, page, mode, t],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loading state before async fetch is intentional
    fetchData(page);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [estabelecimentoId, activeTab, period, dateFrom, dateTo, busca, page]);

  // ── search debounce ────────────────────────────────────────────────────────
  const handleSearchChange = (value: string) => {
    setSearchInput(value);
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    searchTimerRef.current = setTimeout(() => {
      setBusca(value.trim());
      setPage(0);
      setSelectedIds(new Set());
    }, 300);
  };

  const handleClearSearch = () => {
    setSearchInput('');
    setBusca('');
    setPage(0);
    setSelectedIds(new Set());
  };

  // ── period helpers ─────────────────────────────────────────────────────────
  const handleSetPeriod = (p: 'today' | 'week' | 'all') => {
    setPeriod(p);
    setPage(0);
    setSelectedIds(new Set());
    if (p === 'today') {
      const t2 = todayStr();
      setDateFrom(t2);
      setDateTo(t2);
    } else if (p === 'week') {
      setDateFrom(todayStr());
      setDateTo(weekEndStr());
    } else {
      setDateFrom('');
      setDateTo('');
    }
  };

  const handleDateChange = (which: 'from' | 'to', value: string) => {
    setPeriod('custom');
    setPage(0);
    setSelectedIds(new Set());
    if (which === 'from') setDateFrom(value);
    else setDateTo(value);
  };

  // ── tab change ─────────────────────────────────────────────────────────────
  const handleTabChange = (tab: TabKey) => {
    setActiveTab(tab);
    setPage(0);
    setSelectedIds(new Set());
  };

  // ── selection ──────────────────────────────────────────────────────────────
  const actionableItems =
    data?.itens.filter((item) => appointmentsService.isActionable(item.status)) ?? [];

  const toggleSelect = (id: number, checked: boolean) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (checked) next.add(id);
      else next.delete(id);
      return next;
    });
  };

  const toggleSelectAll = (checked: boolean) => {
    if (checked) {
      setSelectedIds(new Set(actionableItems.map((i) => i.id)));
    } else {
      setSelectedIds(new Set());
    }
  };

  const selectedList = Array.from(selectedIds);
  const allSelected =
    actionableItems.length > 0 && actionableItems.every((i) => selectedIds.has(i.id));
  const someSelected = selectedList.length > 0;

  // ── transitions ────────────────────────────────────────────────────────────
  const doTransition = async (action: () => Promise<unknown>, successMsg: string) => {
    setIsTransitioning(true);
    try {
      await action();
      toast.success(successMsg);
      setDetailItem(null);
      setSelectedIds(new Set());
      await fetchData(page);
    } catch {
      toast.error(t('appointments.transitionError'));
    } finally {
      setIsTransitioning(false);
    }
  };

  const handleConfirm = (id: number) => {
    setConfirmTarget({ ids: [id], isBatch: false });
  };

  const handleComplete = (id: number) => {
    setCompleteTarget({ ids: [id], isBatch: false });
  };

  const handleCancel = (ids: number[]) => {
    setCancelJustificativa('');
    setCancelTarget({ ids, isBatch: ids.length > 1 });
  };

  const confirmCancel = async () => {
    if (!cancelTarget) return;
    const { ids, isBatch } = cancelTarget;
    const justif = cancelJustificativa.trim();
    if (!justif) return;

    setIsTransitioning(true);
    try {
      if (isBatch) {
        await appointmentsService.cancelarLote(estabelecimentoId, ids, justif);
        toast.success(t('appointments.batchCancelSuccess', { n: ids.length }));
      } else {
        await appointmentsService.cancelar(estabelecimentoId, ids[0], justif);
        toast.success(t('appointments.cancelSuccess'));
      }
      setCancelTarget(null);
      setCancelJustificativa('');
      setSelectedIds(new Set());
      setDetailItem(null);
      await fetchData(page);
    } catch (err) {
      const errStatus = (err as { response?: { status?: number } })?.response?.status;
      toast.error(t('appointments.transitionError'));
      if (errStatus !== 400) {
        setCancelTarget(null);
        setCancelJustificativa('');
      }
    } finally {
      setIsTransitioning(false);
    }
  };

  const confirmConfirm = () => {
    if (!confirmTarget) return;
    const { ids, isBatch } = confirmTarget;
    setConfirmTarget(null);
    if (isBatch) {
      const pendingIds = (data?.itens ?? [])
        .filter((i) => ids.includes(i.id) && appointmentsService.canConfirm(i.status))
        .map((i) => i.id);
      if (pendingIds.length === 0) return;
      doTransition(
        () => appointmentsService.confirmarLote(estabelecimentoId, pendingIds),
        t('appointments.batchConfirmSuccess', { n: pendingIds.length }),
      );
    } else {
      doTransition(
        () => appointmentsService.confirmar(estabelecimentoId, ids[0]),
        t('appointments.confirmSuccess'),
      );
    }
  };

  const confirmComplete = () => {
    if (!completeTarget) return;
    const { ids, isBatch } = completeTarget;
    setCompleteTarget(null);
    if (isBatch) {
      const confirmedIds = (data?.itens ?? [])
        .filter((i) => ids.includes(i.id) && appointmentsService.canComplete(i.status))
        .map((i) => i.id);
      if (confirmedIds.length === 0) return;
      doTransition(
        () => appointmentsService.concluirLote(estabelecimentoId, confirmedIds),
        t('appointments.batchCompleteSuccess', { n: confirmedIds.length }),
      );
    } else {
      doTransition(
        () => appointmentsService.concluir(estabelecimentoId, ids[0]),
        t('appointments.completeSuccess'),
      );
    }
  };

  const handleBatchConfirm = () => {
    setConfirmTarget({ ids: selectedList, isBatch: true });
  };

  const handleBatchComplete = () => {
    setCompleteTarget({ ids: selectedList, isBatch: true });
  };

  // ── derived ────────────────────────────────────────────────────────────────
  const statusLabel = (s: AppointmentStatus) =>
    t(`appointments.status${s.charAt(0) + s.slice(1).toLowerCase()}` as Parameters<typeof t>[0]);

  const TAB_KEYS: TabKey[] = ['PENDING', 'CONFIRMED', 'COMPLETED', 'CANCELLED'];
  const TAB_LABELS: Record<TabKey, string> = {
    PENDING: t('appointments.tabPending'),
    CONFIRMED: t('appointments.tabConfirmed'),
    COMPLETED: t('appointments.tabCompleted'),
    CANCELLED: t('appointments.tabCancelled'),
  };

  const counters = data?.contadores;
  const totalItems = data?.totalItens ?? 0;
  const totalPages = data?.totalPaginas ?? 1;
  const currentPage1 = page + 1; // 1-based for display
  const pageWindow = buildPageWindow(currentPage1, totalPages);

  const isEmpty = !isLoading && !error && (data?.itens.length ?? 0) === 0;
  const isSearchEmpty = isEmpty && busca.length > 0;

  // ── selected items status analysis (for batch actions) ────────────────────
  const selectedItems = data?.itens.filter((i) => selectedIds.has(i.id)) ?? [];
  const batchCanConfirm = selectedItems.some((i) => appointmentsService.canConfirm(i.status));
  const batchCanComplete = selectedItems.some((i) => appointmentsService.canComplete(i.status));
  const batchCanCancel = selectedItems.some((i) => appointmentsService.canCancel(i.status));

  // ── batch confirm dialog derived ──────────────────────────────────────────
  const batchConfirmAllIds = confirmTarget?.isBatch ? confirmTarget.ids : [];
  const batchConfirmPendingItems = (data?.itens ?? []).filter(
    (i) => batchConfirmAllIds.includes(i.id) && appointmentsService.canConfirm(i.status),
  );
  const batchConfirmAlreadyConfirmedCount =
    batchConfirmAllIds.length - batchConfirmPendingItems.length;
  const batchConfirmDisplay = batchConfirmPendingItems.slice(0, 5);
  const batchConfirmRemaining = batchConfirmPendingItems.length - batchConfirmDisplay.length;

  // ── batch complete dialog derived ─────────────────────────────────────────
  const batchCompleteAllIds = completeTarget?.isBatch ? completeTarget.ids : [];
  const batchCompleteConfirmedItems = (data?.itens ?? []).filter(
    (i) => batchCompleteAllIds.includes(i.id) && appointmentsService.canComplete(i.status),
  );
  const batchCompleteDisplay = batchCompleteConfirmedItems.slice(0, 5);
  const batchCompleteRemaining = batchCompleteConfirmedItems.length - batchCompleteDisplay.length;

  // ─────────────────────────────────────────────────────────────────────────
  return (
    <div className="flex flex-col gap-4">
      {/* ── Read-only badge ────────────────────────────────────────────────── */}
      {isReadOnly && (
        <div className="flex items-center gap-2 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-sm font-medium text-amber-800 dark:border-amber-700/60 dark:bg-amber-950/30 dark:text-amber-200">
          <Lock className="h-4 w-4 shrink-0" strokeWidth={1.5} />
          {t('subscriptionBanner.readOnlyBadge')}
        </div>
      )}

      {/* ── Search (full mode only) ─────────────────────────────────────── */}
      {mode === 'full' && (
        <div className="flex gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => handleSearchChange(e.target.value)}
              placeholder={t('appointments.searchPlaceholder')}
              aria-label={t('appointments.searchLabel')}
              className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#268596] focus:outline-none focus:ring-1 focus:ring-[#268596] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>
          {searchInput && (
            <Button variant="outline" size="md" onClick={handleClearSearch}>
              {t('appointments.clearSearch')}
            </Button>
          )}
        </div>
      )}

      {/* ── Period filter (full mode only) ─────────────────────────────── */}
      {mode === 'full' && (
        <div className="flex flex-wrap items-end gap-2" aria-label="Filtro de período">
          {(['today', 'week', 'all'] as const).map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => handleSetPeriod(p)}
              className={`cursor-pointer rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors ${
                period === p
                  ? 'border-[#268596] bg-[#268596] text-white'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-[#268596]/10'
              }`}
            >
              {t(`appointments.period${p.charAt(0).toUpperCase() + p.slice(1)}` as Parameters<typeof t>[0])}
            </button>
          ))}

          <div className="flex flex-wrap items-end gap-2 sm:ml-auto">
            <div className="flex items-end gap-1">
              <label className="text-xs font-semibold text-[#268596]">
                {t('appointments.periodFrom')}
                <input
                  type="date"
                  value={dateFrom}
                  max={maxDate}
                  onChange={(e) => handleDateChange('from', e.target.value)}
                  className="mt-1 block rounded-lg border border-slate-200 px-2 py-1.5 text-sm text-slate-900 focus:border-[#268596] focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                />
              </label>
            </div>
            <div className="flex items-end gap-1">
              <label className="text-xs font-semibold text-[#268596]">
                {t('appointments.periodTo')}
                <input
                  type="date"
                  value={dateTo}
                  min={dateFrom || undefined}
                  max={maxDate}
                  onChange={(e) => handleDateChange('to', e.target.value)}
                  className="mt-1 block rounded-lg border border-slate-200 px-2 py-1.5 text-sm text-slate-900 focus:border-[#268596] focus:outline-none dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                />
              </label>
            </div>
            {(dateFrom || dateTo) && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => handleSetPeriod('all')}
              >
                {t('appointments.clearDates')}
              </Button>
            )}
          </div>
        </div>
      )}

      {/* ── Tabs (full mode only) ───────────────────────────────────────── */}
      {mode === 'full' && (
        <div className="flex flex-wrap gap-2" role="tablist">
          {TAB_KEYS.map((key) => {
            const count = counters?.[key] ?? 0;
            const isActive = activeTab === key;
            return (
              <button
                key={key}
                role="tab"
                aria-selected={isActive}
                type="button"
                onClick={() => handleTabChange(key)}
                className={`cursor-pointer inline-flex items-center gap-1.5 rounded-full border px-4 py-1.5 text-sm font-semibold transition-colors ${
                  isActive
                    ? 'border-[#268596] bg-[#268596] text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-[#268596]/10'
                }`}
              >
                {TAB_LABELS[key]}
                <span
                  className={`rounded-full px-2 py-0.5 text-xs ${
                    isActive
                      ? 'bg-white/25 text-white'
                      : 'bg-slate-100 text-slate-500 dark:bg-slate-700 dark:text-slate-400'
                  }`}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* ── Batch bar (full mode only) ──────────────────────────────────── */}
      {mode === 'full' && someSelected && (
        <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#bfe0e7] bg-[#f0f8fa] px-4 py-3 dark:border-[#268596]/30 dark:bg-[#268596]/10">
          <span className="text-sm font-medium text-[#1f6377] dark:text-[#60c8d8]">
            {t('appointments.batchSelected', { count: selectedList.length })}
          </span>
          <div className="flex flex-wrap gap-2">
            {batchCanConfirm && (
              <Button
                variant="primary"
                size="sm"
                isLoading={isTransitioning}
                disabled={isReadOnly}
                onClick={handleBatchConfirm}
              >
                {t('appointments.batchConfirm')}
              </Button>
            )}
            {batchCanComplete && (
              <Button
                variant="success"
                size="sm"
                isLoading={isTransitioning}
                disabled={isReadOnly}
                onClick={handleBatchComplete}
              >
                {t('appointments.batchComplete')}
              </Button>
            )}
            {batchCanCancel && (
              <Button
                variant="outline"
                size="sm"
                disabled={isReadOnly}
                onClick={() => handleCancel(selectedList)}
                className="border-red-300 text-red-700 hover:bg-red-50 dark:border-red-700 dark:text-red-400"
              >
                {t('appointments.batchCancel')}
              </Button>
            )}
          </div>
          <button
            type="button"
            onClick={() => setSelectedIds(new Set())}
            className="ml-auto text-sm text-slate-500 hover:text-slate-700 dark:text-slate-400 dark:hover:text-slate-200"
          >
            {t('appointments.batchClearSelection')}
          </button>
        </div>
      )}

      {/* ── Table / Loading / Empty ────────────────────────────────────────── */}
      {isLoading && (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-[#268596]" />
        </div>
      )}

      {!isLoading && error && (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-red-200 bg-red-50/80 px-4 py-10 text-center dark:border-red-800/50 dark:bg-red-950/20">
          <AlertCircle className="h-8 w-8 text-red-500" />
          <p className="text-sm text-red-700 dark:text-red-300">{error}</p>
          <Button variant="outline" size="sm" onClick={() => fetchData(page)}>
            {t('appointments.retry')}
          </Button>
        </div>
      )}

      {!isLoading && !error && isEmpty && (
        <div className="flex flex-col items-center gap-3 py-12 text-center">
          <CalendarCheck2 className="h-12 w-12 text-slate-300 dark:text-slate-600" strokeWidth={1.5} />
          {isSearchEmpty ? (
            <>
              <p className="font-semibold text-slate-700 dark:text-slate-300">
                {t('appointments.emptyFiltered')}
              </p>
              <p className="text-sm text-slate-500">
                {t('appointments.emptyFilteredSub', { term: busca })}
              </p>
              <Button variant="outline" size="sm" onClick={handleClearSearch}>
                {t('appointments.emptyFilteredClear')}
              </Button>
            </>
          ) : (
            <>
              <p className="font-semibold text-slate-700 dark:text-slate-300">
                {t('appointments.emptyGeneral')}
              </p>
              {showShareCta && (
                <p className="text-sm text-slate-500">{t('appointments.emptyGeneralSub')}</p>
              )}
            </>
          )}
        </div>
      )}

      {/* ── Full mode table ────────────────────────────────────────────────── */}
      {mode === 'full' && !isLoading && !error && !isEmpty && (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-x-auto lg:block">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr>
                  <th className="w-10 pb-2 pl-2 pr-3 text-left">
                    <input
                      type="checkbox"
                      aria-label={t('appointments.selectAll')}
                      checked={allSelected}
                      onChange={(e) => toggleSelectAll(e.target.checked)}
                      className="h-4 w-4 cursor-pointer accent-[#268596]"
                    />
                  </th>
                  {(['colClient', 'colService', 'colDateTime', 'colContact', 'colStatus', ''] as const).map(
                    (col, i) => (
                      <th
                        key={i}
                        className="border-b border-slate-200 pb-2 pr-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-700 dark:text-slate-400"
                      >
                        {col ? t(`appointments.${col}` as Parameters<typeof t>[0]) : ''}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {data?.itens.map((item) => (
                  <AppointmentRow
                    key={item.id}
                    item={item}
                    selected={selectedIds.has(item.id)}
                    onToggleSelect={toggleSelect}
                    onOpenDetail={setDetailItem}
                    onConfirm={handleConfirm}
                    onComplete={handleComplete}
                    onCancel={(id) => handleCancel([id])}
                    isTransitioning={isTransitioning}
                    isReadOnly={isReadOnly}
                    dateLabel={formatDisplayDate(item.dataAgendamento, i18n.language)}
                    statusLabel={statusLabel(item.status)}
                    t={t}
                  />
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile/tablet cards */}
          <div className="flex flex-col gap-3 lg:hidden">
            {data?.itens.map((item) => (
              <AppointmentCard
                key={item.id}
                item={item}
                selected={selectedIds.has(item.id)}
                onToggleSelect={toggleSelect}
                onOpenDetail={setDetailItem}
                onConfirm={handleConfirm}
                onComplete={handleComplete}
                onCancel={(id) => handleCancel([id])}
                isTransitioning={isTransitioning}
                isReadOnly={isReadOnly}
                dateLabel={formatDisplayDate(item.dataAgendamento, i18n.language)}
                statusLabel={statusLabel(item.status)}
                t={t}
              />
            ))}
          </div>

          {/* Pagination */}
          <div className="flex flex-col items-center gap-3 pt-2 lg:flex-row lg:justify-between">
            <span className="text-xs text-slate-500">
              {t('appointments.pagerInfo', { count: totalItems })}
              {' '}{t('appointments.simpleInfoSuffix')}
            </span>
            {totalPages > 1 && (
              <Pagination
                current={currentPage1}
                total={totalPages}
                window={pageWindow}
                onPageChange={(p) => {
                  setPage(p - 1);
                  setSelectedIds(new Set());
                }}
                prevLabel={t('appointments.pagerPrev')}
                nextLabel={t('appointments.pagerNext')}
                pageLabel={(p) => t('appointments.pagerPage', { page: p })}
                ariaLabel={t('appointments.pagerAriaLabel')}
              />
            )}
          </div>
        </>
      )}

      {/* ── Simple mode table ──────────────────────────────────────────────── */}
      {mode === 'simple' && !isLoading && !error && !isEmpty && (
        <>
          {/* Desktop table */}
          <div className="hidden overflow-x-auto sm:block">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr>
                  {(['colClient', 'colService', 'colDateTime', 'colStatus'] as const).map((col, i) => (
                    <th
                      key={i}
                      className="border-b border-slate-200 pb-2 pr-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-700 dark:text-slate-400"
                    >
                      {t(`appointments.${col}` as Parameters<typeof t>[0])}
                    </th>
                  ))}
                  <th className="border-b border-slate-200 pb-2 pr-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:border-slate-700 dark:text-slate-400">
                    {t('appointments.colActions')}
                  </th>
                </tr>
              </thead>
              <tbody>
                {data?.itens.map((item) => (
                  <SimpleAppointmentRow
                    key={item.id}
                    item={item}
                    onOpenDetail={setDetailItem}
                    onConfirm={handleConfirm}
                    onComplete={handleComplete}
                    onCancel={(id) => handleCancel([id])}
                    isTransitioning={isTransitioning}
                    isReadOnly={isReadOnly}
                    dateLabel={formatDisplayDate(item.dataAgendamento, i18n.language)}
                    statusLabel={statusLabel(item.status)}
                    t={t}
                  />
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards (simple) */}
          <div className="flex flex-col gap-3 sm:hidden">
            {data?.itens.map((item) => (
              <SimpleAppointmentCard
                key={item.id}
                item={item}
                onOpenDetail={setDetailItem}
                onConfirm={handleConfirm}
                onComplete={handleComplete}
                onCancel={(id) => handleCancel([id])}
                isTransitioning={isTransitioning}
                isReadOnly={isReadOnly}
                dateLabel={formatDisplayDate(item.dataAgendamento, i18n.language)}
                statusLabel={statusLabel(item.status)}
                t={t}
              />
            ))}
          </div>

          {/* Pagination */}
          <div className="flex flex-col items-center gap-3 pt-2 sm:flex-row sm:justify-between">
            <span className="text-xs text-slate-500">
              {t('appointments.pagerInfo', { count: totalItems })}
              {' '}{t('appointments.simpleInfoSuffix')}
            </span>
            {totalPages > 1 && (
              <Pagination
                current={currentPage1}
                total={totalPages}
                window={pageWindow}
                onPageChange={(p) => setPage(p - 1)}
                prevLabel={t('appointments.pagerPrev')}
                nextLabel={t('appointments.pagerNext')}
                pageLabel={(p) => t('appointments.pagerPage', { page: p })}
                ariaLabel={t('appointments.pagerAriaLabel')}
              />
            )}
          </div>
        </>
      )}

      {/* ── Detail modal ───────────────────────────────────────────────────── */}
      <Dialog
        open={!!detailItem}
        onClose={() => !isTransitioning && setDetailItem(null)}
        title={t('appointments.modalTitle')}
      >
        {detailItem && (
          <AppointmentDetailBody
            item={detailItem}
            onConfirm={handleConfirm}
            onComplete={handleComplete}
            onCancel={(id) => handleCancel([id])}
            onClose={() => !isTransitioning && setDetailItem(null)}
            isTransitioning={isTransitioning}
            isReadOnly={isReadOnly}
            lang={i18n.language}
            statusLabel={statusLabel(detailItem.status)}
            t={t}
          />
        )}
      </Dialog>

      {/* ── Cancel confirmation dialog ──────────────────────────────────────── */}
      <Dialog
        open={!!cancelTarget}
        onClose={() => {
          if (!isTransitioning) {
            setCancelTarget(null);
            setCancelJustificativa('');
          }
        }}
        title={
          cancelTarget?.isBatch
            ? t('appointments.cancelBatchDialogTitle', { count: cancelTarget.ids.length })
            : t('appointments.cancelDialogTitle')
        }
        confirmLabel={t('appointments.cancelDialogConfirm')}
        cancelLabel={t('appointments.cancelDialogCancel')}
        onConfirm={confirmCancel}
        confirmVariant="danger"
        isLoading={isTransitioning}
        disableConfirm={cancelJustificativa.trim() === ''}
      >
        <div className="flex flex-col gap-3">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {cancelTarget?.isBatch
              ? t('appointments.cancelBatchDialogDesc')
              : t('appointments.cancelDialogDesc')}
          </p>

          {/* Quick reason chips */}
          <div className="flex flex-wrap gap-2">
            {([
              t('appointments.cancelReasonUnexpected'),
              t('appointments.cancelReasonClosed'),
              t('appointments.cancelReasonReschedule'),
            ] as string[]).map((reason) => (
              <button
                key={reason}
                type="button"
                onClick={() => setCancelJustificativa(reason)}
                className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                  cancelJustificativa === reason
                    ? 'border-[#268596] bg-[#268596] text-white'
                    : 'border-slate-200 bg-white text-slate-600 hover:border-[#268596] hover:text-[#268596] dark:border-slate-600 dark:bg-slate-800 dark:text-slate-300'
                }`}
              >
                {reason}
              </button>
            ))}
          </div>

          {/* Justificativa textarea */}
          <div className="relative">
            <textarea
              value={cancelJustificativa}
              onChange={(e) => setCancelJustificativa(e.target.value.slice(0, 150))}
              placeholder={t('appointments.cancelJustificativaPlaceholder')}
              rows={3}
              className="w-full resize-none rounded-lg border border-slate-200 bg-white px-3 py-2 pb-6 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#268596] focus:outline-none focus:ring-1 focus:ring-[#268596] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
            <span className="absolute bottom-2 right-3 text-xs text-slate-400">
              {t('appointments.cancelJustificativaCounter', { count: cancelJustificativa.length })}
            </span>
          </div>
        </div>
      </Dialog>

      {/* ── Confirm individual dialog ───────────────────────────────────────── */}
      <Dialog
        open={!!confirmTarget && !confirmTarget.isBatch}
        onClose={() => !isTransitioning && setConfirmTarget(null)}
        title={t('appointments.confirmDialogTitle')}
        confirmLabel={t('appointments.confirmDialogConfirm')}
        cancelLabel={t('appointments.confirmDialogCancel')}
        onConfirm={confirmConfirm}
        isLoading={isTransitioning}
      >
        {confirmTarget && !confirmTarget.isBatch && (() => {
          const item = data?.itens.find((i) => i.id === confirmTarget.ids[0]);
          if (!item) return null;
          return (
            <div className="flex flex-col gap-4">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {t('appointments.confirmDialogDesc')}
              </p>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/50">
                <p className="text-sm text-slate-900 dark:text-slate-100">
                  <strong>{item.nomeCliente}</strong>
                  {' · '}
                  {item.servico.titulo}
                </p>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {formatDisplayDate(item.dataAgendamento, i18n.language)}
                  {' · '}
                  {formatTime(item.horaInicio)} – {formatTime(item.horaFim)}
                </p>
              </div>
            </div>
          );
        })()}
      </Dialog>

      {/* ── Confirm batch dialog ────────────────────────────────────────────── */}
      <Dialog
        open={!!confirmTarget?.isBatch}
        onClose={() => !isTransitioning && setConfirmTarget(null)}
        title={t('appointments.confirmBatchDialogTitle')}
        confirmLabel={t('appointments.confirmBatchButtonLabel', { count: batchConfirmPendingItems.length })}
        cancelLabel={t('appointments.confirmDialogCancel')}
        onConfirm={confirmConfirm}
        isLoading={isTransitioning}
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t('appointments.confirmBatchDialogDesc', {
              total: confirmTarget?.ids.length ?? 0,
              pending: batchConfirmPendingItems.length,
            })}
          </p>
          <div className="rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50">
            {batchConfirmDisplay.map((item, i) => (
              <div
                key={item.id}
                className={`flex items-baseline justify-between px-4 py-2.5 text-sm ${
                  i > 0 ? 'border-t border-slate-200 dark:border-slate-700' : ''
                }`}
              >
                <span className="text-slate-900 dark:text-slate-100">
                  <strong>{item.nomeCliente}</strong>
                  {' · '}
                  {item.servico.titulo}
                </span>
                <span className="ml-4 whitespace-nowrap text-slate-500">
                  {item.dataAgendamento.slice(5).replace('-', '/')}{' · '}{formatTime(item.horaInicio)}
                </span>
              </div>
            ))}
            {batchConfirmRemaining > 0 && (
              <div className="border-t border-slate-200 px-4 py-2.5 text-sm text-slate-400 dark:border-slate-700">
                {t('appointments.confirmBatchDialogMoreItems', { n: batchConfirmRemaining })}
              </div>
            )}
          </div>
          {batchConfirmAlreadyConfirmedCount > 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-800 dark:border-amber-800/40 dark:bg-amber-900/20 dark:text-amber-200">
              {t('appointments.confirmBatchAlreadyConfirmed', {
                n: batchConfirmAlreadyConfirmedCount,
              })}
            </div>
          )}
        </div>
      </Dialog>

      {/* ── Complete individual dialog ──────────────────────────────────────── */}
      <Dialog
        open={!!completeTarget && !completeTarget.isBatch}
        onClose={() => !isTransitioning && setCompleteTarget(null)}
        title={t('appointments.completeDialogTitle')}
        confirmLabel={t('appointments.completeDialogConfirm')}
        cancelLabel={t('appointments.completeDialogCancel')}
        onConfirm={confirmComplete}
        confirmVariant="success"
        isLoading={isTransitioning}
      >
        {completeTarget && !completeTarget.isBatch && (() => {
          const item = data?.itens.find((i) => i.id === completeTarget.ids[0]);
          if (!item) return null;
          return (
            <div className="flex flex-col gap-4">
              <p className="text-sm text-slate-500 dark:text-slate-400">
                {t('appointments.completeDialogDesc')}
              </p>
              <div className="rounded-lg border border-slate-200 bg-slate-50 p-4 dark:border-slate-700 dark:bg-slate-800/50">
                <p className="text-sm text-slate-900 dark:text-slate-100">
                  <strong>{item.nomeCliente}</strong>
                  {' · '}
                  {item.servico.titulo}
                </p>
                <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
                  {formatDisplayDate(item.dataAgendamento, i18n.language)}
                  {' · '}
                  {formatTime(item.horaInicio)} – {formatTime(item.horaFim)}
                </p>
              </div>
            </div>
          );
        })()}
      </Dialog>

      {/* ── Complete batch dialog ───────────────────────────────────────────── */}
      <Dialog
        open={!!completeTarget?.isBatch}
        onClose={() => !isTransitioning && setCompleteTarget(null)}
        title={t('appointments.completeBatchDialogTitle')}
        confirmLabel={t('appointments.completeBatchButtonLabel', { count: batchCompleteConfirmedItems.length })}
        cancelLabel={t('appointments.completeDialogCancel')}
        onConfirm={confirmComplete}
        confirmVariant="success"
        isLoading={isTransitioning}
      >
        <div className="flex flex-col gap-4">
          <p className="text-sm text-slate-500 dark:text-slate-400">
            {t('appointments.completeBatchDialogDesc', {
              total: completeTarget?.ids.length ?? 0,
              confirmed: batchCompleteConfirmedItems.length,
            })}
          </p>
          <div className="rounded-lg border border-slate-200 bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50">
            {batchCompleteDisplay.map((item, i) => (
              <div
                key={item.id}
                className={`flex items-baseline justify-between px-4 py-2.5 text-sm ${
                  i > 0 ? 'border-t border-slate-200 dark:border-slate-700' : ''
                }`}
              >
                <span className="text-slate-900 dark:text-slate-100">
                  <strong>{item.nomeCliente}</strong>
                  {' · '}
                  {item.servico.titulo}
                </span>
                <span className="ml-4 whitespace-nowrap text-slate-500">
                  {item.dataAgendamento.slice(5).replace('-', '/')}{' · '}{formatTime(item.horaInicio)}
                </span>
              </div>
            ))}
            {batchCompleteRemaining > 0 && (
              <div className="border-t border-slate-200 px-4 py-2.5 text-sm text-slate-400 dark:border-slate-700">
                {t('appointments.completeBatchDialogMoreItems', { n: batchCompleteRemaining })}
              </div>
            )}
          </div>
        </div>
      </Dialog>
    </div>
  );
}

// ─── Action icon-buttons (shared) ────────────────────────────────────────────

interface ActionButtonsProps {
  item: AppointmentListItem;
  isTransitioning: boolean;
  isReadOnly?: boolean;
  onConfirm: (id: number) => void;
  onComplete: (id: number) => void;
  onCancel: (id: number) => void;
  t: ReturnType<typeof useTranslation>['t'];
}

function AppointmentActionButtons({
  item,
  isTransitioning,
  isReadOnly,
  onConfirm,
  onComplete,
  onCancel,
  t,
}: ActionButtonsProps) {
  const canConfirm = appointmentsService.canConfirm(item.status);
  const canComplete = appointmentsService.canComplete(item.status);
  const canCancel = appointmentsService.canCancel(item.status);

  return (
    <>
      {canConfirm && (
        <button
          type="button"
          disabled={isTransitioning || isReadOnly}
          onClick={() => onConfirm(item.id)}
          aria-label={t('appointments.iconConfirmLabel', { name: item.nomeCliente })}
          title={t('appointments.actionConfirm')}
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-[#268596] transition-colors hover:bg-[#268596]/10 active:bg-[#268596]/20 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ThumbsUp className="h-[18px] w-[18px]" />
        </button>
      )}
      {canComplete && (
        <button
          type="button"
          disabled={isTransitioning || isReadOnly}
          onClick={() => onComplete(item.id)}
          aria-label={t('appointments.iconCompleteLabel', { name: item.nomeCliente })}
          title={t('appointments.actionComplete')}
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-emerald-600 transition-colors hover:bg-emerald-50 active:bg-emerald-100 dark:text-emerald-400 dark:hover:bg-emerald-900/20 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <Check className="h-[18px] w-[18px]" />
        </button>
      )}
      {canCancel && (
        <button
          type="button"
          disabled={isTransitioning || isReadOnly}
          onClick={() => onCancel(item.id)}
          aria-label={t('appointments.iconCancelLabel', { name: item.nomeCliente })}
          title={t('appointments.actionCancel')}
          className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full text-red-500 transition-colors hover:bg-red-50 active:bg-red-100 dark:text-red-400 dark:hover:bg-red-900/20 disabled:cursor-not-allowed disabled:opacity-40"
        >
          <X className="h-[18px] w-[18px]" />
        </button>
      )}
    </>
  );
}

// ─── Row (desktop, full mode) ──────────────────────────────────────────────────

interface RowProps {
  item: AppointmentListItem;
  selected: boolean;
  onToggleSelect: (id: number, checked: boolean) => void;
  onOpenDetail: (item: AppointmentListItem) => void;
  onConfirm: (id: number) => void;
  onComplete: (id: number) => void;
  onCancel: (id: number) => void;
  isTransitioning: boolean;
  isReadOnly?: boolean;
  dateLabel: string;
  statusLabel: string;
  t: ReturnType<typeof useTranslation>['t'];
}

function AppointmentRow({
  item,
  selected,
  onToggleSelect,
  onOpenDetail,
  onConfirm,
  onComplete,
  onCancel,
  isTransitioning,
  isReadOnly,
  dateLabel,
  statusLabel,
  t,
}: RowProps) {
  const canConfirm = appointmentsService.canConfirm(item.status);
  const canComplete = appointmentsService.canComplete(item.status);
  const canCancel = appointmentsService.canCancel(item.status);
  const isActionable = canConfirm || canComplete || canCancel;

  return (
    <tr
      className="cursor-pointer transition-colors hover:bg-[#f0f8fa] dark:hover:bg-[#268596]/10"
      onClick={() => onOpenDetail(item)}
    >
      <td className="py-3 pl-2 pr-3" onClick={(e) => e.stopPropagation()}>
        {isActionable && !isReadOnly && (
          <input
            type="checkbox"
            aria-label={t('appointments.selectItem', { name: item.nomeCliente })}
            checked={selected}
            onChange={(e) => onToggleSelect(item.id, e.target.checked)}
            className="h-4 w-4 cursor-pointer accent-[#268596]"
          />
        )}
      </td>
      <td className="border-b border-slate-100 py-3 pr-3 dark:border-slate-700/50">
        <span className="font-semibold text-slate-900 dark:text-slate-100">
          {item.nomeCliente}
        </span>
      </td>
      <td className="border-b border-slate-100 py-3 pr-3 dark:border-slate-700/50">
        <span className="text-slate-700 dark:text-slate-300">{item.servico.titulo}</span>
        <br />
        <span className="text-xs text-slate-400">{item.servico.duracaoMinutos} min</span>
      </td>
      <td className="border-b border-slate-100 py-3 pr-3 dark:border-slate-700/50">
        <span className="text-slate-700 dark:text-slate-300">{dateLabel}</span>
        <br />
        <span className="text-xs text-slate-400">
          {formatTime(item.horaInicio)} – {formatTime(item.horaFim)}
        </span>
      </td>
      <td className="border-b border-slate-100 py-3 pr-3 text-slate-600 dark:border-slate-700/50 dark:text-slate-400">
        {formatPhone(item.contato)}
      </td>
      <td className="border-b border-slate-100 py-3 pr-3 dark:border-slate-700/50">
        <StatusBadge status={item.status} label={statusLabel} />
      </td>
      <td
        className="border-b border-slate-100 py-3 pr-2 dark:border-slate-700/50"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex flex-wrap items-center gap-1">
          {canConfirm && (
            <Button
              variant="primary"
              size="sm"
              isLoading={isTransitioning}
              disabled={isReadOnly}
              onClick={() => onConfirm(item.id)}
            >
              {t('appointments.actionConfirm')}
            </Button>
          )}
          {canComplete && (
            <Button
              variant="success"
              size="sm"
              isLoading={isTransitioning}
              disabled={isReadOnly}
              onClick={() => onComplete(item.id)}
            >
              {t('appointments.actionComplete')}
            </Button>
          )}
          {canCancel && (
            <Button
              variant="outline"
              size="sm"
              disabled={isReadOnly}
              onClick={() => onCancel(item.id)}
              className="border-red-300 text-red-700 hover:bg-red-50 dark:border-red-700 dark:text-red-400"
            >
              {t('appointments.actionCancel')}
            </Button>
          )}
        </div>
      </td>
    </tr>
  );
}

// ─── Card (mobile/tablet, full mode) ──────────────────────────────────────────────────

function AppointmentCard({
  item,
  selected,
  onToggleSelect,
  onOpenDetail,
  onConfirm,
  onComplete,
  onCancel,
  isTransitioning,
  isReadOnly,
  dateLabel,
  statusLabel,
  t,
}: RowProps) {
  const isActionable = appointmentsService.isActionable(item.status);

  return (
    <div
      role="button"
      tabIndex={0}
      className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-800"
      onClick={() => onOpenDetail(item)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenDetail(item);
        }
      }}
    >
      <div className="mb-2 flex items-start justify-between gap-2">
        <div className="flex items-center gap-2">
          {isActionable && !isReadOnly && (
            <input
              type="checkbox"
              aria-label={t('appointments.selectItem', { name: item.nomeCliente })}
              checked={selected}
              onChange={(e) => {
                e.stopPropagation();
                onToggleSelect(item.id, e.target.checked);
              }}
              onClick={(e) => e.stopPropagation()}
              className="h-4 w-4 cursor-pointer accent-[#268596]"
            />
          )}
          <span className="font-semibold text-slate-900 dark:text-slate-100">
            {item.nomeCliente}
          </span>
        </div>
        <StatusBadge status={item.status} label={statusLabel} />
      </div>

      <div className="mb-1 text-sm text-slate-700 dark:text-slate-300">{item.servico.titulo}</div>
      <div className="mb-1 text-xs text-slate-500">
        {dateLabel} · {formatTime(item.horaInicio)} – {formatTime(item.horaFim)}
      </div>
      <div className="text-xs text-slate-500">{formatPhone(item.contato)}</div>

      {isActionable && (
        <div
          className="mt-2 flex justify-end gap-0.5"
          onClick={(e) => e.stopPropagation()}
        >
          <AppointmentActionButtons
            item={item}
            isTransitioning={isTransitioning}
            isReadOnly={isReadOnly}
            onConfirm={onConfirm}
            onComplete={onComplete}
            onCancel={onCancel}
            t={t}
          />
        </div>
      )}
    </div>
  );
}

// ─── Row (desktop, simple mode) ────────────────────────────────────────────────

interface SimpleRowProps {
  item: AppointmentListItem;
  onOpenDetail: (item: AppointmentListItem) => void;
  onConfirm: (id: number) => void;
  onComplete: (id: number) => void;
  onCancel: (id: number) => void;
  isTransitioning: boolean;
  isReadOnly?: boolean;
  dateLabel: string;
  statusLabel: string;
  t: ReturnType<typeof useTranslation>['t'];
}

function SimpleAppointmentRow({
  item,
  onOpenDetail,
  onConfirm,
  onComplete,
  onCancel,
  isTransitioning,
  isReadOnly,
  dateLabel,
  statusLabel,
  t,
}: SimpleRowProps) {
  return (
    <tr
      className="cursor-pointer transition-colors hover:bg-[#f0f8fa] dark:hover:bg-[#268596]/10"
      onClick={() => onOpenDetail(item)}
    >
      {/* Cliente */}
      <td className="border-b border-slate-100 py-3 pr-3 dark:border-slate-700/50">
        <span className="font-semibold text-slate-900 dark:text-slate-100">{item.nomeCliente}</span>
        <br />
        <span className="text-xs text-slate-400">{formatPhone(item.contato)}</span>
      </td>
      {/* Serviço */}
      <td className="border-b border-slate-100 py-3 pr-3 dark:border-slate-700/50">
        <span className="text-slate-700 dark:text-slate-300">{item.servico.titulo}</span>
        <br />
        <span className="text-xs text-slate-400">{item.servico.duracaoMinutos} min</span>
      </td>
      {/* Data e hora */}
      <td className="border-b border-slate-100 py-3 pr-3 dark:border-slate-700/50">
        <span className="text-slate-700 dark:text-slate-300">{dateLabel}</span>
        <br />
        <span className="text-xs text-slate-400">
          {formatTime(item.horaInicio)} – {formatTime(item.horaFim)}
        </span>
      </td>
      {/* Status */}
      <td className="border-b border-slate-100 py-3 pr-3 dark:border-slate-700/50">
        <StatusBadge status={item.status} label={statusLabel} />
      </td>
      {/* Ações */}
      <td
        className="border-b border-slate-100 py-3 pr-2 dark:border-slate-700/50"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center gap-0.5">
          <AppointmentActionButtons
            item={item}
            isTransitioning={isTransitioning}
            isReadOnly={isReadOnly}
            onConfirm={onConfirm}
            onComplete={onComplete}
            onCancel={onCancel}
            t={t}
          />
        </div>
      </td>
    </tr>
  );
}

// ─── Card (mobile, simple mode) ────────────────────────────────────────────────

function SimpleAppointmentCard({
  item,
  onOpenDetail,
  onConfirm,
  onComplete,
  onCancel,
  isTransitioning,
  isReadOnly,
  dateLabel,
  statusLabel,
  t,
}: SimpleRowProps) {
  const isActionable = appointmentsService.isActionable(item.status);

  return (
    <div
      role="button"
      tabIndex={0}
      className="cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-800"
      onClick={() => onOpenDetail(item)}
      onKeyDown={(e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          onOpenDetail(item);
        }
      }}
    >
      <div className="mb-1 flex items-start justify-between gap-2">
        <span className="font-semibold text-slate-900 dark:text-slate-100">{item.nomeCliente}</span>
        <StatusBadge status={item.status} label={statusLabel} />
      </div>
      <div className="mb-1 text-xs text-slate-500">{formatPhone(item.contato)}</div>
      <div className="text-xs text-slate-500">
        {dateLabel} · {formatTime(item.horaInicio)} – {formatTime(item.horaFim)}
      </div>
      {isActionable && (
        <div
          className="mt-2 flex justify-end gap-0.5"
          onClick={(e) => e.stopPropagation()}
        >
          <AppointmentActionButtons
            item={item}
            isTransitioning={isTransitioning}
            isReadOnly={isReadOnly}
            onConfirm={onConfirm}
            onComplete={onComplete}
            onCancel={onCancel}
            t={t}
          />
        </div>
      )}
    </div>
  );
}

// ─── Detail body ───────────────────────────────────────────────────────────────

interface DetailBodyProps {
  item: AppointmentListItem;
  onConfirm: (id: number) => void;
  onComplete: (id: number) => void;
  onCancel: (id: number) => void;
  onClose: () => void;
  isTransitioning: boolean;
  isReadOnly?: boolean;
  lang: string;
  statusLabel: string;
  t: ReturnType<typeof useTranslation>['t'];
}

function AppointmentDetailBody({
  item,
  onConfirm,
  onComplete,
  onCancel,
  onClose,
  isTransitioning,
  isReadOnly,
  lang,
  statusLabel,
  t,
}: DetailBodyProps) {
  const canConfirm = appointmentsService.canConfirm(item.status);
  const canComplete = appointmentsService.canComplete(item.status);
  const canCancel = appointmentsService.canCancel(item.status);

  const rows: { label: string; value: React.ReactNode }[] = [
    { label: t('appointments.modalClient'), value: item.nomeCliente },
    {
      label: t('appointments.modalService'),
      value: (
        <span>
          {item.servico.titulo}
          <span className="ml-2 text-xs text-slate-400">
            {t('appointments.modalDuration', { min: item.servico.duracaoMinutos })} ·{' '}
            {formatCurrency(item.servico.valor)}
          </span>
        </span>
      ),
    },
    {
      label: t('appointments.modalDateTime'),
      value: `${formatDisplayDate(item.dataAgendamento, lang)} · ${formatTime(item.horaInicio)} – ${formatTime(item.horaFim)}`,
    },
    { label: t('appointments.modalContact'), value: formatPhone(item.contato) },
    {
      label: t('appointments.modalStatus'),
      value: <StatusBadge status={item.status} label={statusLabel} />,
    },
  ];
  if (item.observacao) {
    rows.push({ label: t('appointments.modalNote'), value: item.observacao });
  }
  if (item.status === 'CANCELLED' && item.canceladoPor) {
    rows.push({
      label: t('appointments.modalCancelledBy'),
      value:
        item.canceladoPor === 'ESTABELECIMENTO'
          ? t('appointments.cancelledByEstablishment')
          : t('appointments.cancelledByClient'),
    });
  }
  if (item.status === 'CANCELLED' && item.justificativaCancelamento) {
    rows.push({ label: t('appointments.modalJustificativa'), value: item.justificativaCancelamento });
  }
  rows.push({
    label: t('appointments.modalCreatedAt'),
    value: formatCreatedAt(item.criadoEm, lang),
  });

  const hasActions = canConfirm || canComplete || canCancel;

  return (
    <div className="flex flex-col gap-1">
      {rows.map((row, i) => (
        <div
          key={i}
          className="flex justify-between gap-4 border-b border-slate-100 py-2.5 text-sm last:border-0 dark:border-slate-700/50"
        >
          <span className="font-medium text-slate-500 dark:text-slate-400">{row.label}</span>
          <span className="text-right text-slate-800 dark:text-slate-200">{row.value}</span>
        </div>
      ))}

      {/* Footer: Fechar | spacer | [Cancelar agendamento] [Confirmar/Concluir] */}
      <div className="mt-4 flex flex-col-reverse gap-2 border-t border-slate-100 pt-4 dark:border-slate-700/50 sm:flex-row sm:flex-wrap sm:items-center">
        {/* Fechar — left on desktop, last visually on mobile (flex-col-reverse) */}
        <Button
          variant="outline"
          size="md"
          className="min-h-[44px] w-full sm:w-auto"
          onClick={onClose}
          disabled={isTransitioning}
        >
          {t('appointments.actionClose')}
        </Button>

        {/* Spacer — desktop only */}
        <div className="hidden flex-1 sm:block" />

        {/* Cancelar agendamento — destructive outline red */}
        {canCancel && (
          <Button
            variant="outline"
            size="md"
            className="min-h-[44px] w-full border-red-300 text-red-700 hover:bg-red-50 dark:border-red-700 dark:text-red-400 sm:w-auto"
            onClick={() => onCancel(item.id)}
            disabled={isTransitioning || isReadOnly}
          >
            {t('appointments.actionCancelBooking')}
          </Button>
        )}

        {/* Primary action — teal */}
        {canConfirm && (
          <Button
            variant="primary"
            size="md"
            className="min-h-[44px] w-full sm:w-auto"
            isLoading={isTransitioning}
            disabled={isReadOnly}
            onClick={() => onConfirm(item.id)}
          >
            {t('appointments.actionConfirm')}
          </Button>
        )}
        {canComplete && (
          <Button
            variant="success"
            size="md"
            className="min-h-[44px] w-full sm:w-auto"
            isLoading={isTransitioning}
            disabled={isReadOnly}
            onClick={() => onComplete(item.id)}
          >
            {t('appointments.actionComplete')}
          </Button>
        )}

        {/* Final states: only Fechar is shown (already rendered above) */}
        {!hasActions && <div className="hidden sm:block" />}
      </div>
    </div>
  );
}
