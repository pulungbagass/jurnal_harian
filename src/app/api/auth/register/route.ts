import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-error';
import {
  createAndAttachSession,
  generateCalendarFeedToken,
  generateRecoveryCode,
  hashPassword,
  normalizeRecoveryCode,
  verifySameOrigin,
} from '@/lib/auth';
import { query, runTransaction } from '@/lib/db';
import { DEFAULT_SESSION_TIMEOUT_HOURS } from '@/lib/jwt';
import { registerSchema } from '@/lib/validation';
import type { UserProfile } from '@/types/journal';

const DEFAULT_CATEGORIES = [
  { name: 'Keseharian', slug: 'keseharian', colorHex: '#3B82F6' },
  { name: 'Pekerjaan', slug: 'pekerjaan', colorHex: '#8B5CF6' },
  { name: 'Refleksi', slug: 'refleksi', colorHex: '#10B981' },
  { name: 'Perjalanan', slug: 'perjalanan', colorHex: '#F59E0B' },
  { name: 'Ide & Catatan', slug: 'ide-catatan', colorHex: '#EC4899' },
] as const;

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: 'Permintaan tidak diizinkan.' }, { status: 403 });
  }

  try {
    const body = await request.json().catch(() => null);
    const parsed = registerSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Data pendaftaran tidak valid.' },
        { status: 400 }
      );
    }

    const { name, email, password } = parsed.data;
    const normalizedEmail = email.trim().toLowerCase();

    const existing = await query<{ id: string }>(
      'SELECT id FROM users WHERE email = $1 LIMIT 1',
      [normalizedEmail]
    );
    if (existing.rows.length > 0) {
      return NextResponse.json(
        { error: 'Email tersebut sudah terdaftar. Silakan masuk atau gunakan email lain.' },
        { status: 409 }
      );
    }

    const userId = crypto.randomUUID();
    const passwordHash = await hashPassword(password);
    const recoveryCode = generateRecoveryCode();
    const recoveryCodeHash = await hashPassword(normalizeRecoveryCode(recoveryCode));
    const feedToken = generateCalendarFeedToken();

    const results = await runTransaction((tx) => [
      tx.query(
        `INSERT INTO users (
           id, name, email, password_hash,
           recovery_code_hash, recovery_code_updated_at, session_timeout_hours
         )
         VALUES ($1::uuid, $2, $3, $4, $5, NOW(), $6)
         RETURNING
           id, name, email, timezone, preferred_theme,
           COALESCE(session_timeout_hours, 4)::int AS session_timeout_hours,
           (recovery_code_hash IS NOT NULL) AS has_recovery_code,
           recovery_code_updated_at::text AS recovery_code_updated_at,
           password_recovered_at::text AS password_recovered_at,
           created_at::text AS created_at,
           updated_at::text AS updated_at`,
        [
          userId,
          name,
          normalizedEmail,
          passwordHash,
          recoveryCodeHash,
          DEFAULT_SESSION_TIMEOUT_HOURS,
        ]
      ),
      ...DEFAULT_CATEGORIES.map((cat) =>
        tx.query(
          `INSERT INTO categories (user_id, name, slug, color_hex, is_default)
           VALUES ($1::uuid, $2, $3, $4, TRUE)`,
          [userId, cat.name, cat.slug, cat.colorHex]
        )
      ),
      tx.query(
        `INSERT INTO calendar_integrations (user_id, is_enabled, sync_mode, access_token_enc)
         VALUES ($1::uuid, FALSE, 'every_entry', $2)`,
        [userId, feedToken]
      ),
    ]);

    const user = results[0].rows[0] as UserProfile;

    const response = NextResponse.json({ user, recoveryCode }, { status: 201 });
    await createAndAttachSession(
      response,
      {
        sub: user.id,
        email: user.email,
        name: user.name,
        timeoutHours: user.session_timeout_hours,
      },
      request
    );
    return response;
  } catch (error) {
    if (
      typeof error === 'object' &&
      error !== null &&
      'code' in error &&
      (error as { code?: unknown }).code === '23505'
    ) {
      return NextResponse.json(
        { error: 'Email tersebut sudah terdaftar. Silakan masuk atau gunakan email lain.' },
        { status: 409 }
      );
    }
    return handleApiError(error, 'Terjadi kesalahan saat mendaftarkan akun.');
  }
}
