import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-error';
import { getAuthenticatedUser, verifySameOrigin } from '@/lib/auth';
import { query } from '@/lib/db';
import { categorySchema, slugifyCategoryName } from '@/lib/validation';
import type { CategoryItem } from '@/types/journal';

export async function GET() {
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 });
    }

    const res = await query<CategoryItem>(
      `SELECT id, user_id, name, slug, color_hex, is_default, created_at::text
       FROM categories
       WHERE user_id = $1::uuid
       ORDER BY is_default DESC, name ASC`,
      [user.id]
    );

    return NextResponse.json({ categories: res.rows });
  } catch (error) {
    return handleApiError(error, 'Gagal memuat daftar kategori.');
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
    const parsed = categorySchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message ?? 'Data kategori tidak valid.' },
        { status: 400 }
      );
    }

    const { name, color_hex } = parsed.data;
    const baseSlug = slugifyCategoryName(name);

    const existingSlug = await query<{ slug: string }>(
      `SELECT slug FROM categories WHERE user_id = $1::uuid AND slug LIKE $2`,
      [user.id, `${baseSlug}%`]
    );

    let finalSlug = baseSlug;
    if (existingSlug.rows.some((r) => r.slug === baseSlug)) {
      let suffix = 2;
      while (existingSlug.rows.some((r) => r.slug === `${baseSlug}-${suffix}`)) {
        suffix += 1;
      }
      finalSlug = `${baseSlug}-${suffix}`;
    }

    const res = await query<CategoryItem>(
      `INSERT INTO categories (user_id, name, slug, color_hex, is_default)
       VALUES ($1::uuid, $2, $3, $4, FALSE)
       RETURNING id, user_id, name, slug, color_hex, is_default, created_at::text`,
      [user.id, name, finalSlug, color_hex ?? '#64748B']
    );

    return NextResponse.json({ category: res.rows[0] }, { status: 201 });
  } catch (error) {
    return handleApiError(error, 'Gagal menambahkan kategori baru.');
  }
}
