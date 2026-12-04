# Jurnal Harian

**Jurnal Harian** adalah aplikasi web jurnal pribadi multi-pengguna berbahasa Indonesia untuk mencatat aktivitas keseharian, refleksi, momen berkesan, dan lampiran foto dalam antarmuka editorial yang tenang, responsif untuk desktop maupun ponsel, serta mendukung tema terang (*Light*), gelap (*Dark*), dan sistem.

Seluruh data pengguna disimpan secara persisten di **Neon Serverless PostgreSQL**, foto tersimpan di **Vercel Blob** setelah dikompresi otomatis di sisi klien, serta mendukung ekspor maupun langganan agenda kalender format **iCalendar (`.ics`)** untuk integrasi dua arah dengan Google Calendar.

---

## Fitur Utama

1. **Hari Ini (`/`)**
   - Komposer cepat di bagian atas untuk langsung menulis catatan pada tanggal hari ini (otomatis mendeteksi tanggal lokal dan segmen waktu `Pagi`, `Siang`, `Sore`, atau `Malam` sesuai zona waktu pengguna) beserta detail opsional **Suasana Hati** (`Tenang`, `Senang`, `Fokus`, `Bersyukur`, `Lelah`, `Biasa`), **Lokasi Singkat**, dan **Sorotan Momen**.
   - Penyimpanan draf otomatis di `localStorage` agar tulisan yang belum disimpan tidak hilang jika sesi berakhir otomatis.
   - Daftar catatan hari ini dikelompokkan secara kronologis: **Pagi**, **Siang**, **Sore**, dan **Malam**, disertai statistik rangkaian hari menulis (*streak*), jumlah catatan bulan ini, serta bagian **Pada Hari Ini di Tahun Sebelumnya** bila ada kenangan di tanggal yang sama pada tahun lalu.

2. **Linimasa (`/timeline`)**
   - Riwayat kronologis seluruh catatan (`entry_date DESC, created_at DESC`) dengan paginasi bertahap (*Muat Catatan Sebelumnya*, 20 entri per halaman).
   - Pencarian teks penuh (*Full-Text Search* PostgreSQL berbahasa Indonesia + `ILIKE`) pada judul, ringkasan singkat, lokasi, sorotan, dan isi catatan.
   - Filter berdasarkan segmen waktu (`Semua`, `Pagi`, `Siang`, `Sore`, `Malam`), kategori, suasana hati, serta rentang tanggal (`Dari tanggal` – `Sampai tanggal`).

3. **Kalender (`/calendar`)**
   - Tampilan kalender bulanan interaktif dengan indikator jumlah catatan jurnal serta titik indikator agenda eksternal per tanggal.
   - Klik tanggal mana saja untuk melihat catatan jurnal dan agenda Google Calendar eksternal (judul, jam, lokasi, serta deskripsi agenda) secara berdampingan, atau langsung menulis catatan baru di tanggal yang dipilih.
   - Ekspor catatan satu bulan atau satu tanggal tertentu ke berkas `.ics`.

4. **Favorit (`/favorites`)**
   - Arsip penting berisi seluruh catatan yang ditandai favorit (`is_favorite = TRUE`), didukung *partial index* PostgreSQL untuk akses cepat.

5. **Pengaturan, Keamanan & Arsip (`/settings` & `/forgot-password`)**
   - **Profil, Tampilan & Sesi Otomatis**: Ubah nama, zona waktu, tema aplikasi (`Terang`, `Gelap`, `Sistem`), serta batas waktu keluar otomatis saat tidak aktif (`1–24` jam, bawaan `4` jam).
   - **Kode Unik Pemulihan Akun**: Saat registrasi dibuatkan kode unik `JH-XXXX-XXXX-XXXX-XXXX` yang hanya disimpan dalam bentuk hash (`recovery_code_hash`). Pengguna dapat membuat ulang kode di `/settings` atau memulihkan password di `/forgot-password` tanpa layanan email eksternal.
   - **Ekspor Arsip Pribadi Lengkap**: Unduh seluruh catatan jurnal lengkap dalam format **JSON** atau **Markdown (`.md`)**.
   - **Manajemen Kategori**: Tambah, ubah nama/warna hex, atau hapus kategori.
   - **Sinkronisasi & Ekspor Kalender (`.ics`)**: Kelola feed `.ics` pribadi dan tautan `.ics` eksternal Google Calendar.

