import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-error';
import {
  createAndAttachSession,
  generateCalendarFeedToken,
  getAuthenticatedUser,
  verifySameOrigin,
} from '@/lib/auth';
import { query, runTransaction, type SqlTx } from '@/lib/db';
import { settingsUpdateSchema } from '@/lib/validation';
import type { CalendarIntegration, UserProfile } from '@/types/journal';

interface RawCalRow {
  id: string;
  user_id: string;
  is_enabled: boolean;
  google_calendar_id: string | null;
  sync_mode: 'every_entry' | 'daily_summary';
  access_token_enc: string | null;
  last_synced_at: string | null;
  created_at: string;
  updated_at: string;
}

export async function GET() {
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 });
    }

    const calRes = await query<RawCalRow>(
      `SELECT id, user_id, is_enabled, google_calendar_id, sync_mode,
              access_token_enc, last_synced_at::text, created_at::text, updated_at::text
       FROM calendar_integrations
       WHERE user_id = $1::uuid
       LIMIT 1`,
      [user.id]
    );

    let integrationRow = calRes.rows[0];
    if (!integrationRow) {
      const freshToken = generateCalendarFeedToken();
      const inserted = await query<RawCalRow>(
        `INSERT INTO calendar_integrations (user_id, is_enabled, sync_mode, access_token_enc)
         VALUES ($1::uuid, FALSE, 'every_entry', $2)
         RETURNING id, user_id, is_enabled, google_calendar_id, sync_mode,
                   access_token_enc, last_synced_at::text, created_at::text, updated_at::text`,
        [user.id, freshToken]
      );
      integrationRow = inserted.rows[0];
    } else if (!integrationRow.access_token_enc) {
      const freshToken = generateCalendarFeedToken();
      const updated = await query<RawCalRow>(
        `UPDATE calendar_integrations
         SET access_token_enc = $1, updated_at = NOW()
         WHERE id = $2::uuid AND user_id = $3::uuid
         RETURNING id, user_id, is_enabled, google_calendar_id, sync_mode,
                   access_token_enc, last_synced_at::text, created_at::text, updated_at::text`,
        [freshToken, integrationRow.id, user.id]
      );
      integrationRow = updated.rows[0];
    }

    const calendar: CalendarIntegration = {
      id: integrationRow.id,
      user_id: integrationRow.user_id,
      is_enabled: integrationRow.is_enabled,
      google_calendar_id: integrationRow.google_calendar_id,
      sync_mode: integrationRow.sync_mode,
      feed_token: integrationRow.access_token_enc,
      last_synced_at: integrationRow.last_synced_at,
      created_at: integrationRow.created_at,
      updated_at: integrationRow.updated_at,
    };

    return NextResponse.json({ user, calendar });
  } catch (error) {
    return handleApiError(error, 'Gagal memuat pengaturan akun.');
  }
}

