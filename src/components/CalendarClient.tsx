'use client';

import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Clock,
  Download,
  ExternalLink,
  MapPin,
  Plus,
} from 'lucide-react';
import Link from 'next/link';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { AppShell } from '@/components/AppShell';
import { EntryCard } from '@/components/EntryCard';
import { EntryComposer } from '@/components/EntryComposer';
import {
  formatIndonesianDate,
  formatMonthYearIndonesian,
} from '@/lib/time';
import type {
  CategoryItem,
  ExternalCalendarEvent,
  JournalEntryItem,
  UserProfile,
} from '@/types/journal';

interface CalendarClientProps {
  user: UserProfile;
  initialCategories: CategoryItem[];
  initialMonth: string; // YYYY-MM
  initialToday: string; // YYYY-MM-DD
  initialEntries: JournalEntryItem[];
}

const WEEKDAYS_ID = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

function buildMonthGrid(year: number, monthIndex0: number): (string | null)[] {
  const firstDay = new Date(Date.UTC(year, monthIndex0, 1));
  const daysInMonth = new Date(Date.UTC(year, monthIndex0 + 1, 0)).getUTCDate();
  const startOffset = (firstDay.getUTCDay() + 6) % 7;

  const cells: (string | null)[] = [];
  for (let i = 0; i < startOffset; i += 1) {
    cells.push(null);
  }
  for (let d = 1; d <= daysInMonth; d += 1) {
    const mm = String(monthIndex0 + 1).padStart(2, '0');
    const dd = String(d).padStart(2, '0');
    cells.push(`${year}-${mm}-${dd}`);
  }
  while (cells.length % 7 !== 0) {
    cells.push(null);
  }
  return cells;
}

