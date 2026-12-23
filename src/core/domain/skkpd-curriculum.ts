import type { BkDomain, RplApproach } from "@/contracts";

export type TargetGrade = "VII" | "VIII" | "IX";

export interface SkkpdAspectMeta {
  number: number;
  aspek: string;
  alurCapaian: string;
}

export interface SkkpdTopicSeed {
  itemNumber: number;
  targetGrade: TargetGrade;
  aspekPerkembangan: string;
  alurCapaian: string;
  tataranInternalisasi: string;
  domain: BkDomain;
  materiLayanan: string;
  statementText: string;
  method: string;
  media: string;
}

export const SKKPD_TEN_ASPECTS: readonly SkkpdAspectMeta[] = [
  {
    number: 1,
    aspek: "Landasan Hidup Religius",
    alurCapaian:
      "Memperbaiki kebiasaan perilaku yang kurang sesuai dengan keyakinannya",
  },
  {
    number: 2,
    aspek: "Landasan Perilaku Etis",
    alurCapaian:
      "Menampilkan perilaku sosial yang sesuai norma dan etika perilaku sosial remaja pada kehidupan bermasyarakat",
  },
  {
    number: 3,
    aspek: "Kematangan Emosi",
    alurCapaian:
      "Mengembangkan ekspresi perasaan diri sendiri secara bebas dan terbuka tanpa menimbulkan konflik",
  },
  {
    number: 4,
    aspek: "Kematangan Intelektual",
    alurCapaian:
      "Mengembangkan alternatif pengambilan keputusan dan pengentasan masalah berdasarkan pengalaman pada saat menggunakan konsep-konsep ilmu pengetahuan dan perilaku belajar",
  },
  {
    number: 5,
    aspek: "Kesadaran Tanggungjawab",
    alurCapaian:
      "Menunjukkan kemampuan interaksi dengan orang lain sesuai hak dan kewajiban",
  },
  {
    number: 6,
    aspek: "Kesadaran Gender",
    alurCapaian:
      "Menampilkan perilaku yang sesuai dengan fungsi dan peran sebagai laki-laki atau perempuan dalam kehidupan sehari-hari sesuai dengan budaya dan nilai-nilai yang berlaku",
  },
  {
    number: 7,
    aspek: "Pengembangan Pribadi",
    alurCapaian:
      "Melakukan aktivitas keseharian untuk mengembangkan potensi dan hobi yang dimilikinya",
  },
  {
    number: 8,
    aspek: "Perilaku Kewirausahaan/Kemandirian Perilaku Ekonomis",
    alurCapaian:
      "Menampilkan contoh perilaku hemat, ulet, kompetitif, dan kolaboratif dalam karakteristik jiwa kewirausahaan",
  },
  {
    number: 9,
    aspek: "Wawasan Kesiapan Karir",
    alurCapaian:
      "Menentukan pilihan pendidikan SLTA dan pekerjaan yang sesuai dengan kemampuan diri",
  },
  {
    number: 10,
    aspek: "Kematangan Hubungan dengan Teman Sebaya",
    alurCapaian:
      "Menyelaraskan norma-norma pergaulan dengan teman sebaya yang lebih beragam latar belakang",
  },
];

const ASPECT_MAP = new Map(SKKPD_TEN_ASPECTS.map((a) => [a.aspek, a.alurCapaian]));

function t(
  targetGrade: TargetGrade,
  itemNumber: number,
  aspekPerkembangan: string,
  tataranInternalisasi: string,
  domain: BkDomain,
  materiLayanan: string,
  statementText: string,
  method = "Diskusi & Studi Kasus",
  media = "Slide PPT, LKPD Refleksi, Video Singkat"
): SkkpdTopicSeed {
  return {
    itemNumber,
    targetGrade,
    aspekPerkembangan,
    alurCapaian: ASPECT_MAP.get(aspekPerkembangan) ?? "",
    tataranInternalisasi,
    domain,
    materiLayanan,
    statementText,
    method,
    media,
  };
}

