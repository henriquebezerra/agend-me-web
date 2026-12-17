import { ThemeToggleButton } from '@/components/ui/ThemeToggleButton';

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <>
      {children}
      <div className="fixed bottom-4 left-4 z-50">
        <ThemeToggleButton />
      </div>
    </>
  );
}
