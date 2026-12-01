import { query } from '@/lib/db';
import type { EntryPhotoItem, JournalEntryItem, TimeOfDay } from '@/types/journal';

export interface EntryQueryFilters {
  userId: string;
  date?: string;
  month?: string; // YYYY-MM
  from?: string;
  to?: string;
  timeOfDay?: TimeOfDay;
  categoryId?: string;
  favorite?: boolean;
  q?: string;
  page?: number;
  limit?: number;
  sortMode?: 'chronological_desc' | 'daily_asc';
}

interface RawEntryRow {
  id: string;
  user_id: string;
  category_id: string | null;
  category_name: string | null;
  category_slug: string | null;
  category_color: string | null;
  title: string | null;
  subtitle: string | null;
  body: string;
  entry_date: string;
  entry_time: string | null;
  time_of_day: TimeOfDay;
  is_favorite: boolean;
  google_event_id: string | null;
  created_at: string;
  updated_at: string;
  photos: EntryPhotoItem[] | null;
}

export async function fetchUserEntries(filters: EntryQueryFilters): Promise<{
  entries: JournalEntryItem[];
  total: number;
  hasMore: boolean;
}> {
  const conditions: string[] = ['e.user_id = $1'];
  const params: unknown[] = [filters.userId];
  let idx = 2;

  if (filters.date) {
    conditions.push(`e.entry_date = $${idx}::date`);
    params.push(filters.date);
    idx += 1;
  }

  if (filters.month && /^\d{4}-\d{2}$/.test(filters.month)) {
    const startOfMonth = `${filters.month}-01`;
    conditions.push(
      `e.entry_date >= $${idx}::date AND e.entry_date < ($${idx}::date + INTERVAL '1 month')`
    );
    params.push(startOfMonth);
    idx += 1;
  }

  if (filters.from) {
    conditions.push(`e.entry_date >= $${idx}::date`);
    params.push(filters.from);
    idx += 1;
  }

  if (filters.to) {
    conditions.push(`e.entry_date <= $${idx}::date`);
    params.push(filters.to);
    idx += 1;
  }

  if (filters.timeOfDay) {
    conditions.push(`e.time_of_day = $${idx}`);
    params.push(filters.timeOfDay);
    idx += 1;
  }

  if (filters.categoryId) {
    conditions.push(`e.category_id = $${idx}::uuid`);
    params.push(filters.categoryId);
    idx += 1;
  }

  if (filters.favorite) {
    conditions.push(`e.is_favorite = TRUE`);
  }

  const trimmedQuery = filters.q?.trim();
  if (trimmedQuery && trimmedQuery.length > 0) {
    conditions.push(
      `(
        to_tsvector('indonesian', COALESCE(e.title, '') || ' ' || COALESCE(e.subtitle, '') || ' ' || e.body)
        @@ plainto_tsquery('indonesian', $${idx})
        OR COALESCE(e.title, '') ILIKE $${idx + 1}
        OR COALESCE(e.subtitle, '') ILIKE $${idx + 1}
        OR e.body ILIKE $${idx + 1}
      )`
    );
    params.push(trimmedQuery, `%${trimmedQuery}%`);
    idx += 2;
  }

  const whereClause = conditions.join(' AND ');
  const limit = Math.min(Math.max(filters.limit ?? 20, 1), 200);
  const page = Math.max(filters.page ?? 1, 1);
  const offset = (page - 1) * limit;

  const orderByClause =
    filters.sortMode === 'daily_asc'
      ? `
        e.entry_date ASC,
        CASE e.time_of_day
          WHEN 'morning' THEN 1
          WHEN 'afternoon' THEN 2
          WHEN 'evening' THEN 3
          WHEN 'night' THEN 4
          ELSE 5
        END ASC,
        e.entry_time ASC NULLS LAST,
        e.created_at ASC
      `
      : `e.entry_date DESC, e.created_at DESC`;

  const countSql = `
    SELECT COUNT(*)::int AS total
    FROM journal_entries e
    WHERE ${whereClause}
  `;

  const dataSql = `
    SELECT
      e.id,
      e.user_id,
      e.category_id,
      c.name AS category_name,
      c.slug AS category_slug,
      c.color_hex AS category_color,
      e.title,
      e.subtitle,
      e.body,
      TO_CHAR(e.entry_date, 'YYYY-MM-DD') AS entry_date,
      TO_CHAR(e.entry_time, 'HH24:MI') AS entry_time,
      e.time_of_day,
      e.is_favorite,
      e.google_event_id,
      e.created_at::text AS created_at,
      e.updated_at::text AS updated_at,
      COALESCE(
        (
          SELECT json_agg(
            json_build_object(
              'id', p.id,
              'entry_id', p.entry_id,
              'user_id', p.user_id,
              'blob_url', p.blob_url,
              'blob_pathname', p.blob_pathname,
              'mime_type', p.mime_type,
              'file_size_bytes', p.file_size_bytes,
              'sort_order', p.sort_order,
              'created_at', p.created_at::text
            )
            ORDER BY p.sort_order ASC, p.created_at ASC
          )
          FROM entry_photos p
          WHERE p.entry_id = e.id AND p.user_id = e.user_id
        ),
        '[]'::json
      ) AS photos
    FROM journal_entries e
    LEFT JOIN categories c ON c.id = e.category_id AND c.user_id = e.user_id
    WHERE ${whereClause}
    ORDER BY ${orderByClause}
    LIMIT $${idx} OFFSET $${idx + 1}
  `;

  const [countRes, dataRes] = await Promise.all([
    query<{ total: number }>(countSql, params),
    query<RawEntryRow>(dataSql, [...params, limit, offset]),
  ]);

  const total = countRes.rows[0]?.total ?? 0;
  const entries: JournalEntryItem[] = dataRes.rows.map((row) => ({
    ...row,
    photos: Array.isArray(row.photos) ? row.photos : [],
  }));

  return {
    entries,
    total,
    hasMore: offset + entries.length < total,
  };
}

