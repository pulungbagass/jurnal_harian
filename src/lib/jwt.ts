import { SignJWT, jwtVerify } from 'jose';
import { ConfigError } from '@/lib/env';

export const SESSION_COOKIE_NAME = 'jurnal_session';
export const DEFAULT_SESSION_TIMEOUT_HOURS = 4;

export interface SessionPayload {
  sub: string;
  email: string;
  name: string;
  timeoutHours: number;
}

export function clampSessionTimeoutHours(hours?: number | null): number {
  if (typeof hours !== 'number' || Number.isNaN(hours)) {
    return DEFAULT_SESSION_TIMEOUT_HOURS;
  }
  return Math.min(Math.max(Math.round(hours), 1), 24);
}

function getSecretBytes(): Uint8Array {
  const secret = process.env.AUTH_SECRET?.trim();
  if (!secret) {
    throw new ConfigError(
      'Konfigurasi server belum lengkap: variabel AUTH_SECRET belum diatur.'
    );
  }
  return new TextEncoder().encode(secret);
}

export async function signSessionToken(payload: SessionPayload): Promise<string> {
  const secretBytes = getSecretBytes();
  const timeoutHours = clampSessionTimeoutHours(payload.timeoutHours);
  return new SignJWT({
    email: payload.email,
    name: payload.name,
    timeoutHours,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime(`${timeoutHours}h`)
    .sign(secretBytes);
}

export async function verifySessionToken(token: string): Promise<SessionPayload | null> {
  try {
    const secretBytes = getSecretBytes();
    const { payload } = await jwtVerify(token, secretBytes, {
      algorithms: ['HS256'],
    });
    if (
      typeof payload.sub !== 'string' ||
      typeof payload.email !== 'string' ||
      typeof payload.name !== 'string'
    ) {
      return null;
    }
    const rawHours =
      typeof payload.timeoutHours === 'number'
        ? payload.timeoutHours
        : DEFAULT_SESSION_TIMEOUT_HOURS;
    return {
      sub: payload.sub,
      email: payload.email,
      name: payload.name,
      timeoutHours: clampSessionTimeoutHours(rawHours),
    };
  } catch {
    return null;
  }
}