// 30 Butir Resmi Kelas VII (SMP Negeri 3 Cibungbulang — VII.pdf)
const GRADE_VII_ITEMS: readonly SkkpdTopicSeed[] = [
  t("VII", 1, "Landasan Perilaku Etis", "Mengaitkan norma dan etika perilaku sosial remaja dengan permasalahan remaja yang sering terjadi pada lingkungan masyarakat", "pribadi", "Beradaptasi di lingkungan sosial yang baru", "Saya merasa canggung atau kesulitan beradaptasi dengan lingkungan teman dan sekolah yang baru.", "Diskusi & Permainan Kenalan", "Kartu Refleksi, Slide PPT"),
  t("VII", 2, "Landasan Perilaku Etis", "Mengaitkan norma dan etika perilaku sosial remaja dengan permasalahan remaja yang sering terjadi pada lingkungan masyarakat", "sosial", "Keberagaman norma di sekolah", "Saya masih bingung menyesuaikan diri dengan perbedaan kebiasaan dan norma teman-teman di sekolah.", "Diskusi Kelompok", "Poster Norma, LKPD"),
  t("VII", 3, "Landasan Perilaku Etis", "Mengaitkan norma dan etika perilaku sosial remaja dengan permasalahan remaja yang sering terjadi pada lingkungan masyarakat", "belajar", "Memahami peraturan sekolah", "Saya merasa perlu lebih memahami manfaat peraturan dan tata tertib sekolah bagi diri saya.", "Tanya Jawab & Studi Kasus", "Buku Tata Tertib, Slide PPT"),
  t("VII", 4, "Landasan Hidup Religius", "Mengaitkan nilai nilai agama yang telah dipelajari dengan aktivitas sehari hari", "pribadi", "Pengertian ibadah dan tujuannya", "Saya masih sering menunda waktu ibadah atau kurang memahami tujuan ibadah dalam keseharian.", "Refleksi & Ceramah Interaktif", "Video Pendek, Jurnal Ibadah"),
  t("VII", 5, "Landasan Hidup Religius", "Mengaitkan nilai nilai agama yang telah dipelajari dengan aktivitas sehari hari", "sosial", "Menghindari sifat munafik", "Saya terkadang sulit bersikap jujur antara ucapan dan perbuatan saat bergaul dengan teman.", "Studi Kasus & Diskusi", "Lembar Kasus, Slide PPT"),
  t("VII", 6, "Landasan Hidup Religius", "Mengaitkan nilai nilai agama yang telah dipelajari dengan aktivitas sehari hari", "belajar", "Cara bersyukur", "Saya masih sering mengeluh dan kurang bersyukur atas hasil maupun kesempatan belajar yang ada.", "Refleksi Terbimbing", "LKPD Gratitude Journal"),
  t("VII", 7, "Kematangan Emosi", "Menganalisis ekspresi perasaan diri sendiri dan orang lain yang dapat menimbulkan konflik", "pribadi", "Jauhi sifat anti kritik", "Saya mudah tersinggung atau marah ketika menerima saran dan kritik dari orang lain.", "Role Play & Refleksi", "Kartu Situasi, Slide PPT"),
  t("VII", 8, "Kematangan Emosi", "Menganalisis ekspresi perasaan diri sendiri dan orang lain yang dapat menimbulkan konflik", "sosial", "Menjaga lisan", "Saya terkadang mengucapkan kata-kata kasar atau candaan yang menyakiti perasaan teman.", "Diskusi & Simulasi", "Poster Etika Bicara, LKPD"),
  t("VII", 9, "Kematangan Intelektual", "Menganalisis alternatif pengambilan keputusan dan pengentasan masalah menggunakan konsep-konsep ilmu pengetahuan dan perilaku belajar", "pribadi", "Mengenal sifat temperamen", "Saya belum mengenali sifat temperamen diri sendiri saat menghadapi masalah.", "Curah Pendapat & Asesmen Mini", "Lembar Tes Ringkas, PPT"),
  t("VII", 10, "Kematangan Intelektual", "Menganalisis alternatif pengambilan keputusan dan pengentasan masalah menggunakan konsep-konsep ilmu pengetahuan dan perilaku belajar", "belajar", "Organisasi bagi pelajar", "Saya belum mengetahui cara aktif berorganisasi di sekolah (OSIS/Pramuka/ekskul) sambil menjaga nilai belajar.", "Diskusi & Sharing", "Slide PPT, Video OSIS"),
  t("VII", 11, "Kematangan Hubungan dengan Teman Sebaya", "Mengidentifikasi keterkaitan antara norma diri sendiri dengan fenomena pergaulan di lingkungan teman sebaya", "karir", "Stop “Plin-Plan”", "Saya sering ragu dan berubah-ubah pikiran saat harus mengambil keputusan sederhana.", "Studi Kasus & Latihan Keputusan", "LKPD Matriks Pilihan"),
  t("VII", 12, "Kematangan Hubungan dengan Teman Sebaya", "Mengidentifikasi keterkaitan antara norma diri sendiri dengan fenomena pergaulan di lingkungan teman sebaya", "pribadi", "Jenis jenis kepribadian", "Saya ingin lebih mengenal tipe kepribadian diri sendiri dan teman agar mudah bekerja sama.", "Diskusi & Kuis Ringan", "Infografis Kepribadian, PPT"),
  t("VII", 13, "Kematangan Hubungan dengan Teman Sebaya", "Mengidentifikasi keterkaitan antara norma diri sendiri dengan fenomena pergaulan di lingkungan teman sebaya", "sosial", "Toleransi sesama teman sebaya", "Saya masih merasa sulit menerima perbedaan latar belakang atau pendapat teman di kelas.", "Diskusi Kelompok & Permainan", "Video Toleransi, LKPD"),
  t("VII", 14, "Kematangan Hubungan dengan Teman Sebaya", "Mengidentifikasi keterkaitan antara norma diri sendiri dengan fenomena pergaulan di lingkungan teman sebaya", "belajar", "Pengaruh berpacaran di sekolah", "Saya perlu memahami dampak pergaulan/berpacaran di usia SMP terhadap fokus belajar.", "Debat Santai & Refleksi", "Slide PPT, Artikel Remaja"),
  t("VII", 15, "Kesadaran Tanggungjawab", "Mengaitkan hak dan kewajiban dalam aktivitas di lingkungan sekitar yang sudah diidentifikasi sebelumnya", "sosial", "3 kata “ajaib”", "Saya masih jarang membiasakan mengucapkan maaf, tolong, dan terima kasih dalam pergaulan.", "Simulasi & Pembiasaan", "Poster 3 Kata Ajaib, LKPD"),
  t("VII", 16, "Kesadaran Tanggungjawab", "Mengaitkan hak dan kewajiban dalam aktivitas di lingkungan sekitar yang sudah diidentifikasi sebelumnya", "belajar", "Manfaat disiplin bagi diri sendiri", "Saya sering kesulitan datang tepat waktu atau menaati jadwal belajar mandiri di rumah.", "Diskusi & Jadwal Harian", "Template Jadwal, PPT"),
  t("VII", 17, "Kesadaran Gender", "Menjelaskan fungsi peran sosial antara laki-laki dan perempuan sesuai dengan budaya dan nilai-nilai yang berlaku", "pribadi", "Remaja dan ciri-cirinya", "Saya ingin lebih memahami perubahan sikap dan ciri-ciri perkembangan masa remaja SMP.", "Ceramah Interaktif", "Slide PPT, Infografis"),
  t("VII", 18, "Kesadaran Gender", "Menjelaskan fungsi peran sosial antara laki-laki dan perempuan sesuai dengan budaya dan nilai-nilai yang berlaku", "sosial", "Menjalin persahabatan", "Saya merasa perlu belajar cara membangun persahabatan yang sehat dan saling menghormati.", "Role Play & Diskusi", "Kartu Persahabatan, Video"),
  t("VII", 19, "Kesadaran Gender", "Menjelaskan fungsi peran sosial antara laki-laki dan perempuan sesuai dengan budaya dan nilai-nilai yang berlaku", "belajar", "Pubertas", "Saya membutuhkan informasi yang benar dan sehat mengenai perubahan fisik/emosi masa pubertas.", "Edukasi Kesehatan Remaja", "Slide Edukasi, Leaflet"),
  t("VII", 20, "Pengembangan Pribadi", "Mengidentifikasi berbagai aktivitas keseharian untuk mengembangkan potensi dan hobi yang dimilikinya", "pribadi", "Mengenal bakat, minat, hobi dan karir", "Saya belum mengetahui bagaimana menghubungkan hobi dan bakat saya dengan rencana masa depan.", "Mind Mapping & Diskusi", "LKPD Peta Bakat"),
  t("VII", 21, "Pengembangan Pribadi", "Mengidentifikasi berbagai aktivitas keseharian untuk mengembangkan potensi dan hobi yang dimilikinya", "sosial", "Cara menyusun skala prioritas", "Saya bingung membagi waktu antara belajar, bermain gawai, membantu orang tua, dan kegiatan lain.", "Latihan Kuadran Prioritas", "LKPD Skala Prioritas"),
  t("VII", 22, "Pengembangan Pribadi", "Mengidentifikasi berbagai aktivitas keseharian untuk mengembangkan potensi dan hobi yang dimilikinya", "belajar", "Who Am I?", "Saya masih kesulitan mengenali kelebihan dan kekurangan diri sendiri dalam belajar.", "Refleksi Diri", "Lembar Kerja Who Am I"),
  t("VII", 23, "Pengembangan Pribadi", "Mengidentifikasi berbagai aktivitas keseharian untuk mengembangkan potensi dan hobi yang dimilikinya", "karir", "Menyusun masa depan", "Saya belum memiliki gambaran langkah awal untuk meraih cita-cita di masa depan.", "Visualisasi & Diskusi", "LKPD Pohon Cita-Cita"),
  t("VII", 24, "Perilaku Kewirausahaan/Kemandirian Perilaku Ekonomis", "Mengidentifikasi perilaku hemat, ulet, dan kompetitif dengan karakteristik jiwa kewirausahaan", "pribadi", "Perilaku hemat", "Saya sering menghabiskan uang saku tanpa perencanaan atau sulit menyisihkan tabungan.", "Diskusi & Simulasi Anggaran", "LKPD Catatan Keuangan"),
  t("VII", 25, "Perilaku Kewirausahaan/Kemandirian Perilaku Ekonomis", "Mengidentifikasi perilaku hemat, ulet, dan kompetitif dengan karakteristik jiwa kewirausahaan", "sosial", "Menumbuhkan jiwa wirausaha", "Saya belum tahu contoh sikap ulet, kreatif, dan kewirausahaan yang bisa dilatih sejak SMP.", "Studi Kasus Inspiratif", "Video Wirausaha Muda"),
  t("VII", 26, "Perilaku Kewirausahaan/Kemandirian Perilaku Ekonomis", "Mengidentifikasi perilaku hemat, ulet, dan kompetitif dengan karakteristik jiwa kewirausahaan", "belajar", "Berhenti mengeluh, belajarlah bersyukur", "Saya mudah menyerah atau mengeluh saat mendapat tugas sekolah yang terasa sulit.", "Motivasi & Refleksi", "Video Motivasi, LKPD"),
  t("VII", 27, "Wawasan Kesiapan Karir", "Memilih alternatif pendidikan SLTA yang sesuai dengan kemampuan diri dalam rangka merencanakan karier", "pribadi", "Mengenali bakat dan minat dalam diri", "Saya ingin lebih yakin dalam mengenali bakat dan minat utama yang saya miliki.", "Asesmen Sederhana & Diskusi", "Lembar Minat, Slide PPT"),
  t("VII", 28, "Wawasan Kesiapan Karir", "Memilih alternatif pendidikan SLTA yang sesuai dengan kemampuan diri dalam rangka merencanakan karier", "sosial", "Multiple intelligence", "Saya belum memahami jenis-jenis kecerdasan majemuk dan ekstrakurikuler yang cocok untuk saya.", "Diskusi & Eksplorasi", "Infografis MI, PPT"),
  t("VII", 29, "Wawasan Kesiapan Karir", "Memilih alternatif pendidikan SLTA yang sesuai dengan kemampuan diri dalam rangka merencanakan karier", "belajar", "Cara belajar efektif", "Saya masih kesulitan menemukan cara belajar yang efektif agar materi cepat dipahami.", "Praktik Teknik Belajar", "Panduan Mind Map, PPT"),
  t("VII", 30, "Wawasan Kesiapan Karir", "Memilih alternatif pendidikan SLTA yang sesuai dengan kemampuan diri dalam rangka merencanakan karier", "karir", "Perbedaan SMA, SMK, dan MA", "Saya belum memahami perbedaan jalur pendidikan lanjutan antara SMA, SMK, dan MA.", "Presentasi & Tanya Jawab", "Bagan SMA/SMK/MA, PPT"),
];

