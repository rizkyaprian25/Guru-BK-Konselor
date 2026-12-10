// Konstanta guardrail untuk melindungi kuota Supabase Free Tier (bersama Netri) & Vercel Hobby

export const FREE_TIER_BUDGET = {
  // Maksimal ukuran logo kop surat setelah kompresi WebP (80 KB)
  MAX_LOGO_BYTES: 80 * 1024,
  // Jumlah maksimal logo yang boleh diunggah per sekolah (Logo Instansi + Logo Sekolah)
  MAX_LOGOS_PER_SCHOOL: 2,
  // Ukuran halaman standar query database agar egress tetap ramping
  DEFAULT_PAGE_SIZE: 25,
  MAX_PAGE_SIZE: 50,
  // Waktu cache data read-only dari Netri di sisi klien (5 menit)
  CLIENT_CACHE_STALE_MS: 5 * 60 * 1000,
  // Matikan WebSocket Realtime Supabase dan polling otomatis
  ENABLE_SUPABASE_REALTIME: false,
  ENABLE_AUTO_POLLING: false,
  // Seluruh PDF & Word (.docx) wajib dirender di browser klien (0% serverless compute Vercel & 0 byte Storage)
  PDF_RENDER_MODE: "client-only" as const,
} as const;
