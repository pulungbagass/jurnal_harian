import { query } from '@/lib/db';
import type {
  EntryMood,
  EntryPhotoItem,
  JournalEntryItem,
  TimeOfDay,
  WritingStats,
} from '@/types/journal';

export interface EntryQueryFilters {
  userId: string;
  date?: string;
  month?: string; // YYYY-MM
  from?: string;
  to?: string;
  timeOfDay?: TimeOfDay;
  mood?: EntryMood;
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
  mood: EntryMood | null;
  location_label: string | null;
  highlight: string | null;
  is_favorite: boolean;
  google_event_id: string | null;
  created_at: string;
  updated_at: string;
  photos: EntryPhotoItem[] | null;
}

const ENTRY_SELECT_FIELDS = `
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
  e.mood,
  e.location_label,
  e.highlight,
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
`;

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

  if (filters.mood) {
    conditions.push(`e.mood = $${idx}`);
    params.push(filters.mood);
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
        OR COALESCE(e.location_label, '') ILIKE $${idx + 1}
        OR COALESCE(e.highlight, '') ILIKE $${idx + 1}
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
    SELECT ${ENTRY_SELECT_FIELDS}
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
    SELECT ${ENTRY_SELECT_FIELDS}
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

export async function fetchOnThisDayEntries(
  userId: string,
  todayDate: string
): Promise<JournalEntryItem[]> {
  const res = await query<RawEntryRow>(
    `
    SELECT ${ENTRY_SELECT_FIELDS}
    FROM journal_entries e
    LEFT JOIN categories c ON c.id = e.category_id AND c.user_id = e.user_id
    WHERE e.user_id = $1::uuid
      AND EXTRACT(MONTH FROM e.entry_date) = EXTRACT(MONTH FROM $2::date)
      AND EXTRACT(DAY FROM e.entry_date) = EXTRACT(DAY FROM $2::date)
      AND e.entry_date < $2::date
    ORDER BY e.entry_date DESC, e.created_at DESC
    LIMIT 10
    `,
    [userId, todayDate]
  );

  return res.rows.map((row) => ({
    ...row,
    photos: Array.isArray(row.photos) ? row.photos : [],
  }));
}

function shiftDateString(dateStr: string, deltaDays: number): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + deltaDays));
  const yyyy = dt.getUTCFullYear();
  const mm = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(dt.getUTCDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
}

export async function fetchWritingStats(
  userId: string,
  todayDate: string
): Promise<WritingStats> {
  const currentMonthStart = `${todayDate.slice(0, 7)}-01`;

  const [datesRes, countsRes] = await Promise.all([
    query<{ entry_date: string }>(
      `SELECT DISTINCT TO_CHAR(entry_date, 'YYYY-MM-DD') AS entry_date
       FROM journal_entries
       WHERE user_id = $1::uuid AND entry_date <= $2::date
       ORDER BY entry_date DESC
       LIMIT 400`,
      [userId, todayDate]
    ),
    query<{ month_count: number; total_count: number }>(
      `SELECT
         COUNT(*) FILTER (
           WHERE entry_date >= $2::date AND entry_date < ($2::date + INTERVAL '1 month')
         )::int AS month_count,
         COUNT(*)::int AS total_count
       FROM journal_entries
       WHERE user_id = $1::uuid`,
      [userId, currentMonthStart]
    ),
  ]);

  const dateSet = new Set(datesRes.rows.map((r) => r.entry_date));
  let streakDays = 0;

  let cursorDate: string | null = null;
  if (dateSet.has(todayDate)) {
    cursorDate = todayDate;
  } else {
    const yesterday = shiftDateString(todayDate, -1);
    if (dateSet.has(yesterday)) {
      cursorDate = yesterday;
    }
  }

  while (cursorDate && dateSet.has(cursorDate)) {
    streakDays += 1;
    cursorDate = shiftDateString(cursorDate, -1);
  }

  return {
    streakDays,
    monthCount: countsRes.rows[0]?.month_count ?? 0,
    totalCount: countsRes.rows[0]?.total_count ?? 0,
  };
}

export async function fetchAllUserEntriesForExport(
  userId: string
): Promise<JournalEntryItem[]> {
  const res = await query<RawEntryRow>(
    `
    SELECT ${ENTRY_SELECT_FIELDS}
    FROM journal_entries e
    LEFT JOIN categories c ON c.id = e.category_id AND c.user_id = e.user_id
    WHERE e.user_id = $1::uuid
    ORDER BY e.entry_date DESC, e.created_at DESC
    `,
    [userId]
  );

  return res.rows.map((row) => ({
    ...row,
    photos: Array.isArray(row.photos) ? row.photos : [],
  }));
}
