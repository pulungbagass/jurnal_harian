import crypto from 'node:crypto';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import type { NextRequest, NextResponse } from 'next/server';
import { query } from '@/lib/db';
import {
  SESSION_COOKIE_NAME,
  clampSessionTimeoutHours,
  signSessionToken,
  verifySessionToken,
  type SessionPayload,
} from '@/lib/jwt';
import type { UserProfile } from '@/types/journal';

const RECOVERY_CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(password: string, hash: string): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function generateRecoveryCode(): string {
  const segment = () => {
    let out = '';
    for (let i = 0; i < 4; i += 1) {
      out += RECOVERY_CODE_ALPHABET[crypto.randomInt(0, RECOVERY_CODE_ALPHABET.length)];
    }
    return out;
  };
  return `JH-${segment()}-${segment()}-${segment()}-${segment()}`;
}

export function normalizeRecoveryCode(rawCode: string): string {
  return rawCode.replace(/\s+/g, '').trim().toUpperCase();
}

export function generateCalendarFeedToken(): string {
  return crypto.randomBytes(24).toString('hex');
}

export function attachSessionCookie(
  response: NextResponse,
  token: string,
  timeoutHours: number,
  request?: NextRequest
): void {
  const forwardedProto = request?.headers.get('x-forwarded-proto');
  const isHttps =
    process.env.NODE_ENV === 'production' ||
    forwardedProto === 'https' ||
    request?.nextUrl.protocol === 'https:';

  const safeHours = clampSessionTimeoutHours(timeoutHours);

  response.cookies.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    secure: isHttps,
    sameSite: 'lax',
    path: '/',
    maxAge: safeHours * 60 * 60,
  });
}

export function clearSessionCookie(response: NextResponse, request?: NextRequest): void {
  const forwardedProto = request?.headers.get('x-forwarded-proto');
  const isHttps =
    process.env.NODE_ENV === 'production' ||
    forwardedProto === 'https' ||
    request?.nextUrl.protocol === 'https:';

  response.cookies.set(SESSION_COOKIE_NAME, '', {
    httpOnly: true,
    secure: isHttps,
    sameSite: 'lax',
    path: '/',
    maxAge: 0,
  });
}

export async function createAndAttachSession(
  response: NextResponse,
  payload: SessionPayload,
  request?: NextRequest
): Promise<void> {
  const safeHours = clampSessionTimeoutHours(payload.timeoutHours);
  const token = await signSessionToken({
    ...payload,
    timeoutHours: safeHours,
  });
  attachSessionCookie(response, token, safeHours, request);
}

export async function getSessionFromCookies(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;
  return verifySessionToken(token);
}

export async function getAuthenticatedUser(): Promise<UserProfile | null> {
  const session = await getSessionFromCookies();
  if (!session) return null;

  const result = await query<UserProfile>(
    `SELECT
       id,
       name,
       email,
       timezone,
       preferred_theme,
       COALESCE(session_timeout_hours, 4)::int AS session_timeout_hours,
       (recovery_code_hash IS NOT NULL) AS has_recovery_code,
       recovery_code_updated_at::text AS recovery_code_updated_at,
       password_recovered_at::text AS password_recovered_at,
       created_at::text AS created_at,
       updated_at::text AS updated_at
     FROM users
     WHERE id = $1
     LIMIT 1`,
    [session.sub]
  );

  return result.rows[0] ?? null;
}

export function verifySameOrigin(request: NextRequest): boolean {
  const origin = request.headers.get('origin');
  if (!origin) return true;

  const rawHost =
    request.headers.get('x-forwarded-host') ?? request.headers.get('host');
  if (!rawHost) return false;

  const expectedHost = rawHost.split(',')[0]?.trim().toLowerCase();
  if (!expectedHost) return false;

  try {
    const originHost = new URL(origin).host.toLowerCase();
    return originHost === expectedHost;
  } catch {
    return false;
  }
}
