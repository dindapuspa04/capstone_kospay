import { randomBytes } from "crypto";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Normalisasi email agar pencocokan konsisten.
export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return EMAIL_REGEX.test(email);
}

// Token acak URL-safe untuk undangan.
export function generateInvitationToken(): string {
  return randomBytes(24).toString("hex");
}

// Batasi tanggal jatuh tempo bulanan hingga tanggal 28.
export function computeDueDay(startDate: string): number {
  const parts = startDate.split("-");
  if (parts.length !== 3) return 1;
  const day = Number(parts[2]);
  if (!Number.isFinite(day) || day < 1) return 1;
  return Math.min(day, 28);
}

// Tambah hari kalender tanpa pergeseran zona waktu.
export function addCalendarDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const year = dt.getUTCFullYear();
  const month = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const day = String(dt.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

// Rentang tanggal bersifat inklusif; tanggal akhir kosong berarti tanpa batas.
export function dateRangesOverlap(
  startA: string,
  endA: string | null | undefined,
  startB: string,
  endB: string | null | undefined
): boolean {
  const effEndA = endA && endA.trim() ? endA.trim() : "9999-12-31";
  const effEndB = endB && endB.trim() ? endB.trim() : "9999-12-31";
  return startA <= effEndB && startB <= effEndA;
}

// Gunakan URL portal dari env, atau localhost saat development.
export function buildInviteUrl(token: string): string {
  const rawBase =
    process.env.PORTAL_URL ||
    process.env.NEXT_PUBLIC_PORTAL_URL ||
    process.env.PORTAL_HOST ||
    "http://localhost:3001";

  let base = rawBase.trim().replace(/\/+$/, "");
  if (!/^https?:\/\//i.test(base)) {
    base = `https://${base}`;
  }
  return `${base}/invite?token=${encodeURIComponent(token)}`;
}
