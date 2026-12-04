import { del } from '@vercel/blob';
import { NextRequest, NextResponse } from 'next/server';
import { handleApiError, isValidUuid } from '@/lib/api-error';
import { getAuthenticatedUser, verifySameOrigin } from '@/lib/auth';
import { query, runTransaction, type SqlTx } from '@/lib/db';
import { fetchSingleUserEntry } from '@/lib/entries-query';
import { getBlobToken } from '@/lib/env';
import { updateEntrySchema } from '@/lib/validation';

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: 'Permintaan tidak diizinkan.' }, { status: 403 });
  }

  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 });
    }

    const { id } = await context.params;
    if (!isValidUuid(id)) {
      return NextResponse.json({ error: 'ID catatan tidak valid.' }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return NextResponse.json(
        { error: 'Format payload JSON pembaruan tidak valid.' },
        { status: 400 }
      );
    }

    const parsed = updateEntrySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Data pembaruan tidak valid.' },
        { status: 400 }
      );
    }

    const data = parsed.data;
    if (data.photos) {
      for (const photo of data.photos) {
        if (!photo.blob_pathname.startsWith(`entries/${user.id}/`)) {
          return NextResponse.json(
            { error: 'Lampiran foto tidak valid untuk akun ini.' },
            { status: 403 }
          );
        }
      }
    }

    const existingEntry = await query<{ id: string }>(
      'SELECT id FROM journal_entries WHERE id = $1::uuid AND user_id = $2::uuid LIMIT 1',
      [id, user.id]
    );
    if (existingEntry.rows.length === 0) {
      return NextResponse.json(
        { error: 'Catatan jurnal tidak ditemukan.' },
        { status: 404 }
      );
    }

    if (data.category_id !== undefined && data.category_id !== null) {
      const catCheck = await query<{ id: string }>(
        'SELECT id FROM categories WHERE id = $1::uuid AND user_id = $2::uuid LIMIT 1',
        [data.category_id, user.id]
      );
      if (catCheck.rows.length === 0) {
        return NextResponse.json(
          { error: 'Kategori yang dipilih tidak ditemukan atau bukan milik akun Anda.' },
          { status: 400 }
        );
      }
    }

    const setClauses: string[] = ['updated_at = NOW()'];
    const values: unknown[] = [];
    let pIdx = 1;

    if (data.category_id !== undefined) {
      setClauses.push(`category_id = $${pIdx}::uuid`);
      values.push(data.category_id);
      pIdx += 1;
    }
    if (data.title !== undefined) {
      setClauses.push(`title = $${pIdx}`);
      values.push(data.title);
      pIdx += 1;
    }
    if (data.subtitle !== undefined) {
      setClauses.push(`subtitle = $${pIdx}`);
      values.push(data.subtitle);
      pIdx += 1;
    }
    if (data.body !== undefined) {
      setClauses.push(`body = $${pIdx}`);
      values.push(data.body);
      pIdx += 1;
    }
    if (data.entry_date !== undefined) {
      setClauses.push(`entry_date = $${pIdx}::date`);
      values.push(data.entry_date);
      pIdx += 1;
    }
    if (data.entry_time !== undefined) {
      setClauses.push(`entry_time = $${pIdx}::time`);
      values.push(data.entry_time);
      pIdx += 1;
    }
    if (data.time_of_day !== undefined) {
      setClauses.push(`time_of_day = $${pIdx}`);
      values.push(data.time_of_day);
      pIdx += 1;
    }
    if (data.mood !== undefined) {
      setClauses.push(`mood = $${pIdx}`);
      values.push(data.mood);
      pIdx += 1;
    }
    if (data.location_label !== undefined) {
      setClauses.push(`location_label = $${pIdx}`);
      values.push(data.location_label);
      pIdx += 1;
    }
    if (data.highlight !== undefined) {
      setClauses.push(`highlight = $${pIdx}`);
      values.push(data.highlight);
      pIdx += 1;
    }
    if (data.is_favorite !== undefined) {
      setClauses.push(`is_favorite = $${pIdx}`);
      values.push(data.is_favorite);
      pIdx += 1;
    }

    const removedBlobUrls: string[] = [];
    let existingPhotos: { id: string; blob_url: string; blob_pathname: string }[] = [];

    if (data.photos !== undefined) {
      const existingPhotosRes = await query<{
        id: string;
        blob_url: string;
        blob_pathname: string;
      }>(
        'SELECT id, blob_url, blob_pathname FROM entry_photos WHERE entry_id = $1::uuid AND user_id = $2::uuid',
        [id, user.id]
      );
      existingPhotos = existingPhotosRes.rows;
    }

    await runTransaction((tx: SqlTx) => {
      const ops = [
        tx.query(
          `UPDATE journal_entries
           SET ${setClauses.join(', ')}
           WHERE id = $${pIdx}::uuid AND user_id = $${pIdx + 1}::uuid`,
          [...values, id, user.id]
        ),
      ];

      if (data.photos !== undefined) {
        const incomingPathnames = new Set(data.photos.map((p) => p.blob_pathname));
        const existingByPathname = new Map(
          existingPhotos.map((row) => [row.blob_pathname, row])
        );

        for (const existingPhoto of existingPhotos) {
          if (!incomingPathnames.has(existingPhoto.blob_pathname)) {
            ops.push(
              tx.query(
                'DELETE FROM entry_photos WHERE id = $1::uuid AND user_id = $2::uuid',
                [existingPhoto.id, user.id]
              )
            );
            removedBlobUrls.push(existingPhoto.blob_url);
          }
        }

        for (let i = 0; i < data.photos.length; i += 1) {
          const photo = data.photos[i];
          const matched = existingByPathname.get(photo.blob_pathname);
          if (matched) {
            ops.push(
              tx.query(
                'UPDATE entry_photos SET sort_order = $1 WHERE id = $2::uuid AND user_id = $3::uuid',
                [i, matched.id, user.id]
              )
            );
          } else {
            ops.push(
              tx.query(
                `INSERT INTO entry_photos (
                   entry_id, user_id, blob_url, blob_pathname,
                   mime_type, file_size_bytes, sort_order
                 )
                 VALUES ($1::uuid, $2::uuid, $3, $4, $5, $6, $7)`,
                [
                  id,
                  user.id,
                  photo.blob_url,
                  photo.blob_pathname,
                  photo.mime_type,
                  photo.file_size_bytes,
                  i,
                ]
              )
            );
          }
        }
      }

      return ops;
    });

    if (removedBlobUrls.length > 0) {
      const token = getBlobToken();
      await del(removedBlobUrls, { token }).catch((err) => {
        console.error('[Blob cleanup warning]', err);
      });
    }

    const updated = await fetchSingleUserEntry(user.id, id);
    if (!updated) {
      return NextResponse.json(
        { error: 'Catatan jurnal tidak ditemukan setelah diperbarui.' },
        { status: 404 }
      );
    }

    return NextResponse.json({ entry: updated });
  } catch (error) {
    return handleApiError(error, 'Gagal memperbarui catatan jurnal.');
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: 'Permintaan tidak diizinkan.' }, { status: 403 });
  }

  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 });
    }

    const { id } = await context.params;
    if (!isValidUuid(id)) {
      return NextResponse.json({ error: 'ID catatan tidak valid.' }, { status: 400 });
    }

    const photosRes = await query<{ blob_url: string }>(
      `SELECT blob_url
       FROM entry_photos
       WHERE entry_id = $1::uuid AND user_id = $2::uuid`,
      [id, user.id]
    );

    const deleteRes = await query<{ id: string }>(
      `DELETE FROM journal_entries
       WHERE id = $1::uuid AND user_id = $2::uuid
       RETURNING id`,
      [id, user.id]
    );

    if (deleteRes.rows.length === 0) {
      return NextResponse.json({ error: 'Catatan jurnal tidak ditemukan.' }, { status: 404 });
    }

    const blobUrls = photosRes.rows.map((r) => r.blob_url);
    if (blobUrls.length > 0) {
      const token = getBlobToken();
      await del(blobUrls, { token }).catch((err) => {
        console.error('[Blob delete cleanup warning]', err);
      });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, 'Gagal menghapus catatan jurnal.');
  }
}
