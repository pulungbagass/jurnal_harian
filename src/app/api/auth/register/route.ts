import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-error';
import {
  createAndAttachSession,
  generateCalendarFeedToken,
  hashPassword,
  verifySameOrigin,
} from '@/lib/auth';
import { withTransaction } from '@/lib/db';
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
    const passwordHash = await hashPassword(password);
    const feedToken = generateCalendarFeedToken();

    const user = await withTransaction(async (client) => {
      const existing = await client.query<{ id: string }>(
        'SELECT id FROM users WHERE email = $1 LIMIT 1',
        [normalizedEmail]
      );
      if (existing.rows.length > 0) {
        return null;
      }

      const userInsert = await client.query<UserProfile>(
        `INSERT INTO users (name, email, password_hash)
         VALUES ($1, $2, $3)
         RETURNING id, name, email, timezone, preferred_theme, created_at::text, updated_at::text`,
        [name, normalizedEmail, passwordHash]
      );
      const createdUser = userInsert.rows[0];

      for (const cat of DEFAULT_CATEGORIES) {
        await client.query(
          `INSERT INTO categories (user_id, name, slug, color_hex, is_default)
           VALUES ($1, $2, $3, $4, TRUE)`,
          [createdUser.id, cat.name, cat.slug, cat.colorHex]
        );
      }

      await client.query(
        `INSERT INTO calendar_integrations (user_id, is_enabled, sync_mode, access_token_enc)
         VALUES ($1, FALSE, 'every_entry', $2)`,
        [createdUser.id, feedToken]
      );

      return createdUser;
    });

    if (!user) {
      return NextResponse.json(
        { error: 'Email tersebut sudah terdaftar. Silakan masuk atau gunakan email lain.' },
        { status: 409 }
      );
    }

    const response = NextResponse.json({ user }, { status: 201 });
    await createAndAttachSession(
      response,
      { sub: user.id, email: user.email, name: user.name },
      request
    );
    return response;
  } catch (error) {
    return handleApiError(error, 'Terjadi kesalahan saat mendaftarkan akun.');
  }
}
