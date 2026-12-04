import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-error';
import {
  createAndAttachSession,
  getAuthenticatedUser,
  verifySameOrigin,
} from '@/lib/auth';

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: 'Permintaan tidak diizinkan.' }, { status: 403 });
  }

  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json(
        { error: 'Sesi Anda telah berakhir. Silakan masuk kembali.' },
        { status: 401 }
      );
    }

    const response = NextResponse.json({
      ok: true,
      session_timeout_hours: user.session_timeout_hours,
    });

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
    return handleApiError(error, 'Gagal memperbarui masa berlaku sesi.');
  }
}