// 30 Butir Resmi Kelas VIII (SMP Negeri 3 Cibungbulang — VIII.pdf)
const GRADE_VIII_ITEMS: readonly SkkpdTopicSeed[] = [
  t("VIII", 1, "Kematangan Intelektual", "Memadukan keragaman alternatif pengambilan keputusan dan pengentasan masalah menggunakan konsep-konsep ilmu pengetahuan dan perilaku belajar", "belajar", "Organisasi bagi pelajar", "Saya perlu belajar cara membagi waktu antara kegiatan organisasi/ekskul dan kewajiban belajar.", "Diskusi & Studi Kasus", "Slide PPT, LKPD Jadwal"),
  t("VIII", 2, "Kematangan Intelektual", "Memadukan keragaman alternatif pengambilan keputusan dan pengentasan masalah menggunakan konsep-konsep ilmu pengetahuan dan perilaku belajar", "pribadi", "Mengenal sifat temperamen", "Saya terkadang kesulitan mengelola reaksi temperamen diri sendiri saat berbeda pendapat.", "Refleksi & Kuis", "Lembar Kenal Diri, PPT"),
  t("VIII", 3, "Kesadaran Gender", "Menghargai fungsi dan peran sebagai laki-laki atau perempuan dalam kehidupan sehari-hari sesuai dengan budaya dan nilai-nilai yang berlaku", "karir", "Kesadaran gender di sekolah", "Saya perlu memahami bahwa laki-laki dan perempuan memiliki hak dan kesempatan yang setara dalam belajar dan berkarya.", "Diskusi Kelompok", "Video Setara, Slide PPT"),
  t("VIII", 4, "Kesadaran Gender", "Menghargai fungsi dan peran sebagai laki-laki atau perempuan dalam kehidupan sehari-hari sesuai dengan budaya dan nilai-nilai yang berlaku", "pribadi", "Menjadi remaja yang bertanggung jawab", "Saya terkadang masih mengandalkan orang lain untuk menyelesaikan tanggung jawab pribadi saya.", "Curah Pendapat & Komitmen", "LKPD Rencana Aksi"),
  t("VIII", 5, "Kesadaran Gender", "Menghargai fungsi dan peran sebagai laki-laki atau perempuan dalam kehidupan sehari-hari sesuai dengan budaya dan nilai-nilai yang berlaku", "belajar", "Pubertas", "Saya masih merasa bingung menyikapi perubahan fisik dan suasana hati pada masa pubertas.", "Edukasi & Tanya Jawab", "Infografis Pubertas, PPT"),
  t("VIII", 6, "Landasan Hidup Religius", "Menghargai berbagai bentuk tata cara ibadah yang dijalankan olehnya maupun orang lain", "sosial", "Menghindari sifat munafik", "Saya ingin belajar menjaga konsistensi antara ucapan dan tindakan agar dipercaya teman.", "Studi Kasus", "Lembar Kasus, Video"),
  t("VIII", 7, "Landasan Hidup Religius", "Menghargai berbagai bentuk tata cara ibadah yang dijalankan olehnya maupun orang lain", "belajar", "Bersyukur", "Saya terkadang lupa mensyukuri kemajuan kecil dalam belajar dan terlalu membandingkan diri dengan teman.", "Refleksi Terbimbing", "Jurnal Syukur"),
  t("VIII", 8, "Landasan Hidup Religius", "Menghargai berbagai bentuk tata cara ibadah yang dijalankan olehnya maupun orang lain", "karir", "Dampak menyontek", "Saya perlu memahami dampak buruk menyontek terhadap kepercayaan diri dan masa depan saya.", "Diskusi & Refleksi", "Poster Kejujuran, Video"),
  t("VIII", 9, "Landasan Perilaku Etis", "Meyakini pentingnya norma dan etika perilaku sosial bagi remaja pada kehidupan bermasyarakat", "sosial", "Etika berkomunikasi", "Saya terkadang kurang tepat dalam menyampaikan pendapat atau pesan kepada guru, orang tua, maupun teman.", "Role Play Komunikasi", "Kartu Skenario, PPT"),
  t("VIII", 10, "Landasan Perilaku Etis", "Meyakini pentingnya norma dan etika perilaku sosial bagi remaja pada kehidupan bermasyarakat", "belajar", "Membela diri dari bullying", "Saya belum tahu cara bersikap tegas (asertif) untuk melindungi diri dan teman dari perundungan (bullying).", "Sosiodrama / Role Play", "Skenario Anti-Bullying"),
  t("VIII", 11, "Kematangan Emosi", "Mengelola ekspresi perasaan diri sendiri secara tepat atas dasar pertimbangan kontekstual", "pribadi", "Mengenal sikap defensif", "Saya cenderung menyalahkan keadaan atau menolak saran saat melakukan kesalahan.", "Diskusi & Refleksi", "Slide PPT, LKPD"),
  t("VIII", 12, "Kematangan Emosi", "Mengelola ekspresi perasaan diri sendiri secara tepat atas dasar pertimbangan kontekstual", "sosial", "Bijak bermedia sosial", "Saya terkadang terbawa emosi atau berlebihan menggunakan media sosial dan gawai.", "Studi Kasus Digital", "Infografis Etika Digital"),
  t("VIII", 13, "Kesadaran Tanggungjawab", "Menyadari hak dan kewajiban serta tanggung jawab untuk menjalin persahabatan dan keharmonisan dalam kehidupan sehari-hari", "pribadi", "Avoidant personality disorder", "Saya sering menghindar dari interaksi kelompok atau situasi baru karena takut dinilai buruk.", "Refleksi & Konseling Kelompok", "LKPD Percaya Diri"),
  t("VIII", 14, "Kesadaran Tanggungjawab", "Menyadari hak dan kewajiban serta tanggung jawab untuk menjalin persahabatan dan keharmonisan dalam kehidupan sehari-hari", "sosial", "3 kata “ajaib”", "Saya ingin membiasakan ucapan maaf, tolong, dan terima kasih untuk menjaga keharmonisan kelas.", "Pembiasaan & Simulasi", "Kartu Tantangan Kebaikan"),
  t("VIII", 15, "Kesadaran Tanggungjawab", "Menyadari hak dan kewajiban serta tanggung jawab untuk menjalin persahabatan dan keharmonisan dalam kehidupan sehari-hari", "belajar", "Memiliki sikap tanggung jawab", "Saya masih sering menunda tugas kelompok atau kurang konsisten menyelesaikan pekerjaan sekolah.", "Diskusi & Kontrak Belajar", "LKPD Tanggung Jawab"),
  t("VIII", 16, "Kesadaran Tanggungjawab", "Menyadari hak dan kewajiban serta tanggung jawab untuk menjalin persahabatan dan keharmonisan dalam kehidupan sehari-hari", "karir", "Menjaga hubungan persahabatan", "Saya kesulitan menjaga hubungan persahabatan yang sehat ketika muncul kesalahpahaman.", "Studi Kasus", "Video Persahabatan, LKPD"),
  t("VIII", 17, "Kematangan Hubungan dengan Teman Sebaya", "Menghargai perbedaan norma yang dianut oleh lingkungan teman sebaya", "belajar", "Pacaran di sekolah, perlukah?", "Saya perlu memahami batasan pergaulan lawan jenis agar tidak mengganggu prestasi belajar.", "Diskusi Terbimbing", "Slide PPT, Studi Kasus"),
  t("VIII", 18, "Kematangan Hubungan dengan Teman Sebaya", "Menghargai perbedaan norma yang dianut oleh lingkungan teman sebaya", "sosial", "Toleransi dalam kehidupan sehari-hari", "Saya perlu melatih sikap toleransi terhadap perbedaan budaya, sifat, dan kebiasaan teman sebaya.", "Permainan Kerja Sama", "Kartu Refleksi, Video"),
  t("VIII", 19, "Kematangan Hubungan dengan Teman Sebaya", "Menghargai perbedaan norma yang dianut oleh lingkungan teman sebaya", "pribadi", "Jenis jenis kepribadian", "Saya ingin memahami kekuatan dan kelemahan tipe kepribadian saya dalam pertemanan.", "Kuis & Diskusi", "Infografis 4 Temperamen"),
  t("VIII", 20, "Pengembangan Pribadi", "Bersikap positif terhadap aktivitas keseharian untuk mengembangkan potensi dan hobi yang dimilikinya", "sosial", "Cara mengembangkan minat dan bakat", "Saya bingung memilih aktivitas positif atau komunitas untuk mengembangkan minat dan bakat saya.", "Curah Pendapat & Peta Aksi", "LKPD Pengembangan Bakat"),
  t("VIII", 21, "Pengembangan Pribadi", "Bersikap positif terhadap aktivitas keseharian untuk mengembangkan potensi dan hobi yang dimilikinya", "belajar", "Fungsi otak kanan dan otak kiri", "Saya belum tahu cara menyeimbangkan logika dan kreativitas agar belajar lebih menyenangkan.", "Latihan Mind Mapping", "Contoh Peta Pikiran, PPT"),
  t("VIII", 22, "Pengembangan Pribadi", "Bersikap positif terhadap aktivitas keseharian untuk mengembangkan potensi dan hobi yang dimilikinya", "karir", "Menyusun cita-cita", "Saya belum menyusun target dan langkah konkret untuk meraih cita-cita setelah lulus SMP.", "Goal Setting Workshop", "LKPD Peta Cita-Cita"),
  t("VIII", 23, "Perilaku Kewirausahaan/Kemandirian Perilaku Ekonomis", "Menyadari manfaat perilaku hemat, ulet, kompetitif, dan kolaboratif dengan karakteristik wirausaha", "pribadi", "Manfaat menabung sejak dini", "Saya masih kesulitan menyisihkan uang saku untuk menabung secara rutin.", "Simulasi Keuangan Sederhana", "Tabel Target Tabungan"),
  t("VIII", 24, "Perilaku Kewirausahaan/Kemandirian Perilaku Ekonomis", "Menyadari manfaat perilaku hemat, ulet, kompetitif, dan kolaboratif dengan karakteristik wirausaha", "sosial", "Kerja sama dan kolaborasi", "Saya terkadang lebih suka bekerja sendiri atau kesulitan membagi peran dalam tugas kelompok.", "Games Kolaborasi", "LKPD Evaluasi Tim"),
  t("VIII", 25, "Perilaku Kewirausahaan/Kemandirian Perilaku Ekonomis", "Menyadari manfaat perilaku hemat, ulet, kompetitif, dan kolaboratif dengan karakteristik wirausaha", "belajar", "Menumbuhkan jiwa wirausaha", "Saya ingin belajar berpikir kreatif dan melihat peluang usaha sederhana yang bermanfaat.", "Proyek Mini & Diskusi", "Video Pengusaha Muda"),
  t("VIII", 26, "Perilaku Kewirausahaan/Kemandirian Perilaku Ekonomis", "Menyadari manfaat perilaku hemat, ulet, kompetitif, dan kolaboratif dengan karakteristik wirausaha", "karir", "Menumbuhkan jiwa kompetitif", "Saya sering minder saat harus bersaing secara sehat dalam prestasi maupun lomba sekolah.", "Motivasi & Refleksi", "Kisah Inspiratif, PPT"),
  t("VIII", 27, "Wawasan Kesiapan Karir", "Meyakini alternatif pendidikan SLTA yang sesuai dengan kemampuan diri", "pribadi", "Menyusun rencana masa depan", "Saya perlu mulai menyusun rencana pendidikan dan pengembangan diri sejak kelas VIII.", "Goal Setting & Diskusi", "LKPD Rencana Kelas IX"),
  t("VIII", 28, "Wawasan Kesiapan Karir", "Meyakini alternatif pendidikan SLTA yang sesuai dengan kemampuan diri", "sosial", "Multiple intelligence", "Saya ingin tahu bidang kecerdasan dominan saya agar sesuai dengan ekstrakurikuler dan karir.", "Eksplorasi & Tes Ringkas", "Infografis Kecerdasan"),
  t("VIII", 29, "Wawasan Kesiapan Karir", "Meyakini alternatif pendidikan SLTA yang sesuai dengan kemampuan diri", "belajar", "Cara belajar efektif", "Saya masih kesulitan berkonsentrasi dan mencari metode belajar terbaik untuk pelajaran sulit.", "Workshop Strategi Belajar", "Slide PPT, Ceklis Belajar"),
  t("VIII", 30, "Wawasan Kesiapan Karir", "Meyakini alternatif pendidikan SLTA yang sesuai dengan kemampuan diri", "karir", "Mengenal diri sendiri", "Saya belum sepenuhnya yakin mengenai potensi, nilai diri, dan pilihan arah SLTA saya.", "Refleksi Mendalam", "LKPD Johari Window"),
];

