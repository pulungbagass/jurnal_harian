import { NextResponse } from 'next/server';
import { ConfigError } from '@/lib/env';

function extractErrorCode(error: unknown): string | undefined {
  if (typeof error === 'object' && error !== null) {
    if ('code' in error && typeof (error as { code?: unknown }).code === 'string') {
      return (error as { code: string }).code;
    }
    if ('cause' in error) {
      return extractErrorCode((error as { cause?: unknown }).cause);
    }
  }
  return undefined;
}

export function handleApiError(error: unknown, fallbackMessage: string): NextResponse {
  if (error instanceof ConfigError) {
    return NextResponse.json({ error: error.message }, { status: 503 });
  }

  const code = extractErrorCode(error);
  const message = error instanceof Error ? error.message : String(error);

  if (code === '42P01') {
    return NextResponse.json(
      {
        error:
          'Tabel database belum dibuat. Jalankan isi file schema.sql di Neon SQL Editor terlebih dahulu.',
      },
      { status: 503 }
    );
  }

  if (code === '28P01' || code === '28000') {
    return NextResponse.json(
      {
        error:
          'Koneksi ke database Neon ditolak. Periksa kembali kredensial pada variabel DATABASE_URL.',
      },
      { status: 503 }
    );
  }

  if (code === '3D000') {
    return NextResponse.json(
      {
        error: 'Database yang dituju pada DATABASE_URL tidak ditemukan.',
      },
      { status: 503 }
    );
  }

  if (
    code === 'ENOTFOUND' ||
    code === 'ECONNREFUSED' ||
    code === 'ETIMEDOUT' ||
    message.includes('fetch failed') ||
    message.includes('Error connecting to database')
  ) {
    return NextResponse.json(
      {
        error:
          'Tidak dapat terhubung ke server database Neon. Periksa kembali DATABASE_URL dan koneksi jaringan server.',
      },
      { status: 503 }
    );
  }

  console.error('[API Error]', error);
  return NextResponse.json({ error: fallbackMessage }, { status: 500 });
}

export function isValidUuid(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    id
  );
}
