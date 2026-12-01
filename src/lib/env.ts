export class ConfigError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'ConfigError';
  }
}

export function getDatabaseUrl(): string {
  const url = process.env.DATABASE_URL?.trim();
  if (!url) {
    throw new ConfigError(
      'Konfigurasi server belum lengkap: variabel DATABASE_URL belum diatur.'
    );
  }
  return url;
}

export function getAuthSecret(): string {
  const secret = process.env.AUTH_SECRET?.trim();
  if (!secret || secret.length < 32) {
    throw new ConfigError(
      'Konfigurasi server belum lengkap: variabel AUTH_SECRET wajib diatur (minimal 32 karakter).'
    );
  }
  return secret;
}

export function getBlobToken(): string {
  const token = process.env.BLOB_READ_WRITE_TOKEN?.trim();
  if (!token) {
    throw new ConfigError(
      'Konfigurasi penyimpanan belum lengkap: variabel BLOB_READ_WRITE_TOKEN belum diatur.'
    );
  }
  return token;
}

export function getPublicAppUrl(fallbackOrigin?: string): string {
  const envUrl = process.env.NEXT_PUBLIC_APP_URL?.trim();
  if (envUrl) {
    return envUrl.replace(/\/+$/, '');
  }
  if (fallbackOrigin) {
    return fallbackOrigin.replace(/\/+$/, '');
  }
  return 'http://localhost:3000';
}
