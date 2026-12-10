"use client";

import { useEffect, useMemo, useState } from "react";
import { Check, Edit3, FileWarning, Plus, ShieldAlert, Trash2, TrendingUp, X } from "lucide-react";
import type {
  EscalationLevel,
  NetriClass,
  NetriStudent,
  PaperSize,
  WarningLetterType,
} from "@/contracts";
import type { DecryptedCaseRecord, StoredWarningLetter } from "@/core/data/bk-store";
import { enqueueOfflineMutation } from "@/core/offline/idb-queue";
import { cachedFetchJson } from "@/core/offline/client-cache";
import {
  buildDocumentMeta,
  formatIndonesianDate,
  type SchoolSettingsBundle,
} from "@/core/documents/kop-helper";
import {
  PaperPreview,
  type DocumentSignatureLayout,
  type LetterMetaItem,
} from "@/components/documents/paper-preview";
import {
  exportDocumentToDocx,
  type PaperOrientation,
} from "@/core/documents/docx-exporter";
import { PageHeader } from "@/components/ui/page-header";
import { StudentPicker } from "@/components/ui/student-picker";
import { useToast } from "@/components/ui/toast-provider";
import {
  EmptyState,
  ErrorState,
  LoadingSkeleton,
  OfflineStatusBanner,
} from "@/components/ui/screen-states";

const ESCALATION_LABELS: Record<EscalationLevel, string> = {
  pembinaan_lisan: "1. Pembinaan Lisan",
  surat_perjanjian: "2. Surat Perjanjian",
  sp1: "3. SP 1",
  sp2: "4. SP 2",
  sp3: "5. SP 3",
};

const LETTER_TYPE_LABELS: Record<WarningLetterType, string> = {
  panggilan_ortu: "Surat Panggilan Orang Tua / Wali",
  surat_perjanjian: "Surat Perjanjian Peserta Didik",
  sp1: "Surat Peringatan I (SP 1)",
  sp2: "Surat Peringatan II (SP 2)",
  sp3: "Surat Peringatan III (SP 3)",
};

interface LetterTemplateData {
  title: string;
  subtitle: string;
  hal: string;
  signatureLayout: DocumentSignatureLayout;
  extraSigners?: {
    studentName?: string;
    parentName?: string;
  };
  tembusan?: string[];
  paragraphs: Array<{ heading?: string; body: string }>;
  table: { headers: string[]; rows: string[][] };
}

function buildOfficialLetterContent(
  letter: StoredWarningLetter,
  homeroomTeacherName?: string | null
): LetterTemplateData {
  const waliLabel = homeroomTeacherName
    ? `Wali Kelas ${letter.className} (${homeroomTeacherName})`
    : `Wali Kelas ${letter.className}`;
  const issuedStr = formatIndonesianDate(letter.issuedDate);
  const nisDisplay = letter.studentNis || "Terdaftar di Netri SMS";
  const parentDisplay =
    letter.parentName?.trim() || `Orang Tua / Wali dari ${letter.studentName}`;
  const addressDisplay =
    letter.parentAddress?.trim() || "Kecamatan Cibungbulang, Kabupaten Bogor";

  const identityRows: string[][] = [
    ["Nama Peserta Didik", letter.studentName],
    ["Nomor Induk Siswa (NIS)", nisDisplay],
    ["Kelas", letter.className],
    ["Tanggal Diterbitkan", issuedStr],
  ];

  if (letter.letterType === "panggilan_ortu") {
    const apptDate = letter.appointmentDatetime
      ? new Intl.DateTimeFormat("id-ID", {
          weekday: "long",
          day: "numeric",
          month: "long",
          year: "numeric",
        }).format(new Date(letter.appointmentDatetime))
      : issuedStr;
    const apptTime = letter.appointmentDatetime
      ? new Intl.DateTimeFormat("id-ID", {
          hour: "2-digit",
          minute: "2-digit",
        }).format(new Date(letter.appointmentDatetime)) + " WIB"
      : "09.00 WIB s.d. selesai";
    const apptLocation =
      letter.appointmentLocation?.trim() ||
      "Ruang Bimbingan dan Konseling SMP Negeri 3 Cibungbulang";

    return {
      title: "SURAT PANGGILAN ORANG TUA / WALI PESERTA DIDIK",
      subtitle: "Undangan Konsultasi Pendidikan & Pembinaan Bersama",
      hal: "Undangan Pertemuan Orang Tua / Wali Peserta Didik",
      signatureLayout: "standard",
      paragraphs: [
        {
          body: `Kepada Yth. Bapak/Ibu ${parentDisplay} (${addressDisplay}), di tempat.`,
        },
        {
          body: "Dengan hormat, dalam rangka sinergi pembinaan perkembangan akademik, karakter, dan kehadiran peserta didik di SMP Negeri 3 Cibungbulang (pendekatan pembinaan edukatif tanpa sistem poin pelanggaran), kami mengundang Bapak/Ibu untuk hadir pada:",
        },
        {
          heading: "Pokok Pembahasan & Keperluan Pertemuan",
          body: letter.reasonSummary,
        },
        {
          body: "Mengingat pentingnya hal tersebut demi kebaikan dan kelancaran belajar putra/putri Bapak/Ibu, kami sangat mengharapkan kehadiran Bapak/Ibu tepat pada waktunya. Atas perhatian dan kerja samanya, kami ucapkan terima kasih.",
        },
      ],
      table: {
        headers: ["Rincian Data & Jadwal Pertemuan", "Keterangan Resmi"],
        rows: [
          ...identityRows,
          ["Nama Orang Tua / Wali", parentDisplay],
          ["Hari / Tanggal Pertemuan", apptDate],
          ["Waktu Pertemuan", apptTime],
          ["Tempat Pertemuan", apptLocation],
        ],
      },
      tembusan: [waliLabel, "Arsip Bimbingan dan Konseling"],
    };
  }

  if (letter.letterType === "surat_perjanjian") {
    return {
      title: "SURAT PERJANJIAN PEMBINAAN PESERTA DIDIK",
      subtitle: "Komitmen Perbaikan Perilaku & Kedisiplinan Berbasis Edukatif (Non-Poin)",
      hal: "Surat Perjanjian Pembinaan Peserta Didik",
      signatureLayout: "four_party",
      extraSigners: {
        studentName: letter.studentName,
        parentName: parentDisplay,
      },
      paragraphs: [
        {
          body: "Pada hari ini, dengan penuh kesadaran dan tanggung jawab bersama antara peserta didik, orang tua/wali, serta pihak sekolah melalui layanan Bimbingan dan Konseling SMP Negeri 3 Cibungbulang, disepakati komitmen pembinaan berikut:",
        },
        {
          heading: "Latar Belakang & Catatan Pembinaan",
          body: letter.reasonSummary,
        },
        {
          heading: "Pasal-Pasal Komitmen Peserta Didik",
          body: "1. Peserta didik bersedia mengikuti program pendampingan dan konseling terjadwal bersama Guru BK dan Wali Kelas.\n2. Peserta didik berkomitmen menaati tata tertib SMP Negeri 3 Cibungbulang, menjaga kehadiran, serta tidak mengulangi perilaku yang menghambat proses belajar.\n3. Orang tua/wali bersedia memantau perkembangan putra/putrinya di rumah dan menjalin komunikasi berkala dengan sekolah.\n4. Apabila di kemudian hari diperlukan pendampingan lanjutan, sekolah akan menempuh langkah pembinaan berjenjang sesuai Permendikbud No. 111 Tahun 2014.",
        },
      ],
      table: {
        headers: ["Identitas Pihak Terkait", "Keterangan"],
        rows: [
          ...identityRows,
          ["Nama Orang Tua / Wali", parentDisplay],
          ["Alamat Orang Tua / Wali", addressDisplay],
        ],
      },
      tembusan: [waliLabel, "Orang Tua / Wali Peserta Didik", "Arsip BK"],
    };
  }

  const spLevelLabel =
    letter.letterType === "sp1"
      ? "I (PERTAMA)"
      : letter.letterType === "sp2"
        ? "II (KEDUA)"
        : "III (KETIGA)";

  return {
    title: `SURAT PERINGATAN ${spLevelLabel}`,
    subtitle: "Pembinaan Kedisiplinan & Pendampingan Khusus (Non-Poin)",
    hal: `Pemberitahuan Pembinaan Khusus — Surat Peringatan ${spLevelLabel}`,
    signatureLayout: "standard",
    paragraphs: [
      {
        body: `Kepada Yth. Bapak/Ibu ${parentDisplay} (${addressDisplay}), di tempat.`,
      },
      {
        body: `Berdasarkan catatan layanan Bimbingan dan Konseling serta koordinasi bersama Wali Kelas di SMP Negeri 3 Cibungbulang, dengan ini sekolah menyampaikan Surat Peringatan ${spLevelLabel} kepada peserta didik yang identitasnya tercantum pada tabel di bawah ini.`,
      },
      {
        heading: "Dasar Pertimbangan & Ringkasan Permasalahan",
        body: letter.reasonSummary,
      },
      {
        heading: "Tindak Lanjut Pembinaan",
        body: "SMP Negeri 3 Cibungbulang menerapkan pendekatan pembinaan edukatif dan pemulihan karakter (tanpa sistem poin pelanggaran). Peserta didik diwajibkan mengikuti sesi konseling tindak lanjut bersama Guru BK, dan orang tua/wali diharapkan turut mendampingi perbaikan perilaku selama masa pemantauan berlangsung.",
      },
    ],
    table: {
      headers: ["Identitas Peserta Didik", "Keterangan"],
      rows: [
        ...identityRows,
        ["Tingkat Pembinaan", `Surat Peringatan ${spLevelLabel}`],
        ["Nama Orang Tua / Wali", parentDisplay],
      ],
    },
    tembusan: [
      waliLabel,
      "Orang Tua / Wali Peserta Didik",
      "Arsip Bimbingan dan Konseling",
    ],
  };
}

