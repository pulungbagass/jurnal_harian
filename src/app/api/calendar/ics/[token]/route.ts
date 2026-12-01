import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-error';
import { query } from '@/lib/db';
import { fetchUserEntries } from '@/lib/entries-query';
import { generateIcsFeed } from '@/lib/ics';
import type { SyncMode } from '@/types/journal';

export async function GET(
  _request: NextRequest,
  context: { params: Promise<{ token: string }> }
) {
  try {
    const { token } = await context.params;
    const cleanToken = token.trim();
    if (!cleanToken || !/^[a-f0-9]{32,128}$/i.test(cleanToken)) {
      return new NextResponse('Tautan kalender tidak valid.', { status: 404 });
    }

    const integrationRes = await query<{
      user_id: string;
      is_enabled: boolean;
      sync_mode: SyncMode;
      user_name: string;
      timezone: string;
    }>(
      `SELECT ci.user_id, ci.is_enabled, ci.sync_mode, u.name AS user_name, u.timezone
       FROM calendar_integrations ci
       INNER JOIN users u ON u.id = ci.user_id
       WHERE ci.access_token_enc = $1
       LIMIT 1`,
      [cleanToken]
    );

    const row = integrationRes.rows[0];
    if (!row) {
      return new NextResponse('Feed kalender tidak ditemukan.', { status: 404 });
    }

    if (!row.is_enabled) {
      return new NextResponse('Feed kalender belum diaktifkan oleh pengguna.', {
        status: 403,
      });
    }

    const { entries } = await fetchUserEntries({
      userId: row.user_id,
      limit: 200,
      page: 1,
    });

    await query(
      `UPDATE calendar_integrations
       SET last_synced_at = NOW()
       WHERE user_id = $1::uuid`,
      [row.user_id]
    );

    const icsContent = generateIcsFeed({
      entries,
      syncMode: row.sync_mode,
      timezone: row.timezone,
      userName: row.user_name,
    });

    return new NextResponse(icsContent, {
      status: 200,
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': 'inline; filename="jurnal-harian.ics"',
        'Cache-Control': 'no-cache, no-store, must-revalidate',
      },
    });
  } catch (error) {
    return handleApiError(error, 'Gagal menghasilkan feed kalender.');
  }
}
