import type {
  SupportAssessmentResult,
  SupportInstrumentType,
  SupportQuestionItem,
} from "@/contracts";

// Bank soal dan mesin skoring 4 Instrumen Pendukung khusus peserta didik SMP (Kelas VII-IX)

export const RIASEC_SMP_ITEMS: readonly SupportQuestionItem[] = [
  { itemNumber: 1, dimension: "R", statementText: "Saya suka merakit alat, memperbaiki barang elektronik, atau berkegiatan praktik bengkel." },
  { itemNumber: 2, dimension: "R", statementText: "Saya lebih senang belajar sambil praktik langsung di alam terbuka atau olahraga." },
  { itemNumber: 3, dimension: "I", statementText: "Saya senang memecahkan teka-teki logika, eksperimen IPA, atau soal matematika menantang." },
  { itemNumber: 4, dimension: "I", statementText: "Saya suka mencari tahu cara kerja teknologi, komputer, atau fenomena sains." },
  { itemNumber: 5, dimension: "A", statementText: "Saya gemar menggambar, membuat desain poster, bermain musik, atau menulis cerita kreatif." },
  { itemNumber: 6, dimension: "A", statementText: "Saya suka mengekspresikan ide secara bebas melalui karya seni, foto, atau video pendek." },
  { itemNumber: 7, dimension: "S", statementText: "Saya senang membantu teman yang kesulitan belajar atau aktif di kegiatan PMR dan bakti sosial." },
  { itemNumber: 8, dimension: "S", statementText: "Saya merasa bersemangat ketika berdiskusi, mengajar teman, atau bekerja dalam tim." },
  { itemNumber: 9, dimension: "E", statementText: "Saya suka memimpin kelompok, menjadi pengurus OSIS/kelas, atau mengatur sebuah acara sekolah." },
  { itemNumber: 10, dimension: "E", statementText: "Saya tertarik belajar berwirausaha kecil-kecilan atau mempresentasikan ide di depan kelas." },
  { itemNumber: 11, dimension: "C", statementText: "Saya suka mencatat pelajaran dengan rapi, mengelola data tabel, atau mengatur jadwal harian." },
  { itemNumber: 12, dimension: "C", statementText: "Saya nyaman bekerja dengan aturan jelas, ketelitian administrasi, atau bendahara kelas." },
];

export const VAK_SMP_ITEMS: readonly SupportQuestionItem[] = [
  { itemNumber: 1, dimension: "V", statementText: "Saya lebih cepat paham pelajaran jika guru memakai gambar, diagram, atau peta konsep berwarna." },
  { itemNumber: 2, dimension: "V", statementText: "Saya suka menandai catatan penting dengan stabilo atau menonton video animasi pembelajaran." },
  { itemNumber: 3, dimension: "V", statementText: "Saya mudah mengingat wajah seseorang dan tata letak tulisan di papan tulis." },
  { itemNumber: 4, dimension: "V", statementText: "Saat belajar di rumah, saya lebih fokus jika ruangan rapi dan saya membaca ringkasan visual." },
  { itemNumber: 5, dimension: "A", statementText: "Saya lebih mudah memahami materi dengan mendengarkan penjelasan lisan guru atau podcast." },
  { itemNumber: 6, dimension: "A", statementText: "Saya sering membaca materi dengan suara pelan atau berdiskusi tanya-jawab agar cepat hafal." },
  { itemNumber: 7, dimension: "A", statementText: "Saya mudah mengingat lagu, nada bicara, dan instruksi yang diucapkan langsung tanpa tulisan." },
  { itemNumber: 8, dimension: "A", statementText: "Belajar kelompok dengan saling menjelaskan materi terasa jauh lebih efektif bagi saya." },
  { itemNumber: 9, dimension: "K", statementText: "Saya paling paham materi IPA/Prakarya saat langsung mencoba praktik dan menyentuh alat peraga." },
  { itemNumber: 10, dimension: "K", statementText: "Saya sulit duduk diam terlalu lama dan lebih fokus belajar sambil bergerak atau mencatat ulang." },
  { itemNumber: 11, dimension: "K", statementText: "Saya menyukai kegiatan belajar berbasis proyek, simulasi peran, atau kunjungan lapangan." },
  { itemNumber: 12, dimension: "K", statementText: "Saat menghafal, saya sering menggerakkan tangan, berjalan ringan, atau membuat kartu belajar fisik." },
];