6. **Kompresi & Lampiran Foto**
   - Hingga 4 foto per catatan jurnal.
   - Sebelum diunggah, foto dikompresi di browser menggunakan `browser-image-compression` (maksimal sisi `1280px`, target `<= 300KB`, format WebP dengan fallback JPEG) untuk menghemat ruang penyimpanan Vercel Blob.

---

## Tech Stack

- **Framework**: Next.js 16 (App Router) & React 19
- **Bahasa**: TypeScript (`strict: true`)
- **Styling & Ikon**: Tailwind CSS v4 (`@tailwindcss/postcss`), Lucide React
- **Database**: Neon Serverless PostgreSQL (`@neondatabase/serverless` via driver HTTPS `neon()` & transaksi `sql.transaction`)
- **Penyimpanan Media**: Vercel Blob (`@vercel/blob`)
- **Autentikasi & Keamanan**:
  - Hashing password: `bcryptjs` (salt rounds 12)
  - Token sesi: JWT HS256 via `jose` dalam cookie `HttpOnly`, `SameSite=Lax`, `Secure` (saat HTTPS)
  - Validasi input: `zod`
- **Kompresi Gambar Klien**: `browser-image-compression`
- **Tipografi**: `Plus Jakarta Sans`, `Fraunces` (serif editorial), `JetBrains Mono` (angka tabular & waktu)

---

## Struktur Proyek

```text
.
├── .env.example
├── next.config.mjs
├── package.json
├── postcss.config.mjs
├── schema.sql
├── scripts/
│   └── dev.mjs
└── src/
    ├── middleware.ts
    ├── types/
    │   └── journal.ts
    ├── lib/
    │   ├── api-error.ts
    │   ├── auth.ts
    │   ├── dashboard-data.ts
    │   ├── db.ts
    │   ├── entries-query.ts
    │   ├── env.ts
    │   ├── ics.ts
    │   ├── jwt.ts
    │   ├── time.ts
    │   └── validation.ts
    ├── components/
    │   ├── AppShell.tsx
    │   ├── CalendarClient.tsx
    │   ├── EntryCard.tsx
    │   ├── EntryComposer.tsx
    │   ├── FavoritesClient.tsx
    │   ├── PhotoLightbox.tsx
    │   ├── SettingsClient.tsx
    │   ├── ThemeProvider.tsx
    │   ├── TimeOfDayIcon.tsx
    │   ├── TimelineClient.tsx
    │   └── TodayClient.tsx
    └── app/
        ├── globals.css
        ├── layout.tsx
        ├── (auth)/
        │   ├── login/page.tsx
        │   └── register/page.tsx
        ├── (dashboard)/
        │   ├── page.tsx
        │   ├── timeline/page.tsx
        │   ├── calendar/page.tsx
        │   ├── favorites/page.tsx
        │   └── settings/page.tsx
        └── api/
            ├── auth/
            │   ├── login/route.ts
            │   ├── logout/route.ts
            │   └── register/route.ts
            ├── calendar/
            │   ├── export.ics/route.ts
            │   ├── external/route.ts
            │   └── ics/[token]/route.ts
            ├── categories/
            │   ├── route.ts
            │   └── [id]/route.ts
            ├── entries/
            │   ├── route.ts
            │   └── [id]/route.ts
            ├── settings/route.ts
            └── upload/route.ts
```

---

## Skema Database (`schema.sql`)

Skema PostgreSQL di `schema.sql` menggunakan ekstensi `pgcrypto` dan terdiri dari 5 tabel relasional:

