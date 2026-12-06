import { addCalendarDays } from "@/lib/invitations";

export interface InvoiceIssueCheckRow {
  id: string;
  invoice_no: string;
  period: string;
  due_date: string;
  status: string;
  created_at?: string | null;
}

export function isIsoDateString(value: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const [y, m, d] = value.split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

export function toWibDateIso(input: Date | string): string {
  const date = typeof input === "string" ? new Date(input) : input;
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);

  const year = parts.find((p) => p.type === "year")?.value ?? "1970";
  const month = parts.find((p) => p.type === "month")?.value ?? "01";
  const day = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${year}-${month}-${day}`;
}

export function getTodayWibIso(now: Date = new Date()): string {
  return toWibDateIso(now);
}

/**
 * Checks whether any invoice on the contract was issued (either by its billing period
 * issue date `due_date - 5 days` or its `created_at` WIB date for that/future period)
 * after the proposed `endDate` (inclusive last active day).
 */
export function findConflictingInvoicesAfterEndDate(
  invoices: ReadonlyArray<InvoiceIssueCheckRow>,
  proposedEndDate: string
): InvoiceIssueCheckRow[] {
  const endPeriod = proposedEndDate.slice(0, 7);

  return invoices.filter((inv) => {
    const periodIssueDate = addCalendarDays(inv.due_date, -5);
    if (periodIssueDate > proposedEndDate) {
      return true;
    }

    if (inv.created_at) {
      const createdWib = toWibDateIso(inv.created_at);
      if (inv.period >= endPeriod && createdWib > proposedEndDate) {
        return true;
      }
    }

    return false;
  });
}
