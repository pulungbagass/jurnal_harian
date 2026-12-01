import { NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-error';
import { getAuthenticatedUser } from '@/lib/auth';
import { query } from '@/lib/db';
import { parseExternalIcsEvents } from '@/lib/ics';
import { isValidExternalIcsUrl } from '@/lib/validation';

const MAX_ICS_BYTES = 2 * 1024 * 1024; // 2MB

export async function GET() {
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 });
    }

    const res = await query<{ google_calendar_id: string | null }>(
      `SELECT google_calendar_id
       FROM calendar_integrations
       WHERE user_id = $1::uuid
       LIMIT 1`,
      [user.id]
    );

    const externalUrl = res.rows[0]?.google_calendar_id?.trim() ?? null;
    if (!externalUrl) {
      return NextResponse.json({
        configured: false,
        events: [],
      });
    }

    const urlCheck = isValidExternalIcsUrl(externalUrl);
    if (!urlCheck.valid) {
      return NextResponse.json(
        {
          configured: true,
          events: [],
          error: urlCheck.reason ?? 'Tautan kalender eksternal tidak valid.',
        },
        { status: 400 }
      );
    }

    const upstream = await fetch(externalUrl, {
      method: 'GET',
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
      next: { revalidate: 900 },
      headers: {
        Accept: 'text/calendar, text/plain;q=0.9',
      },
    });

    if (!upstream.ok) {
      return NextResponse.json({
        configured: true,
        events: [],
        error: 'Tidak dapat mengambil jadwal dari tautan kalender eksternal saat ini.',
      });
    }

    const contentLength = Number(upstream.headers.get('content-length') ?? '0');
    if (contentLength > MAX_ICS_BYTES) {
      return NextResponse.json({
        configured: true,
        events: [],
        error: 'Ukuran berkas kalender eksternal melebihi batas 2MB.',
      });
    }

    const rawText = await upstream.text();
    if (Buffer.byteLength(rawText, 'utf8') > MAX_ICS_BYTES) {
      return NextResponse.json({
        configured: true,
        events: [],
        error: 'Ukuran berkas kalender eksternal melebihi batas 2MB.',
      });
    }

    const events = parseExternalIcsEvents(rawText, user.timezone);
    return NextResponse.json(
      {
        configured: true,
        events,
      },
      {
        headers: {
          'Cache-Control': 'private, max-age=900',
        },
      }
    );
  } catch (error) {
    return handleApiError(
      error,
      'Gagal menyinkronkan jadwal dari kalender eksternal.'
    );
  }
}
