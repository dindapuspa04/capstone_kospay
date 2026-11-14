export const GRACE_DAYS = 7, FINE_PER_DAY = 10000, FINE_CAP = 150000;
export function calcFine(due: Date, paid: Date): number {
  const late = Math.floor((paid.getTime() - due.getTime()) / 86400000);
  return Math.min(FINE_CAP, Math.max(0, late - GRACE_DAYS) * FINE_PER_DAY);
}
export const rupiah = (n: number) => "Rp" + Math.round(n).toLocaleString("id-ID");
export const clampDueDay = (d: number) => Math.min(d, 28);
