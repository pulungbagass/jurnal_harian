'use client';

import {
  BookOpen,
  CalendarDays,
  Clock,
  Heart,
  LogOut,
  Plus,
  Settings,
  X,
} from 'lucide-react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';
import { EntryComposer } from '@/components/EntryComposer';
import type { CategoryItem, JournalEntryItem, UserProfile } from '@/types/journal';

interface AppShellProps {
  user: UserProfile;
  categories: CategoryItem[];
  children: ReactNode;
  onQuickEntryCreated?: (entry: JournalEntryItem) => void;
  onCategoryCreated?: (category: CategoryItem) => void;
}

const NAV_ITEMS = [
  { href: '/', label: 'Hari Ini', icon: BookOpen },
  { href: '/timeline', label: 'Linimasa', icon: Clock },
  { href: '/calendar', label: 'Kalender', icon: CalendarDays },
  { href: '/favorites', label: 'Favorit', icon: Heart },
  { href: '/settings', label: 'Pengaturan', icon: Settings },
] as const;

export function AppShell({
  user,
  categories,
  children,
  onQuickEntryCreated,
  onCategoryCreated,
}: AppShellProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [quickWriteOpen, setQuickWriteOpen] = useState(false);
  const [localCategories, setLocalCategories] = useState<CategoryItem[]>(categories);
  const [loggingOut, setLoggingOut] = useState(false);
  const [timeoutWarning, setTimeoutWarning] = useState(false);

  const timeoutHours = Math.min(Math.max(user.session_timeout_hours || 4, 1), 24);
  const timeoutMs = timeoutHours * 60 * 60 * 1000;
  const activityStorageKey = `jurnal_last_activity:${user.id}`;
  const lastActivityRef = useRef<number>(Date.now());
  const lastRefreshRef = useRef<number>(Date.now());
  const lastStorageWriteRef = useRef<number>(0);
  const expiringRef = useRef<boolean>(false);

  const performAutoLogout = useCallback(async () => {
    if (expiringRef.current) return;
    expiringRef.current = true;
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
    } catch {
      // Proceed to login even if logout request fails
    } finally {
      router.replace('/login?reason=timeout');
      router.refresh();
    }
  }, [router]);

  const refreshServerSession = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/refresh', { method: 'POST' });
      if (res.status === 401) {
        await performAutoLogout();
        return;
      }
      if (res.ok) {
        lastRefreshRef.current = Date.now();
      }
    } catch {
      // Ignore transient network errors
    }
  }, [performAutoLogout]);

  useEffect(() => {
    const now = Date.now();
    lastActivityRef.current = now;
    lastRefreshRef.current = now;
    try {
      window.localStorage.setItem(activityStorageKey, String(now));
      lastStorageWriteRef.current = now;
    } catch {
      // Ignore storage error
    }

    const markActivity = () => {
      const ts = Date.now();
      lastActivityRef.current = ts;
      setTimeoutWarning(false);

      if (ts - lastStorageWriteRef.current >= 15000) {
        lastStorageWriteRef.current = ts;
        try {
          window.localStorage.setItem(activityStorageKey, String(ts));
        } catch {
          // Ignore
        }
      }

      if (ts - lastRefreshRef.current >= 10 * 60 * 1000) {
        lastRefreshRef.current = ts;
        void refreshServerSession();
      }
    };

    const handleStorage = (event: StorageEvent) => {
      if (event.key === activityStorageKey && event.newValue) {
        const parsed = Number(event.newValue);
        if (Number.isFinite(parsed) && parsed > lastActivityRef.current) {
          lastActivityRef.current = parsed;
          setTimeoutWarning(false);
        }
      }
    };

    const events: (keyof WindowEventMap)[] = [
      'pointerdown',
      'keydown',
      'scroll',
      'focus',
    ];
    for (const evt of events) {
      window.addEventListener(evt, markActivity, { passive: true });
    }
    window.addEventListener('storage', handleStorage);

    const interval = window.setInterval(() => {
      const idleMs = Date.now() - lastActivityRef.current;
      if (idleMs >= timeoutMs) {
        void performAutoLogout();
        return;
      }
      const remainingMs = timeoutMs - idleMs;
      setTimeoutWarning(remainingMs <= 5 * 60 * 1000);
    }, 30 * 1000);

    return () => {
      for (const evt of events) {
        window.removeEventListener(evt, markActivity);
      }
      window.removeEventListener('storage', handleStorage);
      window.clearInterval(interval);
    };
  }, [activityStorageKey, performAutoLogout, refreshServerSession, timeoutMs]);

  const handleLogout = async () => {
    setLoggingOut(true);
    try {
      await fetch('/api/auth/logout', { method: 'POST' });
      router.push('/login');
      router.refresh();
    } finally {
      setLoggingOut(false);
    }
  };

  return (
    <div className="min-h-screen bg-[#FAF9F6] text-stone-900 dark:bg-[#111315] dark:text-stone-100">
      {/* Desktop Fixed Left Sidebar (260px) */}
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-[260px] flex-col border-r border-stone-200 bg-white px-4 py-6 md:flex dark:border-stone-800 dark:bg-[#16191D]">
        <div className="px-2">
          <Link
            href="/"
            className="font-serif text-xl font-bold tracking-tight text-stone-900 dark:text-stone-100 whitespace-nowrap"
          >
            Jurnal Harian
          </Link>
        </div>

        <div className="mt-6">
          <button
            type="button"
            onClick={() => setQuickWriteOpen(true)}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#1E3A5F] px-4 text-sm font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#162C49] dark:bg-amber-600 dark:hover:bg-amber-500"
          >
            <Plus className="h-4 w-4" />
            <span>Tulis Jurnal</span>
          </button>
        </div>

        <nav className="mt-6 flex-1 space-y-1" aria-label="Navigasi utama">
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === '/'
                ? pathname === '/'
                : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex h-10 items-center gap-3 rounded-lg px-3 text-sm font-medium whitespace-nowrap transition-colors ${
                  active
                    ? 'bg-stone-100 text-stone-900 dark:bg-[#22262C] dark:text-stone-100'
                    : 'text-stone-600 hover:bg-stone-50 hover:text-stone-900 dark:text-stone-400 dark:hover:bg-[#1D2026] dark:hover:text-stone-200'
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="mt-auto border-t border-stone-200 pt-4 dark:border-stone-800">
          <div className="mb-3 px-2">
            <p className="truncate text-sm font-medium text-stone-900 dark:text-stone-100">
              {user.name}
            </p>
            <p className="truncate text-xs text-stone-500 dark:text-stone-400">
              {user.email}
            </p>
          </div>
          <button
            type="button"
            disabled={loggingOut}
            onClick={handleLogout}
            className="flex h-9 w-full items-center gap-2.5 rounded-lg px-2 text-xs font-medium text-stone-600 transition-colors hover:bg-stone-100 hover:text-rose-600 dark:text-stone-400 dark:hover:bg-stone-800 dark:hover:text-rose-400"
          >
            <LogOut className="h-4 w-4 shrink-0" />
            <span>{loggingOut ? 'Keluar...' : 'Keluar Akun'}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Sticky Top Header */}
      <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-stone-200 bg-white/95 px-4 backdrop-blur-sm md:hidden dark:border-stone-800 dark:bg-[#16191D]/95">
        <Link
          href="/"
          className="font-serif text-lg font-bold tracking-tight text-stone-900 dark:text-stone-100 whitespace-nowrap shrink-0"
        >
          Jurnal Harian
        </Link>

        <button
          type="button"
          onClick={() => setQuickWriteOpen(true)}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-3 text-xs font-medium text-white whitespace-nowrap shrink-0 dark:bg-amber-600"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Tulis</span>
        </button>
      </header>

      {/* Main Content Area */}
      <main className="pb-24 md:pb-12 md:pl-[260px]">
        <div className="mx-auto max-w-4xl px-4 py-6 sm:px-8 sm:py-8">
          {timeoutWarning && (
            <div
              role="status"
              className="mb-6 flex flex-wrap items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50/90 px-4 py-3 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/35 dark:text-amber-200"
            >
              <span>
                Sesi akan berakhir otomatis dalam beberapa menit karena tidak ada aktivitas. Draf tulisan Anda tetap tersimpan di browser ini.
              </span>
              <button
                type="button"
                onClick={() => {
                  lastActivityRef.current = Date.now();
                  setTimeoutWarning(false);
                  void refreshServerSession();
                }}
                className="rounded-md bg-amber-700 px-3 py-1.5 font-medium text-white hover:bg-amber-800 dark:bg-amber-600 dark:hover:bg-amber-500"
              >
                Tetap Masuk
              </button>
            </div>
          )}
          {children}
        </div>
      </main>

      {/* Mobile Fixed Bottom Navigation Bar */}
      <nav
        aria-label="Navigasi seluler"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-stone-200 bg-white/95 pb-safe backdrop-blur-sm md:hidden dark:border-stone-800 dark:bg-[#16191D]/95"
      >
        <div className="grid h-15 grid-cols-5">
          {NAV_ITEMS.map((item) => {
            const active =
              item.href === '/'
                ? pathname === '/'
                : pathname.startsWith(item.href);
            const Icon = item.icon;
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex flex-col items-center justify-center gap-1 text-[11px] font-medium transition-colors ${
                  active
                    ? 'text-[#1E3A5F] dark:text-amber-400'
                    : 'text-stone-500 dark:text-stone-400'
                }`}
              >
                <Icon className="h-4 w-4" />
                <span className="truncate max-w-full px-1">{item.label}</span>
              </Link>
            );
          })}
        </div>
      </nav>

      {/* Quick Write Modal */}
      {quickWriteOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Tulis Jurnal Baru"
        >
          <div className="w-full max-w-2xl">
            <div className="mb-2 flex items-center justify-between text-white">
              <h2 className="font-serif text-lg font-semibold">Tulis Jurnal Baru</h2>
              <button
                type="button"
                onClick={() => setQuickWriteOpen(false)}
                aria-label="Tutup jendela tulis jurnal"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <EntryComposer
              categories={localCategories}
              timezone={user.timezone}
              userId={user.id}
              draftKey="quick"
              onCategoryCreated={(cat) => {
                setLocalCategories((prev) => [...prev, cat]);
                onCategoryCreated?.(cat);
              }}
              onCancel={() => setQuickWriteOpen(false)}
              onSuccess={(created) => {
                setQuickWriteOpen(false);
                onQuickEntryCreated?.(created);
                router.refresh();
              }}
            />
          </div>
        </div>
      )}
    </div>
  );
}
