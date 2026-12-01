'use client';

import imageCompression from 'browser-image-compression';
import {
  Camera,
  Heart,
  Loader2,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { TimeOfDayIcon } from '@/components/TimeOfDayIcon';
import {
  TIME_OF_DAY_META,
  TIME_OF_DAY_ORDER,
  detectTimeOfDayFromHHMM,
  getLocalDateAndTime,
} from '@/lib/time';
import type {
  CategoryItem,
  JournalEntryItem,
  PendingPhotoUpload,
  TimeOfDay,
} from '@/types/journal';

interface EntryComposerProps {
  categories: CategoryItem[];
  timezone: string;
  initialEntry?: JournalEntryItem | null;
  defaultDate?: string;
  onSuccess: (entry: JournalEntryItem) => void;
  onCategoryCreated?: (category: CategoryItem) => void;
  onCancel?: () => void;
  compact?: boolean;
}

const MAX_PHOTOS = 4;

export function EntryComposer({
  categories,
  timezone,
  initialEntry = null,
  defaultDate,
  onSuccess,
  onCategoryCreated,
  onCancel,
  compact = false,
}: EntryComposerProps) {
  const isEditing = Boolean(initialEntry);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const initialClock = getLocalDateAndTime(timezone);
  const [entryDate, setEntryDate] = useState<string>(
    initialEntry?.entry_date ?? defaultDate ?? initialClock.date
  );
  const [entryTime, setEntryTime] = useState<string>(
    initialEntry?.entry_time ?? (isEditing ? '' : initialClock.time)
  );
  const [timeOfDay, setTimeOfDay] = useState<TimeOfDay>(
    initialEntry?.time_of_day ?? initialClock.timeOfDay
  );
  const [categoryId, setCategoryId] = useState<string>(
    initialEntry?.category_id ?? ''
  );
  const [title, setTitle] = useState<string>(initialEntry?.title ?? '');
  const [subtitle, setSubtitle] = useState<string>(initialEntry?.subtitle ?? '');
  const [body, setBody] = useState<string>(initialEntry?.body ?? '');
  const [isFavorite, setIsFavorite] = useState<boolean>(
    initialEntry?.is_favorite ?? false
  );
  const [photos, setPhotos] = useState<PendingPhotoUpload[]>(
    initialEntry?.photos.map((p) => ({
      id: p.id,
      blob_url: p.blob_url,
      blob_pathname: p.blob_pathname,
      mime_type: p.mime_type as PendingPhotoUpload['mime_type'],
      file_size_bytes: p.file_size_bytes,
      sort_order: p.sort_order,
    })) ?? []
  );

  // Quick add category inline
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryColor, setNewCategoryColor] = useState('#3B82F6');
  const [creatingCategory, setCreatingCategory] = useState(false);

  const [uploadingCount, setUploadingCount] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!initialEntry && defaultDate) {
      setEntryDate(defaultDate);
    }
  }, [defaultDate, initialEntry]);

  const handleTimeChange = (nextTime: string) => {
    setEntryTime(nextTime);
    if (/^([01]\d|2[0-3]):([0-5]\d)$/.test(nextTime)) {
      setTimeOfDay(detectTimeOfDayFromHHMM(nextTime));
    }
  };

  const handlePhotoFiles = async (fileList: FileList | null) => {
    if (!fileList || fileList.length === 0) return;
    setError(null);

    const remainingSlots = MAX_PHOTOS - photos.length;
    if (remainingSlots <= 0) {
      setError(`Maksimal ${MAX_PHOTOS} foto untuk satu catatan jurnal.`);
      return;
    }

    const selectedFiles = Array.from(fileList).slice(0, remainingSlots);
    setUploadingCount(selectedFiles.length);

    try {
      const uploaded: PendingPhotoUpload[] = [];
      for (const file of selectedFiles) {
        if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) {
          throw new Error('Format foto hanya mendukung JPG, PNG, atau WebP.');
        }

        let fileToUpload: File = file;
        try {
          const compressed = await imageCompression(file, {
            maxSizeMB: 0.3,
            maxWidthOrHeight: 1280,
            useWebWorker: true,
            fileType: 'image/webp',
          });
          fileToUpload = new File(
            [compressed],
            file.name.replace(/\.[^.]+$/, '.webp'),
            { type: compressed.type || 'image/webp' }
          );
        } catch {
          // Fallback to JPEG compression if WebP encoding fails in browser
          const compressedJpeg = await imageCompression(file, {
            maxSizeMB: 0.3,
            maxWidthOrHeight: 1280,
            useWebWorker: true,
            fileType: 'image/jpeg',
          });
          fileToUpload = new File(
            [compressedJpeg],
            file.name.replace(/\.[^.]+$/, '.jpg'),
            { type: 'image/jpeg' }
          );
        }

        const formData = new FormData();
        formData.append('file', fileToUpload);

        const res = await fetch('/api/upload', {
          method: 'POST',
          body: formData,
        });
        const data = await res.json();
        if (!res.ok) {
          throw new Error(data.error || 'Gagal mengunggah foto.');
        }

        uploaded.push({
          blob_url: data.blob_url,
          blob_pathname: data.blob_pathname,
          mime_type: data.mime_type,
          file_size_bytes: data.file_size_bytes,
          sort_order: photos.length + uploaded.length,
        });
      }

      setPhotos((prev) => [...prev, ...uploaded]);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal memproses atau mengunggah foto.'
      );
    } finally {
      setUploadingCount(0);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleRemovePhoto = async (indexToRemove: number) => {
    const target = photos[indexToRemove];
    if (!target) return;

    setPhotos((prev) =>
      prev
        .filter((_, idx) => idx !== indexToRemove)
        .map((item, idx) => ({ ...item, sort_order: idx }))
    );

    // If this photo was freshly uploaded (not yet saved in an existing entry), delete immediately from Vercel Blob
    if (!target.id) {
      await fetch('/api/upload', {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          blob_url: target.blob_url,
          blob_pathname: target.blob_pathname,
        }),
      }).catch(() => {});
    }
  };

  const handleQuickCreateCategory = async () => {
    if (!newCategoryName.trim()) return;
    setCreatingCategory(true);
    setError(null);
    try {
      const res = await fetch('/api/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newCategoryName.trim(),
          color_hex: newCategoryColor,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal membuat kategori.');
      }
      onCategoryCreated?.(data.category);
      setCategoryId(data.category.id);
      setNewCategoryName('');
      setShowNewCategory(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal membuat kategori.');
    } finally {
      setCreatingCategory(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!body.trim()) {
      setError('Isi jurnal tidak boleh kosong.');
      return;
    }

    setSubmitting(true);
    setError(null);

    const payload = {
      category_id: categoryId || null,
      title: title.trim() || null,
      subtitle: subtitle.trim() || null,
      body: body.trim(),
      entry_date: entryDate,
      entry_time: entryTime.trim() ? entryTime.trim() : null,
      time_of_day: timeOfDay,
      is_favorite: isFavorite,
      photos: photos.map((p, idx) => ({ ...p, sort_order: idx })),
    };

    try {
      const url = isEditing ? `/api/entries/${initialEntry!.id}` : '/api/entries';
      const method = isEditing ? 'PATCH' : 'POST';
      const res = await fetch(url, {
        method,
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyimpan catatan jurnal.');
      }

      if (!isEditing) {
        const freshClock = getLocalDateAndTime(timezone);
        setTitle('');
        setSubtitle('');
        setBody('');
        setIsFavorite(false);
        setPhotos([]);
        setEntryTime(freshClock.time);
        setTimeOfDay(freshClock.timeOfDay);
      }

      onSuccess(data.entry);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Gagal menyimpan catatan jurnal.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="rounded-xl border border-stone-200 bg-white p-4 sm:p-6 dark:border-stone-800 dark:bg-[#181B1F]"
    >
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <label className="sr-only" htmlFor="entry-date">
            Tanggal
          </label>
          <input
            id="entry-date"
            type="date"
            value={entryDate}
            onChange={(e) => setEntryDate(e.target.value)}
            required
            className="h-9 rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 text-sm font-mono tabular-nums text-stone-800 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#111315] dark:text-stone-200"
          />

          <label className="sr-only" htmlFor="entry-time">
            Jam Kejadian
          </label>
          <input
            id="entry-time"
            type="time"
            value={entryTime}
            onChange={(e) => handleTimeChange(e.target.value)}
            aria-label="Jam kejadian (opsional)"
            className="h-9 rounded-lg border border-stone-200 bg-[#FAF9F6] px-2.5 text-sm font-mono tabular-nums text-stone-800 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#111315] dark:text-stone-200"
          />
        </div>

        {/* Time of day segmented buttons */}
        <div
          className="inline-flex items-center gap-1 rounded-lg bg-stone-100 p-1 dark:bg-[#111315]"
          role="group"
          aria-label="Waktu kejadian"
        >
          {TIME_OF_DAY_ORDER.map((tod) => {
            const active = timeOfDay === tod;
            return (
              <button
                key={tod}
                type="button"
                onClick={() => setTimeOfDay(tod)}
                className={`inline-flex items-center gap-1.5 rounded-md px-2.5 py-1 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                  active
                    ? 'bg-white text-stone-900 shadow-xs dark:bg-[#23272E] dark:text-stone-100'
                    : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-200'
                }`}
              >
                <TimeOfDayIcon timeOfDay={tod} className="h-3.5 w-3.5" />
                <span>{TIME_OF_DAY_META[tod].label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Category + Quick Add */}
      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex flex-1 min-w-[200px] items-center gap-2">
          <select
            value={categoryId}
            onChange={(e) => setCategoryId(e.target.value)}
            aria-label="Pilih kategori jurnal"
            className="h-9 w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 text-sm text-stone-800 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#111315] dark:text-stone-200"
          >
            <option value="">Tanpa Kategori</option>
            {categories.map((cat) => (
              <option key={cat.id} value={cat.id}>
                {cat.name}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => setShowNewCategory((prev) => !prev)}
            className="inline-flex h-9 items-center gap-1 rounded-lg border border-stone-200 px-3 text-xs font-medium text-stone-700 whitespace-nowrap shrink-0 transition-colors hover:bg-stone-100 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Kategori</span>
          </button>
        </div>

        <button
          type="button"
          onClick={() => setIsFavorite((prev) => !prev)}
          className={`inline-flex h-9 items-center gap-1.5 rounded-lg border px-3 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
            isFavorite
              ? 'border-rose-200 bg-rose-50 text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300'
              : 'border-stone-200 text-stone-600 hover:bg-stone-100 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800'
          }`}
        >
          <Heart className={`h-3.5 w-3.5 ${isFavorite ? 'fill-current' : ''}`} />
          <span>{isFavorite ? 'Favorit' : 'Tandai Favorit'}</span>
        </button>
      </div>

      {showNewCategory && (
        <div className="mb-4 flex flex-wrap items-center gap-2 rounded-lg border border-stone-200 bg-[#FAF9F6] p-3 dark:border-stone-700 dark:bg-[#111315]">
          <input
            type="text"
            value={newCategoryName}
            onChange={(e) => setNewCategoryName(e.target.value)}
            placeholder="Nama kategori baru..."
            maxLength={50}
            className="h-9 flex-1 min-w-[160px] rounded-md border border-stone-200 bg-white px-3 text-sm text-stone-900 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#181B1F] dark:text-stone-100"
          />
          <input
            type="color"
            value={newCategoryColor}
            onChange={(e) => setNewCategoryColor(e.target.value)}
            aria-label="Pilih warna kategori"
            className="h-9 w-11 cursor-pointer rounded-md border border-stone-200 bg-white p-1 dark:border-stone-700 dark:bg-[#181B1F]"
          />
          <button
            type="button"
            disabled={creatingCategory || !newCategoryName.trim()}
            onClick={handleQuickCreateCategory}
            className="h-9 rounded-md bg-stone-900 px-3 text-xs font-medium text-white transition-colors hover:bg-stone-800 disabled:opacity-50 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-200"
          >
            {creatingCategory ? 'Menyimpan...' : 'Simpan'}
          </button>
        </div>
      )}

      {/* Title & Subtitle */}
      <div className="space-y-2.5 mb-3">
        <input
          type="text"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Judul catatan (opsional)"
          maxLength={160}
          className="w-full border-0 border-b border-stone-200 bg-transparent pb-2 font-serif text-lg font-semibold text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none dark:border-stone-800 dark:text-stone-100 dark:placeholder:text-stone-500"
        />
        <input
          type="text"
          value={subtitle}
          onChange={(e) => setSubtitle(e.target.value)}
          placeholder="Ringkasan singkat konteks hari ini (opsional, mis. Kopi pagi & diskusi proyek)"
          maxLength={255}
          className="w-full border-0 border-b border-stone-100 bg-transparent pb-2 text-sm text-stone-600 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none dark:border-stone-800/80 dark:text-stone-300 dark:placeholder:text-stone-500"
        />
      </div>

      {/* Body */}
      <textarea
        value={body}
        onChange={(e) => setBody(e.target.value)}
        placeholder="Ceritakan apa yang terjadi, yang Anda rasakan, atau hal yang patut disyukuri hari ini..."
        rows={compact ? 4 : 5}
        required
        className="w-full resize-y rounded-lg border border-stone-200 bg-[#FAF9F6] p-3.5 text-[15px] leading-relaxed text-stone-800 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#111315] dark:text-stone-100 dark:placeholder:text-stone-500"
      />

      {/* Photo previews */}
      {photos.length > 0 && (
        <div className="mt-3 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {photos.map((photo, index) => (
            <div
              key={photo.blob_pathname}
              className="group relative aspect-4/3 overflow-hidden rounded-lg border border-stone-200 bg-stone-100 dark:border-stone-700 dark:bg-stone-800"
            >
              <img
                src={photo.blob_url}
                alt={`Pratinjau lampiran ${index + 1}`}
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover"
              />
              <button
                type="button"
                onClick={() => handleRemovePhoto(index)}
                aria-label="Hapus foto ini"
                className="absolute top-1.5 right-1.5 inline-flex h-7 w-7 items-center justify-center rounded-full bg-black/70 text-white transition-colors hover:bg-rose-600"
              >
                <Trash2 className="h-3.5 w-3.5" />
              </button>
            </div>
          ))}
        </div>
      )}

      {error && (
        <p
          role="alert"
          className="mt-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300"
        >
          {error}
        </p>
      )}

      {/* Footer actions (sticky on mobile keyboard friendly) */}
      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 pt-2">
        <div className="flex items-center gap-2">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            multiple
            className="hidden"
            onChange={(e) => handlePhotoFiles(e.target.files)}
          />
          <button
            type="button"
            disabled={photos.length >= MAX_PHOTOS || uploadingCount > 0}
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-stone-200 px-3.5 text-xs font-medium text-stone-700 whitespace-nowrap shrink-0 transition-colors hover:bg-stone-100 disabled:opacity-50 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
          >
            {uploadingCount > 0 ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Camera className="h-4 w-4" />
            )}
            <span>
              {uploadingCount > 0
                ? 'Mengompres & mengunggah...'
                : `Foto (${photos.length}/${MAX_PHOTOS})`}
            </span>
          </button>
        </div>

        <div className="flex items-center gap-2">
          {onCancel && (
            <button
              type="button"
              onClick={onCancel}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-stone-200 px-4 text-sm font-medium text-stone-700 whitespace-nowrap shrink-0 transition-colors hover:bg-stone-100 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
            >
              <X className="h-4 w-4" />
              <span>Batal</span>
            </button>
          )}
          <button
            type="submit"
            disabled={submitting || uploadingCount > 0}
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#1E3A5F] px-5 text-sm font-medium text-white whitespace-nowrap shrink-0 transition-colors hover:bg-[#162C49] disabled:opacity-50 dark:bg-amber-600 dark:hover:bg-amber-500"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{isEditing ? 'Simpan Perubahan' : 'Simpan Catatan'}</span>
          </button>
        </div>
      </div>
    </form>
  );
}
