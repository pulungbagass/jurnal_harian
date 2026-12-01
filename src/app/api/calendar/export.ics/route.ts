import { NextRequest, NextResponse } from 'next/server';
import { handleApiError, isValidUuid } from '@/lib/api-error';
import { getAuthenticatedUser } from '@/lib/auth';
import { query } from '@/lib/db';
import { fetchSingleUserEntry, fetchUserEntries } from '@/lib/entries-query';
import { generateIcsFeed } from '@/lib/ics';
import type { SyncMode } from '@/types/journal';

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 });
    }

    const sp = request.nextUrl.searchParams;
    const month = sp.get('month') || undefined;
    const date = sp.get('date') || undefined;
    const entryId = sp.get('entryId') || undefined;

    const calRes = await query<{ sync_mode: SyncMode }>(
      'SELECT sync_mode FROM calendar_integrations WHERE user_id = $1::uuid LIMIT 1',
      [user.id]
    );
    const syncMode: SyncMode = calRes.rows[0]?.sync_mode ?? 'every_entry';

    let entries = [];
    let filename = 'jurnal-harian.ics';

    if (entryId && isValidUuid(entryId)) {
      const single = await fetchSingleUserEntry(user.id, entryId);
      if (!single) {
        return NextResponse.json({ error: 'Catatan tidak ditemukan.' }, { status: 404 });
      }
      entries = [single];
      filename = `jurnal-${single.entry_date}.ics`;
    } else {
      const result = await fetchUserEntries({
        userId: user.id,
        month,
        date,
        limit: 200,
        page: 1,
      });
      entries = result.entries;
      if (month) filename = `jurnal-${month}.ics`;
      else if (date) filename = `jurnal-${date}.ics`;
    }

    const icsContent = generateIcsFeed({
      entries,
      syncMode: entryId ? 'every_entry' : syncMode,
      timezone: user.timezone,
      userName: user.name,
    });

    return new NextResponse(icsContent, {
      status: 200,
      headers: {
        'Content-Type': 'text/calendar; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
      },
    });
  } catch (error) {
    return handleApiError(error, 'Gagal mengekspor berkas kalender.');
  }
}
