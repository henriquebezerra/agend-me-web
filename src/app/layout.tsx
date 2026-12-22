import type { Metadata, Viewport } from 'next';
import { Geist, Geist_Mono } from 'next/font/google';
import { cookies } from 'next/headers';
import './globals.css';
import { APP_NAME, APP_DESCRIPTION, STORAGE_KEYS } from '@/constants';
import { Toaster } from 'sonner';
import { AuthProvider } from '@/components/providers/AuthProvider';
import I18nProvider from '@/components/providers/I18nProvider';
import { ThemeProvider } from '@/components/providers/ThemeProvider';
import { SerwistRegistrar } from '@/components/pwa/SerwistRegistrar';

const geistSans = Geist({
  variable: '--font-geist-sans',
  subsets: ['latin'],
});

const geistMono = Geist_Mono({
  variable: '--font-geist-mono',
  subsets: ['latin'],
});

export const viewport: Viewport = {
  themeColor: '#268596',
};

export const metadata: Metadata = {
  title: {
    default: APP_NAME,
    template: `%s | ${APP_NAME}`,
  },
  description: APP_DESCRIPTION,
  keywords: ['agendamento', 'gestão', 'clientes', 'profissionais'],
  authors: [{ name: 'AgendMe Team' }],
  openGraph: {
    type: 'website',
    locale: 'pt_BR',
    siteName: APP_NAME,
    title: APP_NAME,
    description: APP_DESCRIPTION,
  },
  appleWebApp: {
    capable: true,
    title: APP_NAME,
    statusBarStyle: 'default',
  },
  icons: {
    apple: '/icons/apple-touch-icon.png',
  },
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const cookieStore = await cookies();
  const language = cookieStore.get(STORAGE_KEYS.LANGUAGE)?.value ?? 'pt-BR';

  return (
    <html lang={language} suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} antialiased`}
      >
        <ThemeProvider>
          <I18nProvider language={language}>
            <AuthProvider>{children}</AuthProvider>
          </I18nProvider>
          <Toaster position="top-right" richColors />
          <SerwistRegistrar />
        </ThemeProvider>
      </body>
    </html>
  );
}
