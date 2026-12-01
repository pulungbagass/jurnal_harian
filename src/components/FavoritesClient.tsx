'use client';

import { Heart } from 'lucide-react';
import { useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { EntryCard } from '@/components/EntryCard';
import type { CategoryItem, JournalEntryItem, UserProfile } from '@/types/journal';

interface FavoritesClientProps {
  user: UserProfile;
  initialCategories: CategoryItem[];
  initialEntries: JournalEntryItem[];
}

export function FavoritesClient({
  user,
  initialCategories,
  initialEntries,
}: FavoritesClientProps) {
  const [categories, setCategories] = useState<CategoryItem[]>(initialCategories);
  const [entries, setEntries] = useState<JournalEntryItem[]>(initialEntries);

  return (
    <AppShell
      user={user}
      categories={categories}
      onQuickEntryCreated={(created) => {
        if (created.is_favorite) {
          setEntries((prev) => [created, ...prev]);
        }
      }}
      onCategoryCreated={(cat) => setCategories((prev) => [...prev, cat])}
    >
      <div className="space-y-6">
        <header className="border-b border-stone-200 pb-5 dark:border-stone-800">
          <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
            Arsip Penting ·{' '}
            <span className="tabular-nums">{entries.length} catatan favorit</span>
          </p>
          <h1 className="mt-1 font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-stone-900 dark:text-stone-100">
            Catatan Favorit
          </h1>
        </header>

        {entries.length === 0 ? (
          <div className="rounded-xl border border-dashed border-stone-300 bg-white/60 px-6 py-12 text-center dark:border-stone-700 dark:bg-[#181B1F]/60">
            <Heart className="mx-auto h-8 w-8 text-stone-400 dark:text-stone-500" />
            <h2 className="mt-3 font-serif text-lg font-medium text-stone-800 dark:text-stone-200">
              Belum ada catatan favorit
            </h2>
            <p className="mx-auto mt-1.5 max-w-md text-sm text-stone-500 dark:text-stone-400">
              Tekan ikon hati pada catatan jurnal yang berkesan agar mudah ditemukan kembali di arsip penting ini.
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
                onUpdated={(updated) => {
                  if (!updated.is_favorite) {
                    setEntries((prev) =>
                      prev.filter((item) => item.id !== updated.id)
                    );
                  } else {
                    setEntries((prev) =>
                      prev.map((item) => (item.id === updated.id ? updated : item))
                    );
                  }
                }}
                onDeleted={(deletedId) =>
                  setEntries((prev) => prev.filter((item) => item.id !== deletedId))
                }
                onCategoryCreated={(cat) =>
                  setCategories((prev) => [...prev, cat])
                }
              />
            ))}
          </div>
        )}
      </div>
    </AppShell>
  );
}