export async function PATCH(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: 'Permintaan tidak diizinkan.' }, { status: 403 });
  }

  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const parsed = settingsUpdateSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Data pengaturan tidak valid.' },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const shouldUpdateUser =
      data.name !== undefined ||
      data.timezone !== undefined ||
      data.preferred_theme !== undefined ||
      data.session_timeout_hours !== undefined;

    let currentCal:
      | {
          id: string;
          is_enabled: boolean;
          sync_mode: 'every_entry' | 'daily_summary';
          google_calendar_id: string | null;
          access_token_enc: string | null;
        }
      | undefined;

    if (data.calendar) {
      const existingCal = await query<{
        id: string;
        is_enabled: boolean;
        sync_mode: 'every_entry' | 'daily_summary';
        google_calendar_id: string | null;
        access_token_enc: string | null;
      }>(
        'SELECT id, is_enabled, sync_mode, google_calendar_id, access_token_enc FROM calendar_integrations WHERE user_id = $1::uuid LIMIT 1',
        [user.id]
      );
      currentCal = existingCal.rows[0];
    }

    const txResults = await runTransaction((tx: SqlTx) => {
      const ops = [];

      if (shouldUpdateUser) {
        ops.push(
          tx.query(
            `UPDATE users
             SET name = COALESCE($1, name),
                 timezone = COALESCE($2, timezone),
                 preferred_theme = COALESCE($3, preferred_theme),
                 session_timeout_hours = COALESCE($4, session_timeout_hours),
                 updated_at = NOW()
             WHERE id = $5::uuid
             RETURNING
               id, name, email, timezone, preferred_theme,
               COALESCE(session_timeout_hours, 4)::int AS session_timeout_hours,
               (recovery_code_hash IS NOT NULL) AS has_recovery_code,
               recovery_code_updated_at::text AS recovery_code_updated_at,
               password_recovered_at::text AS password_recovered_at,
               created_at::text AS created_at,
               updated_at::text AS updated_at`,
            [
              data.name ?? null,
              data.timezone ?? null,
              data.preferred_theme ?? null,
              data.session_timeout_hours ?? null,
              user.id,
            ]
          )
        );
      }

      if (data.calendar) {
        const calData = data.calendar;
        const nextToken = calData.regenerate_token
          ? generateCalendarFeedToken()
          : currentCal?.access_token_enc || generateCalendarFeedToken();

        const nextEnabled = calData.is_enabled ?? currentCal?.is_enabled ?? false;
        const nextSyncMode =
          calData.sync_mode ?? currentCal?.sync_mode ?? 'every_entry';
        const nextGoogleCalId =
          calData.google_calendar_id !== undefined
            ? calData.google_calendar_id && calData.google_calendar_id.length > 0
              ? calData.google_calendar_id
              : null
            : currentCal?.google_calendar_id ?? null;

        ops.push(
          tx.query(
            `INSERT INTO calendar_integrations (
               user_id, is_enabled, sync_mode, google_calendar_id, access_token_enc
             )
             VALUES ($1::uuid, $2, $3, $4, $5)
             ON CONFLICT (user_id)
             DO UPDATE SET
               is_enabled = EXCLUDED.is_enabled,
               sync_mode = EXCLUDED.sync_mode,
               google_calendar_id = EXCLUDED.google_calendar_id,
               access_token_enc = EXCLUDED.access_token_enc,
               updated_at = NOW()`,
            [user.id, nextEnabled, nextSyncMode, nextGoogleCalId, nextToken]
          )
        );
      }

      ops.push(
        tx.query(
          `SELECT id, user_id, is_enabled, google_calendar_id, sync_mode,
                  access_token_enc, last_synced_at::text, created_at::text, updated_at::text
           FROM calendar_integrations
           WHERE user_id = $1::uuid
           LIMIT 1`,
          [user.id]
        )
      );

      return ops;
    });

    const updatedUser = shouldUpdateUser
      ? (txResults[0].rows[0] as UserProfile)
      : user;
    const calRow = txResults[txResults.length - 1].rows[0] as RawCalRow | undefined;

    const calendar: CalendarIntegration | null = calRow
      ? {
          id: calRow.id,
          user_id: calRow.user_id,
          is_enabled: calRow.is_enabled,
          google_calendar_id: calRow.google_calendar_id,
          sync_mode: calRow.sync_mode,
          feed_token: calRow.access_token_enc,
          last_synced_at: calRow.last_synced_at,
          created_at: calRow.created_at,
          updated_at: calRow.updated_at,
        }
      : null;

    const response = NextResponse.json({ user: updatedUser, calendar });
    if (data.session_timeout_hours !== undefined || data.name !== undefined) {
      await createAndAttachSession(
        response,
        {
          sub: updatedUser.id,
          email: updatedUser.email,
          name: updatedUser.name,
          timeoutHours: updatedUser.session_timeout_hours,
        },
        request
      );
    }

    return response;
  } catch (error) {
    return handleApiError(error, 'Gagal menyimpan pengaturan.');
  }
}
