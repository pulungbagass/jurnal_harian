import { NextRequest, NextResponse } from 'next/server';
import { clearSessionCookie, verifySameOrigin } from '@/lib/auth';

export async function POST(request: NextRequest) {
  if (!verifySameOrigin(request)) {
    return NextResponse.json({ error: 'Permintaan tidak diizinkan.' }, { status: 403 });
  }

  const response = NextResponse.json({ ok: true }, { status: 200 });
  clearSessionCookie(response, request);
  return response;
}