// 30 Butir Resmi Kelas IX (SMP Negeri 3 Cibungbulang — IX.pdf)
const GRADE_IX_ITEMS: readonly SkkpdTopicSeed[] = [
  t("IX", 1, "Landasan Hidup Religius", "Memperbaiki kebiasaan perilaku yang kurang sesuai dengan keyakinannya", "pribadi", "Fungsi ibadah bagi kehidupan", "Saya merasa perlu memperkuat ketenangan batin dan kedisiplinan ibadah menjelang kelulusan.", "Refleksi & Diskusi", "Video Refleksi, LKPD"),
  t("IX", 2, "Landasan Hidup Religius", "Memperbaiki kebiasaan perilaku yang kurang sesuai dengan keyakinannya", "sosial", "Ucapan adalah cerminan diri", "Saya masih perlu berhati-hati menjaga ucapan baik langsung maupun lewat pesan singkat.", "Studi Kasus & Diskusi", "Poster Etika Lisan"),
  t("IX", 3, "Landasan Hidup Religius", "Memperbaiki kebiasaan perilaku yang kurang sesuai dengan keyakinannya", "belajar", "Bersyukur", "Saya terkadang cemas berlebihan terhadap hasil belajar dan lupa mensyukuri proses yang dijalani.", "Refleksi Terbimbing", "Jurnal Syukur"),
  t("IX", 4, "Landasan Perilaku Etis", "Menampilkan perilaku sosial yang sesuai norma dan etika perilaku sosial remaja pada kehidupan bermasyarakat", "pribadi", "Peran remaja di masyarakat", "Saya ingin memahami peran positif yang dapat saya lakukan sebagai remaja di lingkungan sekitar.", "Diskusi Kelompok", "Video Remaja Positif"),
  t("IX", 5, "Landasan Perilaku Etis", "Menampilkan perilaku sosial yang sesuai norma dan etika perilaku sosial remaja pada kehidupan bermasyarakat", "sosial", "Tertib berlalu lintas", "Saya perlu lebih memahami aturan keselamatan dan etika tertib berlalu lintas bagi pelajar.", "Edukasi & Studi Kasus", "Infografis Lalu Lintas"),
  t("IX", 6, "Kematangan Hubungan dengan Teman Sebaya", "Menyelaraskan norma-norma pergaulan dengan teman sebaya yang lebih beragam latar belakang", "belajar", "Pacaran di sekolah, perlukah?", "Saya perlu menjaga fokus belajar kelas IX agar tidak terganggu masalah pergaulan lawan jenis.", "Diskusi Terbimbing", "Slide PPT, Studi Kasus"),
  t("IX", 7, "Kematangan Hubungan dengan Teman Sebaya", "Menyelaraskan norma-norma pergaulan dengan teman sebaya yang lebih beragam latar belakang", "karir", "Overthinking", "Saya sering berpikir berlebihan (overthinking) dan cemas soal kelulusan serta masa depan.", "Latihan Relaksasi & CBT Dasar", "LKPD Kelola Pikiran"),
  t("IX", 8, "Kematangan Hubungan dengan Teman Sebaya", "Menyelaraskan norma-norma pergaulan dengan teman sebaya yang lebih beragam latar belakang", "pribadi", "Jenis jenis kepribadian", "Saya ingin mengenali kecocokan kepribadian saya dengan lingkungan sekolah lanjutan nanti.", "Kuis & Refleksi", "Infografis Kepribadian"),
  t("IX", 9, "Kematangan Emosi", "Mengembangkan ekspresi perasaan diri sendiri secara bebas dan terbuka tanpa menimbulkan konflik", "pribadi", "Mengenal sikap defensif", "Saya terkadang sulit mengakui kekurangan diri atau bersikap defensif saat ditegur.", "Diskusi & Refleksi", "Kartu Situasi, PPT"),
  t("IX", 10, "Kematangan Emosi", "Mengembangkan ekspresi perasaan diri sendiri secara bebas dan terbuka tanpa menimbulkan konflik", "sosial", "Curhat di sosmed?", "Saya terkadang meluapkan emosi pribadi di media sosial tanpa memikirkan jejak digital.", "Studi Kasus Jejak Digital", "Slide PPT, Video"),
  t("IX", 11, "Kematangan Emosi", "Mengembangkan ekspresi perasaan diri sendiri secara bebas dan terbuka tanpa menimbulkan konflik", "belajar", "Menjadi pribadi yang amanah", "Saya perlu melatih konsistensi menepati janji, jujur saat ujian, dan dapat dipercaya.", "Diskusi & Kontrak Integritas", "Lembar Komitmen"),
  t("IX", 12, "Kematangan Intelektual", "Mengembangkan alternatif pengambilan keputusan dan pengentasan masalah berdasarkan pengalaman pada saat menggunakan konsep-konsep ilmu pengetahuan dan perilaku belajar", "pribadi", "Procrastination", "Saya sering menunda-nunda mengerjakan tugas penting atau belajar untuk ujian (prokrastinasi).", "Teknik Pomodoro & Aksi", "LKPD Anti-Menunda"),
  t("IX", 13, "Kematangan Intelektual", "Mengembangkan alternatif pengambilan keputusan dan pengentasan masalah berdasarkan pengalaman pada saat menggunakan konsep-konsep ilmu pengetahuan dan perilaku belajar", "belajar", "Organisasi bagi pelajar", "Saya ingin tahu manfaat pengalaman organisasi untuk bekal memasuki jenjang SMA/SMK/MA.", "Sharing & Tanya Jawab", "Slide PPT, Testimoni"),
  t("IX", 14, "Kesadaran Tanggungjawab", "Saling menghormati, memahami, dan memiliki dalam berinteraksi dengan orang lain sesuai hak dan kewajiban atas dasar rasa kasih sayang", "pribadi", "Avoidant personality disorder", "Saya cenderung menarik diri dari pergaulan atau takut mencoba tantangan baru di depan umum.", "Refleksi & Penguatan Diri", "LKPD Langkah Kecil"),
  t("IX", 15, "Kesadaran Tanggungjawab", "Saling menghormati, memahami, dan memiliki dalam berinteraksi dengan orang lain sesuai hak dan kewajiban atas dasar rasa kasih sayang", "sosial", "3 kata “ajaib”", "Saya ingin memperkuat kebiasaan sopan santun (maaf, tolong, terima kasih) sebagai ciri lulusan berkarakter.", "Simulasi & Refleksi", "Poster Karakter"),
  t("IX", 16, "Kesadaran Tanggungjawab", "Saling menghormati, memahami, dan memiliki dalam berinteraksi dengan orang lain sesuai hak dan kewajiban atas dasar rasa kasih sayang", "belajar", "Memiliki sikap tanggung jawab", "Saya merasa perlu meningkatkan disiplin belajar mandiri demi target kelulusan kelas IX.", "Diskusi & Rencana Belajar", "LKPD Target Ujian"),
  t("IX", 17, "Kesadaran Tanggungjawab", "Saling menghormati, memahami, dan memiliki dalam berinteraksi dengan orang lain sesuai hak dan kewajiban atas dasar rasa kasih sayang", "karir", "Egois", "Saya terkadang sulit mengalah atau kurang peduli pada kepentingan tim saat bekerja sama.", "Role Play Empati", "Kartu Studi Kasus"),
  t("IX", 18, "Kesadaran Gender", "Menampilkan perilaku yang sesuai dengan fungsi dan peran sebagai laki-laki atau perempuan dalam kehidupan sehari-hari sesuai dengan budaya dan nilai-nilai yang berlaku", "pribadi", "Menjadi remaja yang bertanggung jawab", "Saya ingin lebih siap mengambil tanggung jawab atas keputusan pribadi menjelang masa SMA/SMK.", "Diskusi & Refleksi", "LKPD Komitmen Remaja"),
  t("IX", 19, "Kesadaran Gender", "Menampilkan perilaku yang sesuai dengan fungsi dan peran sebagai laki-laki atau perempuan dalam kehidupan sehari-hari sesuai dengan budaya dan nilai-nilai yang berlaku", "belajar", "Pubertas", "Saya ingin menjaga kesehatan fisik, mental, dan batas pergaulan sehat di masa remaja akhir SMP.", "Edukasi Kesehatan", "Slide PPT, Leaflet"),
  t("IX", 20, "Kesadaran Gender", "Menampilkan perilaku yang sesuai dengan fungsi dan peran sebagai laki-laki atau perempuan dalam kehidupan sehari-hari sesuai dengan budaya dan nilai-nilai yang berlaku", "karir", "Kesadaran gender di sekolah", "Saya perlu memahami peluang karir dan jurusan sekolah lanjutan tanpa batasan stereotip gender.", "Diskusi Karir Inklusif", "Infografis Profesi"),
  t("IX", 21, "Pengembangan Pribadi", "Melakukan aktivitas keseharian untuk mengembangkan potensi dan hobi yang dimilikinya", "sosial", "Cara mengembangkan minat dan bakat", "Saya ingin lebih fokus mengasah minat dan bakat unggulan saya sebelum memilih jurusan SLTA.", "Workshop Minat Bakat", "LKPD Portofolio Diri"),
  t("IX", 22, "Pengembangan Pribadi", "Melakukan aktivitas keseharian untuk mengembangkan potensi dan hobi yang dimilikinya", "belajar", "Fungsi otak kanan dan otak kiri", "Saya belum tahu cara mengoptimalkan daya ingat dan kreativitas saat persiapan ujian akhir.", "Praktik Belajar Visual", "Template Mind Map"),
  t("IX", 23, "Pengembangan Pribadi", "Melakukan aktivitas keseharian untuk mengembangkan potensi dan hobi yang dimilikinya", "karir", "Menyusun cita-cita", "Saya belum memiliki peta rencana yang jelas menuju sekolah lanjutan dan cita-cita saya.", "Career Mapping", "LKPD Peta Karir"),
  t("IX", 24, "Perilaku Kewirausahaan/Kemandirian Perilaku Ekonomis", "Menampilkan contoh perilaku hemat, ulet, kompetitif, dan kolaboratif dalam karakteristik jiwa kewirausahaan", "pribadi", "Manfaat menabung sejak dini", "Saya ingin belajar mengatur uang pribadi secara bijak sebagai persiapan biaya/kebutuhan sekolah lanjutan.", "Simulasi Anggaran", "LKPD Keuangan Remaja"),
  t("IX", 25, "Perilaku Kewirausahaan/Kemandirian Perilaku Ekonomis", "Menampilkan contoh perilaku hemat, ulet, kompetitif, dan kolaboratif dalam karakteristik jiwa kewirausahaan", "sosial", "Persahabatan yang sehat", "Saya perlu menjaga lingkungan pertemanan yang saling mendukung menuju masa depan positif.", "Diskusi Kelompok", "Video Inspiratif"),
  t("IX", 26, "Perilaku Kewirausahaan/Kemandirian Perilaku Ekonomis", "Menampilkan contoh perilaku hemat, ulet, kompetitif, dan kolaboratif dalam karakteristik jiwa kewirausahaan", "belajar", "Menumbuhkan jiwa wirausaha", "Saya tertarik mengenal dasar kewirausahaan sebagai alternatif keterampilan masa depan.", "Studi Kasus & Diskusi", "Profil Wirausaha Muda"),
  t("IX", 27, "Perilaku Kewirausahaan/Kemandirian Perilaku Ekonomis", "Menampilkan contoh perilaku hemat, ulet, kompetitif, dan kolaboratif dalam karakteristik jiwa kewirausahaan", "karir", "Pesimis", "Saya sering merasa pesimis atau takut gagal menghadapi seleksi masuk SMA/SMK/MA.", "Penguatan Growth Mindset", "LKPD Afirmasi Positif"),
  t("IX", 28, "Wawasan Kesiapan Karir", "Menentukan pilihan pendidikan SLTA dan pekerjaan yang sesuai dengan kemampuan diri", "sosial", "Multiple intelligence", "Saya ingin memanfaatkan hasil kecerdasan majemuk untuk memilih jalur SLTA yang tepat.", "Diskusi & Analisis Diri", "Profil MI, Slide PPT"),
  t("IX", 29, "Wawasan Kesiapan Karir", "Menentukan pilihan pendidikan SLTA dan pekerjaan yang sesuai dengan kemampuan diri", "belajar", "Cara belajar efektif", "Saya membutuhkan strategi belajar efektif menghadapi evaluasi akhir dan ujian sekolah.", "Workshop Strategi Ujian", "Ceklis Persiapan Ujian"),
  t("IX", 30, "Wawasan Kesiapan Karir", "Menentukan pilihan pendidikan SLTA dan pekerjaan yang sesuai dengan kemampuan diri", "karir", "Stop “plin plan”", "Saya masih bingung dan ragu memutuskan pilihan akhir antara SMA, SMK, atau MA beserta jurusannya.", "Klinik Peminatan & Matriks Keputusan", "LKPD Pilihan SLTA"),
];

