import { SignJWT, jwtVerify } from 'jose';
import { ConfigError } from '@/lib/env';

export const SESSION_COOKIE_NAME = 'jurnal_session';

export interface SessionPayload {
  sub: string;
  email: string;
  name: string;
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
  return new SignJWT({
    email: payload.email,
    name: payload.name,
  })
    .setProtectedHeader({ alg: 'HS256' })
    .setSubject(payload.sub)
    .setIssuedAt()
    .setExpirationTime('7d')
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
    return {
      sub: payload.sub,
      email: payload.email,
      name: payload.name,
    };
  } catch {
    return null;
  }
}
