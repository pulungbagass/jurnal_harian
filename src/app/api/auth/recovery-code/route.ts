import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-error';
import {
  generateRecoveryCode,
  getAuthenticatedUser,
  hashPassword,
  normalizeRecoveryCode,
  verifyPassword,
  verifySameOrigin,
} from '@/lib/auth';
import { query } from '@/lib/db';
import { regenerateRecoveryCodeSchema } from '@/lib/validation';

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: 'Permintaan tidak diizinkan.' }, { status: 403 });
  }

  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const parsed = regenerateRecoveryCodeSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Password saat ini wajib diisi.' },
        { status: 400 }
      );
    }

    const authRowRes = await query<{ password_hash: string }>(
      'SELECT password_hash FROM users WHERE id = $1::uuid LIMIT 1',
      [user.id]
    );
    const authRow = authRowRes.rows[0];
    if (!authRow) {
      return NextResponse.json({ error: 'Akun tidak ditemukan.' }, { status: 404 });
    }

    const validPassword = await verifyPassword(parsed.data.currentPassword, authRow.password_hash);
    if (!validPassword) {
      return NextResponse.json(
        { error: 'Password saat ini tidak sesuai.' },
        { status: 401 }
      );
    }

    const recoveryCode = generateRecoveryCode();
    const recoveryCodeHash = await hashPassword(normalizeRecoveryCode(recoveryCode));

    const updateRes = await query<{ recovery_code_updated_at: string }>(
      `UPDATE users
       SET recovery_code_hash = $1,
           recovery_code_updated_at = NOW(),
           updated_at = NOW()
       WHERE id = $2::uuid
       RETURNING recovery_code_updated_at::text AS recovery_code_updated_at`,
      [recoveryCodeHash, user.id]
    );

    return NextResponse.json({
      recoveryCode,
      recovery_code_updated_at: updateRes.rows[0]?.recovery_code_updated_at ?? null,
    });
  } catch (error) {
    return handleApiError(error, 'Gagal membuat kode unik pemulihan baru.');
  }
}
