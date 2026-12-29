-- ============================================================================
-- DATA CONTOH (SEED) - SISTEM KEUANGAN SEKOLAH YAYASAN AS-SAADAH
-- Opsional: jalankan SETELAH schema.sql jika ingin data demo awal.
-- ============================================================================

-- 1. Data Siswa contoh
insert into public.siswa (nis, nama, kelas, nominal_spp_default, nama_wali, no_hp_wali, aktif)
values
  ('2026001', 'Ahmad Fauzan Hakim', 'VII-A', 250000, 'Bpk. Hendra Hakim', '081234567801', true),
  ('2026002', 'Aisyah Putri Ramadhani', 'VII-A', 250000, 'Ibu Siti Rahma', '081234567802', true),
  ('2026003', 'Muhammad Rizki Pratama', 'VII-B', 250000, 'Bpk. Dedi Pratama', '081234567803', true),
  ('2026004', 'Fatimah Az-Zahra', 'VIII-A', 275000, 'Ibu Nurjanah', '081234567804', true),
  ('2026005', 'Umar Faruq Al-Mubarak', 'VIII-A', 275000, 'Bpk. Syarifuddin', '081234567805', true),
  ('2026006', 'Khadijah Salsabila', 'VIII-B', 275000, 'Ibu Aminah', '081234567806', true),
  ('2026007', 'Zaidan Akbar Maulana', 'IX-A', 300000, 'Bpk. Agus Maulana', '081234567807', true),
  ('2026008', 'Nabila Choirunnisa', 'IX-A', 300000, 'Ibu Rohayati', '081234567808', true)
on conflict (nis) do nothing;

-- 2. Transaksi kas contoh (6 bulan terakhir relatif terhadap tanggal hari ini)
insert into public.transaksi (tanggal, kategori, keterangan, nominal, tipe)
values
  ((date_trunc('month', current_date) - interval '5 months' + interval '4 days')::date, 'BOS / Bantuan', 'Pencairan Dana BOS Tahap I', 12500000, 'pemasukan'),
  ((date_trunc('month', current_date) - interval '5 months' + interval '12 days')::date, 'Gaji & Tunjangan', 'Honor Guru & Staf Administrasi', 7800000, 'pengeluaran'),
  ((date_trunc('month', current_date) - interval '5 months' + interval '18 days')::date, 'Listrik & Air', 'Tagihan Listrik PLN & PDAM', 950000, 'pengeluaran'),

  ((date_trunc('month', current_date) - interval '4 months' + interval '3 days')::date, 'Infaq & Donasi', 'Infaq Jumat & Donatur Yayasan', 4200000, 'pemasukan'),
  ((date_trunc('month', current_date) - interval '4 months' + interval '9 days')::date, 'SPP Siswa', 'Rekap Kolektif Pembayaran SPP', 6500000, 'pemasukan'),
  ((date_trunc('month', current_date) - interval '4 months' + interval '20 days')::date, 'Gaji & Tunjangan', 'Honor Guru & Staf Administrasi', 7800000, 'pengeluaran'),

  ((date_trunc('month', current_date) - interval '3 months' + interval '5 days')::date, 'SPP Siswa', 'Rekap Kolektif Pembayaran SPP', 7250000, 'pemasukan'),
  ((date_trunc('month', current_date) - interval '3 months' + interval '11 days')::date, 'Pemeliharaan', 'Perbaikan AC Ruang Kelas VIII-A', 1650000, 'pengeluaran'),
  ((date_trunc('month', current_date) - interval '3 months' + interval '22 days')::date, 'Gaji & Tunjangan', 'Honor Guru & Staf Administrasi', 7800000, 'pengeluaran'),

  ((date_trunc('month', current_date) - interval '2 months' + interval '2 days')::date, 'BOS / Bantuan', 'Bantuan Operasional Yayasan', 9000000, 'pemasukan'),
  ((date_trunc('month', current_date) - interval '2 months' + interval '10 days')::date, 'ATK & Kurikulum', 'Pengadaan Buku & Lembar Kerja Siswa', 2350000, 'pengeluaran'),
  ((date_trunc('month', current_date) - interval '2 months' + interval '25 days')::date, 'Gaji & Tunjangan', 'Honor Guru & Staf Administrasi', 7800000, 'pengeluaran'),

  ((date_trunc('month', current_date) - interval '1 month' + interval '4 days')::date, 'Infaq & Donasi', 'Donasi Pembangunan Perpustakaan', 5500000, 'pemasukan'),
  ((date_trunc('month', current_date) - interval '1 month' + interval '8 days')::date, 'SPP Siswa', 'Rekap Kolektif Pembayaran SPP', 6750000, 'pemasukan'),
  ((date_trunc('month', current_date) - interval '1 month' + interval '17 days')::date, 'Listrik & Air', 'Tagihan Listrik, Air & Internet', 1250000, 'pengeluaran'),
  ((date_trunc('month', current_date) - interval '1 month' + interval '26 days')::date, 'Gaji & Tunjangan', 'Honor Guru & Staf Administrasi', 7800000, 'pengeluaran'),

  (date_trunc('month', current_date)::date + 1, 'Infaq & Donasi', 'Infaq Wali Murid Kegiatan Muharram', 2400000, 'pemasukan'),
  (date_trunc('month', current_date)::date + 2, 'Listrik & Air', 'Pembayaran Internet & Listrik Sekolah', 1150000, 'pengeluaran'),
  (date_trunc('month', current_date)::date + 3, 'ATK & Kurikulum', 'Fotokopi Soal Ujian & Kertas HVS', 650000, 'pengeluaran');

-- 3. Tagihan SPP bulan ini (campuran Lunas dan Belum Lunas)
with bulan_ini as (
  select
    extract(month from current_date)::int as bln,
    extract(year from current_date)::int as thn
)
insert into public.pembayaran_spp (siswa_id, bulan, tahun, nominal, status, tanggal_bayar, catatan)
select
  s.id,
  b.bln,
  b.thn,
  s.nominal_spp_default,
  case when s.nis in ('2026001', '2026004', '2026007') then 'Lunas' else 'Belum Lunas' end,
  case when s.nis in ('2026001', '2026004', '2026007') then current_date else null end,
  case when s.nis in ('2026001', '2026004', '2026007') then 'Lunas tunai via tata usaha' else null end
from public.siswa s
cross join bulan_ini b
on conflict (siswa_id, bulan, tahun) do nothing;
