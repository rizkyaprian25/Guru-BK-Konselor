-- Migrasi Produksi 001: Schema terisolasi `bk` + Read-Only Adapter Views Netri SMS
-- Target Supabase Project: sms (SMP Negeri 3 Cibungbulang)
-- Catatan Keamanan & Free Tier:
-- 1. Schema `public` milik Netri SMS TIDAK diubah atau diduplikasi.
-- 2. Referensi ID Netri menggunakan tipe TEXT agar selaras 100% dengan tabel asli Netri (`school_settings`, `classes`, `students`).

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Schema khusus aplikasi Guru BK
CREATE SCHEMA IF NOT EXISTS bk;

-- ============================================================================
-- BAGIAN A: Tabel Pelengkap Biodata BK (dibuat lebih dulu agar bisa di-JOIN View)
-- ============================================================================
CREATE TABLE IF NOT EXISTS bk.student_bk_extensions (
    netri_student_id TEXT PRIMARY KEY,
    netri_school_id TEXT NOT NULL DEFAULT 'default',
    nisn VARCHAR(20),
    birth_date DATE,
    birth_place VARCHAR(120),
    religion VARCHAR(40),
    address TEXT,
    parent_name VARCHAR(180),
    blood_type VARCHAR(5),
    birth_order SMALLINT,
    sibling_count SMALLINT,
    previous_school VARCHAR(160),
    living_with VARCHAR(80),
    hobbies VARCHAR(200),
    close_friends VARCHAR(200),
    height_cm SMALLINT,
    weight_kg SMALLINT,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- BAGIAN B: Read-Only Adapter Views di Schema `bk` (Langsung membaca `public.*` Netri)
-- ============================================================================

-- 1. View Sekolah (mengambil profil SMP Negeri 3 Cibungbulang + tahun ajar aktif dari kelas)
CREATE OR REPLACE VIEW bk.v_netri_schools AS
SELECT
    ss.id,
    COALESCE(ss.npsn, '')::VARCHAR(16) AS npsn,
    ss.school_name AS name,
    COALESCE(ss.education_level, 'SMP')::VARCHAR(20) AS level,
    COALESCE(ss.city_label, ss.district_name, 'Kabupaten Bogor')::VARCHAR(120) AS district_city,
    COALESCE(ss.address, '') AS address,
    ss.phone,
    ss.email,
    NULL::TEXT AS website,
    ss.principal_name,
    ss.principal_nip,
    COALESCE(
        (SELECT c.academic_year FROM public.classes c WHERE c.archived_at IS NULL ORDER BY c.created_at DESC LIMIT 1),
        '2026/2027'
    ) AS active_academic_year,
    CASE
        WHEN COALESCE(
            (SELECT c.semester FROM public.classes c WHERE c.archived_at IS NULL ORDER BY c.created_at DESC LIMIT 1),
            1
        ) = 2 THEN 'GENAP'
        ELSE 'GANJIL'
    END AS active_semester
FROM public.school_settings ss;

-- 2. View Kelas / Rombel Aktif (grade 7/8/9 -> VII/VIII/IX + wali kelas & jumlah siswa aktif)
CREATE OR REPLACE VIEW bk.v_netri_classes AS
SELECT
    c.id,
    'default'::TEXT AS school_id,
    COALESCE(c.custom_name_override, c.name) AS name,
    CASE c.grade_level
        WHEN 7 THEN 'VII'
        WHEN 8 THEN 'VIII'
        WHEN 9 THEN 'IX'
        ELSE 'VII'
    END AS grade_level,
    c.academic_year,
    u.full_name AS homeroom_teacher_name,
    (
        SELECT COUNT(*)::INTEGER
        FROM public.students st
        WHERE st.class_id = c.id AND st.is_active = TRUE
    ) AS student_count
FROM public.classes c
LEFT JOIN public.user_auth_credentials u ON u.user_id = c.teacher_id
WHERE c.archived_at IS NULL;

-- 3. View Master Siswa Aktif (tanpa menyalin data pokok Netri; dilengkapi LEFT JOIN ekstensi BK)
CREATE OR REPLACE VIEW bk.v_netri_students AS
SELECT
    st.id,
    'default'::TEXT AS school_id,
    st.class_id,
    COALESCE(c.custom_name_override, c.name, '-')::TEXT AS class_name,
    CASE c.grade_level
        WHEN 7 THEN 'VII'
        WHEN 8 THEN 'VIII'
        WHEN 9 THEN 'IX'
        ELSE 'VII'
    END AS grade_level,
    st.nis,
    COALESCE(ext.nisn, st.nis) AS nisn,
    st.full_name,
    CASE WHEN UPPER(COALESCE(st.gender, 'L')) = 'P' THEN 'P' ELSE 'L' END AS gender,
    ext.birth_date,
    ext.birth_place,
    ext.religion,
    ext.address,
    ext.parent_name,
    st.guardian_phone AS parent_phone,
    NULL::TEXT AS photo_url,
    st.is_active
FROM public.students st
LEFT JOIN public.classes c ON c.id = st.class_id
LEFT JOIN bk.student_bk_extensions ext ON ext.netri_student_id = st.id
WHERE st.is_active = TRUE;

-- 4. View Radar Deteksi Dini Absensi Netri (ALPA >= 3 atau terlambat >= 5)
CREATE OR REPLACE VIEW bk.v_netri_attendance_alerts AS
SELECT
    st.id AS student_id,
    'default'::TEXT AS school_id,
    st.class_id,
    st.full_name,
    COALESCE(c.custom_name_override, c.name, '-')::TEXT AS class_name,
    CASE c.grade_level
        WHEN 7 THEN 'VII'
        WHEN 8 THEN 'VIII'
        WHEN 9 THEN 'IX'
        ELSE 'VII'
    END AS grade_level,
    COALESCE(c.academic_year, '2026/2027') AS academic_year,
    COUNT(*) FILTER (WHERE UPPER(ar.status) = 'ALPA')::INTEGER AS alfa_count,
    COUNT(*) FILTER (WHERE COALESCE(ar.late_minutes, 0) > 0)::INTEGER AS late_count,
    MAX(asess.session_date) AS last_incident_date
FROM public.attendance_records ar
JOIN public.attendance_sessions asess ON asess.id = ar.session_id
JOIN public.students st ON st.id = ar.student_id
LEFT JOIN public.classes c ON c.id = st.class_id
WHERE st.is_active = TRUE
GROUP BY st.id, st.class_id, st.full_name, c.custom_name_override, c.name, c.grade_level, c.academic_year
HAVING COUNT(*) FILTER (WHERE UPPER(ar.status) = 'ALPA') >= 3
    OR COUNT(*) FILTER (WHERE COALESCE(ar.late_minutes, 0) > 0) >= 5;

-- ============================================================================
-- BAGIAN C: Tabel Inti Aplikasi Guru BK (`bk.*`) — Fase 1
-- ============================================================================

CREATE TABLE IF NOT EXISTS bk.school_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    netri_school_id TEXT NOT NULL UNIQUE,
    agency_header_line1 VARCHAR(200) NOT NULL DEFAULT 'PEMERINTAH KABUPATEN BOGOR',
    agency_header_line2 VARCHAR(200) NOT NULL DEFAULT 'DINAS PENDIDIKAN',
    principal_title_label VARCHAR(80) NOT NULL DEFAULT 'Kepala Sekolah',
    agency_logo_data_uri TEXT,
    school_logo_data_uri TEXT,
    paper_size VARCHAR(4) NOT NULL DEFAULT 'A4' CHECK (paper_size IN ('A4', 'F4')),
    table_cell_padding_px SMALLINT NOT NULL DEFAULT 8 CHECK (table_cell_padding_px BETWEEN 2 AND 20),
    line_height NUMERIC(3,2) NOT NULL DEFAULT 1.40 CHECK (line_height BETWEEN 1.00 AND 2.20),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    CONSTRAINT chk_agency_logo_size CHECK (agency_logo_data_uri IS NULL OR octet_length(agency_logo_data_uri) <= 115000),
    CONSTRAINT chk_school_logo_size CHECK (school_logo_data_uri IS NULL OR octet_length(school_logo_data_uri) <= 115000)
);