export function CalendarClient({
  user,
  initialCategories,
  initialMonth,
  initialToday,
  initialEntries,
}: CalendarClientProps) {
  const [categories, setCategories] = useState<CategoryItem[]>(initialCategories);
  const [currentMonth, setCurrentMonth] = useState<string>(initialMonth);
  const [selectedDate, setSelectedDate] = useState<string>(initialToday);
  const [monthEntries, setMonthEntries] =
    useState<JournalEntryItem[]>(initialEntries);
  const [loadingMonth, setLoadingMonth] = useState(false);

  const [externalEvents, setExternalEvents] = useState<ExternalCalendarEvent[]>([]);
  const [externalConfigured, setExternalConfigured] = useState(false);
  const [externalLoading, setExternalLoading] = useState(true);
  const [externalError, setExternalError] = useState<string | null>(null);

  const [showComposerForDate, setShowComposerForDate] = useState(false);

  const [yearNum, monthNum] = currentMonth.split('-').map(Number);
  const monthIndex0 = monthNum - 1;

  const calendarCells = useMemo(
    () => buildMonthGrid(yearNum, monthIndex0),
    [yearNum, monthIndex0]
  );

  const entriesByDate = useMemo(() => {
    const map = new Map<string, JournalEntryItem[]>();
    for (const entry of monthEntries) {
      const list = map.get(entry.entry_date) ?? [];
      list.push(entry);
      map.set(entry.entry_date, list);
    }
    return map;
  }, [monthEntries]);

  const externalByDate = useMemo(() => {
    const map = new Map<string, ExternalCalendarEvent[]>();
    for (const ev of externalEvents) {
      const list = map.get(ev.date) ?? [];
      list.push(ev);
      map.set(ev.date, list);
    }
    return map;
  }, [externalEvents]);

  const loadMonthEntries = useCallback(async (monthStr: string) => {
    setLoadingMonth(true);
    try {
      const res = await fetch(
        `/api/entries?month=${monthStr}&limit=200&sort=daily_asc`
      );
      const data = await res.json();
      if (res.ok) {
        setMonthEntries(data.entries);
      }
    } finally {
      setLoadingMonth(false);
    }
  }, []);

  useEffect(() => {
    setExternalLoading(true);
    fetch('/api/calendar/external')
      .then((res) => res.json())
      .then((data) => {
        setExternalConfigured(Boolean(data.configured));
        if (Array.isArray(data.events)) {
          setExternalEvents(data.events);
        }
        if (data.error) {
          setExternalError(data.error);
        }
      })
      .catch(() => {})
      .finally(() => {
        setExternalLoading(false);
      });
  }, []);

  const navigateMonth = (delta: number) => {
    const nextDate = new Date(Date.UTC(yearNum, monthIndex0 + delta, 1));
    const nextMonthStr = `${nextDate.getUTCFullYear()}-${String(
      nextDate.getUTCMonth() + 1
    ).padStart(2, '0')}`;
    setCurrentMonth(nextMonthStr);
    setSelectedDate(`${nextMonthStr}-01`);
    loadMonthEntries(nextMonthStr);
  };

  const jumpToToday = () => {
    const todayMonth = initialToday.slice(0, 7);
    setCurrentMonth(todayMonth);
    setSelectedDate(initialToday);
    loadMonthEntries(todayMonth);
  };

  const selectedDayEntries = entriesByDate.get(selectedDate) ?? [];
  const selectedDayExternal = externalByDate.get(selectedDate) ?? [];

  return (
    <AppShell
      user={user}
      categories={categories}
      onQuickEntryCreated={(created) => {
        if (created.entry_date.startsWith(currentMonth)) {
          setMonthEntries((prev) => [...prev, created]);
        }
      }}
      onCategoryCreated={(cat) => setCategories((prev) => [...prev, cat])}
    >
      <div className="space-y-6">
        <header className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-200 pb-5 dark:border-stone-800">
          <div>
            <p className="text-xs font-medium text-stone-500 dark:text-stone-400">
              Arsip Bulanan & Agenda
            </p>
            <h1 className="mt-1 font-serif text-2xl sm:text-3xl font-semibold tracking-tight text-stone-900 dark:text-stone-100">
              Kalender Jurnal
            </h1>
          </div>

          <a
            href={`/api/calendar/export.ics?month=${currentMonth}`}
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-stone-200 bg-white px-4 text-xs font-medium text-stone-700 whitespace-nowrap shrink-0 transition-colors hover:bg-stone-50 dark:border-stone-700 dark:bg-[#181B1F] dark:text-stone-200 dark:hover:bg-stone-800"
          >
            <Download className="h-4 w-4" />
            <span>Ekspor Bulan Ini (.ics)</span>
          </a>
        </header>

        {/* Monthly Grid Card */}
        <section className="rounded-xl border border-stone-200 bg-white p-4 sm:p-6 dark:border-stone-800 dark:bg-[#181B1F]">
          <div className="mb-5 flex items-center justify-between gap-3">
            <h2 className="font-serif text-lg sm:text-xl font-semibold capitalize text-stone-900 dark:text-stone-100">
              {formatMonthYearIndonesian(yearNum, monthIndex0)}
            </h2>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={jumpToToday}
                className="h-9 rounded-lg border border-stone-200 px-3 text-xs font-medium text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
              >
                Hari Ini
              </button>
              <button
                type="button"
                onClick={() => navigateMonth(-1)}
                aria-label="Bulan sebelumnya"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-stone-200 text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <button
                type="button"
                onClick={() => navigateMonth(1)}
                aria-label="Bulan berikutnya"
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-stone-200 text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          <div className="grid grid-cols-7 gap-1 text-center text-xs font-medium text-stone-400 dark:text-stone-500">
            {WEEKDAYS_ID.map((day) => (
              <div key={day} className="py-2">
                {day}
              </div>
            ))}
          </div>

          <div
            className={`mt-1 grid grid-cols-7 gap-1.5 transition-opacity ${
              loadingMonth ? 'opacity-60' : 'opacity-100'
            }`}
          >
            {calendarCells.map((dateStr, idx) => {
              if (!dateStr) {
                return <div key={`empty-${idx}`} className="h-14 sm:h-16" />;
              }

              const dayNumber = Number(dateStr.slice(8, 10));
              const dayEntries = entriesByDate.get(dateStr) ?? [];
              const dayExternal = externalByDate.get(dateStr) ?? [];
              const isSelected = dateStr === selectedDate;
              const isToday = dateStr === initialToday;

              return (
                <button
                  key={dateStr}
                  type="button"
                  onClick={() => {
                    setSelectedDate(dateStr);
                    setShowComposerForDate(false);
                  }}
                  className={`relative flex h-14 sm:h-16 flex-col items-center justify-between rounded-lg border p-1.5 sm:p-2 text-left transition-colors ${
                    isSelected
                      ? 'border-[#1E3A5F] bg-[#1E3A5F]/5 text-stone-900 dark:border-amber-500 dark:bg-amber-500/10 dark:text-stone-100'
                      : isToday
                        ? 'border-amber-300 bg-amber-50/60 text-stone-900 dark:border-amber-800 dark:bg-amber-950/20 dark:text-stone-100'
                        : 'border-transparent hover:border-stone-200 hover:bg-stone-50 dark:hover:border-stone-700 dark:hover:bg-[#20242A]'
                  }`}
                >
                  <span
                    className={`text-xs sm:text-sm font-mono tabular-nums ${
                      isToday
                        ? 'font-bold text-amber-700 dark:text-amber-400'
                        : 'font-medium'
                    }`}
                  >
                    {dayNumber}
                  </span>

                  <div className="flex items-center gap-1">
                    {dayEntries.length > 0 && (
                      <span className="inline-flex items-center gap-1 text-[10px] font-mono tabular-nums text-[#1E3A5F] dark:text-amber-400">
                        <span
                          className="h-1.5 w-1.5 rounded-full bg-[#1E3A5F] dark:bg-amber-400"
                          aria-hidden="true"
                        />
                        <span>{dayEntries.length}</span>
                      </span>
                    )}
                    {dayExternal.length > 0 && (
                      <span
                        className="h-1.5 w-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400"
                        title={`${dayExternal.length} agenda Google Calendar`}
                      />
                    )}
                  </div>
                </button>
              );
            })}
          </div>
        </section>

        {/* Selected Date Detail */}
        <section className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-serif text-xl font-semibold text-stone-900 dark:text-stone-100">
                {formatIndonesianDate(selectedDate)}
              </h2>
              <p className="text-xs text-stone-500 dark:text-stone-400 tabular-nums">
                {selectedDayEntries.length} catatan jurnal
                {externalConfigured
                  ? ` · ${selectedDayExternal.length} agenda kalender eksternal`
                  : ''}
              </p>
            </div>

            <div className="flex items-center gap-2">
              {selectedDayEntries.length > 0 && (
                <a
                  href={`/api/calendar/export.ics?date=${selectedDate}`}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-3 text-xs font-medium text-stone-700 hover:bg-stone-50 dark:border-stone-700 dark:bg-[#181B1F] dark:text-stone-200 dark:hover:bg-stone-800"
                >
                  <Download className="h-3.5 w-3.5" />
                  <span>Ekspor Hari (.ics)</span>
                </a>
              )}
              <button
                type="button"
                onClick={() => setShowComposerForDate((prev) => !prev)}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#1E3A5F] px-3.5 text-xs font-medium text-white hover:bg-[#162C49] dark:bg-amber-600 dark:hover:bg-amber-500"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Tulis di Tanggal Ini</span>
              </button>
            </div>
          </div>

          {showComposerForDate && (
            <EntryComposer
              categories={categories}
              timezone={user.timezone}
              userId={user.id}
              draftKey={`calendar:${selectedDate}`}
              defaultDate={selectedDate}
              compact
              onCategoryCreated={(cat) => setCategories((prev) => [...prev, cat])}
              onCancel={() => setShowComposerForDate(false)}
              onSuccess={(created) => {
                setShowComposerForDate(false);
                if (created.entry_date.startsWith(currentMonth)) {
                  setMonthEntries((prev) => [...prev, created]);
                }
              }}
            />
          )}

          {externalError && (
            <p className="rounded-lg border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800 dark:border-amber-900/50 dark:bg-amber-950/30 dark:text-amber-300">
              Sinkronisasi kalender eksternal: {externalError}
            </p>
          )}

          <div
            className={
              externalConfigured
                ? 'grid gap-6 lg:grid-cols-12 lg:items-start'
                : 'space-y-4'
            }
          >
            {/* Journal Entries Column */}
            <div className={externalConfigured ? 'lg:col-span-7 space-y-4' : 'space-y-4'}>
              {selectedDayEntries.length === 0 ? (
                <div className="rounded-xl border border-dashed border-stone-300 bg-white/60 px-6 py-10 text-center dark:border-stone-700 dark:bg-[#181B1F]/60">
                  <CalendarDays className="mx-auto h-7 w-7 text-stone-400 dark:text-stone-500" />
                  <p className="mt-2.5 text-sm font-medium text-stone-700 dark:text-stone-300">
                    Tidak ada catatan jurnal pada tanggal ini
                  </p>
                  <p className="mt-1 text-xs text-stone-500 dark:text-stone-400">
                    Klik tombol &ldquo;Tulis di Tanggal Ini&rdquo; jika ingin menambahkan catatan kenangan untuk tanggal tersebut.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {selectedDayEntries.map((entry) => (
                    <EntryCard
                      key={entry.id}
                      entry={entry}
                      categories={categories}
                      timezone={user.timezone}
                      showDate={false}
                      onUpdated={(updated) =>
                        setMonthEntries((prev) =>
                          prev.map((item) =>
                            item.id === updated.id ? updated : item
                          )
                        )
                      }
                      onDeleted={(deletedId) =>
                        setMonthEntries((prev) =>
                          prev.filter((item) => item.id !== deletedId)
                        )
                      }
                      onCategoryCreated={(cat) =>
                        setCategories((prev) => [...prev, cat])
                      }
                    />
                  ))}
                </div>
              )}
            </div>

            {/* External Google Calendar .ics Agendas Column */}
            {externalConfigured && (
              <aside
                aria-label="Agenda kalender eksternal"
                className="lg:col-span-5 rounded-xl border border-emerald-200/80 bg-emerald-50/40 p-4 sm:p-5 dark:border-emerald-900/50 dark:bg-emerald-950/15"
              >
                <div className="mb-3 flex items-center justify-between gap-2 border-b border-emerald-200/70 pb-2.5 dark:border-emerald-900/40">
                  <div className="flex items-center gap-2 text-xs font-semibold text-emerald-900 dark:text-emerald-300">
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Agenda Kalender Eksternal</span>
                  </div>
                  <Link
                    href="/settings"
                    className="text-[11px] font-medium text-emerald-800 hover:underline dark:text-emerald-400"
                  >
                    Kelola
                  </Link>
                </div>

                {selectedDayExternal.length === 0 ? (
                  <p className="py-4 text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                    Tidak ada agenda dari kalender eksternal pada tanggal ini.
                  </p>
                ) : (
                  <ul className="space-y-3">
                    {selectedDayExternal.map((ev) => (
                      <li
                        key={ev.uid}
                        className="rounded-lg border border-emerald-200/70 bg-white/90 p-3 dark:border-emerald-900/40 dark:bg-[#181B1F]"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <h3 className="text-sm font-semibold text-stone-900 dark:text-stone-100">
                            {ev.summary}
                          </h3>
                          <span className="inline-flex items-center gap-1 text-[11px] font-mono tabular-nums text-emerald-800 shrink-0 dark:text-emerald-300">
                            <Clock className="h-3 w-3" />
                            <span>
                              {ev.isAllDay
                                ? 'Sepanjang hari'
                                : ev.startTime
                                  ? ev.endTime
                                    ? `${ev.startTime} – ${ev.endTime}`
                                    : ev.startTime
                                  : '-'}
                            </span>
                          </span>
                        </div>

                        {ev.location && (
                          <p className="mt-1.5 inline-flex items-center gap-1 text-xs text-stone-600 dark:text-stone-300">
                            <MapPin className="h-3 w-3 shrink-0 text-stone-400" />
                            <span>{ev.location}</span>
                          </p>
                        )}

                        {ev.description && (
                          <p className="mt-1.5 whitespace-pre-wrap text-xs leading-relaxed text-stone-600 dark:text-stone-400">
                            {ev.description}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                )}
              </aside>
            )}
          </div>

          {!externalLoading && !externalConfigured && !externalError && (
            <p className="text-xs text-stone-500 dark:text-stone-400">
              Ingin melihat agenda Google Calendar di tanggal ini?{' '}
              <Link
                href="/settings"
                className="font-medium text-[#1E3A5F] hover:underline dark:text-amber-400"
              >
                Tautkan alamat .ics eksternal di Pengaturan
              </Link>
              .
            </p>
          )}
        </section>
      </div>
    </AppShell>
  );
}
