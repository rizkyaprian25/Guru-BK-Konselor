import { NextRequest } from "next/server";
import { z } from "zod";
import { CounselorProfileSchema, SchoolBkProfileSchema } from "@/contracts";
import { requireGuruSession } from "@/core/api/auth-guard";
import { apiSuccess, handleRouteError } from "@/core/api/response";
import { getNetriAdapter } from "@/core/data/netri-adapter";
import {
  getSchoolAndCounselorSettings,
  updateSchoolProfile,
} from "@/core/data/bk-store";

const SchoolSettingsUpdateSchema = z.object({
  schoolProfile: SchoolBkProfileSchema,
  counselorProfile: CounselorProfileSchema.optional(),
});

// Mengambil profil sekolah Netri digabung pengaturan kop, logo <=80KB, dan format cetak A4/F4
export async function GET(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    const adapter = getNetriAdapter();
    const [overview, settings] = await Promise.all([
      adapter.getSchoolOverview(),
      getSchoolAndCounselorSettings(),
    ]);

    return apiSuccess({
      netriSchool: overview.school,
      ...settings,
    });
  } catch (err) {
    return handleRouteError(err);
  }
}

async function handleSaveSchool(request: NextRequest) {
  try {
    const auth = await requireGuruSession(request);
    if (auth.response) return auth.response;

    const body: unknown = await request.json();
    const parsed = SchoolSettingsUpdateSchema.parse(body);
    const updated = await updateSchoolProfile(
      parsed.schoolProfile,
      parsed.counselorProfile
    );

    return apiSuccess(updated);
  } catch (err) {
    return handleRouteError(err);
  }
}

export async function PUT(request: NextRequest) {
  return handleSaveSchool(request);
}

export async function PATCH(request: NextRequest) {
  return handleSaveSchool(request);
}
