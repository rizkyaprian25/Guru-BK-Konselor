-- Migrasi Seed 002: Data contoh SMP (netri_mock) + Bank Soal Starter IMU-PD SMP (20 butir)
-- Digunakan untuk pengujian awal sebelum dihubungkan ke tabel produksi Netri SMS.

DO $$
DECLARE
    v_school_id UUID := '11111111-1111-4111-8111-111111111101';
    v_class_7a  UUID := '22222222-2222-4222-8222-222222222207';
    v_class_8a  UUID := '22222222-2222-4222-8222-222222222208';
    v_class_9a  UUID := '22222222-2222-4222-8222-222222222209';
    v_inst_7    UUID := '33333333-3333-4333-8333-333333333307';
    v_s_alfa1   UUID := '44444444-4444-4444-8444-444444444401';
    v_s_alfa2   UUID := '44444444-4444-4444-8444-444444444405';
BEGIN
    INSERT INTO netri_mock.schools (
        id, npsn, name, level, district_city, address, phone, email, website,
        principal_name, principal_nip, active_academic_year, active_semester
    ) VALUES (
        v_school_id, '20109999', 'SMP NEGERI 1 NUSANTARA', 'SMP', 'KAB. MUARO JAMBI',
        'Jl. Pendidikan No. 12, Kec. Sekernan', '0741-555123', 'info@smpn1nusantara.sch.id',
        'https://smpn1nusantara.sch.id', 'Drs. Ahmad Hidayat, M.Pd', '197004121995121002',
        '2026/2027', 'GANJIL'
    ) ON CONFLICT (id) DO NOTHING;

    INSERT INTO netri_mock.classes (id, school_id, name, grade_level, academic_year, homeroom_teacher_name)
    VALUES
        (v_class_7a, v_school_id, 'VII-A', 'VII', '2026/2027', 'Siti Rahmawati, S.Pd'),
        (v_class_8a, v_school_id, 'VIII-A', 'VIII', '2026/2027', 'Budi Santoso, S.Pd'),
        (v_class_9a, v_school_id, 'IX-A', 'IX', '2026/2027', 'Rina Marlina, M.Pd')
    ON CONFLICT (id) DO NOTHING;

    INSERT INTO netri_mock.students (id, school_id, class_id, nis, nisn, full_name, gender, birth_date, parent_name, parent_phone)
    VALUES
        (v_s_alfa1, v_school_id, v_class_7a, '26001', '0131234501', 'Aulia Pratama', 'L', '2013-05-14', 'Hendra Pratama', '081234567801'),
        ('44444444-4444-4444-8444-444444444402', v_school_id, v_class_7a, '26002', '0131234502', 'Nayla Azzahra', 'P', '2013-08-22', 'Dewi Lestari', '081234567802'),
        ('44444444-4444-4444-8444-444444444403', v_school_id, v_class_8a, '25011', '0121234503', 'Rizky Maulana', 'L', '2012-03-10', 'Slamet Riyadi', '081234567803'),
        ('44444444-4444-4444-8444-444444444404', v_school_id, v_class_8a, '25012', '0121234504', 'Citra Kirana', 'P', '2012-11-02', 'Yulianto', '081234567804'),
        (v_s_alfa2, v_school_id, v_class_9a, '24021', '0111234505', 'Dimas Saputra', 'L', '2011-07-19', 'Agus Saputra', '081234567805'),
        ('44444444-4444-4444-8444-444444444406', v_school_id, v_class_9a, '24022', '0111234506', 'Putri Maharani', 'P', '2011-09-27', 'Nurhayati', '081234567806')
    ON CONFLICT (id) DO NOTHING;

    -- Data absensi untuk memicu Radar Deteksi Dini BK (Aulia 3x alfa, Dimas 4x alfa)
    INSERT INTO netri_mock.attendance_daily (student_id, attendance_date, status, academic_year)
    VALUES
        (v_s_alfa1, '2026-08-03', 'alfa', '2026/2027'),
        (v_s_alfa1, '2026-08-10', 'alfa', '2026/2027'),
        (v_s_alfa1, '2026-08-17', 'alfa', '2026/2027'),
        (v_s_alfa2, '2026-08-04', 'alfa', '2026/2027'),
        (v_s_alfa2, '2026-08-11', 'alfa', '2026/2027'),
        (v_s_alfa2, '2026-08-18', 'alfa', '2026/2027'),
        (v_s_alfa2, '2026-08-25', 'alfa', '2026/2027');

    INSERT INTO bk.school_profiles (netri_school_id, agency_header_line1, agency_header_line2, principal_title_label, paper_size)
    VALUES (v_school_id, 'PEMERINTAH KABUPATEN MUARO JAMBI', 'DINAS PENDIDIKAN DAN KEBUDAYAAN', 'Kepala Sekolah', 'A4')
    ON CONFLICT (netri_school_id) DO NOTHING;

    INSERT INTO bk.counselor_profiles (netri_school_id, full_name_with_title, signature_role_label, school_position, id_type, id_number, career_years, role)
    VALUES (v_school_id, 'Sari Wulandari, S.Pd', 'Guru BK', 'Guru Bimbingan dan Konseling', 'NIP', '199204152019032008', 6, 'guru_bk')
    ON CONFLICT DO NOTHING;

    -- Bank Soal Starter IMU-PD SMP Kelas VII (dapat diedit/ditambah oleh Guru BK)
    INSERT INTO bk.assessment_instruments (id, netri_school_id, code, title, target_grade, academic_year)
    VALUES (v_inst_7, v_school_id, 'IMU_PD', 'Instrumen Masalah Umum Peserta Didik (IMU-PD) SMP', 'VII', '2026/2027')
    ON CONFLICT DO NOTHING;

    INSERT INTO bk.assessment_items (instrument_id, item_number, domain, statement_text, alur_capaian, materi_layanan)
    VALUES
        (v_inst_7, 1, 'pribadi', 'Saya merasa sulit mengendalikan emosi atau mudah tersinggung.', 'Mengelola ekspresi perasaan diri secara sehat tanpa konflik', 'Kematangan Emosi Remaja SMP'),
        (v_inst_7, 2, 'pribadi', 'Saya sering merasa kurang percaya diri dengan kemampuan diri sendiri.', 'Menerima kondisi diri secara positif dan menghargai kelebihan', 'Membangun Rasa Percaya Diri'),
        (v_inst_7, 3, 'pribadi', 'Saya masih sering menunda waktu beribadah atau kurang disiplin berdoa.', 'Melaksanakan ibadah sesuai keyakinan secara konsisten', 'Membiasakan Hidup Religius'),
        (v_inst_7, 4, 'pribadi', 'Saya merasa tertekan atau cemas berlebihan menghadapi masalah pribadi.', 'Mengembangkan daya lenting (resiliensi) dalam menghadapi tekanan', 'Manajemen Stres Remaja'),
        (v_inst_7, 5, 'pribadi', 'Saya kesulitan menjaga kebersihan, kesehatan, dan pola tidur teratur.', 'Menerapkan pola hidup bersih dan sehat sehari-hari', 'Pola Hidup Sehat Remaja'),
        (v_inst_7, 6, 'sosial', 'Saya merasa canggung dan sulit beradaptasi di lingkungan sekolah baru.', 'Menjalin hubungan persahabatan yang sehat antar teman sebaya', 'Beradaptasi di Sekolah Baru'),
        (v_inst_7, 7, 'sosial', 'Saya pernah mengalami atau menyaksikan perundungan (bullying) di kelas.', 'Menunjukkan sikap empati dan anti-perundungan di sekolah', 'Stop Bullying & Pertemanan Sehat'),
        (v_inst_7, 8, 'sosial', 'Saya sulit berkomunikasi dengan orang tua tentang masalah yang saya alami.', 'Membangun komunikasi efektif dan santun dalam keluarga', 'Komunikasi Positif dengan Orang Tua'),
        (v_inst_7, 9, 'sosial', 'Saya mudah terbawa ajakan teman meskipun melanggar tata tertib sekolah.', 'Berperilaku sesuai norma etis dan tata tertib sekolah', 'Asertif Menolak Ajakan Negatif'),
        (v_inst_7, 10, 'sosial', 'Saya lebih banyak menghabiskan waktu bermain gawai/game daripada bersosialisasi.', 'Mengatur penggunaan media digital secara seimbang', 'Bijak Bermedia Sosial & Gawai'),
        (v_inst_7, 11, 'belajar', 'Saya belum memiliki jadwal belajar yang teratur di rumah.', 'Mengelola waktu dan kebiasaan belajar mandiri secara teratur', 'Manajemen Waktu & Jadwal Belajar'),
        (v_inst_7, 12, 'belajar', 'Saya sulit berkonsentrasi dan mudah bosan saat mengikuti pelajaran di kelas.', 'Mengenali gaya belajar dan meningkatkan fokus belajar', 'Strategi Konsentrasi & Gaya Belajar'),
        (v_inst_7, 13, 'belajar', 'Saya sering menunda mengerjakan tugas sekolah hingga mendekati batas waktu.', 'Menumbuhkan tanggung jawab akademik tanpa menunda tugas', 'Mengatasi Prokrastinasi Belajar'),
        (v_inst_7, 14, 'belajar', 'Saya merasa kesulitan memahami beberapa mata pelajaran inti di SMP.', 'Mencari bantuan belajar dan strategi memahami materi sulit', 'Tips Mengatasi Kesulitan Belajar'),
        (v_inst_7, 15, 'belajar', 'Saya merasa gugup berlebihan saat menghadapi ulangan atau ujian.', 'Menghadapi evaluasi belajar dengan tenang dan percaya diri', 'Kesiapan Mental Menghadapi Ujian'),
        (v_inst_7, 16, 'karir', 'Saya belum mengetahui bakat dan minat utama yang saya miliki.', 'Mengidentifikasi potensi minat dan bakat pribadi sejak SMP', 'Mengenal Minat & Bakat Diri'),
        (v_inst_7, 17, 'karir', 'Saya belum memiliki gambaran rencana melanjutkan ke SMA, SMK, atau MA.', 'Mengenal ragam jalur pendidikan lanjutan setelah lulus SMP', 'Eksplorasi Pilihan SMA/SMK/MA'),
        (v_inst_7, 18, 'karir', 'Saya bingung memilih kegiatan ekstrakurikuler yang sesuai dengan potensi saya.', 'Mengembangkan minat melalui kegiatan ekstrakurikuler terarah', 'Memilih Ekstrakurikuler Tepat'),
        (v_inst_7, 19, 'karir', 'Saya belum memahami hubungan antara mata pelajaran SMP dengan cita-cita karir.', 'Menghubungkan kompetensi belajar dengan profesi masa depan', 'Mengenal Pohon Karir & Profesi'),
        (v_inst_7, 20, 'karir', 'Saya masih ragu dalam mengambil keputusan mengenai masa depan pendidikan saya.', 'Melatih keterampilan pengambilan keputusan karir awal', 'Perencanaan Karir Siswa SMP')
    ON CONFLICT DO NOTHING;
END $$;