export const MI_SMP_ITEMS: readonly SupportQuestionItem[] = [
  { itemNumber: 1, dimension: "Linguistik", statementText: "Saya senang membaca buku, menulis cerita/puisi, atau berbicara lancar di depan teman." },
  { itemNumber: 2, dimension: "LogisMatematis", statementText: "Saya suka berhitung cepat, menganalisis pola angka, atau bermain catur dan logika." },
  { itemNumber: 3, dimension: "VisualSpasial", statementText: "Saya pandai membayangkan bentuk ruang, menggambar sketsa, atau membaca peta dengan mudah." },
  { itemNumber: 4, dimension: "Kinestetik", statementText: "Saya terampil dalam olahraga, tari, bela diri, atau kerajinan tangan yang butuh gerak tubuh." },
  { itemNumber: 5, dimension: "Musikal", statementText: "Saya peka terhadap irama, mudah menghafal melodi, atau gemar memainkan alat musik/paduan suara." },
  { itemNumber: 6, dimension: "Interpersonal", statementText: "Saya mudah bergaul, peka memahami perasaan teman, dan nyaman memimpin kegiatan kelompok." },
  { itemNumber: 7, dimension: "Intrapersonal", statementText: "Saya memahami kekuatan dan kelemahan diri sendiri serta suka membuat target pribadi." },
  { itemNumber: 8, dimension: "Naturalis", statementText: "Saya peduli pada tumbuhan, hewan, kebersihan lingkungan, atau kegiatan pecinta alam/Pramuka." },
];

export const PERSONALITY_SMP_ITEMS: readonly SupportQuestionItem[] = [
  { itemNumber: 1, dimension: "Sanguinis", statementText: "Saya mudah akrab dengan teman baru, ceria, dan suka suasana kelas yang ramai serta penuh canda." },
  { itemNumber: 2, dimension: "Sanguinis", statementText: "Saya antusias mencoba hal baru dan sering menjadi pencair suasana dalam kelompok." },
  { itemNumber: 3, dimension: "Koleris", statementText: "Saya tegas mengambil keputusan, menyukai tantangan target, dan berani memimpin tim." },
  { itemNumber: 4, dimension: "Koleris", statementText: "Saya ingin pekerjaan kelompok cepat selesai dengan hasil terbaik tanpa bertele-tele." },
  { itemNumber: 5, dimension: "Melankolis", statementText: "Saya teliti, perfeksionis dalam mengerjakan tugas, dan suka memikirkan detail sebelum bertindak." },
  { itemNumber: 6, dimension: "Melankolis", statementText: "Saya perasa terhadap kritik, namun sangat setia dan mendalam dalam berteman." },
  { itemNumber: 7, dimension: "Plegmatis", statementText: "Saya tenang, tidak suka konflik, dan sering menjadi penengah saat teman-teman berselisih." },
  { itemNumber: 8, dimension: "Plegmatis", statementText: "Saya sabar mendengarkan cerita teman dan nyaman mengikuti rutinitas belajar yang stabil." },
];

export function getSupportItemsByType(type: SupportInstrumentType): readonly SupportQuestionItem[] {
  switch (type) {
    case "riasec":
      return RIASEC_SMP_ITEMS;
    case "vak":
      return VAK_SMP_ITEMS;
    case "multiple_intelligence":
      return MI_SMP_ITEMS;
    case "personality":
      return PERSONALITY_SMP_ITEMS;
  }
}

