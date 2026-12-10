import type {
  GradeLevel,
  NetriAttendanceAlert,
  NetriClass,
  NetriSchool,
  NetriStudent,
  VerifiedStudentSession,
} from "@/contracts";
import { FREE_TIER_BUDGET } from "@/core/config/free-tier-budget";
import { sortNetriClasses } from "@/core/domain/class-order";
import {
  getActiveNetriSchool,
  getBkSupabaseClient,
  isSupabaseMode,
} from "./supabase-admin";
import {
  MOCK_ATTENDANCE_ALERTS,
  MOCK_NETRI_CLASSES,
  MOCK_NETRI_SCHOOL,
  MOCK_NETRI_STUDENTS,
} from "./mock-netri-seed";

export interface StudentCredentialCheckInput {
  classId?: string;
  birthDate?: string;
}

// Antarmuka tunggal Adapter Netri SMS (memungkinkan perpindahan mulus dari Mock ke Supabase Views)
export interface NetriDataAdapter {
  readonly mode: "mock" | "supabase";
  getSchoolOverview(): Promise<{
    school: NetriSchool;
    classes: NetriClass[];
    totalStudents: number;
    attendanceAlerts: NetriAttendanceAlert[];
  }>;
  listStudentsByClass(
    classId?: string,
    page?: number,
    limit?: number,
    search?: string
  ): Promise<{ items: NetriStudent[]; total: number }>;
  verifyStudentCredentials(
    nisnOrNis: string,
    criteria: string | StudentCredentialCheckInput
  ): Promise<VerifiedStudentSession | null>;
}

function maskNisn(nisn: string): string {
  if (nisn.length <= 4) return "****";
  return `${"*".repeat(nisn.length - 4)}${nisn.slice(-4)}`;
}

function sanitizePostgrestSearch(raw?: string): string {
  if (!raw) return "";
  // Hapus karakter operator PostgREST (. , ( ) * %) agar aman dipakai pada filter .or()
  return raw.replace(/[.,()*%\\]/g, " ").trim().slice(0, 80);
}

// Implementasi Mock untuk development lokal sebelum tabel asli Netri dihubungkan
export class MockNetriAdapter implements NetriDataAdapter {
  readonly mode = "mock" as const;

  async getSchoolOverview() {
    return {
      school: MOCK_NETRI_SCHOOL,
      classes: sortNetriClasses(MOCK_NETRI_CLASSES),
      totalStudents: MOCK_NETRI_STUDENTS.length,
      attendanceAlerts: [...MOCK_ATTENDANCE_ALERTS],
    };
  }

  async listStudentsByClass(
    classId?: string,
    page = 1,
    limit = FREE_TIER_BUDGET.DEFAULT_PAGE_SIZE,
    search?: string
  ) {
    const safeLimit = Math.min(limit, FREE_TIER_BUDGET.MAX_PAGE_SIZE);
    const q = (search ?? "").trim().toLowerCase();
    const filtered = MOCK_NETRI_STUDENTS.filter((s) => {
      if (classId && s.classId !== classId) return false;
      if (!q) return true;
      return (
        s.fullName.toLowerCase().includes(q) ||
        (s.nis ?? "").toLowerCase().includes(q) ||
        s.nisn.toLowerCase().includes(q)
      );
    });
    const start = (Math.max(1, page) - 1) * safeLimit;

    return {
      items: filtered.slice(start, start + safeLimit),
      total: filtered.length,
    };
  }

  async verifyStudentCredentials(
    nisnOrNis: string,
    criteria: string | StudentCredentialCheckInput
  ): Promise<VerifiedStudentSession | null> {
    const opts: StudentCredentialCheckInput =
      typeof criteria === "string" ? { birthDate: criteria } : criteria;

    const matched = MOCK_NETRI_STUDENTS.find((s) => {
      if (!s.isActive) return false;
      if (s.nisn !== nisnOrNis && s.nis !== nisnOrNis) return false;
      if (opts.classId && s.classId !== opts.classId) return false;
      if (opts.birthDate && s.birthDate && s.birthDate !== opts.birthDate) return false;
      return Boolean(opts.classId || opts.birthDate);
    });

    if (!matched) return null;

    return {
      studentId: matched.id,
      schoolId: matched.schoolId,
      classId: matched.classId,
      fullName: matched.fullName,
      className: matched.className,
      gradeLevel: matched.gradeLevel,
      nisnMasked: maskNisn(matched.nis ?? matched.nisn),
    };
  }
}

// Implementasi produksi membaca Read-Only Adapter Views di schema `bk`
// Memakai proyeksi kolom eksplisit (zero `SELECT *`) & tanpa WebSocket Realtime agar hemat egress Supabase
export class SupabaseNetriAdapter implements NetriDataAdapter {
  readonly mode = "supabase" as const;

  private getClient() {
    return getBkSupabaseClient();
  }

