import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-error';
import {
  createAndAttachSession,
  verifyPassword,
  verifySameOrigin,
} from '@/lib/auth';
import { query } from '@/lib/db';
import { loginSchema } from '@/lib/validation';
import type { UserProfile } from '@/types/journal';

interface UserAuthRow extends UserProfile {
  password_hash: string;
}

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: 'Permintaan tidak diizinkan.' }, { status: 403 });
  }

  try {
    const body = await request.json().catch(() => null);
    const parsed = loginSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Email atau password tidak valid.' },
        { status: 400 }
      );
    }

    const normalizedEmail = parsed.data.email.trim().toLowerCase();
    const res = await query<UserAuthRow>(
      `SELECT
         id,
         name,
         email,
         password_hash,
         timezone,
         preferred_theme,
         COALESCE(session_timeout_hours, 4)::int AS session_timeout_hours,
         (recovery_code_hash IS NOT NULL) AS has_recovery_code,
         recovery_code_updated_at::text AS recovery_code_updated_at,
         password_recovered_at::text AS password_recovered_at,
         created_at::text AS created_at,
         updated_at::text AS updated_at
       FROM users
       WHERE email = $1
       LIMIT 1`,
      [normalizedEmail]
    );

    const userRow = res.rows[0];
    if (!userRow) {
      return NextResponse.json(
        { error: 'Email atau password yang Anda masukkan salah.' },
        { status: 401 }
      );
    }

    const valid = await verifyPassword(parsed.data.password, userRow.password_hash);
    if (!valid) {
      return NextResponse.json(
        { error: 'Email atau password yang Anda masukkan salah.' },
        { status: 401 }
      );
    }

    const user: UserProfile = {
      id: userRow.id,
      name: userRow.name,
      email: userRow.email,
      timezone: userRow.timezone,
      preferred_theme: userRow.preferred_theme,
      session_timeout_hours: userRow.session_timeout_hours,
      has_recovery_code: userRow.has_recovery_code,
      recovery_code_updated_at: userRow.recovery_code_updated_at,
      password_recovered_at: userRow.password_recovered_at,
      created_at: userRow.created_at,
      updated_at: userRow.updated_at,
    };

    const response = NextResponse.json({ user }, { status: 200 });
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
    return handleApiError(error, 'Terjadi kesalahan saat masuk ke akun.');
  }
}
