import type { PlacementCategory, PlacementDifficulty, PlacementOption, PlacementOptionKey } from "@/contracts";

export interface PlacementQuestionSeed {
  id: string;
  questionNumber: number;
  category: PlacementCategory;
  passageText: string;
  questionText: string;
  options: PlacementOption[];
  correctOption: PlacementOptionKey;
  difficulty: PlacementDifficulty;
}

function opts(a: string, b: string, c: string, d: string): PlacementOption[] {
  return [
    { key: "A", text: a },
    { key: "B", text: b },
    { key: "C", text: c },
    { key: "D", text: d },
  ];
}

// 24 Soal Diagnostik Siswa Baru SMP (8 Literasi Baca, 8 Numerik, 8 Soal Cerita)
// Seluruh kunci jawaban telah diverifikasi secara matematis & kebahasaan.
export const STARTER_PLACEMENT_QUESTIONS: readonly PlacementQuestionSeed[] = [
  // ======================== 1. LITERASI MEMBACA (1–8) ========================
  {
    id: "77777777-7777-4777-8777-777777770001",
    questionNumber: 1,
    category: "literasi_baca",
    passageText:
      "Perpustakaan SMP Negeri 3 Cibungbulang kini menerapkan program 'Lima Belas Menit Membaca' sebelum pelajaran pertama dimulai. Melalui kebiasaan ini, siswa diharapkan semakin lancar memahami bacaan dan memperkaya kosakata setiap hari.",
    questionText: "Apa gagasan utama paragraf tersebut?",
    options: opts(
      "Siswa diwajibkan membeli buku baru setiap bulan",
      "Program membaca 15 menit diterapkan untuk meningkatkan literasi siswa",
      "Perpustakaan hanya dibuka pada jam istirahat kedua",
      "Siswa tidak diperbolehkan meminjam buku fiksi"
    ),
    correctOption: "B",
    difficulty: "mudah",
  },
  {
    id: "77777777-7777-4777-8777-777777770002",
    questionNumber: 2,
    category: "literasi_baca",
    passageText:
      "Hujan turun cukup deras sejak pagi. Raka tetap berangkat lebih awal menggunakan jas hujan agar tidak terlambat mengikuti upacara bendera di lapangan sekolah.",
    questionText: "Mengapa Raka berangkat lebih awal meskipun turun hujan?",
    options: opts(
      "Karena ingin bermain hujan di lapangan",
      "Karena lupa membawa payung cadangan",
      "Agar tidak terlambat mengikuti upacara bendera",
      "Karena sekolah diliburkan lebih cepat"
    ),
    correctOption: "C",
    difficulty: "mudah",
  },
  {
    id: "77777777-7777-4777-8777-777777770003",
    questionNumber: 3,
    category: "literasi_baca",
    passageText:
      "Siti selalu menyimak penjelasan guru dengan saksama dan mencatat poin penting di buku tulisnya. Oleh karena itu, ia jarang kesulitan saat mengulang pelajaran di rumah.",
    questionText: "Arti kata 'saksama' dalam kalimat tersebut paling dekat dengan...",
    options: opts("Terburu-buru", "Teliti dan sungguh-sungguh", "Sambil bercanda", "Dengan ragu-ragu"),
    correctOption: "B",
    difficulty: "mudah",
  },
  {
    id: "77777777-7777-4777-8777-777777770004",
    questionNumber: 4,
    category: "literasi_baca",
    passageText:
      "Membuang sampah pada tempatnya dan memilah sampah organik serta anorganik adalah langkah sederhana menjaga lingkungan sekolah. Selain tampak bersih, halaman sekolah yang terawat juga mencegah timbulnya sarang nyamuk.",
    questionText: "Simpulan yang paling tepat dari teks tersebut adalah...",
    options: opts(
      "Sampah organik tidak bisa diolah kembali",
      "Kebersihan sekolah hanya menjadi tugas petugas kebersihan",
      "Disiplin membuang dan memilah sampah bermanfaat bagi kebersihan serta kesehatan",
      "Nyamuk hanya muncul pada musim kemarau"
    ),
    correctOption: "C",
    difficulty: "sedang",
  },
  {
    id: "77777777-7777-4777-8777-777777770005",
    questionNumber: 5,
    category: "literasi_baca",
    passageText:
      "Saat melihat Dimas kebingungan mencari ruang kelas barunya, Nadia langsung berhenti dan mengantar Dimas sampai ke depan pintu Kelas 7B sambil tersenyum ramah.",
    questionText: "Sikap yang ditunjukkan Nadia pada cerita tersebut adalah...",
    options: opts("Peduli dan suka membantu", "Acuh tak acuh", "Sombong", "Mudah tersinggung"),
    correctOption: "A",
    difficulty: "mudah",
  },
  {
    id: "77777777-7777-4777-8777-777777770006",
    questionNumber: 6,
    category: "literasi_baca",
    passageText:
      "(1) Sekolah kami memiliki 22 ruang kelas untuk jenjang VII hingga IX. (2) Menurut saya, halaman sekolah terlihat paling sejuk saat pagi hari. (3) Setiap kelas memiliki jadwal piket harian.",
    questionText: "Kalimat mana yang merupakan OPINI (pendapat pribadi)?",
    options: opts("Kalimat (1)", "Kalimat (2)", "Kalimat (3)", "Kalimat (1) dan (3)"),
    correctOption: "B",
    difficulty: "sedang",
  },
  {
    id: "77777777-7777-4777-8777-777777770007",
    questionNumber: 7,
    category: "literasi_baca",
    passageText:
      "PENGUMUMAN: Seluruh peserta didik baru wajib membawa botol minum pribadi (tumbler), alat tulis, dan memakai seragam rapi saat kegiatan MPLS dimulai pukul 07.00 WIB di halaman utama.",
    questionText: "Berdasarkan pengumuman tersebut, barang apa yang TIDAK disebutkan wajib dibawa?",
    options: opts("Botol minum pribadi", "Alat tulis", "Laptop pribadi", "Seragam rapi"),
    correctOption: "C",
    difficulty: "mudah",
  },
  {
    id: "77777777-7777-4777-8777-777777770008",
    questionNumber: 8,
    category: "literasi_baca",
    passageText:
      "Budi awalnya kesulitan bermain gitar. Namun, ia berlatih selama 20 menit setiap sore tanpa menyerah. Setelah tiga bulan, Budi berhasil tampil mengiringi lagu di acara perpisahan SD.",
    questionText: "Pesan moral utama dari paragraf tersebut adalah...",
    options: opts(
      "Bakat hanya dimiliki segelintir orang",
      "Ketekunan dan latihan rutin membuahkan hasil yang baik",
      "Bermain gitar lebih penting daripada belajar",
      "Keberhasilan selalu datang secara instan"
    ),
    correctOption: "B",
    difficulty: "sedang",
  },

  // ======================== 2. NUMERIK DASAR (9–16) ========================
  {
    id: "77777777-7777-4777-8777-777777770009",
    questionNumber: 9,
    category: "numerik",
    passageText: "",
    questionText: "Hasil dari 125 + 48 × 2 - 21 adalah...",
    options: opts("200", "221", "325", "190"),
    correctOption: "A", // 125 + 96 - 21 = 200
    difficulty: "mudah",
  },
  {
    id: "77777777-7777-4777-8777-777777770010",
    questionNumber: 10,
    category: "numerik",
    passageText: "",
    questionText: "Bentuk sederhana dari hasil penjumlahan pecahan 1/2 + 1/4 adalah...",
    options: opts("2/6", "3/4", "1/8", "2/4"),
    correctOption: "B",
    difficulty: "mudah",
  },
  {
    id: "77777777-7777-4777-8777-777777770011",
    questionNumber: 11,
    category: "numerik",
    passageText: "",
    questionText: "Nilai dari 20% × 150 adalah...",
    options: opts("20", "25", "30", "45"),
    correctOption: "C", // 0.2 * 150 = 30
    difficulty: "mudah",
  },
  {
    id: "77777777-7777-4777-8777-777777770012",
    questionNumber: 12,
    category: "numerik",
    passageText: "",
    questionText: "Lanjutkan pola bilangan berikut: 3, 6, 12, 24, ...",
    options: opts("30", "36", "42", "48"),
    correctOption: "D", // dikali 2
    difficulty: "mudah",
  },
  {
    id: "77777777-7777-4777-8777-777777770013",
    questionNumber: 13,
    category: "numerik",
    passageText: "",
    questionText: "Sebuah persegi panjang memiliki panjang 12 cm dan lebar 7 cm. Berapa luasnya?",
    options: opts("19 cm²", "38 cm²", "84 cm²", "96 cm²"),
    correctOption: "C", // 12 * 7 = 84
    difficulty: "mudah",
  },
  {
    id: "77777777-7777-4777-8777-777777770014",
    questionNumber: 14,
    category: "numerik",
    passageText: "",
    questionText: "Berapa KPK (Kelipatan Persekutuan Terkecil) dari 4 dan 6?",
    options: opts("8", "10", "12", "24"),
    correctOption: "C",
    difficulty: "sedang",
  },
  {
    id: "77777777-7777-4777-8777-777777770015",
    questionNumber: 15,
    category: "numerik",
    passageText: "",
    questionText: "Hasil dari 2 jam 35 menit ditambah 55 menit adalah...",
    options: opts("3 jam 10 menit", "3 jam 20 menit", "3 jam 30 menit", "3 jam 40 menit"),
    correctOption: "C", // 2j 90m = 3j 30m
    difficulty: "sedang",
  },
  {
    id: "77777777-7777-4777-8777-777777770016",
    questionNumber: 16,
    category: "numerik",
    passageText: "",
    questionText: "Jika perbandingan kelereng Ali dan Beni adalah 2 : 3 dan jumlah seluruhnya 25 butir, maka jumlah kelereng Beni adalah...",
    options: opts("10 butir", "12 butir", "15 butir", "18 butir"),
    correctOption: "C", // 3/5 * 25 = 15
    difficulty: "sedang",
  },

  // ======================== 3. SOAL CERITA & DATA (17–24) ========================
  {
    id: "77777777-7777-4777-8777-777777770017",
    questionNumber: 17,
    category: "soal_cerita",
    passageText:
      "Dina membeli 3 buku tulis seharga Rp4.000 per buku dan 2 pulpen seharga Rp3.000 per buah di koperasi sekolah. Ia membayar dengan uang Rp20.000.",
    questionText: "Berapa uang kembalian yang diterima Dina?",
    options: opts("Rp1.000", "Rp2.000", "Rp3.000", "Rp4.000"),
    correctOption: "B", // 12000 + 6000 = 18000; 20000 - 18000 = 2000
    difficulty: "mudah",
  },
  {
    id: "77777777-7777-4777-8777-777777770018",
    questionNumber: 18,
    category: "soal_cerita",
    passageText:
      "Jarak rumah Arif ke SMPN 3 Cibungbulang adalah 3 km. Jika Arif berjalan atau bersepeda santai dengan kecepatan rata-rata 6 km/jam...",
    questionText: "Berapa menit waktu yang dibutuhkan Arif untuk tiba di sekolah?",
    options: opts("15 menit", "20 menit", "30 menit", "45 menit"),
    correctOption: "C", // 3/6 jam = 0.5 jam = 30 menit
    difficulty: "sedang",
  },
  {
    id: "77777777-7777-4777-8777-777777770019",
    questionNumber: 19,
    category: "soal_cerita",
    passageText:
      "Guru membagi 36 siswa kelas VII menjadi beberapa kelompok diskusi yang sama banyak. Setiap kelompok berisi 4 siswa.",
    questionText: "Berapa jumlah kelompok yang terbentuk?",
    options: opts("6 kelompok", "8 kelompok", "9 kelompok", "12 kelompok"),
    correctOption: "C", // 36 / 4 = 9
    difficulty: "mudah",
  },
  {
    id: "77777777-7777-4777-8777-777777770020",
    questionNumber: 20,
    category: "soal_cerita",
    passageText:
      "Tabel Peminjaman Buku Perpustakaan:\n• Senin: 18 buku\n• Selasa: 24 buku\n• Rabu: 20 buku\n• Kamis: 30 buku",
    questionText: "Berapa total buku yang dipinjam selama 4 hari tersebut?",
    options: opts("82 buku", "88 buku", "92 buku", "96 buku"),
    correctOption: "C", // 18 + 24 + 20 + 30 = 92
    difficulty: "mudah",
  },
  {
    id: "77777777-7777-4777-8777-777777770021",
    questionNumber: 21,
    category: "soal_cerita",
    passageText:
      "Rina mendapat nilai ulangan Matematika berturut-turut: 70, 80, 90, dan 80.",
    questionText: "Berapa rata-rata nilai ulangan Rina?",
    options: opts("75", "80", "82", "85"),
    correctOption: "B", // (70+80+90+80)/4 = 320/4 = 80
    difficulty: "mudah",
  },
  {
    id: "77777777-7777-4777-8777-777777770022",
    questionNumber: 22,
    category: "soal_cerita",
    passageText:
      "Harga sebuah tas sekolah adalah Rp100.000. Menjelang tahun ajaran baru, toko memberikan diskon sebesar 15%.",
    questionText: "Berapa harga tas yang harus dibayar setelah diskon?",
    options: opts("Rp75.000", "Rp80.000", "Rp85.000", "Rp90.000"),
    correctOption: "C", // 100000 - 15000 = 85000
    difficulty: "sedang",
  },
  {
    id: "77777777-7777-4777-8777-777777770023",
    questionNumber: 23,
    category: "soal_cerita",
    passageText:
      "Lina menabung Rp5.000 setiap hari Senin sampai Jumat (5 hari sekolah per minggu).",
    questionText: "Berapa jumlah tabungan Lina setelah 4 minggu?",
    options: opts("Rp60.000", "Rp80.000", "Rp100.000", "Rp120.000"),
    correctOption: "C", // 5000 * 5 * 4 = 100000
    difficulty: "mudah",
  },
  {
    id: "77777777-7777-4777-8777-777777770024",
    questionNumber: 24,
    category: "soal_cerita",
    passageText:
      "Dalam antrean masuk kelas: Sinta berdiri tepat di depan Edo. Edo berdiri di depan Farah. Sementara Gilang berdiri paling depan.",
    questionText: "Siapa yang berada di urutan KEDUA dari depan?",
    options: opts("Gilang", "Sinta", "Edo", "Farah"),
    correctOption: "B", // Gilang -> Sinta -> Edo -> Farah
    difficulty: "sedang",
  },
];
