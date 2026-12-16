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

// Denda mulai pada hari ke-8, Rp10.000 per hari, maksimal Rp150.000.
export function calcFine(due: Date | string, paid: Date | string): number {
  const late = diffDaysWIB(due, paid);
  return Math.min(FINE_CAP, Math.max(0, late - GRACE_DAYS) * FINE_PER_DAY);
}

// Hitung rincian keterlambatan berdasarkan tanggal acuan WIB.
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

// Periksa apakah tanggal acuan sudah melewati jatuh tempo.
export function isOverdue(
  due: Date | string,
  referenceDate: Date | string = getTodayWIB()
): boolean {
  return diffDaysWIB(due, referenceDate) > 0;
}

// Masa tenggang berlangsung tujuh hari setelah jatuh tempo.
export function inGracePeriod(
  due: Date | string,
  referenceDate: Date | string = getTodayWIB()
): boolean {
  const daysPastDue = diffDaysWIB(due, referenceDate);
  return daysPastDue > 0 && daysPastDue <= GRACE_DAYS;
}

// Format angka sebagai mata uang Rupiah.
export function rupiah(n: number): string {
  const safe = Math.max(0, Math.round(n));
  return "Rp" + safe.toLocaleString("id-ID");
}

// Batasi tanggal jatuh tempo bulanan pada rentang 1-28.
export function clampDueDay(d: number): number {
  return Math.min(28, Math.max(1, Math.round(d)));
}

export function calculateInvoiceTotal(principal: number, fine: number): number {
  return Math.max(0, Number(principal) || 0) + Math.max(0, Number(fine) || 0);
}
