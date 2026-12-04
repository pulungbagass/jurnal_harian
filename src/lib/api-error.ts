import { NextResponse } from 'next/server';
import { ZodError } from 'zod';
import { ConfigError } from '@/lib/env';

interface PgErrorInfo {
  code?: string;
  constraint?: string;
  column?: string;
  table?: string;
  detail?: string;
  message?: string;
}

function extractPgErrorInfo(error: unknown, depth = 0): PgErrorInfo {
  if (depth > 4 || typeof error !== 'object' || error === null) {
    return {};
  }

  const errObj = error as Record<string, unknown>;
  const current: PgErrorInfo = {
    code: typeof errObj.code === 'string' ? errObj.code : undefined,
    constraint: typeof errObj.constraint === 'string' ? errObj.constraint : undefined,
    column: typeof errObj.column === 'string' ? errObj.column : undefined,
    table: typeof errObj.table === 'string' ? errObj.table : undefined,
    detail: typeof errObj.detail === 'string' ? errObj.detail : undefined,
    message: typeof errObj.message === 'string' ? errObj.message : undefined,
  };

  if ('cause' in errObj && errObj.cause) {
    const nested = extractPgErrorInfo(errObj.cause, depth + 1);
    return {
      code: current.code ?? nested.code,
      constraint: current.constraint ?? nested.constraint,
      column: current.column ?? nested.column,
      table: current.table ?? nested.table,
      detail: current.detail ?? nested.detail,
      message: current.message ?? nested.message,
    };
  }

  return current;
}

export function handleApiError(error: unknown, fallbackMessage: string): NextResponse {
  if (error instanceof ConfigError) {
    return NextResponse.json({ error: error.message }, { status: 503 });
  }

  if (error instanceof ZodError) {
    return NextResponse.json(
      { error: error.issues[0]?.message ?? 'Data yang dikirim tidak valid.' },
      { status: 400 }
    );
  }

  const pgInfo = extractPgErrorInfo(error);
  const code = pgInfo.code;
  const message = pgInfo.message ?? (error instanceof Error ? error.message : String(error));
  const constraint = pgInfo.constraint ?? '';

  if (code === '42P01') {
    return NextResponse.json(
      {
        error:
          'Tabel database belum dibuat. Jalankan isi file schema.sql di Neon SQL Editor terlebih dahulu.',
      },
      { status: 503 }
    );
  }

  if (code === '42703') {
    return NextResponse.json(
      {
        error:
          'Kolom database belum sinkron dengan versi aplikasi terbaru. Jalankan ulang file schema.sql di Neon SQL Editor.',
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

  if (code === '23514') {
    if (constraint.includes('mood') || message.toLowerCase().includes('mood')) {
      return NextResponse.json(
        {
          error:
            'Nilai suasana hati ditolak oleh constraint database. Jalankan ulang file schema.sql di Neon SQL Editor untuk menyelaraskan constraint chk_entries_mood.',
        },
        { status: 400 }
      );
    }
    if (constraint.includes('time_of_day') || message.toLowerCase().includes('time_of_day')) {
      return NextResponse.json(
        {
          error:
            'Waktu kejadian tidak valid. Pilih salah satu dari Pagi, Siang, Sore, atau Malam.',
        },
        { status: 400 }
      );
    }
    if (
      constraint.includes('session_timeout') ||
      constraint.includes('auto_logout') ||
      message.toLowerCase().includes('session_timeout')
    ) {
      return NextResponse.json(
        { error: 'Batas waktu sesi otomatis harus berada di antara 1 hingga 24 jam.' },
        { status: 400 }
      );
    }
    return NextResponse.json(
      {
        error: constraint
          ? `Data tidak memenuhi aturan constraint database (${constraint}).`
          : 'Data tidak memenuhi aturan validasi database.',
      },
      { status: 400 }
    );
  }

  if (code === '23503') {
    if (constraint.includes('category') || message.toLowerCase().includes('category')) {
      return NextResponse.json(
        { error: 'Kategori yang dipilih tidak ditemukan atau sudah dihapus.' },
        { status: 400 }
      );
    }
    if (constraint.includes('user') || message.toLowerCase().includes('users')) {
      return NextResponse.json(
        { error: 'Akun sesi tidak ditemukan di database. Silakan keluar lalu masuk kembali.' },
        { status: 401 }
      );
    }
    return NextResponse.json(
      { error: 'Referensi data terkait tidak ditemukan di database.' },
      { status: 400 }
    );
  }

  if (code === '23502') {
    const colLabel = pgInfo.column ? ` (${pgInfo.column})` : '';
    return NextResponse.json(
      { error: `Kolom wajib${colLabel} tidak boleh kosong.` },
      { status: 400 }
    );
  }

  if (code === '23505') {
    return NextResponse.json(
      { error: 'Data duplikat sudah tercatat di database.' },
      { status: 409 }
    );
  }

  if (code === '22P02') {
    return NextResponse.json(
      {
        error:
          'Format nilai tidak valid untuk kolom database (misalnya format UUID atau angka).',
      },
      { status: 400 }
    );
  }

  if (code === '22001') {
    return NextResponse.json(
      { error: 'Panjang teks melebihi batas karakter maksimal kolom database.' },
      { status: 400 }
    );
  }

  if (code === '22007' || code === '22008') {
    return NextResponse.json(
      { error: 'Format tanggal atau jam tidak valid untuk disimpan ke database.' },
      { status: 400 }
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

  console.error('[API Error]', {
    code,
    constraint,
    column: pgInfo.column,
    table: pgInfo.table,
    detail: pgInfo.detail,
    error,
  });

  const suffix = code ? ` (Kode: ${code})` : '';
  return NextResponse.json({ error: `${fallbackMessage}${suffix}` }, { status: 500 });
}

export function isValidUuid(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    id
  );
}
