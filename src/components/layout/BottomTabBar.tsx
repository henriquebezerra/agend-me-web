'use client';

import { useRouter, usePathname } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { CalendarPlus, Store, User } from 'lucide-react';
import { ROUTES } from '@/constants';
import { cn } from '@/lib/utils';

export function BottomTabBar() {
  const router = useRouter();
  const pathname = usePathname();
  const { t } = useTranslation();

  const isDashboardActive = pathname === ROUTES.DASHBOARD;
  const isEstablishmentsActive = pathname.startsWith('/establishment');
  const isProfileActive = pathname.startsWith(ROUTES.PROFILE);

  return (
    <nav
      aria-label={t('layout.bottomTabBarLabel')}
      className="sm:hidden fixed bottom-0 left-0 right-0 z-40"
    >
      <div className="relative flex items-end bg-gradient-to-r from-[#268596] to-[#3a9bae] shadow-[0_-2px_16px_rgba(0,0,0,0.2)] px-2 h-16">
        {/* Establishments */}
        <button
          onClick={() => router.push(ROUTES.ESTABLISHMENTS)}
          aria-label={t('layout.tabEstablishments')}
          aria-current={isEstablishmentsActive ? 'page' : undefined}
          className="flex flex-col items-center justify-center gap-1 flex-1 h-full transition-transform active:scale-95"
        >
          <Store
            className={cn('h-5 w-5 transition-colors', isEstablishmentsActive ? 'text-white' : 'text-white/60')}
            strokeWidth={1.8}
          />
          <span className={cn('text-[10px] font-medium leading-none transition-colors', isEstablishmentsActive ? 'text-white' : 'text-white/60')}>
            {t('layout.tabEstablishments')}
          </span>
        </button>

        {/* Featured center: CalendarPlus → Dashboard */}
        <button
          onClick={() => router.push(ROUTES.DASHBOARD)}
          aria-label={t('layout.tabAppointment')}
          aria-current={isDashboardActive ? 'page' : undefined}
          className="relative -top-5 flex flex-col items-center gap-1"
        >
          <span
            className={cn(
              'flex h-14 w-14 items-center justify-center rounded-full',
              'bg-gradient-to-br from-[#268596] to-[#1f6377]',
              'shadow-[0_4px_16px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,255,255,0.15)]',
              'border border-white/20',
              'transition-transform active:scale-95',
              isDashboardActive && 'ring-2 ring-white/40 ring-offset-2 ring-offset-[#268596]',
            )}
          >
            <CalendarPlus
              className={cn('h-6 w-6', isDashboardActive ? 'text-white' : 'text-white/70')}
              strokeWidth={1.8}
            />
          </span>
          <span className={cn('text-[10px] font-medium leading-none', isDashboardActive ? 'text-white' : 'text-white/60')}>
            {t('layout.tabAppointment')}
          </span>
        </button>

        {/* Profile */}
        <button
          onClick={() => router.push(ROUTES.PROFILE)}
          aria-label={t('layout.tabProfile')}
          aria-current={isProfileActive ? 'page' : undefined}
          className="flex flex-col items-center justify-center gap-1 flex-1 h-full transition-transform active:scale-95"
        >
          <User
            className={cn('h-5 w-5 transition-colors', isProfileActive ? 'text-white' : 'text-white/60')}
            strokeWidth={1.8}
          />
          <span className={cn('text-[10px] font-medium leading-none transition-colors', isProfileActive ? 'text-white' : 'text-white/60')}>
            {t('layout.tabProfile')}
          </span>
        </button>
      </div>
    </nav>
  );
}