1. **`users`**: Menyimpan akun pengguna (`id`, `name`, `email` unik lowercase, `password_hash`, `timezone`, `preferred_theme` [`light` | `dark` | `system`], `created_at`, `updated_at`).
2. **`categories`**: Kategori per pengguna (`id`, `user_id`, `name`, `slug`, `color_hex`, `is_default`, `created_at`) dengan constraint unik `(user_id, slug)`.
3. **`journal_entries`**: Catatan jurnal (`id`, `user_id`, `category_id`, `title`, `subtitle`, `body`, `entry_date`, `entry_time`, `time_of_day` [`morning` | `afternoon` | `evening` | `night`], `is_favorite`, `google_event_id`, `created_at`, `updated_at`) dilengkapi indeks tanggal, waktu, kategori, favorit parsial, dan indeks GIN Full-Text Search `indonesian`.
4. **`entry_photos`**: Metadata lampiran foto Vercel Blob (`id`, `entry_id`, `user_id`, `blob_url`, `blob_pathname`, `mime_type`, `file_size_bytes`, `sort_order`, `created_at`).
5. **`calendar_integrations`**: Pengaturan feed `.ics` per pengguna (`id`, `user_id` unik, `is_enabled`, `google_calendar_id`, `sync_mode` [`every_entry` | `daily_summary`], `access_token_enc`, `refresh_token_enc`, `token_expires_at`, `last_synced_at`, `created_at`, `updated_at`).

---

## Detail Input & Validasi Setiap Halaman

### 1. Halaman Pendaftaran (`/register`)
| Field UI | Nama Payload | Tipe & Aturan Validasi |
| :--- | :--- | :--- |
| Nama Lengkap / Panggilan | `name` | Wajib diisi, `2–100` karakter (di-trim) |
| Email | `email` | Wajib diisi, format email valid, maks `255` karakter, otomatis dinormalisasi `trim().toLowerCase()` |
| Password | `password` | Wajib diisi, `8–128` karakter |
| Konfirmasi Password | `confirmPassword` | Wajib diisi, harus sama persis dengan `password` |

### 2. Halaman Masuk (`/login`)
| Field UI | Nama Payload | Tipe & Aturan Validasi |
| :--- | :--- | :--- |
| Email | `email` | Wajib diisi, format email valid, dinormalisasi lowercase |
| Password | `password` | Wajib diisi |

### 3. Komposer & Edit Catatan Jurnal (`EntryComposer`)
| Field UI | Nama Payload | Tipe & Aturan Validasi |
| :--- | :--- | :--- |
| Tanggal | `entry_date` | Wajib diisi, format `YYYY-MM-DD` (default tanggal lokal pengguna) |
| Jam Kejadian | `entry_time` | Opsional, format `HH:MM` (otomatis memperbarui segmen `time_of_day` saat diubah) |
| Waktu Kejadian | `time_of_day` | Wajib, salah satu dari `morning` (Pagi), `afternoon` (Siang), `evening` (Sore), `night` (Malam) |
| Kategori | `category_id` | Opsional (`UUID` milik pengguna atau `null` untuk *Tanpa Kategori*) |
| Tambah Kategori Cepat | `name`, `color_hex` | Opsional via modal/inline: `name` `1–50` karakter, `color_hex` format `#RRGGBB` |
| Tandai Favorit | `is_favorite` | Boolean (default `false`) |
| Judul Catatan | `title` | Opsional, maks `160` karakter |
| Ringkasan Singkat | `subtitle` | Opsional, maks `255` karakter |
| Isi Jurnal | `body` | Wajib diisi, tidak boleh kosong/hanya spasi |
| Lampiran Foto | `photos` | Opsional, maks `4` berkas per entri; format `image/jpeg`, `image/png`, `image/webp`; maks `2MB` di server (dikompresi klien ke target `<= 300KB`, maks `1280px`) |

### 4. Filter Linimasa (`/timeline`)
| Kontrol UI | Parameter Query | Keterangan |
| :--- | :--- | :--- |
| Kolom Pencarian | `q` | Pencarian teks penuh & substring pada `title`, `subtitle`, dan `body` (debounce 280ms) |
| Filter Waktu | `time_of_day` | `Semua`, `morning`, `afternoon`, `evening`, `night` |
| Filter Kategori | `category_id` | `UUID` kategori atau semua kategori |
| Dari Tanggal | `from` | Format `YYYY-MM-DD` (`entry_date >= from`) |
| Sampai Tanggal | `to` | Format `YYYY-MM-DD` (`entry_date <= to`) |
| Paginasi | `page`, `limit` | Default `page=1`, `limit=20` (maks `200`) |

