import { randomBytes } from "crypto";

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * Validates and normalizes an email address.
 */
export function normalizeEmail(raw: string): string {
  return raw.trim().toLowerCase();
}

export function isValidEmail(email: string): boolean {
  return EMAIL_REGEX.test(email);
}

/**
 * Generates a cryptographically random URL-safe invitation token (>= 32 chars).
 */
export function generateInvitationToken(): string {
  return randomBytes(24).toString("hex");
}

/**
 * Computes due_day = min(day of start_date, 28).
 */
export function computeDueDay(startDate: string): number {
  const parts = startDate.split("-");
  if (parts.length !== 3) return 1;
  const day = Number(parts[2]);
  if (!Number.isFinite(day) || day < 1) return 1;
  return Math.min(day, 28);
}

/**
 * Adds N calendar days to a YYYY-MM-DD date string without timezone drift.
 */
export function addCalendarDays(isoDate: string, days: number): string {
  const [y, m, d] = isoDate.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + days));
  const year = dt.getUTCFullYear();
  const month = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const day = String(dt.getUTCDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

/**
 * Checks whether two inclusive date ranges [startA, endA] and [startB, endB] overlap.
 * A null/empty end date represents infinity.
 */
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

/**
 * Builds the portal invitation link using env configuration with localhost fallback.
 */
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