export default function KasusSuratPage() {
  const toast = useToast();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [classes, setClasses] = useState<NetriClass[]>([]);
  const [cases, setCases] = useState<DecryptedCaseRecord[]>([]);
  const [letters, setLetters] = useState<StoredWarningLetter[]>([]);
  const [schoolMeta, setSchoolMeta] = useState<ReturnType<typeof buildDocumentMeta> | null>(
    null
  );
  const [selectedLetterId, setSelectedLetterId] = useState<string>("");

  // State form catat kasus
  const [caseStudent, setCaseStudent] = useState<NetriStudent | null>(null);
  const [incidentDate, setIncidentDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [caseCategory, setCaseCategory] = useState("Kehadiran & Kedisiplinan");
  const [chronology, setChronology] = useState("");
  const [escalationLevel, setEscalationLevel] =
    useState<EscalationLevel>("pembinaan_lisan");
  const [savingCase, setSavingCase] = useState(false);

  // State form terbit surat
  const [caseRecordId, setCaseRecordId] = useState("");
  const [letterStudent, setLetterStudent] = useState<NetriStudent | null>(null);
  const [letterType, setLetterType] = useState<WarningLetterType>("panggilan_ortu");
  const [issuedDate, setIssuedDate] = useState(() =>
    new Date().toISOString().slice(0, 10)
  );
  const [appointmentLocal, setAppointmentLocal] = useState("");
  const [appointmentLocation, setAppointmentLocation] = useState(
    "Ruang Bimbingan dan Konseling SMP Negeri 3 Cibungbulang"
  );
  const [parentName, setParentName] = useState("");
  const [parentAddress, setParentAddress] = useState("");
  const [reasonSummary, setReasonSummary] = useState("");
  const [savingLetter, setSavingLetter] = useState(false);
  const [formTab, setFormTab] = useState<"catat" | "surat" | "arsip">("catat");

  // State Edit & Hapus Kasus (Nama/NIS siswa tetap terkunci)
  const [editingCaseId, setEditingCaseId] = useState<string | null>(null);
  const [editCaseDate, setEditCaseDate] = useState("");
  const [editCaseCategory, setEditCaseCategory] = useState("");
  const [editCaseEscalation, setEditCaseEscalation] =
    useState<EscalationLevel>("pembinaan_lisan");
  const [editCaseStatus, setEditCaseStatus] =
    useState<"aktif" | "dipantau" | "selesai">("aktif");
  const [editCaseChronology, setEditCaseChronology] = useState("");
  const [savingCaseEdit, setSavingCaseEdit] = useState(false);
  const [confirmDeleteCaseId, setConfirmDeleteCaseId] = useState<string | null>(null);
  const [deletingCaseId, setDeletingCaseId] = useState<string | null>(null);

  // State Edit & Hapus Surat Resmi (Nama/NIS siswa tetap terkunci)
  const [editingLetterId, setEditingLetterId] = useState<string | null>(null);
  const [editLetterType, setEditLetterType] = useState<WarningLetterType>("panggilan_ortu");
  const [editLetterIssuedDate, setEditLetterIssuedDate] = useState("");
  const [editLetterParentName, setEditLetterParentName] = useState("");
  const [editLetterParentAddress, setEditLetterParentAddress] = useState("");
  const [editLetterApptLocal, setEditLetterApptLocal] = useState("");
  const [editLetterApptLoc, setEditLetterApptLoc] = useState("");
  const [editLetterReason, setEditLetterReason] = useState("");
  const [savingLetterEdit, setSavingLetterEdit] = useState(false);
  const [confirmDeleteLetterId, setConfirmDeleteLetterId] = useState<string | null>(null);
  const [deletingLetterId, setDeletingLetterId] = useState<string | null>(null);

  async function loadAll() {
    setLoading(true);
    setError(null);
    try {
      const [overviewJson, casesRes, schoolJson] = await Promise.all([
        cachedFetchJson<{
          success: boolean;
          data?: { classes?: NetriClass[] };
        }>("/api/v1/netri/overview"),
        fetch("/api/v1/cases"),
        cachedFetchJson<{
          success: boolean;
          data?: SchoolSettingsBundle;
        }>("/api/v1/school"),
      ]);
      const casesJson = await casesRes.json();

      if (!casesJson.success) {
        throw new Error(casesJson.error?.message || "Gagal memuat data kasus.");
      }

      if (overviewJson.success && overviewJson.data) {
        setClasses(overviewJson.data.classes ?? []);
      }

      const loadedCases: DecryptedCaseRecord[] = casesJson.data.cases ?? [];
      const loadedLetters: StoredWarningLetter[] = casesJson.data.letters ?? [];
      setCases(loadedCases);
      setLetters(loadedLetters);

      if (loadedCases.length > 0 && !caseRecordId) {
        setCaseRecordId(loadedCases[0].id);
        setLetterStudent({
          id: loadedCases[0].studentId,
          schoolId: "default",
          classId: loadedCases[0].classId,
          className: loadedCases[0].className,
          gradeLevel: "VII",
          nis: "",
          nisn: "",
          fullName: loadedCases[0].studentName,
          gender: "L",
          birthPlace: null,
          birthDate: null,
          religion: null,
          address: null,
          parentName: null,
          parentPhone: null,
          photoUrl: null,
          isActive: true,
        });
      }

      if (loadedLetters.length > 0 && !selectedLetterId) {
        setSelectedLetterId(loadedLetters[0].id);
      }

      if (schoolJson.success) {
        setSchoolMeta(buildDocumentMeta(schoolJson.data as SchoolSettingsBundle));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : "Gagal memuat modul kasus.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAll();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  function handleSelectCaseForLetter(nextCaseId: string) {
    setCaseRecordId(nextCaseId);
    const chosen = cases.find((c) => c.id === nextCaseId);
    if (chosen) {
      setLetterStudent({
        id: chosen.studentId,
        schoolId: "default",
        classId: chosen.classId,
        className: chosen.className,
        gradeLevel: "VII",
        nis: "",
        nisn: "",
        fullName: chosen.studentName,
        gender: "L",
        birthPlace: null,
        birthDate: null,
        religion: null,
        address: null,
        parentName: null,
        parentPhone: null,
        photoUrl: null,
        isActive: true,
      });
    }
  }

  async function handleCreateCase(e: React.FormEvent) {
    e.preventDefault();
    if (!caseStudent) {
      toast.error("Pilih peserta didik terlebih dahulu sebelum menyimpan catatan kasus.");
      return;
    }
    setSavingCase(true);
    const idempotencyKey = crypto.randomUUID();
    const payload = {
      studentId: caseStudent.id,
      classId: caseStudent.classId,
      incidentDate,
      caseCategory,
      chronology,
      escalationLevel,
      idempotencyKey,
    };

    try {
      const res = await fetch("/api/v1/cases", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.error?.message || "Gagal menyimpan catatan kasus.");
      }
      setChronology("");
      toast.success("Catatan kasus pembinaan tersimpan aman di arsip rahasia.");
      await loadAll();
    } catch (err) {
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        await enqueueOfflineMutation({
          endpoint: "/api/v1/cases",
          method: "POST",
          payload,
          idempotencyKey,
        });
        toast.info("Sedang offline: catatan kasus masuk antrean sinkronisasi lokal.");
      } else {
        toast.error(err instanceof Error ? err.message : "Gagal mencatat kasus.");
      }
    } finally {
      setSavingCase(false);
    }
  }

  async function handleEscalateCase(caseId: string, nextStatus?: "selesai") {
    try {
      const res = await fetch("/api/v1/cases", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id: caseId, followUpStatus: nextStatus }),
      });
      const json = await res.json();
      if (!json.success) throw new Error(json.error?.message || "Gagal memperbarui kasus.");
      toast.success(
        nextStatus === "selesai"
          ? "Kasus pembinaan ditandai selesai."
          : "Tahap pembinaan berhasil dieskalasi."
      );
      await loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal eskalasi kasus.");
    }
  }

  async function handleIssueLetter(e: React.FormEvent) {
    e.preventDefault();
    if (!caseRecordId || !letterStudent) {
      toast.error("Pilih kasus dan peserta didik untuk menerbitkan surat.");
      return;
    }

    setSavingLetter(true);
    const idempotencyKey = crypto.randomUUID();
    const payload = {
      caseRecordId,
      studentId: letterStudent.id,
      letterType,
      issuedDate,
      appointmentDatetime:
        letterType === "panggilan_ortu" && appointmentLocal
          ? new Date(appointmentLocal).toISOString()
          : undefined,
      appointmentLocation:
        letterType === "panggilan_ortu" && appointmentLocation.trim()
          ? appointmentLocation.trim()
          : undefined,
      parentName: parentName.trim() || undefined,
      parentAddress: parentAddress.trim() || undefined,
      reasonSummary,
      idempotencyKey,
    };

    try {
      const res = await fetch("/api/v1/letters", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const json = await res.json();
      if (!json.success) {
        throw new Error(json.error?.message || "Gagal menerbitkan surat resmi.");
      }
      setReasonSummary("");
      setSelectedLetterId(json.data.id);
      toast.success(`Surat resmi nomor ${json.data.letterNumber} berhasil diterbitkan.`);
      await loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menerbitkan surat.");
    } finally {
      setSavingLetter(false);
    }
  }

  function startEditCase(c: DecryptedCaseRecord) {
    setConfirmDeleteCaseId(null);
    setEditingCaseId(c.id);
    setEditCaseDate(c.incidentDate);
    setEditCaseCategory(c.caseCategory);
    setEditCaseEscalation(c.escalationLevel);
    setEditCaseStatus(c.followUpStatus);
    setEditCaseChronology(c.chronology);
  }

  async function handleSaveCaseEdit(id: string) {
    if (editCaseChronology.trim().length < 5) {
      toast.error("Kronologi & rencana pendampingan minimal 5 karakter.");
      return;
    }
    setSavingCaseEdit(true);
    try {
      const res = await fetch("/api/v1/cases", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          incidentDate: editCaseDate,
          caseCategory: editCaseCategory.trim(),
          escalationLevel: editCaseEscalation,
          followUpStatus: editCaseStatus,
          chronology: editCaseChronology.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message || "Gagal memperbarui kasus.");
      }
      setEditingCaseId(null);
      toast.success("Catatan kasus pembinaan berhasil diperbarui.");
      await loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memperbarui kasus.");
    } finally {
      setSavingCaseEdit(false);
    }
  }

  async function handleDeleteCase(id: string) {
    setDeletingCaseId(id);
    try {
      const res = await fetch(`/api/v1/cases?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message || "Gagal menghapus kasus.");
      }
      setConfirmDeleteCaseId(null);
      if (editingCaseId === id) setEditingCaseId(null);
      toast.success("Catatan kasus pembinaan berhasil dihapus.");
      await loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus kasus.");
    } finally {
      setDeletingCaseId(null);
    }
  }

  function startEditLetter(l: StoredWarningLetter) {
    setConfirmDeleteLetterId(null);
    setEditingLetterId(l.id);
    setEditLetterType(l.letterType);
    setEditLetterIssuedDate(l.issuedDate);
    setEditLetterParentName(l.parentName ?? "");
    setEditLetterParentAddress(l.parentAddress ?? "");
    setEditLetterApptLocal(
      l.appointmentDatetime
        ? new Date(
            new Date(l.appointmentDatetime).getTime() -
              new Date(l.appointmentDatetime).getTimezoneOffset() * 60_000
          )
            .toISOString()
            .slice(0, 16)
        : ""
    );
    setEditLetterApptLoc(l.appointmentLocation ?? "Ruang Bimbingan dan Konseling");
    setEditLetterReason(l.reasonSummary);
  }

  async function handleSaveLetterEdit(id: string) {
    if (editLetterReason.trim().length < 5) {
      toast.error("Uraian alasan & keperluan surat minimal 5 karakter.");
      return;
    }
    setSavingLetterEdit(true);
    try {
      const res = await fetch("/api/v1/letters", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id,
          letterType: editLetterType,
          issuedDate: editLetterIssuedDate,
          parentName: editLetterParentName.trim() || null,
          parentAddress: editLetterParentAddress.trim() || null,
          appointmentDatetime:
            editLetterType === "panggilan_ortu" && editLetterApptLocal
              ? new Date(editLetterApptLocal).toISOString()
              : null,
          appointmentLocation:
            editLetterType === "panggilan_ortu"
              ? editLetterApptLoc.trim() || null
              : null,
          reasonSummary: editLetterReason.trim(),
        }),
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message || "Gagal memperbarui arsip surat.");
      }
      setEditingLetterId(null);
      toast.success("Arsip surat resmi berhasil diperbarui.");
      await loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal memperbarui surat.");
    } finally {
      setSavingLetterEdit(false);
    }
  }

  async function handleDeleteLetter(id: string) {
    setDeletingLetterId(id);
    try {
      const res = await fetch(`/api/v1/letters?id=${encodeURIComponent(id)}`, {
        method: "DELETE",
      });
      const json = await res.json();
      if (!res.ok || !json.success) {
        throw new Error(json.error?.message || "Gagal menghapus arsip surat.");
      }
      setConfirmDeleteLetterId(null);
      if (editingLetterId === id) setEditingLetterId(null);
      if (selectedLetterId === id) setSelectedLetterId("");
      toast.success("Arsip surat resmi berhasil dihapus.");
      await loadAll();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Gagal menghapus surat.");
    } finally {
      setDeletingLetterId(null);
    }
  }

  const selectedLetter = useMemo(
    () => letters.find((l) => l.id === selectedLetterId) ?? letters[0] ?? null,
    [letters, selectedLetterId]
  );

  const selectedHomeroomName = useMemo(() => {
    if (!selectedLetter) return null;
    const matchedClass = classes.find((c) => c.name === selectedLetter.className);
    return matchedClass?.homeroomTeacherName ?? null;
  }, [selectedLetter, classes]);

  const selectedTemplate = useMemo(
    () =>
      selectedLetter
        ? buildOfficialLetterContent(selectedLetter, selectedHomeroomName)
        : null,
    [selectedLetter, selectedHomeroomName]
  );

  const selectedLetterMeta: LetterMetaItem[] = useMemo(() => {
    if (!selectedLetter || !selectedTemplate) return [];
    return [
      { label: "Nomor", value: selectedLetter.letterNumber },
      { label: "Lampiran", value: "-" },
      { label: "Hal", value: selectedTemplate.hal },
    ];
  }, [selectedLetter, selectedTemplate]);

  async function handleExportLetterDocx(
    letter: StoredWarningLetter,
    paperSize?: PaperSize,
    cityAndDate?: string,
    orientation?: PaperOrientation
  ) {
    if (!schoolMeta) return;
    const matchedClass = classes.find((c) => c.name === letter.className);
    const tpl = buildOfficialLetterContent(letter, matchedClass?.homeroomTeacherName);
    await exportDocumentToDocx({
      filename: `${letter.letterType}_${letter.studentName.replace(/\s+/g, "_")}`,
      paperSize: paperSize ?? schoolMeta.printSettings.paperSize,
      orientation: orientation ?? "portrait",
      kop: {
        agencyLine1: schoolMeta.kop.agencyLine1,
        agencyLine2: schoolMeta.kop.agencyLine2,
        schoolName: schoolMeta.kop.schoolName,
        schoolAddress: schoolMeta.kop.addressLine,
        schoolContact: schoolMeta.kop.contactLine,
        agencyLogoDataUri: schoolMeta.kop.agencyLogoDataUri,
        schoolLogoDataUri: schoolMeta.kop.schoolLogoDataUri,
      },
      letterMeta: [
        { label: "Nomor", value: letter.letterNumber },
        { label: "Lampiran", value: "-" },
        { label: "Hal", value: tpl.hal },
      ],
      documentTitle: tpl.title,
      documentSubtitle: tpl.subtitle,
      blocks: [
        ...tpl.paragraphs.map((p) => ({
          type: "paragraph" as const,
          heading: p.heading,
          body: p.body,
        })),
        {
          type: "table" as const,
          headers: tpl.table.headers,
          rows: tpl.table.rows,
          keepTogether: true,
          columnWidthsPct: [38, 62],
        },
      ],
      signature: {
        principalTitle: schoolMeta.signature.principalTitle,
        principalName: schoolMeta.signature.principalName,
        principalNip: schoolMeta.signature.principalNip,
        cityAndDate:
          cityAndDate ||
          `${schoolMeta.signature.cityName}, ${formatIndonesianDate(letter.issuedDate)}`,
        counselorTitle: schoolMeta.signature.counselorTitle,
        counselorName: schoolMeta.signature.counselorName,
        counselorIdLabel: schoolMeta.signature.counselorIdLabel,
        counselorNip: schoolMeta.signature.counselorNip,
      },
      signatureLayout: tpl.signatureLayout,
      extraSigners: tpl.extraSigners,
      tembusan: tpl.tembusan,
    });
    toast.success("Berkas .docx surat resmi berhasil diunduh.");
  }

  return (
    <div className="space-y-6">
      <OfflineStatusBanner />

      <PageHeader
        title="Pembinaan Kasus & Surat Resmi BK"
        description="Catatan kasus rahasia berbasis pembinaan edukatif tanpa poin pelanggaran, disertai penerbitan Surat Panggilan, Surat Perjanjian, dan SP 1–3."
        badge="Pembinaan Non-Poin"
        guide={{
          title: "Alur Pembinaan Kasus & Penerbitan Surat",
          steps: [
            "Gunakan tab Catat Kasus untuk merekam kronologi kejadian dan tahap pembinaan awal.",
            "Pindah ke tab Buat Surat untuk menerbitkan Surat Panggilan Orang Tua, Perjanjian, atau SP 1–3 dengan tembusan otomatis ke Wali Kelas.",
            "Pilih arsip surat pada bagian Arsip Surat Diterbitkan di bawah formulir untuk pratinjau kop resmi serta unduh PDF atau Word.",
          ],
        }}
      />

      {loading && <LoadingSkeleton rows={4} />}
      {!loading && error && <ErrorState message={error} onRetry={loadAll} />}

      {!loading && !error && (
        <div className="space-y-6">
          {/* Card Formulir Lebar Penuh (Atas) */}
          <section className="space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="grid w-full max-w-xl grid-cols-3 gap-1.5 rounded-2xl border border-slate-200 bg-white p-1.5">
                {(
                  [
                    { key: "catat", label: "Catat Kasus" },
                    { key: "surat", label: "Buat Surat" },
                    { key: "arsip", label: `Kasus (${cases.length})` },
                  ] as const
                ).map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => setFormTab(t.key)}
                    className={`min-h-[44px] rounded-xl px-3 text-xs font-bold sm:text-sm ${
                      formTab === t.key
                        ? "bg-[var(--brand-primary)] text-white"
                        : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    {t.label}
                  </button>
                ))}
              </div>

              {letters.length > 0 && (
                <a
                  href="#arsip-surat-bk"
                  className="inline-flex min-h-[44px] items-center rounded-xl border border-slate-200 bg-white px-4 text-sm font-semibold text-[var(--brand-primary)] hover:bg-blue-50"
                >
                  Lihat Arsip &amp; Pratinjau ({letters.length}) ↓
                </a>
              )}
            </div>

            {formTab === "catat" && (
              <form
                onSubmit={handleCreateCase}
                className="w-full space-y-5 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 sm:p-6 shadow-xs"
              >
                <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-3">
                  <ShieldAlert className="h-4 w-4 text-amber-600" />
                  <h2 className="text-base font-bold text-slate-900">
                    Catat Kasus Pembinaan Baru
                  </h2>
                </div>

                  <StudentPicker
                    classes={classes}
                    value={caseStudent?.id ?? ""}
                    selectedStudent={caseStudent}
                    onSelect={setCaseStudent}
                    label="Peserta Didik Terkait"
                  />

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="flex flex-col gap-1.5 text-sm">
                      <span className="font-semibold text-slate-700">Tanggal Kejadian</span>
                      <input
                        type="date"
                        value={incidentDate}
                        onChange={(e) => setIncidentDate(e.target.value)}
                        required
                        className="min-h-[44px] w-full min-w-0 rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 px-3 text-sm text-slate-900 focus:border-[var(--brand-primary)] focus:bg-white focus:outline-none"
                      />
                    </label>
                    <label className="flex flex-col gap-1.5 text-sm">
                      <span className="font-semibold text-slate-700">Tahap Pembinaan</span>
                      <select
                        value={escalationLevel}
                        onChange={(e) =>
                          setEscalationLevel(e.target.value as EscalationLevel)
                        }
                        className="min-h-[44px] w-full min-w-0 rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 px-3 text-sm text-slate-900 focus:border-[var(--brand-primary)] focus:bg-white focus:outline-none"
                      >
                        {Object.entries(ESCALATION_LABELS).map(([k, v]) => (
                          <option key={k} value={k}>
                            {v}
                          </option>
                        ))}
                      </select>
                    </label>
                  </div>

                  <label className="flex flex-col gap-1.5 text-sm">
                    <span className="font-semibold text-slate-700">Kategori Masalah</span>
                    <input
                      value={caseCategory}
                      onChange={(e) => setCaseCategory(e.target.value)}
                      required
                      placeholder="Contoh: Kehadiran & Kedisiplinan"
                      className="min-h-[44px] w-full min-w-0 rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 px-3 text-sm text-slate-900 focus:border-[var(--brand-primary)] focus:bg-white focus:outline-none"
                    />
                  </label>

                  <label className="flex flex-col gap-1.5 text-sm">
                    <span className="font-semibold text-slate-700">
                      Kronologi &amp; Rencana Pendampingan (Rahasia)
                    </span>
                    <textarea
                      rows={4}
                      required
                      value={chronology}
                      onChange={(e) => setChronology(e.target.value)}
                      placeholder="Contoh: Siswa terlambat 3 kali dalam seminggu karena membantu keluarga..."
                      className="rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 p-3 text-sm leading-relaxed text-slate-900 focus:border-[var(--brand-primary)] focus:bg-white focus:outline-none"
                    />
                  </label>

                  <button
                    type="submit"
                    disabled={savingCase || !caseStudent}
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-amber-600 px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-amber-700 disabled:opacity-60"
                  >
                    <Plus className="h-4 w-4" />
                    {savingCase ? "Menyimpan..." : "Simpan Catatan Kasus"}
                  </button>
                </form>
              )}

              {formTab === "surat" && (
                <form
                  onSubmit={handleIssueLetter}
                  className="min-w-0 w-full space-y-4 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-4 sm:p-5 shadow-xs"
                >
                  <div className="flex items-center gap-2 border-b border-[var(--border-subtle)] pb-3">
                    <FileWarning className="h-4 w-4 text-rose-600" />
                    <h2 className="text-base font-bold text-slate-900">
                      Terbitkan Surat Resmi BK (421.3/...)
                    </h2>
                  </div>

                  <label className="flex flex-col gap-1.5 text-sm">
                    <span className="font-semibold text-slate-700">
                      Dasar Kasus Pembinaan
                    </span>
                    <select
                      value={caseRecordId}
                      onChange={(e) => handleSelectCaseForLetter(e.target.value)}
                      className="min-h-[44px] w-full min-w-0 rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 px-3 text-sm text-slate-900 focus:border-[var(--brand-primary)] focus:bg-white focus:outline-none"
                    >
                      {cases.length === 0 ? (
                        <option value="">Belum ada kasus tercatat</option>
                      ) : (
                        cases.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.studentName} ({c.className}) — {c.caseCategory}
                          </option>
                        ))
                      )}
                    </select>
                  </label>

                  <StudentPicker
                    classes={classes}
                    value={letterStudent?.id ?? ""}
                    selectedStudent={letterStudent}
                    onSelect={setLetterStudent}
                    label="Peserta Didik Penerima Surat"
                  />

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="flex flex-col gap-1.5 text-sm">
                      <span className="font-semibold text-slate-700">Jenis Surat Resmi</span>
                      <select
                        value={letterType}
                        onChange={(e) =>
                          setLetterType(e.target.value as WarningLetterType)
                        }
                        className="min-h-[44px] w-full min-w-0 rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 px-3 text-sm text-slate-900 focus:border-[var(--brand-primary)] focus:bg-white focus:outline-none"
                      >
                        {Object.entries(LETTER_TYPE_LABELS).map(([k, label]) => (
                          <option key={k} value={k}>
                            {label}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="flex flex-col gap-1.5 text-sm">
                      <span className="font-semibold text-slate-700">Tanggal Surat</span>
                      <input
                        type="date"
                        value={issuedDate}
                        onChange={(e) => setIssuedDate(e.target.value)}
                        required
                        className="min-h-[44px] w-full min-w-0 rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 px-3 text-sm text-slate-900 focus:border-[var(--brand-primary)] focus:bg-white focus:outline-none"
                      />
                    </label>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="flex flex-col gap-1.5 text-sm">
                      <span className="font-semibold text-slate-700">
                        Nama Orang Tua / Wali
                      </span>
                      <input
                        value={parentName}
                        onChange={(e) => setParentName(e.target.value)}
                        placeholder="Contoh: Bpk. Ahmad"
                        className="min-h-[44px] w-full min-w-0 rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 px-3 text-sm text-slate-900 focus:border-[var(--brand-primary)] focus:bg-white focus:outline-none"
                      />
                    </label>
                    <label className="flex flex-col gap-1.5 text-sm">
                      <span className="font-semibold text-slate-700">
                        Alamat Orang Tua / Wali
                      </span>
                      <input
                        value={parentAddress}
                        onChange={(e) => setParentAddress(e.target.value)}
                        placeholder="Contoh: Kp. Cemplang, Cibungbulang"
                        className="min-h-[44px] w-full min-w-0 rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 px-3 text-sm text-slate-900 focus:border-[var(--brand-primary)] focus:bg-white focus:outline-none"
                      />
                    </label>
                  </div>

                  {letterType === "panggilan_ortu" && (
                    <div className="grid gap-3 rounded-xl border border-blue-200/80 bg-blue-50/50 p-3 sm:grid-cols-2">
                      <label className="flex flex-col gap-1.5 text-sm">
                        <span className="font-semibold text-slate-700">
                          Jadwal Pertemuan
                        </span>
                        <input
                          type="datetime-local"
                          value={appointmentLocal}
                          onChange={(e) => setAppointmentLocal(e.target.value)}
                          className="min-h-[44px] rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900"
                        />
                      </label>
                      <label className="flex flex-col gap-1.5 text-sm">
                        <span className="font-semibold text-slate-700">
                          Lokasi Pertemuan
                        </span>
                        <input
                          value={appointmentLocation}
                          onChange={(e) => setAppointmentLocation(e.target.value)}
                          className="min-h-[44px] rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900"
                        />
                      </label>
                    </div>
                  )}

                  <label className="flex flex-col gap-1.5 text-sm">
                    <span className="font-semibold text-slate-700">
                      Uraian Alasan &amp; Keperluan Surat
                    </span>
                    <textarea
                      rows={3}
                      required
                      value={reasonSummary}
                      onChange={(e) => setReasonSummary(e.target.value)}
                      placeholder="Contoh: Konsultasi pendampingan kehadiran belajar semester ini..."
                      className="rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 p-3 text-sm leading-relaxed text-slate-900 focus:border-[var(--brand-primary)] focus:bg-white focus:outline-none"
                    />
                  </label>

                  <button
                    type="submit"
                    disabled={savingLetter || cases.length === 0 || !letterStudent}
                    className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-xl bg-[var(--brand-primary)] px-4 py-2 text-sm font-bold text-white transition-colors hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
                  >
                    {savingLetter ? "Menerbitkan..." : "Terbitkan Surat Resmi"}
                  </button>
                </form>
              )}

              {formTab === "arsip" && (
                <div className="space-y-3 rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-xs">
                  <div className="flex items-center justify-between">
                    <h2 className="text-base font-bold text-slate-900">
                      Rekap Kasus Berjalan ({cases.length})
                    </h2>
                    <span className="text-xs font-medium text-slate-500">
                      Klik eskalasi untuk naik tahap
                    </span>
                  </div>

                  {cases.length === 0 ? (
                    <EmptyState
                      title="Belum ada kasus pembinaan"
                      description="Gunakan tab Catat Kasus untuk mencatat pembinaan awal peserta didik."
                    />
                  ) : (
                    <div className="space-y-3">
                      {cases.map((c) => {
                        const isEditing = editingCaseId === c.id;
                        const isConfirming = confirmDeleteCaseId === c.id;
                        const isDeleting = deletingCaseId === c.id;
                        const childLettersCount = letters.filter(
                          (l) => l.caseRecordId === c.id
                        ).length;

                        return (
                          <div
                            key={c.id}
                            className="rounded-xl border border-[var(--border-subtle)] bg-slate-50/60 p-4 text-sm transition-colors hover:bg-white"
                          >
                            <div className="flex flex-wrap items-start justify-between gap-2">
                              <div>
                                <p className="font-bold text-slate-900">
                                  {c.studentName}{" "}
                                  <span className="font-normal text-slate-500">
                                    ({c.className})
                                  </span>
                                </p>
                                <p className="mt-0.5 text-xs text-slate-600">
                                  {c.caseCategory} • {formatIndonesianDate(c.incidentDate)}
                                </p>
                              </div>
                              <div className="flex flex-wrap items-center gap-2">
                                <span className="shrink-0 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-1 text-xs font-bold text-amber-800">
                                  {ESCALATION_LABELS[c.escalationLevel]}
                                </span>
                                <button
                                  type="button"
                                  disabled={isDeleting}
                                  onClick={() =>
                                    isEditing ? setEditingCaseId(null) : startEditCase(c)
                                  }
                                  className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                                >
                                  <Edit3 className="h-3.5 w-3.5" />
                                  {isEditing ? "Tutup Edit" : "Edit"}
                                </button>
                                <button
                                  type="button"
                                  disabled={isDeleting}
                                  onClick={() => {
                                    setEditingCaseId(null);
                                    setConfirmDeleteCaseId(isConfirming ? null : c.id);
                                  }}
                                  className="inline-flex min-h-[38px] items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                                >
                                  <Trash2 className="h-3.5 w-3.5" />
                                  Hapus
                                </button>
                              </div>
                            </div>

                            {isConfirming && (
                              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50/90 px-3.5 py-2.5 text-xs text-rose-950">
                                <span>
                                  Hapus catatan kasus <strong>{c.studentName}</strong>
                                  {childLettersCount > 0
                                    ? ` beserta ${childLettersCount} surat resminya`
                                    : ""}
                                  ?
                                </span>
                                <div className="flex items-center gap-2">
                                  <button
                                    type="button"
                                    disabled={isDeleting}
                                    onClick={() => setConfirmDeleteCaseId(null)}
                                    className="min-h-[36px] rounded-lg border border-slate-300 bg-white px-3 font-semibold text-slate-700"
                                  >
                                    Batal
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isDeleting}
                                    onClick={() => void handleDeleteCase(c.id)}
                                    className="min-h-[36px] rounded-lg bg-rose-600 px-3 font-semibold text-white hover:bg-rose-700"
                                  >
                                    {isDeleting ? "Menghapus..." : "Ya, Hapus"}
                                  </button>
                                </div>
                              </div>
                            )}

                            {isEditing ? (
                              <div className="mt-3 space-y-3 rounded-xl border border-blue-200 bg-white p-3.5">
                                <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                                  <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
                                    <span>Tanggal Kejadian</span>
                                    <input
                                      type="date"
                                      value={editCaseDate}
                                      onChange={(e) => setEditCaseDate(e.target.value)}
                                      className="min-h-[42px] rounded-lg border border-slate-300 bg-slate-50 px-2.5 text-sm font-normal text-slate-900"
                                    />
                                  </label>
                                  <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
                                    <span>Kategori Masalah</span>
                                    <input
                                      type="text"
                                      value={editCaseCategory}
                                      onChange={(e) => setEditCaseCategory(e.target.value)}
                                      className="min-h-[42px] rounded-lg border border-slate-300 bg-slate-50 px-2.5 text-sm font-normal text-slate-900"
                                    />
                                  </label>
                                  <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
                                    <span>Tahap Pembinaan</span>
                                    <select
                                      value={editCaseEscalation}
                                      onChange={(e) =>
                                        setEditCaseEscalation(e.target.value as EscalationLevel)
                                      }
                                      className="min-h-[42px] rounded-lg border border-slate-300 bg-slate-50 px-2.5 text-sm font-normal text-slate-900"
                                    >
                                      {Object.entries(ESCALATION_LABELS).map(([k, v]) => (
                                        <option key={k} value={k}>
                                          {v}
                                        </option>
                                      ))}
                                    </select>
                                  </label>
                                  <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
                                    <span>Status Tindak Lanjut</span>
                                    <select
                                      value={editCaseStatus}
                                      onChange={(e) =>
                                        setEditCaseStatus(
                                          e.target.value as "aktif" | "dipantau" | "selesai"
                                        )
                                      }
                                      className="min-h-[42px] rounded-lg border border-slate-300 bg-slate-50 px-2.5 text-sm font-normal text-slate-900"
                                    >
                                      <option value="aktif">Aktif</option>
                                      <option value="dipantau">Dipantau</option>
                                      <option value="selesai">Selesai</option>
                                    </select>
                                  </label>
                                </div>
                                <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
                                  <span>Kronologi &amp; Rencana Pendampingan (Rahasia)</span>
                                  <textarea
                                    rows={3}
                                    value={editCaseChronology}
                                    onChange={(e) => setEditCaseChronology(e.target.value)}
                                    className="rounded-lg border border-slate-300 bg-slate-50 p-2.5 text-sm font-normal text-slate-900"
                                  />
                                </label>
                                <div className="flex justify-end gap-2">
                                  <button
                                    type="button"
                                    onClick={() => setEditingCaseId(null)}
                                    className="min-h-[40px] rounded-lg border border-slate-300 px-3.5 text-xs font-semibold text-slate-700"
                                  >
                                    Batal
                                  </button>
                                  <button
                                    type="button"
                                    disabled={savingCaseEdit}
                                    onClick={() => void handleSaveCaseEdit(c.id)}
                                    className="inline-flex min-h-[40px] items-center gap-1 rounded-lg bg-[var(--brand-primary)] px-4 text-xs font-semibold text-white hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
                                  >
                                    <Check className="h-3.5 w-3.5" />
                                    {savingCaseEdit ? "Menyimpan..." : "Simpan Perubahan"}
                                  </button>
                                </div>
                              </div>
                            ) : (
                              <>
                                <p className="mt-2 text-sm leading-relaxed text-slate-700">
                                  {c.chronology}
                                </p>
                                <div className="mt-3 flex flex-wrap items-center gap-2">
                                  {c.followUpStatus !== "selesai" && (
                                    <>
                                      <button
                                        type="button"
                                        onClick={() => handleEscalateCase(c.id)}
                                        className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-white px-3 text-xs font-semibold text-slate-700 transition-colors hover:border-amber-400 hover:text-amber-800"
                                      >
                                        <TrendingUp className="h-3.5 w-3.5" />
                                        Naikkan Tahap
                                      </button>
                                      <button
                                        type="button"
                                        onClick={() => handleEscalateCase(c.id, "selesai")}
                                        className="inline-flex min-h-[40px] items-center rounded-lg border border-emerald-200 bg-emerald-50 px-3 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-100"
                                      >
                                        Tandai Selesai
                                      </button>
                                    </>
                                  )}
                                  {c.followUpStatus === "selesai" && (
                                    <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-bold text-emerald-800">
                                      Pembinaan Selesai
                                    </span>
                                  )}
                                </div>
                              </>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  )}
                </div>
              )}
            </section>

            {/* Bagian Bawah: Arsip Surat Diterbitkan + Pratinjau Cetak */}
            <section id="arsip-surat-bk" className="space-y-4">
              <div className="rounded-2xl border border-[var(--border-subtle)] bg-[var(--surface-card)] p-5 shadow-xs">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <p className="text-sm font-bold uppercase tracking-wide text-slate-700">
                    Arsip Surat Diterbitkan ({letters.length})
                  </p>
                  <span className="text-xs text-slate-500">
                    Klik nomor surat untuk menampilkan pratinjau cetak A4/F4 &amp; unduh Word
                  </span>
                </div>
                {letters.length === 0 ? (
                  <p className="mt-2.5 text-sm text-slate-500">
                    Belum ada surat resmi diterbitkan. Gunakan tab Buat Surat di atas untuk membuat draf siap cetak.
                  </p>
                ) : (
                  <div className="mt-3 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                    {letters.map((l) => (
                      <div
                        key={l.id}
                        className={`rounded-xl border px-4 py-3 text-left text-sm transition-all ${
                          selectedLetter?.id === l.id
                            ? "border-[var(--brand-primary)] bg-blue-50 text-blue-950 shadow-xs"
                            : "border-[var(--border-subtle)] bg-slate-50 text-slate-700 hover:bg-white"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => setSelectedLetterId(l.id)}
                          className="w-full text-left"
                        >
                          <span className="block font-bold">{l.letterNumber}</span>
                          <span className="block text-xs font-normal text-slate-600">
                            {l.studentName} • {LETTER_TYPE_LABELS[l.letterType]}
                          </span>
                        </button>
                        <div className="mt-2 flex items-center gap-2 border-t border-slate-200/70 pt-2">
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedLetterId(l.id);
                              startEditLetter(l);
                            }}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                          >
                            <Edit3 className="h-3.5 w-3.5" />
                            Edit
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setSelectedLetterId(l.id);
                              setEditingLetterId(null);
                              setConfirmDeleteLetterId(
                                confirmDeleteLetterId === l.id ? null : l.id
                              );
                            }}
                            className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-rose-200 bg-white px-2.5 text-xs font-semibold text-rose-700 hover:bg-rose-50"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                            Hapus
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {/* Konfirmasi Hapus Aman Inline Surat Resmi */}
                {confirmDeleteLetterId && (
                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-rose-200 bg-rose-50/90 px-4 py-3 text-sm text-rose-950">
                    <span>
                      Hapus arsip surat{" "}
                      <strong>
                        {letters.find((x) => x.id === confirmDeleteLetterId)?.letterNumber}
                      </strong>{" "}
                      secara permanen?
                    </span>
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        disabled={deletingLetterId === confirmDeleteLetterId}
                        onClick={() => setConfirmDeleteLetterId(null)}
                        className="min-h-[38px] rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-700"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={deletingLetterId === confirmDeleteLetterId}
                        onClick={() => void handleDeleteLetter(confirmDeleteLetterId)}
                        className="min-h-[38px] rounded-lg bg-rose-600 px-3.5 text-xs font-semibold text-white hover:bg-rose-700"
                      >
                        {deletingLetterId === confirmDeleteLetterId ? "Menghapus..." : "Ya, Hapus"}
                      </button>
                    </div>
                  </div>
                )}

                {/* Panel Edit Inline Surat Resmi (Identitas Siswa Tetap Terkunci) */}
                {editingLetterId && (
                  <div className="mt-4 space-y-3 rounded-xl border border-blue-200 bg-slate-50/80 p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-2">
                      <span className="text-sm font-bold text-slate-900">
                        Edit Surat{" "}
                        {letters.find((x) => x.id === editingLetterId)?.letterNumber} —{" "}
                        {letters.find((x) => x.id === editingLetterId)?.studentName} (Nama/NIS terkunci)
                      </span>
                      <button
                        type="button"
                        onClick={() => setEditingLetterId(null)}
                        className="text-slate-500 hover:text-slate-800"
                        aria-label="Tutup panel edit surat"
                      >
                        <X className="h-4 w-4" />
                      </button>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
                      <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
                        <span>Jenis Surat Resmi</span>
                        <select
                          value={editLetterType}
                          onChange={(e) =>
                            setEditLetterType(e.target.value as WarningLetterType)
                          }
                          className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-normal text-slate-900"
                        >
                          {Object.entries(LETTER_TYPE_LABELS).map(([k, label]) => (
                            <option key={k} value={k}>
                              {label}
                            </option>
                          ))}
                        </select>
                      </label>
                      <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
                        <span>Tanggal Surat</span>
                        <input
                          type="date"
                          value={editLetterIssuedDate}
                          onChange={(e) => setEditLetterIssuedDate(e.target.value)}
                          className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-normal text-slate-900"
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
                        <span>Nama Orang Tua / Wali</span>
                        <input
                          type="text"
                          value={editLetterParentName}
                          onChange={(e) => setEditLetterParentName(e.target.value)}
                          className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-normal text-slate-900"
                        />
                      </label>
                      <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
                        <span>Alamat Orang Tua / Wali</span>
                        <input
                          type="text"
                          value={editLetterParentAddress}
                          onChange={(e) => setEditLetterParentAddress(e.target.value)}
                          className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-normal text-slate-900"
                        />
                      </label>
                    </div>

                    {editLetterType === "panggilan_ortu" && (
                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
                          <span>Jadwal Pertemuan</span>
                          <input
                            type="datetime-local"
                            value={editLetterApptLocal}
                            onChange={(e) => setEditLetterApptLocal(e.target.value)}
                            className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-normal text-slate-900"
                          />
                        </label>
                        <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
                          <span>Lokasi Pertemuan</span>
                          <input
                            type="text"
                            value={editLetterApptLoc}
                            onChange={(e) => setEditLetterApptLoc(e.target.value)}
                            className="min-h-[42px] rounded-lg border border-slate-300 bg-white px-2.5 text-sm font-normal text-slate-900"
                          />
                        </label>
                      </div>
                    )}

                    <label className="flex flex-col gap-1 text-xs font-semibold text-slate-700">
                      <span>Uraian Alasan &amp; Keperluan Surat</span>
                      <textarea
                        rows={3}
                        value={editLetterReason}
                        onChange={(e) => setEditLetterReason(e.target.value)}
                        className="rounded-lg border border-slate-300 bg-white p-2.5 text-sm font-normal text-slate-900"
                      />
                    </label>

                    <div className="flex justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => setEditingLetterId(null)}
                        className="min-h-[40px] rounded-lg border border-slate-300 bg-white px-3.5 text-xs font-semibold text-slate-700"
                      >
                        Batal
                      </button>
                      <button
                        type="button"
                        disabled={savingLetterEdit}
                        onClick={() => void handleSaveLetterEdit(editingLetterId)}
                        className="inline-flex min-h-[40px] items-center gap-1 rounded-lg bg-[var(--brand-primary)] px-4 text-xs font-semibold text-white hover:bg-[var(--brand-primary-hover)] disabled:opacity-60"
                      >
                        <Check className="h-3.5 w-3.5" />
                        {savingLetterEdit ? "Menyimpan..." : "Simpan Perubahan"}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {selectedLetter && selectedTemplate && schoolMeta && (
                <PaperPreview
                  title={selectedTemplate.title}
                  subtitle={selectedTemplate.subtitle}
                  letterMeta={selectedLetterMeta}
                  tembusan={selectedTemplate.tembusan}
                  signatureLayout={selectedTemplate.signatureLayout}
                  extraSigners={selectedTemplate.extraSigners}
                  kop={schoolMeta.kop}
                  signature={schoolMeta.signature}
                  initialPaperSize={schoolMeta.printSettings.paperSize}
                  onExportDocx={(paperSize, cityAndDate, orientation) =>
                    handleExportLetterDocx(selectedLetter, paperSize, cityAndDate, orientation)
                  }
                >
                  <div className="space-y-3 text-justify text-[12px] leading-relaxed">
                    {selectedTemplate.paragraphs.map((p, idx) => (
                      <div key={idx} className="space-y-1">
                        {p.heading && (
                          <p className="font-bold text-slate-900">{p.heading}</p>
                        )}
                        {p.body.split("\n").map((line, lIdx) => (
                          <p key={lIdx}>{line}</p>
                        ))}
                      </div>
                    ))}

                    <table className="compact-table mt-2 w-full border-collapse border border-black text-left text-[11.5px]">
                      <thead>
                        <tr className="bg-slate-100">
                          {selectedTemplate.table.headers.map((h) => (
                            <th key={h} className="border border-black px-2.5 py-1.5 font-bold">
                              {h}
                            </th>
                          ))}
                        </tr>
                      </thead>
                      <tbody>
                        {selectedTemplate.table.rows.map((row, rIdx) => (
                          <tr key={rIdx}>
                            <td className="w-[38%] border border-black px-2.5 py-1.5 font-semibold">
                              {row[0]}
                            </td>
                            <td className="border border-black px-2.5 py-1.5">
                              {row[1]}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </PaperPreview>
              )}
            </section>
          </div>
      )}
    </div>
  );
}