export const SKKPD_ITEMS_BY_GRADE: Record<TargetGrade, readonly SkkpdTopicSeed[]> = {
  VII: GRADE_VII_ITEMS,
  VIII: GRADE_VIII_ITEMS,
  IX: GRADE_IX_ITEMS,
};

export interface ModuleTeachingPackage {
  ringkasanMateri: string;
  tahapAwal: string;
  tahapInti: string;
  tahapPenutup: string;
  lkpdQuestions: string[];
  evaluasiProses: string;
  evaluasiHasil: string;
}

const DOMAIN_PRACTICAL_GUIDE: Record<BkDomain, string> = {
  pribadi:
    "Fokus pada pengenalan diri, regulasi emosi, kepercayaan diri, serta pembentukan kebiasaan positif yang mendukung kesehatan mental peserta didik SMP.",
  sosial:
    "Fokus pada empati, etika komunikasi, kerja sama yang sehat, menghargai keberagaman, dan pencegahan perundungan di lingkungan sekolah maupun digital.",
  belajar:
    "Fokus pada disiplin belajar mandiri, strategi memahami pelajaran, manajemen waktu, serta kesiapan mental menghadapi tugas dan evaluasi.",
  karir:
    "Fokus pada eksplorasi bakat-minat, pengambilan keputusan terarah, serta pengenalan jalur pendidikan lanjutan (SMA/SMK/MA) dan cita-cita.",
};

