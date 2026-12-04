import { NextRequest, NextResponse } from 'next/server';
import { handleApiError } from '@/lib/api-error';
import { getAuthenticatedUser } from '@/lib/auth';
import { fetchAllUserEntriesForExport } from '@/lib/entries-query';
import { MOOD_META } from '@/lib/journal-meta';
import {
  TIME_OF_DAY_META,
  formatIndonesianDate,
  getLocalDateAndTime,
} from '@/lib/time';
import type { JournalEntryItem } from '@/types/journal';

function buildMarkdownArchive(
  userName: string,
  userEmail: string,
  timezone: string,
  exportedDate: string,
  entries: JournalEntryItem[]
): string {
  const lines: string[] = [
    '# Arsip Jurnal Harian',
    '',
    `- **Pemilik**: ${userName} (${userEmail})`,
    `- **Zona Waktu**: ${timezone}`,
    `- **Tanggal Ekspor**: ${formatIndonesianDate(exportedDate)}`,
    `- **Total Catatan**: ${entries.length}`,
    '',
    '---',
    '',
  ];

  if (entries.length === 0) {
    lines.push('_Belum ada catatan jurnal yang tersimpan pada akun ini._');
    return lines.join('\n');
  }

  for (const entry of entries) {
    const titleText = entry.title?.trim() || 'Catatan Tanpa Judul';
    const sessionLabel = TIME_OF_DAY_META[entry.time_of_day]?.label ?? entry.time_of_day;
    const moodLabel = entry.mood ? MOOD_META[entry.mood]?.label : null;

    lines.push(`## ${entry.entry_date} — ${titleText}`);
    lines.push('');

    const metaParts: string[] = [
      `Tanggal: ${formatIndonesianDate(entry.entry_date)}`,
      `Sesi: ${sessionLabel}${entry.entry_time ? ` (${entry.entry_time})` : ''}`,
    ];
    if (entry.category_name) metaParts.push(`Kategori: ${entry.category_name}`);
    if (moodLabel) metaParts.push(`Suasana: ${moodLabel}`);
    if (entry.location_label) metaParts.push(`Lokasi: ${entry.location_label}`);
    if (entry.is_favorite) metaParts.push('Favorit: Ya');

    lines.push(metaParts.map((m) => `- ${m}`).join('\n'));
    lines.push('');

    if (entry.subtitle?.trim()) {
      lines.push(`*${entry.subtitle.trim()}*`);
      lines.push('');
    }

    if (entry.highlight?.trim()) {
      lines.push(`> **Sorotan momen:** ${entry.highlight.trim()}`);
      lines.push('');
    }

    lines.push(entry.body.trim());
    lines.push('');

    if (entry.photos.length > 0) {
      lines.push('**Lampiran Foto:**');
      for (const photo of entry.photos) {
        lines.push(`- ${photo.blob_url}`);
      }
      lines.push('');
    }

    lines.push('---');
    lines.push('');
  }

  return lines.join('\n');
}

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthenticatedUser();
    if (!user) {
      return NextResponse.json({ error: 'Silakan masuk terlebih dahulu.' }, { status: 401 });
    }

    const formatParam = request.nextUrl.searchParams.get('format')?.toLowerCase();
    const format = formatParam === 'markdown' || formatParam === 'md' ? 'markdown' : 'json';

    const [entries, localNow] = await Promise.all([
      fetchAllUserEntriesForExport(user.id),
      Promise.resolve(getLocalDateAndTime(user.timezone)),
    ]);

    if (format === 'markdown') {
      const markdown = buildMarkdownArchive(
        user.name,
        user.email,
        user.timezone,
        localNow.date,
        entries
      );
      return new NextResponse(markdown, {
        status: 200,
        headers: {
          'Content-Type': 'text/markdown; charset=utf-8',
          'Content-Disposition': `attachment; filename="arsip-jurnal-harian-${localNow.date}.md"`,
          'Cache-Control': 'no-store',
        },
      });
    }

    const payload = {
      exported_at: new Date().toISOString(),
      local_date: localNow.date,
      user: {
        name: user.name,
        email: user.email,
        timezone: user.timezone,
      },
      total_entries: entries.length,
      entries,
    };

    return new NextResponse(JSON.stringify(payload, null, 2), {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Content-Disposition': `attachment; filename="arsip-jurnal-harian-${localNow.date}.json"`,
        'Cache-Control': 'no-store',
      },
    });
  } catch (error) {
    return handleApiError(error, 'Gagal mengekspor arsip jurnal pribadi.');
  }
}
