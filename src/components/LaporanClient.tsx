'use client';

import { useMemo, useState } from 'react';
import { Printer, Calendar, AlertCircle } from 'lucide-react';
import {
  formatRupiah,
  formatTanggal,
  getCurrentMonthYear,
  getNamaBulan,
  getYearOptions,
  NAMA_BULAN,
} from '@/lib/format';
import { Logo } from '@/components/Logo';
import type { PembayaranSpp, Transaksi } from '@/lib/types';

interface LaporanClientProps {
  transaksi: Transaksi[];
  spp: PembayaranSpp[];
  initialError?: string;
}

export function LaporanClient({ transaksi, spp, initialError }: LaporanClientProps) {
  const { bulan: curBulan, tahun: curTahun } = getCurrentMonthYear();
  const [mode, setMode] = useState<'bulanan' | 'tahunan'>('bulanan');
  const [selectedBulan, setSelectedBulan] = useState<number>(curBulan);
  const [selectedTahun, setSelectedTahun] = useState<number>(curTahun);

  const yearOptions = useMemo(() => {
    const set = new Set<number>(getYearOptions());
    for (const t of transaksi) {
      const y = Number(t.tanggal.slice(0, 4));
      if (!Number.isNaN(y) && y > 2000) set.add(y);
    }
    for (const s of spp) set.add(s.tahun);
    return Array.from(set).sort((a, b) => b - a);
  }, [transaksi, spp]);

  const periodPrefix =
    mode === 'bulanan'
      ? `${selectedTahun}-${String(selectedBulan).padStart(2, '0')}`
      : `${selectedTahun}-`;

  const periodTransaksi = useMemo(() => {
    return transaksi
      .filter((t) => t.tanggal.startsWith(periodPrefix))
      .sort((a, b) => a.tanggal.localeCompare(b.tanggal));
  }, [transaksi, periodPrefix]);

  const saldoAwal = useMemo(() => {
    const boundary =
      mode === 'bulanan'
        ? `${selectedTahun}-${String(selectedBulan).padStart(2, '0')}-01`
        : `${selectedTahun}-01-01`;

    return transaksi.reduce((acc, t) => {
      if (t.tanggal >= boundary) return acc;
      const val = Number(t.nominal) || 0;
      return acc + (t.tipe === 'pemasukan' ? val : -val);
    }, 0);
  }, [transaksi, mode, selectedBulan, selectedTahun]);

  const totals = useMemo(() => {
    let pemasukan = 0;
    let pengeluaran = 0;
    const katMasuk = new Map<string, number>();
    const katKeluar = new Map<string, number>();

    for (const t of periodTransaksi) {
      const nom = Number(t.nominal) || 0;
      if (t.tipe === 'pemasukan') {
        pemasukan += nom;
        katMasuk.set(t.kategori, (katMasuk.get(t.kategori) ?? 0) + nom);
      } else {
        pengeluaran += nom;
        katKeluar.set(t.kategori, (katKeluar.get(t.kategori) ?? 0) + nom);
      }
    }

    const selisih = pemasukan - pengeluaran;
    const saldoAkhir = saldoAwal + selisih;

    return {
      pemasukan,
      pengeluaran,
      selisih,
      saldoAkhir,
      kategoriPemasukan: Array.from(katMasuk.entries()).sort((a, b) => b[1] - a[1]),
      kategoriPengeluaran: Array.from(katKeluar.entries()).sort((a, b) => b[1] - a[1]),
    };
  }, [periodTransaksi, saldoAwal]);

  const sppSummary = useMemo(() => {
    const rows = spp.filter((s) =>
      mode === 'bulanan'
        ? s.tahun === selectedTahun && s.bulan === selectedBulan
        : s.tahun === selectedTahun
    );
    let lunas = 0;
    let belumLunas = 0;
    let countLunas = 0;
    let countBelum = 0;

    for (const r of rows) {
      const nom = Number(r.nominal) || 0;
      if (r.status === 'Lunas') {
        lunas += nom;
        countLunas++;
      } else {
        belumLunas += nom;
        countBelum++;
      }
    }

    return { lunas, belumLunas, countLunas, countBelum };
  }, [spp, mode, selectedBulan, selectedTahun]);

  const yearlyBreakdown = useMemo(() => {
    return NAMA_BULAN.map((nama, idx) => {
      const bulan = idx + 1;
      const key = `${selectedTahun}-${String(bulan).padStart(2, '0')}`;
      let pemasukan = 0;
      let pengeluaran = 0;
      for (const t of periodTransaksi) {
        if (!t.tanggal.startsWith(key)) continue;
        const nom = Number(t.nominal) || 0;
        if (t.tipe === 'pemasukan') pemasukan += nom;
        else pengeluaran += nom;
      }
      return {
        bulan,
        nama,
        pemasukan,
        pengeluaran,
        selisih: pemasukan - pengeluaran,
      };
    });
  }, [periodTransaksi, selectedTahun]);

  const periodTitle =
    mode === 'bulanan'
      ? `${getNamaBulan(selectedBulan)} ${selectedTahun}`
      : `Tahun ${selectedTahun}`;

  const printDateText = useMemo(() => {
    const now = new Date();
    return `${now.getDate()} ${getNamaBulan(now.getMonth() + 1)} ${now.getFullYear()}`;
  }, []);

  return (
    <div className="space-y-6">
      {/* Toolbar Kontrol (disembunyikan saat cetak) */}
      <div className="no-print flex flex-col justify-between gap-4 rounded-2xl border border-slate-200/80 bg-white p-5 shadow-soft lg:flex-row lg:items-center">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-slate-900">
            Laporan Keuangan
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Rekapitulasi pemasukan, pengeluaran, dan realisasi SPP siap cetak (A4).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
            <button
              type="button"
              onClick={() => setMode('bulanan')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:text-sm ${
                mode === 'bulanan'
                  ? 'bg-emerald-700 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Per Bulan
            </button>
            <button
              type="button"
              onClick={() => setMode('tahunan')}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition sm:text-sm ${
                mode === 'tahunan'
                  ? 'bg-emerald-700 text-white shadow-sm'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              Rekap Tahunan
            </button>
          </div>

          {mode === 'bulanan' && (
            <select
              value={selectedBulan}
              onChange={(e) => setSelectedBulan(Number(e.target.value))}
              className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              aria-label="Pilih bulan laporan"
            >
              {NAMA_BULAN.map((nama, idx) => (
                <option key={nama} value={idx + 1}>
                  {nama}
                </option>
              ))}
            </select>
          )}

          <select
            value={selectedTahun}
            onChange={(e) => setSelectedTahun(Number(e.target.value))}
            className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2 text-sm font-medium text-slate-800 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            aria-label="Pilih tahun laporan"
          >
            {yearOptions.map((y) => (
              <option key={y} value={y}>
                {y}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800"
          >
            <Printer className="h-4 w-4" />
            Cetak Laporan
          </button>
        </div>
      </div>

      {initialError && (
        <div className="no-print flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-amber-600" />
          <p>Gagal memuat sebagian data laporan: {initialError}</p>
        </div>
      )}

      {/* Kertas Laporan Siap Cetak */}
      <article className="print-container rounded-2xl border border-slate-200/90 bg-white p-6 shadow-soft sm:p-10">
        {/* Kop Surat Yayasan */}
        <header className="border-b-2 border-emerald-800 pb-5">
          <div className="flex flex-col items-center justify-between gap-4 sm:flex-row sm:items-start">
            <div className="flex items-center gap-4 text-center sm:text-left">
              <Logo size={54} />
              <div>
                <p className="text-xs font-bold uppercase tracking-widest text-emerald-700">
                  Yayasan Pendidikan Islam
                </p>
                <h1 className="text-2xl font-extrabold tracking-tight text-emerald-950">
                  YAYASAN AS-SAADAH
                </h1>
                <p className="mt-0.5 text-xs text-slate-500">
                  Laporan Keuangan Resmi Sekolah &middot; Dicetak pada {printDateText}
                </p>
              </div>
            </div>

            <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-center sm:text-right">
              <p className="text-[10px] font-bold uppercase tracking-wider text-emerald-700">
                Periode Laporan
              </p>
              <p className="mt-0.5 inline-flex items-center gap-1.5 text-sm font-extrabold text-emerald-950">
                <Calendar className="h-3.5 w-3.5 text-emerald-700 no-print" />
                {periodTitle}
              </p>
            </div>
          </div>
        </header>

        {/* Ringkasan Keuangan */}
        <section className="mt-6 print-break-inside-avoid">
          <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
            I. Ringkasan Arus Kas
          </h3>
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500">
                Saldo Awal
              </p>
              <p className="mt-1 text-base font-extrabold text-slate-900">
                {formatRupiah(saldoAwal)}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-700">
                Total Pemasukan
              </p>
              <p className="mt-1 text-base font-extrabold text-emerald-800">
                +{formatRupiah(totals.pemasukan)}
              </p>
            </div>
            <div className="rounded-xl border border-rose-200 bg-rose-50/70 p-3.5">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-rose-700">
                Total Pengeluaran
              </p>
              <p className="mt-1 text-base font-extrabold text-rose-700">
                -{formatRupiah(totals.pengeluaran)}
              </p>
            </div>
            <div className="rounded-xl border border-emerald-700 bg-emerald-800 p-3.5 text-white">
              <p className="text-[11px] font-semibold uppercase tracking-wide text-emerald-200">
                Saldo Akhir
              </p>
              <p className="mt-1 text-base font-extrabold">
                {formatRupiah(totals.saldoAkhir)}
              </p>
            </div>
          </div>

          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs">
              <span className="text-slate-500">Surplus / Defisit Periode: </span>
              <span
                className={`font-bold ${
                  totals.selisih >= 0 ? 'text-emerald-700' : 'text-rose-600'
                }`}
              >
                {totals.selisih >= 0 ? '+' : ''}
                {formatRupiah(totals.selisih)}
              </span>
            </div>
            <div className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs">
              <span className="text-slate-500">SPP Lunas: </span>
              <span className="font-bold text-emerald-700">
                {formatRupiah(sppSummary.lunas)} ({sppSummary.countLunas})
              </span>
            </div>
            <div className="rounded-xl border border-slate-200 px-4 py-2.5 text-xs">
              <span className="text-slate-500">Tunggakan SPP: </span>
              <span className="font-bold text-amber-700">
                {formatRupiah(sppSummary.belumLunas)} ({sppSummary.countBelum})
              </span>
            </div>
          </div>
        </section>

        {/* Rekap per Kategori */}
        <section className="mt-7 grid gap-4 md:grid-cols-2 print-break-inside-avoid">
          <div className="overflow-hidden rounded-xl border border-slate-200">
            <div className="bg-emerald-50 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-emerald-900">
              II. Rekap Pemasukan per Kategori
            </div>
            <table className="w-full text-sm">
              <tbody className="divide-y divide-slate-100">
                {totals.kategoriPemasukan.length === 0 ? (
                  <tr>
                    <td className="px-4 py-4 text-center text-xs text-slate-400">
                      Tidak ada pemasukan pada periode ini.
                    </td>
                  </tr>
                ) : (
                  totals.kategoriPemasukan.map(([kat, nom]) => (
                    <tr key={kat}>
                      <td className="px-4 py-2 text-slate-700">{kat}</td>
                      <td className="px-4 py-2 text-right font-semibold text-emerald-800">
                        {formatRupiah(nom)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot>
                <tr className="border-t border-emerald-200 bg-emerald-50/50 font-bold">
                  <td className="px-4 py-2 text-emerald-950">Total Pemasukan</td>
                  <td className="px-4 py-2 text-right text-emerald-800">
                    {formatRupiah(totals.pemasukan)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>

          <div className="overflow-hidden rounded-xl border border-slate-200">
            <div className="bg-rose-50 px-4 py-2.5 text-xs font-bold uppercase tracking-wider text-rose-900">
              III. Rekap Pengeluaran per Kategori
            </div>
            <table className="w-full text-sm">
              <tbody className="divide-y divide-slate-100">
                {totals.kategoriPengeluaran.length === 0 ? (
                  <tr>
                    <td className="px-4 py-4 text-center text-xs text-slate-400">
                      Tidak ada pengeluaran pada periode ini.
                    </td>
                  </tr>
                ) : (
                  totals.kategoriPengeluaran.map(([kat, nom]) => (
                    <tr key={kat}>
                      <td className="px-4 py-2 text-slate-700">{kat}</td>
                      <td className="px-4 py-2 text-right font-semibold text-rose-700">
                        {formatRupiah(nom)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
              <tfoot>
                <tr className="border-t border-rose-200 bg-rose-50/50 font-bold">
                  <td className="px-4 py-2 text-rose-950">Total Pengeluaran</td>
                  <td className="px-4 py-2 text-right text-rose-700">
                    {formatRupiah(totals.pengeluaran)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        {/* Rincian Transaksi (Bulanan) atau Rekap 12 Bulan (Tahunan) */}
        <section className="mt-7">
          <h3 className="mb-3 text-xs font-bold uppercase tracking-wider text-slate-500">
            {mode === 'bulanan'
              ? `IV. Rincian Transaksi ${periodTitle}`
              : `IV. Rekapitulasi Arus Kas per Bulan Tahun ${selectedTahun}`}
          </h3>

          <div className="overflow-hidden rounded-xl border border-slate-200">
            {mode === 'bulanan' ? (
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-100 text-xs font-bold uppercase tracking-wider text-slate-600">
                    <th className="px-3.5 py-2.5 w-10">No</th>
                    <th className="px-3.5 py-2.5 whitespace-nowrap">Tanggal</th>
                    <th className="px-3.5 py-2.5">Kategori</th>
                    <th className="px-3.5 py-2.5">Keterangan</th>
                    <th className="px-3.5 py-2.5 text-right whitespace-nowrap">Pemasukan</th>
                    <th className="px-3.5 py-2.5 text-right whitespace-nowrap">Pengeluaran</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {periodTransaksi.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-8 text-center text-xs text-slate-400">
                        Belum ada transaksi pada bulan {periodTitle}.
                      </td>
                    </tr>
                  ) : (
                    periodTransaksi.map((trx, index) => (
                      <tr key={trx.id}>
                        <td className="px-3.5 py-2 text-slate-500">{index + 1}</td>
                        <td className="px-3.5 py-2 whitespace-nowrap text-slate-700">
                          {formatTanggal(trx.tanggal)}
                        </td>
                        <td className="px-3.5 py-2 font-medium text-slate-900">
                          {trx.kategori}
                        </td>
                        <td className="px-3.5 py-2 text-slate-600">{trx.keterangan}</td>
                        <td className="px-3.5 py-2 text-right whitespace-nowrap font-semibold text-emerald-700">
                          {trx.tipe === 'pemasukan' ? formatRupiah(trx.nominal) : '-'}
                        </td>
                        <td className="px-3.5 py-2 text-right whitespace-nowrap font-semibold text-rose-600">
                          {trx.tipe === 'pengeluaran' ? formatRupiah(trx.nominal) : '-'}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-300 bg-slate-50 font-bold text-slate-900">
                    <td colSpan={4} className="px-3.5 py-2.5 text-right">
                      TOTAL
                    </td>
                    <td className="px-3.5 py-2.5 text-right text-emerald-800 whitespace-nowrap">
                      {formatRupiah(totals.pemasukan)}
                    </td>
                    <td className="px-3.5 py-2.5 text-right text-rose-700 whitespace-nowrap">
                      {formatRupiah(totals.pengeluaran)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            ) : (
              <table className="w-full text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-100 text-xs font-bold uppercase tracking-wider text-slate-600">
                    <th className="px-4 py-2.5">Bulan</th>
                    <th className="px-4 py-2.5 text-right">Pemasukan</th>
                    <th className="px-4 py-2.5 text-right">Pengeluaran</th>
                    <th className="px-4 py-2.5 text-right">Surplus / Defisit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {yearlyBreakdown.map((item) => (
                    <tr key={item.bulan}>
                      <td className="px-4 py-2 font-medium text-slate-900">
                        {item.nama} {selectedTahun}
                      </td>
                      <td className="px-4 py-2 text-right text-emerald-700 font-semibold">
                        {formatRupiah(item.pemasukan)}
                      </td>
                      <td className="px-4 py-2 text-right text-rose-600 font-semibold">
                        {formatRupiah(item.pengeluaran)}
                      </td>
                      <td
                        className={`px-4 py-2 text-right font-bold ${
                          item.selisih >= 0 ? 'text-emerald-800' : 'text-rose-700'
                        }`}
                      >
                        {item.selisih >= 0 ? '+' : ''}
                        {formatRupiah(item.selisih)}
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="border-t-2 border-slate-300 bg-slate-50 font-bold">
                    <td className="px-4 py-2.5 text-slate-900">TOTAL {selectedTahun}</td>
                    <td className="px-4 py-2.5 text-right text-emerald-800">
                      {formatRupiah(totals.pemasukan)}
                    </td>
                    <td className="px-4 py-2.5 text-right text-rose-700">
                      {formatRupiah(totals.pengeluaran)}
                    </td>
                    <td
                      className={`px-4 py-2.5 text-right ${
                        totals.selisih >= 0 ? 'text-emerald-800' : 'text-rose-700'
                      }`}
                    >
                      {totals.selisih >= 0 ? '+' : ''}
                      {formatRupiah(totals.selisih)}
                    </td>
                  </tr>
                </tfoot>
              </table>
            )}
          </div>
        </section>

        {/* Blok Tanda Tangan */}
        <section className="mt-10 grid grid-cols-2 gap-8 pt-4 text-center text-sm print-break-inside-avoid">
          <div>
            <p className="text-slate-600">Mengetahui,</p>
            <p className="font-semibold text-slate-900">Ketua Yayasan As-Saadah</p>
            <div className="h-20" />
            <p className="mx-auto w-48 border-b border-slate-400 pb-1 font-bold text-slate-900">
              ( ........................................ )
            </p>
          </div>

          <div>
            <p className="text-slate-600">{printDateText}</p>
            <p className="font-semibold text-slate-900">Bendahara Sekolah</p>
            <div className="h-20" />
            <p className="mx-auto w-48 border-b border-slate-400 pb-1 font-bold text-slate-900">
              ( ........................................ )
            </p>
          </div>
        </section>
      </article>
    </div>
  );
}
