import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import { LaporanClient } from '@/components/LaporanClient';
import type { PembayaranSpp, Transaksi } from '@/lib/types';

export const metadata: Metadata = {
  title: 'Laporan Keuangan',
};

export const dynamic = 'force-dynamic';

export default async function LaporanPage() {
  const supabase = await createClient();

  const [trxRes, sppRes] = await Promise.all([
    supabase
      .from('transaksi')
      .select('id, tanggal, kategori, keterangan, nominal, tipe, referensi_spp_id')
      .order('tanggal', { ascending: true }),
    supabase
      .from('pembayaran_spp')
      .select('id, siswa_id, bulan, tahun, nominal, status, tanggal_bayar, transaksi_id, catatan'),
  ]);

  const transaksi: Transaksi[] = (trxRes.data ?? []).map((row) => ({
    ...row,
    nominal: Number(row.nominal) || 0,
  }));

  const spp: PembayaranSpp[] = (sppRes.data ?? []).map((row) => ({
    ...row,
    nominal: Number(row.nominal) || 0,
  }));

  return (
    <LaporanClient
      transaksi={transaksi}
      spp={spp}
      initialError={trxRes.error?.message || sppRes.error?.message}
    />
  );
}