CREATE TABLE IF NOT EXISTS bk.counselor_profiles (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    auth_user_id UUID UNIQUE,
    netri_school_id TEXT NOT NULL DEFAULT 'default',
    full_name_with_title VARCHAR(180) NOT NULL,
    signature_role_label VARCHAR(80) NOT NULL DEFAULT 'Guru BK',
    school_position VARCHAR(80) NOT NULL DEFAULT 'Guru BK',
    id_type VARCHAR(20) NOT NULL DEFAULT 'NIP',
    id_number VARCHAR(50),
    career_years SMALLINT NOT NULL DEFAULT 1 CHECK (career_years >= 0),
    role VARCHAR(24) NOT NULL DEFAULT 'guru_bk' CHECK (role IN ('guru_bk', 'koordinator_bk', 'kepala_sekolah')),
    education_history_json JSONB NOT NULL DEFAULT '[]'::jsonb,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bk.assessment_instruments (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    netri_school_id TEXT NOT NULL DEFAULT 'default',
    code VARCHAR(40) NOT NULL,
    title VARCHAR(160) NOT NULL,
    target_grade VARCHAR(10) NOT NULL CHECK (target_grade IN ('VII', 'VIII', 'IX', 'ALL')),
    academic_year VARCHAR(20) NOT NULL,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (netri_school_id, code, target_grade, academic_year)
);

CREATE TABLE IF NOT EXISTS bk.assessment_items (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    instrument_id UUID NOT NULL REFERENCES bk.assessment_instruments(id) ON DELETE CASCADE,
    item_number SMALLINT NOT NULL,
    domain VARCHAR(24) NOT NULL CHECK (domain IN ('pribadi', 'sosial', 'belajar', 'karir', 'umum')),
    statement_text TEXT NOT NULL,
    alur_capaian TEXT NOT NULL DEFAULT '',
    materi_layanan VARCHAR(200) NOT NULL DEFAULT '',
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE (instrument_id, item_number)
);

CREATE TABLE IF NOT EXISTS bk.assessment_sessions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    netri_school_id TEXT NOT NULL DEFAULT 'default',
    netri_class_id TEXT NOT NULL,
    instrument_id UUID NOT NULL REFERENCES bk.assessment_instruments(id) ON DELETE CASCADE,
    session_code VARCHAR(12) NOT NULL UNIQUE,
    expires_at TIMESTAMPTZ,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bk.assessment_responses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    netri_school_id TEXT NOT NULL DEFAULT 'default',
    netri_student_id TEXT NOT NULL,
    netri_class_id TEXT NOT NULL,
    instrument_id UUID NOT NULL REFERENCES bk.assessment_instruments(id) ON DELETE CASCADE,
    academic_year VARCHAR(20) NOT NULL,
    answers_json JSONB NOT NULL,
    domain_scores_json JSONB NOT NULL,
    overall_percentage NUMERIC(5,2) NOT NULL,
    urgency_level VARCHAR(24) NOT NULL CHECK (urgency_level IN ('sangat_segera', 'segera', 'kurang_segera', 'tidak_segera')),
    recommended_service VARCHAR(60) NOT NULL,
    free_text_concern_enc TEXT,
    idempotency_key UUID NOT NULL UNIQUE,
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (netri_student_id, instrument_id, academic_year)
);

