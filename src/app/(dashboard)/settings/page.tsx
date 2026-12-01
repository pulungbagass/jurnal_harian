import { headers } from 'next/headers';
import { SettingsClient } from '@/components/SettingsClient';
import { generateCalendarFeedToken } from '@/lib/auth';
import { requireDashboardContext } from '@/lib/dashboard-data';
import { query } from '@/lib/db';
import { getPublicAppUrl } from '@/lib/env';
import type { CalendarIntegration } from '@/types/journal';

export const dynamic = 'force-dynamic';

export default async function SettingsPage() {
  const { user, categories } = await requireDashboardContext();

  const calRes = await query<{
    id: string;
    user_id: string;
    is_enabled: boolean;
    google_calendar_id: string | null;
    sync_mode: 'every_entry' | 'daily_summary';
    access_token_enc: string | null;
    last_synced_at: string | null;
    created_at: string;
    updated_at: string;
  }>(
    `SELECT id, user_id, is_enabled, google_calendar_id, sync_mode,
            access_token_enc, last_synced_at::text, created_at::text, updated_at::text
     FROM calendar_integrations
     WHERE user_id = $1::uuid
     LIMIT 1`,
    [user.id]
  );

  let row = calRes.rows[0];
  if (!row) {
    const token = generateCalendarFeedToken();
    const inserted = await query<typeof row>(
      `INSERT INTO calendar_integrations (user_id, is_enabled, sync_mode, access_token_enc)
       VALUES ($1::uuid, FALSE, 'every_entry', $2)
       RETURNING id, user_id, is_enabled, google_calendar_id, sync_mode,
                 access_token_enc, last_synced_at::text, created_at::text, updated_at::text`,
      [user.id, token]
    );
    row = inserted.rows[0];
  } else if (!row.access_token_enc) {
    const token = generateCalendarFeedToken();
    const updated = await query<typeof row>(
      `UPDATE calendar_integrations
       SET access_token_enc = $1, updated_at = NOW()
       WHERE id = $2::uuid AND user_id = $3::uuid
       RETURNING id, user_id, is_enabled, google_calendar_id, sync_mode,
                 access_token_enc, last_synced_at::text, created_at::text, updated_at::text`,
      [token, row.id, user.id]
    );
    row = updated.rows[0];
  }

  const calendar: CalendarIntegration = {
    id: row.id,
    user_id: row.user_id,
    is_enabled: row.is_enabled,
    google_calendar_id: row.google_calendar_id,
    sync_mode: row.sync_mode,
    feed_token: row.access_token_enc,
    last_synced_at: row.last_synced_at,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };

  const reqHeaders = await headers();
  const host = reqHeaders.get('x-forwarded-host') ?? reqHeaders.get('host');
  const proto = reqHeaders.get('x-forwarded-proto') ?? 'http';
  const fallbackOrigin = host ? `${proto}://${host}` : undefined;
  const appBaseUrl = getPublicAppUrl(fallbackOrigin);

  return (
    <SettingsClient
      initialUser={user}
      initialCategories={categories}
      initialCalendar={calendar}
      appBaseUrl={appBaseUrl}
    />
  );
}
