import type { CounselorProfile, NetriSchool, SchoolBkProfile } from "@/contracts";

export interface SchoolSettingsBundle {
  netriSchool: NetriSchool;
  schoolProfile: SchoolBkProfile;
  counselorProfile: CounselorProfile;
}

// Helper tunggal untuk memetakan data sekolah Netri + pengaturan BK menjadi kop & tanda tangan dokumen
export function buildDocumentMeta(bundle: SchoolSettingsBundle) {
  const { netriSchool, schoolProfile, counselorProfile } = bundle;
  const contactParts = [
    netriSchool.phone ? `Telp. ${netriSchool.phone}` : null,
    netriSchool.email ? `Email: ${netriSchool.email}` : null,
    netriSchool.website ?? null,
  ].filter(Boolean);

  return {
    kop: {
      agencyLine1: schoolProfile.agencyHeaderLine1,
      agencyLine2: schoolProfile.agencyHeaderLine2,
      schoolName: netriSchool.name,
      addressLine: netriSchool.address,
      contactLine: contactParts.join(" | "),
      agencyLogoDataUri: schoolProfile.agencyLogoDataUri,
      schoolLogoDataUri: schoolProfile.schoolLogoDataUri,
    },
    signature: {
      principalTitle: schoolProfile.principalTitleLabel,
      principalName: netriSchool.principalName ?? "-",
      principalNip: netriSchool.principalNip ?? "-",
      cityName: netriSchool.districtCity,
      counselorTitle: counselorProfile.signatureRoleLabel,
      counselorName: counselorProfile.fullNameWithTitle,
      counselorNip: counselorProfile.idNumber ?? "-",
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
