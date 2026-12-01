import type { Metadata, Viewport } from 'next';
import { Fraunces, JetBrains_Mono, Plus_Jakarta_Sans } from 'next/font/google';
import { ThemeProvider } from '@/components/ThemeProvider';
import { getAuthenticatedUser } from '@/lib/auth';
import type { PreferredTheme } from '@/types/journal';
import './globals.css';

const plusJakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  weight: ['400', '500', '600', '700'],
  variable: '--font-plus-jakarta',
  display: 'swap',
});

const fraunces = Fraunces({
  subsets: ['latin'],
  weight: ['500', '600', '700'],
  variable: '--font-fraunces',
  display: 'swap',
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ['latin'],
  weight: ['400', '500'],
  variable: '--font-jetbrains-mono',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'Jurnal Harian — Catatan Pribadi & Refleksi Sehari-hari',
  description:
    'Aplikasi jurnal harian pribadi multi-pengguna dengan foto, linimasa, kalender interaktif, dan sinkronisasi iCal.',
  openGraph: {
    title: 'Jurnal Harian — Catatan Pribadi & Refleksi Sehari-hari',
    description:
      'Aplikasi jurnal harian pribadi multi-pengguna dengan foto, linimasa, kalender interaktif, dan sinkronisasi iCal.',
    type: 'website',
  },
  twitter: {
    card: 'summary_large_image',
    title: 'Jurnal Harian — Catatan Pribadi & Refleksi Sehari-hari',
    description:
      'Aplikasi jurnal harian pribadi multi-pengguna dengan foto, linimasa, kalender interaktif, dan sinkronisasi iCal.',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  let initialTheme: PreferredTheme = 'system';
  try {
    const user = await getAuthenticatedUser();
    if (user?.preferred_theme) {
      initialTheme = user.preferred_theme;
    }
  } catch {
    initialTheme = 'system';
  }

  return (
    <html
      lang="id"
      className={`${plusJakarta.variable} ${fraunces.variable} ${jetbrainsMono.variable} ${
        initialTheme === 'dark' ? 'dark' : ''
      }`}
      suppressHydrationWarning
    >
      <body className="font-sans min-h-screen bg-[#FAF9F6] text-stone-900 dark:bg-[#111315] dark:text-stone-100 selection:bg-amber-200/60 dark:selection:bg-amber-700/40">
        <ThemeProvider initialTheme={initialTheme}>{children}</ThemeProvider>
      </body>
    </html>
  );
}
