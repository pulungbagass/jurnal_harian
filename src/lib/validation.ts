import { z } from 'zod';
import { normalizeMoodValue } from '@/lib/journal-meta';

const PRIVATE_HOSTNAME_PATTERNS = [
  /^localhost$/i,
  /^127\./,
  /^10\./,
  /^192\.168\./,
  /^169\.254\./,
  /^0\.0\.0\.0$/,
  /^::1$/,
  /^\[::1\]$/,
  /^172\.(1[6-9]|2\d|3[0-1])\./,
  /\.local$/i,
  /\.internal$/i,
  /^fc00:/i,
  /^fd/i,
  /^fe80:/i,
];

export function isValidExternalIcsUrl(rawUrl: string): {
  valid: boolean;
  reason?: string;
} {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl.trim());
  } catch {
    return { valid: false, reason: 'Format tautan kalender tidak valid.' };
  }

  if (parsed.protocol !== 'https:') {
    return {
      valid: false,
      reason: 'Tautan kalender eksternal wajib menggunakan protokol HTTPS.',
    };
  }

  const host = parsed.hostname.toLowerCase();
  if (PRIVATE_HOSTNAME_PATTERNS.some((pattern) => pattern.test(host))) {
    return {
      valid: false,
      reason: 'Alamat host lokal atau jaringan privat tidak diizinkan.',
    };
  }

  const lowerPath = parsed.pathname.toLowerCase();
  const isGoogleIcal =
    host === 'calendar.google.com' && lowerPath.includes('/calendar/ical/');
  const endsWithIcs = lowerPath.endsWith('.ics');

  if (!endsWithIcs && !isGoogleIcal) {
    return {
      valid: false,
      reason:
        'Tautan harus berupa alamat iCal (.ics), misalnya tautan rahasia Google Calendar yang berakhiran .ics.',
    };
  }

  return { valid: true };
}

export const registerSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, 'Nama minimal terdiri dari 2 karakter.')
      .max(100, 'Nama maksimal 100 karakter.'),
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email('Format email tidak valid.')
      .max(255, 'Email terlalu panjang.'),
    password: z
      .string()
      .min(8, 'Password minimal terdiri dari 8 karakter.')
      .max(128, 'Password maksimal 128 karakter.'),
    confirmPassword: z
      .string()
      .min(1, 'Konfirmasi password wajib diisi.'),
  })
  .refine((data) => data.password === data.confirmPassword, {
    message: 'Password dan konfirmasi password tidak cocok.',
    path: ['confirmPassword'],
  });

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .toLowerCase()
    .email('Format email tidak valid.'),
  password: z.string().min(1, 'Password wajib diisi.'),
});

export const forgotPasswordSchema = z
  .object({
    email: z
      .string()
      .trim()
      .toLowerCase()
      .email('Format email tidak valid.')
      .max(255, 'Email terlalu panjang.'),
    recoveryCode: z
      .string()
      .trim()
      .min(8, 'Kode unik pemulihan tidak valid.')
      .max(40, 'Kode unik pemulihan terlalu panjang.'),
    newPassword: z
      .string()
      .min(8, 'Password baru minimal terdiri dari 8 karakter.')
      .max(128, 'Password baru maksimal 128 karakter.'),
    confirmNewPassword: z
      .string()
      .min(1, 'Konfirmasi password baru wajib diisi.'),
  })
  .refine((data) => data.newPassword === data.confirmNewPassword, {
    message: 'Password baru dan konfirmasi password baru tidak cocok.',
    path: ['confirmNewPassword'],
  });

export const regenerateRecoveryCodeSchema = z.object({
  currentPassword: z.string().min(1, 'Password saat ini wajib diisi untuk konfirmasi.'),
});

export const timeOfDayEnum = z.enum(['morning', 'afternoon', 'evening', 'night']);