const RIASEC_LABELS: Record<string, string> = {
  R: "Realistic (Praktik/Teknik)",
  I: "Investigative (Sains/Analitis)",
  A: "Artistic (Seni/Kreatif)",
  S: "Social (Sosial/Edukasi)",
  E: "Enterprising (Kepemimpinan/Wirausaha)",
  C: "Conventional (Terstruktur/Administrasi)",
};

// Rekomendasi arah lanjutan spesifik SMP -> SMA / SMK / MA berdasarkan 2 tipe RIASEC teratas
const RIASEC_SMP_PATHWAY: Record<string, string> = {
  R: "Cocok diarahkan ke SMK (Teknik Mesin, Otomotif, Elektro, TKJ/Rekayasa) atau SMA peminatan Fisika/Informatika berbasis praktik.",
  I: "Cocok diarahkan ke SMA/MA (Fokus IPA: Matematika, Fisika, Biologi, Kimia, Informatika) atau SMK bidang Rekayasa Perangkat Lunak/Analis Kesehatan.",
  A: "Cocok diarahkan ke SMK (Desain Komunikasi Visual, Multimedia, Broadcasting, Tata Busana) atau SMA/MA bidang Seni & Bahasa.",
  S: "Cocok diarahkan ke SMA/MA (Fokus Sosial-Humaniora, Psikologi, Pendidikan) atau SMK Layanan Kesehatan/Pariwisata/Perhotelan.",
  E: "Cocok diarahkan ke SMK (Bisnis Digital, Pemasaran, Manajemen Perkantoran) atau SMA peminatan Ekonomi & Organisasi.",
  C: "Cocok diarahkan ke SMK (Akuntansi & Keuangan Lembaga, Manajemen Perkantoran) atau SMA peminatan Matematika-Ekonomi.",
};

const VAK_LABELS: Record<string, string> = {
  V: "Visual (Belajar lewat Gambar & Peta Konsep)",
  A: "Auditori (Belajar lewat Penjelasan & Diskusi)",
  K: "Kinestetik (Belajar lewat Praktik & Gerak)",
};

const VAK_SMP_TIPS: Record<string, string> = {
  V: "Gunakan catatan berwarna, mind-map, diagram alur, dan video pembelajaran saat mempersiapkan ulangan SMP.",
  A: "Gunakan metode diskusi kelompok, baca ringkasan dengan suara pelan, atau rekam poin penting untuk didengarkan ulang.",
  K: "Perbanyak latihan soal langsung, praktikum IPA/Informatika, simulasi peran, dan jeda gerak ringan tiap 25 menit belajar.",
};

const MI_SMP_EKSKUL: Record<string, string> = {
  Linguistik: "Ekskul Jurnalistik/Mading Sekolah, Debat Bahasa, atau Teater SMP.",
  LogisMatematis: "Ekskul Olimpiade Matematika/IPA, Klub Coding/Robotika, atau Catur.",
  VisualSpasial: "Ekskul Desain Poster Digital, Fotografi, Lukis, atau Arsitektur Mini.",
  Kinestetik: "Ekskul Futsal, Basket, Bulutangkis, Pencak Silat/Karate, atau Tari Tradisional.",
  Musikal: "Ekskul Paduan Suara, Band Sekolah, Marawis/Hadrah, atau Ansambel Musik.",
  Interpersonal: "OSIS, PMR (Palang Merah Remaja), Pramuka Dewan Penggalang, atau Mentor Sebaya.",
  Intrapersonal: "Klub Menulis Reflektif, Karya Ilmiah Remaja (KIR), atau Pengembang Proyek Mandiri.",
  Naturalis: "Ekskul Pramuka, Adiwiyata / Pecinta Alam, atau Kebun Sekolah.",
};

