import type { Metadata, Viewport } from "next";
import { Plus_Jakarta_Sans, Tinos } from "next/font/google";
import { PwaRegister } from "@/components/pwa-register";
import { ToastProvider } from "@/components/ui/toast-provider";
import "./globals.css";

const plusJakartaSans = Plus_Jakarta_Sans({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-sans",
  display: "swap",
});

const tinosDocSerif = Tinos({
  subsets: ["latin"],
  weight: ["400", "700"],
  style: ["normal", "italic"],
  variable: "--font-doc-serif",
  display: "swap",
});

export const metadata: Metadata = {
  title: "Bimbingan & Konseling — SMP Negeri 3 Cibungbulang",
  description:
    "Sistem Bimbingan dan Konseling SMP Negeri 3 Cibungbulang terintegrasi Netri SMS untuk asesmen siswa, layanan konseling, dan administrasi resmi.",
  manifest: "/manifest.webmanifest",
};

export const viewport: Viewport = {
  themeColor: "#1e40af",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${plusJakartaSans.variable} ${tinosDocSerif.variable}`}
    >
      <body className="min-h-screen bg-[var(--surface-canvas)] text-[var(--text-primary)] antialiased">
        <PwaRegister />
        <ToastProvider>{children}</ToastProvider>
      </body>
    </html>
  );
}
