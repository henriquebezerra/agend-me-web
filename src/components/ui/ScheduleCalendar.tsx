'use client';

import { useState } from 'react';
import { addMonths, subMonths, startOfMonth } from 'date-fns';
import { CalendarX, CalendarOff } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { CalendarHeader } from '@/components/ui/CalendarHeader';
import { DayStrip } from '@/components/ui/DayStrip';
import { TimeStrip } from '@/components/ui/TimeStrip';
import { EmptyState } from '@/components/ui/EmptyState';
import { generateTimeSlots } from '@/lib/utils/scheduleUtils';
import type { BusinessHours } from '@/types/businessHours';

interface ScheduleCalendarProps {
  horarioFuncionamento: BusinessHours[];
  duracaoMinutos: number;
  selectedDate: Date | null;
  selectedTime: string | null;
  onSelectDate: (date: Date) => void;
  onSelectTime: (time: string | null) => void;
}

export function ScheduleCalendar({
  horarioFuncionamento,
  duracaoMinutos,
  selectedDate,
  selectedTime,
  onSelectDate,
  onSelectTime,
}: ScheduleCalendarProps) {
  const { t } = useTranslation();
  const [currentMonth, setCurrentMonth] = useState<Date>(() => startOfMonth(new Date()));

  if (horarioFuncionamento.length === 0) {
    return (
      <EmptyState
        icon={<CalendarX className="h-10 w-10 text-slate-300" strokeWidth={1.5} />}
        title={t('bookingPage.noHoursConfigured')}
      />
    );
  }

  if (!horarioFuncionamento.some(h => h.ativo)) {
    return (
      <EmptyState
        icon={<CalendarOff className="h-10 w-10 text-slate-300" strokeWidth={1.5} />}
        title={t('bookingPage.noHoursActive')}
      />
    );
  }

  function handleSelectDate(date: Date) {
    onSelectDate(date);
    onSelectTime(null); // reseta hora ao trocar de dia
  }

  const slots = selectedDate
    ? generateTimeSlots(horarioFuncionamento, selectedDate, duracaoMinutos)
    : [];

  return (
    <div className="flex flex-col gap-4">
      <CalendarHeader
        currentMonth={currentMonth}
        onPrev={() => setCurrentMonth(prev => subMonths(prev, 1))}
        onNext={() => setCurrentMonth(prev => addMonths(prev, 1))}
      />
      <DayStrip
        currentMonth={currentMonth}
        horarioFuncionamento={horarioFuncionamento}
        selectedDate={selectedDate}
        onSelect={handleSelectDate}
      />
      {selectedDate && (
        <TimeStrip
          slots={slots}
          selectedTime={selectedTime}
          onSelect={onSelectTime}
        />
      )}
    </div>
  );
}
