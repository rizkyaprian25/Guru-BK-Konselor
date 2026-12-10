import { createClient } from "@supabase/supabase-js";
import type {
  GradeLevel,
  NetriAttendanceAlert,
  NetriClass,
  NetriSchool,
  NetriStudent,
  NetriTeacher,
} from "@/contracts";
import { sortNetriClasses } from "@/core/domain/class-order";

// Helper terpusat koneksi Supabase Server-Side untuk schema `bk` dan lookup view `v_netri_*`
// Tidak memakai `SELECT *` dan mematikan persistSession agar hemat memori serverless Vercel

function getSecretKey(): string | undefined {
  return (
    process.env.SUPABASE_SERVICE_ROLE_KEY?.trim() ||
    process.env.SUPABASE_SECRET_KEY?.trim() ||
    undefined
  );
}

function getPublishableKey(secretFallback?: string): string {
  return (
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY?.trim() ||
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY?.trim() ||
    secretFallback ||
    ""
  );
}

export function isSupabaseMode(): boolean {
  return (
    process.env.BK_DATA_MODE === "supabase" &&
    Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL && getSecretKey())
  );
}

function getSupabaseCredentials(): { url: string; serviceKey: string; anonKey: string } {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL?.trim();
  const serviceKey = getSecretKey();
  const anonKey = getPublishableKey(serviceKey);

  if (!url || !serviceKey) {
    throw new Error(
      "Konfigurasi Supabase (NEXT_PUBLIC_SUPABASE_URL / SUPABASE_SECRET_KEY atau SUPABASE_SERVICE_ROLE_KEY) belum diisi."
    );
  }

  return { url, serviceKey, anonKey };
}

