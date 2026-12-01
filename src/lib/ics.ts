import { TIME_OF_DAY_META } from '@/lib/time';
import type {
  ExternalCalendarEvent,
  JournalEntryItem,
  SyncMode,
  TimeOfDay,
} from '@/types/journal';

function escapeIcsText(value: string): string {
  return value
    .replace(/\\/g, '\\\\')
    .replace(/\r\n|\r|\n/g, '\\n')
    .replace(/;/g, '\\;')
    .replace(/,/g, '\\,');
}

function foldIcsLine(line: string): string {
  const maxBytes = 74;
  if (Buffer.byteLength(line, 'utf8') <= maxBytes) {
    return line;
  }
  const chunks: string[] = [];
  let current = '';
  for (const char of line) {
    const candidate = current + char;
    if (Buffer.byteLength(candidate, 'utf8') > maxBytes) {
      chunks.push(current);
      current = ` ${char}`;
    } else {
      current = candidate;
    }
  }
  if (current) chunks.push(current);
  return chunks.join('\r\n');
}

function formatUtcTimestamp(date: Date): string {
  const yyyy = date.getUTCFullYear();
  const mm = String(date.getUTCMonth() + 1).padStart(2, '0');
  const dd = String(date.getUTCDate()).padStart(2, '0');
  const hh = String(date.getUTCHours()).padStart(2, '0');
  const min = String(date.getUTCMinutes()).padStart(2, '0');
  const ss = String(date.getUTCSeconds()).padStart(2, '0');
  return `${yyyy}${mm}${dd}T${hh}${min}${ss}Z`;
}

function defaultHourForTimeOfDay(tod: TimeOfDay): string {
  switch (tod) {
    case 'morning':
      return '08:00';
    case 'afternoon':
      return '13:00';
    case 'evening':
      return '17:00';
    case 'night':
      return '20:30';
  }
}

function addMinutesToDateTime(dateStr: string, timeStr: string, minutesToAdd: number): {
  compact: string;
} {
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d, hh, mm, 0));
  dt.setUTCMinutes(dt.getUTCMinutes() + minutesToAdd);
  const yyyy = dt.getUTCFullYear();
  const mon = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const day = String(dt.getUTCDate()).padStart(2, '0');
  const hour = String(dt.getUTCHours()).padStart(2, '0');
  const min = String(dt.getUTCMinutes()).padStart(2, '0');
  return { compact: `${yyyy}${mon}${day}T${hour}${min}00` };
}

function nextDayCompact(dateStr: string): string {
  const [y, m, d] = dateStr.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + 1, 0, 0, 0));
  const yyyy = dt.getUTCFullYear();
  const mon = String(dt.getUTCMonth() + 1).padStart(2, '0');
  const day = String(dt.getUTCDate()).padStart(2, '0');
  return `${yyyy}${mon}${day}`;
}

export function generateIcsFeed(options: {
  entries: JournalEntryItem[];
  syncMode: SyncMode;
  timezone: string;
  userName: string;
}): string {
  const { entries, syncMode, timezone, userName } = options;
  const nowStamp = formatUtcTimestamp(new Date());

  const lines: string[] = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Jurnal Harian//Personal Diary//ID',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    `X-WR-CALNAME:${escapeIcsText(`Jurnal Harian — ${userName}`)}`,
    `X-WR-TIMEZONE:${escapeIcsText(timezone)}`,
  ];

  if (syncMode === 'daily_summary') {
    const byDate = new Map<string, JournalEntryItem[]>();
    for (const entry of entries) {
      const list = byDate.get(entry.entry_date) ?? [];
      list.push(entry);
      byDate.set(entry.entry_date, list);
    }

    for (const [dateStr, dayEntries] of byDate.entries()) {
      const compactDate = dateStr.replace(/-/g, '');
      const endDate = nextDayCompact(dateStr);
      const summaryTitle = `Jurnal Harian (${dayEntries.length} catatan)`;
      const descriptionParts = dayEntries.map((item) => {
        const todLabel = TIME_OF_DAY_META[item.time_of_day].label;
        const timePart = item.entry_time ? `${todLabel} ${item.entry_time}` : todLabel;
        const header = item.title
          ? `[${timePart}] ${item.title}`
          : `[${timePart}]`;
        const sub = item.subtitle ? ` — ${item.subtitle}` : '';
        return `${header}${sub}\n${item.body}`;
      });

      lines.push('BEGIN:VEVENT');
      lines.push(`UID:jurnal-daily-${compactDate}@jurnalharian.app`);
      lines.push(`DTSTAMP:${nowStamp}`);
      lines.push(`DTSTART;VALUE=DATE:${compactDate}`);
      lines.push(`DTEND;VALUE=DATE:${endDate}`);
      lines.push(`SUMMARY:${escapeIcsText(summaryTitle)}`);
      lines.push(`DESCRIPTION:${escapeIcsText(descriptionParts.join('\n\n---\n\n'))}`);
      lines.push('END:VEVENT');
    }
  } else {
    for (const entry of entries) {
      const todLabel = TIME_OF_DAY_META[entry.time_of_day].label;
      const effectiveTime = entry.entry_time ?? defaultHourForTimeOfDay(entry.time_of_day);
      const startCompact = `${entry.entry_date.replace(/-/g, '')}T${effectiveTime.replace(':', '')}00`;
      const { compact: endCompact } = addMinutesToDateTime(entry.entry_date, effectiveTime, 30);

      const summary = entry.title?.trim()
        ? entry.title.trim()
        : `Catatan ${todLabel}${entry.category_name ? ` (${entry.category_name})` : ''}`;

      const descParts: string[] = [];
      if (entry.subtitle?.trim()) {
        descParts.push(entry.subtitle.trim());
      }
      descParts.push(entry.body);
      if (entry.category_name) {
        descParts.push(`Kategori: ${entry.category_name}`);
      }

      lines.push('BEGIN:VEVENT');
      lines.push(`UID:jurnal-${entry.id}@jurnalharian.app`);
      lines.push(`DTSTAMP:${nowStamp}`);
      lines.push(`DTSTART;TZID=${timezone}:${startCompact}`);
      lines.push(`DTEND;TZID=${timezone}:${endCompact}`);
      lines.push(`SUMMARY:${escapeIcsText(summary)}`);
      lines.push(`DESCRIPTION:${escapeIcsText(descParts.join('\n\n'))}`);
      if (entry.category_name) {
        lines.push(`CATEGORIES:${escapeIcsText(entry.category_name)}`);
      }
      lines.push('END:VEVENT');
    }
  }

  lines.push('END:VCALENDAR');
  return lines.map(foldIcsLine).join('\r\n') + '\r\n';
}

