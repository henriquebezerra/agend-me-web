'use client';

import { forwardRef, useState, useCallback } from 'react';
import { cn } from '@/lib/utils';

interface TextareaWithLimitProps extends React.TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string;
  maxLength: number;
  error?: string;
}

export const TextareaWithLimit = forwardRef<HTMLTextAreaElement, TextareaWithLimitProps>(
  ({ label, maxLength, error, className, onChange, defaultValue, ...props }, ref) => {
    const [count, setCount] = useState(
      typeof defaultValue === 'string' ? defaultValue.length : 0,
    );

    const handleChange = useCallback(
      (e: React.ChangeEvent<HTMLTextAreaElement>) => {
        setCount(e.target.value.length);
        onChange?.(e);
      },
      [onChange],
    );

    return (
      <div className="flex flex-col gap-1.5">
        {label && (
          <label className="text-sm font-medium text-slate-700 dark:text-slate-200">
            {label}
          </label>
        )}
        <textarea
          ref={ref}
          maxLength={maxLength}
          defaultValue={defaultValue}
          onChange={handleChange}
          className={cn(
            'w-full resize-none rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm',
            'text-slate-900 placeholder-slate-400',
            'transition-colors focus:outline-none focus:ring-2 focus:ring-[#268596] focus:border-transparent',
            'dark:border-slate-600 dark:bg-slate-800 dark:text-slate-100 dark:placeholder-slate-500',
            error && 'border-red-500 focus:ring-red-500',
            className,
          )}
          {...props}
        />
        <div className="flex items-center justify-between">
          {error ? (
            <p className="text-xs text-red-500">{error}</p>
          ) : (
            <span />
          )}
          <span
            className={cn(
              'text-xs tabular-nums',
              count >= maxLength
                ? 'text-red-500'
                : 'text-slate-400 dark:text-slate-500',
            )}
          >
            {count}/{maxLength}
          </span>
        </div>
      </div>
    );
  },
);

TextareaWithLimit.displayName = 'TextareaWithLimit';