### 5. Pengaturan (`/settings`)

**A. Profil & Preferensi Tampilan**
| Field UI | Nama Payload | Tipe & Aturan Validasi |
| :--- | :--- | :--- |
| Nama Lengkap / Panggilan | `name` | `2–100` karakter |
| Zona Waktu | `timezone` | String IANA timezone (`Asia/Jakarta`, `Asia/Makassar`, `Asia/Jayapura`, `Asia/Singapore`, `Asia/Tokyo`, `Europe/London`, `America/New_York`, `UTC`) |
| Tema Aplikasi | `preferred_theme` | `light`, `dark`, atau `system` |

**B. Manajemen Kategori**
| Field UI | Nama Payload | Tipe & Aturan Validasi |
| :--- | :--- | :--- |
| Nama Kategori | `name` | Wajib, `1–50` karakter (slug dibuat otomatis dan unik per pengguna) |
| Warna Kategori | `color_hex` | Opsional, kode hex `#RRGGBB` |

**C. Sinkronisasi & Ekspor Kalender (`.ics`)**
| Field UI | Nama Payload | Tipe & Aturan Validasi |
| :--- | :--- | :--- |
| Aktifkan Feed Kalender `.ics` | `calendar.is_enabled` | Boolean |
| Mode Sinkronisasi Agenda | `calendar.sync_mode` | `every_entry` (tiap entri) atau `daily_summary` (ringkasan harian) |
| Regenerate Link | `calendar.regenerate_token` | Boolean — menghasilkan token acak baru (48 karakter hex) dan menonaktifkan tautan lama |
| Alamat Rahasia iCal Eksternal | `calendar.google_calendar_id` | Opsional, maks `255` karakter, wajib `https://`, berakhiran `.ics` atau path Google Calendar `/calendar/ical/`, dan bukan alamat host lokal/privat |

---

## Daftar Endpoint API

| Method & Path | Autentikasi | Fungsi |
| :--- | :--- | :--- |
| `POST /api/auth/register` | Publik | Registrasi akun, generate kode pemulihan unik sekali tampil (disimpan hash), membuat 5 kategori bawaan & token `.ics`, set cookie sesi |
| `POST /api/auth/login` | Publik | Verifikasi email & password, set cookie sesi `HttpOnly` sesuai batas waktu sesi pengguna |
| `POST /api/auth/forgot-password` | Publik | Verifikasi email & kode pemulihan unik untuk mengatur ulang password |
| `POST /api/auth/recovery-code` | Wajib Login | Membuat kode unik pemulihan baru setelah konfirmasi password saat ini |
| `POST /api/auth/refresh` | Wajib Login | Memperbarui masa berlaku token sesi saat pengguna aktif |
| `POST /api/auth/logout` | Cookie Sesi | Menghapus cookie sesi |
| `GET /api/entries` | Wajib Login | Mengambil daftar entri milik pengguna dengan filter tanggal, bulan, waktu, suasana hati, kategori, favorit, FTS, dan paginasi |
| `POST /api/entries` | Wajib Login | Membuat entri jurnal baru (termasuk `mood`, `location_label`, `highlight`, & foto) dalam transaksi Neon |
| `PATCH /api/entries/[id]` | Wajib Login | Memperbarui isi/detail opsional/status favorit/foto entri dan menghapus foto yang dilepas dari Vercel Blob |
| `DELETE /api/entries/[id]` | Wajib Login | Menghapus entri jurnal beserta seluruh fotonya dari Vercel Blob dan database |
| `GET /api/export` | Wajib Login | Mengunduh seluruh arsip catatan jurnal pribadi dalam format `json` atau `markdown` |
| `POST /api/upload` | Wajib Login | Memvalidasi tipe MIME, ukuran (`<= 2MB`), & *magic bytes* gambar, lalu mengunggah ke Vercel Blob |
| `DELETE /api/upload` | Wajib Login | Menghapus foto draf yang batal disimpan dari Vercel Blob |
| `GET /api/categories` | Wajib Login | Mengambil semua kategori milik pengguna |
| `POST /api/categories` | Wajib Login | Menambah kategori kustom baru |
| `PATCH /api/categories/[id]` | Wajib Login | Mengubah nama atau warna kategori |
| `DELETE /api/categories/[id]` | Wajib Login | Menghapus kategori (entri terkait akan memiliki `category_id = NULL`) |
| `GET /api/settings` | Wajib Login | Mengambil data profil pengguna dan konfigurasi integrasi kalender |
| `PATCH /api/settings` | Wajib Login | Memperbarui profil, tema, zona waktu, batas waktu sesi, pengaturan `.ics`, atau meregenerasi token feed |
| `GET /api/calendar/ics/[token]` | Token Feed `.ics` | Feed iCalendar publik bertoken rahasia (aktif jika `is_enabled = TRUE`) |
| `GET /api/calendar/export.ics` | Wajib Login | Mengunduh berkas `.ics` untuk seluruh entri, bulan tertentu (`?month=YYYY-MM`), tanggal (`?date=YYYY-MM-DD`), atau satu entri (`?entryId=UUID`) |
| `GET /api/calendar/external` | Wajib Login | Mengambil dan mem-parsing `VEVENT` dari URL `.ics` eksternal pengguna dengan batas ukuran `2MB` dan caching server 15 menit |

