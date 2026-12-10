import type {
  GradeLevel,
  NetriAttendanceAlert,
  NetriClass,
  NetriSchool,
  NetriStudent,
  VerifiedStudentSession,
} from "@/contracts";
import { getBkSupabaseClient, isSupabaseMode } from "./supabase-admin";
import { FREE_TIER_BUDGET } from "@/core/config/free-tier-budget";
import {
  MOCK_ATTENDANCE_ALERTS,
  MOCK_NETRI_CLASSES,
  MOCK_NETRI_SCHOOL,
  MOCK_NETRI_STUDENTS,
} from "./mock-netri-seed";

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
    limit?: number
  ): Promise<{ items: NetriStudent[]; total: number }>;
  verifyStudentCredentials(
    nisnOrNis: string,
    birthDate: string
  ): Promise<VerifiedStudentSession | null>;
}

function maskNisn(nisn: string): string {
  if (nisn.length <= 4) return "****";
  return `${"*".repeat(nisn.length - 4)}${nisn.slice(-4)}`;
}

// Implementasi Mock untuk development lokal sebelum tabel asli Netri dihubungkan
export class MockNetriAdapter implements NetriDataAdapter {
  readonly mode = "mock" as const;

  async getSchoolOverview() {
    return {
      school: MOCK_NETRI_SCHOOL,
      classes: [...MOCK_NETRI_CLASSES],
      totalStudents: MOCK_NETRI_STUDENTS.length,
      attendanceAlerts: [...MOCK_ATTENDANCE_ALERTS],
    };
  }

  async listStudentsByClass(
    classId?: string,
    page = 1,
    limit = FREE_TIER_BUDGET.DEFAULT_PAGE_SIZE
  ) {
    const safeLimit = Math.min(limit, FREE_TIER_BUDGET.MAX_PAGE_SIZE);
    const filtered = classId
      ? MOCK_NETRI_STUDENTS.filter((s) => s.classId === classId)
      : [...MOCK_NETRI_STUDENTS];
    const start = (Math.max(1, page) - 1) * safeLimit;

    return {
      items: filtered.slice(start, start + safeLimit),
      total: filtered.length,
    };
  }

  async verifyStudentCredentials(
    nisnOrNis: string,
    birthDate: string
  ): Promise<VerifiedStudentSession | null> {
    const matched = MOCK_NETRI_STUDENTS.find(
      (s) =>
        s.isActive &&
        (s.nisn === nisnOrNis || s.nis === nisnOrNis) &&
        s.birthDate === birthDate
    );

    if (!matched) return null;

    return {
      studentId: matched.id,
      schoolId: matched.schoolId,
      classId: matched.classId,
      fullName: matched.fullName,
      className: matched.className,
      gradeLevel: matched.gradeLevel,
      nisnMasked: maskNisn(matched.nisn),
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
        .order("grade_level", { ascending: true })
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
        .limit(20),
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

    const classes: NetriClass[] = (classesRes.data ?? []).map((c) => ({
      id: c.id,
      schoolId: c.school_id,
      name: c.name,
      gradeLevel: c.grade_level as GradeLevel,
      academicYear: c.academic_year,
      homeroomTeacherName: c.homeroom_teacher_name,
      studentCount: c.student_count ?? 0,
    }));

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
    limit = FREE_TIER_BUDGET.DEFAULT_PAGE_SIZE
  ) {
    const supabase = this.getClient();
    const safeLimit = Math.min(limit, FREE_TIER_BUDGET.MAX_PAGE_SIZE);
    const from = (Math.max(1, page) - 1) * safeLimit;
    const to = from + safeLimit - 1;

    let query = supabase
      .from("v_netri_students")
      .select(
        "id, school_id, class_id, class_name, grade_level, nis, nisn, full_name, gender, birth_date, birth_place, religion, address, parent_name, parent_phone, photo_url, is_active",
        { count: "exact" }
      )
      .order("full_name", { ascending: true })
      .range(from, to);

    if (classId) {
      query = query.eq("class_id", classId);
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
    birthDate: string
  ): Promise<VerifiedStudentSession | null> {
    // Validasi defensif agar filter PostgREST tidak pernah menerima karakter selain angka
    if (!/^\d{5,20}$/.test(nisnOrNis)) {
      return null;
    }
    const supabase = this.getClient();
    const { data, error } = await supabase
      .from("v_netri_students")
      .select("id, school_id, class_id, class_name, grade_level, nisn, full_name, birth_date")
      .or(`nisn.eq.${nisnOrNis},nis.eq.${nisnOrNis}`)
      .eq("is_active", true)
      .limit(1)
      .maybeSingle();

    if (error) throw error;
    if (!data) return null;

    // Jika tanggal lahir sudah tersimpan di ekstensi BK, wajib cocok persis
    if (data.birth_date && data.birth_date !== birthDate) {
      return null;
    }

    return {
      studentId: data.id,
      schoolId: data.school_id,
      classId: data.class_id,
      fullName: data.full_name,
      className: data.class_name ?? "-",
      gradeLevel: (data.grade_level as GradeLevel) ?? "VII",
      nisnMasked: maskNisn(data.nisn ?? nisnOrNis),
    };
  }
}

export function getNetriAdapter(): NetriDataAdapter {
  if (isSupabaseMode()) {
    return new SupabaseNetriAdapter();
  }
  return new MockNetriAdapter();
}
