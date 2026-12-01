import type { TimeOfDay } from '@/types/journal';

export const TIME_OF_DAY_META: Record<
  TimeOfDay,
  { label: string; rangeLabel: string; sortOrder: number }
> = {
  morning: { label: 'Pagi', rangeLabel: '05:00 – 10:59', sortOrder: 1 },
  afternoon: { label: 'Siang', rangeLabel: '11:00 – 14:59', sortOrder: 2 },
  evening: { label: 'Sore', rangeLabel: '15:00 – 18:29', sortOrder: 3 },
  night: { label: 'Malam', rangeLabel: '18:30 – 04:59', sortOrder: 4 },
};

export const TIME_OF_DAY_ORDER: TimeOfDay[] = ['morning', 'afternoon', 'evening', 'night'];

export function detectTimeOfDayFromHHMM(hhmm: string): TimeOfDay {
  const [hourStr, minStr] = hhmm.split(':');
  const hour = Number.parseInt(hourStr ?? '0', 10);
  const minute = Number.parseInt(minStr ?? '0', 10);
  const totalMinutes = hour * 60 + minute;

  if (totalMinutes >= 5 * 60 && totalMinutes <= 10 * 60 + 59) {
    return 'morning';
  }
  if (totalMinutes >= 11 * 60 && totalMinutes <= 14 * 60 + 59) {
    return 'afternoon';
  }
  if (totalMinutes >= 15 * 60 && totalMinutes <= 18 * 60 + 29) {
    return 'evening';
  }
  return 'night';
}

export function getLocalDateAndTime(timezone = 'Asia/Jakarta'): {
  date: string;
  time: string;
  timeOfDay: TimeOfDay;
} {
  const now = new Date();
  let safeTz = timezone;
  try {
    Intl.DateTimeFormat('en-CA', { timeZone: safeTz }).format(now);
  } catch {
    safeTz = 'Asia/Jakarta';
  }

  const date = new Intl.DateTimeFormat('en-CA', {
    timeZone: safeTz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(now);

  const timeParts = new Intl.DateTimeFormat('en-GB', {
    timeZone: safeTz,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  }).formatToParts(now);

  const hour = timeParts.find((p) => p.type === 'hour')?.value ?? '08';
  const minute = timeParts.find((p) => p.type === 'minute')?.value ?? '00';
  const normalizedHour = hour === '24' ? '00' : hour;
  const time = `${normalizedHour}:${minute}`;

  return {
    date,
    time,
    timeOfDay: detectTimeOfDayFromHHMM(time),
  };
}

export function formatIndonesianDate(dateStr: string): string {
  const [year, month, day] = dateStr.split('-').map((n) => Number.parseInt(n, 10));
  if (!year || !month || !day) return dateStr;
  const utcDate = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  return new Intl.DateTimeFormat('id-ID', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(utcDate);
}

export function formatShortIndonesianDate(dateStr: string): string {
  const [year, month, day] = dateStr.split('-').map((n) => Number.parseInt(n, 10));
  if (!year || !month || !day) return dateStr;
  const utcDate = new Date(Date.UTC(year, month - 1, day, 12, 0, 0));
  return new Intl.DateTimeFormat('id-ID', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(utcDate);
}

export function formatMonthYearIndonesian(year: number, monthIndex0: number): string {
  const utcDate = new Date(Date.UTC(year, monthIndex0, 15, 12, 0, 0));
  return new Intl.DateTimeFormat('id-ID', {
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(utcDate);
}

export const INDONESIAN_TIMEZONES = [
  { value: 'Asia/Jakarta', label: 'WIB — Asia/Jakarta (UTC+7)' },
  { value: 'Asia/Makassar', label: 'WITA — Asia/Makassar (UTC+8)' },
  { value: 'Asia/Jayapura', label: 'WIT — Asia/Jayapura (UTC+9)' },
  { value: 'Asia/Singapore', label: 'Asia/Singapore (UTC+8)' },
  { value: 'Asia/Tokyo', label: 'Asia/Tokyo (UTC+9)' },
  { value: 'Europe/London', label: 'Europe/London (UTC+0/+1)' },
  { value: 'America/New_York', label: 'America/New_York (UTC-5/-4)' },
  { value: 'UTC', label: 'UTC (Waktu Universal)' },
];
