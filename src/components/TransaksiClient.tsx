'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  Plus,
  Pencil,
  Trash2,
  Search,
  TrendingUp,
  TrendingDown,
  Scale,
  Loader2,
  Link2,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  formatRupiah,
  formatTanggal,
  getTodayISO,
  getYearOptions,
  KATEGORI_PEMASUKAN,
  KATEGORI_PENGELUARAN,
  NAMA_BULAN,
} from '@/lib/format';
import { Modal } from '@/components/Modal';
import { Toast, type ToastState } from '@/components/Toast';
import type { TipeTransaksi, Transaksi } from '@/lib/types';

interface TransaksiClientProps {
  initialData: Transaksi[];
  initialError?: string;
}

interface FormState {
  tanggal: string;
  tipe: TipeTransaksi;
  kategori: string;
  keterangan: string;
  nominal: string;
}

const DEFAULT_FORM: FormState = {
  tanggal: getTodayISO(),
  tipe: 'pemasukan',
  kategori: KATEGORI_PEMASUKAN[0],
  keterangan: '',
  nominal: '',
};

export function TransaksiClient({ initialData, initialError }: TransaksiClientProps) {
  const router = useRouter();
  const [filterTipe, setFilterTipe] = useState<'semua' | TipeTransaksi>('semua');
  const [filterBulan, setFilterBulan] = useState<string>('semua');
  const [filterTahun, setFilterTahun] = useState<string>('semua');
  const [searchQuery, setSearchQuery] = useState('');

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<Transaksi | null>(null);
  const [form, setForm] = useState<FormState>(DEFAULT_FORM);
  const [submitting, setSubmitting] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<Transaksi | null>(null);
  const [deleting, setDeleting] = useState(false);

  const [toast, setToast] = useState<ToastState | null>(
    initialError ? { type: 'error', message: `Gagal memuat data: ${initialError}` } : null
  );

  const yearOptions = useMemo(() => {
    const set = new Set<number>(getYearOptions());
    for (const trx of initialData) {
      const y = Number(trx.tanggal.slice(0, 4));
      if (!Number.isNaN(y) && y > 2000) set.add(y);
    }
    return Array.from(set).sort((a, b) => b - a);
  }, [initialData]);

  const filteredData = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return initialData.filter((trx) => {
      if (filterTipe !== 'semua' && trx.tipe !== filterTipe) return false;
      if (filterTahun !== 'semua' && !trx.tanggal.startsWith(`${filterTahun}-`)) return false;
      if (filterBulan !== 'semua') {
        const monthStr = String(filterBulan).padStart(2, '0');
        if (trx.tanggal.slice(5, 7) !== monthStr) return false;
      }
      if (q) {
        const haystack = `${trx.kategori} ${trx.keterangan}`.toLowerCase();
        if (!haystack.includes(q)) return false;
      }
      return true;
    });
  }, [initialData, filterTipe, filterBulan, filterTahun, searchQuery]);

  const summary = useMemo(() => {
    let pemasukan = 0;
    let pengeluaran = 0;
    for (const trx of filteredData) {
      if (trx.tipe === 'pemasukan') pemasukan += Number(trx.nominal) || 0;
      else pengeluaran += Number(trx.nominal) || 0;
    }
    return { pemasukan, pengeluaran, selisih: pemasukan - pengeluaran };
  }, [filteredData]);

  const kategoriOptions =
    form.tipe === 'pemasukan' ? KATEGORI_PEMASUKAN : KATEGORI_PENGELUARAN;

  function openAddModal() {
    setEditing(null);
    setForm({
      ...DEFAULT_FORM,
      tanggal: getTodayISO(),
    });
    setModalOpen(true);
  }

  function openEditModal(trx: Transaksi) {
    setEditing(trx);
    setForm({
      tanggal: trx.tanggal,
      tipe: trx.tipe,
      kategori: trx.kategori,
      keterangan: trx.keterangan,
      nominal: String(Math.round(Number(trx.nominal) || 0)),
    });
    setModalOpen(true);
  }

  function handleTipeChange(nextTipe: TipeTransaksi) {
    const nextList =
      nextTipe === 'pemasukan' ? KATEGORI_PEMASUKAN : KATEGORI_PENGELUARAN;
    const keepKategori = (nextList as readonly string[]).includes(form.kategori);
    setForm((prev) => ({
      ...prev,
      tipe: nextTipe,
      kategori: keepKategori ? prev.kategori : nextList[0],
    }));
  }

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    const numericNominal = Number(form.nominal);

    if (!form.tanggal) {
      setToast({ type: 'error', message: 'Tanggal wajib diisi.' });
      return;
    }
    if (!form.kategori.trim() || !form.keterangan.trim()) {
      setToast({ type: 'error', message: 'Kategori dan keterangan wajib diisi.' });
      return;
    }
    if (Number.isNaN(numericNominal) || numericNominal <= 0) {
      setToast({ type: 'error', message: 'Nominal harus lebih besar dari Rp 0.' });
      return;
    }

    setSubmitting(true);
    const supabase = createClient();

    const payload = {
      tanggal: form.tanggal,
      tipe: form.tipe,
      kategori: form.kategori.trim(),
      keterangan: form.keterangan.trim(),
      nominal: numericNominal,
    };

    const result = editing
      ? await supabase.from('transaksi').update(payload).eq('id', editing.id)
      : await supabase.from('transaksi').insert(payload);

    setSubmitting(false);

    if (result.error) {
      setToast({ type: 'error', message: result.error.message });
      return;
    }

    setModalOpen(false);
    setToast({
      type: 'success',
      message: editing ? 'Transaksi berhasil diperbarui.' : 'Transaksi baru berhasil ditambahkan.',
    });
    router.refresh();
  }

  async function handleConfirmDelete() {
    if (!deleteTarget) return;
    setDeleting(true);
    const supabase = createClient();

    const { error } = await supabase
      .from('transaksi')
      .delete()
      .eq('id', deleteTarget.id);

    setDeleting(false);

    if (error) {
      setToast({ type: 'error', message: error.message });
      return;
    }

    setDeleteTarget(null);
    setToast({ type: 'success', message: 'Transaksi berhasil dihapus.' });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {/* Header Halaman */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
            Kas &amp; Transaksi
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Kelola seluruh catatan pemasukan dan pengeluaran kas Yayasan As-Saadah.
          </p>
        </div>

        <button
          type="button"
          onClick={openAddModal}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800"
        >
          <Plus className="h-4 w-4" />
          Tambah Transaksi
        </button>
      </div>

      {/* Ringkasan Hasil Filter */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="flex items-center gap-4 rounded-2xl border border-emerald-100 bg-white p-4 shadow-soft">
          <div className="rounded-xl bg-emerald-50 p-3 text-emerald-700">
            <TrendingUp className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Total Pemasukan
            </p>
            <p className="mt-0.5 text-lg font-extrabold text-emerald-700">
              {formatRupiah(summary.pemasukan)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 rounded-2xl border border-rose-100 bg-white p-4 shadow-soft">
          <div className="rounded-xl bg-rose-50 p-3 text-rose-600">
            <TrendingDown className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Total Pengeluaran
            </p>
            <p className="mt-0.5 text-lg font-extrabold text-rose-600">
              {formatRupiah(summary.pengeluaran)}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-4 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-soft">
          <div className="rounded-xl bg-slate-100 p-3 text-slate-700">
            <Scale className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
              Selisih (Netto)
            </p>
            <p
              className={`mt-0.5 text-lg font-extrabold ${
                summary.selisih >= 0 ? 'text-emerald-800' : 'text-rose-600'
              }`}
            >
              {summary.selisih >= 0 ? '+' : ''}
              {formatRupiah(summary.selisih)}
            </p>
          </div>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-soft">
        <div className="grid gap-3 md:grid-cols-12">
          <div className="relative md:col-span-5">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari kategori atau keterangan..."
              className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div className="md:col-span-3">
            <select
              value={filterTipe}
              onChange={(e) => setFilterTipe(e.target.value as 'semua' | TipeTransaksi)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              aria-label="Filter tipe transaksi"
            >
              <option value="semua">Semua Tipe</option>
              <option value="pemasukan">Pemasukan</option>
              <option value="pengeluaran">Pengeluaran</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={filterBulan}
              onChange={(e) => setFilterBulan(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              aria-label="Filter bulan"
            >
              <option value="semua">Semua Bulan</option>
              {NAMA_BULAN.map((nama, idx) => (
                <option key={nama} value={String(idx + 1)}>
                  {nama}
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <select
              value={filterTahun}
              onChange={(e) => setFilterTahun(e.target.value)}
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm text-slate-900 focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              aria-label="Filter tahun"
            >
              <option value="semua">Semua Tahun</option>
              {yearOptions.map((y) => (
                <option key={y} value={String(y)}>
                  {y}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Tabel Transaksi */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-soft">
        <div className="flex items-center justify-between border-b border-slate-100 px-6 py-3.5 text-xs font-medium text-slate-500">
          <span>Menampilkan {filteredData.length} transaksi</span>
          {(filterTipe !== 'semua' ||
            filterBulan !== 'semua' ||
            filterTahun !== 'semua' ||
            searchQuery) && (
            <button
              type="button"
              onClick={() => {
                setFilterTipe('semua');
                setFilterBulan('semua');
                setFilterTahun('semua');
                setSearchQuery('');
              }}
              className="font-semibold text-emerald-700 hover:underline"
            >
              Reset Filter
            </button>
          )}
        </div>

        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-100 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                <th className="px-6 py-3">Tanggal</th>
                <th className="px-4 py-3">Kategori</th>
                <th className="px-4 py-3">Keterangan</th>
                <th className="px-4 py-3">Tipe</th>
                <th className="px-4 py-3 text-right">Nominal</th>
                <th className="px-6 py-3 text-right">Aksi</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredData.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-12 text-center text-sm text-slate-500">
                    Tidak ada transaksi yang sesuai dengan filter.
                  </td>
                </tr>
              ) : (
                filteredData.map((trx) => {
                  const isIncome = trx.tipe === 'pemasukan';
                  return (
                    <tr key={trx.id} className="transition hover:bg-emerald-50/30">
                      <td className="whitespace-nowrap px-6 py-3.5 text-slate-600">
                        {formatTanggal(trx.tanggal)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-slate-900">
                        {trx.kategori}
                      </td>
                      <td className="px-4 py-3.5 text-slate-600">
                        <p className="max-w-sm leading-snug">{trx.keterangan}</p>
                        {trx.referensi_spp_id && (
                          <span className="mt-1 inline-flex items-center gap-1 rounded bg-emerald-50 px-1.5 py-0.5 text-[11px] font-medium text-emerald-700">
                            <Link2 className="h-3 w-3" />
                            Otomatis dari SPP
                          </span>
                        )}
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
                        className={`whitespace-nowrap px-4 py-3.5 text-right font-bold ${
                          isIncome ? 'text-emerald-700' : 'text-rose-600'
                        }`}
                      >
                        {isIncome ? '+' : '-'}
                        {formatRupiah(trx.nominal)}
                      </td>
                      <td className="whitespace-nowrap px-6 py-3.5 text-right">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openEditModal(trx)}
                            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-emerald-50 hover:text-emerald-700"
                            title="Edit transaksi"
                            aria-label="Edit transaksi"
                          >
                            <Pencil className="h-4 w-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setDeleteTarget(trx)}
                            className="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
                            title="Hapus transaksi"
                            aria-label="Hapus transaksi"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal Tambah / Edit Transaksi */}
      <Modal
        open={modalOpen}
        onClose={() => !submitting && setModalOpen(false)}
        title={editing ? 'Edit Transaksi' : 'Tambah Transaksi Baru'}
        description="Isi detail arus kas masuk atau keluar dengan lengkap."
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Pilihan Tipe */}
          <div>
            <label className="mb-1.5 block text-sm font-semibold text-slate-700">
              Tipe Transaksi
            </label>
            <div className="grid grid-cols-2 gap-2.5">
              <button
                type="button"
                onClick={() => handleTipeChange('pemasukan')}
                className={`rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                  form.tipe === 'pemasukan'
                    ? 'border-emerald-600 bg-emerald-50 text-emerald-800 ring-1 ring-emerald-500/30'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                + Pemasukan
              </button>
              <button
                type="button"
                onClick={() => handleTipeChange('pengeluaran')}
                className={`rounded-xl border px-4 py-2.5 text-sm font-semibold transition ${
                  form.tipe === 'pengeluaran'
                    ? 'border-rose-500 bg-rose-50 text-rose-700 ring-1 ring-rose-500/30'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50'
                }`}
              >
                - Pengeluaran
              </button>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="trx-tanggal"
                className="mb-1.5 block text-sm font-semibold text-slate-700"
              >
                Tanggal
              </label>
              <input
                id="trx-tanggal"
                type="date"
                required
                value={form.tanggal}
                onChange={(e) => setForm((prev) => ({ ...prev, tanggal: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <div>
              <label
                htmlFor="trx-nominal"
                className="mb-1.5 block text-sm font-semibold text-slate-700"
              >
                Nominal (Rp)
              </label>
              <input
                id="trx-nominal"
                type="number"
                min={1}
                step="1"
                required
                placeholder="250000"
                value={form.nominal}
                onChange={(e) => setForm((prev) => ({ ...prev, nominal: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="trx-kategori"
              className="mb-1.5 block text-sm font-semibold text-slate-700"
            >
              Kategori
            </label>
            <select
              id="trx-kategori"
              value={form.kategori}
              onChange={(e) => setForm((prev) => ({ ...prev, kategori: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            >
              {!(kategoriOptions as readonly string[]).includes(form.kategori) && (
                <option value={form.kategori}>{form.kategori}</option>
              )}
              {kategoriOptions.map((kat) => (
                <option key={kat} value={kat}>
                  {kat}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="trx-keterangan"
              className="mb-1.5 block text-sm font-semibold text-slate-700"
            >
              Keterangan
            </label>
            <textarea
              id="trx-keterangan"
              rows={3}
              required
              placeholder="Contoh: Infaq Jumat pekan ke-2 atau Pembayaran listrik sekolah"
              value={form.keterangan}
              onChange={(e) => setForm((prev) => ({ ...prev, keterangan: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              disabled={submitting}
              onClick={() => setModalOpen(false)}
              className="rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 transition hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-800 disabled:opacity-60"
            >
              {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
              {editing ? 'Simpan Perubahan' : 'Simpan Transaksi'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Konfirmasi Hapus */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => !deleting && setDeleteTarget(null)}
        title="Hapus Transaksi?"
        description="Tindakan ini tidak dapat dibatalkan."
        maxWidthClass="max-w-md"
      >
        {deleteTarget && (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
              <p className="font-semibold text-slate-900">{deleteTarget.kategori}</p>
              <p className="mt-0.5 text-slate-600">{deleteTarget.keterangan}</p>
              <p className="mt-2 font-bold text-slate-900">
                {formatRupiah(deleteTarget.nominal)} ({formatTanggal(deleteTarget.tanggal)})
              </p>
            </div>

            {deleteTarget.referensi_spp_id && (
              <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-800">
                Catatan: Transaksi ini berasal otomatis dari pembayaran SPP. Jika ingin membatalkan
                status lunas SPP sekaligus menghapus kas ini, sebaiknya gunakan tombol
                &ldquo;Batalkan Lunas&rdquo; di menu Pembayaran SPP.
              </p>
            )}

            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                disabled={deleting}
                onClick={() => setDeleteTarget(null)}
                className="rounded-xl border border-slate-200 bg-white px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={handleConfirmDelete}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {deleting && <Loader2 className="h-4 w-4 animate-spin" />}
                Ya, Hapus
              </button>
            </div>
          </div>
        )}
      </Modal>

      <Toast toast={toast} onClose={() => setToast(null)} />
    </div>
  );
}
