'use client';

import { BookOpen, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setSubmitting(true);

    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          password,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || 'Gagal masuk ke akun.');
      }

      router.push('/');
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Terjadi kesalahan saat masuk.'
      );
      setSubmitting(false);
    }
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6] px-4 py-12 dark:bg-[#111315]">
      <div className="w-full max-w-md rounded-xl border border-stone-200 bg-white p-6 sm:p-8 dark:border-stone-800 dark:bg-[#181B1F]">
        <div className="mb-6 flex items-center gap-2.5 text-stone-900 dark:text-stone-100">
          <BookOpen className="h-6 w-6 text-[#1E3A5F] dark:text-amber-500" />
          <span className="font-serif text-xl font-bold tracking-tight">
            Jurnal Harian
          </span>
        </div>

        <h1 className="font-serif text-2xl font-semibold text-stone-900 dark:text-stone-100 text-balance">
          Selamat datang kembali
        </h1>
        <p className="mt-1.5 text-sm text-stone-500 dark:text-stone-400">
          Masuk untuk melanjutkan catatan harian dan refleksi pribadi Anda.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="email"
              className="mb-1.5 block text-xs font-medium text-stone-700 dark:text-stone-300"
            >
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="nama@contoh.com"
              className="h-11 w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#111315] dark:text-stone-100"
            />
          </div>

          <div>
            <label
              htmlFor="password"
              className="mb-1.5 block text-xs font-medium text-stone-700 dark:text-stone-300"
            >
              Password
            </label>
            <input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan password Anda"
              className="h-11 w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#111315] dark:text-stone-100"
            />
          </div>

          {error && (
            <p
              role="alert"
              className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700 dark:border-rose-900/50 dark:bg-rose-950/40 dark:text-rose-300"
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={submitting}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#1E3A5F] px-4 text-sm font-medium text-white transition-colors hover:bg-[#162C49] disabled:opacity-50 dark:bg-amber-600 dark:hover:bg-amber-500"
          >
            {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
            <span>{submitting ? 'Memproses...' : 'Masuk'}</span>
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-stone-500 dark:text-stone-400">
          Belum punya akun?{' '}
          <Link
            href="/register"
            className="font-medium text-[#1E3A5F] hover:underline dark:text-amber-400"
          >
            Daftar sekarang
          </Link>
        </p>
      </div>
    </div>
  );
}
