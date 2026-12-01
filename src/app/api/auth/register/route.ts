import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-error';
import {
  createAndAttachSession,
  generateCalendarFeedToken,
  hashPassword,
  verifySameOrigin,
} from '@/lib/auth';
import { query, runTransaction } from '@/lib/db';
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
    const feedToken = generateCalendarFeedToken();

    const results = await runTransaction((tx) => [
      tx.query(
        `INSERT INTO users (id, name, email, password_hash)
         VALUES ($1::uuid, $2, $3, $4)
         RETURNING id, name, email, timezone, preferred_theme, created_at::text, updated_at::text`,
        [userId, name, normalizedEmail, passwordHash]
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

    const response = NextResponse.json({ user }, { status: 201 });
    await createAndAttachSession(
      response,
      { sub: user.id, email: user.email, name: user.name },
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