const CORE_METHOD_BY_APPROACH: Record<RplApproach, (topic: string, domain: BkDomain) => string> = {
  POPBK: (topic, domain) =>
    `1. Pengenalan: Guru BK memaparkan konsep inti "${topic}" melalui media visual dan tanya jawab pemantik (${DOMAIN_PRACTICAL_GUIDE[domain]})\n2. Akomodasi: Peserta didik berdiskusi kelompok membahas contoh kasus nyata di SMP dan merefleksikan sikap yang perlu dibangun.\n3. Tindakan: Peserta didik mengisi LKPD dan menyusun 1 komitmen aksi nyata selama 1 minggu ke depan.`,
  DL: (topic, domain) =>
    `1. Berkesadaran (Mindful): Latihan fokus singkat dan refleksi pengalaman pribadi terkait "${topic}".\n2. Bermakna (Meaningful): Analisis studi kasus kontekstual di lingkungan sekolah (${DOMAIN_PRACTICAL_GUIDE[domain]})\n3. Menggembirakan (Joyful): Presentasi kreatif/role play ringan dan apresiasi komitmen bersama.`,
  KBC: (topic, domain) =>
    `1. Cinta Diri & Ilmu: Membangun ruang kelas yang aman dan menghargai martabat tiap siswa saat membahas "${topic}".\n2. Cinta Sesama: Aktivitas empati berpasangan untuk saling mendengarkan tanpa menghakimi (${DOMAIN_PRACTICAL_GUIDE[domain]})\n3. Komitmen Kasih & Respek: Menuliskan kesepakatan kecil kelas untuk saling mendukung satu sama lain.`,
};

