-- Jurnal Harian — Neon Serverless PostgreSQL Schema
-- Jalankan file ini di Neon SQL Editor sebelum menjalankan aplikasi.
-- Aman dijalankan ulang pada database yang sudah ada (idempoten).

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 1. Tabel Pengguna
CREATE TABLE IF NOT EXISTS users (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name VARCHAR(100) NOT NULL,
  email VARCHAR(255) NOT NULL UNIQUE,
  password_hash TEXT NOT NULL,
  recovery_code_hash TEXT NULL,
  recovery_code_updated_at TIMESTAMPTZ NULL,
  password_recovered_at TIMESTAMPTZ NULL,
  session_timeout_hours SMALLINT NOT NULL DEFAULT 4
    CONSTRAINT chk_users_session_timeout_hours CHECK (session_timeout_hours BETWEEN 1 AND 24),
  timezone VARCHAR(64) NOT NULL DEFAULT 'Asia/Jakarta',
  preferred_theme VARCHAR(20) NOT NULL DEFAULT 'system'
    CHECK (preferred_theme IN ('light', 'dark', 'system')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE users
  ADD COLUMN IF NOT EXISTS recovery_code_hash TEXT NULL;
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS recovery_code_updated_at TIMESTAMPTZ NULL;
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS password_recovered_at TIMESTAMPTZ NULL;
ALTER TABLE users
  ADD COLUMN IF NOT EXISTS session_timeout_hours SMALLINT NOT NULL DEFAULT 4;

-- Migrasi aman duplikat kolom timeout (auto_logout_hours -> session_timeout_hours)
DO $$
DECLARE
  r RECORD;
BEGIN
  IF EXISTS (
    SELECT 1
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'users'
      AND column_name = 'auto_logout_hours'
  ) THEN
    EXECUTE $sql$
      UPDATE users
      SET session_timeout_hours = auto_logout_hours
      WHERE auto_logout_hours BETWEEN 1 AND 24
        AND (session_timeout_hours IS NULL OR session_timeout_hours = 4)
    $sql$;

    ALTER TABLE users DROP COLUMN IF EXISTS auto_logout_hours;
  END IF;

  UPDATE users
  SET session_timeout_hours = 4
  WHERE session_timeout_hours IS NULL OR session_timeout_hours < 1 OR session_timeout_hours > 24;

  FOR r IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.users'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ~* '\bsession_timeout_hours\b'
  LOOP
    EXECUTE format('ALTER TABLE public.users DROP CONSTRAINT IF EXISTS %I', r.conname);
  END LOOP;

  ALTER TABLE public.users
    ADD CONSTRAINT chk_users_session_timeout_hours
    CHECK (session_timeout_hours BETWEEN 1 AND 24);
END $$;

-- 2. Tabel Kategori Jurnal
CREATE TABLE IF NOT EXISTS categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  name VARCHAR(50) NOT NULL,
  slug VARCHAR(60) NOT NULL,
  color_hex VARCHAR(7) NULL,
  is_default BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, slug)
);

CREATE INDEX IF NOT EXISTS idx_categories_user_name
  ON categories (user_id, name);

-- 3. Tabel Entri Jurnal
CREATE TABLE IF NOT EXISTS journal_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  category_id UUID NULL REFERENCES categories(id) ON DELETE SET NULL,
  title VARCHAR(160) NULL,
  subtitle VARCHAR(255) NULL,
  body TEXT NOT NULL,
  entry_date DATE NOT NULL,
  entry_time TIME NULL,
  time_of_day VARCHAR(16) NOT NULL
    CONSTRAINT chk_entries_time_of_day CHECK (time_of_day IN ('morning', 'afternoon', 'evening', 'night')),
  mood VARCHAR(24) NULL
    CONSTRAINT chk_entries_mood CHECK (mood IS NULL OR mood IN ('tenang', 'senang', 'fokus', 'lelah', 'bersyukur', 'biasa')),
  location_label VARCHAR(80) NULL,
  highlight VARCHAR(200) NULL,
  is_favorite BOOLEAN NOT NULL DEFAULT FALSE,
  google_event_id VARCHAR(255) NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE journal_entries
  ADD COLUMN IF NOT EXISTS mood VARCHAR(24) NULL;
