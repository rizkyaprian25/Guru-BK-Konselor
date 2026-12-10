import type { MetadataRoute } from "next";

// Web App Manifest bawaan Next.js untuk instalasi PWA di Android, iOS, dan Desktop
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Guru BK Konselor — Layanan BK Terintegrasi Netri",
    short_name: "Guru BK",
    description:
      "Aplikasi PWA Administrasi, Asesmen IMU-PD, Layanan Konseling, dan Pembinaan Siswa SMP terintegrasi Netri SMS.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait-primary",
    background_color: "#f4f6f5",
    theme_color: "#0f766e",
    lang: "id",
    icons: [
      {
        src: "/icons/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "any",
      },
      {
        src: "/icons/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
        purpose: "maskable",
      },
    ],
  };
}
