import type { EntryMood } from '@/types/journal';

export const MOOD_ORDER: EntryMood[] = [
  'tenang',
  'senang',
  'fokus',
  'bersyukur',
  'lelah',
  'biasa',
];

export const MOOD_META: Record<EntryMood, { label: string }> = {
  tenang: { label: 'Tenang' },
  senang: { label: 'Senang' },
  fokus: { label: 'Fokus' },
  bersyukur: { label: 'Bersyukur' },
  lelah: { label: 'Lelah' },
  biasa: { label: 'Biasa' },
};

const MOOD_ALIAS_MAP: Record<string, EntryMood> = {
  tenang: 'tenang',
  calm: 'tenang',
  senang: 'senang',
  happy: 'senang',
  fokus: 'fokus',
  focused: 'fokus',
  bersyukur: 'bersyukur',
  grateful: 'bersyukur',
  lelah: 'lelah',
  tired: 'lelah',
  biasa: 'biasa',
  neutral: 'biasa',
};

export function normalizeMoodValue(raw?: string | null): EntryMood | null {
  if (typeof raw !== 'string') return null;
  const key = raw.trim().toLowerCase();
  if (!key) return null;
  return MOOD_ALIAS_MAP[key] ?? null;
}

export const LOCATION_PRESETS = ['Rumah', 'Kantor', 'Kafe', 'Perjalanan'] as const;

export const SESSION_TIMEOUT_OPTIONS = [
  { value: 1, label: '1 jam' },
  { value: 2, label: '2 jam' },
  { value: 4, label: '4 jam (Bawaan)' },
  { value: 8, label: '8 jam' },
  { value: 12, label: '12 jam' },
  { value: 24, label: '24 jam' },
] as const;
