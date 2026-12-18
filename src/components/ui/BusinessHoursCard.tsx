'use client';

import { Copy, Plus, Trash2 } from 'lucide-react';
import { useTranslation } from 'react-i18next';
import { Card, CardBody } from '@/components/ui/Card';
import type { BusinessDay, Shift, ShiftError } from '@/types/businessHours';
import { Button } from './Button';
import { TimeInput } from './TimeInput';

interface BusinessHoursCardProps {
  day: BusinessDay;
  onToggle: () => void;
  onAddTurno: () => void;
  onRemoveTurno: (turnoIndex: number) => void;
  onUpdateTurno: (turnoIndex: number, field: keyof Shift, value: string) => void;
  shiftErrors?: ShiftError[];
  onReplicate?: () => void;
}

export function BusinessHoursCard({
  day,
  onToggle,
  onAddTurno,
  onRemoveTurno,
  onUpdateTurno,
  shiftErrors,
  onReplicate,
}: BusinessHoursCardProps) {
  const { t } = useTranslation();
  const dayName = t(`establishment.day${day.diaSemana}`);

  return (
    <Card className="relative">
      {onReplicate && (
        <div className="absolute bottom-0 right-0">
          <Button
            leftIcon={<Copy className="h-4 w-4" />}
            variant="primary"
            className="h-10 w-25 rounded-none rounded-br-2xl disabled:opacity-40"
            onClick={onReplicate}
            disabled={!day.ativo}
            tooltip={t('establishment.replicateTooltip')}
            tooltipSide="top"
          >
            {t('establishment.replicate')}
          </Button>
        </div>
      )}
      <CardBody className={onReplicate ? 'p-4 sm:p-5 pb-14 sm:pb-13' : 'p-4 sm:p-5'}>
        <div className="flex items-center justify-between mb-3">
          <span className="text-sm font-semibold text-token-primary">{dayName}</span>

          <button
            type="button"
            role="switch"
            aria-checked={day.ativo}
            aria-label={dayName}
            onClick={onToggle}
            className={[
              'relative inline-flex h-6 w-11 shrink-0 cursor-pointer rounded-full border-2 border-transparent',
              'transition-colors duration-200 focus:outline-none focus-visible:ring-2 focus-visible:ring-[#268596]',
              day.ativo ? 'bg-[#268596]' : 'bg-slate-300 dark:bg-slate-600',
            ].join(' ')}
          >
            <span
              className={[
                'pointer-events-none inline-block h-5 w-5 rounded-full bg-white shadow-sm transition-transform duration-200',
                day.ativo ? 'translate-x-5' : 'translate-x-0',
              ].join(' ')}
            />
          </button>
        </div>

        {day.ativo ? (
          <div className="flex flex-col gap-2">
            {day.turnos.map((turno, turnoIndex) => {
              const err = shiftErrors?.[turnoIndex];
              const startId = `time-${day.diaSemana}-${turnoIndex}-start`;
              const endId = `time-${day.diaSemana}-${turnoIndex}-end`;
              const startErrId = `err-${day.diaSemana}-${turnoIndex}-start`;
              const endErrId = `err-${day.diaSemana}-${turnoIndex}-end`;

              return (
                <div key={turnoIndex} className="flex flex-col gap-1">
                  <div className="flex items-end gap-2">
                    <div className="flex flex-col gap-1 flex-1">
                      {turnoIndex === 0 && (
                        <label
                          htmlFor={startId}
                          className="text-xs text-slate-500 dark:text-slate-400"
                        >
                          {t('establishment.shiftStart')}
                        </label>
                      )}
                      <TimeInput
                        id={startId}
                        value={turno.horaInicio}
                        onChange={(v) => onUpdateTurno(turnoIndex, 'horaInicio', v)}
                        hasError={!!err?.horaInicio}
                        aria-invalid={!!err?.horaInicio}
                        aria-label={`${dayName} — ${t('establishment.shiftStart')} ${turnoIndex + 1}`}
                        aria-describedby={err?.horaInicio ? startErrId : undefined}
                      />
                    </div>

                    <span className="pb-1.5 text-slate-400 text-sm">→</span>

                    <div className="flex flex-col gap-1 flex-1">
                      {turnoIndex === 0 && (
                        <label
                          htmlFor={endId}
                          className="text-xs text-slate-500 dark:text-slate-400"
                        >
                          {t('establishment.shiftEnd')}
                        </label>
                      )}
                      <TimeInput
                        id={endId}
                        value={turno.horaFim}
                        onChange={(v) => onUpdateTurno(turnoIndex, 'horaFim', v)}
                        hasError={!!err?.horaFim}
                        aria-invalid={!!err?.horaFim}
                        aria-label={`${dayName} — ${t('establishment.shiftEnd')} ${turnoIndex + 1}`}
                        aria-describedby={err?.horaFim ? endErrId : undefined}
                      />
                    </div>

                    {day.turnos.length > 1 && (
                      <button
                        type="button"
                        onClick={() => onRemoveTurno(turnoIndex)}
                        aria-label={t('establishment.removeShift')}
                        className="mb-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-slate-400 hover:bg-red-50 hover:text-red-500 dark:hover:bg-red-950/30 dark:hover:text-red-400 transition-colors"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>

                  {(err?.horaInicio || err?.horaFim) && (
                    <div className="flex gap-2">
                      <div className="flex-1">
                        {err?.horaInicio && (
                          <p id={startErrId} className="text-xs text-red-500 dark:text-red-400">
                            {t(err.horaInicio)}
                          </p>
                        )}
                      </div>
                      <span className="invisible text-sm">→</span>
                      <div className="flex-1">
                        {err?.horaFim && (
                          <p id={endErrId} className="text-xs text-red-500 dark:text-red-400">
                            {t(err.horaFim)}
                          </p>
                        )}
                      </div>
                      {day.turnos.length > 1 && <div className="w-9 shrink-0" />}
                    </div>
                  )}
                  {err?.overlap && (() => {
                    const [key, n] = err.overlap.split(':');
                    return (
                      <p className="text-xs text-red-500 dark:text-red-400">
                        {t(key, { n })}
                      </p>
                    );
                  })()}
                </div>
              );
            })}

            {day.turnos.length < 3 && (
              <button
                type="button"
                onClick={onAddTurno}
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