const PERSONALITY_TIPS: Record<string, string> = {
  Sanguinis: "Enerjik dan mudah bergaul. Guru BK membantu menyalurkan antusiasme ke organisasi positif serta melatih fokus manajemen waktu belajar.",
  Koleris: "Tegas dan berjiwa pemimpin. Guru BK membimbing empati komunikasi agar tetap menghargai pendapat teman sekelas.",
  Melankolis: "Teliti dan mendalam. Guru BK mendampingi pengelolaan stres/perfeksionisme dan membangun kepercayaan diri saat tampil di kelas.",
  Plegmatis: "Tenang dan pendamai. Guru BK mendorong keberanian bersikap asertif dan berinisiatif mengambil peran aktif di kelas.",
};

function computeDimensionScores(
  items: readonly SupportQuestionItem[],
  answers: Readonly<Record<string, number>>,
  labelMap?: Record<string, string>
) {
  const grouped = new Map<string, { sum: number; max: number }>();

  for (const item of items) {
    const val = Math.max(1, Math.min(4, answers[String(item.itemNumber)] ?? 1));
    const current = grouped.get(item.dimension) ?? { sum: 0, max: 0 };
    grouped.set(item.dimension, {
      sum: current.sum + val,
      max: current.max + 4,
    });
  }

  return Array.from(grouped.entries())
    .map(([key, stats]) => ({
      key,
      label: labelMap?.[key] ?? key,
      score: stats.sum,
      percentage: stats.max > 0 ? Math.round((stats.sum / stats.max) * 100) : 0,
    }))
    .sort((a, b) => b.percentage - a.percentage);
}

// Fungsi murni skoring 4 Instrumen Pendukung SMP
export function scoreSupportAssessmentSmp(
  instrumentType: SupportInstrumentType,
  answers: Readonly<Record<string, number>>
): SupportAssessmentResult {
  const items = getSupportItemsByType(instrumentType);

  if (instrumentType === "riasec") {
    const scores = computeDimensionScores(items, answers, RIASEC_LABELS);
    const top1 = scores[0];
    const top2 = scores[1];
    return {
      instrumentType,
      dominantCode: `${top1.key}${top2 ? top2.key : ""}`,
      dominantLabel: top1.label,
      secondaryLabel: top2?.label,
      scoresByDimension: scores,
      smpRecommendation: `Peminatan Lanjutan SMP → ${RIASEC_SMP_PATHWAY[top1.key] ?? ""}`,
    };
  }

  if (instrumentType === "vak") {
    const scores = computeDimensionScores(items, answers, VAK_LABELS);
    const top1 = scores[0];
    return {
      instrumentType,
      dominantCode: top1.key,
      dominantLabel: top1.label,
      secondaryLabel: scores[1]?.label,
      scoresByDimension: scores,
      smpRecommendation: `Strategi Belajar SMP: ${VAK_SMP_TIPS[top1.key] ?? ""}`,
    };
  }

  if (instrumentType === "multiple_intelligence") {
    const scores = computeDimensionScores(items, answers);
    const top3 = scores.slice(0, 3);
    const ekskulSuggestions = top3
      .map((t) => MI_SMP_EKSKUL[t.key])
      .filter(Boolean)
      .join(" ");
    return {
      instrumentType,
      dominantCode: top3.map((t) => t.key).join(" + "),
      dominantLabel: top3[0].label,
      secondaryLabel: top3[1]?.label,
      scoresByDimension: scores,
      smpRecommendation: `Rekomendasi Ekstrakurikuler SMP: ${ekskulSuggestions}`,
    };
  }

  // Personality (Tipe Kepribadian)
  const scores = computeDimensionScores(items, answers);
  const top1 = scores[0];
  return {
    instrumentType: "personality",
    dominantCode: top1.key,
    dominantLabel: `Tipe ${top1.key}`,
    secondaryLabel: scores[1] ? `Sekunder: ${scores[1].key}` : undefined,
    scoresByDimension: scores,
    smpRecommendation: PERSONALITY_TIPS[top1.key] ?? "",
  };
}
