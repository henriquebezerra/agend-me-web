'use client';

import type { ChangeEvent } from 'react';
import { normalizeTimeValue } from '@/lib/utils';

interface TimeInputProps {
  value: string | null;
  onChange: (value: string) => void;
  id?: string;
  'aria-label'?: string;
  'aria-invalid'?: boolean;
  'aria-describedby'?: string;
  hasError?: boolean;
}

function maskTime(raw: string): string {
  const trimmed = raw.trim();
  // Recognize complete structured times: "8:00", "08:00", "8:00:00", "08:00:00"
  const structured = trimmed.match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
  if (structured) {
    return `${structured[1].padStart(2, '0')}:${structured[2]}`;
  }
  const digits = raw.replace(/\D/g, '').slice(0, 4);
  if (digits.length <= 2) return digits;
  return `${digits.slice(0, 2)}:${digits.slice(2)}`;
}

export function TimeInput({
  value,
  onChange,
  id,
  'aria-label': ariaLabel,
  'aria-invalid': ariaInvalid,
  'aria-describedby': ariaDescribedby,
  hasError = false,
}: TimeInputProps) {
  const base =
    'h-9 w-full rounded-lg border bg-white px-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:border-transparent dark:bg-slate-800 dark:text-slate-100';
  const ok = 'border-slate-300 dark:border-slate-600 focus:ring-[#268596]';
  const err = 'border-red-400 dark:border-red-500 focus:ring-red-400';

  return (
    <input
      type="text"
      id={id}
      value={normalizeTimeValue(value) ?? ''}
      onChange={(e: ChangeEvent<HTMLInputElement>) => onChange(maskTime(e.target.value))}
      placeholder="--:--"
      inputMode="numeric"
      autoComplete="off"
      aria-label={ariaLabel}
      aria-invalid={ariaInvalid ? true : undefined}
      aria-describedby={ariaDescribedby}
      className={`${base} ${hasError ? err : ok}`}
    />
  );
}
