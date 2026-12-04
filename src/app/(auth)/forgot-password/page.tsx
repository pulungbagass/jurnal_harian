'use client';

import { ArrowLeft, BookOpen, KeyRound, Loader2 } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function ForgotPasswordPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [recoveryCode, setRecoveryCode] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (newPassword.length < 8) {
      setError('Password baru minimal terdiri dari 8 karakter.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('Password baru dan konfirmasi password baru tidak cocok.');
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: email.trim().toLowerCase(),
          recoveryCode: recoveryCode.trim(),
          newPassword,
          confirmNewPassword,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || 'Gagal memulihkan password akun.');
      }

      router.push('/login?recovered=1');
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Terjadi kesalahan saat memulihkan password.'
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
          Pulihkan password akun
        </h1>
        <p className="mt-1.5 text-sm text-stone-500 dark:text-stone-400">
          Masukkan email terdaftar dan kode unik pemulihan permanen yang Anda simpan saat membuat akun.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="recover-email"
              className="mb-1.5 block text-xs font-medium text-stone-700 dark:text-stone-300"
            >
              Email Akun
            </label>
            <input
              id="recover-email"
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
              htmlFor="recover-code"
              className="mb-1.5 block text-xs font-medium text-stone-700 dark:text-stone-300"
            >
              Kode Unik Pemulihan
            </label>
            <div className="relative">
              <KeyRound className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                id="recover-code"
                type="text"
                autoComplete="off"
                spellCheck={false}
                required
                value={recoveryCode}
                onChange={(e) => setRecoveryCode(e.target.value)}
                placeholder="JH-XXXX-XXXX-XXXX-XXXX"
                className="h-11 w-full rounded-lg border border-stone-200 bg-[#FAF9F6] pr-3.5 pl-10 font-mono text-sm uppercase tracking-wider text-stone-900 placeholder:normal-case placeholder:tracking-normal placeholder:text-stone-400 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#111315] dark:text-stone-100"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="new-password"
              className="mb-1.5 block text-xs font-medium text-stone-700 dark:text-stone-300"
            >
              Password Baru
            </label>
            <input
              id="new-password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={newPassword}
              onChange={(e) => setNewPassword(e.target.value)}
              placeholder="Minimal 8 karakter"
              className="h-11 w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#111315] dark:text-stone-100"
            />
          </div>

          <div>
            <label
              htmlFor="confirm-new-password"
              className="mb-1.5 block text-xs font-medium text-stone-700 dark:text-stone-300"
            >
              Konfirmasi Password Baru
            </label>
            <input
              id="confirm-new-password"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={confirmNewPassword}
              onChange={(e) => setConfirmNewPassword(e.target.value)}
              placeholder="Ketik ulang password baru"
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
            <span>{submitting ? 'Memperbarui...' : 'Perbarui Password'}</span>
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-stone-500 dark:text-stone-400">
          <Link
            href="/login"
            className="inline-flex items-center gap-1.5 font-medium text-[#1E3A5F] hover:underline dark:text-amber-400"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Kembali ke halaman masuk</span>
          </Link>
        </p>
      </div>
    </div>
  );
}
