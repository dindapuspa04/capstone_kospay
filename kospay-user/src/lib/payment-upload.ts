import type { DbInvoiceStatus, DbPaymentStatus } from "@/types/portal";

export const MAX_PROOF_BYTES = 5 * 1024 * 1024; // 5 MB
export const ALLOWED_PROOF_MIME_TYPES = ["image/jpeg", "image/png"] as const;

export function isValidIsoCalendarDate(value: string): boolean {
  const trimmed = value.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) return false;
  const [y, m, d] = trimmed.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function validateTransferDateWib(
  transferDate: string,
  issuedDate: string,
  todayWib: string
): string | null {
  const clean = transferDate.trim();
  if (!clean) {
    return "Tanggal transfer wajib diisi.";
  }
  if (!isValidIsoCalendarDate(clean)) {
    return "Format tanggal transfer tidak valid.";
  }
  if (clean < issuedDate) {
    return "Tanggal transfer tidak boleh lebih awal dari tanggal terbit tagihan.";
  }
  if (clean > todayWib) {
    return "Tanggal transfer tidak boleh melebihi hari ini (WIB).";
  }
  return null;
}

export function detectImageFormatFromBytes(
  bytes: Uint8Array
): "jpg" | "png" | null {
  if (
    bytes.length >= 3 &&
    bytes[0] === 0xff &&
    bytes[1] === 0xd8 &&
    bytes[2] === 0xff
  ) {
    return "jpg";
  }
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "png";
  }
  return null;
}

export function buildReceiptStoragePath(
  tenantId: string,
  invoiceId: string,
  ext: "jpg" | "png",
  timestamp: number = Date.now()
): string {
  return `${tenantId}/${invoiceId}/${timestamp}.${ext}`;
}

export function buildTransferTimestampWib(transferDate: string): string {
  return `${transferDate.trim()}T12:00:00+07:00`;
}

export function canUploadForInvoice(
  dbStatus: DbInvoiceStatus,
  attempts: ReadonlyArray<{ status: DbPaymentStatus }>
): boolean {
  return (
    dbStatus === "belum_bayar" &&
    !attempts.some((attempt) => attempt.status === "menunggu")
  );
}
