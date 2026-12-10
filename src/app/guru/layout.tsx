import { GuruShell } from "@/components/shell/guru-shell";

// Layout seluruh rute panel Guru BK (/guru/*)
export default function GuruLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <GuruShell>{children}</GuruShell>;
}
