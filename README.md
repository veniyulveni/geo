# GEO INFO — Sistem Informasi Akademik Geofisika UNPAD

Aplikasi web sistem informasi akademik internal Program Studi Geofisika, FMIPA, Universitas Padjadjaran (React 19, TypeScript, Vite, Tailwind CSS v4, Supabase).
Akses publik hanya menyajikan angka agregat bebas PII, sedangkan seluruh data akademik dilindungi Row Level Security (RLS) Supabase dan hanya dapat diakses oleh pengguna terautentikasi sesuai perannya.

## Fitur Utama

- **Publik / Landing Page**:
  - Kartu *Ringkasan Data Prodi* tanpa login (view `v_publik_ringkasan`: 1 baris agregat `total_mahasiswa`, `total_dosen`, `total_prestasi`, `total_mbkm`, `total_alumni`).
  - Dashboard visual *Tracer Study* publik (view `v_publik_rekap`: distribusi status lulusan per tahun kelulusan).
- **Autentikasi & Otorisasi Berjenjang**: Supabase Auth (tanpa registrasi publik) dengan peran `admin`, `operator`, `dosen`, dan `guest`.
- **Profil Pengguna**: Dropdown status akun di header navigasi (nama, fakultas, peran) dengan aksi keluar sistem.
- **Ringkasan (Dashboard)**: Statistik, grafik rekapitulasi per angkatan dan status kelulusan, serta drill-down data.
- **Master Mahasiswa**: Manajemen data mahasiswa, plotting dosen wali, pencarian multi-kolom, filter status/angkatan, impor/ekspor Excel, dan penghapusan aman lewat RPC transaksional `delete_mahasiswa` dengan dialog rincian data terkait.
- **Master Dosen**: Manajemen data dosen, sandi verifikasi dosen (terlindungi, tidak dicatat di audit log dan tidak diekspor), serta visualisasi jabatan fungsional.
- **Prestasi Mahasiswa**: Pencatatan capaian kompetisi akademik/non-akademik beserta anggota tim (penggantian anggota via RPC transaksional `replace_anggota_prestasi`).
- **Kegiatan Mahasiswa di Luar Prodi (MBKM)**:
  - **Magang Industri**: Rekapitulasi kerja praktik dan magang di dunia usaha/industri.
  - **Penelitian Dosen**: Pencatatan keterlibatan mahasiswa dalam riset dosen.
  - Sub-rute berbasis hash (`#mbkm/magang` dan `#mbkm/penelitian`).
- **Tracer Study & Monitoring Cohort**:
  - Cohort Selector per tahun kelulusan resmi prodi.
  - Response Rate Indicator (target LAMSAMA ≥ 80%) dan Gap Analysis alumni belum terlacak.
  - Matriks Akreditasi LAMSAMA & IKU-1 siap ekspor ke Excel multi-sheet (`ExportTracerButton`).
  - Smart Importer kuesioner Dikti/Universitas serta CSV/Excel dengan validasi per baris.
- **Log Aktivitas (Audit Trail)**: Jejak mutasi data khusus `admin` dengan pagination server-side dan modal detail payload JSON (keyboard-accessible dengan `useFocusTrap` & `Escape`).

## Teknologi & Arsitektur

- **Frontend**: React 19, TypeScript, Tailwind CSS v4 (`@tailwindcss/vite`), Recharts, Lucide React, SheetJS (`xlsx` via dynamic import)
- **Build & Test**: Vite 6 (`manualChunks` untuk `xlsx`, `recharts`, `@supabase`, `lucide-react`), ESLint 10, Prettier, Vitest 5
- **Backend & Database**: Supabase (PostgreSQL, Auth, Row Level Security, View Agregat Publik, RPC transaksional `SECURITY INVOKER` & `audit_log_insert` `SECURITY DEFINER`)
- **Keandalan**:
  - `fetchAllRows()` pagination `.range()` bertahap dengan tie-breaker primary key asli (`nip`, `npm`, `id_prestasi`, `id_anggota`, `id_mbkm`, `id`) — bebas batas 1.000 baris Supabase.
  - Validasi form & impor terpusat (`src/lib/validators.ts`): wajib isi, format NPM/NIP/tahun, anti angka murni pada kolom nama/instansi, dan error per baris (`Baris N · <kolom>: <alasan>`).
  - Error Boundary global dan notifikasi Toast gabungan saat pemuatan awal gagal sebagian.

## Instalasi Lokal

```bash
# Salin konfigurasi environment
cp .env.example .env

# Isi variabel pada .env:
# VITE_SUPABASE_URL=https://xxxxxxxxxxxx.supabase.co
# VITE_SUPABASE_ANON_KEY=eyxxxxxxxxxxxxxxxx

# Pasang dependensi
npm install

# Jalankan server pengembangan lokal (http://localhost:3000)
npm run dev
```

Perintah lain yang tersedia:

- `npm run build`: Kompilasi aset produksi ke `dist/`
- `npm run preview`: Uji bundle produksi secara lokal
- `npm run lint`: Pengecekan TypeScript (`tsc --noEmit`) & ESLint
- `npm run format` / `npm run format:check`: Format & cek Prettier
- `npm run check:migrations`: Verifikasi penomoran dan keamanan file migrasi Supabase
- `npm test` / `npm run test:watch`: Menjalankan unit test (Vitest)

## Setup Database & Migrasi Supabase

1. Untuk database baru, jalankan `SUPABASE_DDL` di `src/lib/academicService.ts` terlebih dahulu.
2. Jalankan migrasi secara berurutan di folder `supabase/migrations/`:
   - `001_security.sql` — tabel `profiles`, `audit_log`, trigger `handle_new_user()`, RPC `audit_log_insert`, dan kebijakan RLS dasar.
   - `002_v_publik_rekap_tracer.sql` — view agregat publik `v_publik_rekap` untuk dashboard tracer study.
   - `003_allow_null_bukti_penelitian.sql` — kolom `bukti_dokumen` opsional pada `riwayat_mbkm`.
   - `004_fix_linter_security.sql` — penguncian `search_path` fungsi & pencabutan hak eksekusi RPC yang tidak perlu.
   - `005_sync_admin_profile.sql` — sinkronisasi awal profil user ke `public.profiles`.
   - `006_fix_riwayat_mbkm_rls.sql` — kebijakan RLS tabel `riwayat_mbkm`.
   - `007_audit_log_retention.sql` — fungsi retensi log audit `cleanup_old_audit_logs()`.
   - `008_fix_security.sql` — pembatasan `cleanup_old_audit_logs()` khusus `admin` & pemulihan kebijakan RLS `public.profiles`.
   - `009_v_publik_ringkasan.sql` — view agregat publik `v_publik_ringkasan` (khusus `anon`) untuk kartu *Ringkasan Data Prodi*.
   - `010_drop_legacy_profile_policies.sql` — pembersihan policy legacy `public.profiles`.
   - `011_replace_anggota_prestasi_rpc.sql` — RPC transaksional `replace_anggota_prestasi`.
   - `012_delete_mahasiswa_rpc.sql` — RPC transaksional `delete_mahasiswa`.
   - `013_delete_mahasiswa_rowcount.sql` — validasi `ROW_COUNT` pada `delete_mahasiswa` & cek eksistensi `prestasi` pada `replace_anggota_prestasi`.
   - `014_audit_log_actor_on_delete_set_null.sql` — FK `audit_log.actor_id -> auth.users(id)` menjadi `ON DELETE SET NULL` agar akun auth dapat dihapus tanpa menghapus riwayat audit.

## Manajemen Akun & Hak Akses

Aplikasi ini khusus internal kampus dan **tidak menyediakan pendaftaran publik**.

1. Matikan **Allow new users to sign up** di **Supabase → Authentication**.
2. Tambah akun baru lewat **Supabase → Authentication → Users → Create new user** (centang *Auto Confirm User*). Akun baru otomatis berstatus `guest`.
3. Ubah role lewat **Table Editor → `profiles`** atau **SQL Editor**:
   ```sql
   UPDATE public.profiles SET role = 'admin' WHERE email = 'nama@unpad.ac.id';
   ```
   Pilihan role: `admin` (akses penuh + Log Aktivitas), `operator` (CRUD data), `dosen` (baca saja), `guest` (tidak dapat mengakses tabel akademik).
4. Setelah role diubah, minta pengguna **logout lalu login ulang**.
5. Menghapus akun dilakukan dari **Authentication → Users → Delete user**. Profil ikut terhapus via `CASCADE`, sementara riwayat `audit_log` tetap tersimpan (`ON DELETE SET NULL`).

## Deploy (Vercel)

1. Hubungkan repositori ke Vercel (routing & header keamanan sudah dikonfigurasi di `vercel.json`).
2. Atur environment variable di Vercel:
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
3. Deploy otomatis berjalan setiap kali push ke branch `main`.

## Standar Keamanan & Kualitas

- RLS aktif di seluruh tabel data; role `anon` hanya memiliki `SELECT` pada view agregat bebas PII (`v_publik_ringkasan` & `v_publik_rekap`).
- Pencatatan `audit_log` melalui RPC `audit_log_insert` (`SECURITY DEFINER`); sandi dosen tidak pernah dicatat di audit log maupun diekspor.
- Kunci `service_role` tidak pernah digunakan di kode sisi klien.
- Aksesibilitas keyboard (`Tab`, `Shift+Tab`, `Escape`, focus trap, dan focus ring kontras) tersedia pada modal dan navigasi utama.

## Lisensi

Program Studi Geofisika, Fakultas Matematika dan Ilmu Pengetahuan Alam (FMIPA), Universitas Padjadjaran.
