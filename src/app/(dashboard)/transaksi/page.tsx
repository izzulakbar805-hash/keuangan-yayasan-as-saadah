import type { Metadata } from 'next';
import { createClient } from '@/lib/supabase/server';
import { TransaksiClient } from '@/components/TransaksiClient';
import type { Transaksi } from '@/lib/types';

export const metadata: Metadata = {
  title: 'Kas & Transaksi',
};

export const dynamic = 'force-dynamic';

export default async function TransaksiPage() {
  const supabase = await createClient();

  const { data, error } = await supabase
    .from('transaksi')
    .select('id, tanggal, kategori, keterangan, nominal, tipe, referensi_spp_id, created_at')
    .order('tanggal', { ascending: false })
    .order('created_at', { ascending: false });

  const initialData: Transaksi[] = (data ?? []).map((row) => ({
    ...row,
    nominal: Number(row.nominal) || 0,
  }));

  return (
    <TransaksiClient
      initialData={initialData}
      initialError={error?.message}
    />
  );
}
