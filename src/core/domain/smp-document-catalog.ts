import type { SmpDocumentModuleDefinition } from "@/contracts";

// Katalog Tunggal 28 Modul Pusat Dokumen RPL & Kinerja Guru BK (Disesuaikan untuk SMP Kemendikbud)

export const SMP_DOCUMENT_CATALOG: readonly SmpDocumentModuleDefinition[] = [
  // === 1. RENCANA PELAKSANAAN LAYANAN (6 MODUL) ===
  {
    slug: "rpl-kelas-besar",
    title: "RPL Kelas Besar / Lintas Kelas",
    category: "rpl",
    dedicatedRoute: "/guru/rpl-bk",
    subtitle: "Layanan klasikal gabungan antar kelas VII/VIII/IX (misal pengenalan sekolah atau anti-bullying).",
    fields: [],
  },
  {
    slug: "rpl-konseling-individu",
    title: "RPL Konseling Individu",
    category: "rpl",
    subtitle: "Rancangan sesi konseling perorangan SMP (pendekatan Realita / SFBC / CBT remaja).",
    fields: [
      { key: "masalah", label: "Gambaran Masalah Awal", type: "textarea", placeholder: "Ringkasan keluhan atau isu awal siswa..." },
      { key: "tujuan", label: "Tujuan Konseling", type: "textarea", placeholder: "Target perubahan perilaku/emosi yang disepakati..." },
      { key: "teknik", label: "Pendekatan & Teknik Konseling", type: "text", placeholder: "Contoh: Konseling Realita (WDEP) / SFBC", defaultValue: "Konseling Singkat Berfokus Solusi (SFBC)" },
      { key: "tahapan", label: "Langkah Pelaksanaan (Awal - Inti - Penutup)", type: "textarea", placeholder: "Uraian tahapan sesi konseling..." },
    ],
  },
  {
    slug: "rpl-konseling-kelompok",
    title: "RPL Konseling Kelompok",
    category: "rpl",
    subtitle: "Rancangan pengentasan masalah bersama 4–8 siswa SMP sebaya.",
    fields: [
      { key: "topik", label: "Topik / Masalah Bersama", type: "text", placeholder: "Contoh: Mengatasi Kecemasan Akademik & Pengelolaan Emosi" },
      { key: "anggota", label: "Daftar Anggota Kelompok", type: "textarea", placeholder: "Nama siswa dan kelas..." },
      { key: "tujuan", label: "Tujuan Layanan", type: "textarea", placeholder: "Hasil yang diharapkan setelah sesi..." },
      { key: "skenario", label: "Tahap Pembentukan - Peralihan - Kegiatan - Pengakhiran", type: "textarea", placeholder: "Uraian alur dinamika kelompok..." },
    ],
  },
  {
    slug: "rpl-konferensi-kasus",
    title: "RPL Konferensi Kasus",
    category: "rpl",
    subtitle: "Rencana rapat terbatas lintas pihak (Guru BK, Wali Kelas, Waka Kesiswaan, Orang Tua).",
    fields: [
      { key: "kasus", label: "Fokus Kasus Siswa", type: "textarea", placeholder: "Permasalahan kompleks yang memerlukan kolaborasi..." },
      { key: "peserta", label: "Pihak yang Dilibatkan", type: "text", placeholder: "Wali Kelas, Guru Mapel, Orang Tua/Wali, Kepala Sekolah" },
      { key: "agenda", label: "Agenda Pembahasan", type: "textarea", placeholder: "Poin-poin yang akan disepakati dalam konferensi..." },
    ],
  },
  {
    slug: "rpl-alih-kasus",
    title: "RPL Alih Tangan Kasus (Referal)",
    category: "rpl",
    subtitle: "Rencana rujukan siswa ke ahli di luar kewenangan Guru BK (Psikolog, Dokter/Puskesmas, Kepolisian).",
    fields: [
      { key: "alasan", label: "Alasan Pengalihan Kasus", type: "textarea", placeholder: "Kasus berada di luar kewenangan klinis/medis BK..." },
      { key: "tujuanAhli", label: "Instansi / Ahli Tujuan Rujukan", type: "text", placeholder: "Contoh: Psikolog Klinis Anak / Puskesmas / P2TP2A" },
      { key: "persetujuan", label: "Catatan Persetujuan Orang Tua", type: "textarea", placeholder: "Kesepakatan orang tua/wali sebelum rujukan..." },
    ],
  },
  {
    slug: "rencana-bimbingan-kelompok",
    title: "Rencana Bimbingan Kelompok",
    category: "rpl",
    subtitle: "Rencana bimbingan topik pencegahan/pengembangan untuk 6–10 siswa SMP.",
    fields: [
      { key: "topik", label: "Topik Bimbingan", type: "text", placeholder: "Contoh: Etika Pergaulan Remaja & Anti-Perundungan" },
      { key: "metode", label: "Teknik Bimbingan", type: "text", placeholder: "Diskusi Kelompok / Roleplay / Sosiodrama", defaultValue: "Diskusi Kelompok & Permainan Peran" },
      { key: "langkah", label: "Tahapan Bimbingan Kelompok", type: "textarea", placeholder: "Tahap pembentukan, peralihan, kegiatan, penutup..." },
    ],
  },

  // === 2. LAYANAN RESPONSIF (16 MODUL) ===
  {
    slug: "jurnal-bulanan-bk",
    title: "Jurnal Bulanan / Harian BK",
    category: "responsif",
    dedicatedRoute: "/guru/jurnal",
    subtitle: "Rekap aktivitas harian Guru BK bulanan (sudah dilengkapi draft offline).",
    fields: [],
  },
  {
    slug: "rpl-laporan-layanan",
    title: "RPL & Laporan Layanan",
    category: "responsif",
    dedicatedRoute: "/guru/rpl-bk",
    subtitle: "Gabungan RPL klasikal SMP dan evaluasi proses pelaksanaan layanan.",
    fields: [],
  },
  {
    slug: "laporan-konseling-individu",
    title: "Laporan Konseling Individu",
    category: "responsif",
    subtitle: "Dokumentasi hasil sesi konseling pribadi peserta didik (bersifat rahasia).",
    fields: [
      { key: "waktuTempat", label: "Waktu & Tempat Pelaksanaan", type: "text", placeholder: "Contoh: 45 Menit, Ruang BK", defaultValue: "45 Menit — Ruang BK" },
      { key: "keluhan", label: "Deskripsi Masalah Konseli", type: "textarea", placeholder: "Inti permasalahan yang disampaikan siswa..." },
      { key: "tindakan", label: "Langkah Konseling yang Dilakukan", type: "textarea", placeholder: "Proses eksplorasi dan rencana perubahan bersama..." },
      { key: "hasil", label: "Hasil & Rencana Tindak Lanjut", type: "textarea", placeholder: "Komitmen siswa dan jadwal pantauan berikutnya..." },
    ],
  },
  {
    slug: "laporan-konseling-kelompok",
    title: "Laporan Konseling Kelompok",
    category: "responsif",
    subtitle: "Laporan hasil pelaksanaan konseling kelompok SMP.",
    fields: [
      { key: "anggota", label: "Peserta (Kelas)", type: "text", placeholder: "Contoh: 6 Siswa Kelas VIII-A" },
      { key: "pembahasan", label: "Masalah yang Dibahas", type: "textarea", placeholder: "Ringkasan dinamika dan isu kelompok..." },
      { key: "hasil", label: "Kesepakatan & Hasil", type: "textarea", placeholder: "Komitmen perubahan anggota kelompok..." },
    ],
  },
  {
    slug: "laporan-bimbingan-kelompok",
    title: "Laporan Bimbingan Kelompok",
    category: "responsif",
    subtitle: "Laporan pelaksanaan bimbingan kelompok pencegahan/pengembangan.",
    fields: [
      { key: "topik", label: "Topik Bimbingan", type: "text", placeholder: "Contoh: Bijak Bermedia Sosial" },
      { key: "anggota", label: "Daftar Siswa Peserta", type: "textarea", placeholder: "Nama siswa peserta..." },
      { key: "evaluasi", label: "Evaluasi Proses & Hasil", type: "textarea", placeholder: "Antusiasme, pemahaman, dan komitmen peserta..." },
    ],
  },
  {
    slug: "laporan-konferensi-kasus",
    title: "Laporan Konferensi Kasus",
    category: "responsif",
    subtitle: "Berita acara dan kesimpulan rapat konferensi kasus siswa SMP.",
    fields: [
      { key: "pesertaRapat", label: "Daftar Hadir / Pihak Terlibat", type: "textarea", placeholder: "Kepala Sekolah, Wali Kelas, Guru BK, Orang Tua..." },
      { key: "faktaMasalah", label: "Fakta & Data Pendukung Kasus", type: "textarea", placeholder: "Data absensi Netri, kronologi guru mapel, kondisi keluarga..." },
      { key: "keputusan", label: "Keputusan & Pembagian Tugas Penanganan", type: "textarea", placeholder: "Langkah konkret sekolah, BK, dan orang tua..." },
    ],
  },
  {
    slug: "laporan-alih-kasus",
    title: "Laporan Alih Tangan Kasus (Referal)",
    category: "responsif",
    subtitle: "Dokumentasi serah terima rujukan kasus ke pihak profesional eksternal.",
    fields: [
      { key: "instansi", label: "Ahli / Instansi Penerima Rujukan", type: "text", placeholder: "Contoh: Psikolog RSUD / Puskesmas" },
      { key: "ringkasan", label: "Ringkasan Penanganan Awal BK", type: "textarea", placeholder: "Upaya yang sudah dilakukan sebelum alih kasus..." },
      { key: "tindakLanjut", label: "Koordinasi Pasca-Rujukan", type: "textarea", placeholder: "Rencana pemantauan sekolah..." },
    ],
  },
  {
    slug: "laporan-konsultasi",
    title: "Laporan Konsultasi",
    category: "responsif",
    subtitle: "Laporan konsultasi dengan orang tua, wali kelas, atau guru mata pelajaran SMP.",
    fields: [
      { key: "konsultan", label: "Pihak yang Berkonsultasi", type: "text", placeholder: "Contoh: Wali Kelas VII-A / Ibu Orang Tua Siswa" },
      { key: "topik", label: "Topik Konsultasi", type: "textarea", placeholder: "Pembahasan perkembangan akademik/perilaku siswa..." },
      { key: "peranBk", label: "Peran & Saran Guru BK", type: "textarea", placeholder: "Saran strategi pendampingan bersama..." },
    ],
  },
  {
    slug: "laporan-kunjungan-rumah",
    title: "Laporan Kunjungan Rumah (Home Visit)",
    category: "responsif",
    subtitle: "Dokumentasi kunjungan rumah orang tua/wali siswa SMP.",
    fields: [
      { key: "alamat", label: "Alamat Rumah yang Dikunjungi", type: "text", placeholder: "Alamat lengkap sesuai data Netri..." },
      { key: "pihakDitemui", label: "Anggota Keluarga yang Ditemui", type: "text", placeholder: "Ayah / Ibu / Wali Siswa" },
      { key: "temuan", label: "Kondisi Sosial Ekonomi & Pengamatan Lingkungan", type: "textarea", placeholder: "Gambaran situasi rumah dan faktor penyebab masalah..." },
      { key: "kesepakatan", label: "Kesepakatan dengan Orang Tua", type: "textarea", placeholder: "Komitmen pendampingan di rumah & sekolah..." },
    ],
  },
  {
    slug: "laporan-kolaborasi",
    title: "Laporan Kolaborasi",
    category: "responsif",
    subtitle: "Laporan kerja sama BK dengan wali kelas, guru mapel, atau instansi luar (Puskesmas/Polsek).",
    fields: [
      { key: "mitra", label: "Mitra Kolaborasi", type: "text", placeholder: "Contoh: Puskesmas / Tim Kesiswaan / Guru Mapel" },
      { key: "bentukKegiatan", label: "Bentuk Kegiatan Kolaborasi", type: "textarea", placeholder: "Sosialisasi kesehatan remaja, pencegahan NAPZA, dll..." },
      { key: "dampak", label: "Manfaat & Dampak Bagi Siswa", type: "textarea", placeholder: "Hasil yang dirasakan peserta didik..." },
    ],
  },
  {
    slug: "laporan-advokasi",
    title: "Laporan Advokasi",
    category: "responsif",
    subtitle: "Laporan pembelaan hak peserta didik SMP (misal hak belajar, perlindungan perundungan/ekonomi).",
    fields: [
      { key: "hakDiperjuangkan", label: "Bentuk Hak Siswa yang Diadvokasi", type: "textarea", placeholder: "Perlindungan dari stigma/perundungan atau akses bantuan belajar..." },
      { key: "pihakTerkait", label: "Pihak yang Dikoordinasikan", type: "text", placeholder: "Kepala Sekolah, Komite, Dinas Sosial/Pendidikan" },
      { key: "hasilAdvokasi", label: "Hasil Advokasi", type: "textarea", placeholder: "Kebijakan/solusi yang berhasil melindungi siswa..." },
    ],
  },
  {
    slug: "catatan-pelanggaran",
    title: "Catatan Kasus & SP Non-Poin",
    category: "responsif",
    dedicatedRoute: "/guru/kasus",
    subtitle: "Pencatatan kasus kedisiplinan tanpa poin & penerbitan SP1–SP3 / Panggilan Orang Tua.",
    fields: [],
  },
  {
    slug: "laporan-keprofesian",
    title: "Laporan Pengembangan Keprofesian (MGBK/Pelatihan)",
    category: "responsif",
    subtitle: "Dokumentasi keikutsertaan Guru BK di MGBK SMP, diklat, atau webinar.",
    fields: [
      { key: "namaKegiatan", label: "Nama Pelatihan / MGBK", type: "text", placeholder: "Contoh: Pertemuan MGBK SMP Kabupaten" },
      { key: "penyelenggara", label: "Penyelenggara & JP", type: "text", placeholder: "Dinas Pendidikan / MGBK (4 JP)" },
      { key: "materi", label: "Ringkasan Materi & Implementasi di Sekolah", type: "textarea", placeholder: "Penerapan hasil pelatihan dalam layanan BK SMP..." },
    ],
  },
  {
    slug: "laporan-karya-ilmiah",
    title: "Laporan Karya Ilmiah / PTK BK",
    category: "responsif",
    subtitle: "Catatan publikasi artikel, Penelitian Tindakan Bimbingan Konseling (PTBK), atau modul.",
    fields: [
      { key: "judulKarya", label: "Judul Karya Ilmiah / PTBK", type: "text", placeholder: "Contoh: Efektivitas Layanan Kelompok dalam Mengurangi Prokrastinasi Siswa SMP" },
      { key: "jenis", label: "Jenis & Tahun Terbit", type: "text", placeholder: "Laporan PTBK / Artikel Jurnal" },
      { key: "abstrak", label: "Ringkasan & Temuan Utama", type: "textarea", placeholder: "Ringkasan singkat isi karya..." },
    ],
  },
  {
    slug: "laporan-ikut-serta-organisasi",
    title: "Laporan Ikut Serta Organisasi Profesi (ABKIN/MGBK)",
    category: "responsif",
    subtitle: "Bukti keaktifan dalam organisasi profesi BK untuk kebutuhan PKG/SKP.",
    fields: [
      { key: "organisasi", label: "Nama Organisasi", type: "text", placeholder: "ABKIN / MGBK SMP" },
      { key: "jabatan", label: "Jabatan / Peran", type: "text", placeholder: "Anggota Aktif / Pengurus Bidang" },
      { key: "aktivitas", label: "Kegiatan yang Diikuti", type: "textarea", placeholder: "Rincian kegiatan organisasi selama semester..." },
    ],
  },
  {
    slug: "laporan-kegiatan-tambahan",
    title: "Laporan Tugas / Kegiatan Tambahan",
    category: "responsif",
    subtitle: "Dokumentasi tugas tambahan di SMP (Pembina OSIS, PPDB/SPMB, Tim TPPK/Anti-Bullying).",
    fields: [
      { key: "namaTugas", label: "Nama Tugas Tambahan", type: "text", placeholder: "Contoh: Tim Pencegahan dan Penanganan Kekerasan (TPPK) SMP" },
      { key: "skNomor", label: "Nomor SK Penugasan", type: "text", placeholder: "Nomor SK Kepala Sekolah" },
      { key: "uraian", label: "Uraian Pelaksanaan Tugas", type: "textarea", placeholder: "Rincian kegiatan dan capaian..." },
    ],
  },

  // === 3. INSTRUMEN PENILAIAN KINERJA (6 MODUL) ===
  {
    slug: "supervisi",
    title: "Instrumen Supervisi Guru BK SMP",
    category: "kinerja",
    subtitle: "Lembar supervisi administrasi dan pelaksanaan layanan BK oleh Kepala Sekolah/Pengawas.",
    fields: [
      { key: "supervisor", label: "Nama Supervisor (Kepsek / Pengawas)", type: "text", placeholder: "Nama & Jabatan Supervisor" },
      { key: "aspekDinilai", label: "Aspek yang Disupervisi", type: "textarea", placeholder: "Kelengkapan Program, Prota/Prosem, RPL, Pelaksanaan Klasikal & Konseling..." },
      { key: "catatan", label: "Catatan Pembinaan & Skor Keterlaksanaan", type: "textarea", placeholder: "Contoh: Sangat Baik (92%) — Dokumen lengkap dan terintegrasi asesmen." },
    ],
  },
  {
    slug: "audit-kinerja",
    title: "Audit Kinerja Layanan BK",
    category: "kinerja",
    subtitle: "Evaluasi kesesuaian target layanan Program BK dengan realisasi tiap semester.",
    fields: [
      { key: "periode", label: "Periode Audit", type: "text", placeholder: "Semester Ganjil 2026/2027" },
      { key: "realisasi", label: "Capaian Realisasi Program (%)", type: "textarea", placeholder: "Layanan dasar, responsif, peminatan individual, dan dukungan sistem..." },
      { key: "rekomendasi", label: "Rekomendasi Perbaikan", type: "textarea", placeholder: "Tindak lanjut untuk semester berikutnya..." },
    ],
  },
  {
    slug: "akreditasi",
    title: "Kelengkapan Dokumen Akreditasi BK",
    category: "kinerja",
    subtitle: "Daftar periksa bukti fisik layanan BK untuk akreditasi SMP (BAN-PDM).",
    fields: [
      { key: "butirStandar", label: "Komponen / Butir Akreditasi", type: "text", placeholder: "Layanan Bimbingan Konseling & Penguatan Karakter Siswa SMP" },
      { key: "daftarBukti", label: "Daftar Bukti Fisik yang Disiapkan", type: "textarea", placeholder: "1. Program BK & Asesmen IMU-PD\n2. RPL & Evaluasi Layanan\n3. Jurnal & Laporan Konseling\n4. Home Visit & Kolaborasi Orang Tua" },
      { key: "statusKesiapan", label: "Status Kesiapan", type: "text", placeholder: "Lengkap 100%", defaultValue: "Lengkap & Terarsip Digital" },
    ],
  },
  {
    slug: "penilaian-peserta-didik",
    title: "Penilaian Peserta Didik",
    category: "kinerja",
    dedicatedRoute: "/guru/penilaian",
    subtitle: "Rekap kepuasan siswa SMP terhadap pelayanan Guru BK.",
    fields: [],
  },
  {
    slug: "penilaian-orang-tua",
    title: "Penilaian Orang Tua / Wali",
    category: "kinerja",
    dedicatedRoute: "/guru/penilaian",
    subtitle: "Rekap umpan balik orang tua/wali murid terhadap layanan BK.",
    fields: [],
  },
  {
    slug: "penilaian-rekan-sejawat",
    title: "Penilaian Kepala Sekolah & Rekan Sejawat",
    category: "kinerja",
    dedicatedRoute: "/guru/penilaian",
    subtitle: "Rekap penilaian kinerja Guru BK oleh Kepala Sekolah dan Guru Mapel SMP.",
    fields: [],
  },
];

export function findSmpDocumentModule(slug: string): SmpDocumentModuleDefinition | undefined {
  return SMP_DOCUMENT_CATALOG.find((m) => m.slug === slug);
}
