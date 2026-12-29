'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { AlertCircle, Loader2, Search } from 'lucide-react';
import { toast } from 'sonner';
import { useAuthStore } from '@/store/auth.store';
import { Button } from '@/components/ui/Button';
import { Dialog } from '@/components/ui/Dialog';
import { Pagination } from '@/components/ui/Pagination';
import adminService, { type AdminUserItem } from '@/services/admin.service';
import { buildPageWindow } from '@/lib/utils/paginationUtils';
import { ROUTES } from '@/constants';

// ─── helpers ──────────────────────────────────────────────────────────────────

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
  return new Intl.DateTimeFormat(lang, { day: '2-digit', month: '2-digit', year: 'numeric' }).format(date);
}

// ─── Status badge ──────────────────────────────────────────────────────────────

function StatusBadge({ status, t }: { status: AdminUserItem['statusAssinatura']; t: ReturnType<typeof useTranslation>['t'] }) {
  const cfg = {
    TRIAL: { cls: 'bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200', label: t('admin.statusTrial') },
    ATIVA: { cls: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/40 dark:text-emerald-200', label: t('admin.statusActive') },
    BLOQUEADA: { cls: 'bg-red-100 text-red-800 dark:bg-red-900/40 dark:text-red-200', label: t('admin.statusBlocked') },
  }[status];
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-semibold ${cfg.cls}`}>
      {cfg.label}
    </span>
  );
}

// ─── Expiry cell ───────────────────────────────────────────────────────────────

function ExpiryCell({ item, t, lang }: { item: AdminUserItem; t: ReturnType<typeof useTranslation>['t']; lang: string }) {
  const days = daysUntil(item.vencimentoAssinatura);
  let subtitle: string;
  if (days === 0) subtitle = t('admin.expiresToday');
  else if (days > 0) subtitle = t('admin.expiresInDays', { count: days });
  else subtitle = t('admin.expiredDaysAgo', { count: Math.abs(days) });

  return (
    <div>
      <div className="text-sm text-slate-700 dark:text-slate-300">
        {formatExpiry(item.vencimentoAssinatura, lang)}
      </div>
      <div className={`text-xs ${days <= 0 ? 'text-red-600 dark:text-red-400' : days <= 3 ? 'text-amber-600 dark:text-amber-400' : 'text-slate-400'}`}>
        {subtitle}
      </div>
    </div>
  );
}

// ─── Main page ─────────────────────────────────────────────────────────────────

const PAGE_SIZE = 20;

export default function AdminPage() {
  const { t, i18n } = useTranslation();
  const router = useRouter();
  const user = useAuthStore((s) => s.user);
  const isSessionLoading = useAuthStore((s) => s.isLoading);

  const [items, setItems] = useState<AdminUserItem[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(0);
  const [searchInput, setSearchInput] = useState('');
  const [busca, setBusca] = useState('');
  const [isLoading, setIsLoading] = useState(true);
  const [networkError, setNetworkError] = useState(false);
  const [actioningId, setActioningId] = useState<number | null>(null);
  const [blockTarget, setBlockTarget] = useState<AdminUserItem | null>(null);

  const searchRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const pageWindow = buildPageWindow(page + 1, totalPages);

  // Redirect non-admin users
  useEffect(() => {
    if (!isSessionLoading && user !== null && user.role !== 'Admin') {
      router.replace(ROUTES.DASHBOARD);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isSessionLoading, user?.role]);

  const fetchUsers = useCallback(
    async (p = page, q = busca) => {
      setIsLoading(true);
      setNetworkError(false);
      try {
        const result = await adminService.listUsers({ busca: q || undefined, pagina: p, tamanho: PAGE_SIZE });
        setItems(result.itens);
        setTotal(result.total);
      } catch {
        setNetworkError(true);
      } finally {
        setIsLoading(false);
      }
    },
    [page, busca],
  );

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- loading state before async fetch is intentional
    if (user?.role === 'Admin') fetchUsers(page, busca);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page, busca, user?.role]);

  const handleSearchChange = (value: string) => {
    setSearchInput(value);
    if (searchRef.current) clearTimeout(searchRef.current);
    searchRef.current = setTimeout(() => {
      setBusca(value.trim());
      setPage(0);
    }, 300);
  };

  const handleActivate = async (item: AdminUserItem) => {
    setActioningId(item.id);
    try {
      const updated = await adminService.ativar(item.id);
      setItems((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      toast.success(t('admin.activateSuccess'));
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('admin.errorNetwork'));
    } finally {
      setActioningId(null);
    }
  };

  const handleBlockConfirm = async () => {
    if (!blockTarget) return;
    setActioningId(blockTarget.id);
    try {
      const updated = await adminService.bloquear(blockTarget.id);
      setItems((prev) => prev.map((u) => (u.id === updated.id ? updated : u)));
      toast.success(t('admin.blockSuccess'));
      setBlockTarget(null);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : t('admin.errorNetwork'));
    } finally {
      setActioningId(null);
    }
  };

  if (isSessionLoading || user?.role !== 'Admin') return null;

  return (
    <div className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-bold text-token-primary">{t('admin.title')}</h1>
        <p className="mt-1 text-sm text-token-muted">{t('admin.subtitle')}</p>
      </div>

      {/* Search */}
      <div className="relative max-w-sm">
        <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
        <input
          type="search"
          value={searchInput}
          onChange={(e) => handleSearchChange(e.target.value)}
          placeholder={t('admin.searchPlaceholder')}
          className="w-full rounded-lg border border-slate-200 bg-white py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#268596] focus:outline-none focus:ring-1 focus:ring-[#268596] dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
        />
      </div>

      {/* Loading */}
      {isLoading && (
        <div className="flex items-center justify-center py-16">
          <Loader2 className="h-8 w-8 animate-spin text-[#268596]" />
        </div>
      )}

      {/* Network error */}
      {!isLoading && networkError && (
        <div className="flex flex-col items-center gap-3 rounded-xl border border-red-200 bg-red-50/80 px-4 py-10 text-center dark:border-red-800/50 dark:bg-red-950/20">
          <AlertCircle className="h-8 w-8 text-red-500" />
          <p className="text-sm text-red-700 dark:text-red-300">{t('admin.errorNetwork')}</p>
          <Button variant="outline" size="sm" onClick={() => fetchUsers(page, busca)}>
            {t('admin.retry')}
          </Button>
        </div>
      )}

      {/* Empty */}
      {!isLoading && !networkError && items.length === 0 && (
        <p className="py-12 text-center text-sm text-slate-500">
          {busca ? t('admin.emptySearch', { busca }) : t('admin.emptyList')}
        </p>
      )}

      {/* Desktop table */}
      {!isLoading && !networkError && items.length > 0 && (
        <>
          <div className="hidden overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800 lg:block">
            <table className="w-full border-collapse text-sm">
              <thead>
                <tr className="border-b border-slate-200 dark:border-slate-700">
                  {(['colAccount', 'colStatus', 'colExpiry', 'colActions'] as const).map((col) => (
                    <th
                      key={col}
                      className="px-4 py-3 text-left text-xs font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400"
                    >
                      {t(`admin.${col}`)}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr key={item.id} className="border-b border-slate-100 last:border-0 dark:border-slate-700/50">
                    <td className="px-4 py-3">
                      <div className="font-medium text-slate-900 dark:text-slate-100">{item.nome}</div>
                      <div className="text-xs text-slate-500">{item.email}</div>
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={item.statusAssinatura} t={t} />
                    </td>
                    <td className="px-4 py-3">
                      <ExpiryCell item={item} t={t} lang={i18n.language} />
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-2">
                        <Button
                          variant="primary"
                          size="sm"
                          isLoading={actioningId === item.id}
                          onClick={() => handleActivate(item)}
                        >
                          {item.statusAssinatura === 'ATIVA'
                            ? t('admin.renewButton')
                            : t('admin.activateButton')}
                        </Button>
                        <Button
                          variant="outline"
                          size="sm"
                          disabled={item.statusAssinatura === 'BLOQUEADA' || actioningId === item.id}
                          onClick={() => setBlockTarget(item)}
                          className="border-red-300 text-red-700 hover:bg-red-50 disabled:border-slate-200 disabled:text-slate-400 dark:border-red-700 dark:text-red-400"
                        >
                          {t('admin.blockButton')}
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile cards */}
          <div className="flex flex-col gap-3 lg:hidden">
            {items.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-slate-200 bg-white px-4 py-3 dark:border-slate-700 dark:bg-slate-800"
              >
                <div className="mb-2 flex items-start justify-between gap-2">
                  <div>
                    <div className="font-medium text-slate-900 dark:text-slate-100">{item.nome}</div>
                    <div className="text-xs text-slate-500">{item.email}</div>
                  </div>
                  <StatusBadge status={item.statusAssinatura} t={t} />
                </div>
                <div className="mb-3">
                  <ExpiryCell item={item} t={t} lang={i18n.language} />
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    variant="primary"
                    size="sm"
                    isLoading={actioningId === item.id}
                    onClick={() => handleActivate(item)}
                  >
                    {item.statusAssinatura === 'ATIVA' ? t('admin.renewButton') : t('admin.activateButton')}
                  </Button>
                  <Button
                    variant="outline"
                    size="sm"
                    disabled={item.statusAssinatura === 'BLOQUEADA' || actioningId === item.id}
                    onClick={() => setBlockTarget(item)}
                    className="border-red-300 text-red-700 hover:bg-red-50 disabled:border-slate-200 disabled:text-slate-400 dark:border-red-700 dark:text-red-400"
                  >
                    {t('admin.blockButton')}
                  </Button>
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div className="flex justify-center">
              <Pagination
                current={page + 1}
                total={totalPages}
                window={pageWindow}
                onPageChange={(p) => setPage(p - 1)}
                prevLabel={t('appointments.pagerPrev')}
                nextLabel={t('appointments.pagerNext')}
                pageLabel={(p) => t('appointments.pagerPage', { page: p })}
                ariaLabel={t('admin.title')}
              />
            </div>
          )}
        </>
      )}

      {/* Block confirmation dialog */}
      <Dialog
        open={!!blockTarget}
        onClose={() => actioningId === null && setBlockTarget(null)}
        title={t('admin.blockDialogTitle')}
        confirmLabel={t('admin.blockButton')}
        cancelLabel={t('appointments.cancelDialogCancel')}
        onConfirm={handleBlockConfirm}
        confirmVariant="danger"
        isLoading={actioningId !== null}
      >
        {blockTarget && (
          <p className="text-sm text-slate-600 dark:text-slate-300">
            {t('admin.blockDialogDesc', { nome: blockTarget.nome, email: blockTarget.email })}
          </p>
        )}
      </Dialog>
    </div>
  );
}
