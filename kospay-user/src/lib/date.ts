export const WIB_TIMEZONE = "Asia/Jakarta";

const BULAN_ID = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "Mei",
  "Jun",
  "Jul",
  "Agu",
  "Sep",
  "Okt",
  "Nov",
  "Des",
];

const BULAN_PANJANG_ID = [
  "Januari",
  "Februari",
  "Maret",
  "April",
  "Mei",
  "Juni",
  "Juli",
  "Agustus",
  "September",
  "Oktober",
  "November",
  "Desember",
];

const MS_PER_DAY = 86_400_000;

function extractWIBParts(date: Date): { year: number; month: number; day: number } {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: WIB_TIMEZONE,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = Number(parts.find((p) => p.type === "year")?.value);
  const month = Number(parts.find((p) => p.type === "month")?.value);
  const day = Number(parts.find((p) => p.type === "day")?.value);
  return { year, month, day };
}

// Ubah Date atau string ISO menjadi tanggal kalender WIB.
export function toWIBDateString(input: Date | string): string {
  if (typeof input === "string") {
    const dateOnlyMatch = input.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
    if (dateOnlyMatch) {
      return `${dateOnlyMatch[1]}-${dateOnlyMatch[2]}-${dateOnlyMatch[3]}`;
    }
    const parsed = new Date(input);
    if (Number.isNaN(parsed.getTime())) {
      throw new Error(`Format tanggal tidak valid: ${input}`);
    }
    const { year, month, day } = extractWIBParts(parsed);
    return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
  }

  if (Number.isNaN(input.getTime())) {
    throw new Error("Objek Date tidak valid");
  }
  const { year, month, day } = extractWIBParts(input);
  return `${year}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

// Ambil tanggal hari ini dalam zona waktu WIB.
export function getTodayWIB(now: Date = new Date()): string {
  return toWIBDateString(now);
}

// Ubah tanggal kalender WIB ke epoch UTC untuk perhitungan selisih hari.
export function toCalendarEpochMs(input: Date | string): number {
  const iso = toWIBDateString(input);
  const [y, m, d] = iso.split("-").map(Number);
  return Date.UTC(y, m - 1, d);
}

// Hitung selisih hari kalender WIB.
export function diffDaysWIB(from: Date | string, to: Date | string): number {
  return Math.floor((toCalendarEpochMs(to) - toCalendarEpochMs(from)) / MS_PER_DAY);
}

// Tanggal terbit tagihan adalah lima hari sebelum jatuh tempo.
export function getIssueDate(dueDate: Date | string): string {
  const dueMs = toCalendarEpochMs(dueDate);
  const issueDate = new Date(dueMs - 5 * MS_PER_DAY);
  const y = issueDate.getUTCFullYear();
  const m = String(issueDate.getUTCMonth() + 1).padStart(2, "0");
  const d = String(issueDate.getUTCDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

// Format tanggal singkat dalam bahasa Indonesia.
export function formatTanggalWIB(input: Date | string | null | undefined): string {
  if (!input) return "-";
  const iso = toWIBDateString(input);
  const [y, m, d] = iso.split("-").map(Number);
  const bulan = BULAN_ID[m - 1] ?? String(m).padStart(2, "0");
  return `${d} ${bulan} ${y}`;
}

// Format tanggal dan waktu dalam zona WIB.
export function formatDateTimeWIB(input: Date | string | null | undefined): string {
  if (!input) return "-";
  const date = typeof input === "string" ? new Date(input) : input;
  if (Number.isNaN(date.getTime())) return "-";

  const tgl = formatTanggalWIB(date);
  const timeParts = new Intl.DateTimeFormat("id-ID", {
    timeZone: WIB_TIMEZONE,
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(date);

  return `${tgl}, ${timeParts} WIB`;
}

// Ubah periode YYYY-MM menjadi label bulan dan tahun.
export function formatPeriodLabel(period: string): string {
  const match = period.trim().match(/^(\d{4})-(\d{2})$/);
  if (!match) return period;
  const year = match[1];
  const monthIdx = Number(match[2]) - 1;
  const monthName = BULAN_PANJANG_ID[monthIdx];
  return monthName ? `${monthName} ${year}` : period;
}
