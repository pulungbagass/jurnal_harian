import crypto from 'node:crypto';
import { del, put } from '@vercel/blob';
import { NextRequest, NextResponse } from 'next/server';
import { z } from 'zod';
import { handleApiError } from '@/lib/api-error';
import { getAuthenticatedUser, verifySameOrigin } from '@/lib/auth';
import { getBlobToken } from '@/lib/env';

const ALLOWED_MIME_TYPES = new Map<string, string>([
  ['image/jpeg', 'jpg'],
  ['image/png', 'png'],
  ['image/webp', 'webp'],
]);

const MAX_FILE_SIZE_BYTES = 2 * 1024 * 1024; // 2MB

function detectImageSignature(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 12) return false;
  if (mimeType === 'image/jpeg') {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === 'image/png') {
    return (
      buffer[0] === 0x89 &&
      buffer[1] === 0x50 &&
      buffer[2] === 0x4e &&
      buffer[3] === 0x47
    );
  }
  if (mimeType === 'image/webp') {
    const riff = buffer.subarray(0, 4).toString('ascii');
    const webp = buffer.subarray(8, 12).toString('ascii');
    return riff === 'RIFF' && webp === 'WEBP';
  }
  return false;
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

    const token = getBlobToken();
    const formData = await request.formData();
    const file = formData.get('file');

    if (!(file instanceof File)) {
      return NextResponse.json(
        { error: 'Berkas foto tidak ditemukan.' },
        { status: 400 }
      );
    }

    const ext = ALLOWED_MIME_TYPES.get(file.type);
    if (!ext) {
      return NextResponse.json(
        { error: 'Format foto hanya mendukung JPG, PNG, atau WebP.' },
        { status: 400 }
      );
    }

    if (file.size <= 0 || file.size > MAX_FILE_SIZE_BYTES) {
      return NextResponse.json(
        { error: 'Ukuran foto maksimal 2MB setelah kompresi.' },
        { status: 400 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    if (!detectImageSignature(buffer, file.type)) {
      return NextResponse.json(
        { error: 'Isi berkas gambar tidak valid atau rusak.' },
        { status: 400 }
      );
    }

    const pathname = `entries/${user.id}/${crypto.randomUUID()}.${ext}`;
    const blob = await put(pathname, buffer, {
      access: 'public',
      contentType: file.type,
      token,
    });

    return NextResponse.json(
      {
        blob_url: blob.url,
        blob_pathname: blob.pathname,
        mime_type: file.type,
        file_size_bytes: file.size,
      },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error, 'Gagal mengunggah foto ke penyimpanan.');
  }
}

const deleteDraftSchema = z.object({
  blob_url: z.string().url(),
  blob_pathname: z.string().min(1),
});

export async function DELETE(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: 'Permintaan tidak diizinkan.' }, { status: 403 });
  }

  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 });
    }

    const body = await request.json().catch(() => null);
    const parsed = deleteDraftSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json({ error: 'Data foto tidak valid.' }, { status: 400 });
    }

    if (!parsed.data.blob_pathname.startsWith(`entries/${user.id}/`)) {
      return NextResponse.json(
        { error: 'Anda tidak memiliki izin untuk menghapus foto ini.' },
        { status: 403 }
      );
    }

    const token = getBlobToken();
    await del(parsed.data.blob_url, { token });

    return NextResponse.json({ ok: true });
  } catch (error) {
    return handleApiError(error, 'Gagal menghapus foto.');
  }
}
