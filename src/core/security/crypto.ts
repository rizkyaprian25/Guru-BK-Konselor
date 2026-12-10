import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";

// Enkripsi sisi server AES-256-GCM untuk catatan konseling, curhatan siswa, & kronologi kasus rahasia
// Format hasil: "v1:<iv_base64>:<authTag_base64>:<ciphertext_base64>"

const ALGORITHM = "aes-256-gcm";
const IV_LENGTH_BYTES = 12;

function resolveEncryptionKey(explicitHexKey?: string): Buffer {
  const raw = explicitHexKey ?? process.env.BK_ENCRYPTION_KEY ?? "";
  const cleaned = raw.trim();

  if (!/^[0-9a-fA-F]{64}$/.test(cleaned)) {
    throw new Error(
      "BK_ENCRYPTION_KEY belum valid: wajib tepat 64 karakter hex (32 byte AES-256)."
    );
  }

  return Buffer.from(cleaned, "hex");
}

export function encryptSensitiveText(
  plainText: string,
  explicitHexKey?: string
): string {
  const key = resolveEncryptionKey(explicitHexKey);
  const iv = randomBytes(IV_LENGTH_BYTES);
  const cipher = createCipheriv(ALGORITHM, key, iv);

  const encrypted = Buffer.concat([
    cipher.update(plainText, "utf8"),
    cipher.final(),
  ]);
  const authTag = cipher.getAuthTag();

  return [
    "v1",
    iv.toString("base64"),
    authTag.toString("base64"),
    encrypted.toString("base64"),
  ].join(":");
}

export function decryptSensitiveText(
  cipherPayload: string,
  explicitHexKey?: string
): string {
  const parts = cipherPayload.split(":");
  if (parts.length !== 4 || parts[0] !== "v1") {
    throw new Error("Format payload enkripsi tidak valid atau rusak.");
  }

  const [, ivB64, tagB64, dataB64] = parts;
  const key = resolveEncryptionKey(explicitHexKey);
  const iv = Buffer.from(ivB64, "base64");
  const authTag = Buffer.from(tagB64, "base64");
  const encrypted = Buffer.from(dataB64, "base64");

  const decipher = createDecipheriv(ALGORITHM, key, iv);
  decipher.setAuthTag(authTag);

  const decrypted = Buffer.concat([
    decipher.update(encrypted),
    decipher.final(),
  ]);

  return decrypted.toString("utf8");
}
