'use client';

import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface CalendarHeaderProps {
  currentMonth: Date;
  onPrev: () => void;
  onNext: () => void;
}

export function CalendarHeader({ currentMonth, onPrev, onNext }: CalendarHeaderProps) {
  const { i18n } = useTranslation();

  const month = new Intl.DateTimeFormat(i18n.language, { month: 'long' }).format(currentMonth);
  const monthCapitalized = month.charAt(0).toUpperCase() + month.slice(1);
  const year = currentMonth.getFullYear();

  return (
    <div className="card-floating rounded-2xl bg-white dark:bg-slate-800/50 flex items-center justify-between px-6 py-4">
      <button
        onClick={onPrev}
        className="p-2 hover:opacity-70 transition-opacity rounded-lg"
        aria-label="Mês anterior"
      >
        <ChevronLeft className="h-5 w-5 text-token-primary" strokeWidth={2} />
      </button>

      <span className="text-base font-bold text-token-primary">
        {monthCapitalized} {year}
      </span>

      <button
        onClick={onNext}
        className="p-2 hover:opacity-70 transition-opacity rounded-lg"
        aria-label="Próximo mês"
      >
        <ChevronRight className="h-5 w-5 text-token-primary" strokeWidth={2} />
      </button>
    </div>
  );
}
