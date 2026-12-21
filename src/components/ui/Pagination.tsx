import { ChevronLeft, ChevronRight } from 'lucide-react';

export interface PaginationProps {
  current: number; // 1-based
  total: number;
  window: (number | '...')[];
  onPageChange: (page: number) => void;
  prevLabel?: string;
  nextLabel?: string;
  pageLabel?: (page: number) => string;
  ariaLabel?: string;
}

export function Pagination({
  current,
  total,
  window: win,
  onPageChange,
  prevLabel = 'Previous page',
  nextLabel = 'Next page',
  pageLabel = (p) => String(p),
  ariaLabel = 'Pagination',
}: PaginationProps) {
  return (
    <nav aria-label={ariaLabel} className="flex items-center gap-0.5">
      <button
        type="button"
        disabled={current === 1}
        aria-label={prevLabel}
        onClick={() => onPageChange(current - 1)}
        className="flex h-10 min-w-[44px] items-center justify-center rounded-lg p-1 text-slate-500 transition-colors hover:bg-[#f0f8fa] hover:text-[#268596] disabled:cursor-not-allowed disabled:opacity-35 dark:hover:bg-[#268596]/10 sm:h-9 sm:min-w-[36px]"
      >
        <ChevronLeft className="h-4 w-4" />
      </button>

      {win.map((entry, i) =>
        entry === '...' ? (
          <span key={`ellipsis-${i}`} className="px-1 text-sm text-slate-400">
            …
          </span>
        ) : (
          <button
            key={entry}
            type="button"
            aria-label={pageLabel(entry)}
            aria-current={entry === current ? 'page' : undefined}
            onClick={() => onPageChange(entry)}
            className={`flex h-10 min-w-[44px] items-center justify-center rounded-lg p-1 text-sm transition-colors sm:h-9 sm:min-w-[36px] ${
              entry === current
                ? 'font-extrabold text-base text-[#268596]'
                : 'text-slate-500 hover:bg-[#f0f8fa] hover:text-[#1f6377] dark:text-slate-400 dark:hover:bg-[#268596]/10'
            }`}
          >
            {entry}
          </button>
        ),
      )}

      <button
        type="button"
        disabled={current === total}
        aria-label={nextLabel}
        onClick={() => onPageChange(current + 1)}
        className="flex h-10 min-w-[44px] items-center justify-center rounded-lg p-1 text-slate-500 transition-colors hover:bg-[#f0f8fa] hover:text-[#268596] disabled:cursor-not-allowed disabled:opacity-35 dark:hover:bg-[#268596]/10 sm:h-9 sm:min-w-[36px]"
      >
        <ChevronRight className="h-4 w-4" />
      </button>
    </nav>
  );
}
