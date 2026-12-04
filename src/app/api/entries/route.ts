import crypto from 'node:crypto';
import { NextRequest, NextResponse } from 'next/server';
import { handleApiError, isValidUuid } from '@/lib/api-error';
import { getAuthenticatedUser, verifySameOrigin } from '@/lib/auth';
import { query, runTransaction } from '@/lib/db';
import { fetchSingleUserEntry, fetchUserEntries } from '@/lib/entries-query';
import { createEntrySchema, moodEnum, timeOfDayEnum } from '@/lib/validation';

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 });
    }

    const sp = request.nextUrl.searchParams;
    const date = sp.get('date') || undefined;
    const month = sp.get('month') || undefined;
    const from = sp.get('from') || undefined;
    const to = sp.get('to') || undefined;
    const rawTod = sp.get('time_of_day');
    const todParsed = rawTod ? timeOfDayEnum.safeParse(rawTod) : null;
    const timeOfDay = todParsed?.success ? todParsed.data : undefined;

    const rawMood = sp.get('mood');
    const moodParsed = rawMood ? moodEnum.safeParse(rawMood) : null;
    const mood = moodParsed?.success ? moodParsed.data : undefined;

    const rawCategory = sp.get('category_id');
    const categoryId = rawCategory && isValidUuid(rawCategory) ? rawCategory : undefined;

    const favorite = sp.get('favorite') === 'true';
    const q = sp.get('q') || undefined;
    const page = Number.parseInt(sp.get('page') ?? '1', 10) || 1;
    const limit = Number.parseInt(sp.get('limit') ?? '20', 10) || 20;
    const sortMode =
      sp.get('sort') === 'daily_asc' ? 'daily_asc' : 'chronological_desc';

    const result = await fetchUserEntries({
      userId: user.id,
      date,
      month,
      from,
      to,
      timeOfDay,
      mood,
      categoryId,
      favorite,
      q,
      page,
      limit,
      sortMode,
    });

    return NextResponse.json(result);
  } catch (error) {
    return handleApiError(error, 'Gagal memuat catatan jurnal.');
  }
}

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
    const parsed = createEntrySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Data entri jurnal tidak valid.' },
        { status: 400 }
      );
    }

    const data = parsed.data;
    for (const photo of data.photos) {
      if (!photo.blob_pathname.startsWith(`entries/${user.id}/`)) {
        return NextResponse.json(
          { error: 'Lampiran foto tidak valid untuk akun ini.' },
          { status: 403 }
        );
      }
    }

    if (data.category_id) {
      const catCheck = await query<{ id: string }>(
        'SELECT id FROM categories WHERE id = $1::uuid AND user_id = $2::uuid LIMIT 1',
        [data.category_id, user.id]
      );
      if (catCheck.rows.length === 0) {
        return NextResponse.json(
          { error: 'Kategori yang dipilih tidak ditemukan.' },
          { status: 400 }
        );
      }
    }

    const entryId = crypto.randomUUID();

    await runTransaction((tx) => [
      tx.query(
        `INSERT INTO journal_entries (
           id, user_id, category_id, title, subtitle, body,
           entry_date, entry_time, time_of_day, mood, location_label, highlight, is_favorite
         )
         VALUES ($1::uuid, $2::uuid, $3::uuid, $4, $5, $6, $7::date, $8::time, $9, $10, $11, $12, $13)`,
        [
          entryId,
          user.id,
          data.category_id ?? null,
          data.title && data.title.length > 0 ? data.title : null,
          data.subtitle && data.subtitle.length > 0 ? data.subtitle : null,
          data.body,
          data.entry_date,
          data.entry_time ?? null,
          data.time_of_day,
          data.mood ?? null,
          data.location_label && data.location_label.length > 0 ? data.location_label : null,
          data.highlight && data.highlight.length > 0 ? data.highlight : null,
          data.is_favorite ?? false,
        ]
      ),
      ...data.photos.map((photo, idx) =>
        tx.query(
          `INSERT INTO entry_photos (
             entry_id, user_id, blob_url, blob_pathname,
             mime_type, file_size_bytes, sort_order
           )
           VALUES ($1::uuid, $2::uuid, $3, $4, $5, $6, $7)`,
          [
            entryId,
            user.id,
            photo.blob_url,
            photo.blob_pathname,
            photo.mime_type,
            photo.file_size_bytes,
            idx,
          ]
        )
      ),
    ]);

    const entry = await fetchSingleUserEntry(user.id, entryId);
    return NextResponse.json({ entry }, { status: 201 });
  } catch (error) {
    return handleApiError(error, 'Gagal menyimpan catatan jurnal.');
  }
}
