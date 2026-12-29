import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import { SppClient } from '@/components/SppClient';
import type { PembayaranSppWithSiswa, Siswa } from '@/lib/types';

export const metadata: Metadata = {
  title: 'Pembayaran SPP',
};

export const dynamic = 'force-dynamic';

export default async function SppPage() {
  const supabase = await createClient();

  const [tagihanRes, siswaRes] = await Promise.all([
    supabase
      .from('pembayaran_spp')
      .select(
        'id, siswa_id, bulan, tahun, nominal, status, tanggal_bayar, transaksi_id, catatan, created_at, siswa:siswa_id (id, nis, nama, kelas, nama_wali, no_hp_wali)'
      )
      .order('tahun', { ascending: false })
      .order('bulan', { ascending: false })
      .order('created_at', { ascending: false }),
    supabase
      .from('siswa')
      .select('id, nis, nama, kelas, nominal_spp_default, nama_wali, no_hp_wali, aktif, created_at')
      .order('kelas', { ascending: true })
      .order('nama', { ascending: true }),
  ]);

  const initialSiswa: Siswa[] = (siswaRes.data ?? []).map((s) => ({
    ...s,
    nominal_spp_default: Number(s.nominal_spp_default) || 0,
  }));

  const initialTagihan: PembayaranSppWithSiswa[] = (tagihanRes.data ?? []).map((row) => {
    const rawSiswa = row.siswa as unknown;
    const normalizedSiswa = Array.isArray(rawSiswa)
      ? (rawSiswa[0] as PembayaranSppWithSiswa['siswa']) ?? null
      : (rawSiswa as PembayaranSppWithSiswa['siswa']) ?? null;

    return {
      id: row.id,
      siswa_id: row.siswa_id,
      bulan: row.bulan,
      tahun: row.tahun,
      nominal: Number(row.nominal) || 0,
      status: row.status as PembayaranSppWithSiswa['status'],
      tanggal_bayar: row.tanggal_bayar,
      transaksi_id: row.transaksi_id,
      catatan: row.catatan,
      created_at: row.created_at,
      siswa: normalizedSiswa,
    };
  });

  return (
    <SppClient
      initialTagihan={initialTagihan}
      initialSiswa={initialSiswa}
      initialError={tagihanRes.error?.message || siswaRes.error?.message}
    />
  );
}
