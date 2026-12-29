import Link from 'next/link';
import {
  Wallet,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  ArrowRight,
  PlusCircle,
  GraduationCap,
  FileBarChart2,
  Database,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import {
  formatRupiah,
  formatTanggal,
  getCurrentMonthYear,
  getNamaBulan,
  NAMA_BULAN_SINGKAT,
} from '@/lib/format';
import { CashflowChart } from '@/components/CashflowChart';
import type { MonthlyCashflow, Transaksi } from '@/lib/types';

export const dynamic = 'force-dynamic';

export default async function DashboardPage() {
  const supabase = await createClient();
  const { bulan: currentMonth, tahun: currentYear } = getCurrentMonthYear();

  const [transaksiRes, tunggakanRes] = await Promise.all([
    supabase
      .from('transaksi')
      .select('id, tanggal, kategori, keterangan, nominal, tipe, referensi_spp_id, created_at')
      .order('tanggal', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase
      .from('pembayaran_spp')
      .select('nominal, status')
      .eq('status', 'Belum Lunas'),
  ]);

  const hasError = Boolean(transaksiRes.error || tunggakanRes.error);
  const errorMessage = transaksiRes.error?.message || tunggakanRes.error?.message;

  const allTransaksi: Transaksi[] = (transaksiRes.data ?? []).map((row) => ({
    ...row,
    nominal: Number(row.nominal) || 0,
  }));

  const tunggakanRows = tunggakanRes.data ?? [];

  let totalPemasukanAll = 0;
  let totalPengeluaranAll = 0;
  let pemasukanBulanIni = 0;
  let pengeluaranBulanIni = 0;

  const monthPrefix = `${currentYear}-${String(currentMonth).padStart(2, '0')}`;

  for (const trx of allTransaksi) {
    const val = Number(trx.nominal) || 0;
    if (trx.tipe === 'pemasukan') {
      totalPemasukanAll += val;
      if (trx.tanggal.startsWith(monthPrefix)) pemasukanBulanIni += val;
    } else {
      totalPengeluaranAll += val;
      if (trx.tanggal.startsWith(monthPrefix)) pengeluaranBulanIni += val;
    }
  }

  const totalSaldoKas = totalPemasukanAll - totalPengeluaranAll;
  const totalTunggakanSpp = tunggakanRows.reduce(
    (sum, item) => sum + (Number(item.nominal) || 0),
    0
  );
  const jumlahTunggakanSpp = tunggakanRows.length;
  const surplusBulanIni = pemasukanBulanIni - pengeluaranBulanIni;

  // Bangun data grafik 6 bulan terakhir
  const cashflowMap = new Map<string, MonthlyCashflow>();
  const chartData: MonthlyCashflow[] = [];

  for (let i = 5; i >= 0; i--) {
    const d = new Date(currentYear, currentMonth - 1 - i, 1);
    const y = d.getFullYear();
    const m = d.getMonth() + 1;
    const key = `${y}-${String(m).padStart(2, '0')}`;
    const entry: MonthlyCashflow = {
      label: `${NAMA_BULAN_SINGKAT[m - 1]} ${String(y).slice(2)}`,
      bulan: m,
      tahun: y,
      pemasukan: 0,
      pengeluaran: 0,
    };
    cashflowMap.set(key, entry);
    chartData.push(entry);
  }

  for (const trx of allTransaksi) {
    const key = trx.tanggal.slice(0, 7);
    const target = cashflowMap.get(key);
    if (!target) continue;
    if (trx.tipe === 'pemasukan') {
      target.pemasukan += Number(trx.nominal) || 0;
    } else {
      target.pengeluaran += Number(trx.nominal) || 0;
    }
  }

  const transaksiTerbaru = allTransaksi.slice(0, 5);

  return (
    <div className="space-y-6">
      {/* Banner Selamat Datang */}
      <div className="relative overflow-hidden rounded-2xl bg-gradient-to-r from-emerald-800 via-emerald-700 to-emerald-600 p-6 text-white shadow-soft sm:p-7">
        <div className="relative z-10 flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <p className="text-xs font-semibold uppercase tracking-widest text-emerald-200">
              Ringkasan Keuangan &middot; {getNamaBulan(currentMonth)} {currentYear}
            </p>
            <h2 className="mt-1 text-2xl font-extrabold tracking-tight sm:text-3xl">
              Assalamu&apos;alaikum, Selamat Datang
            </h2>
            <p className="mt-1.5 max-w-2xl text-sm text-emerald-100">
              Pantau saldo kas, arus kas bulanan, dan tunggakan SPP Sekolah Yayasan As-Saadah
              secara langsung dan akurat.
            </p>
          </div>

          <div className="flex flex-wrap gap-2.5">
            <Link
              href="/transaksi"
              className="inline-flex items-center gap-2 rounded-xl bg-white px-4 py-2.5 text-sm font-semibold text-emerald-800 shadow-sm transition hover:bg-emerald-50"
            >
              <PlusCircle className="h-4 w-4" />
              Catat Transaksi
            </Link>
            <Link
              href="/spp"
              className="inline-flex items-center gap-2 rounded-xl border border-white/25 bg-emerald-900/35 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-900/55"
            >
              <GraduationCap className="h-4 w-4" />
              Kelola SPP
            </Link>
          </div>
        </div>
        <div className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full bg-emerald-400/20 blur-2xl" />
      </div>

      {/* Peringatan jika schema SQL belum dijalankan */}
      {hasError && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <div className="flex items-start gap-3">
            <Database className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
            <div>
              <p className="font-bold">Database Supabase belum siap</p>
              <p className="mt-1 text-xs leading-relaxed text-amber-800">
                Terjadi kendala saat membaca tabel ({errorMessage}). Pastikan Anda sudah menjalankan
                isi file <code className="rounded bg-amber-100 px-1 py-0.5 font-mono">supabase/schema.sql</code>{' '}
                di SQL Editor Supabase Dashboard.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 4 Kartu Ringkasan Utama */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <div className="rounded-2xl border border-emerald-100 bg-white p-5 shadow-soft">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Total Saldo Kas
              </p>
              <p
                className={`mt-2 text-2xl font-extrabold tracking-tight ${
                  totalSaldoKas < 0 ? 'text-rose-600' : 'text-emerald-800'
                }`}
              >
                {formatRupiah(totalSaldoKas)}
              </p>
              <p className="mt-1.5 text-xs text-slate-500">Akumulasi seluruh kas sekolah</p>
            </div>
            <div className="rounded-xl bg-emerald-100 p-2.5 text-emerald-700">
              <Wallet className="h-5 w-5" />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Pemasukan Bulan Ini
              </p>
              <p className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900">
                {formatRupiah(pemasukanBulanIni)}
              </p>
              <p className="mt-1.5 text-xs font-medium text-emerald-700">
                {getNamaBulan(currentMonth)} {currentYear}
              </p>
            </div>
            <div className="rounded-xl bg-emerald-50 p-2.5 text-emerald-600">
              <TrendingUp className="h-5 w-5" />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Pengeluaran Bulan Ini
              </p>
              <p className="mt-2 text-2xl font-extrabold tracking-tight text-slate-900">
                {formatRupiah(pengeluaranBulanIni)}
              </p>
              <p className="mt-1.5 text-xs font-medium text-rose-600">
                {getNamaBulan(currentMonth)} {currentYear}
              </p>
            </div>
            <div className="rounded-xl bg-rose-50 p-2.5 text-rose-600">
              <TrendingDown className="h-5 w-5" />
            </div>
          </div>
        </div>

        <div className="rounded-2xl border border-amber-200/70 bg-white p-5 shadow-soft">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Total Tunggakan SPP
              </p>
              <p className="mt-2 text-2xl font-extrabold tracking-tight text-amber-700">
                {formatRupiah(totalTunggakanSpp)}
              </p>
              <p className="mt-1.5 text-xs text-slate-500">
                {jumlahTunggakanSpp} tagihan belum lunas
              </p>
            </div>
            <div className="rounded-xl bg-amber-100 p-2.5 text-amber-700">
              <AlertTriangle className="h-5 w-5" />
            </div>
          </div>
        </div>
      </div>

      {/* Grafik Arus Kas & Panel Ringkas */}
      <div className="grid gap-6 xl:grid-cols-12">
        <div className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-soft xl:col-span-8">
          <div className="mb-5 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-bold text-slate-900">
                Grafik Arus Kas Bulanan
              </h3>
              <p className="text-xs text-slate-500">
                Perbandingan pemasukan &amp; pengeluaran 6 bulan terakhir
              </p>
            </div>
            <Link
              href="/laporan"
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-50"
            >
              <FileBarChart2 className="h-4 w-4" />
              Lihat Laporan
            </Link>
          </div>
          <CashflowChart data={chartData} />
        </div>

        <div className="flex flex-col gap-4 xl:col-span-4">
          <div className="flex-1 rounded-2xl border border-slate-200/80 bg-white p-6 shadow-soft">
            <h3 className="text-base font-bold text-slate-900">
              Status Kas Bulan Ini
            </h3>
            <p className="mt-0.5 text-xs text-slate-500">
              Selisih pemasukan terhadap pengeluaran
            </p>

            <div className="mt-5 rounded-xl bg-slate-50 p-4">
              <p className="text-xs font-medium text-slate-500">
                {surplusBulanIni >= 0 ? 'Surplus Bersih' : 'Defisit Bersih'}
              </p>
              <p
                className={`mt-1 text-2xl font-extrabold ${
                  surplusBulanIni >= 0 ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                {surplusBulanIni >= 0 ? '+' : ''}
                {formatRupiah(surplusBulanIni)}
              </p>
            </div>

            <div className="mt-4 space-y-3 text-sm">
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Total transaksi tercatat</span>
                <span className="font-semibold text-slate-900">{allTransaksi.length}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-500">Tagihan SPP belum lunas</span>
                <span className="font-semibold text-amber-700">{jumlahTunggakanSpp} tagihan</span>
              </div>
            </div>

            <div className="mt-6 border-t border-slate-100 pt-4">
              <Link
                href="/spp"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-emerald-50 px-4 py-2.5 text-sm font-semibold text-emerald-800 transition hover:bg-emerald-100"
              >
                Tindak Lanjut Tunggakan SPP
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>
        </div>
      </div>

      {/* Tabel 5 Transaksi Terbaru */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-soft">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-6 py-4">
          <div>
            <h3 className="text-base font-bold text-slate-900">5 Transaksi Terbaru</h3>
            <p className="text-xs text-slate-500">Aktivitas kas masuk &amp; keluar paling akhir</p>
          </div>
          <Link
            href="/transaksi"
            className="inline-flex items-center gap-1 text-sm font-semibold text-emerald-700 transition hover:text-emerald-800"
          >
            Semua Transaksi
            <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-6 py-3">Tanggal</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Keterangan</th>
                <th className="px-4 py-3">Tipe</th>
                <th className="px-6 py-3 text-right">Nominal</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {transaksiTerbaru.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-10 text-center text-sm text-slate-500">
                    Belum ada transaksi yang tercatat. Silakan tambah transaksi pertama Anda di menu{' '}
                    <Link href="/transaksi" className="font-semibold text-emerald-700 underline">
                      Kas &amp; Transaksi
                    </Link>
                    .
                  </td>
                </tr>
              ) : (
                transaksiTerbaru.map((trx) => {
                  const isIncome = trx.tipe === 'pemasukan';
                  return (
                    <tr key={trx.id} className="transition hover:bg-emerald-50/30">
                      <td className="whitespace-nowrap px-6 py-3.5 text-slate-600">
                        {formatTanggal(trx.tanggal)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-medium text-slate-900">
                        {trx.kategori}
                      </td>
                      <td className="max-w-xs truncate px-4 py-3.5 text-slate-600">
                        {trx.keterangan}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5">
                        <span
                          className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                            isIncome
                              ? 'bg-emerald-100 text-emerald-800'
                              : 'bg-rose-100 text-rose-800'
                          }`}
                        >
                          {isIncome ? 'Pemasukan' : 'Pengeluaran'}
                        </span>
                      </td>
                      <td
                        className={`whitespace-nowrap px-6 py-3.5 text-right font-bold ${
                          isIncome ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        {isIncome ? '+' : '-'}
                        {formatRupiah(trx.nominal)}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
