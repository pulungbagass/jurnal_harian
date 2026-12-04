'use client';

import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  Copy,
  KeyRound,
  Loader2,
} from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useState } from 'react';

export default function RegisterPage() {
  const router = useRouter();
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [recoveryCode, setRecoveryCode] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);
  const [confirmedSaved, setConfirmedSaved] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError('Nama lengkap atau panggilan minimal 2 karakter.');
      return;
    }
    if (password.length < 8) {
      setError('Password minimal terdiri dari 8 karakter.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Password dan konfirmasi password tidak cocok. Silakan periksa kembali.');
      return;
    }

    setSubmitting(true);

    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: name.trim(),
          email: email.trim().toLowerCase(),
          password,
          confirmPassword,
        }),
      });
      const data = await res.json().catch(() => null);
      if (!res.ok) {
        throw new Error(data?.error || 'Gagal membuat akun.');
      }

      if (typeof data?.recoveryCode === 'string' && data.recoveryCode.length > 0) {
        setRecoveryCode(data.recoveryCode);
        setSubmitting(false);
        return;
      }

      router.push('/');
      router.refresh();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : 'Terjadi kesalahan saat mendaftar.'
      );
      setSubmitting(false);
    }
  };

  const handleCopyCode = async () => {
    if (!recoveryCode) return;
    await navigator.clipboard.writeText(recoveryCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleContinue = () => {
    if (!confirmedSaved) return;
    router.push('/');
    router.refresh();
  };

  if (recoveryCode) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#FAF9F6] px-4 py-12 dark:bg-[#111315]">
        <div className="w-full max-w-lg rounded-xl border border-stone-200 bg-white p-6 sm:p-8 dark:border-stone-800 dark:bg-[#181B1F]">
          <div className="mb-5 flex items-center gap-2.5 text-stone-900 dark:text-stone-100">
            <KeyRound className="h-6 w-6 text-[#1E3A5F] dark:text-amber-500" />
            <span className="font-serif text-xl font-bold tracking-tight">
              Simpan Kode Pemulihan Akun
            </span>
          </div>

          <p className="text-sm leading-relaxed text-stone-600 dark:text-stone-300">
            Akun Anda berhasil dibuat. Catat dan simpan kode unik di bawah ini di tempat yang aman (misalnya pengelola kata sandi atau catatan pribadi offline).
          </p>

          <div className="mt-5 rounded-xl border border-amber-200 bg-amber-50/70 p-4 dark:border-amber-900/50 dark:bg-amber-950/25">
            <div className="flex items-start gap-2.5 text-xs leading-relaxed text-amber-900 dark:text-amber-200">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-700 dark:text-amber-400" />
              <span>
                <strong>Penting:</strong> Kode ini hanya ditampilkan <strong>satu kali</strong> saat ini dan tidak dikirim melalui email. Jika suatu saat Anda lupa password, hanya kode ini yang dapat memulihkan akun Anda.
              </span>
            </div>

            <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-stone-200 bg-white px-4 py-3 dark:border-stone-700 dark:bg-[#111315]">
              <code className="font-mono text-base sm:text-lg font-bold tracking-wider text-stone-900 dark:text-stone-100 select-all">
                {recoveryCode}
              </code>
              <button
                type="button"
                onClick={handleCopyCode}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-stone-200 px-3 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-50 dark:border-stone-700 dark:text-stone-200 dark:hover:bg-stone-800"
              >
                {copied ? (
                  <Check className="h-3.5 w-3.5 text-emerald-600" />
                ) : (
                  <Copy className="h-3.5 w-3.5" />
                )}
                <span>{copied ? 'Tersalin' : 'Salin Kode'}</span>
              </button>
            </div>
          </div>

          <label className="mt-5 flex cursor-pointer items-start gap-3 rounded-lg border border-stone-200 bg-[#FAF9F6] p-3.5 text-xs leading-relaxed text-stone-700 dark:border-stone-700 dark:bg-[#111315] dark:text-stone-300">
            <input
              type="checkbox"
              checked={confirmedSaved}
              onChange={(e) => setConfirmedSaved(e.target.checked)}
              className="mt-0.5 h-4 w-4 shrink-0 accent-[#1E3A5F] dark:accent-amber-600"
            />
            <span>
              Saya sudah mencatat dan menyimpan kode unik pemulihan ini di tempat yang aman.
            </span>
          </label>

          <button
            type="button"
            disabled={!confirmedSaved}
            onClick={handleContinue}
            className="mt-5 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#1E3A5F] px-4 text-sm font-medium text-white transition-colors hover:bg-[#162C49] disabled:cursor-not-allowed disabled:opacity-45 dark:bg-amber-600 dark:hover:bg-amber-500"
          >
            <span>Lanjutkan ke Jurnal Harian</span>
            <ArrowRight className="h-4 w-4" />
          </button>
        </div>
      </div>
    );
  }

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
          Buat ruang jurnal pribadimu
        </h1>
        <p className="mt-1.5 text-sm text-stone-500 dark:text-stone-400">
          Simpan cerita keseharian, foto kenangan, dan refleksi dalam ruang yang tenang.
        </p>

        <form onSubmit={handleSubmit} className="mt-6 space-y-4">
          <div>
            <label
              htmlFor="name"
              className="mb-1.5 block text-xs font-medium text-stone-700 dark:text-stone-300"
            >
              Nama Lengkap / Panggilan
            </label>
            <input
              id="name"
              type="text"
              autoComplete="name"
              required
              minLength={2}
              maxLength={100}
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Contoh: Bagas Pratama"
              className="h-11 w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#111315] dark:text-stone-100"
            />
          </div>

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
              autoComplete="new-password"
              required
              minLength={8}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Minimal 8 karakter"
              className="h-11 w-full rounded-lg border border-stone-200 bg-[#FAF9F6] px-3.5 text-sm text-stone-900 placeholder:text-stone-400 focus:border-amber-600 focus:outline-none dark:border-stone-700 dark:bg-[#111315] dark:text-stone-100"
            />
          </div>

          <div>
            <label
              htmlFor="confirmPassword"
              className="mb-1.5 block text-xs font-medium text-stone-700 dark:text-stone-300"
            >
              Konfirmasi Password
            </label>
            <input
              id="confirmPassword"
              type="password"
              autoComplete="new-password"
              required
              minLength={8}
              value={confirmPassword}
              onChange={(e) => setConfirmPassword(e.target.value)}
              placeholder="Ketik ulang password Anda"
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
            <span>{submitting ? 'Mendaftarkan...' : 'Buat Akun'}</span>
          </button>
        </form>

        <p className="mt-6 text-center text-sm text-stone-500 dark:text-stone-400">
          Sudah punya akun?{' '}
          <Link
            href="/login"
            className="font-medium text-[#1E3A5F] hover:underline dark:text-amber-400"
          >
            Masuk di sini
          </Link>
        </p>
      </div>
    </div>
  );
}