CREATE TABLE IF NOT EXISTS bk.program_bk_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    netri_school_id TEXT NOT NULL DEFAULT 'default',
    academic_year VARCHAR(20) NOT NULL,
    semester VARCHAR(16) NOT NULL,
    vision_mission_html TEXT NOT NULL DEFAULT '',
    need_description_html TEXT NOT NULL DEFAULT '',
    custom_sections_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (netri_school_id, academic_year, semester)
);

CREATE TABLE IF NOT EXISTS bk.prota_prosem_entries (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    netri_school_id TEXT NOT NULL DEFAULT 'default',
    academic_year VARCHAR(20) NOT NULL,
    semester VARCHAR(16) NOT NULL,
    grade_level VARCHAR(10) NOT NULL CHECK (grade_level IN ('VII', 'VIII', 'IX')),
    sort_order SMALLINT NOT NULL DEFAULT 1,
    developmental_aspect VARCHAR(200) NOT NULL,
    service_topic VARCHAR(200) NOT NULL,
    service_type VARCHAR(80) NOT NULL DEFAULT 'Layanan Klasikal',
    month_schedule_json JSONB NOT NULL DEFAULT '{}'::jsonb
);

CREATE TABLE IF NOT EXISTS bk.rpl_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    netri_school_id TEXT NOT NULL DEFAULT 'default',
    netri_class_id TEXT NOT NULL,
    assessment_item_id UUID REFERENCES bk.assessment_items(id) ON DELETE SET NULL,
    approach VARCHAR(16) NOT NULL DEFAULT 'POPBK' CHECK (approach IN ('POPBK', 'DL', 'KBC')),
    topic_title VARCHAR(200) NOT NULL,
    alur_capaian TEXT NOT NULL DEFAULT '',
    content_html TEXT NOT NULL DEFAULT '',
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bk.classical_evaluations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    rpl_document_id UUID NOT NULL REFERENCES bk.rpl_documents(id) ON DELETE CASCADE,
    netri_student_id TEXT NOT NULL,
    answers_json JSONB NOT NULL,
    idempotency_key UUID NOT NULL UNIQUE,
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (rpl_document_id, netri_student_id)
);

