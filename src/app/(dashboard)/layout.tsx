import { Header, BottomTabBar } from '@/components/layout';
import { FloatingActionButton } from '@/components/ui';
import { InstallPrompt } from '@/components/pwa/InstallPrompt';

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex h-screen flex-col overflow-hidden bg-[var(--background)]">
      <Header />
      <main className="flex-1 overflow-y-auto p-4 sm:p-6 pb-36 sm:pb-6">
        <div className="mx-auto max-w-7xl">{children}</div>
      </main>
      <BottomTabBar />
      <FloatingActionButton />
      <InstallPrompt />
    </div>
  );
}