  async getSchoolOverview() {
    const supabase = this.getClient();

    const [schoolRes, classesRes, countRes, alertsRes] = await Promise.all([
      supabase
        .from("v_netri_schools")
        .select(
          "id, npsn, name, level, district_city, address, phone, email, website, principal_name, principal_nip, active_academic_year, active_semester"
        )
        .limit(1)
        .single(),
      supabase
        .from("v_netri_classes")
        .select(
          "id, school_id, name, grade_level, academic_year, homeroom_teacher_name, student_count"
        )
        .order("name", { ascending: true }),
      supabase
        .from("v_netri_students")
        .select("id", { count: "exact", head: true }),
      supabase
        .from("v_netri_attendance_alerts")
        .select(
          "student_id, school_id, class_id, full_name, class_name, grade_level, academic_year, alfa_count, late_count, last_incident_date"
        )
        .order("alfa_count", { ascending: false })
        .limit(50),
    ]);

    if (schoolRes.error) throw schoolRes.error;
    if (classesRes.error) throw classesRes.error;
    if (alertsRes.error) throw alertsRes.error;

    const s = schoolRes.data;
    const school: NetriSchool = {
      id: s.id,
      npsn: s.npsn,
      name: s.name,
      level: s.level,
      districtCity: s.district_city,
      address: s.address,
      phone: s.phone,
      email: s.email,
      website: s.website,
      principalName: s.principal_name,
      principalNip: s.principal_nip,
      activeAcademicYear: s.active_academic_year,
      activeSemester: s.active_semester === "GENAP" ? "GENAP" : "GANJIL",
    };

    const classes: NetriClass[] = sortNetriClasses(
      (classesRes.data ?? []).map((c) => ({
        id: c.id,
        schoolId: c.school_id,
        name: c.name,
        gradeLevel: c.grade_level as GradeLevel,
        academicYear: c.academic_year,
        homeroomTeacherName: c.homeroom_teacher_name,
        studentCount: c.student_count ?? 0,
      }))
    );

    const attendanceAlerts: NetriAttendanceAlert[] = (alertsRes.data ?? []).map(
      (a) => ({
        studentId: a.student_id,
        schoolId: a.school_id,
        classId: a.class_id,
        fullName: a.full_name,
        className: a.class_name,
        gradeLevel: a.grade_level as GradeLevel,
        academicYear: a.academic_year,
        alfaCount: a.alfa_count,
        lateCount: a.late_count,
        lastIncidentDate: a.last_incident_date,
      })
    );

    return {
      school,
      classes,
      totalStudents: countRes.count ?? 0,
      attendanceAlerts,
    };
  }

  async listStudentsByClass(
    classId?: string,
    page = 1,
    limit = FREE_TIER_BUDGET.DEFAULT_PAGE_SIZE,
    search?: string
  ) {
    const supabase = this.getClient();
    const safeLimit = Math.min(limit, FREE_TIER_BUDGET.MAX_PAGE_SIZE);
    const from = (Math.max(1, page) - 1) * safeLimit;
    const to = from + safeLimit - 1;
    const cleanSearch = sanitizePostgrestSearch(search);

    let query = supabase
      .from("v_netri_students")
      .select(
        "id, school_id, class_id, class_name, grade_level, nis, nisn, full_name, gender, birth_date, birth_place, religion, address, parent_name, parent_phone, photo_url, is_active",
        { count: "exact" }
      )
      .order("class_name", { ascending: true })
      .order("full_name", { ascending: true })
      .range(from, to);

    if (classId) {
      query = query.eq("class_id", classId);
    }

    if (cleanSearch.length > 0) {
      query = query.or(
        `full_name.ilike.%${cleanSearch}%,nis.ilike.%${cleanSearch}%,nisn.ilike.%${cleanSearch}%`
      );
    }

    const { data, count, error } = await query;

    if (error) throw error;

    const items: NetriStudent[] = (data ?? []).map((st) => ({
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

    return { items, total: count ?? items.length };
  }

  async verifyStudentCredentials(
    nisnOrNis: string,
    criteria: string | StudentCredentialCheckInput
  ): Promise<VerifiedStudentSession | null> {
    if (!/^\d{4,20}$/.test(nisnOrNis)) {
      return null;
    }

    const opts: StudentCredentialCheckInput =
      typeof criteria === "string" ? { birthDate: criteria } : criteria;
    if (!opts.classId && !opts.birthDate) {
      return null;
    }

    const supabase = this.getClient();
    let query = supabase
      .from("v_netri_students")
      .select(
        "id, school_id, class_id, class_name, grade_level, nis, nisn, full_name, birth_date"
      )
      .or(`nisn.eq.${nisnOrNis},nis.eq.${nisnOrNis}`)
      .eq("is_active", true);

    if (opts.classId) {
      query = query.eq("class_id", opts.classId);
    }

    const { data, error } = await query.limit(1).maybeSingle();

    if (error) throw error;
    if (!data) return null;

    // Jika siswa sudah punya birth_date di ekstensi BK dan tanggal lahir dikirim, wajib cocok
    if (opts.birthDate && data.birth_date && data.birth_date !== opts.birthDate) {
      return null;
    }

    return {
      studentId: data.id,
      schoolId: data.school_id,
      classId: data.class_id,
      fullName: data.full_name,
      className: data.class_name ?? "-",
      gradeLevel: (data.grade_level as GradeLevel) ?? "VII",
      nisnMasked: maskNisn(data.nis ?? data.nisn ?? nisnOrNis),
    };
  }
}

export function getNetriAdapter(): NetriDataAdapter {
  if (isSupabaseMode()) {
    return new SupabaseNetriAdapter();
  }
  return new MockNetriAdapter();
}
