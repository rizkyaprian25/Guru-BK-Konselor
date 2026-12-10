-- Migrasi 006: Nonaktifkan baris konselor legacy (netri_user_id IS NULL) agar profil aktif utama adalah Ibu Nika Musrifah, S.Pd
UPDATE bk.counselor_profiles
SET is_active = FALSE
WHERE netri_user_id IS NULL
  AND netri_school_id = 'default';
