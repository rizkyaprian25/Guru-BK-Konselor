-- Migrasi 007: Akurasi Data Wali Kelas (7A–9G), Daftar Guru Asli Netri SMS, & Pengayaan Kontak Orang Tua
-- Menghapus pembacaan keliru dari c.teacher_id (Guru Mapel Informatika) pada public.classes

CREATE TABLE IF NOT EXISTS bk.class_homeroom_assignments (
    netri_class_id TEXT PRIMARY KEY,
    teacher_user_id TEXT NULL,
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE bk.class_homeroom_assignments ENABLE ROW LEVEL SECURITY;

-- View daftar guru & pimpinan aktif asli dari Netri SMS (tanpa kolom kredensial)
CREATE OR REPLACE VIEW bk.v_netri_teachers AS
SELECT
    u.user_id AS id,
    u.username,
    u.full_name,
    u.nip,
    u.role
FROM public.user_auth_credentials u
WHERE u.is_active = TRUE
  AND u.role IN ('GURU', 'ADMIN')
ORDER BY
    CASE WHEN u.role = 'GURU' THEN 0 ELSE 1 END,
    u.full_name ASC;

-- View kelas akurat: sumber Wali Kelas diambil dari penugasan BK atau catatan wali kelas SMS,
-- tidak lagi memakai c.teacher_id yang merupakan guru mata pelajaran Informatika.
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
    COALESCE(
        u_walas.full_name,
        (
            SELECT hsn.updated_by_name
            FROM public.homeroom_student_notes hsn
            WHERE hsn.class_id = c.id
              AND hsn.updated_by_name IS NOT NULL
              AND hsn.updated_by_name <> ''
            ORDER BY hsn.updated_at DESC
            LIMIT 1
        )
    ) AS homeroom_teacher_name,
    (
        SELECT COUNT(*)::INTEGER
        FROM public.students st
        WHERE st.class_id = c.id AND st.is_active = TRUE
    ) AS student_count,
    cha.teacher_user_id AS homeroom_teacher_id
FROM public.classes c
LEFT JOIN bk.class_homeroom_assignments cha ON cha.netri_class_id = c.id
LEFT JOIN public.user_auth_credentials u_walas
  ON u_walas.user_id = cha.teacher_user_id
 AND u_walas.is_active = TRUE
WHERE c.archived_at IS NULL;

-- Perbarui view master siswa agar melengkapi nama/no HP orang tua jika ada di surat izin SMS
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
    COALESCE(ext.parent_name, spr.parent_name)::VARCHAR(180) AS parent_name,
    COALESCE(NULLIF(st.guardian_phone, ''), spr.parent_phone)::VARCHAR(30) AS parent_phone,
    NULL::TEXT AS photo_url,
    st.is_active
FROM public.students st
LEFT JOIN public.classes c ON c.id = st.class_id
LEFT JOIN bk.student_bk_extensions ext ON ext.netri_student_id = st.id
LEFT JOIN LATERAL (
    SELECT p.parent_name, p.parent_phone
    FROM public.student_permit_requests p
    WHERE p.student_id = st.id
    ORDER BY p.created_at DESC
    LIMIT 1
) spr ON TRUE
WHERE st.is_active = TRUE;

GRANT SELECT ON bk.v_netri_teachers, bk.v_netri_classes, bk.v_netri_students TO authenticated, service_role;
GRANT ALL ON TABLE bk.class_homeroom_assignments TO service_role;