CREATE TABLE IF NOT EXISTS bk.counseling_requests (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    netri_school_id TEXT NOT NULL DEFAULT 'default',
    netri_student_id TEXT NOT NULL,
    netri_class_id TEXT NOT NULL,
    requested_datetime TIMESTAMPTZ NOT NULL,
    service_kind VARCHAR(40) NOT NULL CHECK (service_kind IN ('konseling_individu', 'konseling_kelompok', 'konsultasi', 'lainnya')),
    location VARCHAR(80) NOT NULL DEFAULT 'Ruang BK',
    student_note_enc TEXT NOT NULL,
    status VARCHAR(24) NOT NULL DEFAULT 'menunggu' CHECK (status IN ('menunggu', 'diterima', 'dijadwal_ulang', 'selesai', 'dibatalkan')),
    counselor_reply TEXT,
    idempotency_key UUID NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bk.daily_journals (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    netri_school_id TEXT NOT NULL DEFAULT 'default',
    academic_year VARCHAR(20) NOT NULL,
    semester VARCHAR(16) NOT NULL,
    activity_date DATE NOT NULL,
    target_subject VARCHAR(180) NOT NULL,
    service_activity VARCHAR(120) NOT NULL,
    description_text TEXT NOT NULL,
    achieved_outcome TEXT NOT NULL,
    idempotency_key UUID NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bk.counseling_reports (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    netri_school_id TEXT NOT NULL DEFAULT 'default',
    netri_student_id TEXT NOT NULL,
    report_type VARCHAR(32) NOT NULL CHECK (report_type IN ('konseling_individu', 'konsultasi', 'kunjungan_rumah', 'konferensi_kasus')),
    session_date DATE NOT NULL,
    duration_minutes SMALLINT NOT NULL DEFAULT 45,
    location VARCHAR(80) NOT NULL DEFAULT 'Ruang BK',
    encrypted_payload TEXT NOT NULL,
    idempotency_key UUID NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bk.case_records (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    netri_school_id TEXT NOT NULL DEFAULT 'default',
    netri_student_id TEXT NOT NULL,
    netri_class_id TEXT NOT NULL,
    incident_date DATE NOT NULL,
    case_category VARCHAR(80) NOT NULL,
    chronology_enc TEXT NOT NULL,
    escalation_level VARCHAR(32) NOT NULL DEFAULT 'pembinaan_lisan'
        CHECK (escalation_level IN ('pembinaan_lisan', 'surat_perjanjian', 'sp1', 'sp2', 'sp3')),
    follow_up_status VARCHAR(24) NOT NULL DEFAULT 'aktif' CHECK (follow_up_status IN ('aktif', 'dipantau', 'selesai')),
    idempotency_key UUID NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bk.warning_letters (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    case_record_id UUID NOT NULL REFERENCES bk.case_records(id) ON DELETE CASCADE,
    netri_school_id TEXT NOT NULL DEFAULT 'default',
    netri_student_id TEXT NOT NULL,
    letter_type VARCHAR(32) NOT NULL CHECK (letter_type IN ('surat_perjanjian', 'sp1', 'sp2', 'sp3', 'panggilan_ortu')),
    letter_number VARCHAR(80) NOT NULL UNIQUE,
    issued_date DATE NOT NULL,
    appointment_datetime TIMESTAMPTZ,
    letter_payload_json JSONB NOT NULL,
    idempotency_key UUID NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bk.push_subscriptions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    counselor_id UUID NOT NULL REFERENCES bk.counselor_profiles(id) ON DELETE CASCADE,
    endpoint TEXT NOT NULL UNIQUE,
    p256dh_key TEXT NOT NULL,
    auth_key TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- ============================================================================
-- BAGIAN D: Indeks Komposit & Hak Akses + RLS Schema `bk`
-- ============================================================================
CREATE INDEX IF NOT EXISTS idx_bk_responses_school_year ON bk.assessment_responses (netri_school_id, academic_year, netri_class_id);
CREATE INDEX IF NOT EXISTS idx_bk_responses_student ON bk.assessment_responses (netri_student_id, submitted_at DESC);
CREATE INDEX IF NOT EXISTS idx_bk_requests_school_status ON bk.counseling_requests (netri_school_id, status, requested_datetime DESC);
CREATE INDEX IF NOT EXISTS idx_bk_journals_school_date ON bk.daily_journals (netri_school_id, academic_year, activity_date DESC);
CREATE INDEX IF NOT EXISTS idx_bk_cases_student ON bk.case_records (netri_school_id, netri_student_id, incident_date DESC);
CREATE INDEX IF NOT EXISTS idx_bk_letters_case ON bk.warning_letters (case_record_id, issued_date DESC);

ALTER TABLE bk.student_bk_extensions ENABLE ROW LEVEL SECURITY;
ALTER TABLE bk.school_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE bk.counselor_profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE bk.assessment_instruments ENABLE ROW LEVEL SECURITY;
ALTER TABLE bk.assessment_items ENABLE ROW LEVEL SECURITY;
ALTER TABLE bk.assessment_sessions ENABLE ROW LEVEL SECURITY;
ALTER TABLE bk.assessment_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE bk.program_bk_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE bk.prota_prosem_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE bk.rpl_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE bk.classical_evaluations ENABLE ROW LEVEL SECURITY;
ALTER TABLE bk.counseling_requests ENABLE ROW LEVEL SECURITY;
ALTER TABLE bk.daily_journals ENABLE ROW LEVEL SECURITY;
ALTER TABLE bk.counseling_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE bk.case_records ENABLE ROW LEVEL SECURITY;
ALTER TABLE bk.warning_letters ENABLE ROW LEVEL SECURITY;
ALTER TABLE bk.push_subscriptions ENABLE ROW LEVEL SECURITY;

CREATE POLICY bk_counselor_only_school_profiles ON bk.school_profiles
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM bk.counselor_profiles cp
            WHERE cp.auth_user_id = auth.uid()
              AND cp.netri_school_id = bk.school_profiles.netri_school_id
              AND cp.is_active = TRUE
        )
    );

CREATE POLICY bk_counselor_only_reports ON bk.counseling_reports
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM bk.counselor_profiles cp
            WHERE cp.auth_user_id = auth.uid()
              AND cp.netri_school_id = bk.counseling_reports.netri_school_id
              AND cp.role IN ('guru_bk', 'koordinator_bk')
              AND cp.is_active = TRUE
        )
    );

CREATE POLICY bk_counselor_only_cases ON bk.case_records
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM bk.counselor_profiles cp
            WHERE cp.auth_user_id = auth.uid()
              AND cp.netri_school_id = bk.case_records.netri_school_id
              AND cp.role IN ('guru_bk', 'koordinator_bk')
              AND cp.is_active = TRUE
        )
    );

-- Hak akses schema `bk` untuk PostgREST / Supabase client
GRANT USAGE ON SCHEMA bk TO authenticated, service_role;
GRANT SELECT ON bk.v_netri_schools, bk.v_netri_classes, bk.v_netri_students, bk.v_netri_attendance_alerts TO authenticated, service_role;
GRANT ALL ON ALL TABLES IN SCHEMA bk TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA bk TO service_role;
