'use client';

import { useRouter, usePathname } from 'next/navigation';
import { useTranslation } from 'react-i18next';
import { Home, CalendarPlus, User } from 'lucide-react';
import { ROUTES } from '@/constants';
import { cn } from '@/lib/utils';

const tabs = [
  { key: 'home', icon: Home, route: ROUTES.DASHBOARD, labelKey: 'layout.tabHome', featured: false },
  { key: 'appointment', icon: CalendarPlus, route: ROUTES.APPOINTMENTS, labelKey: 'layout.tabAppointment', featured: true },
  { key: 'profile', icon: User, route: ROUTES.PROFILE, labelKey: 'layout.tabProfile', featured: false },
] as const;

export function BottomTabBar() {
  const router = useRouter();
  const pathname = usePathname();
  const { t } = useTranslation();

  return (
    <nav
      aria-label={t('layout.bottomTabBarLabel')}
      className="sm:hidden fixed bottom-0 left-0 right-0 z-40"
    >
      <div className="relative flex items-end justify-around bg-gradient-to-r from-[#268596] to-[#3a9bae] shadow-[0_-2px_16px_rgba(0,0,0,0.2)] px-2 h-16">
        {tabs.map(({ key, icon: Icon, route, labelKey, featured }) => {
          const isActive = pathname === route || (route !== ROUTES.DASHBOARD && pathname.startsWith(route));

          if (featured) {
            return (
              <button
                key={key}
                onClick={() => router.push(route)}
                aria-label={t(labelKey)}
                className="relative -top-5 flex flex-col items-center gap-1"
              >
                <span
                  className={cn(
                    'flex h-14 w-14 items-center justify-center rounded-full',
                    'bg-gradient-to-br from-[#268596] to-[#1f6377]',
                    'shadow-[0_4px_16px_rgba(0,0,0,0.4),inset_0_1px_0_rgba(255,255,255,0.15)]',
                    'border border-white/20',
                    'transition-transform active:scale-95',
                    isActive && 'ring-2 ring-white/40 ring-offset-2 ring-offset-[#268596]',
                  )}
                >
                  <Icon
                    className={cn('h-6 w-6', isActive ? 'text-white' : 'text-white/70')}
                    strokeWidth={1.8}
                  />
                </span>
                <span className={cn('text-[10px] font-medium leading-none', isActive ? 'text-white' : 'text-white/60')}>
                  {t(labelKey)}
                </span>
              </button>
            );
          }

          return (
            <button
              key={key}
              onClick={() => router.push(route)}
              aria-label={t(labelKey)}
              className="flex flex-col items-center justify-center gap-1 flex-1 h-full transition-transform active:scale-95"
            >
              <Icon
                className={cn('h-5 w-5 transition-colors', isActive ? 'text-white' : 'text-white/60')}
                strokeWidth={1.8}
              />
              <span className={cn('text-[10px] font-medium leading-none transition-colors', isActive ? 'text-white' : 'text-white/60')}>
                {t(labelKey)}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}
