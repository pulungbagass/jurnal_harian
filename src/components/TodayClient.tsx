'use client';

import { BookOpen, CalendarHeart, Flame } from 'lucide-react';
import { useMemo, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { EntryCard } from '@/components/EntryCard';
import { EntryComposer } from '@/components/EntryComposer';
import { TimeOfDayIcon } from '@/components/TimeOfDayIcon';
import {
  TIME_OF_DAY_META,
  TIME_OF_DAY_ORDER,
  formatIndonesianDate,
} from '@/lib/time';
import type {
  CategoryItem,
  JournalEntryItem,
  TimeOfDay,
  UserProfile,
  WritingStats,
} from '@/types/journal';

interface TodayClientProps {
  user: UserProfile;
  initialCategories: CategoryItem[];
  initialEntries: JournalEntryItem[];
  initialOnThisDayEntries: JournalEntryItem[];
  initialWritingStats: WritingStats;
  todayDate: string;
}

export function TodayClient({
  user,
  initialCategories,
  initialEntries,
  initialOnThisDayEntries,
  initialWritingStats,
  todayDate,
}: TodayClientProps) {
  const [categories, setCategories] = useState<CategoryItem[]>(initialCategories);
  const [entries, setEntries] = useState<JournalEntryItem[]>(initialEntries);
  const [onThisDayEntries, setOnThisDayEntries] = useState<JournalEntryItem[]>(
    initialOnThisDayEntries
  );
  const [stats, setStats] = useState<WritingStats>(initialWritingStats);

  const groupedEntries = useMemo(() => {
    const groups = new Map<TimeOfDay, JournalEntryItem[]>();
    for (const tod of TIME_OF_DAY_ORDER) {
      groups.set(tod, []);
    }
    for (const entry of entries) {
      if (entry.entry_date === todayDate) {
        const list = groups.get(entry.time_of_day) ?? [];
        list.push(entry);
        groups.set(entry.time_of_day, list);
      }
    }
    return groups;
  }, [entries, todayDate]);

  const todayEntriesCount = useMemo(
    () => entries.filter((e) => e.entry_date === todayDate).length,
    [entries, todayDate]
  );

  const handleCreated = (created: JournalEntryItem) => {
    const currentMonthPrefix = todayDate.slice(0, 7);
    if (created.entry_date === todayDate) {
      const hadEntryTodayBefore = entries.some((e) => e.entry_date === todayDate);
      setEntries((prev) => [created, ...prev]);
      setStats((prev) => ({
        streakDays: hadEntryTodayBefore
          ? prev.streakDays
          : Math.max(1, prev.streakDays + 1),
        monthCount: created.entry_date.startsWith(currentMonthPrefix)
          ? prev.monthCount + 1
          : prev.monthCount,
        totalCount: prev.totalCount + 1,
      }));
    } else {
      setStats((prev) => ({
        ...prev,
        monthCount: created.entry_date.startsWith(currentMonthPrefix)
          ? prev.monthCount + 1
          : prev.monthCount,
        totalCount: prev.totalCount + 1,
      }));
    }
  };

  const handleUpdated = (updated: JournalEntryItem) => {
    setEntries((prev) =>
      prev
        .map((item) => (item.id === updated.id ? updated : item))
        .filter((item) => item.entry_date === todayDate)
    );
    setOnThisDayEntries((prev) =>
      prev.map((item) => (item.id === updated.id ? updated : item))
    );
  };

  const handleDeleted = (deletedId: string) => {
    setEntries((prev) => prev.filter((item) => item.id !== deletedId));
    setOnThisDayEntries((prev) => prev.filter((item) => item.id !== deletedId));
    setStats((prev) => ({
      ...prev,
      monthCount: Math.max(0, prev.monthCount - 1),
      totalCount: Math.max(0, prev.totalCount - 1),
    }));
  };

  return (
    <AppShell
      user={user}
      categories={categories}
      onQuickEntryCreated={handleCreated}
      onCategoryCreated={(cat) => setCategories((prev) => [...prev, cat])}
    >
      <div className="space-y-8">
        {/* Page Header */}
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-200 pb-5 dark:border-stone-800">
          <div>
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
              Hari Ini ·{' '}
              <span className="tabular-nums">
                {todayEntriesCount > 0
                  ? `${todayEntriesCount} catatan tersimpan`
                  : 'Belum ada catatan'}
              </span>
            </p>
            <h1 className="mt-1 font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-stone-900 dark:text-stone-100 text-balance">
              {formatIndonesianDate(todayDate)}
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-stone-500 dark:text-stone-400">
            {stats.streakDays > 0 && (
              <span className="inline-flex items-center gap-1.5 font-medium text-stone-700 dark:text-stone-300 tabular-nums">
                <Flame className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                <span>Rangkaian menulis {stats.streakDays} hari</span>
              </span>
            )}
            <span className="tabular-nums">
              Bulan ini: {stats.monthCount} catatan
            </span>
          </div>
        </header>

        {/* Quick Composer */}
        <section aria-label="Tulis catatan hari ini">
          <EntryComposer
            categories={categories}
            timezone={user.timezone}
            userId={user.id}
            draftKey="today"
            defaultDate={todayDate}
            onSuccess={handleCreated}
            onCategoryCreated={(cat) => setCategories((prev) => [...prev, cat])}
          />
        </section>

        {/* Chronological Groups for Today */}
        <section aria-label="Catatan hari ini" className="space-y-8">
          {todayEntriesCount === 0 ? (
            <div className="rounded-xl border border-dashed border-stone-300 bg-white/60 px-6 py-12 text-center dark:border-stone-700 dark:bg-[#181B1F]/60">
              <BookOpen className="mx-auto h-8 w-8 text-stone-400 dark:text-stone-500" />
              <h2 className="mt-3 font-serif text-lg font-medium text-stone-800 dark:text-stone-200">
                Belum ada catatan untuk hari ini
              </h2>
              <p className="mx-auto mt-1.5 max-w-md text-sm text-stone-500 dark:text-stone-400">
                Mulai tulis cerita kecil, pikiran yang terlintas, atau hal yang patut disyukuri hari ini di kolom atas.
              </p>
            </div>
          ) : (
            TIME_OF_DAY_ORDER.map((tod) => {
              const items = groupedEntries.get(tod) ?? [];
              if (items.length === 0) return null;
              const meta = TIME_OF_DAY_META[tod];
              return (
                <div key={tod} className="space-y-3">
                  <div className="flex items-center justify-between border-b border-stone-200/80 pb-2 dark:border-stone-800/80">
                    <div className="flex items-center gap-2">
                      <TimeOfDayIcon timeOfDay={tod} className="h-4 w-4" />
                      <h2 className="font-serif text-base font-semibold text-stone-800 dark:text-stone-200">
                        {meta.label}
                      </h2>
                      <span className="text-xs text-stone-400 dark:text-stone-500 tabular-nums">
                        ({meta.rangeLabel})
                      </span>
                    </div>
                    <span className="text-xs font-mono tabular-nums text-stone-500 dark:text-stone-400">
                      {items.length} catatan
                    </span>
                  </div>

                  <div className="space-y-4">
                    {items.map((entry) => (
                      <EntryCard
                        key={entry.id}
                        entry={entry}
                        categories={categories}
                        timezone={user.timezone}
                        showDate={false}
                        onUpdated={handleUpdated}
                        onDeleted={handleDeleted}
                        onCategoryCreated={(cat) =>
                          setCategories((prev) => [...prev, cat])
                        }
                      />
                    ))}
                  </div>
                </div>
              );
            })
          )}
        </section>

        {/* On This Day (Pada Hari Ini Tahun Lalu) — shown only when entries exist */}
        {onThisDayEntries.length > 0 && (
          <section
            aria-label="Pada hari ini di tahun sebelumnya"
            className="space-y-4 border-t border-stone-200 pt-8 dark:border-stone-800"
          >
            <div className="flex items-center gap-2">
              <CalendarHeart className="h-4 w-4 text-[#1E3A5F] dark:text-amber-400" />
              <h2 className="font-serif text-lg font-semibold text-stone-900 dark:text-stone-100">
                Pada Hari Ini di Tahun Sebelumnya
              </h2>
            </div>

            <div className="space-y-4">
              {onThisDayEntries.map((entry) => (
                <EntryCard
                  key={entry.id}
                  entry={entry}
                  categories={categories}
                  timezone={user.timezone}
                  showDate
                  onUpdated={handleUpdated}
                  onDeleted={handleDeleted}
                  onCategoryCreated={(cat) =>
                    setCategories((prev) => [...prev, cat])
                  }
                />
              ))}
            </div>
          </section>
        )}
      </div>
    </AppShell>
  );
}
