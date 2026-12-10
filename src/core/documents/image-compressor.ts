import { FREE_TIER_BUDGET } from "@/core/config/free-tier-budget";

// Kompresor logo sisi klien ke WebP (<= 80 KB) sebelum dikirim ke API
// Mencegah pembengkakan Supabase Storage maupun ukuran dokumen database

export async function compressLogoToWebpDataUri(file: File): Promise<string> {
  if (!file.type.startsWith("image/")) {
    throw new Error("Berkas harus berupa gambar (PNG, JPG, atau WebP).");
  }

  const imageUrl = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error("Gagal memuat gambar logo."));
      el.src = imageUrl;
    });

    const maxDim = 360;
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const width = Math.max(1, Math.round(img.width * scale));
    const height = Math.max(1, Math.round(img.height * scale));

    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) {
      throw new Error("Browser tidak mendukung kanvas gambar.");
    }
    ctx.drawImage(img, 0, 0, width, height);

    // Turunkan kualitas bertahap agar ukuran base64 WebP selalu <= 80 KB
    for (const quality of [0.85, 0.72, 0.58, 0.42]) {
      const dataUri = canvas.toDataURL("image/webp", quality);
      const approxBytes = Math.ceil((dataUri.length * 3) / 4);
      if (approxBytes <= FREE_TIER_BUDGET.MAX_LOGO_BYTES) {
        return dataUri;
      }
    }

    throw new Error(
      "Ukuran logo tetap melebihi batas 80 KB. Gunakan gambar logo yang lebih sederhana."
    );
  } finally {
    URL.revokeObjectURL(imageUrl);
  }
}
