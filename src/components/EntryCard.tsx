'use client';

import {
  Heart,
  ImageOff,
  Loader2,
  MapPin,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { useState } from 'react';
import { EntryComposer } from '@/components/EntryComposer';
import { PhotoLightbox } from '@/components/PhotoLightbox';
import { TimeOfDayIcon } from '@/components/TimeOfDayIcon';
import { MOOD_META } from '@/lib/journal-meta';
import { TIME_OF_DAY_META, formatShortIndonesianDate } from '@/lib/time';
import type { CategoryItem, JournalEntryItem } from '@/types/journal';

interface EntryCardProps {
  entry: JournalEntryItem;
  categories: CategoryItem[];
  timezone: string;
  showDate?: boolean;
  onUpdated: (updated: JournalEntryItem) => void;
  onDeleted: (deletedId: string) => void;
  onCategoryCreated?: (category: CategoryItem) => void;
}

export function EntryCard({
  entry,
  categories,
  timezone,
  showDate = true,
  onUpdated,
  onDeleted,
  onCategoryCreated,
}: EntryCardProps) {
  const [editing, setEditing] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [togglingFav, setTogglingFav] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [brokenPhotoIds, setBrokenPhotoIds] = useState<Set<string>>(new Set());
  const [actionError, setActionError] = useState<string | null>(null);

  const todMeta = TIME_OF_DAY_META[entry.time_of_day];
  const moodLabel = entry.mood ? MOOD_META[entry.mood]?.label : null;

  const handleToggleFavorite = async () => {
    if (togglingFav) return;
    setTogglingFav(true);
    setActionError(null);
    const nextFav = !entry.is_favorite;

    try {
      const res = await fetch(`/api/entries/${entry.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ is_favorite: nextFav }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal memperbarui status favorit.');
      }
      onUpdated(data.entry);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Gagal memperbarui status favorit.'
      );
    } finally {
      setTogglingFav(false);
    }
  };

  const handleDelete = async () => {
    setDeleting(true);
    setActionError(null);
    try {
      const res = await fetch(`/api/entries/${entry.id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menghapus catatan.');
      }
      onDeleted(entry.id);
    } catch (err) {
      setActionError(
        err instanceof Error ? err.message : 'Gagal menghapus catatan.'
      );
      setDeleting(false);
      setConfirmDelete(false);
    }
  };

  const photoGridClass =
    entry.photos.length === 1
      ? 'grid-cols-1 max-w-md'
      : entry.photos.length === 2
        ? 'grid-cols-2'
        : 'grid-cols-2 sm:grid-cols-3';

  return (
    <>
      <article className="rounded-xl border border-stone-200 bg-white p-5 sm:p-6 transition-colors dark:border-stone-800 dark:bg-[#181B1F]">
        {/* Top unboxed metadata + actions */}
        <div className="mb-3 flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-500 dark:text-stone-400">
            <span className="inline-flex items-center gap-1.5 font-medium text-stone-700 dark:text-stone-200">
              <TimeOfDayIcon timeOfDay={entry.time_of_day} className="h-3.5 w-3.5" />
              <span>{todMeta.label}</span>
            </span>

            {entry.entry_time && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{entry.entry_time}</span>
              </>
            )}

            {showDate && (
              <>
                <span aria-hidden="true">·</span>
                <span className="tabular-nums">
                  {formatShortIndonesianDate(entry.entry_date)}
                </span>
              </>
            )}

            {entry.category_name && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1.5 text-stone-700 dark:text-stone-300">
                  <span
                    className="inline-block h-2 w-2 rounded-full shrink-0"
                    style={{ backgroundColor: entry.category_color || '#64748B' }}
                    aria-hidden="true"
                  />
                  <span>{entry.category_name}</span>
                </span>
              </>
            )}

            {moodLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span className="text-stone-600 dark:text-stone-300">
                  {moodLabel}
                </span>
              </>
            )}

            {entry.location_label && (
              <>
                <span aria-hidden="true">·</span>
                <span className="inline-flex items-center gap-1 text-stone-600 dark:text-stone-300">
                  <MapPin className="h-3 w-3 shrink-0 text-stone-400" />
                  <span>{entry.location_label}</span>
                </span>
              </>
            )}
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleToggleFavorite}
              disabled={togglingFav}
              aria-label={
                entry.is_favorite ? 'Hapus dari favorit' : 'Tambahkan ke favorit'
              }
              className={`inline-flex h-8 w-8 items-center justify-center rounded-lg transition-colors ${
                entry.is_favorite
                  ? 'text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40'
                  : 'text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:text-stone-500 dark:hover:bg-stone-800 dark:hover:text-stone-200'
              }`}
            >
              <Heart
                className={`h-4 w-4 ${entry.is_favorite ? 'fill-current' : ''}`}
              />
            </button>

            <button
              type="button"
              onClick={() => setEditing(true)}
              aria-label="Ubah catatan"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-stone-400 transition-colors hover:bg-stone-100 hover:text-stone-700 dark:text-stone-500 dark:hover:bg-stone-800 dark:hover:text-stone-200"
            >
              <Pencil className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={() => setConfirmDelete(true)}
              aria-label="Hapus catatan"
              className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-stone-400 transition-colors hover:bg-rose-50 hover:text-rose-600 dark:text-stone-500 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Title & Subtitle */}
        {entry.title && (
          <h3 className="font-serif text-xl font-semibold leading-snug text-stone-900 dark:text-stone-100 text-balance">
            {entry.title}
          </h3>
        )}
        {entry.subtitle && (
          <p className="mt-1 text-sm font-medium text-stone-500 dark:text-stone-400">
            {entry.subtitle}
          </p>
        )}

        {/* Body */}
        <p
          className={`${
            entry.title || entry.subtitle ? 'mt-3' : 'mt-1'
          } whitespace-pre-wrap text-[15px] leading-relaxed text-stone-700 dark:text-stone-200`}
        >
          {entry.body}
        </p>

        {/* Subtle Highlight */}
        {entry.highlight && (
          <p className="mt-3 rounded-lg border border-stone-200 bg-[#FAF9F6] px-3.5 py-2.5 text-sm leading-relaxed text-stone-700 dark:border-stone-800 dark:bg-[#111315] dark:text-stone-300">
            <span className="font-medium text-stone-900 dark:text-stone-100">
              Sorotan:{' '}
            </span>
            {entry.highlight}
          </p>
        )}

        {/* Photo gallery */}
        {entry.photos.length > 0 && (
          <div className={`mt-4 grid gap-2.5 ${photoGridClass}`}>
            {entry.photos.map((photo, index) => {
              const isBroken = brokenPhotoIds.has(photo.id);
              return (
                <button
                  key={photo.id}
                  type="button"
                  onClick={() => setLightboxIndex(index)}
                  className="group relative aspect-4/3 overflow-hidden rounded-lg border border-stone-200 bg-stone-100 text-left focus-visible:outline-2 focus-visible:outline-amber-600 dark:border-stone-700 dark:bg-stone-800"
                >
                  {isBroken ? (
                    <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 text-stone-400">
                      <ImageOff className="h-5 w-5" />
                      <span className="text-[11px]">Foto tidak termuat</span>
                    </div>
                  ) : (
                    <img
                      src={photo.blob_url}
                      alt={entry.title ? `Foto untuk ${entry.title}` : 'Foto jurnal'}
                      referrerPolicy="no-referrer"
                      onError={() =>
                        setBrokenPhotoIds((prev) => new Set(prev).add(photo.id))
                      }
                      className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-[1.02]"
                    />
                  )}
                </button>
              );
            })}
          </div>
        )}

        {/* Inline delete confirmation */}
        {confirmDelete && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-4 py-3 text-xs dark:border-rose-900/50 dark:bg-rose-950/30">
            <span className="font-medium text-rose-800 dark:text-rose-200">
              Hapus catatan ini beserta seluruh lampiran fotonya secara permanen?
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setConfirmDelete(false)}
                className="rounded-md border border-stone-300 bg-white px-3 py-1.5 font-medium text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-300"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleDelete}
                className="inline-flex items-center gap-1.5 rounded-md bg-rose-600 px-3 py-1.5 font-medium text-white hover:bg-rose-700 disabled:opacity-50"
              >
                {deleting && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                <span>Ya, Hapus</span>
              </button>
            </div>
          </div>
        )}

        {actionError && (
          <p className="mt-3 text-xs font-medium text-rose-600 dark:text-rose-400">
            {actionError}
          </p>
        )}
      </article>

      {/* Edit Modal */}
      {editing && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/60 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-label="Ubah Catatan Jurnal"
        >
          <div className="w-full max-w-2xl">
            <div className="mb-2 flex items-center justify-between text-white">
              <h2 className="font-serif text-lg font-semibold">Ubah Catatan Jurnal</h2>
              <button
                type="button"
                onClick={() => setEditing(false)}
                aria-label="Tutup modal ubah catatan"
                className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/10 hover:bg-white/20"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <EntryComposer
              categories={categories}
              timezone={timezone}
              userId={entry.user_id}
              draftKey={`edit:${entry.id}`}
              initialEntry={entry}
              onCategoryCreated={onCategoryCreated}
              onCancel={() => setEditing(false)}
              onSuccess={(updated) => {
                setEditing(false);
                onUpdated(updated);
              }}
            />
          </div>
        </div>
      )}

      <PhotoLightbox
        photos={entry.photos}
        activeIndex={lightboxIndex}
        onClose={() => setLightboxIndex(null)}
        onChangeIndex={(idx) => setLightboxIndex(idx)}
      />
    </>
  );
}