function unescapeIcsText(value: string): string {
  return value
    .replace(/\\n/gi, '\n')
    .replace(/\\,/g, ',')
    .replace(/\\;/g, ';')
    .replace(/\\\\/g, '\\');
}

function parseIcsDateValue(
  rawValue: string,
  targetTimezone: string
): { date: string; time: string | null; isAllDay: boolean } | null {
  const clean = rawValue.trim();
  // All-day: YYYYMMDD
  const dateOnlyMatch = clean.match(/^(\d{4})(\d{2})(\d{2})$/);
  if (dateOnlyMatch) {
    return {
      date: `${dateOnlyMatch[1]}-${dateOnlyMatch[2]}-${dateOnlyMatch[3]}`,
      time: null,
      isAllDay: true,
    };
  }

  // DateTime: YYYYMMDDTHHMMSS(Z?)
  const dtMatch = clean.match(/^(\d{4})(\d{2})(\d{2})T(\d{2})(\d{2})(\d{2})(Z?)$/);
  if (!dtMatch) return null;

  const [, y, m, d, hh, min, ss, isUtc] = dtMatch;
  if (isUtc === 'Z') {
    const utcDate = new Date(
      Date.UTC(
        Number(y),
        Number(m) - 1,
        Number(d),
        Number(hh),
        Number(min),
        Number(ss)
      )
    );
    let tz = targetTimezone;
    try {
      Intl.DateTimeFormat('en-CA', { timeZone: tz }).format(utcDate);
    } catch {
      tz = 'Asia/Jakarta';
    }
    const localDate = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
    }).format(utcDate);
    const localParts = new Intl.DateTimeFormat('en-GB', {
      timeZone: tz,
      hour: '2-digit',
      minute: '2-digit',
      hour12: false,
    }).formatToParts(utcDate);
    const lHour = localParts.find((p) => p.type === 'hour')?.value ?? hh;
    const lMin = localParts.find((p) => p.type === 'minute')?.value ?? min;
    return {
      date: localDate,
      time: `${lHour === '24' ? '00' : lHour}:${lMin}`,
      isAllDay: false,
    };
  }

  return {
    date: `${y}-${m}-${d}`,
    time: `${hh}:${min}`,
    isAllDay: false,
  };
}

export function parseExternalIcsEvents(
  rawIcs: string,
  targetTimezone = 'Asia/Jakarta'
): ExternalCalendarEvent[] {
  // Unfold CRLF + space/tab lines per RFC 5545
  const unfolded = rawIcs.replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '');
  const lines = unfolded.split(/\r\n|\n|\r/);

  const events: ExternalCalendarEvent[] = [];
  let inEvent = false;
  let current: Record<string, string> = {};

  for (const line of lines) {
    if (line === 'BEGIN:VEVENT') {
      inEvent = true;
      current = {};
      continue;
    }
    if (line === 'END:VEVENT') {
      inEvent = false;
      const startRaw = current['DTSTART'];
      if (startRaw) {
        const parsedStart = parseIcsDateValue(startRaw, targetTimezone);
        if (parsedStart) {
          const parsedEnd = current['DTEND']
            ? parseIcsDateValue(current['DTEND'], targetTimezone)
            : null;
          events.push({
            uid: current['UID'] || `${parsedStart.date}-${events.length}`,
            summary: unescapeIcsText(current['SUMMARY'] || 'Agenda Tanpa Judul'),
            description: current['DESCRIPTION']
              ? unescapeIcsText(current['DESCRIPTION'])
              : null,
            location: current['LOCATION']
              ? unescapeIcsText(current['LOCATION'])
              : null,
            date: parsedStart.date,
            startTime: parsedStart.time,
            endTime: parsedEnd?.time ?? null,
            isAllDay: parsedStart.isAllDay,
          });
        }
      }
      current = {};
      continue;
    }

    if (!inEvent) continue;
    const colonIdx = line.indexOf(':');
    if (colonIdx === -1) continue;
    const rawKey = line.slice(0, colonIdx);
    const propName = rawKey.split(';')[0]?.toUpperCase();
    const propValue = line.slice(colonIdx + 1);
    if (propName && !(propName in current)) {
      current[propName] = propValue;
    }
  }

  return events;
}
