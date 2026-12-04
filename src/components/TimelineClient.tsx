'use client';

import { Clock, Loader2, RotateCcw, Search } from 'lucide-react';
import { useCallback, useEffect, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { EntryCard } from '@/components/EntryCard';
import { MOOD_META, MOOD_ORDER } from '@/lib/journal-meta';
import { TIME_OF_DAY_META, TIME_OF_DAY_ORDER } from '@/lib/time';
import type {
  CategoryItem,
  EntryMood,
  JournalEntryItem,
  TimeOfDay,
  UserProfile,
} from '@/types/journal';

interface TimelineClientProps {
  user: UserProfile;
  initialCategories: CategoryItem[];
  initialEntries: JournalEntryItem[];
  initialTotal: number;
  initialHasMore: boolean;
}

export function TimelineClient({
  user,
  initialCategories,
  initialEntries,
  initialTotal,
  initialHasMore,
}: TimelineClientProps) {
  const [categories, setCategories] = useState<CategoryItem[]>(initialCategories);
  const [entries, setEntries] = useState<JournalEntryItem[]>(initialEntries);
  const [total, setTotal] = useState(initialTotal);
  const [hasMore, setHasMore] = useState(initialHasMore);
  const [page, setPage] = useState(1);

  const [searchQuery, setSearchQuery] = useState('');
  const [selectedTimeOfDay, setSelectedTimeOfDay] = useState<TimeOfDay | ''>('');
  const [selectedCategory, setSelectedCategory] = useState('');
  const [selectedMood, setSelectedMood] = useState<EntryMood | ''>('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const [loading, setLoading] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const hasActiveFilters = Boolean(
    searchQuery.trim() ||
      selectedTimeOfDay ||
      selectedCategory ||
      selectedMood ||
      dateFrom ||
      dateTo
  );

  const fetchFiltered = useCallback(
    async (targetPage: number, append: boolean) => {
      if (append) {
        setLoadingMore(true);
      } else {
        setLoading(true);
      }
      setError(null);

      try {
        const params = new URLSearchParams();
        params.set('page', String(targetPage));
        params.set('limit', '20');
        if (searchQuery.trim()) params.set('q', searchQuery.trim());
        if (selectedTimeOfDay) params.set('time_of_day', selectedTimeOfDay);
        if (selectedCategory) params.set('category_id', selectedCategory);
        if (selectedMood) params.set('mood', selectedMood);
        if (dateFrom) params.set('from', dateFrom);
        if (dateTo) params.set('to', dateTo);

        const res = await fetch(`/api/entries?${params.toString()}`);
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Gagal memuat linimasa.');
        }

        setEntries((prev) => (append ? [...prev, ...data.entries] : data.entries));
        setTotal(data.total);
        setHasMore(data.hasMore);
        setPage(targetPage);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Gagal memuat linimasa.');
      } finally {
        setLoading(false);
        setLoadingMore(false);
      }
    },
    [
      dateFrom,
      dateTo,
      searchQuery,
      selectedCategory,
      selectedMood,
      selectedTimeOfDay,
    ]
  );

  useEffect(() => {
    const timer = setTimeout(() => {
      fetchFiltered(1, false);
    }, 280);
    return () => clearTimeout(timer);
  }, [fetchFiltered]);

  const handleResetFilters = () => {
    setSearchQuery('');
    setSelectedTimeOfDay('');
    setSelectedCategory('');
    setSelectedMood('');
    setDateFrom('');
    setDateTo('');
  };

  return (
    <AppShell
      user={user}
      categories={categories}
      onQuickEntryCreated={(created) => {
        setEntries((prev) => [created, ...prev]);
        setTotal((prev) => prev + 1);
      }}
      onCategoryCreated={(cat) => setCategories((prev) => [...prev, cat])}
    >
      <div className="space-y-6">
        <header className="border-b border-stone-200 pb-5 dark:border-stone-800">
          <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
            Riwayat Kronologis ·{' '}
            <span className="tabular-nums">{total} total catatan</span>
          </p>
          <h1 className="mt-1 font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-stone-900 dark:text-stone-100">
            Linimasa Jurnal
          </h1>
        </header>

        {/* Filter Bar */}
        <section
          aria-label="Filter linimasa"
          className="space-y-3 rounded-xl border border-stone-200 bg-white p-4 dark:border-stone-800 dark:bg-[#181B1F]"
        >
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari judul, ringkasan, lokasi, sorotan, atau isi catatan..."
              aria-label="Cari catatan jurnal"
              className="h-10 w-full rounded-lg border border-stone-200 bg-[#FAF9F6] pr-4 pl-10 text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#111315] dark:text-stone-100"
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            {/* Time of day segmented filter */}
            <div
              className="inline-flex flex-wrap items-center gap-1 rounded-lg bg-stone-100 p-1 dark:bg-[#111315]"
              role="group"
              aria-label="Filter waktu"
            >
              <button
                type="button"
                onClick={() => setSelectedTimeOfDay('')}
                className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  selectedTimeOfDay === ''
                    ? 'bg-white text-stone-900 shadow-xs dark:bg-[#23272E] dark:text-stone-100'
                    : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-200'
                }`}
              >
                Semua
              </button>
              {TIME_OF_DAY_ORDER.map((tod) => (
                <button
                  key={tod}
                  type="button"
                  onClick={() => setSelectedTimeOfDay(tod)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                    selectedTimeOfDay === tod
                      ? 'bg-white text-stone-900 shadow-xs dark:bg-[#23272E] dark:text-stone-100'
                      : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-200'
                  }`}
                >
                  {TIME_OF_DAY_META[tod].label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <select
                value={selectedCategory}
                onChange={(e) => setSelectedCategory(e.target.value)}
                aria-label="Filter kategori"
                className="h-9 rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 text-xs font-medium text-stone-700 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#111315] dark:text-stone-200"
              >
                <option value="">Semua Kategori</option>
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>

              <select
                value={selectedMood}
                onChange={(e) => setSelectedMood(e.target.value as EntryMood | '')}
                aria-label="Filter suasana hati"
                className="h-9 rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 text-xs font-medium text-stone-700 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#111315] dark:text-stone-200"
              >
                <option value="">Semua Suasana</option>
                {MOOD_ORDER.map((moodKey) => (
                  <option key={moodKey} value={moodKey}>
                    {MOOD_META[moodKey].label}
                  </option>
                ))}
              </select>

              <input
                type="date"
                value={dateFrom}
                onChange={(e) => setDateFrom(e.target.value)}
                aria-label="Dari tanggal"
                className="h-9 rounded-lg border border-stone-200 bg-[#FAF9F6] px-2.5 text-xs font-mono tabular-nums text-stone-700 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#111315] dark:text-stone-200"
              />
              <span className="text-xs text-stone-400">–</span>
              <input
                type="date"
                value={dateTo}
                onChange={(e) => setDateTo(e.target.value)}
                aria-label="Sampai tanggal"
                className="h-9 rounded-lg border border-stone-200 bg-[#FAF9F6] px-2.5 text-xs font-mono tabular-nums text-stone-700 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#111315] dark:text-stone-200"
              />

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleResetFilters}
                  className="inline-flex h-9 items-center gap-1 rounded-lg border border-stone-200 px-2.5 text-xs font-medium text-stone-600 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Reset</span>
                </button>
              )}
            </div>
          </div>
        </section>

        {error && (
          <p className="rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
            {error}
          </p>
        )}

        {/* Entries list */}
        {loading ? (
          <div className="space-y-4">
            {[1, 2, 3].map((idx) => (
              <div
                key={idx}
                className="h-36 animate-pulse rounded-xl border border-stone-200 bg-white dark:border-stone-800 dark:bg-[#181B1F]"
              />
            ))}
          </div>
        ) : entries.length === 0 ? (
          <div className="rounded-xl border border-dashed border-stone-300 bg-white/60 px-6 py-12 text-center dark:border-stone-700 dark:bg-[#181B1F]/60">
            <Clock className="mx-auto h-8 w-8 text-stone-400 dark:text-stone-500" />
            <h2 className="mt-3 font-serif text-lg font-medium text-stone-800 dark:text-stone-200">
              {hasActiveFilters
                ? 'Tidak ada catatan yang cocok'
                : 'Linimasa Anda masih kosong'}
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-stone-500 dark:text-stone-400">
              {hasActiveFilters
                ? 'Coba ubah kata kunci pencarian, rentang tanggal, suasana, atau filter waktu Anda.'
                : 'Setiap catatan yang Anda tulis di halaman Hari Ini akan tersusun rapi di sini berdasarkan tanggal.'}
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {entries.map((entry) => (
              <EntryCard
                key={entry.id}
                entry={entry}
                categories={categories}
                timezone={user.timezone}
                showDate
                onUpdated={(updated) =>
                  setEntries((prev) =>
                    prev.map((item) => (item.id === updated.id ? updated : item))
                  )
                }
                onDeleted={(deletedId) => {
                  setEntries((prev) => prev.filter((item) => item.id !== deletedId));
                  setTotal((prev) => Math.max(prev - 1, 0));
                }}
                onCategoryCreated={(cat) =>
                  setCategories((prev) => [...prev, cat])
                }
              />
            ))}

            {hasMore && (
              <div className="pt-2 text-center">
                <button
                  type="button"
                  disabled={loadingMore}
                  onClick={() => fetchFiltered(page + 1, true)}
                  className="inline-flex h-10 items-center gap-2 rounded-lg border border-stone-200 bg-white px-5 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-50 disabled:opacity-50 dark:border-stone-700 dark:bg-[#181B1F] dark:text-stone-200 dark:hover:bg-stone-800"
                >
                  {loadingMore && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>
                    {loadingMore ? 'Memuat...' : 'Muat Catatan Sebelumnya'}
                  </span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>
    </AppShell>
  );
}
