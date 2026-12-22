'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Plus, X, Scissors, Store } from 'lucide-react';
import { ROUTES } from '@/constants';
import { cn } from '@/lib/utils';

interface FabAction {
  icon: React.ReactNode;
  labelKey: string;
  onClick: () => void;
}

export function FloatingActionButton() {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const { t } = useTranslation();

  const actions: FabAction[] = [
    {
      icon: <Store className="h-5 w-5 text-[#268596]" strokeWidth={1.8} />,
      labelKey: 'fab.newEstablishment',
      onClick: () => { router.push(ROUTES.NEW_ESTABLISHMENT); setOpen(false); },
    },
    {
      icon: <Scissors className="h-5 w-5 text-[#268596]" strokeWidth={1.8} />,
      labelKey: 'fab.newService',
      onClick: () => { setOpen(false); },
    },
  ];

  // Fecha ao pressionar Escape
  useEffect(() => {
    if (!open) return;
    const handler = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [open]);

  return (
    <>
      {/* Backdrop */}
      {open && (
        <div
          className="sm:hidden fixed inset-0 z-40 bg-black/40 backdrop-blur-sm"
          onClick={() => setOpen(false)}
          aria-hidden="true"
        />
      )}

      <div className="sm:hidden fixed bottom-20 right-4 z-50 flex flex-col items-end gap-3 pointer-events-none">
        {/* Ações — surgem de baixo para cima */}
        {actions.map((action, i) => (
          <div
            key={i}
            className={cn(
              'flex items-center gap-3 transition-all duration-300',
              open
                ? 'opacity-100 translate-y-0 pointer-events-auto'
                : 'opacity-0 translate-y-4 pointer-events-none',
            )}
            style={{ transitionDelay: open ? `${(actions.length - 1 - i) * 60}ms` : `${i * 40}ms` }}
          >
            {/* Label */}
            <span className="rounded-xl bg-[var(--surface)] px-3 py-1.5 text-sm font-medium text-token-primary shadow-md">
              {t(action.labelKey)}
            </span>

            {/* Mini FAB */}
            <button
              onClick={action.onClick}
              aria-label={t(action.labelKey)}
              className={cn(
                'flex h-13 w-13 items-center justify-center rounded-full',
                'bg-white shadow-[0_4px_16px_rgba(0,0,0,0.25)]',
                'active:scale-95 transition-transform',
              )}
            >
              {action.icon}
            </button>
          </div>
        ))}

        {/* Botão principal */}
        <button
          onClick={() => setOpen((v) => !v)}
          aria-label={open ? t('fab.close') : t('fab.open')}
          aria-expanded={open}
          className={cn(
            'pointer-events-auto flex h-[52px] w-[52px] items-center justify-center rounded-full',
            'bg-gradient-to-br from-[#268596] to-[#1f6377]',
            'shadow-[0_6px_24px_rgba(38,133,150,0.45),0_2px_8px_rgba(0,0,0,0.2)]',
            'transition-transform duration-200 active:scale-95',
          )}
        >
          <Plus
            className={cn(
              'h-6 w-6 text-white transition-all duration-300',
              open ? 'rotate-45 scale-0 opacity-0' : 'rotate-0 scale-100 opacity-100',
            )}
            strokeWidth={2.5}
          />
          <X
            className={cn(
              'absolute h-6 w-6 text-white transition-all duration-300',
              open ? 'rotate-0 scale-100 opacity-100' : '-rotate-45 scale-0 opacity-0',
            )}
            strokeWidth={2.5}
          />
        </button>
      </div>
    </>
  );
}
