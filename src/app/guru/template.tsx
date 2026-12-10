// Transisi masuk halaman yang halus pada seluruh rute `/guru/*` tanpa me-remount sidebar di layout
export default function GuruTemplate({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return <div className="animate-page-enter min-w-0">{children}</div>;
}
