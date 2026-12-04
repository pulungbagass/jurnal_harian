'use client';

import imageCompression from 'browser-image-compression';
import {
  Camera,
  ChevronDown,
  ChevronUp,
  Heart,
  Loader2,
  MapPin,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { TimeOfDayIcon } from '@/components/TimeOfDayIcon';
import {
  LOCATION_PRESETS,
  MOOD_META,
  MOOD_ORDER,
  normalizeMoodValue,
} from '@/lib/journal-meta';
import {
  TIME_OF_DAY_META,
  TIME_OF_DAY_ORDER,
  detectTimeOfDayFromHHMM,
  getLocalDateAndTime,
} from '@/lib/time';
import type {
  CategoryItem,
  EntryMood,
  JournalEntryItem,
  PendingPhotoUpload,
  TimeOfDay,
} from '@/types/journal';

interface EntryComposerProps {
  categories: CategoryItem[];
  timezone: string;
  userId?: string;
  draftKey?: string;
  initialEntry?: JournalEntryItem | null;
  defaultDate?: string;
  onSuccess: (entry: JournalEntryItem) => void;
  onCategoryCreated?: (category: CategoryItem) => void;
  onCancel?: () => void;
  compact?: boolean;
}

interface StoredDraftPayload {
  entryDate: string;
  entryTime: string;
  timeOfDay: TimeOfDay;
  categoryId: string;
  mood: EntryMood | null;
  locationLabel: string;
  highlight: string;
  title: string;
  subtitle: string;
  body: string;
  isFavorite: boolean;
  photos: PendingPhotoUpload[];
  savedAt: number;
}

const MAX_PHOTOS = 4;

export function EntryComposer({
  categories,
  timezone,
  userId,
  draftKey,
  initialEntry = null,
  defaultDate,
  onSuccess,
  onCategoryCreated,
  onCancel,
  compact = false,
}: EntryComposerProps) {
  const isEditing = Boolean(initialEntry);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const storageKey = userId && draftKey ? `jurnal_draft:${userId}:${draftKey}` : null;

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
  const [mood, setMood] = useState<EntryMood | null>(
    initialEntry?.mood ?? null
  );
  const [locationLabel, setLocationLabel] = useState<string>(
    initialEntry?.location_label ?? ''
  );
  const [highlight, setHighlight] = useState<string>(
    initialEntry?.highlight ?? ''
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

  const [showExtraDetails, setShowExtraDetails] = useState<boolean>(
    Boolean(initialEntry?.location_label || initialEntry?.highlight)
  );
  const [draftReady, setDraftReady] = useState(false);
  const [draftRestored, setDraftRestored] = useState(false);

  // Quick add category inline
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState('');
  const [newCategoryColor, setNewCategoryColor] = useState('#3B82F6');
  const [creatingCategory, setCreatingCategory] = useState(false);

  const [uploadingCount, setUploadingCount] = useState(0);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!initialEntry && defaultDate && !draftRestored) {
      setEntryDate(defaultDate);
    }
  }, [defaultDate, draftRestored, initialEntry]);

  // Restore saved local draft on mount
  useEffect(() => {
    if (!storageKey) {
      setDraftReady(true);
      return;
    }

    try {
      const raw = window.localStorage.getItem(storageKey);
      if (raw) {
        const parsed = JSON.parse(raw) as Partial<StoredDraftPayload>;
        const hasContent = Boolean(
          parsed.body?.trim() ||
            parsed.title?.trim() ||
            parsed.subtitle?.trim() ||
            parsed.locationLabel?.trim() ||
            parsed.highlight?.trim() ||
            parsed.mood ||
            (Array.isArray(parsed.photos) && parsed.photos.length > 0)
        );
        if (hasContent) {
          if (typeof parsed.entryDate === 'string' && parsed.entryDate) {
            setEntryDate(parsed.entryDate);
          }
          if (typeof parsed.entryTime === 'string') {
            setEntryTime(parsed.entryTime);
          }
          if (parsed.timeOfDay) {
            setTimeOfDay(parsed.timeOfDay);
          }
          if (typeof parsed.categoryId === 'string') {
            setCategoryId(parsed.categoryId);
          }
          if (parsed.mood !== undefined) {
            setMood(normalizeMoodValue(parsed.mood));
          }
          if (typeof parsed.locationLabel === 'string') {
            setLocationLabel(parsed.locationLabel);
          }
          if (typeof parsed.highlight === 'string') {
            setHighlight(parsed.highlight);
          }
          if (typeof parsed.title === 'string') {
            setTitle(parsed.title);
          }
          if (typeof parsed.subtitle === 'string') {
            setSubtitle(parsed.subtitle);
          }
          if (typeof parsed.body === 'string') {
            setBody(parsed.body);
          }
          if (typeof parsed.isFavorite === 'boolean') {
            setIsFavorite(parsed.isFavorite);
          }
          if (Array.isArray(parsed.photos)) {
            setPhotos(parsed.photos);
          }
          if (parsed.locationLabel?.trim() || parsed.highlight?.trim()) {
            setShowExtraDetails(true);
          }
          setDraftRestored(true);
        }
      }
    } catch {
      // Ignore malformed draft payload
    } finally {
      setDraftReady(true);
    }
  }, [storageKey]);

  // Debounced auto-save draft to localStorage
  useEffect(() => {
    if (!storageKey || !draftReady) return;

    const timer = window.setTimeout(() => {
      const hasContent = Boolean(
        body.trim() ||
          title.trim() ||
          subtitle.trim() ||
          locationLabel.trim() ||
          highlight.trim() ||
          mood ||
          photos.length > 0
      );

      try {
        if (!hasContent) {
          window.localStorage.removeItem(storageKey);
          return;
        }

        if (isEditing && initialEntry) {
          const unchanged =
            entryDate === initialEntry.entry_date &&
            entryTime === (initialEntry.entry_time ?? '') &&
            timeOfDay === initialEntry.time_of_day &&
            categoryId === (initialEntry.category_id ?? '') &&
            mood === (initialEntry.mood ?? null) &&
            locationLabel === (initialEntry.location_label ?? '') &&
            highlight === (initialEntry.highlight ?? '') &&
            title === (initialEntry.title ?? '') &&
            subtitle === (initialEntry.subtitle ?? '') &&
            body === initialEntry.body &&
            isFavorite === initialEntry.is_favorite;

          if (unchanged) {
            window.localStorage.removeItem(storageKey);
            return;
          }
        }

        const payload: StoredDraftPayload = {
          entryDate,
          entryTime,
          timeOfDay,
          categoryId,
          mood,
          locationLabel,
          highlight,
          title,
          subtitle,
          body,
          isFavorite,
          photos,
          savedAt: Date.now(),
        };
        window.localStorage.setItem(storageKey, JSON.stringify(payload));
      } catch {
        // Ignore storage quota errors
      }
    }, 350);

    return () => window.clearTimeout(timer);
  }, [
    body,
    categoryId,
    draftReady,
    entryDate,
    entryTime,
    highlight,
    initialEntry,
    isEditing,
    isFavorite,
    locationLabel,
    mood,
    photos,
    storageKey,
    subtitle,
    timeOfDay,
    title,
  ]);

  const clearStoredDraft = () => {
    if (!storageKey) return;
    try {
      window.localStorage.removeItem(storageKey);
    } catch {
      // Ignore
    }
  };

  const handleDiscardDraft = () => {
    clearStoredDraft();
    setDraftRestored(false);
    if (isEditing && initialEntry) {
      setEntryDate(initialEntry.entry_date);
      setEntryTime(initialEntry.entry_time ?? '');
      setTimeOfDay(initialEntry.time_of_day);
      setCategoryId(initialEntry.category_id ?? '');
      setMood(initialEntry.mood ?? null);
      setLocationLabel(initialEntry.location_label ?? '');
      setHighlight(initialEntry.highlight ?? '');
      setTitle(initialEntry.title ?? '');
      setSubtitle(initialEntry.subtitle ?? '');
      setBody(initialEntry.body);
      setIsFavorite(initialEntry.is_favorite);
      setPhotos(
        initialEntry.photos.map((p) => ({
          id: p.id,
          blob_url: p.blob_url,
          blob_pathname: p.blob_pathname,
          mime_type: p.mime_type as PendingPhotoUpload['mime_type'],
          file_size_bytes: p.file_size_bytes,
          sort_order: p.sort_order,
        }))
      );
      setShowExtraDetails(
        Boolean(initialEntry.location_label || initialEntry.highlight)
      );
      return;
    }

    const freshClock = getLocalDateAndTime(timezone);
    setEntryDate(defaultDate ?? freshClock.date);
    setEntryTime(freshClock.time);
    setTimeOfDay(freshClock.timeOfDay);
    setCategoryId('');
    setMood(null);
    setLocationLabel('');
    setHighlight('');
    setTitle('');
    setSubtitle('');
    setBody('');
    setIsFavorite(false);
    setPhotos([]);
    setShowExtraDetails(false);
  };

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
        const data = await res.json().catch(() => null);
        if (!res.ok) {
          throw new Error(data?.error || `Gagal mengunggah foto (status ${res.status}).`);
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
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.category) {
        throw new Error(data?.error || 'Gagal membuat kategori.');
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
    const trimmedBody = body.trim();
    if (!trimmedBody) {
      setError('Isi jurnal tidak boleh kosong.');
      return;
    }

    const effectiveDate = entryDate.trim() || getLocalDateAndTime(timezone).date;

    setSubmitting(true);
    setError(null);

    const payload = {
      category_id: categoryId.trim() || null,
      title: title.trim() || null,
      subtitle: subtitle.trim() || null,
      body: trimmedBody,
      entry_date: effectiveDate,
      entry_time: entryTime.trim() || null,
      time_of_day: timeOfDay,
      mood: normalizeMoodValue(mood),
      location_label: locationLabel.trim() || null,
      highlight: highlight.trim() || null,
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
      const data = await res.json().catch(() => null);
      if (!res.ok || !data?.entry) {
        throw new Error(
          data?.error || `Gagal menyimpan catatan jurnal (status ${res.status}).`
        );
      }

      clearStoredDraft();
      setDraftRestored(false);

      if (!isEditing) {
        const freshClock = getLocalDateAndTime(timezone);
        setTitle('');
        setSubtitle('');
        setBody('');
        setMood(null);
        setLocationLabel('');
        setHighlight('');
        setIsFavorite(false);
        setPhotos([]);
        setShowExtraDetails(false);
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
      {draftRestored && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-amber-200 bg-amber-50/70 px-3 py-2 text-xs text-amber-900 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-200">
          <span>Draf yang belum sempat tersimpan dipulihkan otomatis.</span>
          <button
            type="button"
            onClick={handleDiscardDraft}
            className="inline-flex items-center gap-1 font-medium text-amber-800 hover:underline dark:text-amber-300"
          >
            <RotateCcw className="h-3 w-3" />
            <span>Buang Draf</span>
          </button>
        </div>
      )}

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

      {/* Category + Quick Add + Favorite */}
      <div className="mb-3 flex flex-wrap items-center gap-2">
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

      {/* Optional Mood Row */}
      <div className="mb-4 flex flex-wrap items-center gap-1.5">
        <span className="mr-1 text-xs text-stone-500 dark:text-stone-400">
          Suasana:
        </span>
        {MOOD_ORDER.map((moodKey) => {
          const active = mood === moodKey;
          return (
            <button
              key={moodKey}
              type="button"
              onClick={() => setMood(active ? null : moodKey)}
              className={`rounded-md border px-2.5 py-1 text-xs font-medium whitespace-nowrap transition-colors ${
                active
                  ? 'border-[#1E3A5F] bg-[#1E3A5F]/10 text-[#1E3A5F] dark:border-amber-500 dark:bg-amber-500/15 dark:text-amber-300'
                  : 'border-stone-200 text-stone-600 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-400 dark:hover:bg-stone-800'
              }`}
            >
              {MOOD_META[moodKey].label}
            </button>
          );
        })}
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
      <div className="mb-3 space-y-2.5">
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

      {/* Optional Extra Context Details (Location & Highlight) */}
      <div className="mt-3">
        <button
          type="button"
          onClick={() => setShowExtraDetails((prev) => !prev)}
          className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-500 transition-colors hover:text-stone-800 dark:text-stone-400 dark:hover:text-stone-200"
        >
          {showExtraDetails ? (
            <ChevronUp className="h-3.5 w-3.5" />
          ) : (
            <ChevronDown className="h-3.5 w-3.5" />
          )}
          <span>Lokasi & sorotan momen (opsional)</span>
          {(locationLabel.trim() || highlight.trim()) && (
            <span className="text-[#1E3A5F] dark:text-amber-400">· Terisi</span>
          )}
        </button>

        {showExtraDetails && (
          <div className="mt-2.5 space-y-3 rounded-lg border border-stone-200 bg-[#FAF9F6] p-3.5 dark:border-stone-700 dark:bg-[#111315]">
            <div>
              <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
                <label
                  htmlFor="entry-location"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-700 dark:text-stone-300"
                >
                  <MapPin className="h-3.5 w-3.5 text-stone-400" />
                  <span>Lokasi singkat</span>
                </label>
                <div className="flex flex-wrap items-center gap-1">
                  {LOCATION_PRESETS.map((preset) => (
                    <button
                      key={preset}
                      type="button"
                      onClick={() =>
                        setLocationLabel(locationLabel === preset ? '' : preset)
                      }
                      className={`rounded px-2 py-0.5 text-[11px] font-medium transition-colors ${
                        locationLabel === preset
                          ? 'bg-stone-900 text-white dark:bg-stone-100 dark:text-stone-900'
                          : 'bg-white text-stone-600 hover:bg-stone-100 dark:bg-[#181B1F] dark:text-stone-400 dark:hover:bg-stone-800'
                      }`}
                    >
                      {preset}
                    </button>
                  ))}
                </div>
              </div>
              <input
                id="entry-location"
                type="text"
                value={locationLabel}
                onChange={(e) => setLocationLabel(e.target.value)}
                maxLength={80}
                placeholder="Mis. Rumah, Kafe Sudut, atau Stasiun Gambir"
                className="h-9 w-full rounded-md border border-stone-200 bg-white px-3 text-sm text-stone-800 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#181B1F] dark:text-stone-100"
              />
            </div>

            <div>
              <label
                htmlFor="entry-highlight"
                className="mb-1.5 inline-flex items-center gap-1.5 text-xs font-medium text-stone-700 dark:text-stone-300"
              >
                <Sparkles className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                <span>Satu kalimat sorotan / hal yang disyukuri</span>
              </label>
              <input
                id="entry-highlight"
                type="text"
                value={highlight}
                onChange={(e) => setHighlight(e.target.value)}
                maxLength={200}
                placeholder="Intisari paling berkesan dari momen ini (maks. 200 karakter)"
                className="h-9 w-full rounded-md border border-stone-200 bg-white px-3 text-sm text-stone-800 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#181B1F] dark:text-stone-100"
              />
            </div>
          </div>
        )}
      </div>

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

      {/* Footer actions */}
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
              onClick={() => {
                clearStoredDraft();
                onCancel();
              }}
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
