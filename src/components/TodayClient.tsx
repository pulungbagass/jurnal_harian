'use client';

import { BookOpen } from 'lucide-react';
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
} from '@/types/journal';

interface TodayClientProps {
  user: UserProfile;
  initialCategories: CategoryItem[];
  initialEntries: JournalEntryItem[];
  todayDate: string;
}

export function TodayClient({
  user,
  initialCategories,
  initialEntries,
  todayDate,
}: TodayClientProps) {
  const [categories, setCategories] = useState<CategoryItem[]>(initialCategories);
  const [entries, setEntries] = useState<JournalEntryItem[]>(initialEntries);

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
    if (created.entry_date === todayDate) {
      setEntries((prev) => [created, ...prev]);
    }
  };

  const handleUpdated = (updated: JournalEntryItem) => {
    setEntries((prev) =>
      prev
        .map((item) => (item.id === updated.id ? updated : item))
        .filter((item) => item.entry_date === todayDate)
    );
  };

  const handleDeleted = (deletedId: string) => {
    setEntries((prev) => prev.filter((item) => item.id !== deletedId));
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
        <header className="border-b border-stone-200 pb-5 dark:border-stone-800">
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
        </header>

        {/* Quick Composer */}
        <section aria-label="Tulis catatan hari ini">
          <EntryComposer
            categories={categories}
            timezone={user.timezone}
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
                Mulai tulis cerita kecil, pikiran yang terlintas, atau momen berkesan hari ini di kolom atas.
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
      </div>
    </AppShell>
  );
}