export function getBkSupabaseClient() {
  const { url, serviceKey } = getSupabaseCredentials();
  return createClient(url, serviceKey, {
    db: { schema: "bk" },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function getPublicSupabaseClient() {
  const { url, serviceKey } = getSupabaseCredentials();
  return createClient(url, serviceKey, {
    db: { schema: "public" },
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export function getSupabaseAuthClient() {
  const { url, anonKey } = getSupabaseCredentials();
  return createClient(url, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

export async function getActiveNetriSchool(): Promise<NetriSchool> {
  const supabase = getBkSupabaseClient();
  const { data, error } = await supabase
    .from("v_netri_schools")
    .select(
      "id, npsn, name, level, district_city, address, phone, email, website, principal_name, principal_nip, active_academic_year, active_semester"
    )
    .limit(1)
    .single();

  if (error) throw error;

  return {
    id: data.id,
    npsn: data.npsn,
    name: data.name,
    level: data.level,
    districtCity: data.district_city,
    address: data.address,
    phone: data.phone,
    email: data.email,
    website: data.website,
    principalName: data.principal_name,
    principalNip: data.principal_nip,
    activeAcademicYear: data.active_academic_year,
    activeSemester: data.active_semester === "GENAP" ? "GENAP" : "GANJIL",
  };
}

export async function listNetriClassesFromSupabase(): Promise<NetriClass[]> {
  const supabase = getBkSupabaseClient();
  const { data, error } = await supabase
    .from("v_netri_classes")
    .select(
      "id, school_id, name, grade_level, academic_year, homeroom_teacher_id, homeroom_teacher_name, student_count"
    )
    .order("name", { ascending: true });

  if (error) throw error;

  return sortNetriClasses(
    (data ?? []).map((c) => ({
      id: c.id,
      schoolId: c.school_id,
      name: c.name,
      gradeLevel: (c.grade_level as GradeLevel) ?? "VII",
      academicYear: c.academic_year,
      homeroomTeacherId: c.homeroom_teacher_id ?? null,
      homeroomTeacherName: c.homeroom_teacher_name,
      studentCount: c.student_count ?? 0,
    }))
  );
}

export async function listNetriTeachersFromSupabase(): Promise<NetriTeacher[]> {
  const supabase = getBkSupabaseClient();
  const { data, error } = await supabase
    .from("v_netri_teachers")
    .select("id, username, full_name, nip, role");

  if (error) throw error;

  return (data ?? []).map((t) => ({
    id: t.id,
    username: t.username,
    fullName: t.full_name,
    nip: t.nip ?? null,
    role: t.role,
  }));
}

export async function getStudentByIdFromSupabase(studentId: string): Promise<NetriStudent> {
  const supabase = getBkSupabaseClient();
  const { data, error } = await supabase
    .from("v_netri_students")
    .select(
      "id, school_id, class_id, class_name, grade_level, nis, nisn, full_name, gender, birth_date, birth_place, religion, address, parent_name, parent_phone, photo_url, is_active"
    )
    .eq("id", studentId)
    .maybeSingle();

  if (error) throw error;
  if (!data) {
    throw new Error("Data siswa tidak ditemukan di daftar sekolah aktif.");
  }

  return {
    id: data.id,
    schoolId: data.school_id,
    classId: data.class_id,
    className: data.class_name ?? "-",
    gradeLevel: (data.grade_level as GradeLevel) ?? "VII",
    nis: data.nis,
    nisn: data.nisn ?? data.nis ?? data.id,
    fullName: data.full_name,
    gender: data.gender === "P" ? "P" : "L",
    birthDate: data.birth_date,
    birthPlace: data.birth_place,
    religion: data.religion,
    address: data.address,
    parentName: data.parent_name,
    parentPhone: data.parent_phone,
    photoUrl: data.photo_url,
    isActive: data.is_active,
  };
}

export async function getStudentsMapByIdsFromSupabase(
  studentIds: string[]
): Promise<Map<string, NetriStudent>> {
  const result = new Map<string, NetriStudent>();
  const uniqueIds = Array.from(new Set(studentIds.filter(Boolean)));
  if (uniqueIds.length === 0) return result;

  const supabase = getBkSupabaseClient();
  // Ambil bertahap per 100 ID agar query PostgREST URL tetap ringkas
  for (let i = 0; i < uniqueIds.length; i += 100) {
    const chunk = uniqueIds.slice(i, i + 100);
    const { data, error } = await supabase
      .from("v_netri_students")
      .select(
        "id, school_id, class_id, class_name, grade_level, nis, nisn, full_name, gender, birth_date, birth_place, religion, address, parent_name, parent_phone, photo_url, is_active"
      )
      .in("id", chunk);

    if (error) throw error;

    for (const st of data ?? []) {
      result.set(st.id, {
        id: st.id,
        schoolId: st.school_id,
        classId: st.class_id,
        className: st.class_name ?? "-",
        gradeLevel: (st.grade_level as GradeLevel) ?? "VII",
        nis: st.nis,
        nisn: st.nisn ?? st.nis ?? st.id,
        fullName: st.full_name,
        gender: st.gender === "P" ? "P" : "L",
        birthDate: st.birth_date,
        birthPlace: st.birth_place,
        religion: st.religion,
        address: st.address,
        parentName: st.parent_name,
        parentPhone: st.parent_phone,
        photoUrl: st.photo_url,
        isActive: st.is_active,
      });
    }
  }

  return result;
}

export async function listClassStudentsFromSupabase(classId: string): Promise<NetriStudent[]> {
  const supabase = getBkSupabaseClient();
  const { data, error } = await supabase
    .from("v_netri_students")
    .select(
      "id, school_id, class_id, class_name, grade_level, nis, nisn, full_name, gender, birth_date, birth_place, religion, address, parent_name, parent_phone, photo_url, is_active"
    )
    .eq("class_id", classId)
    .order("full_name", { ascending: true });

  if (error) throw error;

  return (data ?? []).map((st) => ({
    id: st.id,
    schoolId: st.school_id,
    classId: st.class_id,
    className: st.class_name ?? "-",
    gradeLevel: (st.grade_level as GradeLevel) ?? "VII",
    nis: st.nis,
    nisn: st.nisn ?? st.nis ?? st.id,
    fullName: st.full_name,
    gender: st.gender === "P" ? "P" : "L",
    birthDate: st.birth_date,
    birthPlace: st.birth_place,
    religion: st.religion,
    address: st.address,
    parentName: st.parent_name,
    parentPhone: st.parent_phone,
    photoUrl: st.photo_url,
    isActive: st.is_active,
  }));
}

export async function getStudentAttendanceAlertFromSupabase(
  studentId: string
): Promise<NetriAttendanceAlert | null> {
  const supabase = getBkSupabaseClient();
  const { data, error } = await supabase
    .from("v_netri_attendance_alerts")
    .select(
      "student_id, school_id, class_id, full_name, class_name, grade_level, academic_year, alfa_count, late_count, last_incident_date"
    )
    .eq("student_id", studentId)
    .maybeSingle();

  if (error) throw error;
  if (!data) return null;

  return {
    studentId: data.student_id,
    schoolId: data.school_id,
    classId: data.class_id,
    fullName: data.full_name,
    className: data.class_name,
    gradeLevel: (data.grade_level as GradeLevel) ?? "VII",
    academicYear: data.academic_year,
    alfaCount: data.alfa_count,
    lateCount: data.late_count,
    lastIncidentDate: data.last_incident_date,
  };
}