export function buildModuleTeachingPackage(
  topic: {
    materiLayanan: string;
    aspekPerkembangan: string;
    alurCapaian: string;
    tataranInternalisasi: string;
    domain: BkDomain;
    targetGrade?: TargetGrade | string;
    gradeLevel?: TargetGrade | string;
  },
  approach: RplApproach = "POPBK"
): ModuleTeachingPackage {
  const gradeLabel = topic.targetGrade || topic.gradeLevel || "VII";
  const ringkasanMateri = [
    `A. Pengenalan (Konsep Inti): Membahas materi "${topic.materiLayanan}" pada aspek ${topic.aspekPerkembangan || "Pengembangan Diri"} (Fase D Kelas ${gradeLabel}). Capaian layanan: ${topic.alurCapaian || "Peserta didik mampu memahami dan menerapkan perilaku positif."}`,
    `B. Akomodasi (Sikap Positif): ${topic.tataranInternalisasi || DOMAIN_PRACTICAL_GUIDE[topic.domain]} Peserta didik diajak menyadari manfaat langsung topik ini bagi kehidupan sehari-hari.`,
    `C. Tindakan (Langkah Praktis): ${DOMAIN_PRACTICAL_GUIDE[topic.domain]} Peserta didik mempraktikkan minimal 1 langkah sederhana mulai hari ini di sekolah maupun di rumah.`,
  ].join("\n\n");

  return {
    ringkasanMateri,
    tahapAwal: `Guru BK membuka layanan kelas ${gradeLabel} dengan salam, doa, presensi, ice breaking singkat 3 menit, serta menyampaikan tujuan layanan "${topic.materiLayanan}".`,
    tahapInti: CORE_METHOD_BY_APPROACH[approach](topic.materiLayanan, topic.domain),
    tahapPenutup: `Guru BK mengajak peserta didik menyimpulkan poin utama, mengisi LKPD refleksi singkat, memberikan penguatan positif, dan menutup dengan salam.`,
    lkpdQuestions: [
      `1. Setelah mengikuti layanan "${topic.materiLayanan}", hal baru apa yang paling kamu pahami?`,
      `2. Pernahkah kamu mengalami situasi terkait "${topic.materiLayanan}" di sekolah/rumah? Ceritakan singkat!`,
      `3. Satu kebiasaan baik apa yang akan mulai kamu lakukan minggu ini?`,
      `4. Siapa yang bisa mendukungmu menjalankan kebiasaan tersebut (teman/orang tua/Guru BK)?`,
    ],
    evaluasiProses:
      "Observasi keaktifan, antusiasme, keterbukaan berdiskusi, dan ketepatan waktu penyelesaian LKPD peserta didik selama layanan.",
    evaluasiHasil:
      "Refleksi tertulis siswa mengenai pemahaman materi, sikap positif, serta komitmen rencana aksi pasca layanan (U/S/T).",
  };
}

