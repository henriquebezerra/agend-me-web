import { cn } from '@/lib/utils';

interface ScrollableListProps {
  children: React.ReactNode;
  maxHeight?: string;
  className?: string;
}

export function ScrollableList({ children, maxHeight = '400px', className }: ScrollableListProps) {
  return (
    <div
      className={cn('overflow-y-auto overflow-x-hidden pr-2', className)}
      style={{ maxHeight }}
    >
      {children}
    </div>
  );
}
