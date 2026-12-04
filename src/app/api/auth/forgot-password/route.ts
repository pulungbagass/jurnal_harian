import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-error';
import {
  clearSessionCookie,
  hashPassword,
  normalizeRecoveryCode,
  verifyPassword,
  verifySameOrigin,
} from '@/lib/auth';
import { query } from '@/lib/db';
import { forgotPasswordSchema } from '@/lib/validation';

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: 'Permintaan tidak diizinkan.' }, { status: 403 });
  }

  try {
    const body = await request.json().catch(() => null);
    const parsed = forgotPasswordSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Data pemulihan password tidak valid.' },
        { status: 400 }
      );
    }

    const { email, recoveryCode, newPassword } = parsed.data;
    const normalizedEmail = email.trim().toLowerCase();
    const normalizedCode = normalizeRecoveryCode(recoveryCode);

    const userRes = await query<{ id: string; recovery_code_hash: string | null }>(
      `SELECT id, recovery_code_hash
       FROM users
       WHERE email = $1
       LIMIT 1`,
      [normalizedEmail]
    );

    const userRow = userRes.rows[0];
    if (!userRow || !userRow.recovery_code_hash) {
      return NextResponse.json(
        { error: 'Email atau kode unik pemulihan tidak cocok.' },
        { status: 401 }
      );
    }

    const isCodeValid = await verifyPassword(normalizedCode, userRow.recovery_code_hash);
    if (!isCodeValid) {
      return NextResponse.json(
        { error: 'Email atau kode unik pemulihan tidak cocok.' },
        { status: 401 }
      );
    }

    const newPasswordHash = await hashPassword(newPassword);

    await query(
      `UPDATE users
       SET password_hash = $1,
           password_recovered_at = NOW(),
           updated_at = NOW()
       WHERE id = $2::uuid`,
      [newPasswordHash, userRow.id]
    );

    const response = NextResponse.json(
      {
        ok: true,
        message: 'Password berhasil diperbarui. Silakan masuk menggunakan password baru Anda.',
      },
      { status: 200 }
    );
    clearSessionCookie(response, request);
    return response;
  } catch (error) {
    return handleApiError(error, 'Gagal memulihkan password akun.');
  }
}