export async function fetchSingleUserEntry(
  userId: string,
  entryId: string
): Promise<JournalEntryItem | null> {
  const res = await query<RawEntryRow>(
    `
    SELECT
      e.id,
      e.user_id,
      e.category_id,
      c.name AS category_name,
      c.slug AS category_slug,
      c.color_hex AS category_color,
      e.title,
      e.subtitle,
      e.body,
      TO_CHAR(e.entry_date, 'YYYY-MM-DD') AS entry_date,
      TO_CHAR(e.entry_time, 'HH24:MI') AS entry_time,
      e.time_of_day,
      e.is_favorite,
      e.google_event_id,
      e.created_at::text AS created_at,
      e.updated_at::text AS updated_at,
      COALESCE(
        (
          SELECT json_agg(
            json_build_object(
              'id', p.id,
              'entry_id', p.entry_id,
              'user_id', p.user_id,
              'blob_url', p.blob_url,
              'blob_pathname', p.blob_pathname,
              'mime_type', p.mime_type,
              'file_size_bytes', p.file_size_bytes,
              'sort_order', p.sort_order,
              'created_at', p.created_at::text
            )
            ORDER BY p.sort_order ASC, p.created_at ASC
          )
          FROM entry_photos p
          WHERE p.entry_id = e.id AND p.user_id = e.user_id
        ),
        '[]'::json
      ) AS photos
    FROM journal_entries e
    LEFT JOIN categories c ON c.id = e.category_id AND c.user_id = e.user_id
    WHERE e.id = $1::uuid AND e.user_id = $2::uuid
    LIMIT 1
    `,
    [entryId, userId]
  );

  const row = res.rows[0];
  if (!row) return null;
  return {
    ...row,
    photos: Array.isArray(row.photos) ? row.photos : [],
  };
}
