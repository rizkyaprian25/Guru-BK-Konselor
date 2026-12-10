import type { CounselorProfile, NetriSchool, SchoolBkProfile } from "@/contracts";

export interface SchoolSettingsBundle {
  netriSchool: NetriSchool;
  schoolProfile: SchoolBkProfile;
  counselorProfile: CounselorProfile;
}

export const DEFAULT_AGENCY_LOGO_WEBP = "/logos/logo-kab-bogor.webp";
export const DEFAULT_SCHOOL_LOGO_WEBP = "/logos/logo-smpn3-cibungbulang.webp";
export const DEFAULT_AGENCY_LOGO_PNG = "/logos/logo-kab-bogor.png";
export const DEFAULT_SCHOOL_LOGO_PNG = "/logos/logo-smpn3-cibungbulang.png";

// Helper tunggal pemetaan data Netri SMS + profil BK menjadi Kop Surat Tata Naskah Dinas Pemkab Bogor
export function buildDocumentMeta(bundle: SchoolSettingsBundle) {
  const { netriSchool, schoolProfile, counselorProfile } = bundle;
  const cleanPhone =
    netriSchool.phone && netriSchool.phone.trim() !== "-" && netriSchool.phone.trim().length > 2
      ? `Telp. ${netriSchool.phone.trim()}`
      : null;
  const cleanEmail =
    netriSchool.email && netriSchool.email.trim() !== "-"
      ? `Email: ${netriSchool.email.trim()}`
      : null;
  const cleanWebsite =
    netriSchool.website && netriSchool.website.trim() !== "-"
      ? netriSchool.website.trim()
      : null;

  const contactParts = [
    netriSchool.npsn ? `NPSN: ${netriSchool.npsn}` : null,
    cleanPhone,
    cleanEmail,
    cleanWebsite,
  ].filter(Boolean);

  // Gunakan Cibungbulang sebagai tempat penetapan surat bila districtCity berisi "Kabupaten Bogor"
  const rawCity = netriSchool.districtCity?.trim() || "Cibungbulang";
  const signCity = rawCity.toLowerCase().includes("bogor")
    ? "Cibungbulang"
    : rawCity;

  return {
    kop: {
      agencyLine1: schoolProfile.agencyHeaderLine1 || "PEMERINTAH KABUPATEN BOGOR",
      agencyLine2: schoolProfile.agencyHeaderLine2 || "DINAS PENDIDIKAN",
      schoolName: netriSchool.name,
      addressLine: netriSchool.address,
      contactLine: contactParts.join("  |  "),
      agencyLogoDataUri: schoolProfile.agencyLogoDataUri || DEFAULT_AGENCY_LOGO_WEBP,
      schoolLogoDataUri: schoolProfile.schoolLogoDataUri || DEFAULT_SCHOOL_LOGO_WEBP,
    },
    signature: {
      principalTitle:
        schoolProfile.principalTitleLabel || "Kepala SMP Negeri 3 Cibungbulang",
      principalName: netriSchool.principalName ?? "Dra. Juwariyah, M.Pd",
      principalNip: netriSchool.principalNip ?? "-",
      cityName: signCity,
      counselorTitle:
        counselorProfile.signatureRoleLabel || "Guru Bimbingan dan Konseling",
      counselorName:
        counselorProfile.fullNameWithTitle || "Nika Musrifah, S.Pd",
      counselorIdLabel: counselorProfile.idType || "NIP",
      counselorNip: counselorProfile.idNumber?.trim() || "-",
    },
    printSettings: schoolProfile.printSettings,
  };
}

export function formatIndonesianDate(dateStr: string): string {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return new Intl.DateTimeFormat("id-ID", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(d);
}
