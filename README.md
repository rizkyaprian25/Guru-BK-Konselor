# Guru BK Konselor PWA (Terintegrasi Netri SMS)

Aplikasi web **Progressive Web App (PWA)** untuk mendukung layanan Bimbingan dan Konseling (BK) tingkat SMP (Kelas VII–IX) yang terintegrasi dengan **School Management System (SMS) Netri** tanpa menduplikasi master data siswa maupun membebani kuota infrastruktur gratis.

## Fokus Arsitektur Hemat Kuota (*Free-Tier Safe*)

1. **Integrasi Netri SMS Tanpa Duplikasi (`bk.v_netri_*`):**
   - Data sekolah, kelas/rombel, biodata siswa, dan rekap absensi dibaca secara *read-only* dari schema `public` Netri melalui Adapter View di schema terpisah `bk`.
   - Tidak ada import Excel atau input ulang biodata siswa secara manual; siswa cukup melakukan verifikasi **NIS/NISN + Tanggal Lahir** atau QR sesi kelas.
2. **Nol File PDF/DOCX di Supabase Storage:**
   - Seluruh dokumen (Program BK, Prota/Prosem, RPL `POPBK`/`Deep Learning`/`KBC`, Jurnal Harian, Surat Peringatan & Panggilan Orang Tua) dirender langsung di browser klien dalam ukuran **A4** atau **F4**.
   - Hanya maksimal dua logo kop surat terkompresi WebP (`<= 80 KB`) yang disimpan di database/storage.
3. **Nol WebSocket Realtime & Nol Headless Browser di Vercel:**
   - Tidak memakai koneksi *Realtime WebSocket* Supabase maupun *Puppeteer/Chromium* di server Vercel.
   - Menggunakan caching SWR sisi klien, *Service Worker* App Shell (`public/sw.js`), serta penyimpanan *draft* dan antrean sinkronisasi *offline* berbasis IndexedDB.
   - `images: { unoptimized: true }` aktif agar tidak memakan kuota *Image Optimization* Vercel.

## Struktur Direktori Utama

- `src/contracts/` — Skema validasi Zod & tipe data *Single Source of Truth* (SSOT)
- `src/core/config/` — Konstanta guardrail kuota Supabase & Vercel
- `src/core/domain/` — Logika murni skoring IMU-PD (4 bidang & 4 skala urgensi) serta eskalasi pembinaan non-poin (SP1–SP3 & Panggilan Ortu)
- `src/core/security/` — Enkripsi **AES-256-GCM** catatan rahasia BK & *rate limiter* verifikasi siswa
- `src/core/offline/` — Helper IndexedDB untuk simpan draft dan sinkronisasi otomatis saat *online*
- `src/core/data/` — Adapter Netri (`MockNetriAdapter` & `SupabaseNetriAdapter`)
- `supabase/migrations/` — Skrip migrasi SQL terisolasi untuk schema `bk`, Adapter Views, dan *seed* data SMP

## Menjalankan Proyek Secara Lokal

1. Salin `.env.example` menjadi `.env.local` (secara default `BK_DATA_MODE=mock` berjalan langsung tanpa perlu koneksi Supabase).
2. Pasang dependensi:
   ```bash
   npm install
   ```
3. Jalankan server pengembangan:
   ```bash
   npm run dev
   ```
4. Jalankan pemeriksaan tipe, tes kontrak domain, dan build produksi:
   ```bash
   npm run typecheck
   npm run test:contracts
   npm run build
   ```

## Menjalankan Mode Produksi dengan Supabase (`sms`) & Deploy Vercel

1. **Aktifkan Schema `bk` di Supabase Data API (Wajib sekali saja):**
   - Buka **Supabase Dashboard** → Project **`sms`** → **Project Settings** → **Data API** (atau API Settings).
   - Pada bagian **Exposed schemas**, tambahkan **`bk`** di samping `public`, lalu klik **Save**.
   - Catatan: Keempat file migrasi di `supabase/migrations/` sudah diterapkan ke database produksi `sms`.
2. **Konfigurasi Environment Variables di Vercel (atau `.env.local`):**
   - `BK_DATA_MODE=supabase`
   - `NEXT_PUBLIC_SUPABASE_URL=https://sfktaihkvpseffwtzweu.supabase.co`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY=<Anon Key proyek sms>`
   - `SUPABASE_SERVICE_ROLE_KEY=<Service Role Key proyek sms>`
   - `BK_ENCRYPTION_KEY=<64 karakter hex acak>`
   - `BK_SESSION_SECRET=<string acak minimal 32 karakter>`
   - `APP_BASE_URL=https://domain-vercel-anda.vercel.app`
3. **Login Panel Guru BK (`/guru/login`):**
   - Masuk menggunakan akun **Supabase Auth** yang terhubung dengan `public.user_auth_credentials` (`role` `GURU` atau `ADMIN`) pada Netri SMS, atau yang terdaftar di `bk.counselor_profiles`.
4. **Cek Kesehatan Koneksi:**
   - Buka `/api/v1/health` dan pastikan `"dataMode": "supabase"` serta `"supabaseConnectivity": "connected"`.
