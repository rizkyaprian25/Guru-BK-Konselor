-- Migrasi Seed 004: Konfigurasi awal SMP Negeri 3 Cibungbulang + 20 Butir Soal Starter IMU-PD SMP
-- Hanya mengisi tabel di schema `bk`, bersifat idempotent (aman dijalankan ulang)

DO $$
DECLARE
    v_inst_id UUID := '33333333-3333-4333-8333-333333333307';
BEGIN
    INSERT INTO bk.school_profiles (
        netri_school_id,
        agency_header_line1,
        agency_header_line2,
        principal_title_label,
        paper_size
    ) VALUES (
        'default',
        'PEMERINTAH KABUPATEN BOGOR',
        'DINAS PENDIDIKAN',
        'Kepala Sekolah',
        'A4'
    ) ON CONFLICT (netri_school_id) DO NOTHING;

    INSERT INTO bk.assessment_instruments (
        id,
        netri_school_id,
        code,
        title,
        target_grade,
        academic_year
    ) VALUES (
        v_inst_id,
        'default',
        'IMU_PD',
        'Instrumen Masalah Umum Peserta Didik (IMU-PD) SMP',
        'ALL',
        '2026/2027'
    ) ON CONFLICT (netri_school_id, code, target_grade, academic_year) DO NOTHING;

    INSERT INTO bk.assessment_items (
        instrument_id,
        item_number,
        domain,
        statement_text,
        alur_capaian,
        materi_layanan
    ) VALUES
        (v_inst_id, 1, 'pribadi', 'Saya merasa sulit mengendalikan emosi atau mudah tersinggung.', 'Mengelola ekspresi perasaan diri secara sehat tanpa konflik', 'Kematangan Emosi Remaja SMP'),
        (v_inst_id, 2, 'pribadi', 'Saya sering merasa kurang percaya diri dengan kemampuan diri sendiri.', 'Menerima kondisi diri secara positif dan menghargai kelebihan', 'Membangun Rasa Percaya Diri'),
        (v_inst_id, 3, 'pribadi', 'Saya masih sering menunda waktu beribadah atau kurang disiplin berdoa.', 'Melaksanakan ibadah sesuai keyakinan secara konsisten', 'Membiasakan Hidup Religius'),
        (v_inst_id, 4, 'pribadi', 'Saya merasa tertekan atau cemas berlebihan menghadapi masalah pribadi.', 'Mengembangkan daya lenting (resiliensi) dalam menghadapi tekanan', 'Manajemen Stres Remaja'),
        (v_inst_id, 5, 'pribadi', 'Saya kesulitan menjaga kebersihan, kesehatan, dan pola tidur teratur.', 'Menerapkan pola hidup bersih dan sehat sehari-hari', 'Pola Hidup Sehat Remaja'),
        (v_inst_id, 6, 'sosial', 'Saya merasa canggung dan sulit beradaptasi di lingkungan sekolah baru.', 'Menjalin hubungan persahabatan yang sehat antar teman sebaya', 'Beradaptasi di Sekolah Baru'),
        (v_inst_id, 7, 'sosial', 'Saya pernah mengalami atau menyaksikan perundungan (bullying) di kelas.', 'Menunjukkan sikap empati dan anti-perundungan di sekolah', 'Stop Bullying & Pertemanan Sehat'),
        (v_inst_id, 8, 'sosial', 'Saya sulit berkomunikasi dengan orang tua tentang masalah yang saya alami.', 'Membangun komunikasi efektif dan santun dalam keluarga', 'Komunikasi Positif dengan Orang Tua'),
        (v_inst_id, 9, 'sosial', 'Saya mudah terbawa ajakan teman meskipun melanggar tata tertib sekolah.', 'Berperilaku sesuai norma etis dan tata tertib sekolah', 'Asertif Menolak Ajakan Negatif'),
        (v_inst_id, 10, 'sosial', 'Saya lebih banyak menghabiskan waktu bermain gawai/game daripada bersosialisasi.', 'Mengatur penggunaan media digital secara seimbang', 'Bijak Bermedia Sosial & Gawai'),
        (v_inst_id, 11, 'belajar', 'Saya belum memiliki jadwal belajar yang teratur di rumah.', 'Mengelola waktu dan kebiasaan belajar mandiri secara teratur', 'Manajemen Waktu & Jadwal Belajar'),
        (v_inst_id, 12, 'belajar', 'Saya sulit berkonsentrasi dan mudah bosan saat mengikuti pelajaran di kelas.', 'Mengenali gaya belajar dan meningkatkan fokus belajar', 'Strategi Konsentrasi & Gaya Belajar'),
        (v_inst_id, 13, 'belajar', 'Saya sering menunda mengerjakan tugas sekolah hingga mendekati batas waktu.', 'Menumbuhkan tanggung jawab akademik tanpa menunda tugas', 'Mengatasi Prokrastinasi Belajar'),
        (v_inst_id, 14, 'belajar', 'Saya merasa kesulitan memahami beberapa mata pelajaran inti di SMP.', 'Mencari bantuan belajar dan strategi memahami materi sulit', 'Tips Mengatasi Kesulitan Belajar'),
        (v_inst_id, 15, 'belajar', 'Saya merasa gugup berlebihan saat menghadapi ulangan atau ujian.', 'Menghadapi evaluasi belajar dengan tenang dan percaya diri', 'Kesiapan Mental Menghadapi Ujian'),
        (v_inst_id, 16, 'karir', 'Saya belum mengetahui bakat dan minat utama yang saya miliki.', 'Mengidentifikasi potensi minat dan bakat pribadi sejak SMP', 'Mengenal Minat & Bakat Diri'),
        (v_inst_id, 17, 'karir', 'Saya belum memiliki gambaran rencana melanjutkan ke SMA, SMK, atau MA.', 'Mengenal ragam jalur pendidikan lanjutan setelah lulus SMP', 'Eksplorasi Pilihan SMA/SMK/MA'),
        (v_inst_id, 18, 'karir', 'Saya bingung memilih kegiatan ekstrakurikuler yang sesuai dengan potensi saya.', 'Mengembangkan minat melalui kegiatan ekstrakurikuler terarah', 'Memilih Ekstrakurikuler Tepat'),
        (v_inst_id, 19, 'karir', 'Saya belum memahami hubungan antara mata pelajaran SMP dengan cita-cita karir.', 'Menghubungkan kompetensi belajar dengan profesi masa depan', 'Mengenal Pohon Karir & Profesi'),
        (v_inst_id, 20, 'karir', 'Saya masih ragu dalam mengambil keputusan mengenai masa depan pendidikan saya.', 'Melatih keterampilan pengambilan keputusan karir awal', 'Perencanaan Karir Siswa SMP')
    ON CONFLICT (instrument_id, item_number) DO NOTHING;
END $$;
