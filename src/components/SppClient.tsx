'use client';

import { useMemo, useState } from 'react';
import { useRouter } from 'next/navigation';
import {
  CheckCircle2,
  Plus,
  Pencil,
  Trash2,
  Search,
  Sparkles,
  Users,
  Receipt,
  Loader2,
  RotateCcw,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import {
  formatRupiah,
  formatTanggal,
  getCurrentMonthYear,
  getNamaBulan,
  getTodayISO,
  getYearOptions,
  KELAS_OPTIONS,
  NAMA_BULAN,
} from '@/lib/format';
import { Modal } from '@/components/Modal';
import { Toast, type ToastState } from '@/components/Toast';
import type { PembayaranSppWithSiswa, Siswa, StatusSpp } from '@/lib/types';

interface SppClientProps {
  initialTagihan: PembayaranSppWithSiswa[];
  initialSiswa: Siswa[];
  initialError?: string;
}

interface TagihanForm {
  siswa_id: string;
  bulan: string;
  tahun: string;
  nominal: string;
  catatan: string;
}

interface SiswaForm {
  nis: string;
  nama: string;
  kelas: string;
  nominal_spp_default: string;
  nama_wali: string;
  no_hp_wali: string;
  aktif: boolean;
}

export function SppClient({ initialTagihan, initialSiswa, initialError }: SppClientProps) {
  const router = useRouter();
  const { bulan: curBulan, tahun: curTahun } = getCurrentMonthYear();

  const [tab, setTab] = useState<'tagihan' | 'siswa'>('tagihan');

  // Filter Tagihan SPP
  const [filterBulan, setFilterBulan] = useState<string>(String(curBulan));
  const [filterTahun, setFilterTahun] = useState<string>(String(curTahun));
  const [filterKelas, setFilterKelas] = useState<string>('semua');
  const [filterStatus, setFilterStatus] = useState<'semua' | StatusSpp>('semua');
  const [searchTagihan, setSearchTagihan] = useState('');

  // Filter Siswa
  const [searchSiswa, setSearchSiswa] = useState('');
  const [filterSiswaKelas, setFilterSiswaKelas] = useState<string>('semua');

  // Modal Tagihan
  const [tagihanModalOpen, setTagihanModalOpen] = useState(false);
  const [editingTagihan, setEditingTagihan] = useState<PembayaranSppWithSiswa | null>(null);
  const [tagihanForm, setTagihanForm] = useState<TagihanForm>({
    siswa_id: initialSiswa[0]?.id ?? '',
    bulan: String(curBulan),
    tahun: String(curTahun),
    nominal: String(initialSiswa[0]?.nominal_spp_default ?? 250000),
    catatan: '',
  });
  const [savingTagihan, setSavingTagihan] = useState(false);

  // Modal Tandai Lunas
  const [lunasTarget, setLunasTarget] = useState<PembayaranSppWithSiswa | null>(null);
  const [tanggalBayar, setTanggalBayar] = useState(getTodayISO());
  const [processingLunas, setProcessingLunas] = useState(false);

  // Modal Batalkan Lunas
  const [batalTarget, setBatalTarget] = useState<PembayaranSppWithSiswa | null>(null);
  const [processingBatal, setProcessingBatal] = useState(false);

  // Modal Hapus Tagihan
  const [deleteTagihanTarget, setDeleteTagihanTarget] =
    useState<PembayaranSppWithSiswa | null>(null);
  const [deletingTagihan, setDeletingTagihan] = useState(false);

  // Generate Batch
  const [generatingBatch, setGeneratingBatch] = useState(false);

  // Modal Siswa
  const [siswaModalOpen, setSiswaModalOpen] = useState(false);
  const [editingSiswa, setEditingSiswa] = useState<Siswa | null>(null);
  const [siswaForm, setSiswaForm] = useState<SiswaForm>({
    nis: '',
    nama: '',
    kelas: KELAS_OPTIONS[0],
    nominal_spp_default: '250000',
    nama_wali: '',
    no_hp_wali: '',
    aktif: true,
  });
  const [savingSiswa, setSavingSiswa] = useState(false);

  // Modal Hapus Siswa
  const [deleteSiswaTarget, setDeleteSiswaTarget] = useState<Siswa | null>(null);
  const [deletingSiswa, setDeletingSiswa] = useState(false);

  const [toast, setToast] = useState<ToastState | null>(
    initialError ? { type: 'error', message: `Gagal memuat data SPP: ${initialError}` } : null
  );

  const yearOptions = useMemo(() => {
    const set = new Set<number>(getYearOptions());
    for (const row of initialTagihan) set.add(row.tahun);
    return Array.from(set).sort((a, b) => b - a);
  }, [initialTagihan]);

  const kelasOptions = useMemo(() => {
    const set = new Set<string>(KELAS_OPTIONS);
    for (const s of initialSiswa) {
      if (s.kelas) set.add(s.kelas);
    }
    return Array.from(set).sort();
  }, [initialSiswa]);

  const filteredTagihan = useMemo(() => {
    const q = searchTagihan.trim().toLowerCase();
    return initialTagihan.filter((row) => {
      if (filterBulan !== 'semua' && row.bulan !== Number(filterBulan)) return false;
      if (filterTahun !== 'semua' && row.tahun !== Number(filterTahun)) return false;
      if (filterStatus !== 'semua' && row.status !== filterStatus) return false;
      if (filterKelas !== 'semua' && row.siswa?.kelas !== filterKelas) return false;
      if (q) {
        const hay = `${row.siswa?.nama ?? ''} ${row.siswa?.nis ?? ''} ${row.siswa?.kelas ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [initialTagihan, filterBulan, filterTahun, filterKelas, filterStatus, searchTagihan]);

  const filteredSiswa = useMemo(() => {
    const q = searchSiswa.trim().toLowerCase();
    return initialSiswa.filter((s) => {
      if (filterSiswaKelas !== 'semua' && s.kelas !== filterSiswaKelas) return false;
      if (q) {
        const hay = `${s.nama} ${s.nis ?? ''} ${s.kelas} ${s.nama_wali ?? ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [initialSiswa, filterSiswaKelas, searchSiswa]);

  const sppStats = useMemo(() => {
    let totalTertagih = 0;
    let totalLunas = 0;
    let countLunas = 0;
    let countBelum = 0;

    for (const row of filteredTagihan) {
      const nom = Number(row.nominal) || 0;
      totalTertagih += nom;
      if (row.status === 'Lunas') {
        totalLunas += nom;
        countLunas++;
      } else {
        countBelum++;
      }
    }

    const totalTunggakan = totalTertagih - totalLunas;
    const persenLunas = totalTertagih > 0 ? Math.round((totalLunas / totalTertagih) * 100) : 0;

    return { totalTertagih, totalLunas, totalTunggakan, countLunas, countBelum, persenLunas };
  }, [filteredTagihan]);

  // === Handler Tagihan SPP ===
  function openAddTagihan() {
    if (initialSiswa.length === 0) {
      setTab('siswa');
      setToast({
        type: 'error',
        message: 'Tambahkan data siswa terlebih dahulu sebelum membuat tagihan SPP.',
      });
      return;
    }

    const defaultSiswa = initialSiswa[0];
    setEditingTagihan(null);
    setTagihanForm({
      siswa_id: defaultSiswa.id,
      bulan: filterBulan !== 'semua' ? filterBulan : String(curBulan),
      tahun: filterTahun !== 'semua' ? filterTahun : String(curTahun),
      nominal: String(Math.round(Number(defaultSiswa.nominal_spp_default) || 250000)),
      catatan: '',
    });
    setTagihanModalOpen(true);
  }

  function openEditTagihan(row: PembayaranSppWithSiswa) {
    setEditingTagihan(row);
    setTagihanForm({
      siswa_id: row.siswa_id,
      bulan: String(row.bulan),
      tahun: String(row.tahun),
      nominal: String(Math.round(Number(row.nominal) || 0)),
      catatan: row.catatan ?? '',
    });
    setTagihanModalOpen(true);
  }

  function handleSelectSiswaForTagihan(siswaId: string) {
    const found = initialSiswa.find((s) => s.id === siswaId);
    setTagihanForm((prev) => ({
      ...prev,
      siswa_id: siswaId,
      nominal:
        !editingTagihan && found
          ? String(Math.round(Number(found.nominal_spp_default) || 0))
          : prev.nominal,
    }));
  }

  async function handleSaveTagihan(event: React.FormEvent) {
    event.preventDefault();
    const numericNominal = Number(tagihanForm.nominal);
    if (!tagihanForm.siswa_id) {
      setToast({ type: 'error', message: 'Pilih siswa terlebih dahulu.' });
      return;
    }
    if (Number.isNaN(numericNominal) || numericNominal <= 0) {
      setToast({ type: 'error', message: 'Nominal SPP harus lebih besar dari Rp 0.' });
      return;
    }

    setSavingTagihan(true);
    const supabase = createClient();

    const payload = {
      siswa_id: tagihanForm.siswa_id,
      bulan: Number(tagihanForm.bulan),
      tahun: Number(tagihanForm.tahun),
      nominal: numericNominal,
      catatan: tagihanForm.catatan.trim() || null,
    };

    const result = editingTagihan
      ? await supabase.from('pembayaran_spp').update(payload).eq('id', editingTagihan.id)
      : await supabase.from('pembayaran_spp').insert({ ...payload, status: 'Belum Lunas' });

    setSavingTagihan(false);

    if (result.error) {
      const msg =
        result.error.code === '23505'
          ? 'Tagihan SPP untuk siswa dan periode bulan/tahun ini sudah ada.'
          : result.error.message;
      setToast({ type: 'error', message: msg });
      return;
    }

    setTagihanModalOpen(false);
    setToast({
      type: 'success',
      message: editingTagihan
        ? 'Data tagihan SPP berhasil diperbarui.'
        : 'Tagihan SPP baru berhasil dibuat.',
    });
    router.refresh();
  }

  async function handleGenerateBatch() {
    const activeStudents = initialSiswa.filter((s) => s.aktif);
    if (activeStudents.length === 0) {
      setToast({
        type: 'error',
        message: 'Belum ada siswa aktif untuk dibuatkan tagihan.',
      });
      return;
    }

    const targetBulan = filterBulan !== 'semua' ? Number(filterBulan) : curBulan;
    const targetTahun = filterTahun !== 'semua' ? Number(filterTahun) : curTahun;

    const existingKeys = new Set(
      initialTagihan
        .filter((row) => row.bulan === targetBulan && row.tahun === targetTahun)
        .map((row) => row.siswa_id)
    );

    const toInsert = activeStudents
      .filter((s) => !existingKeys.has(s.id) && Number(s.nominal_spp_default) > 0)
      .map((s) => ({
        siswa_id: s.id,
        bulan: targetBulan,
        tahun: targetTahun,
        nominal: Number(s.nominal_spp_default),
        status: 'Belum Lunas',
      }));

    if (toInsert.length === 0) {
      setToast({
        type: 'success',
        message: `Semua siswa aktif sudah memiliki tagihan SPP untuk ${getNamaBulan(targetBulan)} ${targetTahun}.`,
      });
      return;
    }

    setGeneratingBatch(true);
    const supabase = createClient();
    const { error } = await supabase.from('pembayaran_spp').insert(toInsert);
    setGeneratingBatch(false);

    if (error) {
      setToast({ type: 'error', message: error.message });
      return;
    }

    setFilterBulan(String(targetBulan));
    setFilterTahun(String(targetTahun));
    setToast({
      type: 'success',
      message: `Berhasil membuat ${toInsert.length} tagihan SPP untuk ${getNamaBulan(targetBulan)} ${targetTahun}.`,
    });
    router.refresh();
  }

  async function handleConfirmLunas() {
    if (!lunasTarget) return;
    setProcessingLunas(true);
    const supabase = createClient();

    const { error } = await supabase.rpc('tandai_spp_lunas', {
      p_pembayaran_id: lunasTarget.id,
      p_tanggal_bayar: tanggalBayar,
    });

    setProcessingLunas(false);

    if (error) {
      setToast({ type: 'error', message: error.message });
      return;
    }

    setLunasTarget(null);
    setToast({
      type: 'success',
      message: `SPP ${lunasTarget.siswa?.nama ?? ''} ditandai Lunas & otomatis tercatat di Kas Pemasukan!`,
    });
    router.refresh();
  }

  async function handleConfirmBatalLunas() {
    if (!batalTarget) return;
    setProcessingBatal(true);
    const supabase = createClient();

    const { error } = await supabase.rpc('batalkan_lunas_spp', {
      p_pembayaran_id: batalTarget.id,
    });

    setProcessingBatal(false);

    if (error) {
      setToast({ type: 'error', message: error.message });
      return;
    }

    setBatalTarget(null);
    setToast({
      type: 'success',
      message: 'Status SPP dikembalikan ke Belum Lunas dan transaksi kas terkait dihapus.',
    });
    router.refresh();
  }

  async function handleDeleteTagihan() {
    if (!deleteTagihanTarget) return;
    setDeletingTagihan(true);
    const supabase = createClient();

    const { error } = await supabase
      .from('pembayaran_spp')
      .delete()
      .eq('id', deleteTagihanTarget.id);

    setDeletingTagihan(false);

    if (error) {
      setToast({ type: 'error', message: error.message });
      return;
    }

    setDeleteTagihanTarget(null);
    setToast({ type: 'success', message: 'Tagihan SPP berhasil dihapus.' });
    router.refresh();
  }

  // === Handler Data Siswa ===
  function openAddSiswa() {
    setEditingSiswa(null);
    setSiswaForm({
      nis: '',
      nama: '',
      kelas: KELAS_OPTIONS[0],
      nominal_spp_default: '250000',
      nama_wali: '',
      no_hp_wali: '',
      aktif: true,
    });
    setSiswaModalOpen(true);
  }

  function openEditSiswa(s: Siswa) {
    setEditingSiswa(s);
    setSiswaForm({
      nis: s.nis ?? '',
      nama: s.nama,
      kelas: s.kelas,
      nominal_spp_default: String(Math.round(Number(s.nominal_spp_default) || 0)),
      nama_wali: s.nama_wali ?? '',
      no_hp_wali: s.no_hp_wali ?? '',
      aktif: s.aktif,
    });
    setSiswaModalOpen(true);
  }

  async function handleSaveSiswa(event: React.FormEvent) {
    event.preventDefault();
    const numericSpp = Number(siswaForm.nominal_spp_default);
    if (!siswaForm.nama.trim() || !siswaForm.kelas.trim()) {
      setToast({ type: 'error', message: 'Nama siswa dan kelas wajib diisi.' });
      return;
    }
    if (Number.isNaN(numericSpp) || numericSpp < 0) {
      setToast({ type: 'error', message: 'Nominal SPP default tidak valid.' });
      return;
    }

    setSavingSiswa(true);
    const supabase = createClient();

    const payload = {
      nis: siswaForm.nis.trim() || null,
      nama: siswaForm.nama.trim(),
      kelas: siswaForm.kelas.trim(),
      nominal_spp_default: numericSpp,
      nama_wali: siswaForm.nama_wali.trim() || null,
      no_hp_wali: siswaForm.no_hp_wali.trim() || null,
      aktif: siswaForm.aktif,
    };

    const result = editingSiswa
      ? await supabase.from('siswa').update(payload).eq('id', editingSiswa.id)
      : await supabase.from('siswa').insert(payload);

    setSavingSiswa(false);

    if (result.error) {
      const msg =
        result.error.code === '23505'
          ? 'NIS tersebut sudah terdaftar untuk siswa lain.'
          : result.error.message;
      setToast({ type: 'error', message: msg });
      return;
    }

    setSiswaModalOpen(false);
    setToast({
      type: 'success',
      message: editingSiswa
        ? 'Data siswa berhasil diperbarui.'
        : 'Siswa baru berhasil ditambahkan.',
    });
    router.refresh();
  }

  async function handleDeleteSiswa() {
    if (!deleteSiswaTarget) return;
    setDeletingSiswa(true);
    const supabase = createClient();

    const { error } = await supabase
      .from('siswa')
      .delete()
      .eq('id', deleteSiswaTarget.id);

    setDeletingSiswa(false);

    if (error) {
      setToast({ type: 'error', message: error.message });
      return;
    }

    setDeleteSiswaTarget(null);
    setToast({ type: 'success', message: 'Data siswa berhasil dihapus.' });
    router.refresh();
  }

  return (
    <div className="space-y-6">
      {/* Header & Tabs */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-xl font-extrabold tracking-tight text-slate-900 sm:text-2xl">
            Data SPP &amp; Tagihan Siswa
          </h2>
          <p className="mt-0.5 text-sm text-slate-500">
            Klik &ldquo;Tandai Lunas&rdquo; untuk melunasi tagihan dan mencatat otomatis ke kas
            pemasukan.
          </p>
        </div>

        <div className="inline-flex rounded-xl border border-slate-200 bg-white p-1 shadow-sm">
          <button
            type="button"
            onClick={() => setTab('tagihan')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              tab === 'tagihan'
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Receipt className="h-4 w-4" />
            Tagihan SPP
          </button>
          <button
            type="button"
            onClick={() => setTab('siswa')}
            className={`inline-flex items-center gap-2 rounded-lg px-4 py-2 text-sm font-semibold transition ${
              tab === 'siswa'
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'text-slate-600 hover:bg-slate-50'
            }`}
          >
            <Users className="h-4 w-4" />
            Data Siswa ({initialSiswa.length})
          </button>
        </div>
      </div>

      {tab === 'tagihan' ? (
        <>
          {/* Ringkasan Statistik SPP */}
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-soft">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Total Tertagih
              </p>
              <p className="mt-1.5 text-xl font-extrabold text-slate-900">
                {formatRupiah(sppStats.totalTertagih)}
              </p>
              <p className="mt-1 text-xs text-slate-500">
                {filteredTagihan.length} tagihan ditampilkan
              </p>
            </div>
            <div className="rounded-2xl border border-emerald-100 bg-white p-4 shadow-soft">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Sudah Lunas
              </p>
              <p className="mt-1.5 text-xl font-extrabold text-emerald-700">
                {formatRupiah(sppStats.totalLunas)}
              </p>
              <p className="mt-1 text-xs text-emerald-700/80">{sppStats.countLunas} siswa lunas</p>
            </div>
            <div className="rounded-2xl border border-amber-200/70 bg-white p-4 shadow-soft">
              <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                Belum Lunas
              </p>
              <p className="mt-1.5 text-xl font-extrabold text-amber-700">
                {formatRupiah(sppStats.totalTunggakan)}
              </p>
              <p className="mt-1 text-xs text-amber-700/80">{sppStats.countBelum} tagihan menunggak</p>
            </div>
            <div className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-soft">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  Realisasi Bayar
                </p>
                <span className="text-sm font-extrabold text-emerald-700">
                  {sppStats.persenLunas}%
                </span>
              </div>
              <div className="mt-3 h-2.5 w-full overflow-hidden rounded-full bg-slate-100">
                <div
                  className="h-full rounded-full bg-emerald-600 transition-all duration-300"
                  style={{ width: `${sppStats.persenLunas}%` }}
                />
              </div>
              <p className="mt-2 text-xs text-slate-500">Berdasarkan filter periode aktif</p>
            </div>
          </div>

          {/* Filter & Tombol Aksi */}
          <div className="space-y-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-soft">
            <div className="flex flex-wrap items-center justify-between gap-2.5">
              <p className="text-xs font-bold uppercase tracking-wider text-slate-500">
                Filter &amp; Aksi Cepat
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  disabled={generatingBatch}
                  onClick={handleGenerateBatch}
                  className="inline-flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-100 disabled:opacity-60 sm:text-sm"
                >
                  {generatingBatch ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Sparkles className="h-4 w-4" />
                  )}
                  Generate Tagihan{' '}
                  {filterBulan !== 'semua' ? getNamaBulan(Number(filterBulan)) : 'Bulan Ini'}
                </button>
                <button
                  type="button"
                  onClick={openAddTagihan}
                  className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-3.5 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-emerald-800 sm:text-sm"
                >
                  <Plus className="h-4 w-4" />
                  Tambah Tagihan
                </button>
              </div>
            </div>

            <div className="grid gap-3 md:grid-cols-12">
              <div className="relative md:col-span-4">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchTagihan}
                  onChange={(e) => setSearchTagihan(e.target.value)}
                  placeholder="Cari nama siswa / NIS..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>
              <div className="md:col-span-2">
                <select
                  value={filterBulan}
                  onChange={(e) => setFilterBulan(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  aria-label="Filter bulan SPP"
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
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  aria-label="Filter tahun SPP"
                >
                  <option value="semua">Semua Tahun</option>
                  {yearOptions.map((y) => (
                    <option key={y} value={String(y)}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <select
                  value={filterKelas}
                  onChange={(e) => setFilterKelas(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  aria-label="Filter kelas SPP"
                >
                  <option value="semua">Semua Kelas</option>
                  {kelasOptions.map((k) => (
                    <option key={k} value={k}>
                      Kelas {k}
                    </option>
                  ))}
                </select>
              </div>
              <div className="md:col-span-2">
                <select
                  value={filterStatus}
                  onChange={(e) => setFilterStatus(e.target.value as 'semua' | StatusSpp)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  aria-label="Filter status SPP"
                >
                  <option value="semua">Semua Status</option>
                  <option value="Lunas">Lunas</option>
                  <option value="Belum Lunas">Belum Lunas</option>
                </select>
              </div>
            </div>
          </div>

          {/* Tabel Tagihan SPP */}
          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-soft">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-6 py-3">Siswa</th>
                    <th className="px-4 py-3">Kelas</th>
                    <th className="px-4 py-3">Periode</th>
                    <th className="px-4 py-3 text-right">Nominal</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Tgl. Bayar</th>
                    <th className="px-6 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredTagihan.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-12 text-center text-sm text-slate-500">
                        Belum ada tagihan SPP untuk filter yang dipilih. Anda dapat menekan{' '}
                        <strong className="text-emerald-700">Generate Tagihan</strong> atau{' '}
                        <strong className="text-emerald-700">Tambah Tagihan</strong>.
                      </td>
                    </tr>
                  ) : (
                    filteredTagihan.map((row) => {
                      const isLunas = row.status === 'Lunas';
                      return (
                        <tr key={row.id} className="transition hover:bg-emerald-50/30">
                          <td className="px-6 py-3.5">
                            <p className="font-semibold text-slate-900">
                              {row.siswa?.nama ?? 'Siswa Terhapus'}
                            </p>
                            {row.siswa?.nis && (
                              <p className="text-xs text-slate-400">NIS: {row.siswa.nis}</p>
                            )}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5">
                            <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                              {row.siswa?.kelas ?? '-'}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">
                            {getNamaBulan(row.bulan)} {row.tahun}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-right font-bold text-slate-900">
                            {formatRupiah(row.nominal)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5">
                            <span
                              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                                isLunas
                                  ? 'bg-emerald-100 text-emerald-800'
                                  : 'bg-amber-100 text-amber-800'
                              }`}
                            >
                              {isLunas ? 'Lunas' : 'Belum Lunas'}
                            </span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-slate-600">
                            {row.tanggal_bayar ? formatTanggal(row.tanggal_bayar) : '-'}
                          </td>
                          <td className="whitespace-nowrap px-6 py-3.5 text-right">
                            <div className="inline-flex items-center gap-1.5">
                              {!isLunas ? (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setTanggalBayar(getTodayISO());
                                    setLunasTarget(row);
                                  }}
                                  className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-700 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-emerald-800"
                                >
                                  <CheckCircle2 className="h-3.5 w-3.5" />
                                  Tandai Lunas
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => setBatalTarget(row)}
                                  className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 transition hover:border-amber-300 hover:bg-amber-50 hover:text-amber-800"
                                  title="Batalkan status lunas"
                                >
                                  <RotateCcw className="h-3.5 w-3.5" />
                                  Batal
                                </button>
                              )}

                              <button
                                type="button"
                                onClick={() => openEditTagihan(row)}
                                className="rounded-lg p-1.5 text-slate-500 transition hover:bg-emerald-50 hover:text-emerald-700"
                                title="Edit tagihan"
                              >
                                <Pencil className="h-4 w-4" />
                              </button>
                              <button
                                type="button"
                                onClick={() => setDeleteTagihanTarget(row)}
                                className="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
                                title="Hapus tagihan"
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
        </>
      ) : (
        /* TAB DATA SISWA */
        <div className="space-y-4">
          <div className="flex flex-col justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white p-4 shadow-soft sm:flex-row sm:items-center">
            <div className="flex flex-1 flex-wrap gap-3">
              <div className="relative min-w-[220px] flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchSiswa}
                  onChange={(e) => setSearchSiswa(e.target.value)}
                  placeholder="Cari nama, NIS, atau nama wali..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pl-9 pr-3 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>
              <select
                value={filterSiswaKelas}
                onChange={(e) => setFilterSiswaKelas(e.target.value)}
                className="rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm focus:border-emerald-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              >
                <option value="semua">Semua Kelas</option>
                {kelasOptions.map((k) => (
                  <option key={k} value={k}>
                    Kelas {k}
                  </option>
                ))}
              </select>
            </div>
            <button
              type="button"
              onClick={openAddSiswa}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-800"
            >
              <Plus className="h-4 w-4" />
              Tambah Siswa
            </button>
          </div>

          <div className="overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-soft">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead>
                  <tr className="border-b border-slate-100 bg-slate-50/80 text-xs font-semibold uppercase tracking-wider text-slate-500">
                    <th className="px-6 py-3">NIS</th>
                    <th className="px-4 py-3">Nama Siswa</th>
                    <th className="px-4 py-3">Kelas</th>
                    <th className="px-4 py-3 text-right">SPP / Bulan</th>
                    <th className="px-4 py-3">Wali Murid</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-6 py-3 text-right">Aksi</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {filteredSiswa.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-6 py-12 text-center text-sm text-slate-500">
                        Belum ada data siswa. Klik &ldquo;Tambah Siswa&rdquo; untuk mulai mencatat.
                      </td>
                    </tr>
                  ) : (
                    filteredSiswa.map((s) => (
                      <tr key={s.id} className="transition hover:bg-emerald-50/30">
                        <td className="whitespace-nowrap px-6 py-3.5 font-mono text-xs text-slate-500">
                          {s.nis ?? '-'}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 font-semibold text-slate-900">
                          {s.nama}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <span className="rounded-lg bg-slate-100 px-2 py-0.5 text-xs font-semibold text-slate-700">
                            {s.kelas}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5 text-right font-semibold text-emerald-800">
                          {formatRupiah(s.nominal_spp_default)}
                        </td>
                        <td className="px-4 py-3.5 text-slate-600">
                          <p>{s.nama_wali ?? '-'}</p>
                          {s.no_hp_wali && (
                            <p className="text-xs text-slate-400">{s.no_hp_wali}</p>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3.5">
                          <span
                            className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                              s.aktif
                                ? 'bg-emerald-100 text-emerald-800'
                                : 'bg-slate-200 text-slate-600'
                            }`}
                          >
                            {s.aktif ? 'Aktif' : 'Nonaktif'}
                          </span>
                        </td>
                        <td className="whitespace-nowrap px-6 py-3.5 text-right">
                          <div className="inline-flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => openEditSiswa(s)}
                              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-emerald-50 hover:text-emerald-700"
                              title="Edit siswa"
                            >
                              <Pencil className="h-4 w-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => setDeleteSiswaTarget(s)}
                              className="rounded-lg p-1.5 text-slate-500 transition hover:bg-rose-50 hover:text-rose-600"
                              title="Hapus siswa"
                            >
                              <Trash2 className="h-4 w-4" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Modal Tandai Lunas */}
      <Modal
        open={Boolean(lunasTarget)}
        onClose={() => !processingLunas && setLunasTarget(null)}
        title="Konfirmasi Pembayaran SPP"
        description="Status akan berubah menjadi Lunas dan otomatis masuk ke tabel Kas Pemasukan."
        maxWidthClass="max-w-md"
      >
        {lunasTarget && (
          <div className="space-y-4">
            <div className="rounded-xl border border-emerald-100 bg-emerald-50/70 p-4 text-sm">
              <p className="font-bold text-emerald-950">
                {lunasTarget.siswa?.nama ?? 'Siswa'} ({lunasTarget.siswa?.kelas ?? '-'})
              </p>
              <p className="mt-0.5 text-emerald-800">
                SPP {getNamaBulan(lunasTarget.bulan)} {lunasTarget.tahun}
              </p>
              <p className="mt-2 text-lg font-extrabold text-emerald-700">
                {formatRupiah(lunasTarget.nominal)}
              </p>
            </div>

            <div>
              <label
                htmlFor="tgl-bayar-spp"
                className="mb-1.5 block text-sm font-semibold text-slate-700"
              >
                Tanggal Pembayaran
              </label>
              <input
                id="tgl-bayar-spp"
                type="date"
                required
                value={tanggalBayar}
                onChange={(e) => setTanggalBayar(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                disabled={processingLunas}
                onClick={() => setLunasTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={processingLunas}
                onClick={handleConfirmLunas}
                className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
              >
                {processingLunas ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <CheckCircle2 className="h-4 w-4" />
                )}
                Konfirmasi Lunas
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Batalkan Lunas */}
      <Modal
        open={Boolean(batalTarget)}
        onClose={() => !processingBatal && setBatalTarget(null)}
        title="Batalkan Status Lunas?"
        description="Status SPP akan kembali menjadi Belum Lunas dan catatan pemasukan kas otomatis yang terkait akan dihapus."
        maxWidthClass="max-w-md"
      >
        {batalTarget && (
          <div className="space-y-4">
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <p className="font-bold">
                {batalTarget.siswa?.nama} - {getNamaBulan(batalTarget.bulan)} {batalTarget.tahun}
              </p>
              <p className="mt-1">{formatRupiah(batalTarget.nominal)}</p>
            </div>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                disabled={processingBatal}
                onClick={() => setBatalTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Tutup
              </button>
              <button
                type="button"
                disabled={processingBatal}
                onClick={handleConfirmBatalLunas}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-60"
              >
                {processingBatal && <Loader2 className="h-4 w-4 animate-spin" />}
                Ya, Batalkan Lunas
              </button>
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Tambah / Edit Tagihan SPP */}
      <Modal
        open={tagihanModalOpen}
        onClose={() => !savingTagihan && setTagihanModalOpen(false)}
        title={editingTagihan ? 'Edit Tagihan SPP' : 'Tambah Tagihan SPP Baru'}
      >
        <form onSubmit={handleSaveTagihan} className="space-y-4">
          <div>
            <label
              htmlFor="spp-siswa"
              className="mb-1.5 block text-sm font-semibold text-slate-700"
            >
              Pilih Siswa
            </label>
            <select
              id="spp-siswa"
              required
              disabled={Boolean(editingTagihan)}
              value={tagihanForm.siswa_id}
              onChange={(e) => handleSelectSiswaForTagihan(e.target.value)}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm disabled:bg-slate-100 focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            >
              {initialSiswa.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.nama} ({s.kelas})
                </option>
              ))}
            </select>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="spp-bulan"
                className="mb-1.5 block text-sm font-semibold text-slate-700"
              >
                Bulan
              </label>
              <select
                id="spp-bulan"
                value={tagihanForm.bulan}
                onChange={(e) => setTagihanForm((p) => ({ ...p, bulan: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              >
                {NAMA_BULAN.map((nama, idx) => (
                  <option key={nama} value={String(idx + 1)}>
                    {nama}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label
                htmlFor="spp-tahun"
                className="mb-1.5 block text-sm font-semibold text-slate-700"
              >
                Tahun
              </label>
              <input
                id="spp-tahun"
                type="number"
                min={2020}
                max={2100}
                required
                value={tagihanForm.tahun}
                onChange={(e) => setTagihanForm((p) => ({ ...p, tahun: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="spp-nominal"
              className="mb-1.5 block text-sm font-semibold text-slate-700"
            >
              Nominal Tagihan (Rp)
            </label>
            <input
              id="spp-nominal"
              type="number"
              min={1}
              step="1"
              required
              value={tagihanForm.nominal}
              onChange={(e) => setTagihanForm((p) => ({ ...p, nominal: e.target.value }))}
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div>
            <label
              htmlFor="spp-catatan"
              className="mb-1.5 block text-sm font-semibold text-slate-700"
            >
              Catatan (Opsional)
            </label>
            <input
              id="spp-catatan"
              type="text"
              value={tagihanForm.catatan}
              onChange={(e) => setTagihanForm((p) => ({ ...p, catatan: e.target.value }))}
              placeholder="Contoh: Beasiswa potongan 20%"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              disabled={savingTagihan}
              onClick={() => setTagihanModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingTagihan}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              {savingTagihan && <Loader2 className="h-4 w-4 animate-spin" />}
              Simpan Tagihan
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Hapus Tagihan */}
      <Modal
        open={Boolean(deleteTagihanTarget)}
        onClose={() => !deletingTagihan && setDeleteTagihanTarget(null)}
        title="Hapus Tagihan SPP?"
        description="Data tagihan ini akan dihapus permanen (transaksi kas yang sudah tercatat tidak ikut terhapus)."
        maxWidthClass="max-w-md"
      >
        <div className="flex justify-end gap-2.5">
          <button
            type="button"
            disabled={deletingTagihan}
            onClick={() => setDeleteTagihanTarget(null)}
            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={deletingTagihan}
            onClick={handleDeleteTagihan}
            className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
          >
            {deletingTagihan && <Loader2 className="h-4 w-4 animate-spin" />}
            Ya, Hapus
          </button>
        </div>
      </Modal>

      {/* Modal Tambah / Edit Siswa */}
      <Modal
        open={siswaModalOpen}
        onClose={() => !savingSiswa && setSiswaModalOpen(false)}
        title={editingSiswa ? 'Edit Data Siswa' : 'Tambah Siswa Baru'}
      >
        <form onSubmit={handleSaveSiswa} className="space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="siswa-nis" className="mb-1.5 block text-sm font-semibold text-slate-700">
                NIS (Opsional)
              </label>
              <input
                id="siswa-nis"
                type="text"
                value={siswaForm.nis}
                onChange={(e) => setSiswaForm((p) => ({ ...p, nis: e.target.value }))}
                placeholder="2026009"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
            <div>
              <label htmlFor="siswa-kelas" className="mb-1.5 block text-sm font-semibold text-slate-700">
                Kelas
              </label>
              <input
                id="siswa-kelas"
                list="daftar-kelas"
                required
                value={siswaForm.kelas}
                onChange={(e) => setSiswaForm((p) => ({ ...p, kelas: e.target.value }))}
                placeholder="VII-A"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
              <datalist id="daftar-kelas">
                {kelasOptions.map((k) => (
                  <option key={k} value={k} />
                ))}
              </datalist>
            </div>
          </div>

          <div>
            <label htmlFor="siswa-nama" className="mb-1.5 block text-sm font-semibold text-slate-700">
              Nama Lengkap Siswa
            </label>
            <input
              id="siswa-nama"
              type="text"
              required
              value={siswaForm.nama}
              onChange={(e) => setSiswaForm((p) => ({ ...p, nama: e.target.value }))}
              placeholder="Contoh: Muhammad Bilal Al-Fatih"
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div>
            <label htmlFor="siswa-spp" className="mb-1.5 block text-sm font-semibold text-slate-700">
              Nominal SPP Default / Bulan (Rp)
            </label>
            <input
              id="siswa-spp"
              type="number"
              min={0}
              step="1"
              required
              value={siswaForm.nominal_spp_default}
              onChange={(e) =>
                setSiswaForm((p) => ({ ...p, nominal_spp_default: e.target.value }))
              }
              className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label htmlFor="siswa-wali" className="mb-1.5 block text-sm font-semibold text-slate-700">
                Nama Wali (Opsional)
              </label>
              <input
                id="siswa-wali"
                type="text"
                value={siswaForm.nama_wali}
                onChange={(e) => setSiswaForm((p) => ({ ...p, nama_wali: e.target.value }))}
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
            <div>
              <label htmlFor="siswa-hp" className="mb-1.5 block text-sm font-semibold text-slate-700">
                No. HP Wali (Opsional)
              </label>
              <input
                id="siswa-hp"
                type="text"
                value={siswaForm.no_hp_wali}
                onChange={(e) => setSiswaForm((p) => ({ ...p, no_hp_wali: e.target.value }))}
                placeholder="0812xxxxxxxx"
                className="w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
          </div>

          <label className="flex items-center gap-2.5 text-sm font-medium text-slate-700">
            <input
              type="checkbox"
              checked={siswaForm.aktif}
              onChange={(e) => setSiswaForm((p) => ({ ...p, aktif: e.target.checked }))}
              className="h-4 w-4 rounded border-slate-300 text-emerald-700 focus:ring-emerald-500"
            />
            Siswa aktif (ikut serta saat Generate Tagihan SPP massal)
          </label>

          <div className="flex justify-end gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              disabled={savingSiswa}
              onClick={() => setSiswaModalOpen(false)}
              className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={savingSiswa}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-700 px-5 py-2 text-sm font-semibold text-white hover:bg-emerald-800 disabled:opacity-60"
            >
              {savingSiswa && <Loader2 className="h-4 w-4 animate-spin" />}
              Simpan Siswa
            </button>
          </div>
        </form>
      </Modal>

      {/* Modal Hapus Siswa */}
      <Modal
        open={Boolean(deleteSiswaTarget)}
        onClose={() => !deletingSiswa && setDeleteSiswaTarget(null)}
        title="Hapus Data Siswa?"
        description="Seluruh tagihan SPP milik siswa ini juga akan ikut terhapus."
        maxWidthClass="max-w-md"
      >
        {deleteSiswaTarget && (
          <div className="space-y-4">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 text-sm">
              <p className="font-bold text-slate-900">{deleteSiswaTarget.nama}</p>
              <p className="text-slate-600">Kelas {deleteSiswaTarget.kelas}</p>
            </div>
            <div className="flex justify-end gap-2.5">
              <button
                type="button"
                disabled={deletingSiswa}
                onClick={() => setDeleteSiswaTarget(null)}
                className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
              >
                Batal
              </button>
              <button
                type="button"
                disabled={deletingSiswa}
                onClick={handleDeleteSiswa}
                className="inline-flex items-center gap-2 rounded-xl bg-rose-600 px-4 py-2 text-sm font-semibold text-white hover:bg-rose-700 disabled:opacity-60"
              >
                {deletingSiswa && <Loader2 className="h-4 w-4 animate-spin" />}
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