ALTER TABLE journal_entries
  ADD COLUMN IF NOT EXISTS location_label VARCHAR(80) NULL;
ALTER TABLE journal_entries
  ADD COLUMN IF NOT EXISTS highlight VARCHAR(200) NULL;

-- Sinkronisasi aman CHECK constraint mood (mengganti constraint lama versi bahasa Inggris jika ada)
DO $$
DECLARE
  r RECORD;
BEGIN
  FOR r IN
    SELECT conname
    FROM pg_constraint
    WHERE conrelid = 'public.journal_entries'::regclass
      AND contype = 'c'
      AND pg_get_constraintdef(oid) ~* '\bmood\b'
  LOOP
    EXECUTE format('ALTER TABLE public.journal_entries DROP CONSTRAINT IF EXISTS %I', r.conname);
  END LOOP;

  ALTER TABLE public.journal_entries DROP CONSTRAINT IF EXISTS chk_entries_mood;

  UPDATE public.journal_entries
  SET mood = CASE LOWER(TRIM(mood))
    WHEN 'calm' THEN 'tenang'
    WHEN 'happy' THEN 'senang'
    WHEN 'focused' THEN 'fokus'
    WHEN 'tired' THEN 'lelah'
    WHEN 'grateful' THEN 'bersyukur'
    WHEN 'neutral' THEN 'biasa'
    WHEN 'tenang' THEN 'tenang'
    WHEN 'senang' THEN 'senang'
    WHEN 'fokus' THEN 'fokus'
    WHEN 'lelah' THEN 'lelah'
    WHEN 'bersyukur' THEN 'bersyukur'
    WHEN 'biasa' THEN 'biasa'
    ELSE NULL
  END
  WHERE mood IS NOT NULL;

  ALTER TABLE public.journal_entries
    ADD CONSTRAINT chk_entries_mood
    CHECK (mood IS NULL OR mood IN ('tenang', 'senang', 'fokus', 'lelah', 'bersyukur', 'biasa'));
END $$;

CREATE INDEX IF NOT EXISTS idx_entries_user_date_created
  ON journal_entries (user_id, entry_date DESC, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_entries_user_time_of_day
  ON journal_entries (user_id, time_of_day, entry_date DESC);

CREATE INDEX IF NOT EXISTS idx_entries_user_category
  ON journal_entries (user_id, category_id, entry_date DESC);

CREATE INDEX IF NOT EXISTS idx_entries_user_mood
  ON journal_entries (user_id, mood, entry_date DESC)
  WHERE mood IS NOT NULL;

CREATE INDEX IF NOT EXISTS idx_entries_user_favorites
  ON journal_entries (user_id, entry_date DESC)
  WHERE is_favorite = TRUE;

-- Bersihkan indeks FTS ganda lama agar hanya tersisa idx_entries_fts_indonesian
DROP INDEX IF EXISTS idx_entries_fts_id;

CREATE INDEX IF NOT EXISTS idx_entries_fts_indonesian
  ON journal_entries
  USING GIN (to_tsvector('indonesian', COALESCE(title, '') || ' ' || COALESCE(subtitle, '') || ' ' || body));

-- 4. Tabel Lampiran Foto Entri
CREATE TABLE IF NOT EXISTS entry_photos (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id UUID NOT NULL REFERENCES journal_entries(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  blob_url TEXT NOT NULL,
  blob_pathname TEXT NOT NULL,
  mime_type VARCHAR(50) NOT NULL,
  file_size_bytes INTEGER NOT NULL,
  sort_order SMALLINT NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_entry_photos_entry_sort
  ON entry_photos (entry_id, sort_order ASC);

CREATE INDEX IF NOT EXISTS idx_entry_photos_user_created
  ON entry_photos (user_id, created_at DESC);

-- 5. Tabel Integrasi Kalender (.ics)
CREATE TABLE IF NOT EXISTS calendar_integrations (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
  is_enabled BOOLEAN NOT NULL DEFAULT FALSE,
  google_calendar_id VARCHAR(255) NULL,
  sync_mode VARCHAR(24) NOT NULL DEFAULT 'every_entry' CHECK (sync_mode IN ('every_entry', 'daily_summary')),
  access_token_enc TEXT NULL,
  refresh_token_enc TEXT NULL,
  token_expires_at TIMESTAMPTZ NULL,
  last_synced_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);
