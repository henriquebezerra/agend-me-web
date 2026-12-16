'use client';

import { useRef } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';

interface TimeStripProps {
  slots: string[];
  selectedTime: string | null;
  onSelect: (time: string) => void;
}

const SCROLL_AMOUNT = 240;

export function TimeStrip({ slots, selectedTime, onSelect }: TimeStripProps) {
  const { t } = useTranslation();
  const scrollRef = useRef<HTMLDivElement>(null);

  const scroll = (direction: 'left' | 'right') => {
    scrollRef.current?.scrollBy({ left: direction === 'left' ? -SCROLL_AMOUNT : SCROLL_AMOUNT, behavior: 'smooth' });
  };

  if (slots.length === 0) {
    return (
      <div className="card-floating rounded-2xl bg-white dark:bg-slate-800/50 p-4 flex justify-center">
        <p className="text-sm text-token-muted py-2">{t('bookingPage.noAvailability')}</p>
      </div>
    );
  }

  return (
    <div className="card-floating rounded-2xl bg-white dark:bg-slate-800/50 flex items-center gap-2 px-4 py-4">
      <button
        onClick={() => scroll('left')}
        className="p-2 hover:opacity-70 transition-opacity rounded-lg flex-shrink-0"
        aria-label="Horários anteriores"
      >
        <ChevronLeft className="h-5 w-5 text-token-primary" strokeWidth={2} />
      </button>

      <div ref={scrollRef} className="flex gap-2 overflow-x-auto scrollbar-hide flex-1">
        {slots.map(slot => (
          <button
            key={slot}
            onClick={() => onSelect(slot)}
            className={cn(
              'flex items-center justify-center min-w-[72px] h-[52px] rounded-xl border text-sm font-medium transition-colors flex-shrink-0 cursor-pointer',
              slot === selectedTime
                ? 'bg-[#268596] text-white border-[#268596]'
                : 'text-token-primary border-[var(--border-float)] hover:border-[#268596]',
            )}
          >
            {slot}
          </button>
        ))}
      </div>

      <button
        onClick={() => scroll('right')}
        className="p-2 hover:opacity-70 transition-opacity rounded-lg flex-shrink-0"
        aria-label="Próximos horários"
      >
        <ChevronRight className="h-5 w-5 text-token-primary" strokeWidth={2} />
      </button>
    </div>
  );
}
