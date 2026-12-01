import { NextRequest, NextResponse } from 'next/server';
import { handleApiError, isValidUuid } from '@/lib/api-error';
import { getAuthenticatedUser, verifySameOrigin } from '@/lib/auth';
import { query } from '@/lib/db';
import { categorySchema } from '@/lib/validation';
import type { CategoryItem } from '@/types/journal';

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
      return NextResponse.json({ error: 'ID kategori tidak valid.' }, { status: 400 });
    }

    const body = await request.json().catch(() => null);
    const parsed = categorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Data kategori tidak valid.' },
        { status: 400 }
      );
    }

    const res = await query<CategoryItem>(
      `UPDATE categories
       SET name = $1, color_hex = $2
       WHERE id = $3::uuid AND user_id = $4::uuid
       RETURNING id, user_id, name, slug, color_hex, is_default, created_at::text`,
      [parsed.data.name, parsed.data.color_hex ?? null, id, user.id]
    );

    if (res.rows.length === 0) {
      return NextResponse.json({ error: 'Kategori tidak ditemukan.' }, { status: 404 });
    }

    return NextResponse.json({ category: res.rows[0] });
  } catch (error) {
    return handleApiError(error, 'Gagal memperbarui kategori.');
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
      return NextResponse.json({ error: 'ID kategori tidak valid.' }, { status: 400 });
    }

    const res = await query<{ id: string }>(
      `DELETE FROM categories
       WHERE id = $1::uuid AND user_id = $2::uuid
       RETURNING id`,
      [id, user.id]
    );

    if (res.rows.length === 0) {
      return NextResponse.json({ error: 'Kategori tidak ditemukan.' }, { status: 404 });
    }

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, 'Gagal menghapus kategori.');
  }
}
