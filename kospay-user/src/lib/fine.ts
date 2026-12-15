import { diffDaysWIB, getTodayWIB } from "./date";

export const GRACE_DAYS = 7;
export const FINE_PER_DAY = 10_000;
export const FINE_CAP = 150_000;

export interface FineBreakdown {
  daysPastDue: number;
  chargeableDays: number;
  fineAmount: number;
  isOverdue: boolean;
  inGracePeriod: boolean;
}

/**
 * Menghitung nominal denda keterlambatan berdasarkan tanggal jatuh tempo dan tanggal transfer/acuan.
 * - Tenggang waktu: 7 hari setelah jatuh tempo (hari 1..7 = Rp0)
 * - Mulai hari ke-8: Rp10.000/hari
 * - Maksimal: Rp150.000 (15 hari dikenakan denda)
 */
export function calcFine(due: Date | string, paid: Date | string): number {
  const late = diffDaysWIB(due, paid);
  return Math.min(FINE_CAP, Math.max(0, late - GRACE_DAYS) * FINE_PER_DAY);
}

/**
 * Mengembalikan rincian keterlambatan dan denda berdasarkan tanggal acuan (WIB).
 */
export function calculateFineBreakdown(
  due: Date | string,
  referenceDate: Date | string = getTodayWIB()
): FineBreakdown {
  const daysPastDue = Math.max(0, diffDaysWIB(due, referenceDate));
  if (daysPastDue === 0) {
    return {
      daysPastDue: 0,
      chargeableDays: 0,
      fineAmount: 0,
      isOverdue: false,
      inGracePeriod: false,
    };
  }

  if (daysPastDue <= GRACE_DAYS) {
    return {
      daysPastDue,
      chargeableDays: 0,
      fineAmount: 0,
      isOverdue: true,
      inGracePeriod: true,
    };
  }

  const fineAmount = calcFine(due, referenceDate);
  const chargeableDays = Math.min(FINE_CAP / FINE_PER_DAY, daysPastDue - GRACE_DAYS);

  return {
    daysPastDue,
    chargeableDays,
    fineAmount,
    isOverdue: true,
    inGracePeriod: false,
  };
}

/**
 * Bernilai true jika tanggal acuan (default hari ini WIB) sudah melewati tanggal jatuh tempo.
 */
export function isOverdue(
  due: Date | string,
  referenceDate: Date | string = getTodayWIB()
): boolean {
  return diffDaysWIB(due, referenceDate) > 0;
}

/**
 * Bernilai true jika sedang berada dalam masa tenggang 1..7 hari setelah jatuh tempo.
 */
export function inGracePeriod(
  due: Date | string,
  referenceDate: Date | string = getTodayWIB()
): boolean {
  const daysPastDue = diffDaysWIB(due, referenceDate);
  return daysPastDue > 0 && daysPastDue <= GRACE_DAYS;
}

/**
 * Format angka ke mata uang Rupiah tanpa spasi, misalnya "Rp600.000".
 */
export function rupiah(n: number): string {
  const safe = Math.max(0, Math.round(n));
  return "Rp" + safe.toLocaleString("id-ID");
}

/**
 * Membatasi tanggal jatuh tempo bulanan pada rentang 1..28.
 */
export function clampDueDay(d: number): number {
  return Math.min(28, Math.max(1, Math.round(d)));
}

export function calculateInvoiceTotal(principal: number, fine: number): number {
  return Math.max(0, Number(principal) || 0) + Math.max(0, Number(fine) || 0);
}