---

## Environment Variables

Salin `.env.example` menjadi `.env` (untuk lokal) atau atur di **Settings → Environment Variables** pada Vercel:

```env
# Neon Serverless PostgreSQL connection string
DATABASE_URL=

# Vercel Blob read/write token for journal photo storage
BLOB_READ_WRITE_TOKEN=

# Secret key (min 32 characters) for signing session JWTs and calendar feed tokens
AUTH_SECRET=

# Public base URL of the deployed Next.js application (e.g. https://jurnal-harian.vercel.app)
NEXT_PUBLIC_APP_URL=http://localhost:3000
```

---

## Pengamanan Aplikasi

- Seluruh rute halaman dan API (selain `/login`, `/register`, `/api/auth/login`, `/api/auth/register`, dan feed bertoken `/api/calendar/ics/[token]`) dilindungi oleh `src/middleware.ts` serta verifikasi sesi di server.
- Setiap kueri baca, ubah, dan hapus selalu terparameter (`$1, $2, ...`) dan membatasi `WHERE user_id = $authenticatedUserId` agar tidak ada akses lintas akun.
- Permintaan mutasi (`POST`, `PATCH`, `DELETE`) memeriksa kecocokan `Origin` terhadap `Host` / `X-Forwarded-Host`.
- Pengambilan feed `.ics` eksternal (`/api/calendar/external`) memblokir URL non-HTTPS, redirect lintas-host, dan alamat jaringan lokal/privat untuk mencegah SSRF.
- Unggahan foto memverifikasi *magic bytes* JPEG, PNG, dan WebP di server sebelum disimpan ke Vercel Blob.

---

## Cara Menjalankan Secara Lokal

1. **Instal dependensi**:
   ```bash
   npm install
   ```
2. **Siapkan database Neon**:
   Jalankan seluruh perintah SQL di `schema.sql` melalui Neon SQL Editor.
3. **Konfigurasi `.env`**:
   Salin `.env.example` ke `.env` dan isi `DATABASE_URL`, `BLOB_READ_WRITE_TOKEN`, `AUTH_SECRET`, serta `NEXT_PUBLIC_APP_URL`.
4. **Jalankan server pengembangan**:
   ```bash
   npm run dev
   ```
   Aplikasi berjalan di `http://localhost:3000`.
5. **Build produksi & typecheck**:
   ```bash
   npm run lint
   npm run build
   npm run start
   ```
