import { apiSuccess, handleRouteError } from "@/core/api/response";
import { getNetriAdapter } from "@/core/data/netri-adapter";

// Endpoint publik super-ringan khusus daftar kelas (tanpa PII) untuk dropdown Portal Siswa
export async function GET() {
  try {
    const adapter = getNetriAdapter();
    const overview = await adapter.getSchoolOverview();

    const classes = overview.classes.map((c) => ({
      id: c.id,
      name: c.name,
      gradeLevel: c.gradeLevel,
    }));

    return apiSuccess({
      schoolName: overview.school.name,
      academicYear: overview.school.activeAcademicYear,
      semester: overview.school.activeSemester,
      classes,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}