export const moodEnum = z.enum([
  'tenang',
  'senang',
  'fokus',
  'lelah',
  'bersyukur',
  'biasa',
]);

export const pendingPhotoSchema = z.object({
  id: z.string().uuid().optional(),
  blob_url: z.string().url('URL foto tidak valid.'),
  blob_pathname: z.string().min(1, 'Pathname foto tidak valid.'),
  mime_type: z.enum(['image/jpeg', 'image/png', 'image/webp']),
  file_size_bytes: z.number().int().positive().max(2 * 1024 * 1024),
  sort_order: z.number().int().min(0).max(10).default(0),
});

const dateRegex = /^\d{4}-\d{2}-\d{2}$/;
const timeRegex = /^([01]\d|2[0-3]):([0-5]\d)$/;

function isValidCalendarDate(dateStr: string): boolean {
  if (!dateRegex.test(dateStr)) return false;
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

function emptyStringToNull(val: unknown): unknown {
  if (val === undefined) return undefined;
  if (val === null) return null;
  if (typeof val === 'string') {
    const trimmed = val.trim();
    return trimmed.length === 0 ? null : trimmed;
  }
  return val;
}

function preprocessCreateNullable(val: unknown): unknown {
  const normalized = emptyStringToNull(val);
  return normalized === undefined ? null : normalized;
}

function preprocessEntryTime(val: unknown, defaultUndefinedToNull: boolean): unknown {
  const normalized = emptyStringToNull(val);
  if (normalized === undefined) {
    return defaultUndefinedToNull ? null : undefined;
  }
  if (typeof normalized === 'string') {
    const withSeconds = normalized.match(/^([01]\d|2[0-3]):([0-5]\d):[0-5]\d$/);
    if (withSeconds) {
      return `${withSeconds[1]}:${withSeconds[2]}`;
    }
  }
  return normalized;
}

function preprocessMoodInput(val: unknown, defaultUndefinedToNull: boolean): unknown {
  const normalized = emptyStringToNull(val);
  if (normalized === undefined) {
    return defaultUndefinedToNull ? null : undefined;
  }
  if (normalized === null) return null;
  if (typeof normalized === 'string') {
    const mapped = normalizeMoodValue(normalized);
    return mapped ?? normalized.toLowerCase();
  }
  return normalized;
}

export const createEntrySchema = z.object({
  category_id: z.preprocess(
    preprocessCreateNullable,
    z.string().uuid('Kategori tidak valid.').nullable()
  ),
  title: z.preprocess(
    preprocessCreateNullable,
    z.string().max(160, 'Judul maksimal 160 karakter.').nullable()
  ),
  subtitle: z.preprocess(
    preprocessCreateNullable,
    z.string().max(255, 'Ringkasan singkat maksimal 255 karakter.').nullable()
  ),
  body: z
    .string({ error: 'Isi jurnal wajib diisi.' })
    .transform((val) => val.trim())
    .refine((val) => val.length > 0, 'Isi jurnal tidak boleh kosong.'),
  entry_date: z
    .string({ error: 'Tanggal catatan wajib diisi.' })
    .trim()
    .regex(dateRegex, 'Format tanggal harus YYYY-MM-DD.')
    .refine(isValidCalendarDate, 'Tanggal catatan tidak valid di kalender.'),
  entry_time: z.preprocess(
    (val) => preprocessEntryTime(val, true),
    z.string().regex(timeRegex, 'Format waktu harus HH:MM.').nullable()
  ),
  time_of_day: timeOfDayEnum,
  mood: z.preprocess(
    (val) => preprocessMoodInput(val, true),
    moodEnum.nullable()
  ),
  location_label: z.preprocess(
    preprocessCreateNullable,
    z.string().max(80, 'Label lokasi maksimal 80 karakter.').nullable()
  ),
  highlight: z.preprocess(
    preprocessCreateNullable,
    z.string().max(200, 'Sorotan momen maksimal 200 karakter.').nullable()
  ),
  is_favorite: z.boolean().optional().default(false),
  photos: z.array(pendingPhotoSchema).max(4, 'Maksimal 4 foto per entri.').optional().default([]),
});

export const updateEntrySchema = z.object({
  category_id: z.preprocess(
    emptyStringToNull,
    z.string().uuid('Kategori tidak valid.').nullable().optional()
  ),
  title: z.preprocess(
    emptyStringToNull,
    z.string().max(160, 'Judul maksimal 160 karakter.').nullable().optional()
  ),
  subtitle: z.preprocess(
    emptyStringToNull,
    z.string().max(255, 'Ringkasan singkat maksimal 255 karakter.').nullable().optional()
  ),
  body: z
    .string()
    .transform((val) => val.trim())
    .refine((val) => val.length > 0, 'Isi jurnal tidak boleh kosong.')
    .optional(),
  entry_date: z
    .string()
    .trim()
    .regex(dateRegex, 'Format tanggal harus YYYY-MM-DD.')
    .refine(isValidCalendarDate, 'Tanggal catatan tidak valid di kalender.')
    .optional(),
  entry_time: z.preprocess(
    (val) => preprocessEntryTime(val, false),
    z.string().regex(timeRegex, 'Format waktu harus HH:MM.').nullable().optional()
  ),
  time_of_day: timeOfDayEnum.optional(),
  mood: z.preprocess(
    (val) => preprocessMoodInput(val, false),
    moodEnum.nullable().optional()
  ),
  location_label: z.preprocess(
    emptyStringToNull,
    z.string().max(80, 'Label lokasi maksimal 80 karakter.').nullable().optional()
  ),
  highlight: z.preprocess(
    emptyStringToNull,
    z.string().max(200, 'Sorotan momen maksimal 200 karakter.').nullable().optional()
  ),
  is_favorite: z.boolean().optional(),
  photos: z.array(pendingPhotoSchema).max(4, 'Maksimal 4 foto per entri.').optional(),
});

export const categorySchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'Nama kategori wajib diisi.')
    .max(50, 'Nama kategori maksimal 50 karakter.'),
  color_hex: z
    .string()
    .regex(/^#[0-9A-Fa-f]{6}$/, 'Warna harus berupa kode hex valid (contoh: #3B82F6).')
    .nullable()
    .optional(),
});

