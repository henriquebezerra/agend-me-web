'use client';

import { useRef } from 'react';
import { ImagePlus } from 'lucide-react';
import { cn } from '@/lib/utils';

interface InputFileProps {
  preview?: string | null;
  onChange: (file: File) => void;
  label?: string;
  accept?: string;
  placeholder?: React.ReactNode;
  disabled?: boolean;
  className?: string;
}

export function InputFile({
  preview,
  onChange,
  label,
  accept = 'image/*',
  placeholder,
  disabled = false,
  className,
}: InputFileProps) {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) onChange(file);
  };

  return (
    <div className={cn('flex flex-col items-center gap-2', className)}>
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={disabled}
        className="relative flex h-24 w-24 items-center justify-center rounded-full border-2 border-dashed border-slate-300 bg-slate-50 transition-colors hover:border-[#268596] hover:bg-[#268596]/5 disabled:cursor-not-allowed disabled:opacity-50 dark:border-slate-600 dark:bg-slate-800 dark:hover:border-[#268596]"
      >
        {preview ? (
          <img src={preview} alt="preview" className="h-full w-full rounded-full object-cover" />
        ) : (
          placeholder ?? (
            <ImagePlus className="h-8 w-8 text-slate-400" strokeWidth={1.5} />
          )
        )}
      </button>

      <input
        ref={inputRef}
        type="file"
        accept={accept}
        disabled={disabled}
        className="hidden"
        onChange={handleChange}
      />

      {label && <p className="text-xs text-token-muted">{label}</p>}
    </div>
  );
}
