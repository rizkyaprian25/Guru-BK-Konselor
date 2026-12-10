import type { MetadataRoute } from "next";

// Web App Manifest resmi Bimbingan & Konseling SMP Negeri 3 Cibungbulang (PWA Android, iOS, Desktop)
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "BK SMP Negeri 3 Cibungbulang — Sistem Bimbingan & Konseling",
    short_name: "BK SMPN 3",
    description:
      "Aplikasi PWA Administrasi, Asesmen IMU-PD, Layanan Konseling, dan Pembinaan Siswa SMP Negeri 3 Cibungbulang terintegrasi Netri SMS.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#f8fafc",
    theme_color: "#1e40af",
    lang: "id",
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
