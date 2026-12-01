import { NextResponse } from 'next/server';
import { ConfigError } from '@/lib/env';

export function handleApiError(error: unknown, fallbackMessage: string): NextResponse {
  if (error instanceof ConfigError) {
    return NextResponse.json({ error: error.message }, { status: 503 });
  }
  console.error('[API Error]', error);
  return NextResponse.json({ error: fallbackMessage }, { status: 500 });
}

export function isValidUuid(id: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(
    id
  );
}
