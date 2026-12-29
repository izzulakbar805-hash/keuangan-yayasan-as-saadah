'use client';

import { useState } from 'react';
import { Github, Loader2, ShieldCheck, AlertCircle, BookOpen, Wallet, FileSpreadsheet } from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Logo } from '@/components/Logo';

interface LoginClientProps {
  supabaseConfigured: boolean;
  initialError?: string;
}

export function LoginClient({ supabaseConfigured, initialError }: LoginClientProps) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(initialError ?? null);

  async function handleGitHubLogin() {
    if (!supabaseConfigured) {
      setError('Konfigurasi Supabase belum diisi. Salin .env.local.example menjadi .env.local terlebih dahulu.');
      return;
    }

    try {
      setLoading(true);
      setError(null);
      const supabase = createClient();
      const redirectTo = `${window.location.origin}/auth/callback`;

      const { error: oauthError } = await supabase.auth.signInWithOAuth({
        provider: 'github',
        options: {
          redirectTo,
        },
      });

      if (oauthError) {
        setError(oauthError.message);
        setLoading(false);
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Gagal memulai login GitHub.');
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-12">
      {/* Panel Kiri: Branding Yayasan As-Saadah */}
      <div className="islamic-pattern relative hidden flex-col justify-between p-12 text-white lg:col-span-7 lg:flex">
        <div className="flex items-center gap-3.5">
          <Logo size={46} />
          <div>
            <p className="text-sm font-medium uppercase tracking-widest text-emerald-200">
              Yayasan Pendidikan Islam
            </p>
            <h1 className="text-2xl font-extrabold tracking-tight text-white">
              As-Saadah
            </h1>
          </div>
        </div>

        <div className="max-w-xl space-y-6">
          <div className="inline-flex items-center gap-2 rounded-full border border-emerald-400/30 bg-emerald-900/50 px-4 py-1.5 text-xs font-semibold text-emerald-100">
            <ShieldCheck className="h-4 w-4 text-amber-300" />
            Portal Pengelolaan Keuangan Resmi
          </div>

          <h2 className="text-4xl font-extrabold leading-tight tracking-tight text-white">
            Transparansi &amp; Akuntabilitas Kas Sekolah dalam Satu Dashboard
          </h2>

          <p className="text-base leading-relaxed text-emerald-100/90">
            Kelola arus kas pemasukan dan pengeluaran, pantau status pembayaran SPP siswa secara
            real-time, dan cetak laporan keuangan bulanan siap tandatangan untuk pengurus Yayasan
            As-Saadah.
          </p>

          <div className="grid gap-4 pt-4 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-white/10 p-4 backdrop-blur-sm">
              <Wallet className="h-5 w-5 text-amber-300" />
              <p className="mt-2.5 text-sm font-semibold text-white">Buku Kas Digital</p>
              <p className="mt-1 text-xs text-emerald-100/80">
                Catat pemasukan &amp; pengeluaran dengan filter rapi.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/10 p-4 backdrop-blur-sm">
              <BookOpen className="h-5 w-5 text-amber-300" />
              <p className="mt-2.5 text-sm font-semibold text-white">SPP Otomatis</p>
              <p className="mt-1 text-xs text-emerald-100/80">
                Tandai lunas langsung tercatat ke kas pemasukan.
              </p>
            </div>
            <div className="rounded-2xl border border-white/10 bg-white/10 p-4 backdrop-blur-sm">
              <FileSpreadsheet className="h-5 w-5 text-amber-300" />
              <p className="mt-2.5 text-sm font-semibold text-white">Laporan Siap Cetak</p>
              <p className="mt-1 text-xs text-emerald-100/80">
                Format A4 resmi lengkap dengan kop yayasan.
              </p>
            </div>
          </div>
        </div>

        <p className="text-xs text-emerald-200/80">
          &copy; {new Date().getFullYear()} Yayasan As-Saadah &middot; Sistem Keuangan Sekolah
        </p>
      </div>

      {/* Panel Kanan: Form Login */}
      <div className="flex flex-col items-center justify-center bg-white px-6 py-12 sm:px-10 lg:col-span-5">
        <div className="w-full max-w-md space-y-8">
          <div className="flex flex-col items-center text-center lg:items-start lg:text-left">
            <div className="mb-5 flex items-center gap-3 lg:hidden">
              <Logo size={44} />
              <div className="text-left">
                <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">
                  Yayasan Pendidikan Islam
                </p>
                <p className="text-xl font-extrabold text-slate-900">As-Saadah</p>
              </div>
            </div>
            <h2 className="text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl">
              Masuk ke Sistem
            </h2>
            <p className="mt-2 text-sm text-slate-600">
              Silakan masuk menggunakan akun GitHub yang terdaftar untuk mengakses Sistem Keuangan
              Sekolah Yayasan As-Saadah.
            </p>
          </div>

          {!supabaseConfigured && (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <div className="flex items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
                <div>
                  <p className="font-semibold">Konfigurasi Supabase belum terpasang</p>
                  <p className="mt-1 text-xs leading-relaxed text-amber-800">
                    Buat file <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">.env.local</code>{' '}
                    berdasarkan <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">.env.local.example</code>{' '}
                    lalu isi URL &amp; Publishable Key Supabase Anda, kemudian restart server Next.js.
                  </p>
                </div>
              </div>
            </div>
          )}

          {error && (
            <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 p-4 text-sm text-rose-800">
              <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-rose-600" />
              <p>{error}</p>
            </div>
          )}

          <div className="space-y-4">
            <button
              type="button"
              onClick={handleGitHubLogin}
              disabled={loading}
              className="flex w-full items-center justify-center gap-3 rounded-xl bg-emerald-700 px-5 py-3.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800 focus:outline-none focus:ring-2 focus:ring-emerald-600 focus:ring-offset-2 disabled:cursor-not-allowed disabled:opacity-70"
            >
              {loading ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Github className="h-5 w-5" />
              )}
              <span>{loading ? 'Mengarahkan ke GitHub...' : 'Login dengan GitHub'}</span>
            </button>

            <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-4 text-xs leading-relaxed text-emerald-900">
              <div className="flex items-center gap-2 font-semibold text-emerald-800">
                <ShieldCheck className="h-4 w-4" />
                Akses Terproteksi (Row Level Security)
              </div>
              <p className="mt-1 text-emerald-800/85">
                Seluruh data kas, siswa, dan tagihan SPP dilindungi autentikasi Supabase Auth.
                Pengguna yang belum login tidak dapat melihat maupun mengubah data keuangan.
              </p>
            </div>
          </div>

          <p className="text-center text-xs text-slate-400 lg:text-left">
            Hanya untuk bendahara, tata usaha, dan pengurus resmi Yayasan As-Saadah.
          </p>
        </div>
      </div>
    </div>
  );
}
