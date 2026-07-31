'use client';

import { Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Card, CardBody } from '@/components/ui/Card';
import type { DiaFuncionamento, TurnoFuncionamento } from '@/types/horario';

interface BusinessHoursCardProps {
  day: DiaFuncionamento;
  onToggle: () => void;
  onAddShift: () => void;
  onRemoveShift: (shiftIndex: number) => void;
  onUpdateShift: (shiftIndex: number, field: keyof TurnoFuncionamento, value: string) => void;
}

export function BusinessHoursCard({
  day,
  onToggle,
  onAddShift,
  onRemoveShift,
  onUpdateShift,
}: BusinessHoursCardProps) {
  const { t } = useTranslation();
  const dayName = t(`establishment.day${day.dayOfWeek}`);

  return (
    <Card>
      <CardBody className="p-4 sm:p-5">
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm font-semibold text-token-primary">{dayName}</span>

          <button
            type="button"
            role="switch"
            aria-checked={day.active}
            aria-label={dayName}
            onClick={onToggle}
            className={[
              'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent',
              'transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#268596]',
              day.active ? 'bg-[#268596]' : 'bg-slate-300 dark:bg-slate-600',
            ].join(' ')}
          >
            <span
              className={[
                'pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200',
                day.active ? 'translate-x-5' : 'translate-x-0',
              ].join(' ')}
            />
          </button>
        </div>

        {day.active ? (
          <div className="flex flex-col gap-2">
            {day.shifts.map((shift, shiftIndex) => (
              <div key={shiftIndex} className="flex items-end gap-2">
                <div className="flex flex-col gap-1 flex-1">
                  {shiftIndex === 0 && (
                    <label className="text-xs text-slate-500 dark:text-slate-400">
                      {t('establishment.shiftStart')}
                    </label>
                  )}
                  <input
                    type="time"
                    value={shift.startTime}
                    onChange={(e) => onUpdateShift(shiftIndex, 'startTime', e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#268596] focus:border-transparent dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>

                <span className="pb-1.5 text-slate-400 text-sm">→</span>

                <div className="flex flex-col gap-1 flex-1">
                  {shiftIndex === 0 && (
                    <label className="text-xs text-slate-500 dark:text-slate-400">
                      {t('establishment.shiftEnd')}
                    </label>
                  )}
                  <input
                    type="time"
                    value={shift.endTime}
                    onChange={(e) => onUpdateShift(shiftIndex, 'endTime', e.target.value)}
                    className="h-9 w-full rounded-lg border border-slate-300 bg-white px-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-[#268596] focus:border-transparent dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>

                {day.shifts.length > 1 && (
                  <button
                    type="button"
                    onClick={() => onRemoveShift(shiftIndex)}
                    aria-label={t('establishment.removeShift')}
                    className="mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/30 dark:hover:text-red-400 transition-colors"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            ))}

            {day.shifts.length < 3 && (
              <button
                type="button"
                onClick={onAddShift}
                className="mt-1 flex items-center gap-1.5 text-xs font-medium text-[#268596] hover:text-[#1f6377] transition-colors"
              >
                <Plus className="h-3.5 w-3.5" />
                {t('establishment.addShift')}
              </button>
            )}
          </div>
        ) : (
          <p className="text-xs text-slate-400 dark:text-slate-500">
            {t('establishment.dayClosed')}
          </p>
        )}
      </CardBody>
    </Card>
  );
}
