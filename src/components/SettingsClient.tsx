'use client';

import {
  AlertTriangle,
  Check,
  Copy,
  Download,
  FileJson,
  FileText,
  Info,
  KeyRound,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  ShieldCheck,
  Trash2,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { useTheme } from '@/components/ThemeProvider';
import { SESSION_TIMEOUT_OPTIONS } from '@/lib/journal-meta';
import { INDONESIAN_TIMEZONES, formatShortIndonesianDate } from '@/lib/time';
import type {
  CalendarIntegration,
  CategoryItem,
  PreferredTheme,
  SyncMode,
  UserProfile,
} from '@/types/journal';

interface SettingsClientProps {
  initialUser: UserProfile;
  initialCategories: CategoryItem[];
  initialCalendar: CalendarIntegration;
  appBaseUrl: string;
}

export function SettingsClient({
  initialUser,
  initialCategories,
  initialCalendar,
  appBaseUrl,
}: SettingsClientProps) {
  const router = useRouter();
  const { setTheme } = useTheme();

  // Profile & Preferences
  const [name, setName] = useState(initialUser.name);
  const [timezone, setTimezone] = useState(initialUser.timezone);
  const [preferredTheme, setPreferredTheme] = useState<PreferredTheme>(
    initialUser.preferred_theme
  );
  const [sessionTimeoutHours, setSessionTimeoutHours] = useState<number>(
    initialUser.session_timeout_hours || 4
  );
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileNotice, setProfileNotice] = useState<string | null>(null);
  const [profileError, setProfileError] = useState<string | null>(null);

  // Security & Recovery Code
  const [hasRecoveryCode, setHasRecoveryCode] = useState(
    initialUser.has_recovery_code
  );
  const [recoveryUpdatedAt, setRecoveryUpdatedAt] = useState<string | null>(
    initialUser.recovery_code_updated_at
  );
  const [currentPasswordForRecovery, setCurrentPasswordForRecovery] = useState('');
  const [generatingRecovery, setGeneratingRecovery] = useState(false);
  const [generatedRecoveryCode, setGeneratedRecoveryCode] = useState<string | null>(
    null
  );
  const [copiedRecovery, setCopiedRecovery] = useState(false);
  const [recoveryError, setRecoveryError] = useState<string | null>(null);

  // Categories
  const [categories, setCategories] = useState<CategoryItem[]>(initialCategories);
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState('#3B82F6');
  const [addingCat, setAddingCat] = useState(false);
  const [editingCatId, setEditingCatId] = useState<string | null>(null);
  const [editCatName, setEditCatName] = useState('');
  const [editCatColor, setEditCatColor] = useState('#3B82F6');
  const [catError, setCatError] = useState<string | null>(null);

  // Calendar integration
  const [isEnabled, setIsEnabled] = useState(initialCalendar.is_enabled);
  const [syncMode, setSyncMode] = useState<SyncMode>(initialCalendar.sync_mode);
  const [feedToken, setFeedToken] = useState(initialCalendar.feed_token ?? '');
  const [googleCalendarId, setGoogleCalendarId] = useState(
    initialCalendar.google_calendar_id ?? ''
  );
  const [savingCal, setSavingCal] = useState(false);
  const [regeneratingToken, setRegeneratingToken] = useState(false);
  const [copiedFeed, setCopiedFeed] = useState(false);
  const [calNotice, setCalNotice] = useState<string | null>(null);
  const [calError, setCalError] = useState<string | null>(null);

  const feedUrl = feedToken
    ? `${appBaseUrl.replace(/\/+$/, '')}/api/calendar/ics/${feedToken}`
    : '';

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingProfile(true);
    setProfileNotice(null);
    setProfileError(null);

    try {
      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          timezone,
          preferred_theme: preferredTheme,
          session_timeout_hours: Number(sessionTimeoutHours),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyimpan profil.');
      }
      setTheme(preferredTheme);
      setProfileNotice('Profil, preferensi tampilan, dan batas waktu sesi berhasil disimpan.');
      router.refresh();
    } catch (err) {
      setProfileError(
        err instanceof Error ? err.message : 'Gagal menyimpan profil.'
      );
    } finally {
      setSavingProfile(false);
    }
  };

  const handleRegenerateRecoveryCode = async (e: React.FormEvent) => {
    e.preventDefault();
    setRecoveryError(null);
    if (!currentPasswordForRecovery) {
      setRecoveryError('Masukkan password saat ini terlebih dahulu.');
      return;
    }

    setGeneratingRecovery(true);
    try {
      const res = await fetch('/api/auth/recovery-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          currentPassword: currentPasswordForRecovery,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || 'Gagal membuat kode pemulihan baru.');
      }

      setGeneratedRecoveryCode(data.recoveryCode);
      setHasRecoveryCode(true);
      setRecoveryUpdatedAt(data.recovery_code_updated_at ?? null);
      setCurrentPasswordForRecovery('');
      setCopiedRecovery(false);
    } catch (err) {
      setRecoveryError(
        err instanceof Error ? err.message : 'Gagal membuat kode pemulihan baru.'
      );
    } finally {
      setGeneratingRecovery(false);
    }
  };

  const handleCopyRecovery = async () => {
    if (!generatedRecoveryCode) return;
    await navigator.clipboard.writeText(generatedRecoveryCode);
    setCopiedRecovery(true);
    setTimeout(() => setCopiedRecovery(false), 2500);
  };

  const handleAddCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCatName.trim()) return;
    setAddingCat(true);
    setCatError(null);

    try {
      const res = await fetch('/api/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: newCatName.trim(),
          color_hex: newCatColor,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menambahkan kategori.');
      }
      setCategories((prev) => [...prev, data.category]);
      setNewCatName('');
    } catch (err) {
      setCatError(
        err instanceof Error ? err.message : 'Gagal menambahkan kategori.'
      );
    } finally {
      setAddingCat(false);
    }
  };

  const handleSaveCategoryEdit = async (id: string) => {
    if (!editCatName.trim()) return;
    setCatError(null);
    try {
      const res = await fetch(`/api/categories/${id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: editCatName.trim(),
          color_hex: editCatColor,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal memperbarui kategori.');
      }
      setCategories((prev) =>
        prev.map((c) => (c.id === id ? data.category : c))
      );
      setEditingCatId(null);
    } catch (err) {
      setCatError(
        err instanceof Error ? err.message : 'Gagal memperbarui kategori.'
      );
    }
  };

  const handleDeleteCategory = async (id: string) => {
    setCatError(null);
    try {
      const res = await fetch(`/api/categories/${id}`, {
        method: 'DELETE',
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menghapus kategori.');
      }
      setCategories((prev) => prev.filter((c) => c.id !== id));
    } catch (err) {
      setCatError(
        err instanceof Error ? err.message : 'Gagal menghapus kategori.'
      );
    }
  };

  const handleSaveCalendar = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingCal(true);
    setCalNotice(null);
    setCalError(null);

    const trimmedExternal = googleCalendarId.trim();
    if (trimmedExternal) {
      try {
        const parsed = new URL(trimmedExternal);
        if (parsed.protocol !== 'https:') {
          throw new Error('Tautan kalender eksternal wajib menggunakan HTTPS.');
        }
        const pathLower = parsed.pathname.toLowerCase();
        if (!pathLower.endsWith('.ics') && !pathLower.includes('/calendar/ical/')) {
          throw new Error(
            'Tautan harus berupa alamat iCal (.ics) yang valid dari Google Calendar.'
          );
        }
      } catch (err) {
        setCalError(
          err instanceof Error
            ? err.message
            : 'Format tautan kalender .ics tidak valid.'
        );
        setSavingCal(false);
        return;
      }
    }

    try {
      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          calendar: {
            is_enabled: isEnabled,
            sync_mode: syncMode,
            google_calendar_id: trimmedExternal || null,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal menyimpan pengaturan kalender.');
      }
      if (data.calendar?.feed_token) {
        setFeedToken(data.calendar.feed_token);
      }
      setCalNotice('Pengaturan sinkronisasi kalender berhasil disimpan.');
    } catch (err) {
      setCalError(
        err instanceof Error
          ? err.message
          : 'Gagal menyimpan pengaturan kalender.'
      );
    } finally {
      setSavingCal(false);
    }
  };

  const handleRegenerateToken = async () => {
    setRegeneratingToken(true);
    setCalNotice(null);
    setCalError(null);
    try {
      const res = await fetch('/api/settings', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          calendar: {
            regenerate_token: true,
          },
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Gagal membuat ulang tautan.');
      }
      if (data.calendar?.feed_token) {
        setFeedToken(data.calendar.feed_token);
      }
      setCalNotice(
        'Tautan langganan .ics baru telah dibuat. Tautan lama tidak lagi berlaku.'
      );
    } catch (err) {
      setCalError(
        err instanceof Error ? err.message : 'Gagal membuat ulang tautan.'
      );
    } finally {
      setRegeneratingToken(false);
    }
  };

  const handleCopyFeedUrl = async () => {
    if (!feedUrl) return;
    await navigator.clipboard.writeText(feedUrl);
    setCopiedFeed(true);
    setTimeout(() => setCopiedFeed(false), 2000);
  };

  return (
    <AppShell
      user={{
        ...initialUser,
        name,
        timezone,
        preferred_theme: preferredTheme,
        session_timeout_hours: sessionTimeoutHours,
      }}
      categories={categories}
      onCategoryCreated={(cat) => setCategories((prev) => [...prev, cat])}
    >
      <div className="space-y-8">
        <header className="border-b border-stone-200 pb-5 dark:border-stone-800">
          <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
            Akun, Keamanan & Arsip
          </p>
          <h1 className="mt-1 font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-stone-900 dark:text-stone-100">
            Pengaturan
          </h1>
        </header>

        {/* Section 1: Profil, Preferensi Tampilan & Batas Waktu Sesi */}
        <section className="rounded-xl border border-stone-200 bg-white p-5 sm:p-6 dark:border-stone-800 dark:bg-[#181B1F]">
          <h2 className="font-serif text-lg font-semibold text-stone-900 dark:text-stone-100">
            Profil, Tampilan & Sesi Otomatis
          </h2>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Atur nama panggilan, zona waktu lokal, tema antarmuka, dan batas waktu keluar otomatis saat tidak aktif.
          </p>

          <form onSubmit={handleSaveProfile} className="mt-5 space-y-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label
                  htmlFor="setting-name"
                  className="mb-1.5 block text-xs font-medium text-stone-700 dark:text-stone-300"
                >
                  Nama Lengkap / Panggilan
                </label>
                <input
                  id="setting-name"
                  type="text"
                  required
                  minLength={2}
                  maxLength={100}
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="h-10 w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 text-sm text-stone-900 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#111315] dark:text-stone-100"
                />
              </div>

              <div>
                <label
                  htmlFor="setting-timezone"
                  className="mb-1.5 block text-xs font-medium text-stone-700 dark:text-stone-300"
                >
                  Zona Waktu
                </label>
                <select
                  id="setting-timezone"
                  value={timezone}
                  onChange={(e) => setTimezone(e.target.value)}
                  className="h-10 w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 text-sm text-stone-900 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#111315] dark:text-stone-100"
                >
                  {INDONESIAN_TIMEZONES.map((tz) => (
                    <option key={tz.value} value={tz.value}>
                      {tz.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <span className="mb-1.5 block text-xs font-medium text-stone-700 dark:text-stone-300">
                  Tema Aplikasi
                </span>
                <div className="inline-flex items-center gap-1 rounded-lg bg-stone-100 p-1 dark:bg-[#111315]">
                  {(
                    [
                      { value: 'light', label: 'Terang' },
                      { value: 'dark', label: 'Gelap' },
                      { value: 'system', label: 'Sistem' },
                    ] as const
                  ).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => {
                        setPreferredTheme(opt.value);
                        setTheme(opt.value);
                      }}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
                        preferredTheme === opt.value
                          ? 'bg-white text-stone-900 shadow-xs dark:bg-[#23272E] dark:text-stone-100'
                          : 'text-stone-600 hover:text-stone-900 dark:text-stone-400 dark:hover:text-stone-200'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="setting-session-timeout"
                  className="mb-1.5 block text-xs font-medium text-stone-700 dark:text-stone-300"
                >
                  Keluar Otomatis Setelah Tidak Aktif
                </label>
                <select
                  id="setting-session-timeout"
                  value={sessionTimeoutHours}
                  onChange={(e) => setSessionTimeoutHours(Number(e.target.value))}
                  className="h-10 w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 text-sm text-stone-900 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#111315] dark:text-stone-100"
                >
                  {SESSION_TIMEOUT_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
                <p className="mt-1 text-[11px] text-stone-500 dark:text-stone-400">
                  Draf yang sedang ditulis tetap tersimpan aman di browser jika sesi berakhir.
                </p>
              </div>
            </div>

            {profileError && (
              <p className="text-xs font-medium text-rose-600 dark:text-rose-400">
                {profileError}
              </p>
            )}
            {profileNotice && (
              <p className="text-xs font-medium text-emerald-700 dark:text-emerald-400">
                {profileNotice}
              </p>
            )}

            <button
              type="submit"
              disabled={savingProfile}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#1E3A5F] px-5 text-sm font-medium text-white transition-colors hover:bg-[#162C49] disabled:opacity-50 dark:bg-amber-600 dark:hover:bg-amber-500"
            >
              {savingProfile && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Simpan Profil</span>
            </button>
          </form>
        </section>

        {/* Section 2: Keamanan & Kode Unik Pemulihan Akun */}
        <section className="rounded-xl border border-stone-200 bg-white p-5 sm:p-6 dark:border-stone-800 dark:bg-[#181B1F]">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 className="font-serif text-lg font-semibold text-stone-900 dark:text-stone-100">
                Keamanan & Kode Pemulihan Akun
              </h2>
              <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
                Kode unik permanen digunakan untuk memulihkan password akun tanpa email eksternal.
              </p>
            </div>
            <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          </div>

          <div className="mt-4 rounded-lg border border-stone-200 bg-[#FAF9F6] p-3.5 text-xs text-stone-700 dark:border-stone-700 dark:bg-[#111315] dark:text-stone-300">
            <p className="font-medium text-stone-900 dark:text-stone-100">
              Status:{' '}
              {hasRecoveryCode
                ? 'Kode unik pemulihan aktif'
                : 'Belum ada kode pemulihan — segera buat di bawah ini'}
            </p>
            {recoveryUpdatedAt && (
              <p className="mt-1 text-stone-500 dark:text-stone-400">
                Terakhir diperbarui: {formatShortIndonesianDate(recoveryUpdatedAt.slice(0, 10))}
              </p>
            )}
            {initialUser.password_recovered_at && (
              <p className="mt-1 text-stone-500 dark:text-stone-400">
                Pemulihan password terakhir:{' '}
                {formatShortIndonesianDate(initialUser.password_recovered_at.slice(0, 10))}
              </p>
            )}
          </div>

          {generatedRecoveryCode && (
            <div className="mt-4 rounded-xl border border-amber-200 bg-amber-50/75 p-4 dark:border-amber-900/50 dark:bg-amber-950/25">
              <div className="flex items-start gap-2 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
                <span>
                  Catat kode pemulihan baru ini sekarang. Kode lama sudah tidak berlaku dan kode ini hanya ditampilkan satu kali.
                </span>
              </div>
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-stone-200 bg-white px-3.5 py-2.5 dark:border-stone-700 dark:bg-[#111315]">
                <code className="font-mono text-sm sm:text-base font-bold tracking-wider text-stone-900 dark:text-stone-100 select-all">
                  {generatedRecoveryCode}
                </code>
                <button
                  type="button"
                  onClick={handleCopyRecovery}
                  className="inline-flex h-8 items-center gap-1.5 rounded-md border border-stone-200 px-3 text-xs font-medium text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
                >
                  {copiedRecovery ? (
                    <Check className="h-3.5 w-3.5 text-emerald-600" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>{copiedRecovery ? 'Tersalin' : 'Salin'}</span>
                </button>
              </div>
            </div>
          )}

          <form
            onSubmit={handleRegenerateRecoveryCode}
            className="mt-4 flex flex-wrap items-end gap-3"
          >
            <div className="flex-1 min-w-[220px]">
              <label
                htmlFor="confirm-pw-recovery"
                className="mb-1.5 block text-xs font-medium text-stone-700 dark:text-stone-300"
              >
                Konfirmasi Password Saat Ini untuk Membuat Kode Baru
              </label>
              <input
                id="confirm-pw-recovery"
                type="password"
                autoComplete="current-password"
                value={currentPasswordForRecovery}
                onChange={(e) => setCurrentPasswordForRecovery(e.target.value)}
                placeholder="Masukkan password akun Anda"
                className="h-10 w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 text-sm text-stone-900 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#111315] dark:text-stone-100"
              />
            </div>
            <button
              type="submit"
              disabled={generatingRecovery || !currentPasswordForRecovery}
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-stone-200 bg-white px-4 text-xs font-medium text-stone-800 transition-colors hover:bg-stone-50 disabled:opacity-50 dark:border-stone-700 dark:bg-[#111315] dark:text-stone-200 dark:hover:bg-stone-800"
            >
              {generatingRecovery ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <KeyRound className="h-4 w-4" />
              )}
              <span>Buat Kode Pemulihan Baru</span>
            </button>
          </form>

          {recoveryError && (
            <p className="mt-2.5 text-xs font-medium text-rose-600 dark:text-rose-400">
              {recoveryError}
            </p>
          )}
        </section>

        {/* Section 3: Ekspor Arsip Pribadi Lengkap */}
        <section className="rounded-xl border border-stone-200 bg-white p-5 sm:p-6 dark:border-stone-800 dark:bg-[#181B1F]">
          <h2 className="font-serif text-lg font-semibold text-stone-900 dark:text-stone-100">
            Ekspor Arsip Pribadi Lengkap
          </h2>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Unduh seluruh catatan jurnal Anda beserta tanggal, suasana, lokasi, sorotan momen, dan tautan foto sebagai cadangan pribadi offline.
          </p>

          <div className="mt-4 flex flex-wrap gap-3">
            <a
              href="/api/export?format=json"
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-stone-200 bg-[#FAF9F6] px-4 text-xs font-medium text-stone-800 transition-colors hover:bg-stone-100 dark:border-stone-700 dark:bg-[#111315] dark:text-stone-200 dark:hover:bg-stone-800"
            >
              <FileJson className="h-4 w-4 text-[#1E3A5F] dark:text-amber-400" />
              <span>Unduh Arsip JSON</span>
            </a>

            <a
              href="/api/export?format=markdown"
              className="inline-flex h-10 items-center gap-2 rounded-lg border border-stone-200 bg-[#FAF9F6] px-4 text-xs font-medium text-stone-800 transition-colors hover:bg-stone-100 dark:border-stone-700 dark:bg-[#111315] dark:text-stone-200 dark:hover:bg-stone-800"
            >
              <FileText className="h-4 w-4 text-[#1E3A5F] dark:text-amber-400" />
              <span>Unduh Arsip Markdown (.md)</span>
            </a>
          </div>
        </section>

        {/* Section 4: Manajemen Kategori */}
        <section className="rounded-xl border border-stone-200 bg-white p-5 sm:p-6 dark:border-stone-800 dark:bg-[#181B1F]">
          <h2 className="font-serif text-lg font-semibold text-stone-900 dark:text-stone-100">
            Manajemen Kategori
          </h2>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Kelola label kategori untuk mengelompokkan catatan jurnal Anda.
          </p>

          <form onSubmit={handleAddCategory} className="mt-4 flex flex-wrap gap-2">
            <input
              type="text"
              value={newCatName}
              onChange={(e) => setNewCatName(e.target.value)}
              placeholder="Tambah kategori baru..."
              maxLength={50}
              className="h-10 flex-1 min-w-[180px] rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 text-sm text-stone-900 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#111315] dark:text-stone-100"
            />
            <input
              type="color"
              value={newCatColor}
              onChange={(e) => setNewCatColor(e.target.value)}
              aria-label="Warna kategori baru"
              className="h-10 w-12 cursor-pointer rounded-lg border border-stone-200 bg-[#FAF9F6] p-1 dark:border-stone-700 dark:bg-[#111315]"
            />
            <button
              type="submit"
              disabled={addingCat || !newCatName.trim()}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-stone-900 px-4 text-xs font-medium text-white hover:bg-stone-800 disabled:opacity-50 dark:bg-stone-100 dark:text-stone-900 dark:hover:bg-stone-200"
            >
              <Plus className="h-4 w-4" />
              <span>Tambah</span>
            </button>
          </form>

          {catError && (
            <p className="mt-2.5 text-xs font-medium text-rose-600 dark:text-rose-400">
              {catError}
            </p>
          )}

          <ul className="mt-4 divide-y divide-stone-200 border-t border-stone-200 dark:divide-stone-800 dark:border-stone-800">
            {categories.map((cat) => (
              <li
                key={cat.id}
                className="flex flex-wrap items-center justify-between gap-3 py-3"
              >
                {editingCatId === cat.id ? (
                  <div className="flex flex-1 flex-wrap items-center gap-2">
                    <input
                      type="text"
                      value={editCatName}
                      onChange={(e) => setEditCatName(e.target.value)}
                      maxLength={50}
                      className="h-9 flex-1 min-w-[140px] rounded-md border border-stone-300 bg-[#FAF9F6] px-2.5 text-sm dark:border-stone-700 dark:bg-[#111315]"
                    />
                    <input
                      type="color"
                      value={editCatColor}
                      onChange={(e) => setEditCatColor(e.target.value)}
                      className="h-9 w-10 cursor-pointer rounded-md border border-stone-300 p-0.5 dark:border-stone-700"
                    />
                    <button
                      type="button"
                      onClick={() => handleSaveCategoryEdit(cat.id)}
                      className="h-9 rounded-md bg-[#1E3A5F] px-3 text-xs font-medium text-white dark:bg-amber-600"
                    >
                      Simpan
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingCatId(null)}
                      className="h-9 rounded-md border border-stone-200 px-3 text-xs font-medium text-stone-600 dark:border-stone-700 dark:text-stone-300"
                    >
                      Batal
                    </button>
                  </div>
                ) : (
                  <>
                    <div className="flex items-center gap-2.5">
                      <span
                        className="h-3 w-3 rounded-full shrink-0"
                        style={{ backgroundColor: cat.color_hex || '#64748B' }}
                        aria-hidden="true"
                      />
                      <span className="text-sm font-medium text-stone-800 dark:text-stone-200">
                        {cat.name}
                      </span>
                      {cat.is_default && (
                        <span className="text-xs text-stone-400 dark:text-stone-500">
                          · Bawaan
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCatId(cat.id);
                          setEditCatName(cat.name);
                          setEditCatColor(cat.color_hex || '#64748B');
                        }}
                        aria-label={`Ubah kategori ${cat.name}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-stone-400 hover:bg-stone-100 hover:text-stone-700 dark:hover:bg-stone-800 dark:hover:text-stone-200"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteCategory(cat.id)}
                        aria-label={`Hapus kategori ${cat.name}`}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-stone-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </>
                )}
              </li>
            ))}
          </ul>
        </section>

        {/* Section 5: Sinkronisasi & Ekspor Kalender (.ics / Google Calendar) */}
        <section className="rounded-xl border border-stone-200 bg-white p-5 sm:p-6 dark:border-stone-800 dark:bg-[#181B1F]">
          <h2 className="font-serif text-lg font-semibold text-stone-900 dark:text-stone-100">
            Sinkronisasi & Ekspor Kalender (.ics / Google Calendar)
          </h2>
          <p className="mt-1 text-sm text-stone-500 dark:text-stone-400">
            Hubungkan catatan jurnal dengan Google Calendar tanpa autentikasi pihak ketiga yang rumit.
          </p>

          <form onSubmit={handleSaveCalendar} className="mt-6 space-y-8">
            {/* Sub-section A: Ekspor & Langganan */}
            <div className="space-y-4">
              <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                A. Ekspor & Langganan Kalender Jurnal ke Google Calendar (.ics)
              </h3>

              <label className="flex cursor-pointer items-center justify-between gap-4 rounded-lg border border-stone-200 bg-[#FAF9F6] p-3.5 dark:border-stone-700 dark:bg-[#111315]">
                <div>
                  <span className="block text-sm font-medium text-stone-900 dark:text-stone-100">
                    Aktifkan Feed Kalender .ics
                  </span>
                  <span className="block text-xs text-stone-500 dark:text-stone-400">
                    Izinkan Google Calendar membaca feed jurnal melalui tautan rahasia pribadi Anda.
                  </span>
                </div>
                <input
                  type="checkbox"
                  checked={isEnabled}
                  onChange={(e) => setIsEnabled(e.target.checked)}
                  className="h-5 w-5 accent-[#1E3A5F] dark:accent-amber-600"
                />
              </label>

              <div>
                <span className="mb-2 block text-xs font-medium text-stone-700 dark:text-stone-300">
                  Mode Sinkronisasi Agenda
                </span>
                <div className="grid gap-2.5 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setSyncMode('every_entry')}
                    className={`rounded-lg border p-3 text-left transition-colors ${
                      syncMode === 'every_entry'
                        ? 'border-[#1E3A5F] bg-[#1E3A5F]/5 dark:border-amber-500 dark:bg-amber-500/10'
                        : 'border-stone-200 hover:bg-stone-50 dark:border-stone-700 dark:hover:bg-[#20242A]'
                    }`}
                  >
                    <span className="block text-sm font-medium text-stone-900 dark:text-stone-100">
                      Setiap Entri Jurnal
                    </span>
                    <span className="mt-0.5 block text-xs text-stone-500 dark:text-stone-400">
                      Setiap catatan jurnal muncul sebagai agenda tersendiri sesuai waktunya.
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => setSyncMode('daily_summary')}
                    className={`rounded-lg border p-3 text-left transition-colors ${
                      syncMode === 'daily_summary'
                        ? 'border-[#1E3A5F] bg-[#1E3A5F]/5 dark:border-amber-500 dark:bg-amber-500/10'
                        : 'border-stone-200 hover:bg-stone-50 dark:border-stone-700 dark:hover:bg-[#20242A]'
                    }`}
                  >
                    <span className="block text-sm font-medium text-stone-900 dark:text-stone-100">
                      Ringkasan Harian
                    </span>
                    <span className="mt-0.5 block text-xs text-stone-500 dark:text-stone-400">
                      Semua catatan di satu hari digabung menjadi satu ringkasan harian per tanggal.
                    </span>
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <label
                  htmlFor="ics-feed-url"
                  className="block text-xs font-medium text-stone-700 dark:text-stone-300"
                >
                  Tautan Langganan .ics Pribadi
                </label>
                <div className="flex flex-wrap gap-2">
                  <input
                    id="ics-feed-url"
                    type="text"
                    readOnly
                    value={feedUrl}
                    className="h-10 flex-1 min-w-[220px] rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 text-xs font-mono text-stone-700 dark:border-stone-700 dark:bg-[#111315] dark:text-stone-300"
                  />
                  <button
                    type="button"
                    onClick={handleCopyFeedUrl}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-stone-200 px-3.5 text-xs font-medium text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
                  >
                    {copiedFeed ? (
                      <Check className="h-3.5 w-3.5 text-emerald-600" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                    <span>{copiedFeed ? 'Tersalin' : 'Salin'}</span>
                  </button>
                  <button
                    type="button"
                    disabled={regeneratingToken}
                    onClick={handleRegenerateToken}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-stone-200 px-3.5 text-xs font-medium text-stone-700 hover:bg-stone-50 disabled:opacity-50 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
                  >
                    <RefreshCw
                      className={`h-3.5 w-3.5 ${regeneratingToken ? 'animate-spin' : ''}`}
                    />
                    <span>Regenerate Link</span>
                  </button>
                  <a
                    href="/api/calendar/export.ics"
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-stone-200 px-3.5 text-xs font-medium text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Download File .ics</span>
                  </a>
                </div>
              </div>

              {/* Mandatory Info Box A */}
              <div className="rounded-lg border border-stone-200 bg-[#FAF9F6] p-4 text-xs leading-relaxed text-stone-700 dark:border-stone-700 dark:bg-[#111315] dark:text-stone-300">
                <div className="mb-2 flex items-center gap-1.5 font-semibold text-stone-900 dark:text-stone-100">
                  <Info className="h-4 w-4 text-[#1E3A5F] dark:text-amber-400" />
                  <span>Cara Menghubungkan Tautan .ics ini ke Google Calendar</span>
                </div>
                <ol className="list-decimal space-y-1 pl-4">
                  <li>
                    Pastikan opsi <strong>Aktifkan Feed Kalender .ics</strong> di atas dalam keadaan aktif dan telah disimpan, lalu salin <strong>Tautan Langganan .ics</strong>.
                  </li>
                  <li>
                    Buka <strong>Google Calendar</strong> di browser desktop (<code>calendar.google.com</code>).
                  </li>
                  <li>
                    Di panel kiri bagian <strong>&ldquo;Kalender lain&rdquo; (Other calendars)</strong>, klik ikon <strong>+</strong> lalu pilih <strong>&ldquo;Dari URL&rdquo; (From URL)</strong>.
                  </li>
                  <li>
                    Tempel (paste) tautan <code>.ics</code> tersebut lalu klik <strong>&ldquo;Tambahkan kalender&rdquo; (Add calendar)</strong> — catatan jurnalmu akan muncul otomatis di Google Calendar.
                  </li>
                </ol>
              </div>
            </div>

            {/* Sub-section B: Impor / Tautan Balik Kalender Eksternal */}
            <div className="space-y-3 border-t border-stone-200 pt-6 dark:border-stone-800">
              <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                B. Impor / Tautan Balik Kalender Eksternal (.ics Google Calendar ke Web Jurnal)
              </h3>

              <div>
                <label
                  htmlFor="external-ics-url"
                  className="mb-1.5 block text-xs font-medium text-stone-700 dark:text-stone-300"
                >
                  Alamat Rahasia iCal (.ics) Google Calendar
                </label>
                <input
                  id="external-ics-url"
                  type="url"
                  value={googleCalendarId}
                  onChange={(e) => setGoogleCalendarId(e.target.value)}
                  placeholder="https://calendar.google.com/calendar/ical/.../basic.ics"
                  maxLength={255}
                  className="h-10 w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3 text-xs font-mono text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#111315] dark:text-stone-100"
                />
              </div>

              {/* Mandatory Info Box B */}
              <div className="rounded-lg border border-stone-200 bg-[#FAF9F6] p-4 text-xs leading-relaxed text-stone-700 dark:border-stone-700 dark:bg-[#111315] dark:text-stone-300">
                <div className="mb-2 flex items-center gap-1.5 font-semibold text-stone-900 dark:text-stone-100">
                  <Info className="h-4 w-4 text-[#1E3A5F] dark:text-amber-400" />
                  <span>Cara Mendapatkan Tautan .ics dari Google Calendar Anda</span>
                </div>
                <ol className="list-decimal space-y-1 pl-4">
                  <li>
                    Buka <strong>Google Calendar</strong> (<code>calendar.google.com</code>) di desktop.
                  </li>
                  <li>
                    Arahkan kursor ke nama kalender Anda di sidebar kiri, klik ikon <strong>titik tiga (⋮)</strong> → pilih <strong>&ldquo;Setelan dan berbagi&rdquo; (Settings and sharing)</strong>.
                  </li>
                  <li>
                    Gulir ke bawah hingga bagian <strong>&ldquo;Integrasikan kalender&rdquo; (Integrate calendar)</strong>.
                  </li>
                  <li>
                    Salin tautan pada kolom <strong>&ldquo;Alamat rahasia dalam format iCal&rdquo; (Secret address in iCal format)</strong> yang berakhiran <code>.ics</code>, lalu tempel di kolom input ini.
                  </li>
                </ol>
              </div>
            </div>

            {calError && (
              <p className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300">
                {calError}
              </p>
            )}
            {calNotice && (
              <p className="rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-300">
                {calNotice}
              </p>
            )}

            <button
              type="submit"
              disabled={savingCal}
              className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#1E3A5F] px-5 text-sm font-medium text-white transition-colors hover:bg-[#162C49] disabled:opacity-50 dark:bg-amber-600 dark:hover:bg-amber-500"
            >
              {savingCal && <Loader2 className="h-4 w-4 animate-spin" />}
              <span>Simpan Pengaturan Kalender</span>
            </button>
          </form>
        </section>
      </div>
    </AppShell>
  );
}
