# Sistem Keuangan Sekolah — Yayasan As-Saadah

Aplikasi web manajemen keuangan sekolah untuk **Yayasan As-Saadah**, dibangun dengan **Next.js (App Router)**, **Tailwind CSS**, dan **Supabase** (PostgreSQL + Row Level Security + Autentikasi Login GitHub).

## Fitur Utama (MVP)

1. **Login & Proteksi Halaman (`/login`)**
   - Autentikasi menggunakan **Supabase Auth (GitHub OAuth)**.
   - Seluruh halaman dashboard diproteksi melalui middleware & Server Component (redirect otomatis ke `/login` jika belum login).
2. **Dashboard Ringkasan Keuangan (`/`)**
   - 4 kartu ringkasan: Total Saldo Kas, Pemasukan Bulan Ini, Pengeluaran Bulan Ini, dan Total Tunggakan SPP.
   - Grafik interaktif arus kas bulanan (6 bulan terakhir: pemasukan vs pengeluaran).
   - Tabel 5 transaksi terbaru.
3. **Manajemen Kas & Transaksi (`/transaksi`)**
   - CRUD lengkap pemasukan & pengeluaran.
   - Filter berdasarkan tipe (`Pemasukan` / `Pengeluaran`), bulan, tahun, dan pencarian teks.
4. **Data SPP & Tagihan Siswa (`/spp`)**
   - CRUD data siswa (NIS, kelas, SPP default, kontak wali) & tagihan SPP.
   - Tombol cepat **Generate Tagihan** massal untuk seluruh siswa aktif per bulan.
   - Tombol cepat **Tandai Lunas** (menggunakan fungsi SQL atomik `tandai_spp_lunas`) yang otomatis mencatat pemasukan ke tabel `transaksi`.
   - Opsi **Batalkan Lunas** (`batalkan_lunas_spp`) untuk membatalkan status beserta menghapus transaksi kas terkait.
5. **Laporan Keuangan Siap Cetak (`/laporan`)**
   - Mode **Per Bulan** dan **Rekap Tahunan (12 Bulan)**.
   - Rekap per kategori pemasukan & pengeluaran, saldo awal/akhir, dan ringkasan SPP.
   - Kop surat resmi Yayasan As-Saadah + blok tanda tangan, ramah cetak A4 (`window.print()`).

---

## Panduan Instalasi & Menjalankan Lokal

### 1. Prasyarat
- **Node.js 20+ (LTS)** dan **npm**.
  *(Jika belum terpasang di Windows, jalankan di terminal: `winget install OpenJS.NodeJS.LTS`)*
- Akun **Supabase** dan **GitHub** (untuk OAuth Login).

### 2. Install Dependency
```bash
npm install
```

### 3. Setup Database Supabase
1. Buat project baru di [Supabase Dashboard](https://supabase.com/dashboard).
2. Buka menu **SQL Editor → New Query**.
3. Salin & jalankan seluruh isi file [`supabase/schema.sql`](./supabase/schema.sql).
   - Membuat tabel `siswa`, `transaksi`, dan `pembayaran_spp`.
   - Mengaktifkan **Row Level Security (RLS)** agar hanya user login (`authenticated`) yang bisa mengakses data.
   - Membuat fungsi RPC `tandai_spp_lunas` dan `batalkan_lunas_spp`.
4. *(Opsional)* Jalankan [`supabase/seed.sql`](./supabase/seed.sql) jika ingin mengisi data contoh demo.

### 4. Aktifkan Login GitHub di Supabase
1. Di GitHub: **Settings → Developer settings → OAuth Apps → New OAuth App**
   - **Homepage URL**: `http://localhost:3000`
   - **Authorization callback URL**: `https://<project-ref>.supabase.co/auth/v1/callback`
2. Salin **Client ID** dan **Client Secret** dari GitHub.
3. Di Supabase Dashboard: **Authentication → Providers → GitHub** → aktifkan, lalu tempel Client ID & Client Secret.
4. Di Supabase Dashboard: **Authentication → URL Configuration**:
   - **Site URL**: `http://localhost:3000`
   - **Redirect URLs**: tambahkan `http://localhost:3000/auth/callback` (dan URL produksi Anda nantinya).

### 5. Konfigurasi Environment Variable
Salin `.env.local.example` menjadi `.env.local`, lalu isi dari **Supabase Dashboard → Project Settings → API**:

```env
NEXT_PUBLIC_SUPABASE_URL=https://your-project-ref.supabase.co
NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY=your-supabase-publishable-key
```

### 6. Jalankan Aplikasi
```bash
npm run dev
```
Buka `http://localhost:3000` di browser. Anda akan diarahkan ke halaman login.

### 7. Build Produksi
```bash
npm run build
npm run start
```