export const DEFAULT_PROGRAM_NARRATIVES = {
  kataPengantar:
    "Puji syukur kami panjatkan ke hadirat Tuhan Yang Maha Esa sehingga Program Pelaksanaan Layanan Bimbingan dan Konseling SMP Negeri 3 Cibungbulang ini dapat disusun secara sistematis berpedoman pada Permendikbud Nomor 111 Tahun 2014 dan Panduan Operasional Penyelenggaraan (POP) BK SMP. Penyusunan program diawali dengan asesmen kebutuhan berbasis 10 Tugas Perkembangan (SKKPD Fase D) pada empat bidang layanan (Pribadi, Sosial, Belajar, dan Karir) agar setiap layanan dasar, peminatan, responsif, dan dukungan sistem benar-benar tepat sasaran.",
  rasional:
    "Paradigma Bimbingan dan Konseling masa kini berorientasi pada pengenalan potensi, pemenuhan tugas perkembangan, serta pencegahan terjadinya masalah (preventif dan developmental). Peserta didik SMP merupakan generasi Z dan Alpha yang tumbuh akrab dengan teknologi digital, menyukai kolaborasi sosial, dan memerlukan pendampingan karakter agar bijak memanfaatkan teknologi.\n\nBerdasarkan Permendiknas No. 27 Tahun 2008, Guru BK/Konselor merancang, melaksanakan, dan memanfaatkan hasil asesmen kebutuhan peserta didik untuk menyusun program tahunan, rencana operasional (action plan), RPL bimbingan klasikal/kelompok, konseling individual/kelompok, evaluasi proses & hasil, serta tindak lanjut yang profesional bersama seluruh pemangku kepentingan sekolah.",
  dasarHukum: [
    "1. Undang-Undang Republik Indonesia Nomor 20 Tahun 2003 tentang Sistem Pendidikan Nasional (Bab I Pasal 1 angka 6 tentang kedudukan Konselor sebagai pendidik).",
    "2. Peraturan Menteri Pendidikan Nasional Nomor 27 Tahun 2008 tentang Standar Kualifikasi Akademik dan Kompetensi Konselor.",
    "3. Peraturan Bersama Mendiknas dan Kepala BKN Nomor 03/V/PB/2010 dan Nomor 14 Tahun 2010 tentang Petunjuk Pelaksanaan Jabatan Fungsional Guru dan Angka Kreditnya (rasio minimal 150 peserta didik/konseli).",
    "4. Peraturan Menteri Pendidikan dan Kebudayaan Nomor 111 Tahun 2014 tentang Bimbingan dan Konseling pada Pendidikan Dasar dan Menengah (4 komponen & 4 bidang layanan).",
    "5. Peraturan Menteri Pendidikan, Kebudayaan, Riset, dan Teknologi Nomor 25 Tahun 2024 tentang perubahan atas Permendikbud Nomor 15 Tahun 2018 tentang Pemenuhan Beban Kerja Guru, Kepala Sekolah, dan Pengawas Sekolah.",
    "6. Panduan Operasional Penyelenggaraan (POP) Bimbingan dan Konseling SMP, Kemendikbudristek Dirjen GTK.",
    "7. Model Layanan Bimbingan dan Konseling Sekolah Menengah Pertama (SMP) Fase D (10 Aspek Perkembangan).",
  ].join("\n"),
  evaluasiPelaporanTindakLanjut:
    "1. Evaluasi Proses: Dilaksanakan selama layanan berlangsung untuk memantau keterlaksanaan rencana, keaktifan peserta didik, dan efektivitas media.\n2. Evaluasi Hasil: Mengukur perubahan pemahaman diri, sikap positif, serta rencana tindakan peserta didik pasca layanan melalui angket kepuasan dan LKPD refleksi.\n3. Pelaporan: Disusun secara berkala (bulanan dan semesteran) dalam bentuk Jurnal Layanan, Rekap Kebutuhan, dan Rapor BK / Buku Pribadi Siswa.\n4. Tindak Lanjut: Hasil evaluasi digunakan untuk menyempurnakan program semester berikutnya serta menentukan siswa yang membutuhkan layanan responsif lanjutan.",
};

export interface BudgetItemRow {
  id: string;
  name: string;
  spec: string;
  qty: number;
  unitPrice: number;
}

export const DEFAULT_BUDGET_ITEMS: readonly BudgetItemRow[] = [
  {
    id: "bud-1",
    name: "Kertas HVS A4/F4 & ATK Layanan BK",
    spec: "Kebutuhan cetak angket, RPL, surat & rapor BK",
    qty: 4,
    unitPrice: 65000,
  },
  {
    id: "bud-2",
    name: "Media Bimbingan & Poster Edukasi",
    spec: "Poster anti-bullying, etika digital & pohon karir",
    qty: 1,
    unitPrice: 250000,
  },
];
