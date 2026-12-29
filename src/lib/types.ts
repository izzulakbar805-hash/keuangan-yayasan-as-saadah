export type TipeTransaksi = 'pemasukan' | 'pengeluaran';
export type StatusSpp = 'Lunas' | 'Belum Lunas';

export interface Transaksi {
  id: string;
  tanggal: string;
  kategori: string;
  keterangan: string;
  nominal: number;
  tipe: TipeTransaksi;
  referensi_spp_id: string | null;
  created_by?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface Siswa {
  id: string;
  nis: string | null;
  nama: string;
  kelas: string;
  nominal_spp_default: number;
  nama_wali: string | null;
  no_hp_wali: string | null;
  aktif: boolean;
  created_at?: string;
  updated_at?: string;
}

export interface PembayaranSpp {
  id: string;
  siswa_id: string;
  bulan: number;
  tahun: number;
  nominal: number;
  status: StatusSpp;
  tanggal_bayar: string | null;
  transaksi_id: string | null;
  catatan: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface PembayaranSppWithSiswa extends PembayaranSpp {
  siswa: Pick<Siswa, 'id' | 'nis' | 'nama' | 'kelas' | 'nama_wali' | 'no_hp_wali'> | null;
}

export interface MonthlyCashflow {
  label: string;
  bulan: number;
  tahun: number;
  pemasukan: number;
  pengeluaran: number;
}

export interface UserProfile {
  id: string;
  email: string | null;
  name: string;
  avatarUrl: string | null;
}
