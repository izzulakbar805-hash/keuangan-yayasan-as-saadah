-- ============================================================================
-- SISTEM KEUANGAN SEKOLAH YAYASAN AS-SAADAH
-- Supabase PostgreSQL Migration / Schema Lengkap
-- ============================================================================
-- Jalankan script ini di Supabase Dashboard -> SQL Editor -> New Query.
-- Semua tabel dilindungi Row Level Security (RLS) sehingga HANYA pengguna
-- yang sudah login (role: authenticated) yang dapat mengakses/mengelola data.
-- ============================================================================

-- 1. Ekstensi untuk UUID generator
create extension if not exists pgcrypto;

-- 2. Fungsi helper updated_at otomatis
create or replace function public.set_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ============================================================================
-- 3. TABEL: siswa
-- ============================================================================
create table if not exists public.siswa (
  id uuid primary key default gen_random_uuid(),
  nis text unique,
  nama text not null check (char_length(trim(nama)) > 0),
  kelas text not null check (char_length(trim(kelas)) > 0),
  nominal_spp_default numeric(14, 2) not null default 250000 check (nominal_spp_default >= 0),
  nama_wali text,
  no_hp_wali text,
  aktif boolean not null default true,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_siswa_updated_at on public.siswa;
create trigger trg_siswa_updated_at
  before update on public.siswa
  for each row execute function public.set_updated_at();

create index if not exists idx_siswa_kelas on public.siswa (kelas);
create index if not exists idx_siswa_aktif on public.siswa (aktif);

-- ============================================================================
-- 4. TABEL: transaksi (Kas Pemasukan & Pengeluaran)
-- ============================================================================
create table if not exists public.transaksi (
  id uuid primary key default gen_random_uuid(),
  tanggal date not null default current_date,
  kategori text not null check (char_length(trim(kategori)) > 0),
  keterangan text not null check (char_length(trim(keterangan)) > 0),
  nominal numeric(14, 2) not null check (nominal > 0),
  tipe text not null check (tipe in ('pemasukan', 'pengeluaran')),
  referensi_spp_id uuid null,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_transaksi_updated_at on public.transaksi;
create trigger trg_transaksi_updated_at
  before update on public.transaksi
  for each row execute function public.set_updated_at();

create index if not exists idx_transaksi_tanggal on public.transaksi (tanggal desc);
create index if not exists idx_transaksi_tipe on public.transaksi (tipe);
create index if not exists idx_transaksi_kategori on public.transaksi (kategori);

-- ============================================================================
-- 5. TABEL: pembayaran_spp (Tagihan & Status Pembayaran SPP Siswa)
-- ============================================================================
create table if not exists public.pembayaran_spp (
  id uuid primary key default gen_random_uuid(),
  siswa_id uuid not null references public.siswa (id) on delete cascade,
  bulan integer not null check (bulan between 1 and 12),
  tahun integer not null check (tahun between 2020 and 2100),
  nominal numeric(14, 2) not null check (nominal > 0),
  status text not null default 'Belum Lunas' check (status in ('Lunas', 'Belum Lunas')),
  tanggal_bayar date null,
  transaksi_id uuid null references public.transaksi (id) on delete set null,
  catatan text,
  created_by uuid default auth.uid(),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_pembayaran_spp_siswa_periode unique (siswa_id, bulan, tahun),
  constraint chk_pembayaran_spp_tanggal_bayar check (
    (status = 'Lunas' and tanggal_bayar is not null) or
    (status = 'Belum Lunas')
  )
);

-- Tambahkan foreign key dari transaksi.referensi_spp_id -> pembayaran_spp.id
do $$
begin
  if not exists (
    select 1
    from pg_constraint
    where conname = 'fk_transaksi_referensi_spp'
  ) then
    alter table public.transaksi
      add constraint fk_transaksi_referensi_spp
      foreign key (referensi_spp_id)
      references public.pembayaran_spp (id)
      on delete set null;
  end if;
end;
$$;

drop trigger if exists trg_pembayaran_spp_updated_at on public.pembayaran_spp;
create trigger trg_pembayaran_spp_updated_at
  before update on public.pembayaran_spp
  for each row execute function public.set_updated_at();

create index if not exists idx_pembayaran_spp_periode on public.pembayaran_spp (tahun desc, bulan desc);
create index if not exists idx_pembayaran_spp_status on public.pembayaran_spp (status);
create index if not exists idx_pembayaran_spp_siswa on public.pembayaran_spp (siswa_id);

-- ============================================================================
-- 6. ROW LEVEL SECURITY (RLS)
-- Hanya user yang sudah login (authenticated) yang bisa mengakses/mengelola data
-- ============================================================================
alter table public.siswa enable row level security;
alter table public.transaksi enable row level security;
alter table public.pembayaran_spp enable row level security;

-- Cabut akses anon secara eksplisit (defense-in-depth)
revoke all on public.siswa from anon;
revoke all on public.transaksi from anon;
revoke all on public.pembayaran_spp from anon;

grant select, insert, update, delete on public.siswa to authenticated;
grant select, insert, update, delete on public.transaksi to authenticated;
grant select, insert, update, delete on public.pembayaran_spp to authenticated;

-- Policy tabel siswa
drop policy if exists "Authenticated can view siswa" on public.siswa;
create policy "Authenticated can view siswa"
  on public.siswa for select
  to authenticated
  using (true);

drop policy if exists "Authenticated can insert siswa" on public.siswa;
create policy "Authenticated can insert siswa"
  on public.siswa for insert
  to authenticated
  with check (true);

drop policy if exists "Authenticated can update siswa" on public.siswa;
create policy "Authenticated can update siswa"
  on public.siswa for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Authenticated can delete siswa" on public.siswa;
create policy "Authenticated can delete siswa"
  on public.siswa for delete
  to authenticated
  using (true);

-- Policy tabel transaksi
drop policy if exists "Authenticated can view transaksi" on public.transaksi;
create policy "Authenticated can view transaksi"
  on public.transaksi for select
  to authenticated
  using (true);

drop policy if exists "Authenticated can insert transaksi" on public.transaksi;
create policy "Authenticated can insert transaksi"
  on public.transaksi for insert
  to authenticated
  with check (true);

drop policy if exists "Authenticated can update transaksi" on public.transaksi;
create policy "Authenticated can update transaksi"
  on public.transaksi for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Authenticated can delete transaksi" on public.transaksi;
create policy "Authenticated can delete transaksi"
  on public.transaksi for delete
  to authenticated
  using (true);

-- Policy tabel pembayaran_spp
drop policy if exists "Authenticated can view pembayaran_spp" on public.pembayaran_spp;
create policy "Authenticated can view pembayaran_spp"
  on public.pembayaran_spp for select
  to authenticated
  using (true);

drop policy if exists "Authenticated can insert pembayaran_spp" on public.pembayaran_spp;
create policy "Authenticated can insert pembayaran_spp"
  on public.pembayaran_spp for insert
  to authenticated
  with check (true);

drop policy if exists "Authenticated can update pembayaran_spp" on public.pembayaran_spp;
create policy "Authenticated can update pembayaran_spp"
  on public.pembayaran_spp for update
  to authenticated
  using (true)
  with check (true);

drop policy if exists "Authenticated can delete pembayaran_spp" on public.pembayaran_spp;
create policy "Authenticated can delete pembayaran_spp"
  on public.pembayaran_spp for delete
  to authenticated
  using (true);

-- ============================================================================
-- 7. FUNGSI ATOMIK: Tandai SPP Lunas -> otomatis catat ke tabel transaksi
-- Menggunakan SECURITY INVOKER agar tetap tunduk pada RLS authenticated.
-- ============================================================================
create or replace function public.tandai_spp_lunas(
  p_pembayaran_id uuid,
  p_tanggal_bayar date default current_date
)
returns public.pembayaran_spp
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_spp public.pembayaran_spp%rowtype;
  v_siswa public.siswa%rowtype;
  v_transaksi_id uuid;
  v_nama_bulan text[] := array[
    'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
    'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
  ];
  v_keterangan text;
begin
  if auth.uid() is null then
    raise exception 'Akses ditolak: Anda harus login terlebih dahulu.';
  end if;

  select * into v_spp
  from public.pembayaran_spp
  where id = p_pembayaran_id
  for update;

  if not found then
    raise exception 'Data tagihan SPP tidak ditemukan.';
  end if;

  if v_spp.status = 'Lunas' then
    raise exception 'Tagihan SPP ini sudah berstatus Lunas.';
  end if;

  select * into v_siswa
  from public.siswa
  where id = v_spp.siswa_id;

  v_keterangan := format(
    'Pembayaran SPP %s %s - %s (%s)',
    v_nama_bulan[v_spp.bulan],
    v_spp.tahun,
    coalesce(v_siswa.nama, 'Siswa'),
    coalesce(v_siswa.kelas, '-')
  );

  insert into public.transaksi (
    tanggal,
    kategori,
    keterangan,
    nominal,
    tipe,
    referensi_spp_id,
    created_by
  ) values (
    coalesce(p_tanggal_bayar, current_date),
    'SPP Siswa',
    v_keterangan,
    v_spp.nominal,
    'pemasukan',
    v_spp.id,
    auth.uid()
  )
  returning id into v_transaksi_id;

  update public.pembayaran_spp
  set
    status = 'Lunas',
    tanggal_bayar = coalesce(p_tanggal_bayar, current_date),
    transaksi_id = v_transaksi_id
  where id = v_spp.id
  returning * into v_spp;

  return v_spp;
end;
$$;

-- Fungsi untuk membatalkan status Lunas dan menghapus transaksi kas terkait
create or replace function public.batalkan_lunas_spp(
  p_pembayaran_id uuid
)
returns public.pembayaran_spp
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_spp public.pembayaran_spp%rowtype;
  v_old_transaksi_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Akses ditolak: Anda harus login terlebih dahulu.';
  end if;

  select * into v_spp
  from public.pembayaran_spp
  where id = p_pembayaran_id
  for update;

  if not found then
    raise exception 'Data tagihan SPP tidak ditemukan.';
  end if;

  v_old_transaksi_id := v_spp.transaksi_id;

  update public.pembayaran_spp
  set
    status = 'Belum Lunas',
    tanggal_bayar = null,
    transaksi_id = null
  where id = v_spp.id
  returning * into v_spp;

  if v_old_transaksi_id is not null then
    delete from public.transaksi
    where id = v_old_transaksi_id
      and referensi_spp_id = v_spp.id;
  end if;

  return v_spp;
end;
$$;

revoke all on function public.tandai_spp_lunas(uuid, date) from anon;
revoke all on function public.batalkan_lunas_spp(uuid) from anon;
grant execute on function public.tandai_spp_lunas(uuid, date) to authenticated;
grant execute on function public.batalkan_lunas_spp(uuid) to authenticated;
