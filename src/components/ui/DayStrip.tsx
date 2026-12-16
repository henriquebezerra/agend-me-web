'use client';

import { useRef, useEffect, useMemo } from 'react';
import { getDaysInMonth, startOfMonth, getDay, isSameDay, isBefore, startOfDay, format, addDays } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import type { BusinessHours } from '@/types/businessHours';

interface DayStripProps {
  currentMonth: Date;
  horarioFuncionamento: BusinessHours[];
  selectedDate: Date | null;
  onSelect: (date: Date) => void;
}

const SCROLL_AMOUNT = 240;

export function DayStrip({ currentMonth, horarioFuncionamento, selectedDate, onSelect }: DayStripProps) {
  const { i18n } = useTranslation();
  const scrollRef = useRef<HTMLDivElement>(null);
  const todayRef = useRef<HTMLButtonElement>(null);
  const today = startOfDay(new Date());

  const days = useMemo(() => {
    const count = getDaysInMonth(currentMonth);
    const first = startOfMonth(currentMonth);
    return Array.from({ length: count }, (_, i) => addDays(first, i));
  }, [currentMonth]);

  useEffect(() => {
    if (todayRef.current) {
      todayRef.current.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
    } else {
      scrollRef.current?.scrollTo({ left: 0, behavior: 'smooth' });
    }
  }, [currentMonth]);

  const scroll = (direction: 'left' | 'right') => {
    scrollRef.current?.scrollBy({ left: direction === 'left' ? -SCROLL_AMOUNT : SCROLL_AMOUNT, behavior: 'smooth' });
  };

  return (
    <div className="card-floating rounded-2xl bg-white dark:bg-slate-800/50 flex items-center gap-2 px-4 py-4">
      <button
        onClick={() => scroll('left')}
        className="p-2 hover:opacity-70 transition-opacity rounded-lg flex-shrink-0"
        aria-label="Dias anteriores"
      >
        <ChevronLeft className="h-5 w-5 text-token-primary" strokeWidth={2} />
      </button>

      <div ref={scrollRef} className="flex gap-2 overflow-x-auto scrollbar-hide flex-1">
        {days.map(day => {
          const isToday = isSameDay(day, today);
          const isSelected = selectedDate ? isSameDay(day, selectedDate) : false;
          const dayOfWeek = getDay(day);
          const hasHours = horarioFuncionamento.some(h => h.diaSemana === dayOfWeek && h.ativo);
          const isPast = isBefore(startOfDay(day), today);
          const isDisabled = isPast || !hasHours;

          const abbr = new Intl.DateTimeFormat(i18n.language, { weekday: 'short' }).format(day);
          const dayAbbr = abbr.charAt(0).toUpperCase() + abbr.slice(1).replace('.', '');

          return (
            <button
              key={format(day, 'yyyy-MM-dd')}
              ref={isToday ? todayRef : undefined}
              disabled={isDisabled}
              onClick={() => onSelect(day)}
              className={cn(
                'flex flex-col items-center justify-center min-w-[72px] h-[88px] rounded-2xl border transition-colors flex-shrink-0 cursor-pointer',
                isSelected
                  ? 'bg-[#268596] border-[#268596] text-white'
                  : isToday
                    ? 'border-[#268596] text-[#268596]'
                    : isDisabled
                      ? 'border-transparent text-token-muted opacity-40 cursor-not-allowed'
                      : 'border-[var(--border-float)] text-token-primary hover:border-[#268596]',
              )}
            >
              <span className="text-sm font-medium">{dayAbbr}</span>
              <span className="text-2xl font-bold">{format(day, 'd')}</span>
            </button>
          );
        })}
      </div>

      <button
        onClick={() => scroll('right')}
        className="p-2 hover:opacity-70 transition-opacity rounded-lg flex-shrink-0"
        aria-label="Próximos dias"
      >
        <ChevronRight className="h-5 w-5 text-token-primary" strokeWidth={2} />
      </button>
    </div>
  );
}
