-- Migrasi Produksi 003: Modul Fase 3 Khusus SMP (Instrumen Pendukung, Sosiometri, Penilaian Multi-Peran, 28 Dokumen)
-- Selaras dengan ID bertipe TEXT milik tabel asli Netri SMS

CREATE TABLE IF NOT EXISTS bk.support_assessment_responses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    netri_school_id TEXT NOT NULL DEFAULT 'default',
    netri_student_id TEXT NOT NULL,
    netri_class_id TEXT NOT NULL,
    instrument_type VARCHAR(32) NOT NULL CHECK (instrument_type IN ('riasec', 'vak', 'multiple_intelligence', 'personality')),
    academic_year VARCHAR(20) NOT NULL,
    answers_json JSONB NOT NULL,
    result_json JSONB NOT NULL,
    idempotency_key UUID NOT NULL UNIQUE,
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (netri_student_id, instrument_type, academic_year)
);

CREATE TABLE IF NOT EXISTS bk.sociometry_responses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    netri_school_id TEXT NOT NULL DEFAULT 'default',
    netri_student_id TEXT NOT NULL,
    netri_class_id TEXT NOT NULL,
    academic_year VARCHAR(20) NOT NULL,
    positive_peer_ids TEXT[] NOT NULL DEFAULT '{}',
    negative_peer_ids TEXT[] NOT NULL DEFAULT '{}',
    reasons_enc TEXT,
    idempotency_key UUID NOT NULL UNIQUE,
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (netri_student_id, netri_class_id, academic_year)
);

CREATE TABLE IF NOT EXISTS bk.service_evaluations (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    netri_school_id TEXT NOT NULL DEFAULT 'default',
    role VARCHAR(20) NOT NULL CHECK (role IN ('siswa', 'orang_tua', 'kepala_guru')),
    academic_year VARCHAR(20) NOT NULL,
    respondent_label VARCHAR(160) NOT NULL,
    scores_json JSONB NOT NULL,
    average_score NUMERIC(3,2) NOT NULL,
    comment_text TEXT,
    idempotency_key UUID NOT NULL UNIQUE,
    submitted_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS bk.service_documents (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    netri_school_id TEXT NOT NULL DEFAULT 'default',
    module_slug VARCHAR(80) NOT NULL,
    category VARCHAR(24) NOT NULL CHECK (category IN ('rpl', 'responsif', 'kinerja')),
    title VARCHAR(200) NOT NULL,
    target_subject VARCHAR(180) NOT NULL,
    document_date DATE NOT NULL,
    payload_json JSONB NOT NULL DEFAULT '{}'::jsonb,
    confidential_notes_enc TEXT,
    idempotency_key UUID NOT NULL UNIQUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_bk_support_type_class ON bk.support_assessment_responses (netri_school_id, instrument_type, netri_class_id);
CREATE INDEX IF NOT EXISTS idx_bk_socio_class ON bk.sociometry_responses (netri_school_id, netri_class_id, academic_year);
CREATE INDEX IF NOT EXISTS idx_bk_eval_role ON bk.service_evaluations (netri_school_id, role, academic_year);
CREATE INDEX IF NOT EXISTS idx_bk_docs_slug_date ON bk.service_documents (netri_school_id, module_slug, document_date DESC);

ALTER TABLE bk.support_assessment_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE bk.sociometry_responses ENABLE ROW LEVEL SECURITY;
ALTER TABLE bk.service_evaluations ENABLE ROW LEVEL SECURITY;
ALTER TABLE bk.service_documents ENABLE ROW LEVEL SECURITY;

CREATE POLICY bk_counselor_only_support_assessments ON bk.support_assessment_responses
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM bk.counselor_profiles cp
            WHERE cp.auth_user_id = auth.uid()
              AND cp.netri_school_id = bk.support_assessment_responses.netri_school_id
              AND cp.is_active = TRUE
        )
    );

CREATE POLICY bk_counselor_only_sociometry ON bk.sociometry_responses
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM bk.counselor_profiles cp
            WHERE cp.auth_user_id = auth.uid()
              AND cp.netri_school_id = bk.sociometry_responses.netri_school_id
              AND cp.role IN ('guru_bk', 'koordinator_bk')
              AND cp.is_active = TRUE
        )
    );

CREATE POLICY bk_counselor_only_service_documents ON bk.service_documents
    FOR ALL USING (
        EXISTS (
            SELECT 1 FROM bk.counselor_profiles cp
            WHERE cp.auth_user_id = auth.uid()
              AND cp.netri_school_id = bk.service_documents.netri_school_id
              AND cp.role IN ('guru_bk', 'koordinator_bk')
              AND cp.is_active = TRUE
        )
    );

GRANT ALL ON bk.support_assessment_responses, bk.sociometry_responses, bk.service_evaluations, bk.service_documents TO service_role;