export const settingsUpdateSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, 'Nama minimal 2 karakter.')
    .max(100, 'Nama maksimal 100 karakter.')
    .optional(),
  timezone: z.string().trim().min(1).max(64).optional(),
  preferred_theme: z.enum(['light', 'dark', 'system']).optional(),
  session_timeout_hours: z
    .number()
    .int('Batas waktu sesi harus berupa bilangan bulat jam.')
    .min(1, 'Batas waktu sesi minimal 1 jam.')
    .max(24, 'Batas waktu sesi maksimal 24 jam.')
    .optional(),
  calendar: z
    .object({
      is_enabled: z.boolean().optional(),
      sync_mode: z.enum(['every_entry', 'daily_summary']).optional(),
      google_calendar_id: z
        .string()
        .trim()
        .max(255, 'Tautan kalender terlalu panjang (maksimal 255 karakter).')
        .nullable()
        .optional()
        .superRefine((val, ctx) => {
          if (val && val.length > 0) {
            const check = isValidExternalIcsUrl(val);
            if (!check.valid) {
              ctx.addIssue({
                code: z.ZodIssueCode.custom,
                message: check.reason ?? 'Tautan kalender tidak valid.',
              });
            }
          }
        }),
      regenerate_token: z.boolean().optional(),
    })
    .optional(),
});

export function slugifyCategoryName(name: string): string {
  const base = name
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9\s-]/g, '')
    .replace(/\s+/g, '-')
    .replace(/-+/g, '-')
    .slice(0, 50);
  return base || `kategori-${Date.now()}`;
}
